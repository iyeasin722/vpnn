import {
  GitHubApiError,
  downloadArtifactZipBytes,
  downloadReleaseAssetBytes,
  fetchLatestReleaseWithApk,
  fetchLatestSuccessfulRun,
  getRepoConfig,
} from './github.js';
import {
  MAX_APK_BYTES,
  MAX_ARTIFACT_ZIP_BYTES,
  extractApkFromArtifactZip,
  sanitizeDownloadFilename,
  verifyApkBytes,
} from './zip-apk.js';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
};

function jsonResponse(payload, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}` : 'no-store',
      ...SECURITY_HEADERS,
    },
  });
}

function getCacheTtl(env) {
  const parsed = Number(env.CACHE_TTL_SECONDS || 60);
  return Number.isFinite(parsed) && parsed >= 10 && parsed <= 600 ? Math.floor(parsed) : 60;
}

/**
 * Inspects latest successful GitHub Actions run (and public release fallback),
 * verifies any downloadable APK securely on the backend when credentials allow,
 * and returns strictly honest metadata — never fabricating versions or ABIs.
 */
async function buildLatestPayload(env, ctx) {
  const config = getRepoConfig(env);
  const now = Date.now();
  const repoUrl = `https://github.com/${config.owner}/${config.repo}`;

  const [runResult, releaseResult] = await Promise.allSettled([
    fetchLatestSuccessfulRun(env),
    fetchLatestReleaseWithApk(env),
  ]);

  if (runResult.status === 'rejected' && releaseResult.status === 'rejected') {
    const err = runResult.reason;
    const status = err instanceof GitHubApiError ? err.status : 502;
    return {
      status,
      body: {
        available: false,
        appName: 'BLACK VPN',
        repoUrl,
        error: {
          code: err instanceof GitHubApiError ? err.code : 'FETCH_FAILED',
          message: err?.message || 'Could not reach GitHub API.',
        },
        checkedAt: new Date(now).toISOString(),
      },
    };
  }

  const runBundle = runResult.status === 'fulfilled' ? runResult.value : null;
  const releaseBundle = releaseResult.status === 'fulfilled' ? releaseResult.value : null;
  const artifacts = [];
  let tokenRequiredNote = null;

  // 1. Collect GitHub Actions artifacts from the latest successful run.
  if (runBundle && Array.isArray(runBundle.artifacts)) {
    for (const art of runBundle.artifacts) {
      const expired = Boolean(art.expired) || (art.expires_at ? Date.parse(art.expires_at) <= now : false);
      const entry = {
        id: String(art.id),
        source: 'actions_artifact',
        name: art.name,
        expired,
        expiresAt: art.expires_at || null,
        archiveSizeBytes: art.size_in_bytes || null,
        apkSizeBytes: null,
        fileName: null,
        versionName: null,
        versionCode: null,
        packageName: null,
        sha256: null,
        architectures: [],
        verified: false,
        checks: null,
        downloadUrl: null,
      };

      if (!expired) {
        if (config.hasToken) {
          // Verify inside cache if possible so frontend sees exact APK size, ABIs, and SHA-256.
          try {
            const inspected = await getOrExtractArtifactApk(env, ctx, art.id);
            entry.verified = true;
            entry.fileName = inspected.fileName;
            entry.apkSizeBytes = inspected.verification.sizeBytes;
            entry.versionName = inspected.verification.versionName;
            entry.versionCode = inspected.verification.versionCode;
            entry.packageName = inspected.verification.packageName;
            entry.sha256 = inspected.verification.sha256;
            entry.architectures = inspected.verification.architectures;
            entry.checks = inspected.verification.checks;
            entry.downloadUrl = `/api/download?source=artifact&id=${encodeURIComponent(entry.id)}`;
          } catch (err) {
            entry.verificationError = err?.message || 'Artifact could not be verified as a valid APK.';
          }
        } else {
          tokenRequiredNote =
            'GitHub requires a server-side GITHUB_TOKEN secret (actions:read) to extract and verify Actions artifact ZIPs. Publish a GitHub Release with the .apk asset or add GITHUB_TOKEN in Cloudflare Worker secrets.';
        }
      }
      artifacts.push(entry);
    }
  }

  // 2. Collect GitHub Release `.apk` assets (works publicly without a token!).
  if (releaseBundle && Array.isArray(releaseBundle.assets)) {
    const tagVersion = String(releaseBundle.release.tag_name || '').replace(/^v/i, '') || null;
    for (const asset of releaseBundle.assets) {
      const entry = {
        id: String(asset.id),
        source: 'release_asset',
        name: asset.name,
        expired: false,
        expiresAt: null,
        archiveSizeBytes: asset.size || null,
        apkSizeBytes: asset.size || null,
        fileName: asset.name,
        versionName: tagVersion,
        versionCode: null,
        packageName: null,
        sha256: null,
        architectures: [],
        verified: false,
        checks: null,
        downloadUrl: null,
      };
      try {
        const inspected = await getOrExtractReleaseApk(env, ctx, asset.id, asset.url, asset.name);
        entry.verified = true;
        entry.apkSizeBytes = inspected.verification.sizeBytes;
        entry.versionName = inspected.verification.versionName || tagVersion;
        entry.versionCode = inspected.verification.versionCode;
        entry.packageName = inspected.verification.packageName;
        entry.sha256 = inspected.verification.sha256;
        entry.architectures = inspected.verification.architectures;
        entry.checks = inspected.verification.checks;
        entry.downloadUrl = `/api/download?source=release&id=${encodeURIComponent(entry.id)}`;
      } catch (err) {
        entry.verificationError = err?.message || 'Release asset failed APK verification.';
      }
      artifacts.push(entry);
    }
  }

  const validArtifacts = artifacts.filter((a) => a.verified && !a.expired && a.downloadUrl);
  const allExpired = artifacts.length > 0 && artifacts.every((a) => a.expired);

  const run = runBundle?.run || null;
  const release = releaseBundle?.release || null;
  const primary = validArtifacts[0] || null;

  return {
    status: 200,
    body: {
      available: validArtifacts.length > 0,
      appName: 'BLACK VPN',
      repoUrl,
      build: run
        ? {
            id: run.id,
            runNumber: run.run_number,
            name: run.name || 'CI',
            status: run.conclusion || run.status || 'success',
            branch: run.head_branch || config.branch,
            commitSha: run.head_sha ? run.head_sha.slice(0, 7) : null,
            commitMessage: run.display_title || run.head_commit?.message?.split('\n')[0] || null,
            builtAt: run.updated_at || run.created_at || null,
            runUrl: run.html_url || `${repoUrl}/actions`,
          }
        : null,
      release: release
        ? {
            tagName: release.tag_name,
            name: release.name || release.tag_name,
            publishedAt: release.published_at || null,
            url: release.html_url || `${repoUrl}/releases`,
          }
        : null,
      primaryArtifact: primary,
      artifacts,
      notice:
        validArtifacts.length > 0
          ? null
          : allExpired
            ? 'All build artifacts from the latest workflow run have expired. Trigger a new GitHub Actions build.'
            : tokenRequiredNote ||
              'No verified APK artifact is currently available from the latest successful build.',
      checkedAt: new Date(now).toISOString(),
    },
  };
}

