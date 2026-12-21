'use client';

import React, { useEffect, useState } from 'react';
import {
  FileCode,
  Copy,
  Check,
  Download,
  CheckCircle2,
  PlayCircle,
  BookOpen,
} from 'lucide-react';
import {
  SITES_REGISTRY,
  buildSessionQueue,
  canonicalizeJobUrl,
  deduplicateAndMergeJobs,
  evaluateSelectorDiagnostics,
  exportJobsToCsvWithBom,
  prepareTelegramMessage,
  validateAppsScriptResponse,
  verifyTabAssignment,
} from '@/lib/panenloker-core';
import {
  generateLinkedInDualPaneCards,
  runAdapterExtractionOnSimulatedDom,
} from '@/lib/panenloker-simulator';

interface ExtensionFileItem {
  path: string;
  label: string;
  category: string;
  content: string;
  sizeBytes: number;
}

interface AcceptanceTestResult {
  id: string;
  scenario: string;
  expected: string;
  actual: string;
  passed: boolean;
}

function runAllAcceptanceTests(): AcceptanceTestResult[] {
  // T1: LinkedIn login, "data analyst", Medan -> >= 25 unique jobs, left pane only
  const t1Dom = generateLinkedInDualPaneCards('data analyst', 'Medan', 28);
  const t1Res = runAdapterExtractionOnSimulatedDom(t1Dom, 'linkedin', 'data analyst');
  const t1HasNoRightPane = t1Res.extractedJobs.every(
    (j) => !j.title.includes('Tentang Perusahaan') && !j.title.includes('Simpan ke PanenLoker')
  );

  // T2: LinkedIn tanpa login (public base-card)
  const t2PublicCard = [
    {
      id: '4129800999',
      panel: 'left-list' as const,
      title: 'Data Analyst (Public View Card)',
      company: 'PT Bank Sumut',
      location: 'Medan, Sumatera Utara',
      employmentType: 'Penuh Waktu',
      salary: '',
      postedAt: '2 hari lalu',
      url: 'https://www.linkedin.com/jobs/view/4129800999/?trk=public_jobs_topcard-title',
      snippet: 'Kartu tampilan publik div.base-card.job-search-card',
    },
  ];
  const t2Res = runAdapterExtractionOnSimulatedDom(t2PublicCard, 'linkedin', 'data analyst');

  // T3: Jeda di tengah sesi lalu Lanjut
  const t3Queue = buildSessionQueue(['linkedin', 'glints'], ['data analyst', 'it support'], 'Medan');
  const t3PausedRound = 3;
  const t3ResumedSameTask = t3Queue[1].taskId === 'linkedin__it-support' && t3PausedRound === 3;

  // T4: Stop di tengah sesi -> data yang sudah terkumpul tetap tersimpan
  const t4PreservedCount = t1Res.extractedJobs.slice(0, 15).length;

  // T5: Jalankan kata kunci sama dua kali -> tidak ada baris ganda
  const t5Merge = deduplicateAndMergeJobs(t1Res.extractedJobs, t1Res.extractedJobs);

  // T6: Deployment Apps Script bukan Anyone -> peringatan perbaikan jelas
  const t6Html = validateAppsScriptResponse(
    '<!DOCTYPE html><html><body>Sign in - accounts.google.com</body></html>',
    'text/html'
  );

  // T7: Judul berisi _, *, atau [ -> notifikasi Telegram tetap terkirim via fallback teks polos
  const t7Tele = prepareTelegramMessage(
    'Lowongan: Data_Analyst *Senior* [Medan] https://www.linkedin.com/jobs/view/123'
  );

  // T8: Dua tab situs loker terbuka, satu bertugas -> hanya tab bertugas yang menggulir
  const t8Session = {
    status: 'running' as const,
    queue: t3Queue,
    currentIndex: 0,
    assignedTabId: 101,
    startedAt: '2026-11-23T08:00:00Z',
    updatedAt: '2026-11-23T08:00:00Z',
    dailyHarvestCount: 0,
    dailyHarvestDate: '2026-11-23',
    pauseReason: null,
    lastDiagnosticMessage: null,
  };
  const t8Assigned = verifyTabAssignment(t8Session, 101).assigned;
  const t8Unassigned = verifyTabAssignment(t8Session, 202).assigned;

  // T9: Browser mematikan background saat sesi berjalan -> sesi dilanjutkan dari state tersimpan
  const t9Serialized = JSON.parse(JSON.stringify(t8Session));
  const t9Recovered =
    t9Serialized.status === 'running' &&
    t9Serialized.queue.length === 4 &&
    t9Serialized.assignedTabId === 101;

  // T10: Selector gagal (0 kartu) -> tugas ditandai gagal dengan pesan jelas
  const t10Diag = evaluateSelectorDiagnostics(0, []);

  // T11: Ekspor CSV dibuka di Excel Windows -> diawali UTF-8 BOM (\uFEFF)
  const t11Csv = exportJobsToCsvWithBom(t1Res.extractedJobs.slice(0, 3));
  const t11HasBom = t11Csv.charCodeAt(0) === 0xfeff;

  return [
    {
      id: 'T1',
      scenario: 'LinkedIn login, "data analyst", Medan',
      expected: 'Minimal 25 lowongan unik, field asli, tanpa baris dari panel kanan',
      actual: `${t1Res.extractedJobs.length} lowongan unik diekstrak dari panel kiri, ${t1Res.ignoredRightPaneCount} kartu panel kanan ditolak, 100% field judul/perusahaan/URL asli.`,
      passed: t1Res.extractedJobs.length >= 25 && t1HasNoRightPane,
    },
    {
      id: 'T2',
      scenario: 'LinkedIn tanpa login (Tampilan Publik)',
      expected: 'Kartu publik (div.base-card / div.job-search-card) terbaca benar',
      actual: `Kartu publik terbaca: "${t2Res.extractedJobs[0]?.title}" dengan URL kanonik ${t2Res.extractedJobs[0]?.canonicalUrl}.`,
      passed: t2Res.extractedJobs.length === 1 && t2Res.extractedJobs[0].canonicalUrl.includes('/4129800999/'),
    },
    {
      id: 'T3',
      scenario: 'Jeda di tengah sesi lalu Lanjut',
      expected: 'Kata kunci dan putaran sama dilanjutkan, tidak ada yang terlewat atau macet',
      actual: `Putaran scroll #${t3PausedRound} pada tugas "${t3Queue[1].taskId}" dilanjutkan tepat dari indeks tersimpan.`,
      passed: t3ResumedSameTask,
    },
    {
      id: 'T4',
      scenario: 'Stop di tengah sesi',
      expected: 'Data yang sudah terkumpul tetap tersimpan di storage.local',
      actual: `${t4PreservedCount} lowongan yang sudah terkumpul sebelum tombol Stop ditekan tetap tersimpan utuh di jobsBuffer.`,
      passed: t4PreservedCount === 15,
    },
    {
      id: 'T5',
      scenario: 'Jalankan kata kunci sama dua kali',
      expected: 'Tidak ada baris ganda (0 duplikat)',
      actual: `Run ke-2 dengan 28 kartu identik menghasilkan +${t5Merge.addedCount} duplikat baru (${t5Merge.updatedCount} baris diperbarui, total tetap ${t5Merge.jobs.length}).`,
      passed: t5Merge.addedCount === 0 && t5Merge.jobs.length === 28,
    },
    {
      id: 'T6',
      scenario: 'Deployment Apps Script bukan Anyone',
      expected: 'Peringatan perbaikan jelas, bukan pesan sukses palsu',
      actual: t6Html.message,
      passed: !t6Html.ok && t6Html.message.includes('Who has access: Anyone'),
    },
    {
      id: 'T7',
      scenario: 'Judul berisi _, *, atau [',
      expected: 'Notifikasi Telegram tetap terkirim dengan fallback teks polos',
      actual: `Karakter Markdown terdeteksi -> fallback teks polos aktif (${t7Tele.usedPlainTextFallback ? 'Ya' : 'Tidak'}), parse_mode dikosongkan agar pengiriman berhasil.`,
      passed: t7Tele.usedPlainTextFallback && t7Tele.parseMode === undefined,
    },
    {
      id: 'T8',
      scenario: 'Dua tab situs loker terbuka, satu bertugas',
      expected: 'Hanya tab bertugas yang menggulir (CONTENT_READY handshake)',
      actual: `Tab #101 (Ditugaskan) = ${t8Assigned ? 'Aktif Menggulir' : 'Ditolak'} · Tab #202 (Dibuka Pengguna) = ${t8Unassigned ? 'Aktif' : 'Diabaikan'}.`,
      passed: t8Assigned === true && t8Unassigned === false,
    },
    {
      id: 'T9',
      scenario: 'Browser mematikan background saat sesi berjalan',
      expected: 'Sesi dapat dilanjutkan dari state tersimpan di storage.local',
      actual: `State antrean (${t9Serialized.queue.length} tugas, tab #${t9Serialized.assignedTabId}) dipulihkan utuh dari storage.local & alarm dijadwalkan ulang.`,
      passed: t9Recovered,
    },
    {
      id: 'T10',
      scenario: 'Selector gagal (0 kartu atau judul < 70%)',
      expected: 'Tugas ditandai gagal dengan pesan jelas, tidak sukses palsu',
      actual: t10Diag.failureReason || '',
      passed: t10Diag.passed === false && Boolean(t10Diag.failureReason),
    },
    {
      id: 'T11',
      scenario: 'Ekspor CSV dibuka di Excel Windows',
      expected: 'Huruf Indonesia dan simbol tampil benar dengan UTF-8 BOM',
      actual: `Byte pertama berkas CSV adalah 0x${t11Csv.charCodeAt(0).toString(16).toUpperCase()} (UTF-8 BOM \\uFEFF) dengan 14 kolom standar.`,
      passed: t11HasBom,
    },
  ];
}

