import {
  api,
  DEFAULT_CONFIG,
  GOOGLE_SHEETS_HEADERS,
  SITES_REGISTRY,
} from '../registry/sites.js';

let currentConfig = { ...DEFAULT_CONFIG };
let allJobs = [];

const sheetsUrlInput = document.getElementById('sheetsUrlInput');
const activeSheetInput = document.getElementById('activeSheetInput');
const sheetsFeedback = document.getElementById('sheetsFeedback');
const botTokenInput = document.getElementById('botTokenInput');
const chatIdInput = document.getElementById('chatIdInput');
const telegramFeedback = document.getElementById('telegramFeedback');
const maxScrollsInput = document.getElementById('maxScrollsInput');
const maxJobsInput = document.getElementById('maxJobsInput');
const injectSaveToggle = document.getElementById('injectSaveToggle');
const dryRunToggle = document.getElementById('dryRunToggle');
const selectorOverrideInput = document.getElementById('selectorOverrideInput');
const searchQueryInput = document.getElementById('searchQueryInput');
const portalFilterSelect = document.getElementById('portalFilterSelect');
const statusFilterSelect = document.getElementById('statusFilterSelect');
const jobsTableBody = document.getElementById('jobsTableBody');
const tableCount = document.getElementById('tableCount');

function populatePortalFilter() {
  SITES_REGISTRY.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.name;
    opt.textContent = s.name;
    portalFilterSelect.appendChild(opt);
  });
}

