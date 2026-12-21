export type ScrollMode = 'window' | 'internal-container' | 'pagination' | 'load-more';
export type AntiBotStrictness = 'low' | 'medium' | 'high' | 'strict';
export type ApplicationStatus = 'Baru' | 'Dilamar' | 'Wawancara' | 'Ditolak' | 'Diterima';
export type SessionStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'completed' | 'error';

export interface SiteSelectors {
  listContainer: string[];
  scrollContainer: string[];
  jobCard: string[];
  title: string[];
  company: string[];
  location: string[];
  salary: string[];
  employmentType: string[];
  postedAt: string[];
  url: string[];
  snippet: string[];
  loadMoreButton: string[];
  nextPageButton: string[];
  captchaOrWallIndicator: string[];
  detailPanelExclude: string[];
}

export interface SiteConfig {
  id: string;
  name: string;
  domain: string;
  hostPermission: string[];
  searchUrlTemplate: string;
  supportsLocation: boolean;
  scrollMode: ScrollMode;
  defaultMaxScrolls: number;
  defaultMaxJobsPerKeyword: number;
  antiBotStrictness: AntiBotStrictness;
  selectors: SiteSelectors;
}

export interface JobRecord {
  id: string;
  canonicalUrl: string;
  source: string;
  keyword: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  salary: string;
  postedAt: string;
  url: string;
  descriptionSnippet: string;
  mode: 'auto' | 'manual';
  savedAt: string;
  status: ApplicationStatus;
  sheetName: string;
  syncedToSheet: boolean;
  skills?: string;
  relevanceScore?: string;
}

export interface PanenLokerConfig {
  keywords: string[];
  location: string;
  selectedSites: string[];
  minScrollDelaySec: number;
  maxScrollDelaySec: number;
  maxScrollsPerPage: number;
  maxJobsPerKeyword: number;
  dailyLimit: number;
  minKeywordDelaySec: number;
  maxKeywordDelaySec: number;
  minSiteDelaySec: number;
  maxSiteDelaySec: number;
  injectSaveButtons: boolean;
  dryRun: boolean;
  enableRightPaneEnrichment: boolean;
  sheetsWebAppUrl: string;
  activeSheetName: string;
  telegramBotToken: string;
  telegramChatId: string;
  telegramNotifyStart: boolean;
  telegramNotifyProgress: boolean;
  telegramNotifyComplete: boolean;
  telegramNotifyCaptcha: boolean;
  telegramNotifyError: boolean;
  selectorOverrides: Record<string, Partial<SiteSelectors>>;
}

export interface SessionTask {
  taskId: string;
  siteId: string;
  siteName: string;
  keyword: string;
  location: string;
  searchUrl: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'error';
  currentScrollRound: number;
  collectedCount: number;
  errorMessage?: string;
}

export interface SessionState {
  status: SessionStatus;
  queue: SessionTask[];
  currentIndex: number;
  assignedTabId: number | null;
  startedAt: string | null;
  updatedAt: string | null;
  dailyHarvestCount: number;
  dailyHarvestDate: string;
  pauseReason: string | null;
  lastDiagnosticMessage: string | null;
}

export interface SelectorDiagnostics {
  cardsDetected: number;
  validJobsExtracted: number;
  titleFillRate: number;
  companyFillRate: number;
  urlFillRate: number;
  locationFillRate: number;
  passed: boolean;
  failureReason: string | null;
}

export const DEFAULT_CONFIG: PanenLokerConfig = {
  keywords: ['it support', 'data analyst', 'frontend developer'],
  location: 'Medan',
  selectedSites: ['glints', 'jobstreet'],
  minScrollDelaySec: 4,
  maxScrollDelaySec: 6,
  maxScrollsPerPage: 10,
  maxJobsPerKeyword: 100,
  dailyLimit: 300,
  minKeywordDelaySec: 8,
  maxKeywordDelaySec: 15,
  minSiteDelaySec: 12,
  maxSiteDelaySec: 20,
  injectSaveButtons: true,
  dryRun: false,
  enableRightPaneEnrichment: false,
  sheetsWebAppUrl: '',
  activeSheetName: 'Loker-Utama',
  telegramBotToken: '',
  telegramChatId: '',
  telegramNotifyStart: true,
  telegramNotifyProgress: true,
  telegramNotifyComplete: true,
  telegramNotifyCaptcha: true,
  telegramNotifyError: true,
  selectorOverrides: {},
};

