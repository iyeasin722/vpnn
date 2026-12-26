/**
 * Locale-independent formatting for connection metrics.
 * Mirrors com.tahmidx.vpn.data.MetricFormat.
 */
function scaled(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (rounded >= 100 || rounded === Math.trunc(rounded)) {
    return String(Math.trunc(rounded));
  }
  return rounded.toFixed(1);
}

export const MetricFormat = {
  bytesPerSecond(bytesPerSecond: number | null | undefined): string {
    if (bytesPerSecond == null || bytesPerSecond < 0 || !Number.isFinite(bytesPerSecond)) {
      return '—';
    }
    if (bytesPerSecond < 1024) return `${Math.round(bytesPerSecond)} B/s`;
    if (bytesPerSecond < 1024 * 1024) return `${scaled(bytesPerSecond / 1024)} KB/s`;
    if (bytesPerSecond < 1024 * 1024 * 1024) return `${scaled(bytesPerSecond / (1024 * 1024))} MB/s`;
    return `${scaled(bytesPerSecond / (1024 * 1024 * 1024))} GB/s`;
  },

  bytes(total: number | null | undefined): string {
    if (total == null || total < 0 || !Number.isFinite(total)) return '—';
    if (total < 1024) return `${Math.round(total)} B`;
    if (total < 1024 * 1024) return `${scaled(total / 1024)} KB`;
    if (total < 1024 * 1024 * 1024) return `${scaled(total / (1024 * 1024))} MB`;
    return `${scaled(total / (1024 * 1024 * 1024))} GB`;
  },

  duration(totalSeconds: number | null | undefined): string {
    if (totalSeconds == null || totalSeconds < 0 || !Number.isFinite(totalSeconds)) return '—';
    const secs = Math.floor(totalSeconds);
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
    return `${minutes}:${pad(seconds)}`;
  },

  milliseconds(value: number | null | undefined): string {
    if (value == null || value < 0 || !Number.isFinite(value)) return '—';
    return `${Math.round(value)} ms`;
  },
};
