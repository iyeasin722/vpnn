import { UsageLedger, UsagePeriod, UsageTotals } from '../types/models';

export interface DailyUsage {
  dateKey: string;
  label: string;
  totals: UsageTotals;
}

export interface ServerUsage {
  serverId: string;
  totals: UsageTotals;
}

export interface UsageSummary {
  period: UsagePeriod;
  totals: UsageTotals;
  daily: DailyUsage[];
  perServer: ServerUsage[];
  hasHistoricalData: boolean;
}

export function emptyTotals(): UsageTotals {
  return { rxBytes: 0, txBytes: 0, connectedMillis: 0 };
}

export function emptyLedger(): UsageLedger {
  return {
    days: {},
    serverDays: {},
    total: emptyTotals(),
    updatedAtEpochMs: 0,
  };
}

export function addTotals(a: UsageTotals, b: UsageTotals): UsageTotals {
  return {
    rxBytes: a.rxBytes + b.rxBytes,
    txBytes: a.txBytes + b.txBytes,
    connectedMillis: a.connectedMillis + b.connectedMillis,
  };
}

export function localDateKey(epochMillis: number): string {
  const d = new Date(epochMillis);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function dateKeyDaysAgo(nowEpochMillis: number, daysAgo: number): string {
  const d = new Date(nowEpochMillis);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return localDateKey(d.getTime());
}

/**
 * Pure traffic accounting mirroring com.tahmidx.vpn.data.usage.UsageAccounting.
 * Splits samples spanning local midnight proportionally.
 */
export function applyUsageDelta(
  ledger: UsageLedger,
  endEpochMillis: number,
  serverId: string | null,
  rxDelta: number,
  txDelta: number,
  connectedMillis: number,
): UsageLedger {
  const rx = Math.max(0, Math.round(rxDelta));
  const tx = Math.max(0, Math.round(txDelta));
  const duration = Math.max(0, Math.round(connectedMillis));
  if (rx === 0 && tx === 0 && duration === 0) return ledger;

  const days: Record<string, UsageTotals> = { ...ledger.days };
  const serverDays: Record<string, Record<string, UsageTotals>> = {};
  for (const [sid, map] of Object.entries(ledger.serverDays)) {
    serverDays[sid] = { ...map };
  }

  const addSegment = (dayKey: string, segRx: number, segTx: number, segMs: number) => {
    const seg: UsageTotals = { rxBytes: segRx, txBytes: segTx, connectedMillis: segMs };
    days[dayKey] = addTotals(days[dayKey] ?? emptyTotals(), seg);
    if (serverId) {
      const perDate = serverDays[serverId] ?? {};
      perDate[dayKey] = addTotals(perDate[dayKey] ?? emptyTotals(), seg);
      serverDays[serverId] = perDate;
    }
  };

  if (duration === 0) {
    addSegment(localDateKey(endEpochMillis), rx, tx, 0);
  } else {
    const end = Math.max(0, endEpochMillis);
    const start = Math.max(0, end - duration);
    const actualSpan = Math.max(1, end - start);
    let cursor = start;
    let remainingRx = rx;
    let remainingTx = tx;
    let remainingMs = duration;

    while (cursor < end) {
      const d = new Date(cursor);
      const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const segmentEnd = Math.min(end, nextMidnight);
      const segmentMs = Math.max(0, segmentEnd - cursor);
      const isLast = segmentEnd >= end;
      const segRx = isLast ? remainingRx : Math.floor((rx * segmentMs) / actualSpan);
      const segTx = isLast ? remainingTx : Math.floor((tx * segmentMs) / actualSpan);
      const segMs = isLast ? remainingMs : Math.floor((duration * segmentMs) / actualSpan);
      addSegment(localDateKey(cursor), segRx, segTx, segMs);
      remainingRx -= segRx;
      remainingTx -= segTx;
      remainingMs -= segMs;
      cursor = segmentEnd;
    }
  }

  return {
    days,
    serverDays,
    total: addTotals(ledger.total, { rxBytes: rx, txBytes: tx, connectedMillis: duration }),
    updatedAtEpochMs: endEpochMillis,
  };
}

export function summarizeUsage(
  ledger: UsageLedger,
  period: UsagePeriod,
  liveSession: UsageTotals,
  nowEpochMillis: number,
): UsageSummary {
  const chartDays = period === UsagePeriod.LAST_30_DAYS || period === UsagePeriod.ALL_TIME ? 30 : 7;

  let dateKeys: string[] | null = null;
  if (period === UsagePeriod.TODAY) {
    dateKeys = [localDateKey(nowEpochMillis)];
  } else if (period === UsagePeriod.LAST_7_DAYS) {
    dateKeys = Array.from({ length: 7 }, (_, i) => dateKeyDaysAgo(nowEpochMillis, 6 - i));
  } else if (period === UsagePeriod.LAST_30_DAYS) {
    dateKeys = Array.from({ length: 30 }, (_, i) => dateKeyDaysAgo(nowEpochMillis, 29 - i));
  }

  let totals: UsageTotals;
  if (period === UsagePeriod.CURRENT_SESSION) {
    totals = liveSession;
  } else if (period === UsagePeriod.ALL_TIME) {
    totals = ledger.total;
  } else {
    totals = (dateKeys ?? []).reduce(
      (acc, key) => addTotals(acc, ledger.days[key] ?? emptyTotals()),
      emptyTotals(),
    );
  }

  const daily: DailyUsage[] = Array.from({ length: chartDays }, (_, i) => {
    const key = dateKeyDaysAgo(nowEpochMillis, chartDays - 1 - i);
    return {
      dateKey: key,
      label: formatShortDay(key),
      totals: ledger.days[key] ?? emptyTotals(),
    };
  });

  const perServer: ServerUsage[] = [];
  if (period !== UsagePeriod.CURRENT_SESSION) {
    for (const [serverId, byDate] of Object.entries(ledger.serverDays)) {
      const scoped =
        dateKeys === null
          ? Object.values(byDate).reduce((acc, item) => addTotals(acc, item), emptyTotals())
          : dateKeys.reduce((acc, key) => addTotals(acc, byDate[key] ?? emptyTotals()), emptyTotals());
      if (scoped.rxBytes + scoped.txBytes > 0 || scoped.connectedMillis > 0) {
        perServer.push({ serverId, totals: scoped });
      }
    }
    perServer.sort((a, b) => b.totals.rxBytes + b.totals.txBytes - (a.totals.rxBytes + a.totals.txBytes));
  }

  return {
    period,
    totals,
    daily,
    perServer,
    hasHistoricalData:
      ledger.total.connectedMillis > 0 || ledger.total.rxBytes + ledger.total.txBytes > 0,
  };
}
