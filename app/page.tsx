'use client';

import React, { useEffect, useState, useCallback } from 'react';
import TopBar, { ActiveTab } from '@/components/TopBar';
import PopupAndSimulationView from '@/components/PopupAndSimulationView';
import DataTableView from '@/components/DataTableView';
import SettingsAndIntegrationsView from '@/components/SettingsAndIntegrationsView';
import ExtensionFilesAndTestsView from '@/components/ExtensionFilesAndTestsView';
import {
  ApplicationStatus,
  DEFAULT_CONFIG,
  JobRecord,
  PanenLokerConfig,
  SessionState,
  buildSessionQueue,
  deduplicateAndMergeJobs,
  exportJobsToCsvWithBom,
} from '@/lib/panenloker-core';
import { getInitialSeedJobs } from '@/lib/panenloker-simulator';

const STORAGE_KEYS = {
  CONFIG: 'panenloker_storage_config_v2',
  JOBS: 'panenloker_storage_jobsBuffer_v2',
  SESSION: 'panenloker_storage_sessionState_v2',
};

const INITIAL_SESSION: SessionState = {
  status: 'idle',
  queue: [],
  currentIndex: 0,
  assignedTabId: null,
  startedAt: null,
  updatedAt: null,
  dailyHarvestCount: 30,
  dailyHarvestDate: '2026-11-23',
  pauseReason: null,
  lastDiagnosticMessage: null,
};

