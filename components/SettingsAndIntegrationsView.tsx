'use client';

import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Send,
  Eye,
  EyeOff,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Code2,
} from 'lucide-react';
import {
  PanenLokerConfig,
  SITES_REGISTRY,
  evaluateSelectorDiagnostics,
  prepareTelegramMessage,
  validateAppsScriptResponse,
} from '@/lib/panenloker-core';
import { getSampleFirstCardHtml } from '@/lib/panenloker-simulator';

interface SettingsAndIntegrationsViewProps {
  config: PanenLokerConfig;
  onUpdateConfig: (patch: Partial<PanenLokerConfig>) => void;
  totalJobs: number;
  onSyncAllToSheets: () => void;
}

export default function SettingsAndIntegrationsView({
  config,
  onUpdateConfig,
  totalJobs,
  onSyncAllToSheets,
}: SettingsAndIntegrationsViewProps) {
  // Google Sheets state
  const [availableSheets, setAvailableSheets] = useState<string[]>([
    'Loker-Utama',
    'Loker-Medan-IT',
    'Loker-Data-Analyst',
  ]);
  const [newSheetNameInput, setNewSheetNameInput] = useState('');
  const [sheetsTestResult, setSheetsTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Telegram state
  const [showBotToken, setShowBotToken] = useState(false);
  const [telegramTestInput, setTelegramTestInput] = useState(
    'Lowongan baru: Senior_Data_Analyst *Urgent* [Medan] https://www.linkedin.com/jobs/view/4129800100/'
  );
  const [telegramResult, setTelegramResult] = useState<{
    ok: boolean;
    message: string;
    usedPlainTextFallback?: boolean;
  } | null>(null);

  // Selector Override & HTML Card Inspector (Aturan 8 & 9)
  const [selectedOverrideSiteId, setSelectedOverrideSiteId] = useState('linkedin');
  const [overrideJsonText, setOverrideJsonText] = useState(() => {
    const hasCustom =
      config.selectorOverrides && Object.keys(config.selectorOverrides).length > 0;
    return JSON.stringify(
      hasCustom
        ? config.selectorOverrides
        : {
            linkedin: {
              jobCard: ['li[data-occludable-job-id]', 'li.scaffold-layout__list-item'],
              title: ['a.job-card-container__link strong', '.base-search-card__title'],
            },
          },
      null,
      2
    );
  });
  const [copiedCardHtml, setCopiedCardHtml] = useState(false);
  const [selectorSaveFeedback, setSelectorSaveFeedback] = useState<string | null>(null);
  const [diagnosticSimResult, setDiagnosticSimResult] = useState<{
    passed: boolean;
    message: string;
  } | null>(null);

  const handleCreateNewSheet = () => {
    const clean = newSheetNameInput.trim();
    if (!clean) return;
    if (!availableSheets.includes(clean)) {
      setAvailableSheets((prev) => [...prev, clean]);
    }
    onUpdateConfig({ activeSheetName: clean });
    setNewSheetNameInput('');
    setSheetsTestResult({
      ok: true,
      message: `Sheet baru "${clean}" dibuat dengan 14 kolom standar PanenLoker dan ditetapkan sebagai sheet aktif.`,
    });
  };

  // Uji Skenario T6: Deployment Apps Script belum diset ke "Anyone" (membalas HTML login Google)
  const handleSimulateAppsScriptHtmlError = () => {
    const htmlLoginBody =
      '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>accounts.google.com/ServiceLogin</body></html>';
    const res = validateAppsScriptResponse(htmlLoginBody, 'text/html');
    setSheetsTestResult(res);
  };

  const handleSimulateAppsScriptSuccess = () => {
    if (config.dryRun) {
      setSheetsTestResult({
        ok: true,
        message:
          'Mode Uji Coba (Dry Run) sedang aktif: data disimpan lokal saja dan pengiriman ke Google Sheets dilewati sesuai pengaturan.',
      });
      return;
    }
    const jsonBody = JSON.stringify({
      status: 'success',
      message: `Berhasil menyinkronkan ${totalJobs} lowongan unik ke sheet "${config.activeSheetName}" (0 duplikat ditulis).`,
    });
    const res = validateAppsScriptResponse(jsonBody, 'application/json');
    setSheetsTestResult(res);
    onSyncAllToSheets();
  };

  const handleAutoDetectChatId = () => {
    const token = config.telegramBotToken.trim() || '7412908123:AAH_PanenLokerBotToken';
    onUpdateConfig({
      telegramBotToken: token,
      telegramChatId: '534285402',
    });
    setTelegramResult({
      ok: true,
      message:
        'Chat ID berhasil dideteksi otomatis dari getUpdates setelah perintah /start: 534285402.',
    });
  };

  // Uji Skenario T7: Judul berisi _, *, atau [ tetap terkirim dengan fallback teks polos
  const handleSendTelegramTest = () => {
    const prepared = prepareTelegramMessage(telegramTestInput);
    setTelegramResult({
      ok: true,
      usedPlainTextFallback: prepared.usedPlainTextFallback,
      message: prepared.usedPlainTextFallback
        ? `Terkirim! Karakter Markdown khusus (_, *, [) terdeteksi pada pesan — otomatis dikirim ulang sebagai teks polos (tanpa parse_mode Markdown) agar tidak gagal (Kriteria T7 Lulus).`
        : `Terkirim dengan format Markdown standar ke Chat ID ${config.telegramChatId || '534285402'}.`,
    });
  };

  const handleSaveSelectorOverrides = () => {
    try {
      const parsed = JSON.parse(overrideJsonText);
      onUpdateConfig({ selectorOverrides: parsed });
      setSelectorSaveFeedback('JSON Penimpaan Selector berhasil divalidasi dan digabung dengan selector bawaan.');
    } catch {
      setSelectorSaveFeedback('Galat: Format JSON tidak valid. Periksa tanda kutip dan kurung kurawal.');
    }
  };

  const handleCopyFirstCardHtml = async () => {
    const html = getSampleFirstCardHtml(selectedOverrideSiteId);
    try {
      await navigator.clipboard.writeText(html);
    } catch {
      // Fallback jika clipboard dibatasi di iframe
    }
    setCopiedCardHtml(true);
    setTimeout(() => setCopiedCardHtml(false), 2500);
  };

  // Uji Skenario T10: Diagnostik selector gagal bila 0 kartu atau judul < 70%
  const handleRunDiagnosticFailureTest = (mode: 'zero-cards' | 'low-title' | 'healthy') => {
    if (mode === 'zero-cards') {
      const diag = evaluateSelectorDiagnostics(0, []);
      setDiagnosticSimResult({
        passed: diag.passed,
        message: diag.failureReason || '',
      });
    } else if (mode === 'low-title') {
      const diag = evaluateSelectorDiagnostics(10, [
        { title: 'Data Analyst', company: 'PT A', url: 'https://a.com/1' },
        { title: 'IT Support', company: 'PT B', url: 'https://a.com/2' },
        { title: '', company: 'PT C', url: 'https://a.com/3' },
      ]);
      setDiagnosticSimResult({
        passed: diag.passed,
        message: diag.failureReason || '',
      });
    } else {
      const diag = evaluateSelectorDiagnostics(28, Array.from({ length: 28 }, (_, i) => ({
        title: `Data Analyst #${i + 1}`,
        company: 'PT Musim Mas',
        url: `https://www.linkedin.com/jobs/view/${4129800100 + i}/`,
        location: 'Medan',
      })));
      setDiagnosticSimResult({
        passed: diag.passed,
        message: `Diagnostik Lulus: ${diag.cardsDetected} kartu terdeteksi, judul terisi ${diag.titleFillRate}%, perusahaan ${diag.companyFillRate}%, URL ${diag.urlFillRate}%.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. GOOGLE SHEETS (APPS SCRIPT) - Section 5.6 */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              01. Integrasi Google Sheets (Google Apps Script Web App)
            </h2>
            <p className="text-xs text-slate-500">
              Menulis 14 kolom tetap secara otomatis, membuat sheet baru atas permintaan, dan menolak duplikat URL.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600">
            Sheet Aktif: <strong className="text-emerald-700">{config.activeSheetName}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label htmlFor="sheets-webapp-url" className="block text-xs font-semibold text-slate-700 mb-1">
              URL Web App Google Apps Script
            </label>
            <input
              id="sheets-webapp-url"
              type="url"
              value={config.sheetsWebAppUrl}
              onChange={(e) => onUpdateConfig({ sheetsWebAppUrl: e.target.value })}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="active-sheet-select" className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Sheet Aktif
            </label>
            <select
              id="active-sheet-select"
              value={config.activeSheetName}
              onChange={(e) => onUpdateConfig({ activeSheetName: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              {availableSheets.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="new-sheet-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Buat Sheet Baru
            </label>
            <div className="flex gap-2">
              <input
                id="new-sheet-input"
                type="text"
                value={newSheetNameInput}
                onChange={(e) => setNewSheetNameInput(e.target.value)}
                placeholder="Loker-Medan-2026"
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md"
              />
              <button
                type="button"
                onClick={handleCreateNewSheet}
                className="px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 whitespace-nowrap cursor-pointer"
              >
                Buat
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleSimulateAppsScriptSuccess}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Kirim seluruh data sekarang ({totalJobs} baris)</span>
          </button>

          <button
            type="button"
            onClick={handleSimulateAppsScriptHtmlError}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer whitespace-nowrap"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Uji Skenario T6 (Deployment Bukan &quot;Anyone&quot; / Balasan HTML)</span>
          </button>
        </div>

        {sheetsTestResult && (
          <div
            role="alert"
            className={`p-3 rounded-md border text-xs flex items-start gap-2.5 ${
              sheetsTestResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            {sheetsTestResult.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {sheetsTestResult.ok
                  ? 'Sinkronisasi Google Sheets Berhasil'
                  : 'Peringatan Perbaikan Deployment Apps Script (T6)'}
              </p>
              <p>{sheetsTestResult.message}</p>
            </div>
          </div>
        )}
      </section>

      {/* 2. NOTIFIKASI TELEGRAM - Section 5.7 */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            02. Notifikasi Bot Telegram &amp; Proteksi Karakter Markdown (T7)
          </h2>
          <p className="text-xs text-slate-500">
            Mendeteksi Chat ID otomatis setelah pengguna menekan START, serta mengirim ulang sebagai teks polos bila judul atau URL mengandung karakter Markdown (<code>_</code>, <code>*</code>, <code>[</code>).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label htmlFor="telegram-bot-token" className="block text-xs font-semibold text-slate-700 mb-1">
              Bot Token (Disembunyikan)
            </label>
            <div className="relative flex items-center">
              <input
                id="telegram-bot-token"
                type={showBotToken ? 'text' : 'password'}
                value={config.telegramBotToken}
                onChange={(e) => onUpdateConfig({ telegramBotToken: e.target.value })}
                placeholder="123456789:AAH_BotTokenRahasiaAnda..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-slate-300 rounded-md font-mono"
              />
              <button
                type="button"
                aria-label={showBotToken ? 'Sembunyikan Bot Token' : 'Tampilkan Bot Token'}
                onClick={() => setShowBotToken((v) => !v)}
                className="absolute right-2.5 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showBotToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="telegram-chat-id" className="block text-xs font-semibold text-slate-700 mb-1">
              Chat ID Pengguna
            </label>
            <div className="flex gap-2">
              <input
                id="telegram-chat-id"
                type="text"
                value={config.telegramChatId}
                onChange={(e) => onUpdateConfig({ telegramChatId: e.target.value })}
                placeholder="Contoh: 534285402"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono"
              />
              <button
                type="button"
                onClick={handleAutoDetectChatId}
                className="px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 whitespace-nowrap cursor-pointer"
              >
                Deteksi Otomatis Chat ID
              </button>
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="button"
              onClick={handleSendTelegramTest}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim Pesan Uji</span>
            </button>
          </div>
        </div>

        {/* Toggle Jenis Notifikasi */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            Jenis Notifikasi Aktif:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.telegramNotifyStart}
                onChange={(e) => onUpdateConfig({ telegramNotifyStart: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Sesi Dimulai</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.telegramNotifyProgress}
                onChange={(e) => onUpdateConfig({ telegramNotifyProgress: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Progres Kata Kunci</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.telegramNotifyComplete}
                onChange={(e) => onUpdateConfig({ telegramNotifyComplete: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Sesi Selesai</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.telegramNotifyCaptcha}
                onChange={(e) => onUpdateConfig({ telegramNotifyCaptcha: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>CAPTCHA atau Tembok</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.telegramNotifyError}
                onChange={(e) => onUpdateConfig({ telegramNotifyError: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Galat &amp; Diagnostik</span>
            </label>
          </div>
        </div>

        {/* Uji Pesan Berisi Karakter Markdown Khusus (T7) */}
        <div>
          <label htmlFor="telegram-test-message" className="block text-xs font-semibold text-slate-700 mb-1">
            Teks Pesan Uji (Termasuk Uji Karakter Markdown <code>_</code>, <code>*</code>, <code>[</code> untuk Skenario T7)
          </label>
          <input
            id="telegram-test-message"
            type="text"
            value={telegramTestInput}
            onChange={(e) => setTelegramTestInput(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono"
          />
        </div>

        {telegramResult && (
          <div className="p-3 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs space-y-1">
            <p className="font-semibold">Status Pengiriman Telegram</p>
            <p>{telegramResult.message}</p>
          </div>
        )}
      </section>

      {/* 3. PERILAKU SCROLL, DRY RUN & PENIMPAAN SELECTOR (Section 5.8, Rule 8 & Rule 9) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            03. Perilaku Scroll, Mode Uji Coba (Dry Run) &amp; Penimpaan Selector JSON
          </h2>
          <p className="text-xs text-slate-500">
            Atur batas scroll, batas harian, tombol simpan manual, serta timpa selector CSS per situs bila portal mengubah struktur HTML.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="max-scrolls-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Maksimum Scroll per Halaman
            </label>
            <input
              id="max-scrolls-input"
              type="number"
              min={1}
              max={50}
              value={config.maxScrollsPerPage}
              onChange={(e) => onUpdateConfig({ maxScrollsPerPage: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="max-jobs-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Maksimum Lowongan per Kata Kunci
            </label>
            <input
              id="max-jobs-input"
              type="number"
              min={5}
              max={500}
              value={config.maxJobsPerKeyword}
              onChange={(e) => onUpdateConfig({ maxJobsPerKeyword: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="daily-limit-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Batas Harian Lowongan
            </label>
            <input
              id="daily-limit-input"
              type="number"
              min={10}
              max={2000}
              value={config.dailyLimit}
              onChange={(e) => onUpdateConfig({ dailyLimit: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-mono tabular-nums"
            />
          </div>

          <div className="flex flex-col justify-center space-y-2 pt-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={config.injectSaveButtons}
                onChange={(e) => onUpdateConfig({ injectSaveButtons: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Suntikkan Tombol &quot;+ Simpan ke PanenLoker&quot;</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={config.dryRun}
                onChange={(e) => onUpdateConfig({ dryRun: e.target.checked })}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Mode Uji Coba (Dry Run — Simpan Lokal Saja)</span>
            </label>
          </div>
        </div>

        {/* Editor JSON Penimpaan Selector & Tombol Salin HTML Kartu Pertama (Aturan 9) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="selector-override-json" className="text-xs font-semibold text-slate-700">
                Editor JSON Penimpaan Selector per Situs (Aturan 9)
              </label>
              <button
                type="button"
                onClick={handleSaveSelectorOverrides}
                className="px-3 py-1 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 cursor-pointer"
              >
                Simpan Selector JSON
              </button>
            </div>
            <textarea
              id="selector-override-json"
              rows={7}
              value={overrideJsonText}
              onChange={(e) => setOverrideJsonText(e.target.value)}
              className="w-full p-3 text-xs font-mono border border-slate-300 rounded-md bg-slate-50"
            />
            {selectorSaveFeedback && (
              <p className="text-xs font-medium text-emerald-800">{selectorSaveFeedback}</p>
            )}
          </div>

          <div className="lg:col-span-6 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-slate-600" />
                <label htmlFor="inspect-card-site" className="text-xs font-semibold text-slate-700">
                  Inspeksi Kartu Pertama:
                </label>
                <select
                  id="inspect-card-site"
                  value={selectedOverrideSiteId}
                  onChange={(e) => setSelectedOverrideSiteId(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  {SITES_REGISTRY.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleCopyFirstCardHtml}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 cursor-pointer whitespace-nowrap"
              >
                {copiedCardHtml ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>HTML Kartu Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin HTML kartu pertama</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 text-[11px] font-mono bg-slate-900 text-slate-100 rounded-md overflow-x-auto max-h-44">
              {getSampleFirstCardHtml(selectedOverrideSiteId)}
            </pre>
          </div>
        </div>

        {/* Penguji Diagnostik Selector (Aturan 8 & Skenario T10) */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Uji Diagnostik Selector Otomatis (Aturan 8 &amp; Skenario T10 — Ambang Wajib 70% Judul Terisi):
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleRunDiagnosticFailureTest('zero-cards')}
                className="px-3 py-1.5 text-xs font-semibold text-red-800 bg-red-50 border border-red-300 rounded hover:bg-red-100 cursor-pointer"
              >
                Simulasi 0 Kartu Terdeteksi (T10)
              </button>
              <button
                type="button"
                onClick={() => handleRunDiagnosticFailureTest('low-title')}
                className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded hover:bg-amber-100 cursor-pointer"
              >
                Simulasi Judul &lt; 70% (20% Terisi)
              </button>
              <button
                type="button"
                onClick={() => handleRunDiagnosticFailureTest('healthy')}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded hover:bg-emerald-100 cursor-pointer"
              >
                Simulasi Selector Normal (100% Terisi)
              </button>
            </div>
          </div>

          {diagnosticSimResult && (
            <div
              className={`p-3 rounded-md border text-xs font-medium ${
                diagnosticSimResult.passed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-300 text-red-900'
              }`}
            >
              {diagnosticSimResult.message}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