export const SITES_REGISTRY: SiteConfig[] = [
  {
    id: 'linkedin',
    name: 'LinkedIn Indonesia',
    domain: 'linkedin.com',
    hostPermission: ['*://*.linkedin.com/*'],
    searchUrlTemplate: 'https://www.linkedin.com/jobs/search/?keywords={keyword}&location={location}',
    supportsLocation: true,
    scrollMode: 'internal-container',
    defaultMaxScrolls: 5,
    defaultMaxJobsPerKeyword: 35,
    antiBotStrictness: 'strict',
    selectors: {
      listContainer: [
        '.scaffold-layout__list',
        '.jobs-search-results-list',
        'ul.jobs-search__results-list',
      ],
      scrollContainer: [
        '.jobs-search-results-list',
        '.scaffold-layout__list > div',
        '.scaffold-layout__list',
      ],
      jobCard: [
        'li[data-occludable-job-id]',
        'li.scaffold-layout__list-item',
        'div.job-card-container',
        'div.base-card.job-search-card',
        'div.job-search-card',
        'div.base-card',
      ],
      title: [
        'a.job-card-container__link strong',
        'a.job-card-list__title--link strong',
        'a.job-card-container__link',
        '.base-search-card__title',
        'h3.base-search-card__title',
        '[data-control-name="job_card_title"]',
      ],
      company: [
        '.artdeco-entity-lockup__subtitle span',
        '.job-card-container__primary-description',
        'h4.base-search-card__subtitle a',
        'h4.base-search-card__subtitle',
        '.job-card-container__company-name',
      ],
      location: [
        '.job-card-container__metadata-wrapper li',
        '.artdeco-entity-lockup__caption li',
        '.job-search-card__location',
        '.job-card-container__metadata-item',
      ],
      salary: [
        '.job-card-container__salary-info',
        '.job-search-card__salary-info',
        '[data-test-job-card-salary]',
      ],
      employmentType: [
        '.job-card-container__metadata-item--workplace-type',
        '.job-card-container__footer-item',
      ],
      postedAt: [
        'time[datetime]',
        '.job-search-card__listdate',
        '.job-search-card__listdate--new',
      ],
      url: [
        'a.job-card-container__link[href*="/jobs/view/"]',
        'a.job-card-list__title--link[href*="/jobs/view/"]',
        'a.base-card__full-link[href*="/jobs/view/"]',
        'a[href*="/jobs/view/"]',
      ],
      snippet: [
        '.job-card-list__insight',
        '.job-search-card__snippet',
        '.job-card-container__footer-wrapper',
      ],
      loadMoreButton: [
        'button.infinite-scroller__show-more-button',
        'button[aria-label="Lihat lowongan lainnya"]',
      ],
      nextPageButton: [
        'button[aria-label="Lihat halaman berikutnya"]',
        'button[aria-label="View next page"]',
        '.artdeco-pagination__indicator--number.active + li button',
      ],
      captchaOrWallIndicator: [
        'form#challenge-form',
        '.authwall-join-form',
        '[data-test-id="authwall"]',
        'iframe[src*="checkpoint"]',
        '#captcha-internal',
      ],
      detailPanelExclude: [
        '.scaffold-layout__detail',
        '.jobs-search__job-details',
        '.jobs-details__main-content',
        '.two-pane-serp-page__detail-view',
      ],
    },
  },
  {
    id: 'glints',
    name: 'Glints',
    domain: 'glints.com',
    hostPermission: ['*://*.glints.com/*'],
    searchUrlTemplate: 'https://glints.com/id/opportunities/jobs/explore?keyword={keyword}&country=ID&locationName={location}',
    supportsLocation: true,
    scrollMode: 'window',
    defaultMaxScrolls: 10,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'medium',
    selectors: {
      listContainer: ['[data-gtm-job-list]', '.CompactJobCardList', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        '[data-gtm-job-card]',
        'div.JobCardsc__JobcardContainer',
        'article[data-job-id]',
        'div[class*="JobCardsc__JobcardContainer"]',
      ],
      title: [
        'h2 a[href*="/opportunities/jobs/"]',
        'h3 a[href*="/opportunities/jobs/"]',
        '[data-cy="job-card-title"]',
        'h2',
      ],
      company: [
        '[data-cy="job-card-company-name"]',
        'a[href*="/companies/"]',
        'span[class*="CompanyLink"]',
      ],
      location: [
        '[data-cy="job-card-location"]',
        'div[class*="LocationWrapper"] span',
        'span[class*="CardJobLocation"]',
      ],
      salary: [
        '[data-cy="job-card-salary"]',
        'span[class*="SalaryWrapper"]',
      ],
      employmentType: [
        '[data-cy="job-card-employment-type"]',
        'div[class*="TagStyle"]',
      ],
      postedAt: [
        'span[class*="UpdatedAtMessage"]',
        'time[datetime]',
      ],
      url: [
        'a[href*="/id/opportunities/jobs/"]',
        'a[href*="/opportunities/jobs/"]',
      ],
      snippet: [
        'div[class*="JobCardDescription"]',
      ],
      loadMoreButton: [],
      nextPageButton: ['button[aria-label="Next page"]'],
      captchaOrWallIndicator: ['#cf-challenge-running', 'iframe[src*="turnstile"]'],
      detailPanelExclude: ['aside[class*="JobDetail"]'],
    },
  },
  {
    id: 'jobstreet',
    name: 'JobStreet Indonesia',
    domain: 'id.jobstreet.com',
    hostPermission: ['*://*.jobstreet.com/*', '*://*.jobstreet.co.id/*'],
    searchUrlTemplate: 'https://id.jobstreet.com/id/{keyword}-jobs/in-{location}',
    supportsLocation: true,
    scrollMode: 'pagination',
    defaultMaxScrolls: 6,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'medium',
    selectors: {
      listContainer: ['[data-automation="searchResults"]', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'article[data-automation="normalJob"]',
        'article[data-automation="premiumJob"]',
        'article[data-card-type="JobCard"]',
        'article[data-job-id]',
      ],
      title: [
        'a[data-automation="jobTitle"]',
        'h3 a[href*="/job/"]',
      ],
      company: [
        'a[data-automation="jobCompany"]',
        'span[data-automation="jobCompany"]',
      ],
      location: [
        'a[data-automation="jobLocation"]',
        'span[data-automation="jobLocation"]',
      ],
      salary: [
        'span[data-automation="jobSalary"]',
      ],
      employmentType: [
        'span[data-automation="jobClassification"]',
      ],
      postedAt: [
        'span[data-automation="jobListingDate"]',
        'time[datetime]',
      ],
      url: [
        'a[data-automation="jobTitle"]',
        'a[href*="/id/job/"]',
        'a[href*="/job/"]',
      ],
      snippet: [
        'span[data-automation="jobShortDescription"]',
        'ul[data-automation="jobBullets"]',
      ],
      loadMoreButton: [],
      nextPageButton: ['a[data-automation="page-next"]', 'a[aria-label="Selanjutnya"]'],
      captchaOrWallIndicator: ['#px-captcha', '#cf-challenge-running'],
      detailPanelExclude: ['[data-automation="jobDetailsPage"]'],
    },
  },
  {
    id: 'kalibrr',
    name: 'Kalibrr',
    domain: 'kalibrr.com',
    hostPermission: ['*://*.kalibrr.com/*'],
    searchUrlTemplate: 'https://www.kalibrr.com/id-ID/home/te/{keyword}/co/{location}',
    supportsLocation: true,
    scrollMode: 'load-more',
    defaultMaxScrolls: 8,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['[itemScope][itemType*="ItemList"]', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div[itemProp="itemListElement"]',
        'div.k-border-b.k-border-tertiary-ghost-color',
        'article[data-job-id]',
      ],
      title: [
        'h2 a[itemProp="name"]',
        'a.k-text-primary-color[href*="/jobs/"]',
        'h2 a',
      ],
      company: [
        'span[itemProp="hiringOrganization"] a',
        'a[href*="/c/"][class*="subdued"]',
      ],
      location: [
        'span[itemProp="jobLocation"]',
        'a[href*="/lo/"]',
      ],
      salary: [
        'span[itemProp="baseSalary"]',
        'p[class*="salary"]',
      ],
      employmentType: [
        'span[itemProp="employmentType"]',
      ],
      postedAt: [
        'span[itemProp="datePosted"]',
        'span.k-text-subdued',
      ],
      url: [
        'h2 a[href*="/c/"]',
        'a[href*="/jobs/"]',
      ],
      snippet: [
        'p[itemProp="description"]',
      ],
      loadMoreButton: [
        'button.k-btn-primary:not([disabled])',
        'button[data-cy="load-more-jobs"]',
      ],
      nextPageButton: [],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'lokerid',
    name: 'Loker.id',
    domain: 'loker.id',
    hostPermission: ['*://*.loker.id/*'],
    searchUrlTemplate: 'https://www.loker.id/cari-lowongan-kerja?q={keyword}&lokasi={location}',
    supportsLocation: true,
    scrollMode: 'pagination',
    defaultMaxScrolls: 5,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['.job-list', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div.job-box',
        'article.job-item',
        'div[data-job-id]',
      ],
      title: [
        'h3.media-heading a',
        'h2.job-title a',
      ],
      company: [
        'div.company-name',
        'span.company-title',
      ],
      location: [
        'div.job-location',
        'td.location',
      ],
      salary: [
        'div.job-salary',
      ],
      employmentType: [
        'span.job-type',
      ],
      postedAt: [
        'time[datetime]',
        'span.job-date',
      ],
      url: [
        'h3.media-heading a[href*="loker.id/"]',
        'a[href*=".html"]',
      ],
      snippet: [
        'div.job-excerpt',
      ],
      loadMoreButton: [],
      nextPageButton: ['ul.pagination li.next a', 'a[rel="next"]'],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'indeed',
    name: 'Indeed Indonesia',
    domain: 'id.indeed.com',
    hostPermission: ['*://*.indeed.com/*'],
    searchUrlTemplate: 'https://id.indeed.com/jobs?q={keyword}&l={location}',
    supportsLocation: true,
    scrollMode: 'pagination',
    defaultMaxScrolls: 6,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'high',
    selectors: {
      listContainer: ['#mosaic-provider-jobcards', 'ul.jobsearch-ResultsList'],
      scrollContainer: ['window'],
      jobCard: [
        'div.job_seen_beacon',
        'li.css-5lfssm',
        'div[data-jk]',
      ],
      title: [
        'h2.jobTitle a span[title]',
        'h2.jobTitle span',
        'a.jcs-JobTitle',
      ],
      company: [
        'span[data-testid="company-name"]',
        'span.companyName',
      ],
      location: [
        'div[data-testid="text-location"]',
        'div.companyLocation',
      ],
      salary: [
        'div.salary-snippet-container',
        'div[data-testid="attribute_snippet_testid"]',
      ],
      employmentType: [
        'div.metadata',
      ],
      postedAt: [
        'span[data-testid="myJobsStateDate"]',
        'span.date',
      ],
      url: [
        'h2.jobTitle a[href]',
        'a.jcs-JobTitle[href]',
      ],
      snippet: [
        'div.job-snippet',
        'td.resultContent ul',
      ],
      loadMoreButton: [],
      nextPageButton: ['a[data-testid="pagination-page-next"]'],
      captchaOrWallIndicator: ['#challenge-running', 'iframe[src*="hcaptcha"]', 'iframe[src*="turnstile"]'],
      detailPanelExclude: ['#jobsearch-ViewjobPaneWrapper', '.jobsearch-RightPane'],
    },
  },
  {
    id: 'karir',
    name: 'Karir.com',
    domain: 'karir.com',
    hostPermission: ['*://*.karir.com/*'],
    searchUrlTemplate: 'https://www.karir.com/search?q={keyword}&location={location}',
    supportsLocation: true,
    scrollMode: 'load-more',
    defaultMaxScrolls: 8,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['.search-results-list', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div.opportunity-box',
        'div[data-cy="job-card"]',
        'article.karir-job-card',
      ],
      title: [
        'h4.tdd-function-name',
        'a[href*="/opportunities/"] h3',
        'h3.job-title',
      ],
      company: [
        'div.tdd-company-name',
        'p.company-name',
      ],
      location: [
        'span.tdd-location',
        'span.job-location',
      ],
      salary: [
        'span.tdd-salary',
      ],
      employmentType: [
        'span.tdd-job-type',
      ],
      postedAt: [
        'time[datetime]',
        'span.tdd-posted-at',
      ],
      url: [
        'a[href*="/opportunities/"]',
      ],
      snippet: [
        'p.tdd-description',
      ],
      loadMoreButton: ['button.btn-load-more'],
      nextPageButton: [],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: ['.opportunity-detail-pane'],
    },
  },
  {
    id: 'jobsid',
    name: 'Jobs.id',
    domain: 'jobs.id',
    hostPermission: ['*://*.jobs.id/*'],
    searchUrlTemplate: 'https://www.jobs.id/lowongan-kerja?kata-kunci={keyword}&lokasi={location}',
    supportsLocation: true,
    scrollMode: 'pagination',
    defaultMaxScrolls: 6,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['#job-ads-container', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div.single-job-ads',
        'div.job-item-card',
      ],
      title: [
        'h3 a.bold',
        'h3.job-title a',
      ],
      company: [
        'p a[href*="/perusahaan/"]',
        'span.company-name',
      ],
      location: [
        'span.location',
      ],
      salary: [
        'span.salary-text',
      ],
      employmentType: [
        'span.job-type',
      ],
      postedAt: [
        'span.text-muted',
      ],
      url: [
        'h3 a[href*="/lowongan/"]',
      ],
      snippet: [
        'p.job-desc-short',
      ],
      loadMoreButton: [],
      nextPageButton: ['ul.pagination li a[rel="next"]'],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'urbanhire',
    name: 'Urbanhire',
    domain: 'urbanhire.com',
    hostPermission: ['*://*.urbanhire.com/*'],
    searchUrlTemplate: 'https://www.urbanhire.com/jobs?keywords={keyword}&location={location}',
    supportsLocation: true,
    scrollMode: 'window',
    defaultMaxScrolls: 8,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['.job-list-container', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div.job-card-item',
        'article[data-job-id]',
      ],
      title: [
        'h3.job-title a',
        'a.job-link',
      ],
      company: [
        'span.company-name',
      ],
      location: [
        'span.location-name',
      ],
      salary: [
        'span.salary-range',
      ],
      employmentType: [
        'span.employment-type',
      ],
      postedAt: [
        'span.posted-date',
      ],
      url: [
        'a[href*="/jobs/"]',
      ],
      snippet: [
        'p.job-snippet',
      ],
      loadMoreButton: [],
      nextPageButton: [],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'topkarir',
    name: 'TopKarir',
    domain: 'topkarir.com',
    hostPermission: ['*://*.topkarir.com/*'],
    searchUrlTemplate: 'https://www.topkarir.com/lowongan-kerja?q={keyword}&lokasi={location}',
    supportsLocation: true,
    scrollMode: 'load-more',
    defaultMaxScrolls: 8,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'low',
    selectors: {
      listContainer: ['.job-listing-wrapper', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'div.card-job-item',
        'article.job-card',
      ],
      title: [
        'h3.job-title a',
        'h4.title a',
      ],
      company: [
        'p.company-name',
      ],
      location: [
        'span.job-location',
      ],
      salary: [
        'span.job-salary',
      ],
      employmentType: [
        'span.job-category',
      ],
      postedAt: [
        'span.job-date',
      ],
      url: [
        'a[href*="/lowongan/"]',
      ],
      snippet: [
        'p.job-summary',
      ],
      loadMoreButton: ['button#load-more-jobs'],
      nextPageButton: [],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'dealls',
    name: 'Dealls',
    domain: 'dealls.com',
    hostPermission: ['*://*.dealls.com/*'],
    searchUrlTemplate: 'https://dealls.com/loker?search={keyword}&city={location}',
    supportsLocation: true,
    scrollMode: 'window',
    defaultMaxScrolls: 10,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'medium',
    selectors: {
      listContainer: ['main'],
      scrollContainer: ['window'],
      jobCard: [
        'a[href*="/loker/"][class*="rounded"]',
        'div[data-testid="job-card"]',
        'article[data-job-card]',
      ],
      title: [
        'h2',
        'h3[class*="font-bold"]',
      ],
      company: [
        'p[class*="text-neutral"]',
        'span[data-testid="company-name"]',
      ],
      location: [
        'span[data-testid="job-location"]',
        'div[class*="location"] span',
      ],
      salary: [
        'span[data-testid="job-salary"]',
      ],
      employmentType: [
        'span[data-testid="employment-type"]',
      ],
      postedAt: [
        'time[datetime]',
        'span[data-testid="posted-at"]',
      ],
      url: [
        'a[href*="/loker/"]',
      ],
      snippet: [
        'p[data-testid="job-snippet"]',
      ],
      loadMoreButton: [],
      nextPageButton: [],
      captchaOrWallIndicator: ['#cf-challenge-running'],
      detailPanelExclude: [],
    },
  },
  {
    id: 'jooble',
    name: 'Jooble Indonesia',
    domain: 'id.jooble.org',
    hostPermission: ['*://*.jooble.org/*'],
    searchUrlTemplate: 'https://id.jooble.org/SearchResult?rgns={location}&ukw={keyword}',
    supportsLocation: true,
    scrollMode: 'pagination',
    defaultMaxScrolls: 6,
    defaultMaxJobsPerKeyword: 100,
    antiBotStrictness: 'medium',
    selectors: {
      listContainer: ['div[data-test-name="_jobList"]', 'main'],
      scrollContainer: ['window'],
      jobCard: [
        'article[data-test-name="_jobCard"]',
        'div[data-job-id]',
      ],
      title: [
        'h2 a[href*="/desc/"]',
        'a[data-test-name="_jobTitle"]',
      ],
      company: [
        'p[data-test-name="_companyName"]',
      ],
      location: [
        'div[data-test-name="_region"]',
      ],
      salary: [
        'p[data-test-name="_salary"]',
      ],
      employmentType: [
        'span[data-test-name="_jobType"]',
      ],
      postedAt: [
        'div[data-test-name="_dateCreated"]',
      ],
      url: [
        'a[href*="/desc/"]',
        'a[href*="/jdp/"]',
      ],
      snippet: [
        'div[data-test-name="_snippet"]',
      ],
      loadMoreButton: ['button[data-test-name="_loadMore"]'],
      nextPageButton: ['a[data-test-name="_nextPage"]'],
      captchaOrWallIndicator: ['#cf-challenge-running', 'iframe[src*="hcaptcha"]'],
      detailPanelExclude: [],
    },
  },
];

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'refid',
  'trackingid',
  'trk',
  'lipi',
  'ebp',
  'position',
  'pagenum',
  'currentjobid',
  'fbclid',
  'gclid',
  'tk',
  'vjs',
  'from',
  'advn',
]);

