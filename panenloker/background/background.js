/**
 * PanenLoker — Background Service Worker / Orkestrator Sesi Berantai
 * Menyimpan seluruh state di storage.local agar tahan ketika background dimatikan browser (T9).
 */
import {
  api,
  DEFAULT_CONFIG,
  SITES_REGISTRY,
  canonicalizeJobUrl,
  extractJobId,
} from '../registry/sites.js';

const ALARM_NEXT_TASK = 'PANENLOKER_NEXT_TASK_ALARM';

async function getStorageData() {
  const res = await api.storage.local.get(['config', 'jobsBuffer', 'sessionState']);
  return {
    config: { ...DEFAULT_CONFIG, ...(res.config || {}) },
    jobsBuffer: Array.isArray(res.jobsBuffer) ? res.jobsBuffer : [],
    sessionState: res.sessionState || {
      status: 'idle',
      queue: [],
      currentIndex: 0,
      assignedTabId: null,
      startedAt: null,
      updatedAt: null,
      dailyHarvestCount: 0,
      dailyHarvestDate: new Date().toISOString().slice(0, 10),
      pauseReason: null,
      lastDiagnosticMessage: null,
    },
  };
}

async function saveSessionState(sessionState) {
  sessionState.updatedAt = new Date().toISOString();
  await api.storage.local.set({ sessionState });
}

function buildSearchUrl(site, keyword, location) {
  const kw = encodeURIComponent(keyword.trim());
  const loc = encodeURIComponent(location.trim());
  if (site.id === 'jobstreet') {
    const dashedKw = keyword.trim().toLowerCase().replace(/\s+/g, '-');
    const dashedLoc = (location.trim() || 'indonesia').toLowerCase().replace(/\s+/g, '-');
    return `https://id.jobstreet.com/id/${encodeURIComponent(dashedKw)}-jobs/in-${encodeURIComponent(dashedLoc)}`;
  }
  return site.searchUrlTemplate
    .replace('{keyword}', kw)
    .replace('{location}', site.supportsLocation ? loc : '');
}

function deduplicateJobs(existingJobs, incomingJobs, activeSheetName) {
  const byId = new Map();
  const canonicalToId = new Map();

  for (const job of existingJobs) {
    if (!job.title || !job.title.trim()) continue;
    const canonical = canonicalizeJobUrl(job.canonicalUrl || job.url);
    const id = job.id || extractJobId(null, canonical, job.source);
    byId.set(id, { ...job, id, canonicalUrl: canonical });
    if (canonical) canonicalToId.set(canonical, id);
  }

  let addedCount = 0;
  for (const raw of incomingJobs) {
    const title = (raw.title || '').replace(/\+\s*Simpan ke PanenLoker/gi, '').trim();
    if (!title) continue;
    const canonical = canonicalizeJobUrl(raw.canonicalUrl || raw.url);
    const candidateId = raw.id || extractJobId(null, canonical, raw.source);
    const existingId = byId.has(candidateId)
      ? candidateId
      : canonical && canonicalToId.has(canonical)
      ? canonicalToId.get(canonical)
      : null;

    if (existingId && byId.has(existingId)) {
      const prev = byId.get(existingId);
      byId.set(existingId, {
        ...prev,
        keyword: raw.keyword || prev.keyword,
        company: raw.company || prev.company,
        location: raw.location || prev.location,
        salary: raw.salary || prev.salary,
      });
    } else {
      byId.set(candidateId, {
        ...raw,
        id: candidateId,
        canonicalUrl: canonical,
        title,
        status: raw.status || 'Baru',
        sheetName: raw.sheetName || activeSheetName,
        syncedToSheet: Boolean(raw.syncedToSheet),
        savedAt: raw.savedAt || new Date().toISOString(),
      });
      if (canonical) canonicalToId.set(canonical, candidateId);
      addedCount++;
    }
  }
  return { jobs: Array.from(byId.values()), addedCount };
}

/**
 * Mengirim notifikasi Telegram dengan fallback teks polos bila mengandung _, *, atau [ (T7)
 */
