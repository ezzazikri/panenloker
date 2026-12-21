import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITES_REGISTRY,
  canonicalizeJobUrl,
  cleanExtractedText,
  deduplicateAndMergeJobs,
  evaluateSelectorDiagnostics,
  exportJobsToCsvWithBom,
  extractJobId,
  prepareTelegramMessage,
  validateAppsScriptResponse,
  validateDelayConfig,
  verifyTabAssignment,
  buildSessionQueue,
  SessionState,
} from './panenloker-core';
import {
  generateLinkedInDualPaneCards,
  runAdapterExtractionOnSimulatedDom,
} from './panenloker-simulator';

test('Registry covers all 12 Indonesian job portals with valid configurations', () => {
  assert.equal(SITES_REGISTRY.length, 12);
  const ids = SITES_REGISTRY.map((s) => s.id);
  assert.deepEqual(ids, [
    'linkedin',
    'glints',
    'jobstreet',
    'kalibrr',
    'lokerid',
    'indeed',
    'karir',
    'jobsid',
    'urbanhire',
    'topkarir',
    'dealls',
    'jooble',
  ]);
  const linkedin = SITES_REGISTRY.find((s) => s.id === 'linkedin')!;
  assert.equal(
    linkedin.searchUrlTemplate,
    'https://www.linkedin.com/jobs/search/?keywords={keyword}&location={location}'
  );
});

test('T1: LinkedIn dual-pane extraction extracts >= 25 unique jobs from left list, ignores right detail pane, and strips injected button text', () => {
  const domCards = generateLinkedInDualPaneCards('data analyst', 'Medan', 28);
  const { extractedJobs, ignoredRightPaneCount, diagnostics } = runAdapterExtractionOnSimulatedDom(
    domCards,
    'linkedin',
    'data analyst'
  );

  assert.equal(ignoredRightPaneCount, 2);
  assert.ok(extractedJobs.length >= 25, `Expected >= 25 jobs, got ${extractedJobs.length}`);
  assert.equal(diagnostics.passed, true);
  assert.equal(diagnostics.titleFillRate, 100);

  for (const job of extractedJobs) {
    assert.ok(!job.title.includes('Simpan ke PanenLoker'), 'Injected button text must be stripped');
    assert.ok(!job.title.includes('Tentang Perusahaan'), 'Right pane detail must not be included');
    assert.ok(job.canonicalUrl.startsWith('https://www.linkedin.com/jobs/view/'));
    assert.ok(!job.canonicalUrl.includes('refId='));
    assert.ok(!job.canonicalUrl.includes('trackingId='));
  }
});

test('T5: Deduplication by canonical URL and job ID prevents duplicates across identical runs and updates keyword', () => {
  const url1 = 'https://www.linkedin.com/jobs/view/4129800100/?refId=aaa&trackingId=111&utm_source=linkedin';
  const url2 = 'https://www.linkedin.com/jobs/view/4129800100/?refId=bbb&trackingId=222';
  assert.equal(canonicalizeJobUrl(url1), 'https://www.linkedin.com/jobs/view/4129800100/');
  assert.equal(canonicalizeJobUrl(url1), canonicalizeJobUrl(url2));

  const id1 = extractJobId('4129800100', url1, 'linkedin');
  const id2 = extractJobId(null, url2, 'linkedin');
  assert.equal(id1, id2);

  const firstRun = [
    {
      id: id1,
      canonicalUrl: canonicalizeJobUrl(url1),
      source: 'LinkedIn Indonesia',
      keyword: 'data analyst',
      title: 'Data Analyst + Simpan ke PanenLoker',
      company: 'PT Bank Sumut',
      location: 'Medan',
      employmentType: 'Penuh Waktu',
      salary: '',
      postedAt: '1 hari lalu',
      url: url1,
      descriptionSnippet: 'SQL & BI',
      mode: 'auto' as const,
      savedAt: '2026-11-23T00:00:00Z',
      status: 'Baru' as const,
      sheetName: 'Loker-Utama',
      syncedToSheet: false,
    },
  ];

  const secondRunSameJob = [
    {
      ...firstRun[0],
      url: url2,
      keyword: 'business intelligence',
      salary: 'Rp 8.000.000',
    },
  ];

  const merged = deduplicateAndMergeJobs(firstRun, secondRunSameJob);
  assert.equal(merged.jobs.length, 1);
  assert.equal(merged.addedCount, 0);
  assert.equal(merged.updatedCount, 1);
  assert.equal(merged.jobs[0].keyword, 'business intelligence');
  assert.equal(merged.jobs[0].salary, 'Rp 8.000.000');
  assert.equal(merged.jobs[0].title, 'Data Analyst');
});