/**
 * Menghasilkan URL kanonik tanpa parameter pelacakan (Section 5.5 & Section 8)
 */
export function canonicalizeJobUrl(rawUrl: string, baseDomain = 'https://www.linkedin.com'): string {
  if (!rawUrl || !rawUrl.trim()) return '';
  try {
    const trimmed = rawUrl.trim();
    const parsed = new URL(trimmed, baseDomain);

    // Normalisasi khusus LinkedIn /jobs/view/<id>
    const linkedInMatch = parsed.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d{6,})/);
    if (parsed.hostname.includes('linkedin.com') && linkedInMatch) {
      return `https://www.linkedin.com/jobs/view/${linkedInMatch[1]}/`;
    }

    // Hapus parameter pelacakan
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((k) => parsed.searchParams.delete(k));
    parsed.hash = '';

    // Urutkan sisa searchParams agar deterministik
    parsed.searchParams.sort();

    return parsed.toString().replace(/\/$/, '');
  } catch {
    return rawUrl.trim().split('#')[0].split('?')[0];
  }
}

/**
 * Mengekstrak ID lowongan dari atribut data-occludable-job-id, pola URL /jobs/view/<id>, atau hash deterministik
 */
export function extractJobId(explicitId: string | null | undefined, rawUrl: string, source: string): string {
  if (explicitId && explicitId.trim()) {
    return `${source}:${explicitId.trim()}`;
  }
  const canonical = canonicalizeJobUrl(rawUrl);
  const linkedInMatch = canonical.match(/\/jobs\/view\/(\d{6,})/);
  if (linkedInMatch) {
    return `linkedin:${linkedInMatch[1]}`;
  }
  const numericIdMatch = canonical.match(/\/(?:job|jobs|loker|opportunities|desc)\/(?:[^/]*-)?([a-zA-Z0-9]{6,})/);
  if (numericIdMatch) {
    return `${source}:${numericIdMatch[1]}`;
  }
  // Hash deterministik dari URL kanonik
  let hash = 5381;
  for (let i = 0; i < canonical.length; i++) {
    hash = (hash * 33) ^ canonical.charCodeAt(i);
  }
  return `${source}:url-${(hash >>> 0).toString(16)}`;
}

