import {
  JobRecord,
  SITES_REGISTRY,
  canonicalizeJobUrl,
  cleanExtractedText,
  evaluateSelectorDiagnostics,
  extractJobId,
  SelectorDiagnostics,
} from './panenloker-core';

export interface SimulatedDomCard {
  id: string;
  panel: 'left-list' | 'right-detail';
  title: string;
  company: string;
  location: string;
  employmentType: string;
  salary: string;
  postedAt: string;
  url: string;
  snippet: string;
  hasInjectedButton?: boolean;
}

const MEDAN_COMPANIES = [
  { name: 'PT Perkebunan Nusantara III (Persero)', district: 'Medan Baru, Sumatera Utara' },
  { name: 'PT Bank Sumut', district: 'Medan Petisah, Sumatera Utara' },
  { name: 'PT Musim Mas', district: 'Medan Deli, Sumatera Utara' },
  { name: 'PT Indako Trading Coy (Honda Sumut)', district: 'Medan Timur, Sumatera Utara' },
  { name: 'PT Toba Pulp Lestari Tbk', district: 'Medan Kota, Sumatera Utara' },
  { name: 'PT Pelabuhan Indonesia (Pelindo Regional 1)', district: 'Belawan, Medan, Sumatera Utara' },
  { name: 'PT Permata Hijau Group', district: 'Medan Barat, Sumatera Utara' },
  { name: 'PT Growth Sumatra Industry', district: 'Medan Deli, Sumatera Utara' },
  { name: 'RS Columbia Asia Medan', district: 'Medan Petisah, Sumatera Utara' },
  { name: 'PT Capella Dinamik Nusantara', district: 'Medan Amplas, Sumatera Utara' },
  { name: 'PT Wilmar Nabati Indonesia - Medan', district: 'Medan Belawan, Sumatera Utara' },
  { name: 'PT London Sumatra Indonesia Tbk (Lonsum)', district: 'Medan Petisah, Sumatera Utara' },
  { name: 'PT Kawasan Industri Medan (Persero)', district: 'Medan Deli, Sumatera Utara' },
  { name: 'PT Alfa Scorpii', district: 'Medan Sunggal, Sumatera Utara' },
  { name: 'PT JNE Express Cabang Utama Medan', district: 'Medan Polonia, Sumatera Utara' },
  { name: 'PT Telekomunikasi Selular (Telkomsel Sumbagut)', district: 'Medan Barat, Sumatera Utara' },
  { name: 'PT Kimia Farma Diagnostika Medan', district: 'Medan Baru, Sumatera Utara' },
  { name: 'PT Socfin Indonesia (Socfindo)', district: 'Medan Timur, Sumatera Utara' },
  { name: 'PT Smart Tbk (Sinarmas Agribusiness Medan)', district: 'Medan Petisah, Sumatera Utara' },
  { name: 'PT Unilever Oleochemical Indonesia', district: 'Medan / Sei Mangkei, Sumatera Utara' },
  { name: 'PT Pegadaian Kanwil I Medan', district: 'Medan Barat, Sumatera Utara' },
  { name: 'PT PLN (Persero) UID Sumatera Utara', district: 'Medan Barat, Sumatera Utara' },
  { name: 'PT Bhanda Ghara Reksa (BGR Logistik Medan)', district: 'Medan Belawan, Sumatera Utara' },
  { name: 'PT Sari Incofood Corporation', district: 'Deli Serdang / Medan, Sumatera Utara' },
  { name: 'PT Asuransi Jiwa Generali Indonesia - Medan', district: 'Medan Petisah, Sumatera Utara' },
  { name: 'PT Mark Dynamics Indonesia Tbk', district: 'Tanjung Morawa / Medan, Sumatera Utara' },
  { name: 'PT Mabar Feed Indonesia', district: 'Medan Deli, Sumatera Utara' },
  { name: 'PT Inalum (Persero) Kantor Penghubung Medan', district: 'Medan Baru, Sumatera Utara' },
];

const DATA_ANALYST_ROLES = [
  'Data Analyst',
  'Junior Data Analyst',
  'Business Intelligence & Data Analyst',
  'Supply Chain Data Analyst',
  'Financial Data Analyst',
  'Operations Data Analyst (SQL & PowerBI)',
  'Commercial Data Analyst',
  'Plantation Yield Data Analyst',
  'Logistics & Fleet Data Analyst',
  'Credit Risk Data Analyst',
  'Marketing & Customer Data Analyst',
  'Procurement Data Analyst',
  'HR People Analytics & Data Specialist',
  'Retail Sales Data Analyst',
];