test('T6: Apps Script HTML response (deployment not set to Anyone) returns clear warning, not false success', () => {
  const htmlLoginResponse = '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>accounts.google.com</body></html>';
  const result = validateAppsScriptResponse(htmlLoginResponse, 'text/html');
  assert.equal(result.ok, false);
  assert.ok(result.message.includes('Who has access: Anyone'));

  const validJsonResponse = JSON.stringify({ status: 'success', inserted: 12, skippedDuplicates: 3 });
  const okResult = validateAppsScriptResponse(validJsonResponse, 'application/json');
  assert.equal(okResult.ok, true);
});

test('T7: Telegram message with Markdown special characters (_, *, [) falls back to plain text', () => {
  const unsafeText = 'Lowongan baru: Senior_Data_Analyst *Urgent* [Medan] https://id.jobstreet.com/job_123';
  const prepared = prepareTelegramMessage(unsafeText);
  assert.equal(prepared.usedPlainTextFallback, true);
  assert.equal(prepared.parseMode, undefined);

  const safeText = 'Sesi PanenLoker selesai: 28 lowongan disimpan.';
  const preparedSafe = prepareTelegramMessage(safeText);
  assert.equal(preparedSafe.usedPlainTextFallback, false);
  assert.equal(preparedSafe.parseMode, 'Markdown');
});

test('T8: Multi-tab CONTENT_READY handshake only permits the orchestrator-assigned tab to scroll', () => {
  const queue = buildSessionQueue(['linkedin', 'glints'], ['data analyst'], 'Medan');
  const session: SessionState = {
    status: 'running',
    queue,
    currentIndex: 0,
    assignedTabId: 101,
    startedAt: '2026-11-23T08:00:00Z',
    updatedAt: '2026-11-23T08:00:00Z',
    dailyHarvestCount: 0,
    dailyHarvestDate: '2026-11-23',
    pauseReason: null,
    lastDiagnosticMessage: null,
  };

  const assignedCheck = verifyTabAssignment(session, 101);
  assert.equal(assignedCheck.assigned, true);
  assert.equal(assignedCheck.task?.siteId, 'linkedin');

  const otherUserTabCheck = verifyTabAssignment(session, 202);
  assert.equal(otherUserTabCheck.assigned, false);
  assert.equal(otherUserTabCheck.task, null);
});

test('T10: Selector diagnostics fails clearly when 0 cards or <70% titles filled', () => {
  const zeroCards = evaluateSelectorDiagnostics(0, []);
  assert.equal(zeroCards.passed, false);
  assert.ok(zeroCards.failureReason?.includes('0 kartu'));

  const lowTitles = evaluateSelectorDiagnostics(10, [
    { title: 'Data Analyst', company: 'PT A', url: 'https://a.com/1' },
    { title: 'IT Support', company: 'PT B', url: 'https://a.com/2' },
    { title: '', company: 'PT C', url: 'https://a.com/3' },
  ]);
  assert.equal(lowTitles.passed, false);
  assert.equal(lowTitles.titleFillRate, 20);
  assert.ok(lowTitles.failureReason?.includes('di bawah ambang wajib 70%'));
});

test('T11 & Section 5.1: CSV export starts with UTF-8 BOM and delay validator enforces min >= 2 and min <= max', () => {
  const csv = exportJobsToCsvWithBom([
    {
      id: 'glints:1',
      canonicalUrl: 'https://glints.com/jobs/1',
      source: 'Glints',
      keyword: 'data analyst',
      title: 'Data Analyst — Medan, "Sumatera Utara"',
      company: 'PT Musim Mas',
      location: 'Medan',
      employmentType: 'Penuh Waktu',
      salary: 'Rp 7.500.000',
      postedAt: 'Hari ini',
      url: 'https://glints.com/jobs/1',
      descriptionSnippet: 'Analisis data pabrik & kebun',
      mode: 'auto',
      savedAt: '2026-11-23T08:00:00Z',
      status: 'Baru',
      sheetName: 'Loker-Utama',
      syncedToSheet: false,
    },
  ]);

  assert.equal(csv.charCodeAt(0), 0xfeff, 'CSV must begin with UTF-8 BOM \\uFEFF');
  assert.ok(csv.includes('"Data Analyst — Medan, ""Sumatera Utara"""'));

  assert.equal(validateDelayConfig(1, 5).valid, false);
  assert.equal(validateDelayConfig(6, 4).valid, false);
  assert.equal(validateDelayConfig(4, 6).valid, true);
  assert.equal(cleanExtractedText('Data Engineer + Simpan ke PanenLoker'), 'Data Engineer');
});
