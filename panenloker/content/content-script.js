/**
 * PanenLoker — Content Script & Generic Extraction Engine (Aturan Bagian 7 & 8)
 * - Hanya menggulir tab yang ditugaskan orkestrator lewat CONTENT_READY (T8)
 * - Daftar, bukan detail: mengabaikan elemen di dalam panel detail kanan (Aturan 1)
 * - Kontainer scroll ditemukan secara dinamis dari leluhur kartu pertama (Aturan 3)
 * - Ekstraksi bertahap ke Map berkunci ID/URL kanonik di setiap putaran scroll (Aturan 4)
 * - Tombol "+ Simpan ke PanenLoker" dengan atribut data-panenloker diabaikan saat baca teks (Aturan 6)
 */
(function () {
  const registry = globalThis.PanenLokerRegistry;
  if (!registry) return;
  const { api, SITES_REGISTRY, canonicalizeJobUrl, extractJobId } = registry;

  let currentTask = null;
  let activeConfig = null;
  let isPaused = false;
  let isStopped = false;
  let currentRound = 0;
  const collectedMap = new Map();
  let mutationObserver = null;

  function detectCurrentSite() {
    const host = window.location.hostname;
    return SITES_REGISTRY.find((s) => host.includes(s.domain.replace(/^id\./, '')));
  }

  function getMergedSelectors(site, config) {
    const overrides = config?.selectorOverrides?.[site.id];
    if (!overrides) return site.selectors;
    const merged = { ...site.selectors };
    for (const key of Object.keys(site.selectors)) {
      if (Array.isArray(overrides[key]) && overrides[key].length > 0) {
        merged[key] = Array.from(new Set([...overrides[key], ...site.selectors[key]]));
      }
    }
    return merged;
  }

  /**
   * Aturan 6: Baca teks elemen dengan mengabaikan elemen yang disuntikkan ekstensi ([data-panenloker])
   */
  function readCleanText(rootEl, selectorList) {
    if (!rootEl || !Array.isArray(selectorList)) return '';
    for (const sel of selectorList) {
      const match = rootEl.querySelector(sel);
      if (match) {
        const clone = match.cloneNode(true);
        clone.querySelectorAll('[data-panenloker]').forEach((n) => n.remove());
        const txt = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt) return txt;
      }
    }
    return '';
  }

  function readCleanHref(rootEl, selectorList) {
    if (!rootEl || !Array.isArray(selectorList)) return '';
    for (const sel of selectorList) {
      const match = rootEl.querySelector(sel);
      if (match && match.getAttribute('href')) {
        try {
          return new URL(match.getAttribute('href'), window.location.origin).toString();
        } catch {
          return match.getAttribute('href');
        }
      }
    }
    if (rootEl.tagName === 'A' && rootEl.getAttribute('href')) {
      return new URL(rootEl.getAttribute('href'), window.location.origin).toString();
    }
    return '';
  }

  /**
   * Aturan 1: Pastikan elemen kartu TIDAK berada di dalam panel detail kanan
   */
  function isInsideDetailPanel(el, excludeSelectors) {
    if (!el || !Array.isArray(excludeSelectors)) return false;
    for (const exSel of excludeSelectors) {
      if (el.closest(exSel)) return true;
    }
    return false;
  }

  /**
   * Aturan 3: Kontainer scroll ditemukan secara dinamis dari leluhur kartu pertama
   */
  function findDynamicScrollContainer(firstCardEl, fallbackSelectors) {
    let curr = firstCardEl ? firstCardEl.parentElement : null;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      const style = window.getComputedStyle(curr);
      const overflowY = style.overflowY;
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        curr.scrollHeight > curr.clientHeight + 20
      ) {
        return curr;
      }
      curr = curr.parentElement;
    }
    for (const sel of fallbackSelectors || []) {
      if (sel === 'window') return window;
      const el = document.querySelector(sel);
      if (el && el.scrollHeight > el.clientHeight) return el;
    }
    return window;
  }

  function findJobCards(site, selectors) {
    if (site.id === 'linkedin' && globalThis.PanenLokerLinkedInAdapter) {
      return globalThis.PanenLokerLinkedInAdapter.findLeftPanelCards(selectors);
    }
    const allCards = [];
    const seenEls = new Set();
    for (const sel of selectors.jobCard) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!seenEls.has(el) && !isInsideDetailPanel(el, selectors.detailPanelExclude)) {
          seenEls.add(el);
          allCards.push(el);
        }
      });
      if (allCards.length > 0) break;
    }
    return allCards;
  }

  function extractCardData(cardEl, site, selectors, keyword, mode = 'auto') {
    if (site.id === 'linkedin' && globalThis.PanenLokerLinkedInAdapter) {
      return globalThis.PanenLokerLinkedInAdapter.extractCard(cardEl, selectors, keyword, mode);
    }
    const title = readCleanText(cardEl, selectors.title);
    // Aturan 5: Tanpa nilai pengganti palsu. Kartu tanpa judul dibuang.
    if (!title) return null;

    const rawUrl = readCleanHref(cardEl, selectors.url) || window.location.href;
    const canonicalUrl = canonicalizeJobUrl(rawUrl, window.location.origin);
    const explicitId =
      cardEl.getAttribute('data-occludable-job-id') ||
      cardEl.getAttribute('data-job-id') ||
      cardEl.getAttribute('data-jk');
    const id = extractJobId(explicitId, canonicalUrl, site.id);

    return {
      id,
      canonicalUrl,
      source: site.name,
      keyword: keyword || '',
      title,
      company: readCleanText(cardEl, selectors.company),
      location: readCleanText(cardEl, selectors.location),
      employmentType: readCleanText(cardEl, selectors.employmentType),
      salary: readCleanText(cardEl, selectors.salary),
      postedAt: readCleanText(cardEl, selectors.postedAt),
      url: canonicalUrl || rawUrl,
      descriptionSnippet: readCleanText(cardEl, selectors.snippet),
      mode,
      savedAt: new Date().toISOString(),
      status: 'Baru',
      sheetName: activeConfig?.activeSheetName || 'Loker-Utama',
      syncedToSheet: false,
    };
  }

  /**
   * Bagian 5.4: Suntikkan tombol "+ Simpan ke PanenLoker" ke setiap kartu lowongan
   */
  function injectManualSaveButtons(site, selectors) {
    if (activeConfig && activeConfig.injectSaveButtons === false) return;
    const cards = findJobCards(site, selectors);
    cards.forEach((cardEl) => {
      if (cardEl.querySelector('[data-panenloker="save-btn"]')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-panenloker', 'save-btn');
      btn.textContent = '+ Simpan ke PanenLoker';
      btn.style.cssText =
        'margin-top:6px;padding:4px 10px;font-size:12px;font-weight:600;color:#065f46;background:#d1fae5;border:1px solid #10b981;border-radius:6px;cursor:pointer;z-index:20;';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const job = extractCardData(cardEl, site, selectors, 'simpan manual', 'manual');
        if (!job) return;
        api.runtime.sendMessage({ type: 'SAVE_MANUAL_JOB', job }, () => {
          btn.textContent = '✓ Tersimpan di PanenLoker';
          btn.style.background = '#059669';
          btn.style.color = '#ffffff';
        });
      });
      cardEl.appendChild(btn);
    });
  }

  function hasCaptchaOrWall(selectors) {
    for (const sel of selectors.captchaOrWallIndicator || []) {
      if (document.querySelector(sel)) return true;
    }
    return false;
  }

  function sleepRandom(minSec, maxSec) {
    const ms = (Math.random() * (maxSec - minSec) + minSec) * 1000;
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function runExtractionLoop(site, task, config) {
    const selectors = getMergedSelectors(site, config);
    const maxScrolls = site.id === 'linkedin'
      ? Math.min(config.maxScrollsPerPage || 5, site.defaultMaxScrolls)
      : config.maxScrollsPerPage || site.defaultMaxScrolls;
    const maxJobs = site.id === 'linkedin'
      ? Math.min(config.maxJobsPerKeyword || 35, site.defaultMaxJobsPerKeyword)
      : config.maxJobsPerKeyword || site.defaultMaxJobsPerKeyword;

    let totalDetectedCards = 0;

    while (currentRound < maxScrolls && collectedMap.size < maxJobs && !isStopped) {
      if (isPaused) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }

      if (hasCaptchaOrWall(selectors)) {
        isPaused = true;
        await api.runtime.sendMessage({ type: 'CAPTCHA_DETECTED', siteName: site.name });
        return;
      }

      const cards = findJobCards(site, selectors);
      totalDetectedCards = Math.max(totalDetectedCards, cards.length);

      for (const cardEl of cards) {
        if (collectedMap.size >= maxJobs) break;
        const job = extractCardData(cardEl, site, selectors, task.keyword, 'auto');
        if (job && job.title) {
          collectedMap.set(job.id, job);
        }
      }

      injectManualSaveButtons(site, selectors);
      currentRound += 1;

      if (collectedMap.size >= maxJobs || currentRound >= maxScrolls) break;

      const scrollTarget = findDynamicScrollContainer(cards[0], selectors.scrollContainer);
      if (scrollTarget === window) {
        window.scrollBy({ top: Math.floor(window.innerHeight * 0.8), behavior: 'smooth' });
      } else {
        scrollTarget.scrollBy({ top: Math.floor(scrollTarget.clientHeight * 0.85), behavior: 'smooth' });
      }

      // Bila mode load-more, klik tombol muat lebih banyak bila terlihat
      for (const btnSel of selectors.loadMoreButton || []) {
        const loadBtn = document.querySelector(btnSel);
        if (loadBtn && !loadBtn.disabled) {
          loadBtn.click();
          break;
        }
      }

      await sleepRandom(config.minScrollDelaySec || 4, config.maxScrollDelaySec || 6);
    }

    if (isStopped) return;

    const extractedList = Array.from(collectedMap.values());
    const cardsCount = Math.max(totalDetectedCards, extractedList.length);
    const titleFillRate = cardsCount > 0 ? Math.round((extractedList.length / cardsCount) * 100) : 0;
    const passed = cardsCount > 0 && titleFillRate >= 70;

    await api.runtime.sendMessage({
      type: 'CONTENT_TASK_COMPLETE',
      payload: {
        jobs: extractedList,
        diagnostics: {
          cardsDetected: cardsCount,
          validJobsExtracted: extractedList.length,
          titleFillRate,
          passed,
          failureReason: passed
            ? null
            : cardsCount === 0
            ? '0 kartu lowongan terdeteksi pada halaman pencarian.'
            : `Judul hanya terisi ${titleFillRate}% (di bawah ambang 70%).`,
        },
      },
    });
  }

  api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'PAUSE_TASK') {
      isPaused = true;
      sendResponse({ ok: true, currentRound });
    } else if (msg.type === 'RESUME_TASK') {
      isPaused = false;
      sendResponse({ ok: true, currentRound });
    } else if (msg.type === 'STOP_TASK') {
      isStopped = true;
      if (mutationObserver) mutationObserver.disconnect();
      sendResponse({ ok: true });
    } else if (msg.type === 'COPY_FIRST_CARD_HTML') {
      const site = detectCurrentSite();
      if (!site) {
        sendResponse({ ok: false, html: '' });
        return;
      }
      const cards = findJobCards(site, getMergedSelectors(site, activeConfig));
      sendResponse({ ok: cards.length > 0, html: cards[0] ? cards[0].outerHTML : '' });
    }
  });

  // Handshake CONTENT_READY saat halaman selesai dimuat
  const site = detectCurrentSite();
  if (site) {
    api.runtime.sendMessage({ type: 'CONTENT_READY', url: window.location.href }, (resp) => {
      activeConfig = resp?.config || null;
      const selectors = getMergedSelectors(site, activeConfig);
      injectManualSaveButtons(site, selectors);

      // MutationObserver dengan debounce untuk menyuntikkan tombol simpan pada kartu baru
      let debounceTimer = null;
      mutationObserver = new MutationObserver(() => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => injectManualSaveButtons(site, selectors), 350);
      });
      mutationObserver.observe(document.body, { childList: true, subtree: true });

      // Hanya tab yang ditugaskan orkestrator yang boleh memulai auto-scroll (T8)
      if (resp && resp.assigned && resp.task) {
        currentTask = resp.task;
        runExtractionLoop(site, currentTask, activeConfig);
      }
    });
  }
})();
