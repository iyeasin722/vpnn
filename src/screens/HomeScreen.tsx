import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  GitBranch,
  Globe,
  Shield,
  Sparkles,
} from 'lucide-react';
import { ConnectionHero } from '../components/ConnectionHero';
import { LiveTrafficChart } from '../components/TrafficCharts';
import {
  BrandLogo,
  CountryFlagBadge,
  RewireDivider,
  RewireSectionLabel,
  RewireSettingRow,
  RewireSwitch,
} from '../components/ui/RewireUi';
import { MetricFormat } from '../lib/metricFormat';
import { getProtocolSummaryLabel } from '../lib/protocol';
import {
  CatalogServer,
  ConnectionStatus,
  PrivacyPreferences,
  ProtocolPreferences,
  ResolvedDns,
  ServerSelectionMode,
  SplitMode,
  VpnConnectionState,
  VpnProtocol,
  VpnStatsUiState,
} from '../types/models';

export interface HomeScreenProps {
  connectionState: VpnConnectionState;
  connectionStatus: ConnectionStatus;
  activeServer: CatalogServer | null;
  serverCount: number;
  selectionMode: ServerSelectionMode;
  protocolPrefs: ProtocolPreferences;
  privacyPrefs: PrivacyPreferences;
  resolvedDns: ResolvedDns;
  stats: VpnStatsUiState;
  trafficWindowSeconds: number;
  onTrafficWindowChange: (seconds: number) => void;
  onPowerClick: () => void;
  onOpenLocations: () => void;
  onOpenProtocol: () => void;
  onOpenDns: () => void;
  onOpenSplitTunnel: () => void;
  onToggleAdBlocking: (enabled: boolean) => void;
  onImportProfile: () => void;
}