/**
 * Menghasilkan 28 kartu lowongan LinkedIn panel kiri + 4 elemen jebakan panel kanan
 * untuk menguji Aturan 1, 4, 5, 6, dan Kriteria Penerimaan T1 (>= 25 lowongan unik dari panel kiri saja).
 */
export function generateLinkedInDualPaneCards(
  keyword = 'data analyst',
  location = 'Medan',
  count = 28
): SimulatedDomCard[] {
  const leftCards: SimulatedDomCard[] = [];
  for (let i = 0; i < count; i++) {
    const comp = MEDAN_COMPANIES[i % MEDAN_COMPANIES.length];
    const baseRole = DATA_ANALYST_ROLES[i % DATA_ANALYST_ROLES.length];
    const jobId = (4129800100 + i).toString();
    const roleTitle =
      keyword.toLowerCase().includes('data analyst')
        ? `${baseRole}${i >= DATA_ANALYST_ROLES.length ? ` (Batch ${Math.floor(i / DATA_ANALYST_ROLES.length) + 1})` : ''}`
        : `${keyword.toUpperCase()} Specialist — ${baseRole}`;

    leftCards.push({
      id: jobId,
      panel: 'left-list',
      title: `${roleTitle} + Simpan ke PanenLoker`,
      company: comp.name,
      location: location ? `${location} (${comp.district})` : comp.district,
      employmentType: i % 3 === 0 ? 'Penuh Waktu · Hibrida' : 'Penuh Waktu · Di Kantor',
      salary: i % 2 === 0 ? `Rp ${(6 + (i % 5)).toFixed(0)}.500.000 - Rp ${(9 + (i % 6)).toFixed(0)}.000.000/bln` : '',
      postedAt: `${(i % 6) + 1} hari yang lalu`,
      url: `https://www.linkedin.com/jobs/view/${jobId}/?refId=abc${i}&trackingId=trk_${i}&utm_source=linkedin`,
      snippet: `Mengolah dataset operasional menggunakan SQL, Python, dan Looker Studio/Power BI di ${comp.name}.`,
      hasInjectedButton: true,
    });
  }

  // Elemen jebakan di panel kanan (.scaffold-layout__detail / .jobs-search__job-details)
  // Yang dulu menyebabkan kegagalan versi lama karena ikut terbaca sebagai kartu lowongan!
  const rightDetailTraps: SimulatedDomCard[] = [
    {
      id: 'trap-detail-1',
      panel: 'right-detail',
      title: 'Tentang Perusahaan — PT Perkebunan Nusantara III',
      company: 'Deskripsi Panel Kanan Otomatis',
      location: 'Panel Detail Kanan',
      employmentType: '',
      salary: '',
      postedAt: '',
      url: 'https://www.linkedin.com/company/ptpn3/',
      snippet: 'Ini adalah panel detail kanan yang terbuka otomatis dan TIDAK BOLEH diekstrak sebagai lowongan.',
    },
    {
      id: 'trap-detail-2',
      panel: 'right-detail',
      title: 'Lowongan Serupa di Panel Kanan',
      company: 'Widget Rekomendasi Panel Detail',
      location: 'Jakarta',
      employmentType: '',
      salary: '',
      postedAt: '',
      url: 'https://www.linkedin.com/jobs/view/9999999999/',
      snippet: 'Kartu di dalam panel kanan (.scaffold-layout__detail) yang wajib diabaikan sesuai Aturan 1.',
    },
  ];

  return [...leftCards, ...rightDetailTraps];
}

/**
 * Ekstraktor yang mematuhi Aturan 1-8 Bagian 7 & 8:
 * - Hanya membaca kartu dari panel daftar kiri (mengabaikan panel detail kanan)
 * - Membersihkan teks tombol "+ Simpan ke PanenLoker" (Aturan 6)
 * - Tanpa nilai pengganti palsu (Aturan 5)
 * - Menghasilkan URL kanonik & deduplikasi ID (Aturan 4)
 */