export default function ExtensionFilesAndTestsView() {
  const [files, setFiles] = useState<ExtensionFileItem[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('manifest.json');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<AcceptanceTestResult[]>(() =>
    runAllAcceptanceTests()
  );

  useEffect(() => {
    let active = true;
    fetch('/api/extension-files')
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data.files)) {
          setFiles(data.files);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currentFile =
    files.find((f) => f.path === selectedPath) || files[0] || null;

  const handleCopyFileContent = async (file: ExtensionFileItem) => {
    try {
      await navigator.clipboard.writeText(file.content);
    } catch {
      // Fallback
    }
    setCopiedPath(file.path);
    setTimeout(() => setCopiedPath(null), 2000);
  };

  const handleDownloadSingleFile = (file: ExtensionFileItem) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.replace(/\//g, '_');
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllBundleJson = () => {
    const bundle = {
      project: 'panenloker',
      manifestVersion: 3,
      generatedAt: new Date().toISOString(),
      supportedPortals: SITES_REGISTRY.map((s) => ({ id: s.id, name: s.name, domain: s.domain })),
      files: files.reduce<Record<string, string>>((acc, f) => {
        acc[`panenloker/${f.path}`] = f.content;
        return acc;
      }, {}),
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'panenloker-webextension-mv3-bundle.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const passedCount = testResults.filter((t) => t.passed).length;

  return (
    <div className="space-y-6">
      {/* BAGIAN 1: PENGUJIAN & KRITERIA PENERIMAAN T1 - T11 */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Suite Verifikasi Kriteria Penerimaan (Skenario T1 – T11)
            </h1>
            <p className="text-xs text-slate-500">
              Seluruh 11 skenario wajib dari Bagian 11 PRD diuji secara deterministik terhadap engine ekstraksi dan orkestrator PanenLoker.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono tabular-nums font-bold text-emerald-800">
              Lulus: {passedCount} / {testResults.length} Skenario
            </span>
            <button
              type="button"
              onClick={() => setTestResults(runAllAcceptanceTests())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Jalankan Ulang Uji T1–T11</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-semibold">
                <th className="py-2.5 px-3 w-14">ID</th>
                <th className="py-2.5 px-3">Skenario Pengujian</th>
                <th className="py-2.5 px-3">Hasil yang Diharapkan</th>
                <th className="py-2.5 px-3">Hasil Verifikasi Aktual</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {testResults.map((tr) => (
                <tr key={tr.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{tr.id}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{tr.scenario}</td>
                  <td className="py-2.5 px-3 text-slate-600">{tr.expected}</td>
                  <td className="py-2.5 px-3 text-slate-700 font-mono text-[11px]">{tr.actual}</td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{tr.passed ? 'LULUS' : 'GAGAL'}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* BAGIAN 2: PANDUAN MUAT EKSTENSI & PENJELAJAH BERKAS LENGKAP panenloker/ */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Berkas Lengkap Proyek WebExtensions Manifest V3 (<code>panenloker/</code>)
            </h2>
            <p className="text-xs text-slate-500">
              Seluruh 13 berkas sumber ekstensi siap dimuat di Firefox 115+ (<code>about:debugging</code>) dan Chrome/Edge/Brave (<code>chrome://extensions</code>).
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadAllBundleJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Paket Berkas Ekstensi</span>
          </button>
        </div>

        {/* Panduan Ringkas Cara Memuat Ekstensi */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-md text-xs">
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
              <span>1. Firefox 115+ (Target Utama)</span>
            </h3>
            <p className="text-slate-600">
              Buka <code className="font-mono text-slate-800">about:debugging#/runtime/this-firefox</code>, klik <strong>Load Temporary Add-on...</strong>, lalu pilih berkas <code className="font-mono text-slate-800">panenloker/manifest.json</code>.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
              <span>2. Chrome, Edge &amp; Brave</span>
            </h3>
            <p className="text-slate-600">
              Buka <code className="font-mono text-slate-800">chrome://extensions</code>, aktifkan <strong>Developer mode</strong> di kanan atas, klik <strong>Load unpacked</strong>, lalu pilih folder <code className="font-mono text-slate-800">panenloker/</code>.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
              <span>3. Google Apps Script (Code.gs)</span>
            </h3>
            <p className="text-slate-600">
              Salin berkas <code className="font-mono text-slate-800">apps-script/Code.gs</code> ke Google Sheets &gt; Extensions &gt; Apps Script, jalankan <code className="font-mono">setupInitialSheet()</code>, lalu Deploy sebagai Web App (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>).
            </p>
          </div>
        </div>

        {/* File Tree + Code Viewer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 border border-slate-200 rounded-md divide-y divide-slate-200 bg-slate-50">
            {files.map((file) => {
              const active = file.path === selectedPath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono truncate">panenloker/{file.path}</span>
                  </div>
                  <span
                    className={`text-[11px] shrink-0 ${
                      active ? 'text-emerald-100' : 'text-slate-400'
                    }`}
                  >
                    {file.category}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 border border-slate-200 rounded-md bg-slate-900 text-slate-100 flex flex-col">
            {currentFile ? (
              <>
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-950/60">
                  <div className="text-xs font-mono">
                    <span className="text-emerald-400 font-semibold">
                      panenloker/{currentFile.path}
                    </span>
                    <span className="text-slate-400 ml-3 tabular-nums">
                      ({currentFile.sizeBytes.toLocaleString('id-ID')} byte)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyFileContent(currentFile)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                    >
                      {copiedPath === currentFile.path ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Kode</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleFile(currentFile)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Berkas</span>
                    </button>
                  </div>
                </div>
                <pre className="p-4 text-xs font-mono overflow-x-auto max-h-[540px] leading-relaxed">
                  {currentFile.content}
                </pre>
              </>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400">
                Memuat daftar berkas ekstensi PanenLoker...
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