async function sendTelegramNotification(config, text, kind = 'info') {
  if (!config.telegramBotToken || !config.telegramChatId) return { ok: false, skipped: true };
  if (kind === 'start' && !config.telegramNotifyStart) return { ok: false, skipped: true };
  if (kind === 'progress' && !config.telegramNotifyProgress) return { ok: false, skipped: true };
  if (kind === 'complete' && !config.telegramNotifyComplete) return { ok: false, skipped: true };
  if (kind === 'captcha' && !config.telegramNotifyCaptcha) return { ok: false, skipped: true };
  if (kind === 'error' && !config.telegramNotifyError) return { ok: false, skipped: true };

  const endpoint = `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`;
  const hasUnsafeMarkdown = /[_*[\]`]/.test(text);

  try {
    const payload = {
      chat_id: config.telegramChatId,
      text,
      ...(hasUnsafeMarkdown ? {} : { parse_mode: 'Markdown' }),
    };
    let resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    // Bila masih gagal karena format Markdown, kirim ulang sebagai teks polos
    if (!resp.ok && !hasUnsafeMarkdown) {
      resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: config.telegramChatId, text }),
      });
    }
    const data = await resp.json();
    return { ok: Boolean(data.ok), data };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

/**
 * Mengirim data ke Web App Google Apps Script dengan deteksi respons HTML (T6)
 */
async function syncJobsToGoogleSheets(config, jobsToSync, action = 'appendJobs', targetSheetName = null) {
  if (config.dryRun) {
    return { ok: true, message: 'Mode Uji Coba (Dry Run) aktif: data hanya disimpan di penyimpanan lokal.' };
  }
  if (!config.sheetsWebAppUrl) {
    return { ok: false, message: 'URL Web App Google Apps Script belum diisi di Pengaturan.' };
  }

  try {
    const resp = await fetch(config.sheetsWebAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action,
        sheetName: targetSheetName || config.activeSheetName || 'Loker-Utama',
        jobs: jobsToSync,
      }),
    });
    const contentType = resp.headers.get('content-type') || '';
    const rawText = await resp.text();
    const trimmed = rawText.trim();

    if (
      contentType.includes('text/html') ||
      trimmed.startsWith('<!DOCTYPE html') ||
      trimmed.startsWith('<html') ||
      trimmed.includes('accounts.google.com')
    ) {
      return {
        ok: false,
        message:
          'Peringatan Deployment Apps Script: Server membalas dengan HTML, bukan JSON. Pastikan Web App di-deploy dengan "Execute as: Me" dan "Who has access: Anyone".',
      };
    }

    const parsed = JSON.parse(trimmed);
    if (parsed.status === 'success') {
      return { ok: true, message: parsed.message || 'Sinkronisasi Google Sheets berhasil.', data: parsed };
    }
    return { ok: false, message: parsed.message || 'Apps Script melaporkan kegagalan.' };
  } catch (err) {
    return { ok: false, message: `Gagal menghubungi Apps Script: ${String(err)}` };
  }
}

async function launchCurrentTask() {
  const { config, sessionState } = await getStorageData();
  if (sessionState.status !== 'running') return;

  if (sessionState.dailyHarvestCount >= config.dailyLimit) {
    sessionState.status = 'stopped';
    sessionState.pauseReason = `Batas harian (${config.dailyLimit} lowongan) telah tercapai.`;
    await saveSessionState(sessionState);
    await sendTelegramNotification(config, `PanenLoker berhenti: ${sessionState.pauseReason}`, 'complete');
    return;
  }

  const task = sessionState.queue[sessionState.currentIndex];
  if (!task) {
    sessionState.status = 'completed';
    await saveSessionState(sessionState);
    await sendTelegramNotification(
      config,
      `Sesi PanenLoker selesai! Seluruh ${sessionState.queue.length} tugas telah dijalankan.`,
      'complete'
    );
    return;
  }

  task.status = 'running';
  if (sessionState.assignedTabId) {
    try {
      await api.tabs.update(sessionState.assignedTabId, { url: task.searchUrl, active: true });
    } catch {
      const created = await api.tabs.create({ url: task.searchUrl, active: true });
      sessionState.assignedTabId = created.id;
    }
  } else {
    const created = await api.tabs.create({ url: task.searchUrl, active: true });
    sessionState.assignedTabId = created.id;
  }
  await saveSessionState(sessionState);
}

api.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NEXT_TASK) {
    await launchCurrentTask();
  }
});

// Pemulihan otomatis bila background service worker dimulai ulang oleh browser (T9)
api.runtime.onStartup?.addListener(async () => {
  const { sessionState } = await getStorageData();
  if (sessionState.status === 'running') {
    await api.alarms.create(ALARM_NEXT_TASK, { delayInMinutes: 0.1 });
  }
});

api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    const { config, jobsBuffer, sessionState } = await getStorageData();

    switch (message.type) {
      case 'START_SESSION': {
        const keywords = (config.keywords || []).map((k) => k.trim()).filter(Boolean);
        const sites = config.selectedSites || [];
        const queue = [];
        for (const siteId of sites) {
          const site = SITES_REGISTRY.find((s) => s.id === siteId);
          if (!site) continue;
          for (const kw of keywords) {
            queue.push({
              taskId: `${site.id}__${kw}`,
              siteId: site.id,
              siteName: site.name,
              keyword: kw,
              location: config.location || 'Medan',
              searchUrl: buildSearchUrl(site, kw, config.location || 'Medan'),
              status: 'pending',
              currentScrollRound: 0,
              collectedCount: 0,
            });
          }
        }
        const nextState = {
          ...sessionState,
          status: 'running',
          queue,
          currentIndex: 0,
          assignedTabId: null,
          startedAt: new Date().toISOString(),
          pauseReason: null,
          lastDiagnosticMessage: null,
        };
        await saveSessionState(nextState);
        await sendTelegramNotification(
          config,
          `Sesi PanenLoker dimulai: ${queue.length} tugas (${sites.length} situs x ${keywords.length} kata kunci).`,
          'start'
        );
        await launchCurrentTask();
        sendResponse({ ok: true, sessionState: nextState });
        break;
      }

      case 'PAUSE_SESSION': {
        sessionState.status = 'paused';
        sessionState.pauseReason = 'Dijeda oleh pengguna';
        await api.alarms.clear(ALARM_NEXT_TASK);
        await saveSessionState(sessionState);
        if (sessionState.assignedTabId) {
          api.tabs.sendMessage(sessionState.assignedTabId, { type: 'PAUSE_TASK' }).catch(() => {});
        }
        sendResponse({ ok: true, sessionState });
        break;
      }

      case 'RESUME_SESSION': {
        sessionState.status = 'running';
        sessionState.pauseReason = null;
        await saveSessionState(sessionState);
        if (sessionState.assignedTabId) {
          api.tabs
            .sendMessage(sessionState.assignedTabId, { type: 'RESUME_TASK' })
            .catch(() => launchCurrentTask());
        } else {
          await launchCurrentTask();
        }
        sendResponse({ ok: true, sessionState });
        break;
      }

      case 'STOP_SESSION': {
        sessionState.status = 'stopped';
        sessionState.pauseReason = 'Dihentikan oleh pengguna';
        await api.alarms.clear(ALARM_NEXT_TASK);
        await saveSessionState(sessionState);
        if (sessionState.assignedTabId) {
          api.tabs.sendMessage(sessionState.assignedTabId, { type: 'STOP_TASK' }).catch(() => {});
        }
        sendResponse({ ok: true, sessionState });
        break;
      }

      case 'CONTENT_READY': {
        const senderTabId = sender?.tab?.id;
        const isAssigned =
          sessionState.status === 'running' &&
          sessionState.assignedTabId !== null &&
          senderTabId === sessionState.assignedTabId;
        const currentTask = isAssigned ? sessionState.queue[sessionState.currentIndex] : null;
        sendResponse({
          assigned: Boolean(isAssigned && currentTask),
          task: currentTask,
          config,
        });
        break;
      }

      case 'CONTENT_TASK_COMPLETE': {
        const { jobs = [], diagnostics } = message.payload || {};
        const currentTask = sessionState.queue[sessionState.currentIndex];

        if (diagnostics && !diagnostics.passed) {
          if (currentTask) {
            currentTask.status = 'error';
            currentTask.errorMessage = diagnostics.failureReason;
          }
          sessionState.lastDiagnosticMessage = diagnostics.failureReason;
          await sendTelegramNotification(
            config,
            `Tugas gagal pada ${currentTask?.siteName || 'situs'} (${currentTask?.keyword || ''}): ${diagnostics.failureReason}`,
            'error'
          );
        } else {
          const merged = deduplicateJobs(jobsBuffer, jobs, config.activeSheetName);
          await api.storage.local.set({ jobsBuffer: merged.jobs });
          sessionState.dailyHarvestCount += merged.addedCount;
          if (currentTask) {
            currentTask.status = 'completed';
            currentTask.collectedCount = jobs.length;
          }
          if (!config.dryRun && config.sheetsWebAppUrl && jobs.length > 0) {
            await syncJobsToGoogleSheets(config, jobs);
          }
          await sendTelegramNotification(
            config,
            `Tugas selesai: ${currentTask?.siteName} [${currentTask?.keyword}] — +${merged.addedCount} lowongan unik baru.`,
            'progress'
          );
        }

        const prevSiteId = currentTask?.siteId;
        sessionState.currentIndex += 1;
        const nextTask = sessionState.queue[sessionState.currentIndex];

        if (!nextTask) {
          sessionState.status = 'completed';
          await saveSessionState(sessionState);
          await sendTelegramNotification(config, 'Seluruh antrean sesi PanenLoker telah selesai.', 'complete');
        } else {
          await saveSessionState(sessionState);
          const sameSite = prevSiteId === nextTask.siteId;
          const minSec = sameSite ? config.minKeywordDelaySec : config.minSiteDelaySec;
          const maxSec = sameSite ? config.maxKeywordDelaySec : config.maxSiteDelaySec;
          const delaySec = Math.floor(Math.random() * (maxSec - minSec + 1)) + minSec;
          await api.alarms.create(ALARM_NEXT_TASK, { delayInMinutes: delaySec / 60 });
        }

        sendResponse({ ok: true, sessionState });
        break;
      }

      case 'CAPTCHA_DETECTED': {
        sessionState.status = 'paused';
        sessionState.pauseReason = `Terdeteksi CAPTCHA atau tembok login di ${message.siteName || 'halaman'}. Silakan selesaikan lalu tekan Lanjut.`;
        await saveSessionState(sessionState);
        await sendTelegramNotification(config, sessionState.pauseReason, 'captcha');
        sendResponse({ ok: true, sessionState });
        break;
      }

      case 'SAVE_MANUAL_JOB': {
        const merged = deduplicateJobs(jobsBuffer, [message.job], config.activeSheetName);
        await api.storage.local.set({ jobsBuffer: merged.jobs });
        if (!config.dryRun && config.sheetsWebAppUrl) {
          await syncJobsToGoogleSheets(config, [message.job]);
        }
        sendResponse({ ok: true, addedCount: merged.addedCount, total: merged.jobs.length });
        break;
      }

      case 'SYNC_SHEETS_NOW': {
        const res = await syncJobsToGoogleSheets(config, jobsBuffer, 'appendJobs', message.sheetName);
        if (res.ok) {
          const updated = jobsBuffer.map((j) => ({ ...j, syncedToSheet: true }));
          await api.storage.local.set({ jobsBuffer: updated });
        }
        sendResponse(res);
        break;
      }

      case 'CREATE_NEW_SHEET': {
        const res = await syncJobsToGoogleSheets(config, [], 'createSheet', message.sheetName);
        sendResponse(res);
        break;
      }

      case 'TEST_TELEGRAM': {
        const res = await sendTelegramNotification(
          { ...config, ...message.overrideConfig, telegramNotifyStart: true },
          message.text || 'Pesan uji PanenLoker: Koneksi bot Telegram berfungsi dengan baik!',
          'start'
        );
        sendResponse(res);
        break;
      }

      default:
        sendResponse({ ok: false, error: 'Tipe pesan tidak dikenal.' });
    }
  })();
  return true;
});
