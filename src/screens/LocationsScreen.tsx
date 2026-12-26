import React, { useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Power,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  CountryFlagBadge,
  EmptyState,
  RewireChip,
  RewireDivider,
  RewirePageHeader,
  RewirePrimaryButton,
  RewireSearchField,
} from '../components/ui/RewireUi';
import {
  filterAndSortLocations,
  latencyBarsFor,
  latencyQualityFor,
  missingFavoriteCount,
  summarizePing,
} from '../lib/locationsLogic';
import {
  CatalogServer,
  ConnectionStatus,
  Country,
  GatewayProtocolFilter,
  GatewaySortOrder,
  LatencyQuality,
  LocationsUiState,
  ServerLatencyState,
  ServerSelectionMode,
} from '../types/models';

export interface LocationsScreenProps {
  countries: Country[];
  servers: CatalogServer[];
  activeServer: CatalogServer | null;
  connectionStatus: ConnectionStatus;
  selectionMode: ServerSelectionMode;
  favoriteIds: Set<string>;
  latencyStates: Record<string, ServerLatencyState>;
  isTestingLatency: boolean;
  uiState: LocationsUiState;
  onUiStateChange: (next: LocationsUiState) => void;
  onSelectAuto: () => void;
  onSelectServer: (server: CatalogServer) => void;
  onConnectServer: (server: CatalogServer) => void;
  onToggleFavorite: (serverId: string) => void;
  onRequestDeleteServer: (server: CatalogServer) => void;
  onRefreshLatency: () => void;
  onImportProfile: () => void;
}

const LatencyBars: React.FC<{ bars: number; quality: LatencyQuality }> = ({ bars, quality }) => {
  const activeColor =
    quality === LatencyQuality.EXCELLENT
      ? 'var(--accent-content)'
      : quality === LatencyQuality.GOOD
        ? 'var(--fg-primary)'
        : quality === LatencyQuality.FAIR
          ? '#D99B26'
          : 'var(--error)';

  return (
    <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
      {[1, 2, 3, 4].map((level) => (
        <span
          key={level}
          className="w-[2.5px] rounded-[1px]"
          style={{
            height: 3 + level * 2.2,
            backgroundColor: level <= bars ? activeColor : 'var(--outline-variant)',
          }}
        />
      ))}
    </span>
  );
};

