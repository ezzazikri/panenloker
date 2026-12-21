import {
  api,
  DEFAULT_CONFIG,
  GOOGLE_SHEETS_HEADERS,
  SITES_REGISTRY,
} from '../registry/sites.js';

const keywordsInput = document.getElementById('keywordsInput');
const locationInput = document.getElementById('locationInput');
const sitesGrid = document.getElementById('sitesGrid');
const selectedSitesCount = document.getElementById('selectedSitesCount');
const minDelayInput = document.getElementById('minDelayInput');
const maxDelayInput = document.getElementById('maxDelayInput');
const delayError = document.getElementById('delayError');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resumeBtn = document.getElementById('resumeBtn');
const stopBtn = document.getElementById('stopBtn');
const progressText = document.getElementById('progressText');
const sessionStatusText = document.getElementById('sessionStatusText');
const progressBar = document.getElementById('progressBar');
const recentJobsList = document.getElementById('recentJobsList');
const totalJobsCount = document.getElementById('totalJobsCount');

let currentConfig = { ...DEFAULT_CONFIG };
let currentJobs = [];

function validateDelays() {
  const minVal = Number(minDelayInput.value);
  const maxVal = Number(maxDelayInput.value);
  if (minVal < 2) {
    delayError.hidden = false;
    delayError.textContent = 'Minimum jeda tidak boleh kurang dari 2 detik.';
    return false;
  }
  if (minVal > maxVal) {
    delayError.hidden = false;
    delayError.textContent = 'Jeda minimum tidak boleh melebihi maksimum.';
    return false;
  }
  delayError.hidden = true;
  return true;
}

async function saveConfigPatch(patch) {
  currentConfig = { ...currentConfig, ...patch };
  await api.storage.local.set({ config: currentConfig });
}

function renderSitesGrid() {
  sitesGrid.innerHTML = '';
  const selected = new Set(currentConfig.selectedSites || []);
  selectedSitesCount.textContent = String(selected.size);

  SITES_REGISTRY.forEach((site) => {
    const label = document.createElement('label');
    label.className = 'site-item';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selected.has(site.id);
    cb.addEventListener('change', () => {
      if (cb.checked) selected.add(site.id);
      else selected.delete(site.id);
      selectedSitesCount.textContent = String(selected.size);
      saveConfigPatch({ selectedSites: Array.from(selected) });
    });
    const span = document.createElement('span');
    span.textContent = site.name;
    label.appendChild(cb);
    label.appendChild(span);
    sitesGrid.appendChild(label);
  });
}

function renderSessionProgress(sessionState) {
  const status = sessionState?.status || 'idle';
  const total = sessionState?.queue?.length || 0;
  const idx = Math.min(sessionState?.currentIndex || 0, total);
  const pct = total > 0 ? Math.round((idx / total) * 100) : 0;

  progressText.textContent = `Tugas ${idx} dari ${total} — ${pct}%`;
  sessionStatusText.textContent = `Status: ${status}`;
  progressBar.style.width = `${pct}%`;

  startBtn.disabled = status === 'running' || status === 'paused';
  pauseBtn.disabled = status !== 'running';
  resumeBtn.disabled = status !== 'paused';
  stopBtn.disabled = status !== 'running' && status !== 'paused';
}

function renderRecentJobs(jobs) {
  currentJobs = jobs || [];
  totalJobsCount.textContent = String(currentJobs.length);
  recentJobsList.innerHTML = '';
  currentJobs.slice(-5).reverse().forEach((job) => {
    const li = document.createElement('li');
    li.textContent = `${job.title} — ${job.company || job.source}`;
    recentJobsList.appendChild(li);
  });
}

async function initPopup() {
  const res = await api.storage.local.get(['config', 'jobsBuffer', 'sessionState']);
  currentConfig = { ...DEFAULT_CONFIG, ...(res.config || {}) };
  keywordsInput.value = (currentConfig.keywords || []).join('\n');
  locationInput.value = currentConfig.location || 'Medan';
  minDelayInput.value = String(currentConfig.minScrollDelaySec || 4);
  maxDelayInput.value = String(currentConfig.maxScrollDelaySec || 6);

  renderSitesGrid();
  renderSessionProgress(res.sessionState);
  renderRecentJobs(res.jobsBuffer || []);
}

keywordsInput.addEventListener('input', () => {
  const list = keywordsInput.value.split('\n').map((s) => s.trim()).filter(Boolean);
  saveConfigPatch({ keywords: list });
});

locationInput.addEventListener('input', () => {
  saveConfigPatch({ location: locationInput.value.trim() });
});

minDelayInput.addEventListener('input', () => {
  if (validateDelays()) saveConfigPatch({ minScrollDelaySec: Number(minDelayInput.value) });
});

maxDelayInput.addEventListener('input', () => {
  if (validateDelays()) saveConfigPatch({ maxScrollDelaySec: Number(maxDelayInput.value) });
});

document.getElementById('selectAllSitesBtn').addEventListener('click', () => {
  saveConfigPatch({ selectedSites: SITES_REGISTRY.map((s) => s.id) }).then(renderSitesGrid);
});

document.getElementById('clearSitesBtn').addEventListener('click', () => {
  saveConfigPatch({ selectedSites: [] }).then(renderSitesGrid);
});

startBtn.addEventListener('click', () => {
  if (!validateDelays()) return;
  api.runtime.sendMessage({ type: 'START_SESSION' }, (resp) => {
    if (resp?.sessionState) renderSessionProgress(resp.sessionState);
  });
});

pauseBtn.addEventListener('click', () => {
  api.runtime.sendMessage({ type: 'PAUSE_SESSION' }, (resp) => {
    if (resp?.sessionState) renderSessionProgress(resp.sessionState);
  });
});

resumeBtn.addEventListener('click', () => {
  api.runtime.sendMessage({ type: 'RESUME_SESSION' }, (resp) => {
    if (resp?.sessionState) renderSessionProgress(resp.sessionState);
  });
});

stopBtn.addEventListener('click', () => {
  api.runtime.sendMessage({ type: 'STOP_SESSION' }, (resp) => {
    if (resp?.sessionState) renderSessionProgress(resp.sessionState);
  });
});

document.getElementById('syncSheetsBtn').addEventListener('click', () => {
  api.runtime.sendMessage({ type: 'SYNC_SHEETS_NOW' });
});

document.getElementById('downloadCsvBtn').addEventListener('click', () => {
  const escapeCell = (v) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = GOOGLE_SHEETS_HEADERS.map(escapeCell).join(',');
  const rows = currentJobs.map((j) =>
    [
      j.savedAt, j.source, j.keyword, j.title, j.company, j.location,
      j.employmentType, j.salary, j.postedAt, j.url, j.descriptionSnippet,
      j.status, j.skills || '', j.relevanceScore || ''
    ].map(escapeCell).join(',')
  );
  const csvWithBom = '\uFEFF' + [header, ...rows].join('\r\n');
  const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `panenloker-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});

document.getElementById('openOptionsBtn').addEventListener('click', () => {
  api.runtime.openOptionsPage();
});

api.storage.onChanged.addListener((changes) => {
  if (changes.sessionState) renderSessionProgress(changes.sessionState.newValue);
  if (changes.jobsBuffer) renderRecentJobs(changes.jobsBuffer.newValue);
});

initPopup();