/**
 * Validasi jeda scroll (Section 5.1: minimum >= 2 dan tidak boleh melebihi maksimum)
 */
export function validateDelayConfig(minSec: number, maxSec: number): { valid: boolean; error: string | null } {
  if (Number.isNaN(minSec) || Number.isNaN(maxSec)) {
    return { valid: false, error: 'Nilai jeda harus berupa angka.' };
  }
  if (minSec < 2) {
    return { valid: false, error: 'Jeda minimum tidak boleh kurang dari 2 detik.' };
  }
  if (minSec > maxSec) {
    return { valid: false, error: 'Jeda minimum tidak boleh melebihi jeda maksimum.' };
  }
  return { valid: true, error: null };
}

/**
 * Membersihkan teks hasil ekstraksi dan memastikan teks tombol ekstensi tidak ikut terbaca (Aturan 5 & 6)
 */
export function cleanExtractedText(rawText: string | null | undefined): string {
  if (!rawText) return '';
  return rawText
    .replace(/\+\s*Simpan ke PanenLoker/gi, '')
    .replace(/✓\s*Tersimpan di PanenLoker/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deduplikasi lowongan (Section 5.5 & T5):
 * Satu lowongan hanya satu baris berdasarkan ID atau URL kanonik.
 * Sumber terakhir memperbarui kata kunci yang cocok tanpa membuat duplikat.
 */
export function deduplicateAndMergeJobs(existingJobs: JobRecord[], incomingJobs: JobRecord[]): {
  jobs: JobRecord[];
  addedCount: number;
  updatedCount: number;
} {
  const byId = new Map<string, JobRecord>();
  const canonicalToId = new Map<string, string>();

  for (const job of existingJobs) {
    if (!job.title || !job.title.trim()) continue;
    const canonical = canonicalizeJobUrl(job.canonicalUrl || job.url);
    const id = job.id || extractJobId(null, canonical, job.source);
    const normalized: JobRecord = {
      ...job,
      id,
      canonicalUrl: canonical,
      title: cleanExtractedText(job.title),
      company: cleanExtractedText(job.company),
      location: cleanExtractedText(job.location),
      descriptionSnippet: cleanExtractedText(job.descriptionSnippet),
    };
    byId.set(id, normalized);
    if (canonical) {
      canonicalToId.set(canonical, id);
    }
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const rawJob of incomingJobs) {
    const cleanedTitle = cleanExtractedText(rawJob.title);
    // Aturan 5: Kartu tanpa judul dibuang.
    if (!cleanedTitle) continue;

    const canonical = canonicalizeJobUrl(rawJob.canonicalUrl || rawJob.url);
    const candidateId = rawJob.id || extractJobId(null, canonical, rawJob.source);
    const existingId = byId.has(candidateId)
      ? candidateId
      : canonical && canonicalToId.has(canonical)
      ? canonicalToId.get(canonical)!
      : null;

    if (existingId && byId.has(existingId)) {
      const prev = byId.get(existingId)!;
      byId.set(existingId, {
        ...prev,
        // Sumber terakhir memperbarui kata kunci yang cocok & melengkapi field kosong bila ada
        keyword: rawJob.keyword || prev.keyword,
        company: cleanExtractedText(rawJob.company) || prev.company,
        location: cleanExtractedText(rawJob.location) || prev.location,
        salary: cleanExtractedText(rawJob.salary) || prev.salary,
        employmentType: cleanExtractedText(rawJob.employmentType) || prev.employmentType,
        postedAt: cleanExtractedText(rawJob.postedAt) || prev.postedAt,
        descriptionSnippet: cleanExtractedText(rawJob.descriptionSnippet) || prev.descriptionSnippet,
      });
      updatedCount++;
    } else {
      const fresh: JobRecord = {
        ...rawJob,
        id: candidateId,
        canonicalUrl: canonical,
        title: cleanedTitle,
        company: cleanExtractedText(rawJob.company),
        location: cleanExtractedText(rawJob.location),
        salary: cleanExtractedText(rawJob.salary),
        employmentType: cleanExtractedText(rawJob.employmentType),
        postedAt: cleanExtractedText(rawJob.postedAt),
        descriptionSnippet: cleanExtractedText(rawJob.descriptionSnippet),
      };
      byId.set(candidateId, fresh);
      if (canonical) {
        canonicalToId.set(canonical, candidateId);
      }
      addedCount++;
    }
  }

  return {
    jobs: Array.from(byId.values()),
    addedCount,
    updatedCount,
  };
}

/**
 * Membentuk URL pencarian dari template situs, kata kunci, dan lokasi
 */
export function buildSearchUrl(site: SiteConfig, keyword: string, location: string): string {
  const kwSlug = encodeURIComponent(keyword.trim());
  const locSlug = encodeURIComponent(location.trim());
  if (site.id === 'jobstreet') {
    const dashedKw = keyword.trim().toLowerCase().replace(/\s+/g, '-');
    const dashedLoc = (location.trim() || 'indonesia').toLowerCase().replace(/\s+/g, '-');
    return `https://id.jobstreet.com/id/${encodeURIComponent(dashedKw)}-jobs/in-${encodeURIComponent(dashedLoc)}`;
  }
  return site.searchUrlTemplate
    .replace('{keyword}', kwSlug)
    .replace('{location}', site.supportsLocation ? locSlug : '');
}

/**
 * Membentuk antrean tugas sesi berantai (Section 5.2: setiap situs terpilih dikali setiap kata kunci)
 */
export function buildSessionQueue(
  selectedSiteIds: string[],
  keywords: string[],
  location: string
): SessionTask[] {
  const cleanKeywords = keywords.map((k) => k.trim()).filter(Boolean);
  const queue: SessionTask[] = [];

  for (const siteId of selectedSiteIds) {
    const site = SITES_REGISTRY.find((s) => s.id === siteId);
    if (!site) continue;
    for (const kw of cleanKeywords) {
      queue.push({
        taskId: `${site.id}__${kw.toLowerCase().replace(/\s+/g, '-')}`,
        siteId: site.id,
        siteName: site.name,
        keyword: kw,
        location: location.trim(),
        searchUrl: buildSearchUrl(site, kw, location),
        status: 'pending',
        currentScrollRound: 0,
        collectedCount: 0,
      });
    }
  }
  return queue;
}

/**
 * Verifikasi handshake CONTENT_READY (Section 5.2 & T8):
 * Hanya tab yang ditugaskan orkestrator dan saat sesi running yang boleh memulai scroll.
 */
export function verifyTabAssignment(
  session: SessionState,
  senderTabId: number | null | undefined
): { assigned: boolean; task: SessionTask | null } {
  if (
    session.status !== 'running' ||
    session.assignedTabId === null ||
    senderTabId === null ||
    senderTabId === undefined ||
    session.assignedTabId !== senderTabId
  ) {
    return { assigned: false, task: null };
  }
  const currentTask = session.queue[session.currentIndex] ?? null;
  if (!currentTask) {
    return { assigned: false, task: null };
  }
  return { assigned: true, task: currentTask };
}

/**
 * Diagnostik Selector (Aturan 8 & T10):
 * Setiap tugas melaporkan jumlah kartu terdeteksi dan persentase field terisi.
 * Bila nol kartu atau judul terisi di bawah 70 persen, tugas ditandai gagal dengan pesan jelas.
 */
export function evaluateSelectorDiagnostics(
  cardsDetected: number,
  extractedCards: Array<{ title?: string; company?: string; url?: string; location?: string }>
): SelectorDiagnostics {
  if (cardsDetected <= 0 || extractedCards.length === 0) {
    return {
      cardsDetected: 0,
      validJobsExtracted: 0,
      titleFillRate: 0,
      companyFillRate: 0,
      urlFillRate: 0,
      locationFillRate: 0,
      passed: false,
      failureReason:
        'Diagnostik selector gagal: 0 kartu lowongan terdeteksi di daftar hasil pencarian. Struktur HTML situs mungkin berubah atau halaman belum termuat.',
    };
  }

  let withTitle = 0;
  let withCompany = 0;
  let withUrl = 0;
  let withLocation = 0;

  for (const c of extractedCards) {
    if (c.title && c.title.trim()) withTitle++;
    if (c.company && c.company.trim()) withCompany++;
    if (c.url && c.url.trim()) withUrl++;
    if (c.location && c.location.trim()) withLocation++;
  }

  const titleFillRate = Math.round((withTitle / cardsDetected) * 100);
  const companyFillRate = Math.round((withCompany / cardsDetected) * 100);
  const urlFillRate = Math.round((withUrl / cardsDetected) * 100);
  const locationFillRate = Math.round((withLocation / cardsDetected) * 100);

  if (titleFillRate < 70) {
    return {
      cardsDetected,
      validJobsExtracted: withTitle,
      titleFillRate,
      companyFillRate,
      urlFillRate,
      locationFillRate,
      passed: false,
      failureReason: `Diagnostik selector gagal: Judul hanya terisi ${titleFillRate}% (di bawah ambang wajib 70% dari ${cardsDetected} kartu). Periksa atau timpa selector di Pengaturan.`,
    };
  }

  return {
    cardsDetected,
    validJobsExtracted: withTitle,
    titleFillRate,
    companyFillRate,
    urlFillRate,
    locationFillRate,
    passed: true,
    failureReason: null,
  };
}

/**
 * Validasi respons Google Apps Script (Section 5.6 & T6):
 * Bila ekstensi menerima HTML (deployment belum diset ke Anyone / halaman login Google),
 * tampilkan peringatan perbaikan yang jelas, jangan tampilkan pesan sukses palsu.
 */
export function validateAppsScriptResponse(
  rawBody: string,
  contentType = 'application/json'
): { ok: boolean; message: string; data?: Record<string, unknown> } {
  const trimmed = (rawBody || '').trim();
  if (
    contentType.includes('text/html') ||
    trimmed.startsWith('<!DOCTYPE html') ||
    trimmed.startsWith('<html') ||
    trimmed.includes('accounts.google.com')
  ) {
    return {
      ok: false,
      message:
        'Gagal menyinkronkan ke Google Sheets: Server membalas dengan halaman HTML, bukan JSON. Pastikan saat Deploy Web App di Google Apps Script Anda memilih "Execute as: Me" dan "Who has access: Anyone" (Siapa saja).',
    };
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && parsed.status === 'success') {
      return {
        ok: true,
        message: parsed.message || 'Sinkronisasi ke Google Sheets berhasil.',
        data: parsed,
      };
    }
    return {
      ok: false,
      message: parsed?.error || parsed?.message || 'Respons Apps Script tidak menunjukkan status sukses.',
    };
  } catch {
    return {
      ok: false,
      message: 'Respons dari Web App bukan JSON yang valid. Periksa kembali URL Deployment Apps Script Anda.',
    };
  }
}

/**
 * Menyiapkan pesan Telegram dengan fallback teks polos bila mengandung karakter Markdown (_, *, [) (Section 5.7 & T7)
 */
export function prepareTelegramMessage(text: string): {
  text: string;
  parseMode: 'Markdown' | undefined;
  usedPlainTextFallback: boolean;
} {
  const hasUnsafeMarkdownChars = /[_*[\]`]/.test(text);
  if (hasUnsafeMarkdownChars) {
    return {
      text,
      parseMode: undefined,
      usedPlainTextFallback: true,
    };
  }
  return {
    text,
    parseMode: 'Markdown',
    usedPlainTextFallback: false,
  };
}

/**
 * Urutan kolom tetap Google Sheets (Section 9):
 * Tanggal Simpan, Sumber, Kata Kunci, Judul, Perusahaan, Lokasi, Tipe Kerja, Gaji, Tanggal Posting, URL, Deskripsi Ringkas, Status, Keterampilan, Skor Relevansi
 */
export const GOOGLE_SHEETS_HEADERS = [
  'Tanggal Simpan',
  'Sumber',
  'Kata Kunci',
  'Judul',
  'Perusahaan',
  'Lokasi',
  'Tipe Kerja',
  'Gaji',
  'Tanggal Posting',
  'URL',
  'Deskripsi Ringkas',
  'Status',
  'Keterampilan',
  'Skor Relevansi',
] as const;

export function formatJobForGoogleSheetsRow(job: JobRecord): string[] {
  return [
    job.savedAt,
    job.source,
    job.keyword,
    job.title,
    job.company,
    job.location,
    job.employmentType,
    job.salary,
    job.postedAt,
    job.url,
    job.descriptionSnippet,
    job.status,
    job.skills || '',
    job.relevanceScore || '',
  ];
}

/**
 * Ekspor CSV dengan UTF-8 BOM (\uFEFF) agar terbaca benar di Excel Windows (Section 5.9 & T11)
 */
export function exportJobsToCsvWithBom(jobs: JobRecord[]): string {
  const escapeCsvCell = (val: string | undefined | null): string => {
    const str = (val ?? '').toString();
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = GOOGLE_SHEETS_HEADERS.map(escapeCsvCell).join(',');
  const rows = jobs.map((job) =>
    formatJobForGoogleSheetsRow(job).map(escapeCsvCell).join(',')
  );

  return '\uFEFF' + [headerLine, ...rows].join('\r\n');
}

/**
 * Menggabungkan selector bawaan situs dengan selector timpaan (override) pengguna dari pengaturan (Aturan 9)
 */
export function getMergedSiteSelectors(
  site: SiteConfig,
  overrides: Record<string, Partial<SiteSelectors>>
): SiteSelectors {
  const siteOverride = overrides[site.id];
  if (!siteOverride) return site.selectors;

  const merged: SiteSelectors = { ...site.selectors };
  (Object.keys(site.selectors) as Array<keyof SiteSelectors>).forEach((key) => {
    const customList = siteOverride[key];
    if (Array.isArray(customList) && customList.length > 0) {
      // Utamakan selector timpaan pengguna, diikuti selector bawaan sebagai cadangan berlapis
      merged[key] = Array.from(new Set([...customList, ...site.selectors[key]]));
    }
  });
  return merged;
}
