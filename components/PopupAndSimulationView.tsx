'use client';

import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Square,
  FileSpreadsheet,
  Download,
  ArrowUpRight,
  ShieldAlert,
  RefreshCw,
  Check,
  BookmarkPlus,
  Layers,
} from 'lucide-react';
import {
  JobRecord,
  PanenLokerConfig,
  SITES_REGISTRY,
  SessionState,
  validateDelayConfig,
  verifyTabAssignment,
} from '@/lib/panenloker-core';
import {
  SimulatedDomCard,
  generateLinkedInDualPaneCards,
  runAdapterExtractionOnSimulatedDom,
} from '@/lib/panenloker-simulator';
import { ActiveTab } from './TopBar';

interface PopupAndSimulationViewProps {
  config: PanenLokerConfig;
  onUpdateConfig: (patch: Partial<PanenLokerConfig>) => void;
  session: SessionState;
  onStartSession: () => void;
  onPauseSession: () => void;
  onResumeSession: () => void;
  onStopSession: () => void;
  onSimulateCaptcha: () => void;
  onSimulateWorkerRestart: () => void;
  onCompleteCurrentTaskWithBatch: (jobs: JobRecord[], diagnosticMsg?: string | null) => void;
  onSaveManualJob: (job: JobRecord) => void;
  onSyncSheetsNow: () => void;
  onExportCsv: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  jobs: JobRecord[];
  statusBanner: string | null;
}