const memoryApkCache = new Map();

function rememberApk(key, value) {
  // Bound in-memory isolate cache to 1 APK to stay safely within Worker free-tier memory.
  if (memoryApkCache.size >= 1) {
    memoryApkCache.clear();
  }
  memoryApkCache.set(key, { value, expiresAt: Date.now() + 5 * 60 * 1000 });
}

function readRememberedApk(key) {
  const hit = memoryApkCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryApkCache.delete(key);
    return null;
  }
  return hit.value;
}

async function getOrExtractArtifactApk(env, _ctx, artifactId) {
  const cacheKey = `artifact:${artifactId}`;
  const cached = readRememberedApk(cacheKey);
  if (cached) return cached;

  const zipBytes = await downloadArtifactZipBytes(env, artifactId, MAX_ARTIFACT_ZIP_BYTES);
  const extracted = await extractApkFromArtifactZip(zipBytes);
  rememberApk(cacheKey, extracted);
  return extracted;
}

async function getOrExtractReleaseApk(env, _ctx, assetId, assetUrl, fileName) {
  const cacheKey = `release:${assetId}`;
  const cached = readRememberedApk(cacheKey);
  if (cached) return cached;

  const apkBytes = await downloadReleaseAssetBytes(env, assetUrl, MAX_APK_BYTES);
  const verification = await verifyApkBytes(apkBytes);
  const result = { fileName, apkBytes, verification };
  rememberApk(cacheKey, result);
  return result;
}

