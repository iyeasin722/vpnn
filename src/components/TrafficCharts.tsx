import React, { useMemo, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { MetricFormat } from '../lib/metricFormat';
import {
  niceTrafficCeiling,
  summarizeTraffic,
  WINDOW_OPTIONS_SECONDS,
} from '../lib/trafficStats';
import { TrafficPoint } from '../types/models';

function buildSmoothPath(points: Array<{ x: number; y: number }>, topBound: number, bottomBound: number): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) * 0.5;
    const y1 = Math.max(topBound, Math.min(bottomBound, prev.y));
    const y2 = Math.max(topBound, Math.min(bottomBound, curr.y));
    d += ` C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${curr.x.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return d;
}

function buildAreaPath(linePath: string, points: Array<{ x: number; y: number }>, bottomY: number): string {
  if (points.length < 2) return '';
  const last = points[points.length - 1];
  const first = points[0];
  return `${linePath} L ${last.x.toFixed(1)} ${bottomY.toFixed(1)} L ${first.x.toFixed(1)} ${bottomY.toFixed(1)} Z`;
}

export const LiveTrafficChart: React.FC<{
  history: TrafficPoint[];
  connected: boolean;
  samplingUnavailable?: boolean;
  windowSeconds: number;
  onWindowChange?: (sec: number) => void;
}> = ({ history, connected, samplingUnavailable = false, windowSeconds, onWindowChange }) => {
  const [scrubbedIndex, setScrubbedIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const summary = useMemo(() => summarizeTraffic(history, windowSeconds), [history, windowSeconds]);
  const visible = summary.visiblePoints;
  const activeCeiling = connected ? niceTrafficCeiling(summary.peakOverallBps) : 1024;
  const hasEnoughData = connected && visible.length >= 2;
  const inspectedPoint = scrubbedIndex !== null ? visible[scrubbedIndex] ?? null : null;
  const latestMillis = visible.length > 0 ? visible[visible.length - 1].atElapsedMillis : 0;

  const W = 480;
  const H = 128;
  const topPad = 18;
  const bottomPad = 6;
  const bottomY = H - bottomPad;
  const plotHeight = bottomY - topPad;

  const { dlOffsets, ulOffsets, dlPath, ulPath, dlArea, ulArea } = useMemo(() => {
    if (!hasEnoughData) {
      return { dlOffsets: [], ulOffsets: [], dlPath: '', ulPath: '', dlArea: '', ulArea: '' };
    }
    const windowMillis = windowSeconds * 1000;
    const windowStart = latestMillis - (windowMillis - 1000);
    const xFor = (at: number) => Math.max(0, Math.min(W, ((at - windowStart) / windowMillis) * W));
    const yFor = (val: number) =>
      bottomY - Math.max(0, Math.min(1, Math.max(0, val) / activeCeiling)) * plotHeight;

    const dl = visible.map((pt) => ({ x: xFor(pt.atElapsedMillis), y: yFor(pt.downloadBytesPerSecond) }));
    const ul = visible.map((pt) => ({ x: xFor(pt.atElapsedMillis), y: yFor(pt.uploadBytesPerSecond) }));
    const dp = buildSmoothPath(dl, topPad, bottomY);
    const up = buildSmoothPath(ul, topPad, bottomY);
    return {
      dlOffsets: dl,
      ulOffsets: ul,
      dlPath: dp,
      ulPath: up,
      dlArea: buildAreaPath(dp, dl, bottomY),
      ulArea: buildAreaPath(up, ul, bottomY),
    };
  }, [hasEnoughData, visible, windowSeconds, latestMillis, activeCeiling, bottomY, plotHeight]);

  const handlePointer = (clientX: number) => {
    if (!hasEnoughData || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const windowMillis = windowSeconds * 1000;
    const windowStart = latestMillis - (windowMillis - 1000);
    const targetTime = windowStart + fraction * windowMillis;
    let closest = 0;
    let minDiff = Infinity;
    visible.forEach((pt, idx) => {
      const diff = Math.abs(pt.atElapsedMillis - targetTime);
      if (diff < minDiff) {
        minDiff = diff;
        closest = idx;
      }
    });
    setScrubbedIndex(closest);
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {/* Top hint / inspection readout + window selector */}
      <div className="flex items-center justify-between gap-2 min-h-[28px]">
        {inspectedPoint ? (
          <div className="flex items-center gap-2.5 text-[11.5px] tabular-nums truncate">
            <span className="text-[var(--fg-secondary)] font-medium">
              {Math.max(0, Math.round((latestMillis - inspectedPoint.atElapsedMillis) / 1000)) === 0
                ? 'Now'
                : `${Math.round((latestMillis - inspectedPoint.atElapsedMillis) / 1000)}s ago`}
            </span>
            <span className="font-semibold" style={{ color: 'var(--chart-download)' }}>
              ↓ {MetricFormat.bytesPerSecond(inspectedPoint.downloadBytesPerSecond)}
            </span>
            <span className="font-medium" style={{ color: 'var(--chart-upload)' }}>
              ↑ {MetricFormat.bytesPerSecond(inspectedPoint.uploadBytesPerSecond)}
            </span>
          </div>
        ) : (
          <span className="text-[11.5px] text-[var(--fg-secondary)] truncate">
            {hasEnoughData ? 'Hover or drag to inspect' : 'Tunnel throughput'}
          </span>
        )}

        {onWindowChange && (
          <div className="flex items-center gap-1 shrink-0">
            {WINDOW_OPTIONS_SECONDS.map((opt) => {
              const selected = opt === windowSeconds;
              const label = opt >= 60 && opt % 60 === 0 && opt !== 60 ? `${opt / 60}m` : `${opt}s`;
              return (
                <button
                  key={opt}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onWindowChange(opt)}
                  className={`px-2 py-0.5 rounded-[8px] text-[11px] tabular-nums border transition-colors ${
                    selected
                      ? 'bg-[var(--bg-surface-variant)] border-[var(--outline)]/45 text-[var(--fg-primary)] font-semibold'
                      : 'border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main graph frame */}
      <div
        className="relative w-full h-[136px] rounded-[14px] border overflow-hidden select-none"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface-variant) 34%, transparent)',
          borderColor: 'color-mix(in srgb, var(--chart-grid) 85%, transparent)',
        }}
        onMouseMove={(e) => handlePointer(e.clientX)}
        onMouseLeave={() => setScrubbedIndex(null)}
        onTouchMove={(e) => {
          if (e.touches[0]) handlePointer(e.touches[0].clientX);
        }}
        onTouchEnd={() => setScrubbedIndex(null)}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="w-full h-full px-2 py-1"
          aria-label="Real-time traffic graph"
        >
          <defs>
            <linearGradient id="dlGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-download)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--chart-download)" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="ulGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-upload)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--chart-upload)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          <line x1="0" y1={topPad} x2={W} y2={topPad} stroke="var(--chart-grid)" strokeOpacity="0.6" strokeDasharray="3 4" />
          <line
            x1="0"
            y1={topPad + plotHeight * 0.5}
            x2={W}
            y2={topPad + plotHeight * 0.5}
            stroke="var(--chart-grid)"
            strokeOpacity="0.6"
            strokeDasharray="3 4"
          />
          <line x1="0" y1={bottomY} x2={W} y2={bottomY} stroke="var(--chart-grid)" />

          {hasEnoughData && (
            <>
              <path d={ulArea} fill="url(#ulGrad)" />
              <path d={dlArea} fill="url(#dlGrad)" />
              <path
                d={ulPath}
                fill="none"
                stroke="var(--chart-upload)"
                strokeWidth="1.6"
                strokeDasharray="5 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={dlPath}
                fill="none"
                stroke="var(--chart-download)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {scrubbedIndex !== null && dlOffsets[scrubbedIndex] ? (
                <>
                  <line
                    x1={dlOffsets[scrubbedIndex].x}
                    y1={topPad}
                    x2={dlOffsets[scrubbedIndex].x}
                    y2={bottomY}
                    stroke="var(--fg-primary)"
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                  />
                  <circle cx={ulOffsets[scrubbedIndex].x} cy={ulOffsets[scrubbedIndex].y} r="3.4" fill="var(--chart-upload)" />
                  <circle cx={dlOffsets[scrubbedIndex].x} cy={dlOffsets[scrubbedIndex].y} r="4" fill="var(--chart-download)" />
                </>
              ) : (
                <>
                  <circle cx={ulOffsets[ulOffsets.length - 1].x} cy={ulOffsets[ulOffsets.length - 1].y} r="2.8" fill="var(--chart-upload)" />
                  <circle cx={dlOffsets[dlOffsets.length - 1].x} cy={dlOffsets[dlOffsets.length - 1].y} r="3.4" fill="var(--chart-download)" />
                </>
              )}
            </>
          )}
        </svg>

        {/* Right-aligned Y-axis labels */}
        <span className="absolute top-1.5 right-2.5 text-[10px] tabular-nums text-[var(--fg-secondary)]/80 pointer-events-none">
          {MetricFormat.bytesPerSecond(activeCeiling)}
        </span>
        <span className="absolute top-1/2 -translate-y-1/2 right-2.5 text-[10px] tabular-nums text-[var(--fg-secondary)]/55 pointer-events-none">
          {MetricFormat.bytesPerSecond(activeCeiling / 2)}
        </span>

        {/* Empty / disconnected overlays */}
        {!connected && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 px-4 pointer-events-none">
            <Activity size={15} className="text-[var(--fg-secondary)]/75 shrink-0" />
            <span className="text-[12.5px] text-[var(--fg-secondary)] truncate">
              Connect to stream live tunnel throughput
            </span>
          </div>
        )}
        {connected && samplingUnavailable && (
          <div className="absolute inset-0 flex items-center justify-center px-4 pointer-events-none">
            <span className="text-[12.5px] text-[var(--fg-secondary)]">
              Tunnel counters unavailable in browser
            </span>
          </div>
        )}
        {connected && !samplingUnavailable && !hasEnoughData && (
          <div className="absolute inset-0 flex items-center justify-center px-4 pointer-events-none">
            <span className="text-[12px] text-[var(--fg-secondary)]">Collecting live samples…</span>
          </div>
        )}
      </div>

      {/* Bottom window stats */}
      {hasEnoughData && (
        <div className="flex items-center gap-3.5 text-[11px] tabular-nums text-[var(--fg-secondary)] pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-download)' }} />
            Peak ↓ {MetricFormat.bytesPerSecond(summary.peakDownloadBps)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-upload)' }} />
            Peak ↑ {MetricFormat.bytesPerSecond(summary.peakUploadBps)}
          </span>
          <span className="ml-auto">Avg ↓ {MetricFormat.bytesPerSecond(summary.avgDownloadBps)}</span>
        </div>
      )}
    </div>
  );
};

