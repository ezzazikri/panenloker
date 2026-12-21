/**
 * PanenLoker — Adapter Khusus LinkedIn Indonesia (Bagian 8)
 * - Mendukung tampilan login (daftar kiri) dan tampilan publik (base-card)
 * - Menolak seluruh elemen di dalam panel detail kanan (.scaffold-layout__detail, .jobs-search__job-details)
 * - Mengekstrak ID lowongan dari data-occludable-job-id atau pola URL /jobs/view/<id>
 */
(function () {
  const DETAIL_EXCLUDE = [
    '.scaffold-layout__detail',
    '.jobs-search__job-details',
    '.jobs-details__main-content',
    '.two-pane-serp-page__detail-view',
  ];

  function isExcludedRightDetail(el, customExclude = []) {
    const list = [...DETAIL_EXCLUDE, ...customExclude];
    for (const sel of list) {
      if (el.closest(sel)) return true;
    }
    return false;
  }

  function cleanNodeText(rootEl, selectors) {
    for (const sel of selectors || []) {
      const node = rootEl.querySelector(sel);
      if (node) {
        const clone = node.cloneNode(true);
        clone.querySelectorAll('[data-panenloker], .visually-hidden').forEach((n) => n.remove());
        const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) return text;
      }
    }
    return '';
  }

  function findLeftPanelCards(selectors) {
    const cards = [];
    const seen = new Set();

    // Cari kontainer daftar kiri terlebih dahulu bila ada (Tampilan Login)
    let searchRoot = document;
    for (const listSel of selectors.listContainer || []) {
      const container = document.querySelector(listSel);
      if (container && !isExcludedRightDetail(container, selectors.detailPanelExclude)) {
        searchRoot = container;
        break;
      }
    }

    for (const cardSel of selectors.jobCard || []) {
      searchRoot.querySelectorAll(cardSel).forEach((el) => {
        if (!seen.has(el) && !isExcludedRightDetail(el, selectors.detailPanelExclude)) {
          seen.add(el);
          cards.push(el);
        }
      });
      if (cards.length > 0) break;
    }

    return cards;
  }

  function extractCard(cardEl, selectors, keyword, mode = 'auto') {
    if (isExcludedRightDetail(cardEl, selectors.detailPanelExclude)) return null;

    const title = cleanNodeText(cardEl, selectors.title);
    if (!title) return null;

    let rawUrl = '';
    for (const urlSel of selectors.url || []) {
      const a = cardEl.querySelector(urlSel);
      if (a && a.getAttribute('href')) {
        rawUrl = new URL(a.getAttribute('href'), 'https://www.linkedin.com').toString();
        break;
      }
    }

    const explicitId =
      cardEl.getAttribute('data-occludable-job-id') ||
      cardEl.getAttribute('data-job-id') ||
      (rawUrl.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/) || [])[1] ||
      '';

    const canonicalUrl = explicitId
      ? `https://www.linkedin.com/jobs/view/${explicitId}/`
      : rawUrl.split('?')[0];

    return {
      id: explicitId ? `linkedin:${explicitId}` : `linkedin:${canonicalUrl}`,
      canonicalUrl,
      source: 'LinkedIn Indonesia',
      keyword: keyword || '',
      title,
      company: cleanNodeText(cardEl, selectors.company),
      location: cleanNodeText(cardEl, selectors.location),
      employmentType: cleanNodeText(cardEl, selectors.employmentType),
      salary: cleanNodeText(cardEl, selectors.salary),
      postedAt: cleanNodeText(cardEl, selectors.postedAt),
      url: canonicalUrl || rawUrl,
      descriptionSnippet: cleanNodeText(cardEl, selectors.snippet),
      mode,
      savedAt: new Date().toISOString(),
      status: 'Baru',
      sheetName: 'Loker-Utama',
      syncedToSheet: false,
    };
  }

  globalThis.PanenLokerLinkedInAdapter = {
    findLeftPanelCards,
    extractCard,
  };
})();
