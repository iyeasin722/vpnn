// BLACK VPN APK Download Portal client.
// Never contains any GitHub tokens or secrets — all GitHub API access stays server-side.

const REFRESH_INTERVAL_MS = 60_000;

const els = {
  liveBadge: document.getElementById('liveBadge'),
  liveBadgeText: document.getElementById('liveBadgeText'),
  refreshBtn: document.getElementById('refreshBtn'),
  retryBtn: document.getElementById('retryBtn'),
  repoLink: document.getElementById('repoLink'),
  actionsFallbackLink: document.getElementById('actionsFallbackLink'),
  loadingState: document.getElementById('loadingState'),
  noticeState: document.getElementById('noticeState'),
  noticeTitle: document.getElementById('noticeTitle'),
  noticeMessage: document.getElementById('noticeMessage'),
  readyState: document.getElementById('readyState'),
  artifactPickerWrap: document.getElementById('artifactPickerWrap'),
  artifactPicker: document.getElementById('artifactPicker'),
  ctaRow: document.getElementById('ctaRow'),
  downloadBtn: document.getElementById('downloadBtn'),
  downloadMeta: document.getElementById('downloadMeta'),
  copyShaBtn: document.getElementById('copyShaBtn'),
  metaAppName: document.getElementById('metaAppName'),
  metaVersion: document.getElementById('metaVersion'),
  metaDate: document.getElementById('metaDate'),
  metaDateSub: document.getElementById('metaDateSub'),
  metaSize: document.getElementById('metaSize'),
  metaSizeSub: document.getElementById('metaSizeSub'),
  metaArch: document.getElementById('metaArch'),
  metaStatus: document.getElementById('metaStatus'),
  metaRunLink: document.getElementById('metaRunLink'),
  verifySection: document.getElementById('verifySection'),
  chkExpiryText: document.getElementById('chkExpiryText'),
  packageBadge: document.getElementById('packageBadge'),
  shaValue: document.getElementById('shaValue'),
  autoRefreshInfo: document.getElementById('autoRefreshInfo'),
  toast: document.getElementById('toast'),
};

let currentPayload = null;
let selectedArtifactId = null;
let lastBuildSignature = null;
let toastTimer = null;
let refreshTimer = null;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatRelative(iso) {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const diffSec = Math.round((Date.now() - ms) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return `${days}d ago`;
}

function formatExactDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatExpiry(iso) {
  if (!iso) return 'Does not expire (Release asset)';
  const remainingMs = Date.parse(iso) - Date.now();
  if (!Number.isFinite(remainingMs)) return 'Active artifact';
  if (remainingMs <= 0) return 'Expired';
  const days = Math.floor(remainingMs / 86400000);
  if (days >= 1) return `Expires in ${days}d`;
  const hours = Math.max(1, Math.floor(remainingMs / 3600000));
  return `Expires in ${hours}h`;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2600);
}

function setLiveBadge(mode, text) {
  els.liveBadge.classList.remove('is-live', 'is-error', 'is-loading');
  els.liveBadge.classList.add(mode);
  els.liveBadgeText.textContent = text;
}

function getValidArtifacts(payload) {
  return (payload?.artifacts || []).filter((a) => a.verified && !a.expired && Boolean(a.downloadUrl));
}

function renderArtifactPicker(validArtifacts) {
  els.artifactPicker.innerHTML = '';
  if (validArtifacts.length <= 1) {
    els.artifactPickerWrap.classList.add('hidden');
    return;
  }
  els.artifactPickerWrap.classList.remove('hidden');
  for (const art of validArtifacts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-pill' + (art.id === selectedArtifactId ? ' is-active' : '');
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(art.id === selectedArtifactId));
    btn.textContent = art.fileName || art.name;
    btn.addEventListener('click', () => {
      selectedArtifactId = art.id;
      renderReady(currentPayload);
    });
    els.artifactPicker.appendChild(btn);
  }
}