export default function PopupAndSimulationView({
  config,
  onUpdateConfig,
  session,
  onStartSession,
  onPauseSession,
  onResumeSession,
  onStopSession,
  onSimulateCaptcha,
  onSimulateWorkerRestart,
  onCompleteCurrentTaskWithBatch,
  onSaveManualJob,
  onSyncSheetsNow,
  onExportCsv,
  onNavigateTab,
  jobs,
  statusBanner,
}: PopupAndSimulationViewProps) {
  const [keywordsText, setKeywordsText] = useState(config.keywords.join('\n'));
  const [selectedSimSiteId, setSelectedSimSiteId] = useState<string>('linkedin');
  const [linkedInViewMode, setLinkedInViewMode] = useState<'login-dual-pane' | 'public-cards'>('login-dual-pane');
  const [simulatedCards, setSimulatedCards] = useState<SimulatedDomCard[]>(() =>
    generateLinkedInDualPaneCards('data analyst', config.location || 'Medan', 28)
  );
  const [savedManualCardIds, setSavedManualCardIds] = useState<Record<string, boolean>>({});
  const [lastExtractionReport, setLastExtractionReport] = useState<{
    extractedCount: number;
    ignoredRightPaneCount: number;
    titleFillRate: number;
    passed: boolean;
    message: string;
  } | null>(null);
  const [tabHandshakeCheck, setTabHandshakeCheck] = useState<{
    tab101Assigned: boolean;
    tab202Assigned: boolean;
  } | null>(null);

  const delayValidation = validateDelayConfig(config.minScrollDelaySec, config.maxScrollDelaySec);

  const totalTasks = session.queue.length;
  const completedOrCurrent =
    session.status === 'completed'
      ? totalTasks
      : totalTasks > 0
      ? Math.min(session.currentIndex + (session.status === 'running' || session.status === 'paused' ? 1 : 0), totalTasks)
      : 0;
  const progressPercent =
    totalTasks > 0
      ? session.status === 'completed'
        ? 100
        : Math.round((session.currentIndex / totalTasks) * 100)
      : 0;

  const currentTask = session.queue[session.currentIndex] ?? null;

  const handleKeywordsChange = (val: string) => {
    setKeywordsText(val);
    const parsed = val
      .split('\n')
      .map((k) => k.trim())
      .filter(Boolean);
    onUpdateConfig({ keywords: parsed });
  };

  const handleToggleSite = (siteId: string) => {
    const exists = config.selectedSites.includes(siteId);
    const next = exists
      ? config.selectedSites.filter((id) => id !== siteId)
      : [...config.selectedSites, siteId];
    onUpdateConfig({ selectedSites: next });
  };

  const handleRunDualPaneExtraction = () => {
    const activeKeyword = currentTask?.keyword || config.keywords[0] || 'data analyst';
    const activeSite = currentTask?.siteId || selectedSimSiteId;
    const cardsToProcess = generateLinkedInDualPaneCards(
      activeKeyword,
      config.location || 'Medan',
      28
    );
    setSimulatedCards(cardsToProcess);

    const { extractedJobs, ignoredRightPaneCount, diagnostics } =
      runAdapterExtractionOnSimulatedDom(
        cardsToProcess,
        activeSite,
        activeKeyword,
        config.activeSheetName
      );

    setLastExtractionReport({
      extractedCount: extractedJobs.length,
      ignoredRightPaneCount,
      titleFillRate: diagnostics.titleFillRate,
      passed: diagnostics.passed,
      message: diagnostics.passed
        ? `Berhasil mengekstrak ${extractedJobs.length} lowongan unik dari daftar panel kiri (${ignoredRightPaneCount} elemen panel detail kanan diabaikan, 100% bebas kontaminasi tombol simpan).`
        : diagnostics.failureReason || 'Ekstraksi gagal.',
    });

    onCompleteCurrentTaskWithBatch(extractedJobs, diagnostics.failureReason);
  };

  const handleVerifyMultiTabIsolation = () => {
    const activeSession: SessionState =
      session.status === 'running'
        ? session
        : {
            ...session,
            status: 'running',
            assignedTabId: 101,
            queue:
              session.queue.length > 0
                ? session.queue
                : [
                    {
                      taskId: 'linkedin__data-analyst',
                      siteId: 'linkedin',
                      siteName: 'LinkedIn Indonesia',
                      keyword: 'data analyst',
                      location: config.location,
                      searchUrl: 'https://www.linkedin.com/jobs/search/?keywords=data+analyst&location=Medan',
                      status: 'running',
                      currentScrollRound: 1,
                      collectedCount: 10,
                    },
                  ],
          };
    const check101 = verifyTabAssignment(activeSession, 101);
    const check202 = verifyTabAssignment(activeSession, 202);
    setTabHandshakeCheck({
      tab101Assigned: check101.assigned,
      tab202Assigned: check202.assigned,
    });
  };

  const handleManualSaveCard = (card: SimulatedDomCard) => {
    const cleanedTitle = card.title.replace(/\+\s*Simpan ke PanenLoker/gi, '').trim();
    const job: JobRecord = {
      id: `${selectedSimSiteId}:${card.id}`,
      canonicalUrl: card.url.split('?')[0],
      source: SITES_REGISTRY.find((s) => s.id === selectedSimSiteId)?.name || 'LinkedIn Indonesia',
      keyword: 'simpan manual',
      title: cleanedTitle,
      company: card.company,
      location: card.location,
      employmentType: card.employmentType,
      salary: card.salary,
      postedAt: card.postedAt,
      url: card.url.split('?')[0],
      descriptionSnippet: card.snippet,
      mode: 'manual',
      savedAt: new Date().toISOString(),
      status: 'Baru',
      sheetName: config.activeSheetName,
      syncedToSheet: false,
    };
    onSaveManualJob(job);
    setSavedManualCardIds((prev) => ({ ...prev, [card.id]: true }));
  };

  const leftPanelCards = simulatedCards.filter((c) => c.panel === 'left-list');
  const rightPanelCards = simulatedCards.filter((c) => c.panel === 'right-detail');

  return (
    <div className="space-y-6">
      {/* Banner Konteks & Ringkasan */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <h1 className="text-xl font-bold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
            Kendali Sesi Berantai &amp; Simulator Ekstraksi 12 Portal Lowongan Indonesia
          </h1>
          <p className="text-sm text-slate-600">
            Atur kata kunci, lokasi, dan situs pada Popup di kiri, lalu jalankan sesi berantai atau uji ekstraksi dua panel LinkedIn di kanan. Seluruh state disimpan otomatis di penyimpanan lokal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 shrink-0 font-mono tabular-nums">
          <div>
            <span className="text-slate-500 block">Lowongan Unik</span>
            <strong className="text-base text-slate-900">{jobs.length}</strong>
          </div>
          <span aria-hidden="true" className="text-slate-300">/</span>
          <div>
            <span className="text-slate-500 block">Kuota Harian</span>
            <strong className="text-base text-slate-900">
              {session.dailyHarvestCount} / {config.dailyLimit}
            </strong>
          </div>
          <span aria-hidden="true" className="text-slate-300">/</span>
          <div>
            <span className="text-slate-500 block">Sheet Aktif</span>
            <strong className="text-base text-emerald-700">{config.activeSheetName}</strong>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-sm font-medium flex items-center justify-between"
        >
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Split 2-Column Layout: Left = Authentic Popup UI (5.1), Right = Live Target Tab & Dual-Pane Extractor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT COLUMN: POPUP KENDALI (Section 5.1) */}
        <section
          aria-label="Popup Kendali PanenLoker"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Popup Kendali PanenLoker</h2>
                <p className="text-xs text-slate-500">WebExtensions Manifest V3 · Firefox 115+ &amp; Chromium</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('data')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Buka Halaman Data</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Kata Kunci */}
            <div>
              <label htmlFor="popup-keywords" className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Kunci (satu kata kunci per baris, disimpan otomatis)
              </label>
              <textarea
                id="popup-keywords"
                rows={3}
                value={keywordsText}
                onChange={(e) => handleKeywordsChange(e.target.value)}
                placeholder={'it support\ndata analyst\nfrontend developer'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
              />
            </div>

            {/* Lokasi */}
            <div>
              <label htmlFor="popup-location" className="block text-xs font-semibold text-slate-700 mb-1">
                Lokasi Pencarian
              </label>
              <input
                id="popup-location"
                type="text"
                value={config.location}
                onChange={(e) => onUpdateConfig({ location: e.target.value })}
                placeholder="Contoh: Medan, Jakarta, Remote"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Pilih Situs (Grid 12 Situs) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-700 font-mono tabular-nums">
                  Pilih Situs ({config.selectedSites.length} dari 12 terpilih)
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ selectedSites: SITES_REGISTRY.map((s) => s.id) })}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ selectedSites: [] })}
                    className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-md">
                {SITES_REGISTRY.map((site) => {
                  const checked = config.selectedSites.includes(site.id);
                  return (
                    <label
                      key={site.id}
                      className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleSite(site.id)}
                        className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span className="truncate" title={`${site.name} (${site.domain})`}>
                        {site.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Delay Scroll */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Delay Scroll Acak (detik · minimum 2 detik)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="min-delay-input" className="block text-xs text-slate-500 mb-0.5">
                    Minimum (detik)
                  </label>
                  <input
                    id="min-delay-input"
                    type="number"
                    min={1}
                    max={60}
                    value={config.minScrollDelaySec}
                    onChange={(e) => onUpdateConfig({ minScrollDelaySec: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="max-delay-input" className="block text-xs text-slate-500 mb-0.5">
                    Maksimum (detik)
                  </label>
                  <input
                    id="max-delay-input"
                    type="number"
                    min={1}
                    max={60}
                    value={config.maxScrollDelaySec}
                    onChange={(e) => onUpdateConfig({ maxScrollDelaySec: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md font-mono tabular-nums"
                  />
                </div>
              </div>
              {!delayValidation.valid && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">
                  {delayValidation.error}
                </p>
              )}
            </div>

            {/* Kendali Sesi: Mulai, Jeda, Lanjut, Stop */}
            <div className="pt-1">
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kendali Sesi Berantai
              </span>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={onStartSession}
                  disabled={
                    !delayValidation.valid ||
                    config.selectedSites.length === 0 ||
                    config.keywords.length === 0 ||
                    session.status === 'running' ||
                    session.status === 'paused'
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Mulai</span>
                </button>
                <button
                  type="button"
                  onClick={onPauseSession}
                  disabled={session.status !== 'running'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Jeda</span>
                </button>
                <button
                  type="button"
                  onClick={onResumeSession}
                  disabled={session.status !== 'paused'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-md hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Lanjut</span>
                </button>
                <button
                  type="button"
                  onClick={onStopSession}
                  disabled={session.status !== 'running' && session.status !== 'paused'}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-300 rounded-md hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </button>
              </div>
            </div>

            {/* Bilah Progres */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="font-semibold text-slate-800">
                  Tugas {completedOrCurrent} dari {totalTasks} — {progressPercent}%
                </span>
                <span className="text-slate-600">
                  Status: <strong className="text-slate-900">{session.status}</strong>
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${progressPercent / 100})` }}
                />
              </div>
              {currentTask && (
                <p className="text-xs text-slate-600 truncate">
                  Tugas Aktif: <strong>{currentTask.siteName}</strong> · Kata kunci:{' '}
                  <strong>{currentTask.keyword}</strong> ({currentTask.location})
                </p>
              )}
              {session.pauseReason && (
                <p className="text-xs text-amber-800 font-medium">
                  Catatan Sesi: {session.pauseReason}
                </p>
              )}
            </div>

            {/* Aksi Data */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onSyncSheetsNow}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Kirim ke Sheets</span>
              </button>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-slate-700" />
                <span>Unduh CSV</span>
              </button>
            </div>
          </div>

          {/* Daftar Lowongan Tersimpan Terbaru */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-700">
                Lowongan Tersimpan Terbaru ({jobs.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('data')}
                className="text-xs text-emerald-700 font-medium hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>
            <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md max-h-40 overflow-y-auto bg-slate-50">
              {jobs.slice(0, 5).map((job) => (
                <li key={job.id} className="px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{job.title}</p>
                    <p className="text-slate-500 truncate">
                      {job.company || 'Tanpa Perusahaan'} · {job.location} · {job.source}
                    </p>
                  </div>
                  <span className="text-slate-500 font-mono shrink-0">{job.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* RIGHT COLUMN: SIMULATOR TAB PORTAL & DUAL-PANE LINKEDIN INSPECTOR (Sections 7 & 8) */}
        <section
          aria-label="Simulator Ekstraksi Dua Panel LinkedIn dan Portal Loker"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Inspektor DOM &amp; Simulator Tab Pencarian (Aturan Bagian 7 &amp; 8)
                </h2>
                <p className="text-xs text-slate-500">
                  Verifikasi visual ekstraksi daftar kiri vs eksklusi panel detail kanan pada LinkedIn Indonesia &amp; 11 situs lainnya
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="sim-site-select" className="sr-only">
                  Pilih Portal Simulasi
                </label>
                <select
                  id="sim-site-select"
                  value={selectedSimSiteId}
                  onChange={(e) => setSelectedSimSiteId(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white"
                >
                  {SITES_REGISTRY.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.scrollMode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Baris Aksi Uji Coba Cepat (Ekstraksi 28 Kartu, Handshake T8, CAPTCHA, Restart Background T9) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunDualPaneExtraction}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Jalankan Ekstraksi Daftar Kiri (28 Kartu LinkedIn Medan)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setLinkedInViewMode((m) =>
                    m === 'login-dual-pane' ? 'public-cards' : 'login-dual-pane'
                  )
                }
                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 cursor-pointer whitespace-nowrap"
              >
                Mode Tampilan: {linkedInViewMode === 'login-dual-pane' ? 'Login (2 Panel)' : 'Publik (base-card)'}
              </button>

              <button
                type="button"
                onClick={handleVerifyMultiTabIsolation}
                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Uji Isolasi Multi-Tab (T8)
              </button>

              <button
                type="button"
                onClick={onSimulateCaptcha}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Simulasi CAPTCHA / Authwall</span>
              </button>

              <button
                type="button"
                onClick={onSimulateWorkerRestart}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Uji Restart Background (T9)</span>
              </button>
            </div>

            {lastExtractionReport && (
              <div className="p-3 rounded-md border border-emerald-200 bg-emerald-50/70 text-xs text-slate-800 space-y-1">
                <div className="flex items-center justify-between font-semibold text-emerald-900">
                  <span>Hasil Diagnostik Adapter ({selectedSimSiteId.toUpperCase()})</span>
                  <span className="font-mono tabular-nums">
                    Kartu Kiri: {lastExtractionReport.extractedCount} · Panel Kanan Diabaikan:{' '}
                    {lastExtractionReport.ignoredRightPaneCount} · Judul Terisi: {lastExtractionReport.titleFillRate}%
                  </span>
                </div>
                <p>{lastExtractionReport.message}</p>
              </div>
            )}

            {tabHandshakeCheck && (
              <div className="p-3 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-700 font-mono">
                Handshake CONTENT_READY (T8): Tab #101 (Ditugaskan Orkestrator) ={' '}
                <strong className="text-emerald-700">
                  {tabHandshakeCheck.tab101Assigned ? 'SCROLL AKTIF' : 'DITOLAK'}
                </strong>{' '}
                · Tab #202 (Tab Loker Lain yang Dibuka Pengguna) ={' '}
                <strong className="text-slate-900">
                  {tabHandshakeCheck.tab202Assigned ? 'SCROLL AKTIF' : 'DIABAIKAN (AMAN)'}
                </strong>
              </div>
            )}

            {/* Visualisasi Dua Panel: Panel Kiri (Sumber Ekstraksi) vs Panel Kanan (Detail / Ditolak) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* PANEL KIRI: Daftar Hasil Pencarian */}
              <div className="md:col-span-7 border border-slate-200 rounded-md bg-slate-50 p-3 flex flex-col">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                  <div>
                    <h3 className="text-xs font-bold text-emerald-800">
                      Panel Kiri: Daftar Hasil Pencarian (Sumber Kartu)
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {linkedInViewMode === 'login-dual-pane'
                        ? 'ul.jobs-search__results-list > li[data-occludable-job-id]'
                        : 'div.base-card.job-search-card'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                    {leftPanelCards.length} kartu
                  </span>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {leftPanelCards.slice(0, 12).map((card, idx) => {
                    const displayTitle = card.title.replace(/\+\s*Simpan ke PanenLoker/gi, '').trim();
                    const isSaved = Boolean(savedManualCardIds[card.id]);
                    return (
                      <article
                        key={card.id}
                        className="p-2.5 bg-white border border-slate-200 rounded-md space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-mono text-slate-400">
                              #{idx + 1} · ID {card.id}
                            </span>
                            <h4 className="text-xs font-bold text-slate-900">{displayTitle}</h4>
                            <p className="text-xs text-slate-600">
                              {card.company} · {card.location}
                            </p>
                          </div>
                          {config.injectSaveButtons && (
                            <button
                              type="button"
                              data-panenloker="save-btn"
                              onClick={() => handleManualSaveCard(card)}
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isSaved
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Tersimpan</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3 h-3" />
                                  <span>+ Simpan ke PanenLoker</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span>{card.employmentType}</span>
                          {card.salary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-700">{card.salary}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{card.postedAt}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* PANEL KANAN: Panel Detail Perusahaan yang Terbuka Otomatis (Wajib Diabaikan - Aturan 1) */}
              <div className="md:col-span-5 border border-slate-200 rounded-md bg-slate-100/70 p-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="pb-2 border-b border-slate-200">
                    <h3 className="text-xs font-bold text-slate-700">
                      Panel Kanan: Detail Lowongan / Perusahaan (Diabaikan)
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono">
                      .scaffold-layout__detail / .jobs-search__job-details
                    </p>
                  </div>
                  <p className="text-xs text-slate-600">
                    Sesuai <strong>Aturan 1 Bagian 7</strong>, panel detail kanan yang terbuka otomatis <strong>dilarang menjadi sumber kartu</strong> agar tidak mengulang kegagalan versi lama.
                  </p>
                  <div className="space-y-2 pt-1">
                    {rightPanelCards.map((trap) => (
                      <div
                        key={trap.id}
                        className="p-2.5 bg-white/60 border border-dashed border-slate-300 rounded text-xs text-slate-500 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-700">{trap.title}</span>
                          <span className="text-[11px] font-mono font-semibold text-red-700 whitespace-nowrap shrink-0">
                            DITOLAK ADAPTER
                          </span>
                        </div>
                        <p className="text-[11px]">{trap.snippet}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-800">Ringkasan Proteksi Ekstraksi Aktif:</p>
                  <p>1. Kontainer scroll ditemukan dinamis dari leluhur kartu pertama.</p>
                  <p>2. Atribut <code className="font-mono">data-panenloker</code> dihapus sebelum baca judul.</p>
                  <p>3. Tanpa nilai pengganti palsu (kartu tanpa judul dibuang).</p>
                </div>
              </div>
            </div>
          </div>

          {/* Antrean Tugas Sesi Berantai */}
          <div className="pt-3 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-700 mb-2">
              Antrean Tugas Sesi Berantai ({session.queue.length} tugas)
            </h3>
            {session.queue.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada antrean aktif. Pilih situs dan kata kunci di Popup kiri lalu tekan <strong>Mulai</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-28 overflow-y-auto">
                {session.queue.map((t, idx) => (
                  <div
                    key={t.taskId}
                    className={`px-2.5 py-1.5 rounded border text-xs flex items-center justify-between gap-2 font-mono ${
                      idx === session.currentIndex && session.status === 'running'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold'
                        : t.status === 'completed'
                        ? 'border-slate-200 bg-slate-50 text-slate-600'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      {idx + 1}. {t.siteName} [{t.keyword}]
                    </span>
                    <span className="shrink-0 text-[11px]">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
