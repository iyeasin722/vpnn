import { AutoConnectTarget, CatalogServer, ServerAvailability } from '../types/models';

export function isServerEligible(server: CatalogServer): boolean {
  return server.connectionAvailable && server.availability === ServerAvailability.Available;
}

export function selectAutoServer(
  candidates: CatalogServer[],
  lastConnectedServerId: string | null,
  excludedIds: Set<string> = new Set(),
): CatalogServer | null {
  const pool = candidates.filter((s) => isServerEligible(s) && !excludedIds.has(s.id));
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];
  const varied = pool.filter((s) => s.id !== lastConnectedServerId);
  const choicePool = varied.length > 0 ? varied : pool;
  return choicePool[Math.floor(Math.random() * choicePool.length)];
}

export function chooseStartupAutoConnectTarget(
  target: AutoConnectTarget,
  candidates: CatalogServer[],
  lastConnectedServerId: string | null,
  latencies: Record<string, number>,
): CatalogServer | null {
  const pool = candidates.filter(isServerEligible);
  if (pool.length === 0) return null;

  const lastUsed = lastConnectedServerId
    ? pool.find((s) => s.id === lastConnectedServerId) ?? null
    : null;

  let fastest: CatalogServer | null = null;
  let fastestMs = Infinity;
  for (const s of pool) {
    const ms = latencies[s.id];
    if (typeof ms === 'number' && ms < fastestMs) {
      fastestMs = ms;
      fastest = s;
    }
  }

  if (target === AutoConnectTarget.LAST_USED) {
    return lastUsed ?? fastest ?? pool[0];
  }
  return fastest ?? lastUsed ?? pool[0];
}