async function handleDownload(url, env, ctx) {
  const source = url.searchParams.get('source');
  const id = url.searchParams.get('id');
  if (!id || !/^\d+$/.test(id)) {
    return jsonResponse({ error: 'Invalid or missing numeric artifact id.' }, 400);
  }
  if (source !== 'artifact' && source !== 'release') {
    return jsonResponse({ error: 'Invalid download source.' }, 400);
  }

  // Strictly verify the requested ID belongs to the configured repository's
  // latest successful run or latest release before downloading anything (prevents SSRF/IDOR).
  let extracted;
  if (source === 'artifact') {
    const runBundle = await fetchLatestSuccessfulRun(env);
    const match = runBundle?.artifacts?.find((a) => String(a.id) === id);
    if (!match) {
      return jsonResponse({ error: 'Artifact not found in the latest successful workflow run.' }, 404);
    }
    if (match.expired || (match.expires_at && Date.parse(match.expires_at) <= Date.now())) {
      return jsonResponse({ error: 'This artifact has expired on GitHub Actions.' }, 410);
    }
    extracted = await getOrExtractArtifactApk(env, ctx, id);
  } else {
    const releaseBundle = await fetchLatestReleaseWithApk(env);
    const asset = releaseBundle?.assets?.find((a) => String(a.id) === id);
    if (!asset) {
      return jsonResponse({ error: 'APK asset not found in the latest GitHub Release.' }, 404);
    }
    extracted = await getOrExtractReleaseApk(env, ctx, id, asset.url, asset.name);
  }

  const downloadName = sanitizeDownloadFilename(extracted.fileName, extracted.verification.versionName);
  return new Response(extracted.apkBytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': `attachment; filename="${downloadName}"`,
      'Content-Length': String(extracted.apkBytes.byteLength),
      'X-APK-SHA256': extracted.verification.sha256,
      'X-APK-Verified': 'true',
      'Cache-Control': 'private, max-age=300',
      ...SECURITY_HEADERS,
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: 'Method not allowed.' }, 405);
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'black-vpn-download-portal' }, 200, 10);
    }

    if (url.pathname === '/api/latest') {
      const ttl = getCacheTtl(env);
      const cache = caches.default;
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const bypass = url.searchParams.get('fresh') === '1';

      if (!bypass) {
        const hit = await cache.match(cacheKey);
        if (hit) return hit;
      }

      const { status, body } = await buildLatestPayload(env, ctx);
      const response = jsonResponse(body, status, status === 200 ? ttl : 0);
      if (status === 200 && !bypass) {
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
      }
      return response;
    }

    if (url.pathname === '/api/download') {
      try {
        return await handleDownload(url, env, ctx);
      } catch (err) {
        const status = err instanceof GitHubApiError ? err.status : 500;
        return jsonResponse(
          {
            error: err?.message || 'Unable to prepare verified APK download.',
            code: err instanceof GitHubApiError ? err.code : 'DOWNLOAD_ERROR',
          },
          status
        );
      }
    }

    // Serve static frontend assets via Cloudflare Workers Static Assets.
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404, headers: SECURITY_HEADERS });
  },
};