function renderReady(payload) {
  const validArtifacts = getValidArtifacts(payload);
  if (validArtifacts.length === 0) {
    els.readyState.classList.add('hidden');
    els.ctaRow.classList.add('hidden');
    els.verifySection.classList.add('hidden');
    els.noticeState.classList.remove('hidden');
    els.noticeState.classList.remove('is-error');
    els.noticeTitle.textContent = 'No verified APK ready yet';
    els.noticeMessage.textContent =
      payload.notice || 'No active, verified APK artifact was found in the latest successful workflow run.';
    setLiveBadge('is-loading', 'Awaiting APK');
    return;
  }

  if (!validArtifacts.some((a) => a.id === selectedArtifactId)) {
    selectedArtifactId = validArtifacts[0].id;
  }
  const active = validArtifacts.find((a) => a.id === selectedArtifactId) || validArtifacts[0];

  els.noticeState.classList.add('hidden');
  els.readyState.classList.remove('hidden');
  els.ctaRow.classList.remove('hidden');
  els.verifySection.classList.remove('hidden');

  renderArtifactPicker(validArtifacts);

  // Download CTA (only shown because `active.downloadUrl` is verified).
  els.downloadBtn.href = active.downloadUrl;
  els.downloadBtn.setAttribute('download', active.fileName || 'black-vpn.apk');
  const sizeText = formatBytes(active.apkSizeBytes);
  els.downloadMeta.textContent = `${active.fileName || 'APK'} · ${sizeText}`;

  // Metadata tiles (strictly verified values only).
  els.metaAppName.textContent = payload.appName || 'BLACK VPN';
  els.metaVersion.textContent = active.versionName
    ? `v${active.versionName}${active.versionCode != null ? ` (${active.versionCode})` : ''}`
    : payload.release?.tagName || 'Unversioned build';

  const buildIso = payload.build?.builtAt || payload.release?.publishedAt || null;
  els.metaDate.textContent = formatRelative(buildIso);
  els.metaDateSub.textContent = formatExactDate(buildIso);

  els.metaSize.textContent = sizeText;
  els.metaSizeSub.textContent = active.apkSizeBytes ? `${active.apkSizeBytes.toLocaleString()} bytes` : '';

  els.metaArch.innerHTML = '';
  if (Array.isArray(active.architectures) && active.architectures.length > 0) {
    for (const arch of active.architectures) {
      const pill = document.createElement('span');
      pill.className = 'arch-pill';
      pill.textContent = arch.label;
      pill.title = arch.abi;
      els.metaArch.appendChild(pill);
    }
  } else {
    const unknown = document.createElement('span');
    unknown.className = 'meta-sub';
    unknown.textContent = 'No native ABI verified';
    els.metaArch.appendChild(unknown);
  }

  if (payload.build) {
    els.metaStatus.textContent = `${String(payload.build.status).toUpperCase()} · #${payload.build.runNumber}`;
    els.metaStatus.className = 'meta-value status-ok';
    els.metaRunLink.href = payload.build.runUrl;
    els.metaRunLink.textContent = `Run #${payload.build.runNumber}${payload.build.commitSha ? ` (${payload.build.commitSha})` : ''} ↗`;
    els.metaRunLink.classList.remove('hidden');
  } else if (payload.release) {
    els.metaStatus.textContent = `RELEASE · ${payload.release.tagName}`;
    els.metaStatus.className = 'meta-value status-ok';
    els.metaRunLink.href = payload.release.url;
    els.metaRunLink.textContent = 'View GitHub Release ↗';
    els.metaRunLink.classList.remove('hidden');
  }

  // Verification panel
  els.chkExpiryText.textContent = formatExpiry(active.expiresAt);
  els.shaValue.textContent = active.sha256 || '—';
  if (active.packageName) {
    els.packageBadge.textContent = active.packageName;
    els.packageBadge.classList.remove('hidden');
  } else {
    els.packageBadge.classList.add('hidden');
  }

  els.copyShaBtn.onclick = async () => {
    if (!active.sha256) return;
    try {
      await navigator.clipboard.writeText(active.sha256);
      showToast('SHA-256 checksum copied');
    } catch {
      showToast('Could not access clipboard');
    }
  };

  setLiveBadge('is-live', payload.build ? `Build #${payload.build.runNumber} live` : 'Release live');
}

function renderError(message) {
  els.loadingState.classList.add('hidden');
  els.readyState.classList.add('hidden');
  els.ctaRow.classList.add('hidden');
  els.verifySection.classList.add('hidden');
  els.noticeState.classList.remove('hidden');
  els.noticeState.classList.add('is-error');
  els.noticeTitle.textContent = 'Unable to load latest build';
  els.noticeMessage.textContent = message;
  setLiveBadge('is-error', 'Check failed');
}

async function fetchLatest({ fresh = false, silent = false } = {}) {
  if (!silent) {
    els.refreshBtn.classList.add('is-spinning');
  }
  try {
    const res = await fetch(fresh ? '/api/latest?fresh=1' : '/api/latest', {
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || data?.error || `Server responded with HTTP ${res.status}.`);
    }
    if (!data) {
      throw new Error('Empty response received from API.');
    }

    if (data.repoUrl) {
      els.repoLink.href = data.repoUrl;
      els.actionsFallbackLink.href = `${data.repoUrl}/actions`;
    }

    const newSig = `${data.build?.id || ''}:${data.release?.tagName || ''}:${data.primaryArtifact?.sha256 || ''}`;
    if (lastBuildSignature && newSig !== lastBuildSignature && data.available) {
      showToast('New verified build detected!');
    }
    lastBuildSignature = newSig;

    currentPayload = data;
    els.loadingState.classList.add('hidden');
    renderReady(data);
    els.autoRefreshInfo.textContent = `Updated ${formatExactDate(data.checkedAt)} · Auto-refreshes every 60s`;
  } catch (err) {
    if (!currentPayload || !silent) {
      renderError(err?.message || 'Network error while contacting the backend API.');
    }
  } finally {
    els.refreshBtn.classList.remove('is-spinning');
  }
}

function scheduleAutoRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      fetchLatest({ silent: true });
    }
  }, REFRESH_INTERVAL_MS);
}

els.refreshBtn.addEventListener('click', () => fetchLatest({ fresh: true }));
els.retryBtn.addEventListener('click', () => {
  els.noticeState.classList.add('hidden');
  els.loadingState.classList.remove('hidden');
  fetchLatest({ fresh: true });
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    fetchLatest({ silent: true });
  }
});

fetchLatest();
scheduleAutoRefresh();
