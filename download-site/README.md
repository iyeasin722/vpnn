# BLACK VPN — APK Download Website

A modern, responsive, free-tier **Cloudflare Workers + Static Assets** portal that automatically fetches the latest successful GitHub Actions APK artifact (and public GitHub Release `.apk` assets) from [`iyeasin722/black-vpn-`](https://github.com/iyeasin722/black-vpn-), extracts the real `.apk` securely on the server, verifies its structure, ABIs, and SHA-256 checksum, and serves a verified Android download.

## Features

- **Pitch-black glassmorphism UI** (`#050505` background, `#06B6D4` cyan accent) built for mobile, desktop, and Android browsers.
- **Zero-dependency backend** (`src/zip-apk.js`) that safely parses ZIP archives, extracts `.apk` files via `DecompressionStream('deflate-raw')`, rejects HTML/XML/path-traversal/zip-bombs, verifies `PK` header + `AndroidManifest.xml` + `classes.dex`, detects **only verified native ABIs** (`arm64-v8a` / `armeabi-v7a`), reads `output-metadata.json` and binary manifest metadata, and computes SHA-256 with Web Crypto.
- **Safe binary APK downloads** (`/api/download`) streamed with `application/vnd.android.package-archive`, `X-Content-Type-Options: nosniff`, and `X-APK-SHA256`.
- **No exposed secrets** — `GITHUB_TOKEN` lives strictly inside Cloudflare Worker secrets (`env.GITHUB_TOKEN`) and is **never** forwarded to third-party signed blob redirect URLs.
- **Smart availability** — respects GitHub artifact expiration and **hides the Download APK button** when no valid, non-expired, verified APK exists.
- **Auto-refresh** every 60 seconds (pauses automatically when the tab is hidden).

## Project Structure

```text
download-site/
├── wrangler.toml          # Cloudflare Workers + Static Assets config
├── package.json           # dev, deploy, and test scripts
├── .dev.vars.example      # Local secret template (never commit .dev.vars)
├── src/
│   ├── worker.js          # API routes (/api/latest, /api/download, /api/health)
│   ├── github.js          # Secure GitHub REST API client
│   └── zip-apk.js         # ZIP extraction, APK verification, AXML + SHA-256
├── public/
│   ├── index.html         # Responsive glassmorphism UI shell
│   ├── styles.css         # #050505 + #06B6D4 theme & skeletons
│   ├── app.js             # Auto-refreshing client (zero tokens)
│   └── logo.svg           # BLACK VPN vector emblem
└── test/
    └── zip-apk.test.mjs   # Node.js unit tests for ZIP/APK verification
```

## API Endpoints

| Endpoint | Description |
| --- | --- |
| `GET /api/latest` | Returns latest successful GitHub Actions run, verified APK metadata, ABIs, SHA-256, and expiry (`?fresh=1` bypasses edge cache). |
| `GET /api/download?source=artifact&id=<id>` | Verifies the numeric ID belongs to the latest run, extracts the real `.apk` from GitHub's `.zip` artifact, verifies integrity, and streams the `.apk`. |
| `GET /api/download?source=release&id=<id>` | Verifies and streams an `.apk` asset from the latest public GitHub Release. |
| `GET /api/health` | Simple health probe. |

## Important GitHub Note (Actions Artifact ZIPs vs Releases)

GitHub requires authentication (`Authorization: Bearer <token>`) to download **Actions artifact ZIPs** via the REST API, even for public repositories.

- **Option A — GitHub Actions Artifacts (Recommended for every CI push):** Add a fine-grained Personal Access Token with **Actions: Read** and **Contents: Read** (scoped only to `iyeasin722/black-vpn-`) as a Cloudflare secret named `GITHUB_TOKEN`.
- **Option B — Public GitHub Releases (Zero token needed):** Push a tag such as `v0.9.0` to trigger `.github/workflows/android-release.yml`. Public release `.apk` assets work automatically without any token.

## Free Deployment (Cloudflare Workers + Static Assets)

1. Install dependencies:
   ```bash
   cd download-site
   npm install
   ```
2. Run unit tests:
   ```bash
   npm test
   ```
3. Log in to Cloudflare (free account):
   ```bash
   npx wrangler login
   ```
4. Configure your server-side GitHub token (required for Actions artifact extraction or private repos):
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```
5. Deploy to Cloudflare (free `*.workers.dev` URL + optional custom domain):
   ```bash
   npm run deploy
   ```

## Local Development

```bash
cp .dev.vars.example .dev.vars
# Add GITHUB_TOKEN=... inside .dev.vars if testing Actions artifact extraction
npm run dev
```

Open `http://localhost:8787`.

## Environment Variables (`wrangler.toml` `[vars]`)

- `GITHUB_OWNER`: GitHub username or org (default: `iyeasin722`)
- `GITHUB_REPO`: Repository name (default: `black-vpn-`)
- `GITHUB_BRANCH`: Branch to watch for successful runs (default: `main`)
- `GITHUB_WORKFLOW_FILE`: Optional workflow filename filter (e.g., `ci.yml`; empty checks all workflows)
- `CACHE_TTL_SECONDS`: Edge cache lifetime for `/api/latest` (default: `60`)
