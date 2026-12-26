import {
  CatalogServer,
  Country,
  GatewayProtocolFilter,
  GatewaySortOrder,
  LatencyQuality,
  LocationsUiState,
  ServerLatencyState,
} from '../types/models';

export interface PingSummary {
  testableCount: number;
  testingCount: number;
  reachableCount: number;
  unreachableCount: number;
  fastestMs: number | null;
  averageMs: number | null;
}

export function canProbeServer(server: CatalogServer): boolean {
  return (
    server.connectionAvailable &&
    server.hostnameOrIp.trim().length > 0 &&
    server.port >= 1 &&
    server.port <= 65535
  );
}

export function latencyQualityFor(latencyMs: number): LatencyQuality {
  if (latencyMs < 60) return LatencyQuality.EXCELLENT;
  if (latencyMs < 120) return LatencyQuality.GOOD;
  if (latencyMs < 250) return LatencyQuality.FAIR;
  return LatencyQuality.SLOW;
}

export function latencyBarsFor(latencyMs: number): number {
  switch (latencyQualityFor(latencyMs)) {
    case LatencyQuality.EXCELLENT:
      return 4;
    case LatencyQuality.GOOD:
      return 3;
    case LatencyQuality.FAIR:
      return 2;
    case LatencyQuality.SLOW:
      return 1;
  }
}

export function summarizePing(
  servers: CatalogServer[],
  states: Record<string, ServerLatencyState>,
): PingSummary {
  let testable = 0;
  let testing = 0;
  let reachable = 0;
  let unreachable = 0;
  let fastest: number | null = null;
  let totalMs = 0;

  for (const server of servers) {
    if (!canProbeServer(server)) continue;
    testable += 1;
    const status = states[server.id];
    if (!status) continue;
    if (status.type === 'Testing') {
      testing += 1;
    } else if (status.type === 'Reachable') {
      reachable += 1;
      const ms = Math.max(1, Math.round(status.latencyMs));
      totalMs += ms;
      if (fastest === null || ms < fastest) fastest = ms;
    } else if (status.type === 'Unreachable') {
      unreachable += 1;
    }
  }

  return {
    testableCount: testable,
    testingCount: testing,
    reachableCount: reachable,
    unreachableCount: unreachable,
    fastestMs: fastest,
    averageMs: reachable > 0 ? Math.round(totalMs / reachable) : null,
  };
}

function sortServers(
  servers: CatalogServer[],
  order: GatewaySortOrder,
  latencies: Record<string, number>,
): CatalogServer[] {
  return [...servers].sort((a, b) => {
    if (a.connectionAvailable !== b.connectionAvailable) {
      return a.connectionAvailable ? -1 : 1;
    }
    if (order === GatewaySortOrder.DEFAULT) {
      if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    }
    if (order === GatewaySortOrder.LATENCY) {
      const la = latencies[a.id] ?? Number.MAX_SAFE_INTEGER;
      const lb = latencies[b.id] ?? Number.MAX_SAFE_INTEGER;
      if (la !== lb) return la - lb;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
}

export function filterAndSortLocations(
  countries: Country[],
  serversByCountry: Record<string, CatalogServer[]>,
  uiState: LocationsUiState,
  favoriteIds: Set<string>,
  latencies: Record<string, number>,
): Array<{ country: Country; servers: CatalogServer[] }> {
  const needle = uiState.query.trim().toLowerCase();
  const sortedCountries = [...countries].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    return a.name.localeCompare(b.name);
  });

  const result: Array<{ country: Country; servers: CatalogServer[] }> = [];

  for (const country of sortedCountries) {
    const allServers = serversByCountry[country.id] ?? [];
    const afterFavorites = uiState.favoritesOnly
      ? allServers.filter((s) => favoriteIds.has(s.id))
      : allServers;

    const afterProtocol =
      uiState.protocolFilter === GatewayProtocolFilter.ALL
        ? afterFavorites
        : uiState.protocolFilter === GatewayProtocolFilter.UDP
          ? afterFavorites.filter((s) => s.protocol.toLowerCase().startsWith('udp'))
          : afterFavorites.filter((s) => s.protocol.toLowerCase().startsWith('tcp'));

    if (
      (uiState.favoritesOnly || uiState.protocolFilter !== GatewayProtocolFilter.ALL) &&
      afterProtocol.length === 0
    ) {
      continue;
    }

    const countryMatches = !needle || country.name.toLowerCase().includes(needle);
    const filtered = !needle || countryMatches
      ? afterProtocol
      : afterProtocol.filter(
          (s) =>
            s.name.toLowerCase().includes(needle) ||
            s.protocol.toLowerCase().includes(needle) ||
            s.hostnameOrIp.toLowerCase().includes(needle),
        );

    if (!countryMatches && filtered.length === 0) continue;

    result.push({
      country,
      servers: sortServers(filtered, uiState.sortOrder, latencies),
    });
  }

  return result;
}

export function missingFavoriteCount(favoriteIds: string[], loadedServers: CatalogServer[]): number {
  const loaded = new Set(loadedServers.map((s) => s.id));
  return favoriteIds.filter((id) => !loaded.has(id)).length;
}
