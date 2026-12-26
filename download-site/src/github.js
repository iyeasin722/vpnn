// Server-side GitHub REST API client for Cloudflare Workers.
// GITHUB_TOKEN is read strictly from Worker env secrets and never exposed.

const GITHUB_API = 'https://api.github.com';
const USER_AGENT = 'BLACK-VPN-Download-Portal/1.0';

function buildHeaders(env, accept = 'application/vnd.github+json') {
  const headers = {
    Accept: accept,
    'User-Agent': USER_AGENT,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim()) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN.trim()}`;
  }
  return headers;
}

export class GitHubApiError extends Error {
  constructor(message, status = 502, code = 'GITHUB_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function fetchJson(url, env) {
  const res = await fetch(url, { headers: buildHeaders(env) });
  if (res.status === 401) {
    throw new GitHubApiError(
      'GitHub authentication failed. Verify the server-side GITHUB_TOKEN secret.',
      401,
      'GITHUB_UNAUTHORIZED'
    );
  }
  if (res.status === 403) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      throw new GitHubApiError(
        'GitHub API rate limit reached. Add a GITHUB_TOKEN secret or try again shortly.',
        429,
        'RATE_LIMITED'
      );
    }
    throw new GitHubApiError(
      'Access denied by GitHub. Ensure GITHUB_TOKEN has actions:read and contents:read access.',
      403,
      'GITHUB_FORBIDDEN'
    );
  }
  if (res.status === 404) {
    throw new GitHubApiError(
      'Repository or resource not found. Check GITHUB_OWNER, GITHUB_REPO, or token permissions.',
      404,
      'NOT_FOUND'
    );
  }
  if (!res.ok) {
    throw new GitHubApiError(`GitHub API returned HTTP ${res.status}.`, 502, 'GITHUB_HTTP_ERROR');
  }
  return res.json();
}

export function getRepoConfig(env) {
  const owner = (env.GITHUB_OWNER || 'iyeasin722').trim();
  const repo = (env.GITHUB_REPO || 'black-vpn-').trim();
  const workflowFile = (env.GITHUB_WORKFLOW_FILE || '').trim();
  const branch = (env.GITHUB_BRANCH || 'main').trim();
  return { owner, repo, workflowFile, branch, hasToken: Boolean(env.GITHUB_TOKEN && env.GITHUB_TOKEN.trim()) };
}

/**
 * Fetches the latest successful GitHub Actions workflow run and its artifacts.
 */
export async function fetchLatestSuccessfulRun(env) {
  const { owner, repo, workflowFile, branch } = getRepoConfig(env);
  const query = new URLSearchParams({
    status: 'success',
    per_page: '10',
  });
  if (branch) query.set('branch', branch);

  const path = workflowFile
    ? `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflowFile)}/runs?${query}`
    : `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs?${query}`;

  const data = await fetchJson(`${GITHUB_API}${path}`, env);
  const runs = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
  if (runs.length === 0) {
    return null;
  }

  for (const run of runs) {
    const artifactsData = await fetchJson(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${run.id}/artifacts?per_page=30`,
      env
    );
    const allArtifacts = Array.isArray(artifactsData.artifacts) ? artifactsData.artifacts : [];
    const apkCandidates = allArtifacts.filter((a) => {
      const name = String(a.name || '').toLowerCase();
      return name.includes('apk') || name.includes('release') || name.includes('android');
    });
    if (apkCandidates.length > 0 || run === runs[0]) {
      return { run, artifacts: apkCandidates.length > 0 ? apkCandidates : allArtifacts };
    }
  }
  return { run: runs[0], artifacts: [] };
}

/**
 * Public, zero-token fallback: fetches the latest GitHub Release containing an `.apk` asset.
 */
export async function fetchLatestReleaseWithApk(env) {
  const { owner, repo } = getRepoConfig(env);
  try {
    const release = await fetchJson(
      `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
      env
    );
    const assets = Array.isArray(release.assets)
      ? release.assets.filter((a) => String(a.name || '').toLowerCase().endsWith('.apk'))
      : [];
    if (assets.length === 0) return null;
    return { release, assets };
  } catch (err) {
    if (err instanceof GitHubApiError && err.code === 'NOT_FOUND') {
      return null;
    }
    throw err;
  }
}

/**
 * Downloads a GitHub Actions artifact ZIP securely.
 * Follows the 302 redirect manually so Authorization is NEVER leaked to blob storage.
 */
export async function downloadArtifactZipBytes(env, artifactId, maxBytes) {
  const { owner, repo, hasToken } = getRepoConfig(env);
  if (!hasToken) {
    throw new GitHubApiError(
      'Downloading GitHub Actions artifact ZIPs requires a server-side GITHUB_TOKEN secret (actions:read).',
      401,
      'TOKEN_REQUIRED_FOR_ARTIFACT_ZIP'
    );
  }

  const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/artifacts/${encodeURIComponent(String(artifactId))}/zip`;
  const initial = await fetch(url, {
    headers: buildHeaders(env, 'application/vnd.github+json'),
    redirect: 'manual',
  });

  let downloadRes = initial;
  if (initial.status >= 300 && initial.status < 400) {
    const location = initial.headers.get('location');
    if (!location || !location.startsWith('https://')) {
      throw new GitHubApiError('GitHub returned an invalid artifact redirect URL.', 502, 'BAD_REDIRECT');
    }
    // Never forward Authorization header to third-party signed blob URLs.
    downloadRes = await fetch(location, {
      headers: { 'User-Agent': USER_AGENT },
    });
  }

  if (downloadRes.status === 410) {
    throw new GitHubApiError('This GitHub Actions artifact has expired.', 410, 'ARTIFACT_EXPIRED');
  }
  if (!downloadRes.ok) {
    throw new GitHubApiError(`Failed to download artifact ZIP (HTTP ${downloadRes.status}).`, 502, 'DOWNLOAD_FAILED');
  }

  const contentLength = Number(downloadRes.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new GitHubApiError('Artifact ZIP exceeds maximum allowed download size.', 413, 'FILE_TOO_LARGE');
  }

  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength > maxBytes) {
    throw new GitHubApiError('Artifact ZIP exceeds maximum allowed download size.', 413, 'FILE_TOO_LARGE');
  }
  return new Uint8Array(arrayBuffer);
}

/**
 * Downloads a GitHub Release `.apk` asset directly (works without token on public repos).
 */
export async function downloadReleaseAssetBytes(env, assetUrl, maxBytes) {
  const res = await fetch(assetUrl, {
    headers: buildHeaders(env, 'application/octet-stream'),
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new GitHubApiError(`Failed to download release APK asset (HTTP ${res.status}).`, 502, 'DOWNLOAD_FAILED');
  }
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new GitHubApiError('Release APK exceeds maximum allowed download size.', 413, 'FILE_TOO_LARGE');
  }
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    throw new GitHubApiError('Release APK exceeds maximum allowed download size.', 413, 'FILE_TOO_LARGE');
  }
  return new Uint8Array(buffer);
}