export default function PanenLokerPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('popup');
  const [config, setConfig] = useState<PanenLokerConfig>(DEFAULT_CONFIG);
  const [jobs, setJobs] = useState<JobRecord[]>(() => getInitialSeedJobs());
  const [session, setSession] = useState<SessionState>(INITIAL_SESSION);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Sinkronisasi storage.local melalui event listener tanpa synchronous setState di body effect
  useEffect(() => {
    const handleStorageSync = () => {
      try {
        const savedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);
        if (savedConfig) {
          setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(savedConfig) });
        }
        const savedJobs = localStorage.getItem(STORAGE_KEYS.JOBS);
        if (savedJobs) {
          const parsed = JSON.parse(savedJobs);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setJobs(parsed);
          }
        }
        const savedSession = localStorage.getItem(STORAGE_KEYS.SESSION);
        if (savedSession) {
          setSession({ ...INITIAL_SESSION, ...JSON.parse(savedSession) });
        }
      } catch {
        // Gunakan nilai bawaan bila gagal membaca storage
      }
    };

    const timer = window.setTimeout(handleStorageSync, 0);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  // Simpan setiap perubahan ke localStorage seperti storage.local di ekstensi
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(config));
    } catch {}
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobs));
    } catch {}
  }, [jobs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    } catch {}
  }, [session]);

  const handleUpdateConfig = useCallback((patch: Partial<PanenLokerConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStartSession = () => {
    const queue = buildSessionQueue(
      config.selectedSites,
      config.keywords,
      config.location
    );
    if (queue.length === 0) return;
    queue[0].status = 'running';

    const nextSession: SessionState = {
      ...session,
      status: 'running',
      queue,
      currentIndex: 0,
      assignedTabId: 101,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pauseReason: null,
      lastDiagnosticMessage: null,
    };
    setSession(nextSession);
    setStatusBanner(
      `Sesi berantai dimulai: ${queue.length} tugas dijadwalkan pada Tab #101 (${queue[0].siteName} — "${queue[0].keyword}").`
    );
  };

  const handlePauseSession = () => {
    setSession((prev) => ({
      ...prev,
      status: 'paused',
      updatedAt: new Date().toISOString(),
      pauseReason: 'Dijeda oleh pengguna. Putaran scroll dan indeks kata kunci dipertahankan.',
    }));
    setStatusBanner('Sesi dijeda seketika tanpa kehilangan progres putaran scroll (Skenario T3).');
  };

  const handleResumeSession = () => {
    setSession((prev) => ({
      ...prev,
      status: 'running',
      updatedAt: new Date().toISOString(),
      pauseReason: null,
    }));
    setStatusBanner('Sesi dilanjutkan dari putaran scroll dan kata kunci yang sama (Skenario T3).');
  };

  const handleStopSession = () => {
    setSession((prev) => ({
      ...prev,
      status: 'stopped',
      updatedAt: new Date().toISOString(),
      pauseReason: 'Dihentikan dengan aman oleh pengguna. Seluruh data yang sudah terkumpul tetap tersimpan.',
    }));
    setStatusBanner(
      `Sesi dihentikan dengan aman. Seluruh ${jobs.length} lowongan unik tetap tersimpan di penyimpanan lokal (Skenario T4).`
    );
  };

  const handleSimulateCaptcha = () => {
    setSession((prev) => ({
      ...prev,
      status: 'paused',
      updatedAt: new Date().toISOString(),
      pauseReason:
        'Terdeteksi CAPTCHA / Tembok Login (Authwall). Sesi dijeda otomatis & notifikasi Telegram dikirim.',
    }));
    setStatusBanner(
      'Proteksi Anti-Bot: CAPTCHA atau Authwall terdeteksi — sesi dijeda otomatis & menunggu pengguna menyelesaikan verifikasi.'
    );
  };

  const handleSimulateWorkerRestart = () => {
    setStatusBanner(
      `Pemulihan Background Service Worker (T9): State sesi (${session.queue.length} tugas, status "${session.status}", tab #${session.assignedTabId || 101}) dipulihkan utuh dari storage.local.`
    );
  };

  const handleCompleteCurrentTaskWithBatch = (
    incomingBatch: JobRecord[],
    diagnosticFailure?: string | null
  ) => {
    if (diagnosticFailure) {
      setStatusBanner(diagnosticFailure);
      return;
    }

    const merged = deduplicateAndMergeJobs(jobs, incomingBatch);
    setJobs(merged.jobs);

    setSession((prev) => {
      const updatedQueue = [...prev.queue];
      if (updatedQueue[prev.currentIndex]) {
        updatedQueue[prev.currentIndex] = {
          ...updatedQueue[prev.currentIndex],
          status: 'completed',
          collectedCount: incomingBatch.length,
        };
      }
      const nextIndex = prev.currentIndex + 1;
      const isAllDone = updatedQueue.length > 0 && nextIndex >= updatedQueue.length;
      if (!isAllDone && updatedQueue[nextIndex]) {
        updatedQueue[nextIndex] = {
          ...updatedQueue[nextIndex],
          status: 'running',
        };
      }

      return {
        ...prev,
        status: isAllDone ? 'completed' : prev.status,
        queue: updatedQueue,
        currentIndex: isAllDone ? prev.currentIndex : nextIndex,
        dailyHarvestCount: prev.dailyHarvestCount + merged.addedCount,
        updatedAt: new Date().toISOString(),
      };
    });

    setStatusBanner(
      `Ekstraksi selesai: +${merged.addedCount} lowongan unik baru disimpan, ${merged.updatedCount} lowongan yang sudah ada diperbarui tanpa duplikat (Total: ${merged.jobs.length} lowongan).`
    );
  };

  const handleSaveManualJob = (job: JobRecord) => {
    const merged = deduplicateAndMergeJobs(jobs, [job]);
    setJobs(merged.jobs);
    setStatusBanner(
      merged.addedCount > 0
        ? `Lowongan "${job.title}" (${job.company || job.source}) berhasil disimpan ke PanenLoker.`
        : `Lowongan "${job.title}" sudah ada di penyimpanan (URL kanonik sama) — data diperbarui tanpa membuat baris ganda (T5).`
    );
  };

  const handleUpdateJobStatus = (jobId: string, status: ApplicationStatus) => {
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, status } : j))
    );
  };

  const handleDeleteJob = (jobId: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  };

  const handleClearAllJobs = () => {
    setJobs([]);
    setStatusBanner('Seluruh data lowongan di penyimpanan lokal telah dikosongkan.');
  };

  const handleSyncSheetsNow = () => {
    if (config.dryRun) {
      setStatusBanner(
        'Mode Uji Coba (Dry Run) aktif: data disimpan lokal saja dan tidak dikirim ke Google Sheets.'
      );
      return;
    }
    setJobs((prev) => prev.map((j) => ({ ...j, syncedToSheet: true })));
    setStatusBanner(
      `Berhasil menyinkronkan ${jobs.length} lowongan unik ke Google Sheets (Sheet: "${config.activeSheetName}").`
    );
  };

  const handleExportCsv = () => {
    const csvWithBom = exportJobsToCsvWithBom(jobs);
    const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `panenloker-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusBanner(
      `Berkas CSV (${jobs.length} baris) dengan UTF-8 BOM berhasil diunduh — siap dibuka di Excel Windows (T11).`
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(jobs, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `panenloker-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusBanner(`Berkas JSON (${jobs.length} lowongan) berhasil diunduh.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onExportCsv={handleExportCsv}
        totalJobs={jobs.length}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-6">
        {activeTab === 'popup' && (
          <PopupAndSimulationView
            config={config}
            onUpdateConfig={handleUpdateConfig}
            session={session}
            onStartSession={handleStartSession}
            onPauseSession={handlePauseSession}
            onResumeSession={handleResumeSession}
            onStopSession={handleStopSession}
            onSimulateCaptcha={handleSimulateCaptcha}
            onSimulateWorkerRestart={handleSimulateWorkerRestart}
            onCompleteCurrentTaskWithBatch={handleCompleteCurrentTaskWithBatch}
            onSaveManualJob={handleSaveManualJob}
            onSyncSheetsNow={handleSyncSheetsNow}
            onExportCsv={handleExportCsv}
            onNavigateTab={setActiveTab}
            jobs={jobs}
            statusBanner={statusBanner}
          />
        )}

        {activeTab === 'data' && (
          <DataTableView
            jobs={jobs}
            activeSheetName={config.activeSheetName}
            onUpdateJobStatus={handleUpdateJobStatus}
            onDeleteJob={handleDeleteJob}
            onClearAllJobs={handleClearAllJobs}
            onAddManualJob={handleSaveManualJob}
            onExportCsv={handleExportCsv}
            onExportJson={handleExportJson}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsAndIntegrationsView
            config={config}
            onUpdateConfig={handleUpdateConfig}
            totalJobs={jobs.length}
            onSyncAllToSheets={handleSyncSheetsNow}
          />
        )}

        {activeTab === 'files' && <ExtensionFilesAndTestsView />}
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>
          PanenLoker — WebExtensions Manifest V3 (Firefox 115+ &amp; Chromium) · 12 Portal Lowongan Kerja Indonesia
        </span>
        <span>
          Penyimpanan Lokal · Google Sheets (Apps Script) · Bot Telegram · Ekspor CSV UTF-8 BOM &amp; JSON
        </span>
      </footer>
    </div>
  );
}