function renderJobsTable() {
  const q = (searchQueryInput.value || '').toLowerCase().trim();
  const portal = portalFilterSelect.value;
  const status = statusFilterSelect.value;

  const filtered = allJobs.filter((j) => {
    if (portal !== 'ALL' && j.source !== portal) return false;
    if (status !== 'ALL' && j.status !== status) return false;
    if (!q) return true;
    return (
      (j.title || '').toLowerCase().includes(q) ||
      (j.company || '').toLowerCase().includes(q) ||
      (j.location || '').toLowerCase().includes(q) ||
      (j.keyword || '').toLowerCase().includes(q)
    );
  });

  tableCount.textContent = String(filtered.length);
  jobsTableBody.innerHTML = '';

  filtered.forEach((job) => {
    const tr = document.createElement('tr');

    const tdTitle = document.createElement('td');
    const link = document.createElement('a');
    link.href = job.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = job.title;
    tdTitle.appendChild(link);

    const tdCompany = document.createElement('td');
    tdCompany.textContent = job.company || '—';

    const tdLocation = document.createElement('td');
    tdLocation.textContent = job.location || '—';

    const tdSource = document.createElement('td');
    tdSource.textContent = job.source;

    const tdKeyword = document.createElement('td');
    tdKeyword.textContent = job.keyword;

    const tdStatus = document.createElement('td');
    const select = document.createElement('select');
    ['Baru', 'Dilamar', 'Wawancara', 'Ditolak', 'Diterima'].forEach((st) => {
      const opt = document.createElement('option');
      opt.value = st;
      opt.textContent = st;
      if (job.status === st) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener('change', async () => {
      const next = allJobs.map((item) =>
        item.id === job.id ? { ...item, status: select.value } : item
      );
      await api.storage.local.set({ jobsBuffer: next });
    });
    tdStatus.appendChild(select);

    const tdAction = document.createElement('td');
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = 'Hapus';
    delBtn.addEventListener('click', async () => {
      const next = allJobs.filter((item) => item.id !== job.id);
      await api.storage.local.set({ jobsBuffer: next });
    });
    tdAction.appendChild(delBtn);

    tr.append(tdTitle, tdCompany, tdLocation, tdSource, tdKeyword, tdStatus, tdAction);
    jobsTableBody.appendChild(tr);
  });
}

async function initOptions() {
  populatePortalFilter();
  const res = await api.storage.local.get(['config', 'jobsBuffer']);
  currentConfig = { ...DEFAULT_CONFIG, ...(res.config || {}) };
  allJobs = Array.isArray(res.jobsBuffer) ? res.jobsBuffer : [];

  sheetsUrlInput.value = currentConfig.sheetsWebAppUrl || '';
  activeSheetInput.value = currentConfig.activeSheetName || 'Loker-Utama';
  botTokenInput.value = currentConfig.telegramBotToken || '';
  chatIdInput.value = currentConfig.telegramChatId || '';
  maxScrollsInput.value = String(currentConfig.maxScrollsPerPage || 10);
  maxJobsInput.value = String(currentConfig.maxJobsPerKeyword || 100);
  injectSaveToggle.checked = currentConfig.injectSaveButtons !== false;
  dryRunToggle.checked = Boolean(currentConfig.dryRun);
  selectorOverrideInput.value = JSON.stringify(currentConfig.selectorOverrides || {}, null, 2);

  renderJobsTable();
}

document.getElementById('saveSheetsBtn').addEventListener('click', async () => {
  currentConfig.sheetsWebAppUrl = sheetsUrlInput.value.trim();
  currentConfig.activeSheetName = activeSheetInput.value.trim() || 'Loker-Utama';
  await api.storage.local.set({ config: currentConfig });
  sheetsFeedback.textContent = 'Pengaturan Google Sheets disimpan.';
});

document.getElementById('createNewSheetBtn').addEventListener('click', () => {
  const sheetName = activeSheetInput.value.trim() || 'Loker-Baru';
  api.runtime.sendMessage({ type: 'CREATE_NEW_SHEET', sheetName }, (resp) => {
    sheetsFeedback.textContent = resp?.message || 'Permintaan pembuatan sheet dikirim.';
  });
});

document.getElementById('syncAllNowBtn').addEventListener('click', () => {
  api.runtime.sendMessage(
    { type: 'SYNC_SHEETS_NOW', sheetName: activeSheetInput.value.trim() },
    (resp) => {
      sheetsFeedback.textContent = resp?.message || 'Sinkronisasi selesai.';
    }
  );
});

document.getElementById('detectChatIdBtn').addEventListener('click', async () => {
  const token = botTokenInput.value.trim();
  if (!token) {
    telegramFeedback.textContent = 'Masukkan Bot Token terlebih dahulu.';
    return;
  }
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
    const data = await resp.json();
    const firstChatId = data?.result?.[0]?.message?.chat?.id;
    if (firstChatId) {
      chatIdInput.value = String(firstChatId);
      currentConfig.telegramBotToken = token;
      currentConfig.telegramChatId = String(firstChatId);
      await api.storage.local.set({ config: currentConfig });
      telegramFeedback.textContent = `Chat ID berhasil terdeteksi: ${firstChatId}`;
    } else {
      telegramFeedback.textContent = 'Chat ID belum ditemukan. Tekan START pada bot Telegram Anda lalu coba lagi.';
    }
  } catch (err) {
    telegramFeedback.textContent = `Gagal mendeteksi Chat ID: ${String(err)}`;
  }
});

document.getElementById('testTelegramBtn').addEventListener('click', async () => {
  currentConfig.telegramBotToken = botTokenInput.value.trim();
  currentConfig.telegramChatId = chatIdInput.value.trim();
  await api.storage.local.set({ config: currentConfig });
  api.runtime.sendMessage({ type: 'TEST_TELEGRAM' }, (resp) => {
    telegramFeedback.textContent = resp?.ok
      ? 'Pesan uji berhasil dikirim ke Telegram!'
      : 'Gagal mengirim pesan uji. Periksa Bot Token dan Chat ID.';
  });
});

document.getElementById('saveBehaviorBtn').addEventListener('click', async () => {
  try {
    const parsedOverrides = JSON.parse(selectorOverrideInput.value || '{}');
    currentConfig.maxScrollsPerPage = Number(maxScrollsInput.value) || 10;
    currentConfig.maxJobsPerKeyword = Number(maxJobsInput.value) || 100;
    currentConfig.injectSaveButtons = injectSaveToggle.checked;
    currentConfig.dryRun = dryRunToggle.checked;
    currentConfig.selectorOverrides = parsedOverrides;
    await api.storage.local.set({ config: currentConfig });
  } catch {
    sheetsFeedback.textContent = 'JSON Penimpaan Selector tidak valid.';
  }
});

searchQueryInput.addEventListener('input', renderJobsTable);
portalFilterSelect.addEventListener('change', renderJobsTable);
statusFilterSelect.addEventListener('change', renderJobsTable);

// Bagian 5.8: Tabel diperbarui lewat storage.onChanged, bukan polling, supaya dropdown tidak tertutup sendiri.
api.storage.onChanged.addListener((changes) => {
  if (changes.jobsBuffer) {
    allJobs = Array.isArray(changes.jobsBuffer.newValue) ? changes.jobsBuffer.newValue : [];
    renderJobsTable();
  }
});

initOptions();