function statusCopy(
  state: VpnConnectionState,
  activeServer: CatalogServer | null,
  serverCount: number,
  selectionMode: ServerSelectionMode,
): { title: string; supporting: string } {
  switch (state.type) {
    case 'Preparing':
      return {
        title: 'Preparing',
        supporting: activeServer ? `Validating ${activeServer.name}…` : 'Validating profile…',
      };
    case 'Connecting':
      return {
        title: 'Connecting',
        supporting: activeServer
          ? `Handshaking with ${activeServer.hostnameOrIp}:${activeServer.port}`
          : 'Establishing session…',
      };
    case 'Reconnecting':
      return {
        title: 'Reconnecting',
        supporting: `Attempt ${state.attempt} · restoring tunnel`,
      };
    case 'Connected':
      return {
        title: 'Connected',
        supporting: activeServer
          ? `Session active · ${activeServer.name}`
          : 'Session active',
      };
    case 'Disconnecting':
      return {
        title: 'Disconnecting',
        supporting: 'Closing active session…',
      };
    case 'Error':
      return {
        title: 'Attention needed',
        supporting: state.message,
      };
    case 'Idle':
    case 'Disconnected':
    default:
      if (serverCount === 0) {
        return {
          title: 'No profile yet',
          supporting: 'Import an OpenVPN (.ovpn) profile to get started',
        };
      }
      if (!activeServer) {
        return {
          title: 'Not connected',
          supporting:
            selectionMode === ServerSelectionMode.AUTO
              ? 'Automatic mode ready · tap to connect'
              : 'Select a gateway to connect',
        };
      }
      return {
        title: 'Not connected',
        supporting: `${activeServer.name} · tap to connect`,
      };
  }
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  connectionState,
  connectionStatus,
  activeServer,
  serverCount,
  selectionMode,
  protocolPrefs,
  privacyPrefs,
  resolvedDns,
  stats,
  trafficWindowSeconds,
  onTrafficWindowChange,
  onPowerClick,
  onOpenLocations,
  onOpenProtocol,
  onOpenDns,
  onOpenSplitTunnel,
  onToggleAdBlocking,
  onImportProfile,
}) => {
  const isConnected = connectionStatus === ConnectionStatus.Connected;
  const isWireGuard = protocolPrefs.protocol === VpnProtocol.WIREGUARD;
  const protocolLabel = isWireGuard
    ? 'WireGuard · pending'
    : getProtocolSummaryLabel(protocolPrefs);
  const { title, supporting } = statusCopy(connectionState, activeServer, serverCount, selectionMode);

  const dnsSubtitle = resolvedDns.conflict
    ? `${resolvedDns.providerLabel} · Ad blocking paused`
    : resolvedDns.providerLabel;

  const splitSubtitle =
    privacyPrefs.splitMode === SplitMode.ALL
      ? 'All apps routed'
      : privacyPrefs.splitMode === SplitMode.EXCLUDE
        ? `Excluding ${privacyPrefs.splitPackages.length} app${privacyPrefs.splitPackages.length === 1 ? '' : 's'}`
        : `Only ${privacyPrefs.splitPackages.length} app${privacyPrefs.splitPackages.length === 1 ? '' : 's'}`;

  const adBlockSubtitle = resolvedDns.conflict
    ? 'Paused — switch to AdGuard DNS to filter'
    : privacyPrefs.adBlocking
      ? 'AdGuard DNS filtering configured'
      : 'Block ads & trackers via DNS';

  const heroEnabled = serverCount > 0 || connectionStatus !== ConnectionStatus.Disconnected;

  return (
    <div className="w-full max-w-[920px] mx-auto px-5 pt-4 pb-28 flex flex-col gap-5">
      {/* Compact brand header */}
      <header className="flex items-center justify-between gap-3 min-h-[42px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size={30} />
          <div className="flex flex-col leading-none min-w-0">
            <span className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--fg-primary)] truncate">
              Black VPN
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProtocol}
          className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium whitespace-nowrap border transition-colors flex items-center gap-1.5 ${
            isWireGuard
              ? 'border-[var(--outline)]/60 text-[var(--fg-secondary)] bg-[var(--bg-surface-variant)]/55'
              : 'border-[var(--outline-variant)]/85 text-[var(--fg-primary)] bg-[var(--bg-surface-variant)]/45 hover:border-[var(--accent-fill)]'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{
              backgroundColor: isWireGuard
                ? 'var(--fg-secondary)'
                : isConnected
                  ? 'var(--accent-fill)'
                  : 'var(--accent-content)',
            }}
          />
          <span className="tabular-nums">{protocolLabel}</span>
        </button>
      </header>

      {/* Main responsive 2-column layout on tablet/desktop */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-start">
        {/* Left / primary column */}
        <div className="md:col-span-6 flex flex-col items-center gap-5">
          {/* Server selector row */}
          <button
            type="button"
            onClick={serverCount === 0 ? onImportProfile : onOpenLocations}
            className="rewire-glass w-full rounded-[18px] px-4 py-3.5 flex items-center gap-3 text-left transition-colors hover:border-[var(--outline)]"
          >
            {activeServer ? (
              <CountryFlagBadge
                code={activeServer.country.code}
                countryName={activeServer.country.name}
                size={34}
              />
            ) : (
              <div className="w-[34px] h-[34px] rounded-full bg-[var(--bg-surface-variant)] flex items-center justify-center shrink-0 text-[var(--fg-secondary)]">
                <Globe size={18} />
              </div>
            )}
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[15px] font-semibold text-[var(--fg-primary)] truncate">
                  {activeServer
                    ? activeServer.name
                    : serverCount === 0
                      ? 'Import .ovpn profile'
                      : 'Automatic selection'}
                </span>
                {selectionMode === ServerSelectionMode.AUTO && serverCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--fg-secondary)]">
                    <Sparkles size={11} />
                    Auto
                  </span>
                )}
              </div>
              <span className="text-[12.5px] text-[var(--fg-secondary)] truncate tabular-nums">
                {activeServer
                  ? `${activeServer.protocol.toUpperCase()} · ${activeServer.hostnameOrIp}:${activeServer.port}`
                  : serverCount === 0
                    ? 'Tap to add a file, paste text, or scan QR'
                    : `${serverCount} local profile${serverCount === 1 ? '' : 's'} available`}
              </span>
            </div>
            <ChevronRight size={18} className="text-[var(--fg-secondary)] shrink-0" />
          </button>

          {/* Status readout */}
          <div className="flex flex-col items-center text-center gap-1 pt-1">
            <h1
              className="text-[26px] font-semibold tracking-[-0.02em] leading-tight transition-colors"
              style={{
                color:
                  connectionStatus === ConnectionStatus.Connected
                    ? 'var(--accent-content)'
                    : connectionStatus === ConnectionStatus.Error
                      ? 'var(--error)'
                      : 'var(--fg-primary)',
              }}
            >
              {title}
            </h1>
            <p className="text-[13.5px] text-[var(--fg-secondary)] max-w-[320px] leading-[1.4]">
              {supporting}
            </p>
            {isConnected && stats.sessionSeconds !== null && (
              <span className="mt-1 text-[13px] font-mono-data font-medium text-[var(--fg-primary)] tabular-nums">
                {MetricFormat.duration(stats.sessionSeconds)}
              </span>
            )}
          </div>

          {/* Radial power dial */}
          <div className="py-1 flex flex-col items-center gap-3">
            <ConnectionHero
              status={connectionStatus}
              title={title}
              supporting={supporting}
              enabled={heroEnabled}
              diameter={212}
              onClick={serverCount === 0 ? onImportProfile : onPowerClick}
            />
            {isConnected && (
              <p className="text-[11.5px] text-[var(--fg-secondary)] text-center max-w-[310px] leading-[1.4]">
                Browser preview mode: manages session state locally without a kernel TUN tunnel.
              </p>
            )}
          </div>
        </div>

        {/* Right / telemetry & protection column */}
        <div className="md:col-span-6 flex flex-col gap-4">
          {/* Traffic chart & metrics */}
          <div className="rewire-glass rounded-[22px] p-4 flex flex-col gap-3">
            <LiveTrafficChart
              history={stats.history}
              connected={isConnected}
              samplingUnavailable={stats.samplingUnavailable}
              windowSeconds={trafficWindowSeconds}
              onWindowChange={onTrafficWindowChange}
            />

            <RewireDivider />

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <div className="flex flex-col gap-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-secondary)] uppercase tracking-[0.06em]">
                  <ArrowDown size={13} style={{ color: 'var(--chart-download)' }} />
                  Download
                </span>
                <span className="text-[19px] font-semibold text-[var(--fg-primary)] tabular-nums">
                  {isConnected ? MetricFormat.bytesPerSecond(stats.downloadBytesPerSecond) : '—'}
                </span>
                <span className="text-[11.5px] text-[var(--fg-secondary)] tabular-nums">
                  Total {isConnected ? MetricFormat.bytes(stats.totalRxBytes) : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-secondary)] uppercase tracking-[0.06em]">
                  <ArrowUp size={13} style={{ color: 'var(--chart-upload)' }} />
                  Upload
                </span>
                <span className="text-[19px] font-semibold text-[var(--fg-primary)] tabular-nums">
                  {isConnected ? MetricFormat.bytesPerSecond(stats.uploadBytesPerSecond) : '—'}
                </span>
                <span className="text-[11.5px] text-[var(--fg-secondary)] tabular-nums">
                  Total {isConnected ? MetricFormat.bytes(stats.totalTxBytes) : '—'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 text-[12px] text-[var(--fg-secondary)] border-t border-[var(--outline-variant)]/45">
              <span>Exit IP</span>
              <span className="font-mono-data tabular-nums text-[var(--fg-primary)]">
                {stats.publicIp
                  ? stats.publicIp
                  : isConnected
                    ? stats.ipChecked
                      ? 'Unavailable'
                      : 'Checking…'
                    : '—'}
              </span>
            </div>
          </div>

          {/* Flat protection rows */}
          <div className="flex flex-col">
            <RewireSectionLabel className="pt-1">Protection</RewireSectionLabel>
            <div className="flex flex-col">
              <RewireSettingRow
                icon={<Shield size={18} />}
                title="Ad blocking"
                subtitle={adBlockSubtitle}
                subtitleColor={resolvedDns.conflict ? 'var(--error)' : undefined}
                compact
                trailing={
                  <RewireSwitch
                    checked={privacyPrefs.adBlocking}
                    onChange={onToggleAdBlocking}
                    ariaLabel="Toggle ad blocking"
                  />
                }
              />
              <RewireDivider startInset={34} />
              <RewireSettingRow
                icon={<Globe size={18} />}
                title="DNS"
                subtitle={dnsSubtitle}
                status={resolvedDns.custom ? 'Custom' : undefined}
                onClick={onOpenDns}
                compact
              />
              <RewireDivider startInset={34} />
              <RewireSettingRow
                icon={<GitBranch size={18} />}
                title="Split tunnelling"
                subtitle={splitSubtitle}
                onClick={onOpenSplitTunnel}
                compact
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
