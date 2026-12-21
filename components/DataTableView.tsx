'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Trash2,
  Download,
  FileJson,
  Plus,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import {
  ApplicationStatus,
  JobRecord,
  SITES_REGISTRY,
  canonicalizeJobUrl,
  extractJobId,
} from '@/lib/panenloker-core';

interface DataTableViewProps {
  jobs: JobRecord[];
  activeSheetName: string;
  onUpdateJobStatus: (jobId: string, status: ApplicationStatus) => void;
  onDeleteJob: (jobId: string) => void;
  onClearAllJobs: () => void;
  onAddManualJob: (job: JobRecord) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Baru',
  'Dilamar',
  'Wawancara',
  'Ditolak',
  'Diterima',
];

export default function DataTableView({
  jobs,
  activeSheetName,
  onUpdateJobStatus,
  onDeleteJob,
  onClearAllJobs,
  onAddManualJob,
  onExportCsv,
  onExportJson,
}: DataTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPortal, setSelectedPortal] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Form tambah lowongan manual (simulasi tombol mengambang halaman detail - Bagian 5.4)
  const [manualTitle, setManualTitle] = useState('');
  const [manualCompany, setManualCompany] = useState('');
  const [manualLocation, setManualLocation] = useState('Medan');
  const [manualPortal, setManualPortal] = useState('LinkedIn Indonesia');
  const [manualUrl, setManualUrl] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return jobs.filter((job) => {
      if (selectedPortal !== 'ALL' && job.source !== selectedPortal) return false;
      if (selectedStatus !== 'ALL' && job.status !== selectedStatus) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.keyword.toLowerCase().includes(q)
      );
    });
  }, [jobs, searchQuery, selectedPortal, selectedStatus]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = manualTitle.trim();
    if (!cleanedTitle) {
      setManualError('Judul lowongan wajib diisi (Aturan 5: kartu tanpa judul dibuang).');
      return;
    }
    const rawUrl =
      manualUrl.trim() ||
      `https://www.linkedin.com/jobs/view/${Math.floor(4129900000 + Math.random() * 90000)}/`;
    const canonical = canonicalizeJobUrl(rawUrl);
    const id = extractJobId(null, canonical, manualPortal.toLowerCase());

    onAddManualJob({
      id,
      canonicalUrl: canonical,
      source: manualPortal,
      keyword: 'simpan manual',
      title: cleanedTitle,
      company: manualCompany.trim(),
      location: manualLocation.trim(),
      employmentType: 'Penuh Waktu',
      salary: '',
      postedAt: 'Baru saja',
      url: canonical || rawUrl,
      descriptionSnippet: 'Disimpan lewat tombol mengambang halaman detail PanenLoker.',
      mode: 'manual',
      savedAt: new Date().toISOString(),
      status: 'Baru',
      sheetName: activeSheetName,
      syncedToSheet: false,
    });

    setManualTitle('');
    setManualCompany('');
    setManualUrl('');
    setManualError(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Ekspor */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">
            Tabel Data Lowongan Tersimpan &amp; Pelacak Status Lamaran
          </h1>
          <p className="text-sm text-slate-600">
            Menampilkan <strong className="font-mono tabular-nums">{filteredJobs.length}</strong> dari{' '}
            <strong className="font-mono tabular-nums">{jobs.length}</strong> lowongan unik. Pembaruan menggunakan event penyimpanan lokal tanpa polling agar dropdown status tidak tertutup sendiri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV (UTF-8 BOM)</span>
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <FileJson className="w-3.5 h-3.5" />
            <span>Ekspor JSON</span>
          </button>
          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              disabled={jobs.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-800 bg-red-50 border border-red-300 rounded-md hover:bg-red-100 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kosongkan Semua</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-red-50 border border-red-300 px-3 py-1.5 rounded-md">
              <AlertTriangle className="w-3.5 h-3.5 text-red-700" />
              <span className="text-xs font-semibold text-red-900">Hapus {jobs.length} baris?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllJobs();
                  setConfirmClearAll(false);
                }}
                className="px-2 py-0.5 text-xs font-bold text-white bg-red-700 rounded hover:bg-red-800 cursor-pointer"
              >
                Ya, Kosongkan
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-2 py-0.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Form Simpan Manual Cepat (Simulasi Tombol Mengambang di Halaman Detail - Bagian 5.4) */}
      <form
        onSubmit={handleManualSubmit}
        className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Simpan Lowongan Manual (Tombol Mengambang Halaman Detail &amp; Uji Deduplikasi URL Kanonik)
          </h2>
          <span className="text-xs text-slate-500">
            Jika URL sudah ada, baris lama diperbarui tanpa menambah duplikat (T5)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label htmlFor="manual-title" className="block text-xs font-medium text-slate-700 mb-1">
              Judul Lowongan *
            </label>
            <input
              id="manual-title"
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Contoh: Senior Data Analyst"
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="manual-company" className="block text-xs font-medium text-slate-700 mb-1">
              Perusahaan
            </label>
            <input
              id="manual-company"
              type="text"
              value={manualCompany}
              onChange={(e) => setManualCompany(e.target.value)}
              placeholder="Contoh: PT Bank Sumut"
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="manual-location" className="block text-xs font-medium text-slate-700 mb-1">
              Lokasi
            </label>
            <input
              id="manual-location"
              type="text"
              value={manualLocation}
              onChange={(e) => setManualLocation(e.target.value)}
              placeholder="Medan"
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="manual-portal" className="block text-xs font-medium text-slate-700 mb-1">
              Portal Sumber
            </label>
            <select
              id="manual-portal"
              value={manualPortal}
              onChange={(e) => setManualPortal(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              {SITES_REGISTRY.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="manual-url" className="block text-xs font-medium text-slate-700 mb-1">
              URL Lowongan
            </label>
            <input
              id="manual-url"
              type="text"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://www.linkedin.com/jobs/view/..."
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Simpan ke PanenLoker</span>
            </button>
          </div>
        </div>
        {manualError && (
          <p role="alert" className="text-xs font-semibold text-red-600">
            {manualError}
          </p>
        )}
      </form>

      {/* Baris Pencarian & Filter */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <label htmlFor="table-search-input" className="sr-only">
              Cari judul, perusahaan, lokasi, atau kata kunci
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              id="table-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari cepat judul, perusahaan, lokasi, atau kata kunci..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-portal-select" className="sr-only">
              Filter Portal
            </label>
            <select
              id="filter-portal-select"
              value={selectedPortal}
              onChange={(e) => setSelectedPortal(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">Semua Portal (12 Situs)</option>
              {SITES_REGISTRY.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-status-select" className="sr-only">
              Filter Status Lamaran
            </label>
            <select
              id="filter-status-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">Semua Status Lamaran</option>
              {APPLICATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  Status: {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tabel Data */}
        {filteredJobs.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 rounded-lg">
            <p className="text-sm font-semibold text-slate-800">
              Tidak ada data lowongan yang cocok dengan filter saat ini.
            </p>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau jalankan ekstraksi baru dari tab Popup &amp; Simulasi Sesi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-semibold">
                  <th className="py-2.5 px-3">Judul &amp; Ringkasan</th>
                  <th className="py-2.5 px-3">Perusahaan</th>
                  <th className="py-2.5 px-3">Lokasi</th>
                  <th className="py-2.5 px-3">Sumber &amp; Kata Kunci</th>
                  <th className="py-2.5 px-3">Gaji &amp; Tipe</th>
                  <th className="py-2.5 px-3">Status Lamaran</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 max-w-xs">
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1"
                      >
                        <span>{job.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                      </a>
                      {job.descriptionSnippet && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {job.descriptionSnippet}
                        </p>
                      )}
                      <p className="text-[10px] font-mono text-slate-400 truncate">
                        ID: {job.id}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {job.company || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{job.location || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <div className="font-medium text-slate-800">{job.source}</div>
                      <div className="text-[11px] text-slate-500">
                        Kata kunci: {job.keyword} · {job.mode}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono tabular-nums">
                      <div>{job.salary || 'Tidak dicantumkan'}</div>
                      <div className="text-[11px] text-slate-500 font-sans">
                        {job.employmentType || '—'} · {job.postedAt || '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <label htmlFor={`status-${job.id}`} className="sr-only">
                        Ubah status lamaran untuk {job.title}
                      </label>
                      <select
                        id={`status-${job.id}`}
                        value={job.status}
                        onChange={(e) =>
                          onUpdateJobStatus(job.id, e.target.value as ApplicationStatus)
                        }
                        className="px-2 py-1 text-xs font-semibold border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        {APPLICATION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        aria-label={`Hapus lowongan ${job.title}`}
                        onClick={() => onDeleteJob(job.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 rounded border border-transparent hover:border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