export const LocationsScreen: React.FC<LocationsScreenProps> = ({
  countries,
  servers,
  activeServer,
  connectionStatus,
  selectionMode,
  favoriteIds,
  latencyStates,
  isTestingLatency,
  uiState,
  onUiStateChange,
  onSelectAuto,
  onSelectServer,
  onConnectServer,
  onToggleFavorite,
  onRequestDeleteServer,
  onRefreshLatency,
  onImportProfile,
}) => {
  const serversByCountry = useMemo(() => {
    const map: Record<string, CatalogServer[]> = {};
    for (const server of servers) {
      const cid = server.country.id;
      if (!map[cid]) map[cid] = [];
      map[cid].push(server);
    }
    return map;
  }, [servers]);

  const numericLatencies = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, st] of Object.entries(latencyStates)) {
      if (st.type === 'Reachable') map[id] = st.latencyMs;
    }
    return map;
  }, [latencyStates]);

  const pingSummary = useMemo(
    () => summarizePing(servers, latencyStates),
    [servers, latencyStates],
  );

  const groups = useMemo(
    () => filterAndSortLocations(countries, serversByCountry, uiState, favoriteIds, numericLatencies),
    [countries, serversByCountry, uiState, favoriteIds, numericLatencies],
  );

  const staleFavorites = useMemo(
    () => missingFavoriteCount(Array.from(favoriteIds), servers),
    [favoriteIds, servers],
  );

  const toggleCountry = (countryId: string) => {
    const has = uiState.expandedCountryIds.includes(countryId);
    const expandedCountryIds = has
      ? uiState.expandedCountryIds.filter((id) => id !== countryId)
      : [...uiState.expandedCountryIds, countryId];
    onUiStateChange({ ...uiState, expandedCountryIds });
  };

  const isConnected = connectionStatus === ConnectionStatus.Connected;

  return (
    <div className="w-full max-w-[820px] mx-auto px-5 pt-4 pb-28 flex flex-col gap-4">
      <RewirePageHeader
        title="Locations"
        subtitle={`${servers.length} local profile${servers.length === 1 ? '' : 's'}`}
        trailing={
          <button
            type="button"
            disabled={isTestingLatency || servers.length === 0}
            onClick={onRefreshLatency}
            aria-label="Test gateway reachability"
            className="w-10 h-10 rounded-full flex items-center justify-center border border-[var(--outline-variant)]/75 text-[var(--fg-primary)] hover:bg-[var(--bg-surface-variant)] transition-colors disabled:opacity-40"
          >
            <RefreshCw size={18} className={isTestingLatency ? 'animate-spin' : ''} />
          </button>
        }
      />

      {/* Active Gateway Card + Import button */}
      <div className="rewire-glass rounded-[22px] p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 justify-between">
        <div className="flex items-center gap-3 min-w-0">
          {activeServer ? (
            <CountryFlagBadge
              code={activeServer.country.code}
              countryName={activeServer.country.name}
              size={38}
            />
          ) : (
            <div className="w-[38px] h-[38px] rounded-full bg-[var(--bg-surface-variant)] flex items-center justify-center shrink-0 text-[var(--fg-secondary)]">
              <Power size={18} />
            </div>
          )}
          <div className="min-w-0 flex flex-col gap-0.5">
            <span className="text-[11px] uppercase tracking-[0.09em] text-[var(--fg-secondary)] font-medium">
              {selectionMode === ServerSelectionMode.AUTO ? 'Active · Automatic' : 'Active gateway'}
            </span>
            <span className="text-[15.5px] font-semibold text-[var(--fg-primary)] truncate">
              {activeServer ? activeServer.name : 'No gateway selected'}
            </span>
            {activeServer && (
              <span className="text-[12px] text-[var(--fg-secondary)] tabular-nums truncate">
                {activeServer.protocol.toUpperCase()} · {activeServer.hostnameOrIp}:{activeServer.port}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {activeServer && (
            <button
              type="button"
              onClick={() => onRequestDeleteServer(activeServer)}
              aria-label={`Delete ${activeServer.name}`}
              className="h-[46px] w-[46px] rounded-[14px] border border-[var(--outline-variant)] text-[var(--error)] hover:bg-[var(--bg-surface-variant)] flex items-center justify-center transition-colors"
            >
              <Trash2 size={17} />
            </button>
          )}
          <RewirePrimaryButton onClick={onImportProfile}>
            <Plus size={17} />
            Import
          </RewirePrimaryButton>
        </div>
      </div>

      {/* Live ping summary strip */}
      {servers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--fg-secondary)] tabular-nums">
          <span>
            {isTestingLatency
              ? `Probing gateways… (${pingSummary.reachableCount + pingSummary.unreachableCount}/${pingSummary.testableCount})`
              : pingSummary.reachableCount > 0
                ? `${pingSummary.reachableCount} reachable · ${pingSummary.unreachableCount} unreachable`
                : 'Browser HTTP probes may be blocked by CORS or raw TCP ports'}
          </span>
          {pingSummary.fastestMs !== null && (
            <span className="font-medium text-[var(--accent-content)]">
              Fastest {pingSummary.fastestMs} ms
              {pingSummary.averageMs !== null ? ` · Avg ${pingSummary.averageMs} ms` : ''}
            </span>
          )}
        </div>
      )}

      {/* Automatic radio row */}
      <button
        type="button"
        onClick={onSelectAuto}
        className={`w-full rounded-[16px] px-4 py-3 border flex items-center justify-between gap-3 text-left transition-colors ${
          selectionMode === ServerSelectionMode.AUTO
            ? 'bg-[var(--bg-surface)] border-[var(--accent-fill)]'
            : 'bg-transparent border-[var(--outline-variant)]/75 hover:bg-[var(--bg-surface-variant)]/40'
        }`}
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[14.5px] font-semibold text-[var(--fg-primary)]">Automatic</span>
          <span className="text-[12px] text-[var(--fg-secondary)]">
            Chooses an available imported gateway automatically
          </span>
        </div>
        <span
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
            selectionMode === ServerSelectionMode.AUTO
              ? 'border-[var(--accent-fill)]'
              : 'border-[var(--outline)]'
          }`}
        >
          {selectionMode === ServerSelectionMode.AUTO && (
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-fill)]" />
          )}
        </span>
      </button>

      {/* Search field */}
      <RewireSearchField
        value={uiState.query}
        onChange={(query) => onUiStateChange({ ...uiState, query })}
        placeholder="Search gateway, host, or protocol"
      />

      {/* Underline tabs: All / Favorites */}
      <div className="flex items-center gap-6 border-b border-[var(--outline-variant)]/55">
        <button
          type="button"
          onClick={() => onUiStateChange({ ...uiState, favoritesOnly: false })}
          className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-colors ${
            !uiState.favoritesOnly
              ? 'border-[var(--accent-fill)] text-[var(--fg-primary)]'
              : 'border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
          }`}
        >
          All ({servers.length})
        </button>
        <button
          type="button"
          onClick={() => onUiStateChange({ ...uiState, favoritesOnly: true })}
          className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-colors ${
            uiState.favoritesOnly
              ? 'border-[var(--accent-fill)] text-[var(--fg-primary)]'
              : 'border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
          }`}
        >
          Favorites ({favoriteIds.size})
        </button>
      </div>

      {/* Filter & sort chips */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: GatewayProtocolFilter.ALL, label: 'All' },
          { id: GatewayProtocolFilter.UDP, label: 'UDP' },
          { id: GatewayProtocolFilter.TCP, label: 'TCP' },
        ].map((p) => (
          <RewireChip
            key={p.id}
            label={p.label}
            selected={uiState.protocolFilter === p.id}
            onClick={() => onUiStateChange({ ...uiState, protocolFilter: p.id })}
          />
        ))}
        <span className="w-px h-5 bg-[var(--outline-variant)] mx-1" aria-hidden="true" />
        {[
          { id: GatewaySortOrder.DEFAULT, label: 'Default' },
          { id: GatewaySortOrder.LATENCY, label: 'Fastest' },
          { id: GatewaySortOrder.NAME, label: 'A–Z' },
        ].map((s) => (
          <RewireChip
            key={s.id}
            label={s.label}
            selected={uiState.sortOrder === s.id}
            onClick={() => onUiStateChange({ ...uiState, sortOrder: s.id })}
          />
        ))}
      </div>

      {uiState.favoritesOnly && staleFavorites > 0 && (
        <p className="text-[12px] text-[var(--fg-secondary)] px-1">
          {staleFavorites} saved favorite{staleFavorites === 1 ? ' is' : 's are'} no longer in your local profiles.
        </p>
      )}

      {/* Country accordions / Server list */}
      {servers.length === 0 ? (
        <EmptyState
          title="No profiles imported"
          description="Import an OpenVPN (.ovpn) file, paste configuration text, or scan a QR code. Profiles remain strictly on this device."
          actionLabel="Import profile"
          onAction={onImportProfile}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No matching gateways"
          description="Try clearing your search query or switching protocol and favorites filters."
          actionLabel="Reset filters"
          onAction={() =>
            onUiStateChange({
              ...uiState,
              query: '',
              favoritesOnly: false,
              protocolFilter: GatewayProtocolFilter.ALL,
              sortOrder: GatewaySortOrder.DEFAULT,
            })
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map(({ country, servers: countryServers }) => {
            const expanded =
              uiState.expandedCountryIds.includes(country.id) ||
              uiState.query.trim().length > 0 ||
              uiState.favoritesOnly ||
              groups.length === 1;

            return (
              <section
                key={country.id}
                className="rewire-glass rounded-[20px] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleCountry(country.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-variant)]/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CountryFlagBadge code={country.code} countryName={country.name} size={32} />
                    <div className="min-w-0 flex flex-col">
                      <span className="text-[15px] font-semibold text-[var(--fg-primary)] truncate">
                        {country.name}
                      </span>
                      <span className="text-[12px] text-[var(--fg-secondary)]">
                        {countryServers.length} gateway{countryServers.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                  {expanded ? (
                    <ChevronUp size={18} className="text-[var(--fg-secondary)] shrink-0" />
                  ) : (
                    <ChevronDown size={18} className="text-[var(--fg-secondary)] shrink-0" />
                  )}
                </button>

                {expanded && (
                  <div className="flex flex-col">
                    {countryServers.map((server, idx) => {
                      const isSelected = activeServer?.id === server.id;
                      const isFav = favoriteIds.has(server.id);
                      const latency = latencyStates[server.id];
                      const activeConnected = isSelected && isConnected;

                      return (
                        <div key={server.id}>
                          {idx > 0 && <RewireDivider startInset={56} />}
                          <div
                            onClick={() => onSelectServer(server)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectServer(server);
                              }
                            }}
                            className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent-fill)]/10'
                                : 'hover:bg-[var(--bg-surface-variant)]/35'
                            }`}
                          >
                            <CountryFlagBadge
                              code={server.country.code}
                              countryName={server.country.name}
                              size={28}
                            />
                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                              <span className="text-[14.5px] font-semibold text-[var(--fg-primary)] truncate">
                                {server.name}
                              </span>
                              <span className="text-[12px] text-[var(--fg-secondary)] truncate tabular-nums">
                                {server.protocol.toUpperCase()} · {server.hostnameOrIp}:{server.port}
                              </span>
                            </div>

                            {/* Ping chip */}
                            {latency && latency.type !== 'Idle' && (
                              <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-1 rounded-[8px] border border-[var(--outline-variant)]/75 text-[11px] font-medium tabular-nums text-[var(--fg-secondary)]">
                                {latency.type === 'Testing' && '…'}
                                {latency.type === 'Reachable' && (
                                  <>
                                    <LatencyBars
                                      bars={latencyBarsFor(latency.latencyMs)}
                                      quality={latencyQualityFor(latency.latencyMs)}
                                    />
                                    <span>{Math.round(latency.latencyMs)} ms</span>
                                  </>
                                )}
                                {latency.type === 'Unreachable' && 'Unreach'}
                                {latency.type === 'Unavailable' && 'N/A'}
                              </span>
                            )}

                            {/* Favorite toggle */}
                            <button
                              type="button"
                              aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(server.id);
                              }}
                              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-surface-variant)] transition-colors shrink-0"
                            >
                              <Star
                                size={16}
                                fill={isFav ? 'var(--accent-fill)' : 'none'}
                                color={isFav ? 'var(--accent-content)' : 'var(--fg-secondary)'}
                              />
                            </button>

                            {/* Direct connect button */}
                            <button
                              type="button"
                              aria-label={`Connect to ${server.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onConnectServer(server);
                              }}
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                                activeConnected
                                  ? 'bg-[var(--accent-fill)] text-[var(--accent-on-fill)] border-[var(--accent-fill)]'
                                  : 'border-[var(--outline-variant)] text-[var(--fg-primary)] hover:border-[var(--accent-fill)]'
                              }`}
                            >
                              <Power size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
