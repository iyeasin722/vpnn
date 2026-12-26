# Black VPN (Web Edition)

Black VPN v0.9.0 rewritten as a **React + Vite + TypeScript + Tailwind CSS v4** web application, preserving the Rewire Glass 2.0 visual identity (Carbon Black `#101010`, Porcelain White `#F5F5F2`, Electric Lime `#C8FF00`, Silver Titanium `#B4B4BC`) and client-side business logic from the original Android app (`iyeasin722/black-vpn-`).

## Features Ported

- **Home Dashboard**: Compact branded header with protocol status pill, active gateway selector, connection state machine (`Idle`, `Preparing`, `Connecting`, `Connected`, `Disconnecting`, `Error`), radial 60-tick power dial, live traffic chart frame with scrub inspection and `30s`/`60s`/`3m` window selector, exit IP trace (`speed.cloudflare.com/cdn-cgi/trace`), and quick Protection controls (Ad blocking, DNS, Split tunnelling).
- **Locations & Profile Management**: Import `.ovpn` profiles via file picker (UTF-8, max 512 KiB), raw config paste, or camera/image QR code scan (`jsqr`). Full client-side validation (`validateOvpnProfile`) and metadata parsing (`parseOvpnMetadata`), search, `All`/`Favorites` tabs, `UDP`/`TCP` filter chips, `Default`/`Fastest`/`A–Z` sorting, and automatic gateway selection.
- **Insights**:
  - **Speed Test**: Live radial arc gauge measuring latency, jitter, download, and upload throughput against Cloudflare public speed endpoints (`speed.cloudflare.com`), with metered-connection confirmation.
  - **Data Usage**: Daily and per-gateway usage ledger (`localStorage`) with midnight-splitting accounting across `Current session`, `Today`, `Last 7 days`, `Last 30 days`, and `All time` views.
  - **History**: Saved speed test results (up to 50) with detail comparison modal, per-entry deletion, and clear-all confirmation.
- **Protocol & Port**: OpenVPN / WireGuard selector, `UDP · 1194` / `TCP · 443` transport override applied in memory, custom port validation (`1–65535`) with presets, and reset support.
- **Privacy & Protection**: Ad blocking toggle with conflict detection, built-in catalog of 15 public DNS providers with search/filter chips, custom IPv4/IPv6 DNS validation (max 4 addresses), split tunnelling preference mode, and system kill switch status.
- **Settings**: System / Light / Dark theme switching, Reduce motion toggle, startup auto-connect preferences (`Fastest` / `Last used`), build status dialog, privacy summary, and community links.

## Browser Platform Limitations

Because web browsers cannot open raw kernel TUN interfaces or inspect OS packages:

- **OpenVPN 3 Tunneling**: Connection transitions run the local state machine and validate/override `.ovpn` profiles in memory, but cannot establish an actual system-level VPN tunnel. Live tunnel byte counters remain unavailable (`samplingUnavailable`).
- **Gateway Ping Probes**: Direct TCP socket pings are unavailable in browsers; latency checks fall back to best-effort HTTPS `no-cors` fetches and may report unreachable due to firewall/CORS/non-HTTPS ports.
- **Kill Switch & Split Tunnelling**: OS-level Always-on VPN lockdown and per-app package routing require Android's `VpnService` API. Preferences are saved locally, and the UI surfaces their browser unavailability explicitly.
- **WireGuard**: Matches the original Android repository where WireGuard is listed as pending / not bundled.

## Scripts

```bash
npm install
npm run dev       # Start Vite dev server on http://0.0.0.0:3000
npm run lint      # Run TypeScript check (tsc --noEmit)
npm run build     # Build production bundle
```

## Licensing

Original project legal notices and licenses are preserved in `LICENSE`, `COPYRIGHT`, `LICENSING.md`, `THIRD_PARTY_NOTICES.md`, `PRIVACY.md`, `SECURITY.md`, `TRADEMARKS.md`, and `licenses/`.