export const UsageDailyBarChart: React.FC<{
  days: Array<{ rx: number; tx: number; label: string }>;
}> = ({ days }) => {
  const maxTotal = Math.max(1, ...days.map((d) => d.rx + d.tx));
  const labelIndices =
    days.length <= 7
      ? [0, Math.floor(days.length / 2), days.length - 1]
      : [0, Math.floor(days.length / 3), Math.floor((days.length * 2) / 3), days.length - 1];
  const uniqueIndices = Array.from(new Set(labelIndices)).filter((i) => i >= 0 && i < days.length);

  return (
    <div className="w-full flex flex-col gap-1.5">
      <div className="relative w-full h-[136px] flex items-end gap-1 pt-2 border-b border-[var(--chart-grid)]">
        {/* Horizontal grid lines */}
        <div className="absolute inset-x-0 top-0 h-px bg-[var(--chart-grid)]/70 pointer-events-none" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--chart-grid)]/70 pointer-events-none" />
        {days.map((d, idx) => {
          const rxH = Math.max(d.rx > 0 ? 3 : 0, (d.rx / maxTotal) * 124);
          const txH = Math.max(d.tx > 0 ? 3 : 0, (d.tx / maxTotal) * 124);
          return (
            <div
              key={`${d.label}-${idx}`}
              className="flex-1 h-full flex items-end justify-center gap-[2px]"
              title={`${d.label}: ↓ ${MetricFormat.bytes(d.rx)} · ↑ ${MetricFormat.bytes(d.tx)}`}
            >
              <div
                className="w-full max-w-[10px] rounded-t-[2px]"
                style={{ height: rxH, backgroundColor: 'var(--chart-download)' }}
              />
              <div
                className="w-full max-w-[10px] rounded-t-[2px]"
                style={{ height: txH, backgroundColor: 'var(--chart-upload)' }}
              />
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-[11px] text-[var(--fg-secondary)] pt-0.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-download)' }} />
          Download
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-upload)' }} />
          Upload
        </span>
      </div>

      {/* Date labels */}
      {days.length > 0 && (
        <div className="flex items-center justify-between text-[10px] text-[var(--fg-secondary)] tabular-nums">
          {uniqueIndices.map((idx) => (
            <span key={idx}>{days[idx].label}</span>
          ))}
        </div>
      )}
    </div>
  );
};
