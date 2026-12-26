import { TrafficPoint } from '../types/models';

export const MAX_HISTORY_POINTS = 180;
export const WINDOW_OPTIONS_SECONDS = [30, 60, 180];

export interface TrafficWindowSummary {
  visiblePoints: TrafficPoint[];
  peakDownloadBps: number;
  peakUploadBps: number;
  avgDownloadBps: number;
  avgUploadBps: number;
  peakOverallBps: number;
}

export function filterTrafficWindow(history: TrafficPoint[], windowSeconds: number): TrafficPoint[] {
  if (history.length === 0 || windowSeconds <= 0) return [];
  const latest = history[history.length - 1].atElapsedMillis;
  const windowMillis = windowSeconds * 1000;
  const windowStart = latest - Math.max(0, windowMillis - 1000);
  return history.filter((p) => p.atElapsedMillis >= windowStart);
}

export function summarizeTraffic(history: TrafficPoint[], windowSeconds: number): TrafficWindowSummary {
  const visible = filterTrafficWindow(history, windowSeconds);
  if (visible.length === 0) {
    return {
      visiblePoints: [],
      peakDownloadBps: 0,
      peakUploadBps: 0,
      avgDownloadBps: 0,
      avgUploadBps: 0,
      peakOverallBps: 0,
    };
  }
  let peakDown = 0;
  let peakUp = 0;
  let sumDown = 0;
  let sumUp = 0;
  for (const pt of visible) {
    const down = Math.max(0, pt.downloadBytesPerSecond);
    const up = Math.max(0, pt.uploadBytesPerSecond);
    if (down > peakDown) peakDown = down;
    if (up > peakUp) peakUp = up;
    sumDown += down;
    sumUp += up;
  }
  const count = visible.length;
  return {
    visiblePoints: visible,
    peakDownloadBps: peakDown,
    peakUploadBps: peakUp,
    avgDownloadBps: Math.round(sumDown / count),
    avgUploadBps: Math.round(sumUp / count),
    peakOverallBps: Math.max(peakDown, peakUp),
  };
}

export function niceTrafficCeiling(peak: number): number {
  if (peak <= 1024) return 1024;
  const exponent = Math.floor(Math.log10(peak));
  const base = Math.pow(10, exponent);
  const fraction = peak / base;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return Math.max(1024, Math.round(nice * base));
}
