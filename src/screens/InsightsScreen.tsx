import React, { useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { UsageDailyBarChart } from '../components/TrafficCharts';
import {
  EmptyState,
  RewireChip,
  RewireDivider,
  RewireGlassDialog,
  RewireOutlinedButton,
  RewirePageHeader,
  RewirePrimaryButton,
} from '../components/ui/RewireUi';
import { MetricFormat } from '../lib/metricFormat';
import { runBrowserSpeedTest } from '../lib/speedTest';
import { summarizeUsage } from '../lib/usageAccounting';
import {
  CatalogServer,
  NetworkPath,
  SpeedTestResult,
  SpeedTestStage,
  UsageLedger,
  UsagePeriod,
  UsageTotals,
} from '../types/models';

export interface InsightsScreenProps {
  vpnConnected: boolean;
  activeServer: CatalogServer | null;
  servers: CatalogServer[];
  usageLedger: UsageLedger;
  liveSessionUsage: UsageTotals;
  speedHistory: SpeedTestResult[];
  onSaveSpeedResult: (result: SpeedTestResult) => void;
  onDeleteSpeedResult: (id: string) => void;
  onClearSpeedHistory: () => void;
  onResetUsage: () => void;
}

type InsightsTab = 'SPEED' | 'USAGE' | 'HISTORY';

function niceGaugeScale(value: number): number {
  const candidates = [50, 100, 200, 300, 500, 1000, 2000];
  return candidates.find((c) => c >= value * 1.15) ?? Math.ceil(value / 500) * 500;
}

function networkPathLabel(path: NetworkPath): string {
  switch (path) {
    case NetworkPath.VPN:
      return 'Over VPN tunnel';
    case NetworkPath.DIRECT:
      return 'Direct internet connection';
    case NetworkPath.SPLIT_BYPASS:
      return 'Split-tunnel bypass';
    case NetworkPath.UNVERIFIED:
    default:
      return 'Path unverified in browser';
  }
}

function stageLabel(stage: SpeedTestStage | null): string {
  switch (stage) {
    case SpeedTestStage.PATH:
      return 'Checking exit IP…';
    case SpeedTestStage.LATENCY:
      return 'Measuring latency…';
    case SpeedTestStage.DOWNLOAD:
      return 'Testing download…';
    case SpeedTestStage.UPLOAD:
      return 'Testing upload…';
    case SpeedTestStage.DONE:
      return 'Complete';
    default:
      return 'Ready';
  }
}

const SpeedArcGauge: React.FC<{
  valueMbps: number;
  active: boolean;
  stageLabelText: string;
}> = ({ valueMbps, active, stageLabelText }) => {
  const scale = niceGaugeScale(Math.max(10, valueMbps));
  const fraction = Math.max(0, Math.min(1, valueMbps / scale));
  const startDeg = 135;
  const sweepDeg = 270;
  const cx = 130;
  const cy = 128;
  const r = 98;

  const pt = (deg: number, radius: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + Math.cos(rad) * radius, y: cy + Math.sin(rad) * radius };
  };

  const arcPath = (frac: number) => {
    const endDeg = startDeg + sweepDeg * Math.max(0.001, frac);
    const s = pt(startDeg, r);
    const e = pt(endDeg, r);
    const largeArc = sweepDeg * frac > 180 ? 1 : 0;
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  };

  const rim = pt(startDeg + sweepDeg * fraction, r);
  const ticks = Array.from({ length: 41 }, (_, i) => {
    const deg = startDeg + (sweepDeg * i) / 40;
    const major = i % 10 === 0;
    const p1 = pt(deg, r - (major ? 14 : 9));
    const p2 = pt(deg, r - 4);
    return { i, major, p1, p2 };
  });

  return (
    <div className="relative w-[260px] h-[232px] flex items-center justify-center">
      <svg viewBox="0 0 260 232" className="w-full h-full" aria-hidden="true">
        {ticks.map((t) => (
          <line
            key={t.i}
            x1={t.p1.x}
            y1={t.p1.y}
            x2={t.p2.x}
            y2={t.p2.y}
            stroke="var(--fg-secondary)"
            strokeOpacity={t.major ? 0.55 : 0.24}
            strokeWidth={t.major ? 1.6 : 1}
          />
        ))}
        <path
          d={arcPath(1)}
          fill="none"
          stroke="var(--outline-variant)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {valueMbps > 0 && (
          <path
            d={arcPath(fraction)}
            fill="none"
            stroke="var(--accent-fill)"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}
        <circle
          cx={rim.x}
          cy={rim.y}
          r={active ? 5 : 4}
          fill={valueMbps > 0 || active ? 'var(--accent-fill)' : 'var(--outline)'}
        />
        <text x="58" y="218" fill="var(--fg-secondary)" fontSize="10" textAnchor="middle">
          0
        </text>
        <text x="202" y="218" fill="var(--fg-secondary)" fontSize="10" textAnchor="middle">
          {scale}
        </text>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center pointer-events-none">
        <span className="text-[42px] font-semibold tracking-[-0.03em] leading-none tabular-nums text-[var(--fg-primary)]">
          {valueMbps > 0 ? valueMbps.toFixed(1) : '0.0'}
        </span>
        <span className="text-[12px] font-medium text-[var(--fg-secondary)] mt-1">Mbps</span>
        <span className="text-[11.5px] text-[var(--accent-content)] mt-2 font-medium">
          {stageLabelText}
        </span>
      </div>
    </div>
  );
};

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  vpnConnected,
  activeServer,
  servers,
  usageLedger,
  liveSessionUsage,
  speedHistory,
  onSaveSpeedResult,
  onDeleteSpeedResult,
  onClearSpeedHistory,
  onResetUsage,
}) => {
  const [tab, setTab] = useState<InsightsTab>('SPEED');

  // Speed test state
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState<SpeedTestStage | null>(null);
  const [liveMbps, setLiveMbps] = useState(0);
  const [currentPath, setCurrentPath] = useState<NetworkPath>(
    vpnConnected ? NetworkPath.UNVERIFIED : NetworkPath.DIRECT,
  );
  const [latestResult, setLatestResult] = useState<SpeedTestResult | null>(speedHistory[0] ?? null);
  const [speedError, setSpeedError] = useState<string | null>(null);
  const [confirmMeteredOpen, setConfirmMeteredOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Usage state
  const [period, setPeriod] = useState<UsagePeriod>(UsagePeriod.LAST_7_DAYS);
  const [confirmResetUsage, setConfirmResetUsage] = useState(false);

  // History state
  const [selectedHistory, setSelectedHistory] = useState<SpeedTestResult | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const usageSummary = useMemo(
    () => summarizeUsage(usageLedger, period, liveSessionUsage, Date.now()),
    [usageLedger, period, liveSessionUsage],
  );

  const serverNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of servers) map[s.id] = s.name;
    return map;
  }, [servers]);

  const executeSpeedTest = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setSpeedError(null);
    setLiveMbps(0);
    setStage(SpeedTestStage.PATH);

    try {
      const result = await runBrowserSpeedTest({
        signal: controller.signal,
        vpnConnected,
        vpnServerId: activeServer?.id ?? null,
        vpnServerLocation: activeServer?.name ?? null,
        onStage: (s) => setStage(s),
        onLiveMbps: (mbps) => setLiveMbps(mbps),
        onPath: (p) => setCurrentPath(p),
      });
      if (result) {
        setLatestResult(result);
        setLiveMbps(result.downloadMbps);
        onSaveSpeedResult(result);
      }
    } catch (err) {
      setSpeedError(err instanceof Error ? err.message : 'Speed test failed.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setRunning(false);
    }
  };

  const handleStartClick = () => {
    const conn = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } })
      .connection;
    if (conn?.type === 'cellular' || conn?.saveData) {
      setConfirmMeteredOpen(true);
      return;
    }
    void executeSpeedTest();
  };

  const handleCancelTest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setStage(null);
  };

  const displayedTotal = usageSummary.totals.rxBytes + usageSummary.totals.txBytes;
  const rxFraction =
    displayedTotal > 0 ? (usageSummary.totals.rxBytes / displayedTotal) * 100 : 50;

  const previousForSelected = useMemo(() => {
    if (!selectedHistory) return null;
    const idx = speedHistory.findIndex((item) => item.id === selectedHistory.id);
    return idx >= 0 && idx + 1 < speedHistory.length ? speedHistory[idx + 1] : null;
  }, [selectedHistory, speedHistory]);

  return (
    <div className="w-full max-w-[820px] mx-auto px-5 pt-4 pb-28 flex flex-col gap-5">
      <RewirePageHeader title="Insights" subtitle="Speed tests, usage ledger, and history" />

      {/* Underline tab strip */}
      <div className="flex items-center gap-6 border-b border-[var(--outline-variant)]/55">
        {(
          [
            { id: 'SPEED', label: 'Speed Test' },
            { id: 'USAGE', label: 'Data Usage' },
            { id: 'HISTORY', label: 'History' },
          ] as Array<{ id: InsightsTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'border-[var(--accent-fill)] text-[var(--fg-primary)]'
                : 'border-transparent text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* SPEED TEST PANEL */}
      {tab === 'SPEED' && (
        <div className="flex flex-col items-center gap-5">
          <div className="rewire-glass w-full rounded-[24px] p-6 flex flex-col items-center gap-4">
            <SpeedArcGauge
              valueMbps={running ? liveMbps : latestResult?.downloadMbps ?? 0}
              active={running}
              stageLabelText={running ? stageLabel(stage) : latestResult ? 'Last test' : 'Ready'}
            />

            <p className="text-[12.5px] text-[var(--fg-secondary)] text-center">
              {networkPathLabel(running ? currentPath : latestResult?.networkPath ?? currentPath)}
              {latestResult?.exitIp ? ` · Exit ${latestResult.exitIp}` : ''}
            </p>

            {speedError && (
              <p className="text-[12.5px] text-[var(--error)] text-center max-w-[360px]">
                {speedError}
              </p>
            )}

            <div className="flex items-center gap-3">
              {running ? (
                <RewireOutlinedButton onClick={handleCancelTest}>Cancel test</RewireOutlinedButton>
              ) : (
                <RewirePrimaryButton onClick={handleStartClick}>Start test</RewirePrimaryButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
            {[
              {
                label: 'Download',
                value: latestResult ? `${latestResult.downloadMbps.toFixed(1)} Mbps` : '—',
                accent: true,
              },
              {
                label: 'Upload',
                value: latestResult ? `${latestResult.uploadMbps.toFixed(1)} Mbps` : '—',
              },
              {
                label: 'Latency',
                value: latestResult ? `${Math.round(latestResult.latencyMs)} ms` : '—',
              },
              {
                label: 'Jitter',
                value: latestResult ? `${latestResult.jitterMs.toFixed(1)} ms` : '—',
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rewire-glass rounded-[18px] p-4 flex flex-col gap-1"
              >
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)] font-medium">
                  {m.label}
                </span>
                <span
                  className="text-[19px] font-semibold tabular-nums"
                  style={{ color: m.accent && latestResult ? 'var(--accent-content)' : 'var(--fg-primary)' }}
                >
                  {m.value}
                </span>
              </div>
            ))}
          </div>

          <p className="text-[11.5px] text-[var(--fg-secondary)] text-center max-w-[440px]">
            Measures HTTPS throughput against Cloudflare public speed endpoints (speed.cloudflare.com). Uses ~12 MB per run.
          </p>
        </div>
      )}

      {/* DATA USAGE PANEL */}
      {tab === 'USAGE' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: UsagePeriod.CURRENT_SESSION, label: 'Current session' },
                { id: UsagePeriod.TODAY, label: 'Today' },
                { id: UsagePeriod.LAST_7_DAYS, label: 'Last 7 days' },
                { id: UsagePeriod.LAST_30_DAYS, label: 'Last 30 days' },
                { id: UsagePeriod.ALL_TIME, label: 'All time' },
              ] as Array<{ id: UsagePeriod; label: string }>
            ).map((opt) => (
              <RewireChip
                key={opt.id}
                label={opt.label}
                selected={period === opt.id}
                onClick={() => setPeriod(opt.id)}
              />
            ))}
          </div>

          <div className="rewire-glass rounded-[22px] p-5 flex flex-col gap-4">
            <div className="flex items-end justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] uppercase tracking-[0.09em] text-[var(--fg-secondary)] font-medium">
                  Combined total
                </span>
                <span className="text-[32px] font-semibold tracking-[-0.025em] tabular-nums text-[var(--fg-primary)]">
                  {MetricFormat.bytes(displayedTotal)}
                </span>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)] font-medium">
                  Connected time
                </span>
                <span className="text-[18px] font-semibold tabular-nums text-[var(--fg-primary)]">
                  {MetricFormat.duration(Math.floor(usageSummary.totals.connectedMillis / 1000))}
                </span>
              </div>
            </div>

            {/* Download / upload comparison bar */}
            <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-[var(--bg-surface-variant)]">
              <div
                style={{ width: `${rxFraction}%`, backgroundColor: 'var(--chart-download)' }}
              />
              <div
                style={{ width: `${100 - rxFraction}%`, backgroundColor: 'var(--chart-upload)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="flex flex-col">
                <span className="text-[11.5px] text-[var(--fg-secondary)]">Download</span>
                <span className="text-[18px] font-semibold tabular-nums text-[var(--fg-primary)]">
                  {MetricFormat.bytes(usageSummary.totals.rxBytes)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11.5px] text-[var(--fg-secondary)]">Upload</span>
                <span className="text-[18px] font-semibold tabular-nums text-[var(--fg-primary)]">
                  {MetricFormat.bytes(usageSummary.totals.txBytes)}
                </span>
              </div>
            </div>
          </div>

          {period !== UsagePeriod.CURRENT_SESSION && (
            <div className="rewire-glass rounded-[22px] p-5 flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-[var(--fg-primary)]">
                Daily breakdown
              </h2>
              <UsageDailyBarChart
                days={usageSummary.daily.map((d) => ({
                  rx: d.totals.rxBytes,
                  tx: d.totals.txBytes,
                  label: d.label,
                }))}
              />
              <p className="text-[11.5px] text-[var(--fg-secondary)]">
                Connected session time is tracked locally; byte counters require the native Android OpenVPN TUN interface.
              </p>
            </div>
          )}

          {usageSummary.perServer.length > 0 && (
            <div className="rewire-glass rounded-[22px] p-5 flex flex-col gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--fg-primary)] mb-1">
                By gateway
              </h2>
              {usageSummary.perServer.map((entry, idx) => (
                <div key={entry.serverId}>
                  {idx > 0 && <RewireDivider />}
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex flex-col">
                      <span className="text-[14px] font-medium text-[var(--fg-primary)] truncate">
                        {serverNameById[entry.serverId] ?? 'Removed profile'}
                      </span>
                      <span className="text-[11.5px] text-[var(--fg-secondary)] tabular-nums">
                        {MetricFormat.duration(Math.floor(entry.totals.connectedMillis / 1000))}
                      </span>
                    </div>
                    <span className="text-[13px] font-semibold tabular-nums text-[var(--fg-primary)]">
                      {MetricFormat.bytes(entry.totals.rxBytes + entry.totals.txBytes)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <RewireOutlinedButton
              disabled={!usageSummary.hasHistoricalData}
              onClick={() => setConfirmResetUsage(true)}
            >
              <Trash2 size={16} />
              Reset usage history
            </RewireOutlinedButton>
          </div>
        </div>
      )}

      {/* HISTORY PANEL */}
      {tab === 'HISTORY' && (
        <div className="flex flex-col gap-4">
          {speedHistory.length === 0 ? (
            <EmptyState
              title="No speed tests yet"
              description="Run a speed test to compare download, upload, latency, and jitter over time."
              actionLabel="Go to Speed Test"
              onAction={() => setTab('SPEED')}
            />
          ) : (
            <>
              <div className="rewire-glass rounded-[22px] overflow-hidden">
                {speedHistory.map((item, idx) => (
                  <div key={item.id}>
                    {idx > 0 && <RewireDivider startInset={16} />}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedHistory(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedHistory(item);
                      }}
                      className="px-4 py-3.5 flex items-center gap-3 cursor-pointer hover:bg-[var(--bg-surface-variant)]/35 transition-colors"
                    >
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div className="flex items-center gap-2 text-[14.5px] font-semibold tabular-nums text-[var(--fg-primary)]">
                          <span style={{ color: 'var(--accent-content)' }}>
                            ↓ {item.downloadMbps.toFixed(1)} Mbps
                          </span>
                          <span className="text-[var(--fg-secondary)] font-normal">·</span>
                          <span>↑ {item.uploadMbps.toFixed(1)} Mbps</span>
                        </div>
                        <span className="text-[12px] text-[var(--fg-secondary)] tabular-nums truncate">
                          {new Date(item.timestampEpochMs).toLocaleString()} · {Math.round(item.latencyMs)} ms ·{' '}
                          {item.vpnConnected
                            ? item.vpnServerLocation ?? 'VPN active'
                            : 'Direct'}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete speed test entry"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSpeedResult(item.id);
                        }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--fg-secondary)] hover:text-[var(--error)] hover:bg-[var(--bg-surface-variant)] shrink-0"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <RewireOutlinedButton onClick={() => setConfirmClearHistory(true)}>
                  <Trash2 size={16} />
                  Clear history
                </RewireOutlinedButton>
              </div>
            </>
          )}
        </div>
      )}

      {/* Metered warning dialog */}
      <RewireGlassDialog
        open={confirmMeteredOpen}
        onClose={() => setConfirmMeteredOpen(false)}
        title="Mobile or metered connection"
        dismissButton={
          <button
            type="button"
            onClick={() => setConfirmMeteredOpen(false)}
            className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
          >
            Cancel
          </button>
        }
        confirmButton={
          <RewirePrimaryButton
            onClick={() => {
              setConfirmMeteredOpen(false);
              void executeSpeedTest();
            }}
          >
            Run test
          </RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          You appear to be on a metered connection. A speed test downloads and uploads roughly 12 MB of data.
        </p>
      </RewireGlassDialog>

      {/* Reset usage dialog */}
      <RewireGlassDialog
        open={confirmResetUsage}
        onClose={() => setConfirmResetUsage(false)}
        title="Reset usage history?"
        dismissButton={
          <button
            type="button"
            onClick={() => setConfirmResetUsage(false)}
            className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
          >
            Cancel
          </button>
        }
        confirmButton={
          <RewirePrimaryButton
            onClick={() => {
              setConfirmResetUsage(false);
              onResetUsage();
            }}
          >
            Reset
          </RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          This clears all stored daily and per-gateway usage totals from this browser.
        </p>
      </RewireGlassDialog>

      {/* Clear history dialog */}
      <RewireGlassDialog
        open={confirmClearHistory}
        onClose={() => setConfirmClearHistory(false)}
        title="Clear speed test history?"
        dismissButton={
          <button
            type="button"
            onClick={() => setConfirmClearHistory(false)}
            className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
          >
            Cancel
          </button>
        }
        confirmButton={
          <RewirePrimaryButton
            onClick={() => {
              setConfirmClearHistory(false);
              onClearSpeedHistory();
            }}
          >
            Clear
          </RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          Removes all saved speed test entries from this device.
        </p>
      </RewireGlassDialog>

      {/* History detail dialog */}
      <RewireGlassDialog
        open={Boolean(selectedHistory)}
        onClose={() => setSelectedHistory(null)}
        title="Speed test details"
        confirmButton={
          <RewirePrimaryButton onClick={() => setSelectedHistory(null)}>Close</RewirePrimaryButton>
        }
      >
        {selectedHistory && (
          <div className="flex flex-col gap-3 text-[13.5px]">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)]">
                  Download
                </span>
                <p className="text-[20px] font-semibold tabular-nums text-[var(--accent-content)]">
                  {selectedHistory.downloadMbps.toFixed(1)} Mbps
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)]">
                  Upload
                </span>
                <p className="text-[20px] font-semibold tabular-nums">
                  {selectedHistory.uploadMbps.toFixed(1)} Mbps
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)]">
                  Latency
                </span>
                <p className="text-[16px] font-semibold tabular-nums">
                  {Math.round(selectedHistory.latencyMs)} ms
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--fg-secondary)]">
                  Jitter
                </span>
                <p className="text-[16px] font-semibold tabular-nums">
                  {selectedHistory.jitterMs.toFixed(1)} ms
                </p>
              </div>
            </div>
            <RewireDivider />
            <div className="flex flex-col gap-1.5 text-[12.5px] text-[var(--fg-secondary)]">
              <div className="flex justify-between">
                <span>Recorded</span>
                <span className="text-[var(--fg-primary)]">
                  {new Date(selectedHistory.timestampEpochMs).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Path</span>
                <span className="text-[var(--fg-primary)]">
                  {networkPathLabel(selectedHistory.networkPath)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Endpoint</span>
                <span className="text-[var(--fg-primary)]">{selectedHistory.endpoint}</span>
              </div>
              {selectedHistory.exitIp && (
                <div className="flex justify-between">
                  <span>Exit IP</span>
                  <span className="font-mono-data text-[var(--fg-primary)]">
                    {selectedHistory.exitIp}
                  </span>
                </div>
              )}
              {previousForSelected && (
                <div className="flex justify-between pt-1">
                  <span>vs previous</span>
                  <span className="tabular-nums text-[var(--fg-primary)]">
                    ↓{' '}
                    {selectedHistory.downloadMbps - previousForSelected.downloadMbps >= 0 ? '+' : ''}
                    {(selectedHistory.downloadMbps - previousForSelected.downloadMbps).toFixed(1)}{' '}
                    Mbps · ↑{' '}
                    {selectedHistory.uploadMbps - previousForSelected.uploadMbps >= 0 ? '+' : ''}
                    {(selectedHistory.uploadMbps - previousForSelected.uploadMbps).toFixed(1)} Mbps
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </RewireGlassDialog>
    </div>
  );
};