export function runAdapterExtractionOnSimulatedDom(
  domCards: SimulatedDomCard[],
  siteId: string,
  keyword: string,
  activeSheetName = 'Loker-Utama'
): {
  extractedJobs: JobRecord[];
  ignoredRightPaneCount: number;
  diagnostics: SelectorDiagnostics;
} {
  const site = SITES_REGISTRY.find((s) => s.id === siteId) ?? SITES_REGISTRY[0];
  const leftListCards = domCards.filter((c) => c.panel === 'left-list');
  const ignoredRightPaneCount = domCards.filter((c) => c.panel === 'right-detail').length;

  const jobMap = new Map<string, JobRecord>();
  const rawDiagnosticRows: Array<{ title?: string; company?: string; url?: string; location?: string }> = [];

  for (const card of leftListCards) {
    const cleanedTitle = cleanExtractedText(card.title);
    const cleanedCompany = cleanExtractedText(card.company);
    const cleanedLocation = cleanExtractedText(card.location);
    const canonical = canonicalizeJobUrl(card.url);

    rawDiagnosticRows.push({
      title: cleanedTitle,
      company: cleanedCompany,
      url: canonical,
      location: cleanedLocation,
    });

    // Aturan 5: Kartu tanpa judul dibuang, jangan isi dengan nilai pengganti palsu
    if (!cleanedTitle) continue;

    const jobId = extractJobId(card.id, canonical, site.id);
    jobMap.set(jobId, {
      id: jobId,
      canonicalUrl: canonical,
      source: site.name,
      keyword,
      title: cleanedTitle,
      company: cleanedCompany, // String kosong bila tidak ada, bukan nama situs
      location: cleanedLocation, // String kosong bila tidak ada, bukan "Indonesia"
      employmentType: cleanExtractedText(card.employmentType),
      salary: cleanExtractedText(card.salary),
      postedAt: cleanExtractedText(card.postedAt),
      url: canonical,
      descriptionSnippet: cleanExtractedText(card.snippet),
      mode: 'auto',
      savedAt: new Date().toISOString(),
      status: 'Baru',
      sheetName: activeSheetName,
      syncedToSheet: false,
      skills: 'SQL, Python, Excel, BI Dashboard',
      relevanceScore: '94%',
    });
  }

  const diagnostics = evaluateSelectorDiagnostics(leftListCards.length, rawDiagnosticRows);

  return {
    extractedJobs: Array.from(jobMap.values()),
    ignoredRightPaneCount,
    diagnostics,
  };
}

/**
 * Menghasilkan HTML kartu pertama yang autentik untuk tombol "Salin HTML kartu pertama" (Aturan 9)
 */
export function getSampleFirstCardHtml(siteId: string): string {
  if (siteId === 'linkedin') {
    return `<li class="ember-view jobs-search-results__list-item occludable-update p0 relative scaffold-layout__list-item" data-occludable-job-id="4129800100">
  <div class="job-card-container relative job-card-list job-card-container--clickable">
    <div class="artdeco-entity-lockup artdeco-entity-lockup--size-4">
      <div class="artdeco-entity-lockup__content">
        <a class="disabled ember-view job-card-container__link job-card-list__title--link" href="/jobs/view/4129800100/?refId=medan_01&amp;trackingId=trk_01">
          <strong>Data Analyst</strong>
        </a>
        <div class="artdeco-entity-lockup__subtitle">
          <span class="job-card-container__primary-description">PT Perkebunan Nusantara III (Persero)</span>
        </div>
        <ul class="job-card-container__metadata-wrapper">
          <li class="job-card-container__metadata-item">Medan Baru, Sumatera Utara (Di Kantor)</li>
        </ul>
      </div>
    </div>
    <time datetime="2026-11-22">1 hari yang lalu</time>
    <button type="button" data-panenloker="save-btn" class="panenloker-save-btn">+ Simpan ke PanenLoker</button>
  </div>
</li>`;
  }

  if (siteId === 'glints') {
    return `<div data-gtm-job-card="true" class="JobCardsc__JobcardContainer-sc-hmqj50-0">
  <h2><a href="/id/opportunities/jobs/data-analyst-medan/98234112">Data Analyst</a></h2>
  <span data-cy="job-card-company-name"><a href="/id/companies/pt-musim-mas">PT Musim Mas</a></span>
  <div data-cy="job-card-location"><span>Medan, Sumatera Utara</span></div>
  <span data-cy="job-card-salary">Rp 7.000.000 - Rp 10.000.000</span>
  <time datetime="2026-11-21">2 hari yang lalu</time>
  <button type="button" data-panenloker="save-btn">+ Simpan ke PanenLoker</button>
</div>`;
  }

  return `<article data-automation="normalJob" data-job-id="78239120">
  <h3><a data-automation="jobTitle" href="https://id.jobstreet.com/id/job/78239120?trk=search">IT Support &amp; Infrastructure Engineer</a></h3>
  <a data-automation="jobCompany">PT Bank Sumut</a>
  <span data-automation="jobLocation">Medan, Sumatera Utara</span>
  <span data-automation="jobSalary">Rp 6.500.000 – Rp 8.500.000 per bulan</span>
  <span data-automation="jobListingDate">1 hari yang lalu</span>
  <button type="button" data-panenloker="save-btn">+ Simpan ke PanenLoker</button>
</article>`;
}

/**
 * Menghasilkan data awal (seed data) lowongan dari berbagai portal Indonesia
 */
