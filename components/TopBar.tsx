'use client';

import React from 'react';
import { Download } from 'lucide-react';

export type ActiveTab = 'popup' | 'data' | 'settings' | 'files';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onExportCsv: () => void;
  totalJobs: number;
}

export default function TopBar({
  activeTab,
  onSelectTab,
  onExportCsv,
  totalJobs,
}: TopBarProps) {
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'popup', label: 'Popup & Simulasi Sesi' },
    { id: 'data', label: `Tabel Data (${totalJobs})` },
    { id: 'settings', label: 'Pengaturan & Integrasi' },
    { id: 'files', label: 'Berkas Ekstensi & Uji T1–T11' },
  ];

  return (
    <header className="flex items-center justify-between gap-8 px-6 py-4 bg-white border-b border-slate-200 sticky top-0 z-30">
      {/* Zone 1: Single text element wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('popup')}
        className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        PanenLoker
      </button>

      {/* Zone 2: 4 clean single-line text navigation links */}
      <nav aria-label="Navigasi Utama" className="flex items-center gap-6 text-sm font-medium text-slate-600 overflow-x-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                isActive
                  ? 'text-emerald-700 border-emerald-600 font-semibold'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh CSV (UTF-8 BOM)</span>
        </button>
      </div>
    </header>
  );
}