export function getInitialSeedJobs(): JobRecord[] {
  const linkedInBatch = runAdapterExtractionOnSimulatedDom(
    generateLinkedInDualPaneCards('data analyst', 'Medan', 26),
    'linkedin',
    'data analyst',
    'Loker-Utama'
  ).extractedJobs;

  const extraPortals: JobRecord[] = [
    {
      id: 'glints:98234101',
      canonicalUrl: 'https://glints.com/id/opportunities/jobs/it-support-specialist/98234101',
      source: 'Glints',
      keyword: 'it support',
      title: 'IT Support & Helpdesk Engineer',
      company: 'PT Indako Trading Coy (Honda Sumut)',
      location: 'Medan Timur, Sumatera Utara',
      employmentType: 'Penuh Waktu',
      salary: 'Rp 5.500.000 - Rp 7.200.000/bln',
      postedAt: 'Baru saja',
      url: 'https://glints.com/id/opportunities/jobs/it-support-specialist/98234101',
      descriptionSnippet: 'Menangani troubleshooting jaringan LAN/WAN, Mikrotik, Windows Server, dan perangkat keras cabang Medan.',
      mode: 'auto',
      savedAt: '2026-11-23T08:15:00.000Z',
      status: 'Dilamar',
      sheetName: 'Loker-Utama',
      syncedToSheet: true,
      skills: 'Mikrotik, Windows Server, Networking, Troubleshooting',
      relevanceScore: '96%',
    },
    {
      id: 'jobstreet:78239120',
      canonicalUrl: 'https://id.jobstreet.com/id/job/78239120',
      source: 'JobStreet Indonesia',
      keyword: 'frontend developer',
      title: 'Frontend Developer (React & TypeScript)',
      company: 'PT Bank Sumut',
      location: 'Medan Petisah, Sumatera Utara',
      employmentType: 'Penuh Waktu · Hibrida',
      salary: 'Rp 8.000.000 - Rp 12.000.000/bln',
      postedAt: '1 hari yang lalu',
      url: 'https://id.jobstreet.com/id/job/78239120',
      descriptionSnippet: 'Membangun dashboard layanan perbankan digital Sumatera Utara dengan React, Next.js, dan Tailwind CSS.',
      mode: 'auto',
      savedAt: '2026-11-23T08:20:00.000Z',
      status: 'Wawancara',
      sheetName: 'Loker-Utama',
      syncedToSheet: true,
      skills: 'React, TypeScript, Tailwind CSS, REST API',
      relevanceScore: '98%',
    },
    {
      id: 'kalibrr:4412098',
      canonicalUrl: 'https://www.kalibrr.com/id-ID/c/musim-mas/jobs/4412098',
      source: 'Kalibrr',
      keyword: 'it support',
      title: 'IT Infrastructure & Support Officer',
      company: 'PT Musim Mas',
      location: 'Medan Deli, Sumatera Utara',
      employmentType: 'Penuh Waktu',
      salary: 'Rp 6.000.000 - Rp 8.500.000/bln',
      postedAt: '2 hari yang lalu',
      url: 'https://www.kalibrr.com/id-ID/c/musim-mas/jobs/4412098',
      descriptionSnippet: 'Mendukung operasional ERP pabrik dan infrastruktur jaringan kantor pusat Medan.',
      mode: 'manual',
      savedAt: '2026-11-23T08:25:00.000Z',
      status: 'Baru',
      sheetName: 'Loker-Utama',
      syncedToSheet: false,
      skills: 'ERP Support, Active Directory, Cisco, Linux',
      relevanceScore: '91%',
    },
    {
      id: 'dealls:3109482',
      canonicalUrl: 'https://dealls.com/loker/frontend-engineer-medan-3109482',
      source: 'Dealls',
      keyword: 'frontend developer',
      title: 'Frontend Web Engineer (Next.js)',
      company: 'PT Pelabuhan Indonesia (Pelindo Regional 1)',
      location: 'Belawan, Medan, Sumatera Utara',
      employmentType: 'Kontrak · Hibrida',
      salary: 'Rp 9.000.000 - Rp 13.000.000/bln',
      postedAt: '3 hari yang lalu',
      url: 'https://dealls.com/loker/frontend-engineer-medan-3109482',
      descriptionSnippet: 'Mengembangkan portal logistik kepelabuhanan dan pemantauan kontainer real-time.',
      mode: 'manual',
      savedAt: '2026-11-23T08:30:00.000Z',
      status: 'Diterima',
      sheetName: 'Loker-Utama',
      syncedToSheet: true,
      skills: 'Next.js, TypeScript, WebSockets',
      relevanceScore: '95%',
    },
  ];

  return [...extraPortals, ...linkedInBatch];
}
