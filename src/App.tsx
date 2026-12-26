import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FloatingNavDock } from './components/FloatingNavDock';
import {
  ImportProfileDialog,
  PasteProfileDialog,
  QrScannerModal,
} from './components/ImportProfileDialogs';
import {
  BrandLogo,
  RewireGlassDialog,
  RewirePrimaryButton,
} from './components/ui/RewireUi';
import { chooseStartupAutoConnectTarget, isServerEligible, selectAutoServer } from './lib/autoServer';
import { resolveDnsPolicy } from './lib/dnsCatalog';
import { canProbeServer } from './lib/locationsLogic';
import { parseOvpnMetadata } from './lib/ovpnParser';
import { validateOvpnProfile } from './lib/profileValidator';
import { applyProtocolOverride } from './lib/protocol';
import { Storage } from './lib/storage';
import { applyUsageDelta, emptyLedger, emptyTotals } from './lib/usageAccounting';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { LocationsScreen } from './screens/LocationsScreen';
import { PrivacyScreen } from './screens/PrivacyScreen';
import { ProtocolScreen } from './screens/ProtocolScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import {
  AppDestination,
  CatalogServer,
  ConnectionStatus,
  Country,
  GatewayProtocolFilter,
  GatewaySortOrder,
  LocationsUiState,
  PrivacyPreferences,
  PrivacyRoute,
  ProtocolPreferences,
  ServerAvailability,
  ServerLatencyState,
  ServerPreferences,
  ServerSelectionMode,
  SpeedTestResult,
  ThemeMode,
  UsageLedger,
  UsageTotals,
  VisualPreferences,
  VpnConnectionState,
  VpnStatsUiState,
} from './types/models';

const MY_PROFILES_COUNTRY: Country = {
  id: '1',
  name: 'My profiles',
  code: 'VPN',
  displayOrder: 0,
};

const MAX_PROFILE_BYTES = 512 * 1024;

function toConnectionStatus(state: VpnConnectionState): ConnectionStatus {
  switch (state.type) {
    case 'Preparing':
    case 'Connecting':
    case 'Reconnecting':
      return ConnectionStatus.Connecting;
    case 'Connected':
      return ConnectionStatus.Connected;
    case 'Error':
      return ConnectionStatus.Error;
    case 'Disconnecting':
    case 'Disconnected':
    case 'Idle':
    default:
      return ConnectionStatus.Disconnected;
  }
}

export const App: React.FC = () => {
  // Persisted state
  const [visualPrefs, setVisualPrefs] = useState<VisualPreferences>(() => Storage.loadVisual());
  const [protocolPrefs, setProtocolPrefs] = useState<ProtocolPreferences>(() => Storage.loadProtocol());
  const [privacyPrefs, setPrivacyPrefs] = useState<PrivacyPreferences>(() => Storage.loadPrivacy());
  const [serverPrefs, setServerPrefs] = useState<ServerPreferences>(() => Storage.loadServerPrefs());
  const [profiles, setProfiles] = useState<CatalogServer[]>(() => Storage.loadProfiles());
  const [usageLedger, setUsageLedger] = useState<UsageLedger>(() => Storage.loadUsage());
  const [speedHistory, setSpeedHistory] = useState<SpeedTestResult[]>(() => Storage.loadSpeedHistory());

  // Navigation & overlays
  const [destination, setDestination] = useState<AppDestination>(AppDestination.Home);
  const [showProtocol, setShowProtocol] = useState(false);
  const [privacyRoute, setPrivacyRoute] = useState<PrivacyRoute | null>(null);
  const [showSplash, setShowSplash] = useState(() => !Storage.loadVisual().reduceMotion);

  // Import & delete dialogs
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [pasteDialogOpen, setPasteDialogOpen] = useState(false);
  const [pasteInitialContent, setPasteInitialContent] = useState('');
  const [pasteInitialName, setPasteInitialName] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [serverToDelete, setServerToDelete] = useState<CatalogServer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast banner
  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(null);
  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Locations UI state & latency probes
  const [locationsUi, setLocationsUi] = useState<LocationsUiState>({
    query: '',
    favoritesOnly: false,
    protocolFilter: GatewayProtocolFilter.ALL,
    sortOrder: GatewaySortOrder.DEFAULT,
    expandedCountryIds: [MY_PROFILES_COUNTRY.id],
  });
  const [latencyStates, setLatencyStates] = useState<Record<string, ServerLatencyState>>({});
  const [isTestingLatency, setIsTestingLatency] = useState(false);

  // Connection & stats state
  const [connectionState, setConnectionState] = useState<VpnConnectionState>({ type: 'Idle' });
  const [activeServerId, setActiveServerId] = useState<string | null>(() => {
    const initialPrefs = Storage.loadServerPrefs();
    return initialPrefs.mode === ServerSelectionMode.MANUAL ? initialPrefs.manualServerId : null;
  });
  const [trafficWindowSeconds, setTrafficWindowSeconds] = useState<number>(60);
  const [stats, setStats] = useState<VpnStatsUiState>({
    downloadBytesPerSecond: null,
    uploadBytesPerSecond: null,
    peakDownloadBytesPerSecond: 0,
    peakUploadBytesPerSecond: 0,
    avgDownloadBytesPerSecond: 0,
    avgUploadBytesPerSecond: 0,
    totalRxBytes: null,
    totalTxBytes: null,
    sessionSeconds: null,
    publicIp: null,
    ipChecked: false,
    pingMs: null,
    samplingUnavailable: true,
    history: [],
  });
  const [liveSessionUsage, setLiveSessionUsage] = useState<UsageTotals>(emptyTotals);

  const connectTimersRef = useRef<number[]>([]);
  const sessionStartRef = useRef<number | null>(null);
  const lastUsageFlushRef = useRef<number | null>(null);
  const startupAutoConnectedRef = useRef(false);

  // Theme & reduce-motion sync
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        visualPrefs.themeMode === ThemeMode.DARK ||
        (visualPrefs.themeMode === ThemeMode.SYSTEM && media.matches);
      root.classList.toggle('dark', dark);
      root.classList.toggle('reduce-motion', visualPrefs.reduceMotion);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [visualPrefs]);

  // Brief splash hand-off
  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 650);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  // Derived data
  const countries = useMemo(
    () => (profiles.length > 0 ? [MY_PROFILES_COUNTRY] : []),
    [profiles.length],
  );
  const favoriteIds = useMemo(() => new Set(serverPrefs.favoriteServerIds), [serverPrefs.favoriteServerIds]);
  const resolvedDns = useMemo(() => resolveDnsPolicy(privacyPrefs), [privacyPrefs]);
  const connectionStatus = toConnectionStatus(connectionState);

  const activeServer = useMemo(() => {
    if (serverPrefs.mode === ServerSelectionMode.MANUAL && serverPrefs.manualServerId) {
      return profiles.find((s) => s.id === serverPrefs.manualServerId) ?? null;
    }
    if (activeServerId) {
      return profiles.find((s) => s.id === activeServerId) ?? profiles[0] ?? null;
    }
    return profiles[0] ?? null;
  }, [profiles, serverPrefs.mode, serverPrefs.manualServerId, activeServerId]);

  // Helpers to update persisted preferences
  const updateVisual = useCallback((patch: Partial<VisualPreferences>) => {
    setVisualPrefs((prev) => {
      const next = { ...prev, ...patch };
      Storage.saveVisual(next);
      return next;
    });
  }, []);

  const updateProtocol = useCallback(
    (next: ProtocolPreferences) => {
      setProtocolPrefs(next);
      Storage.saveProtocol(next);
      showToast('Protocol preferences updated');
    },
    [showToast],
  );

  const updatePrivacy = useCallback((patch: Partial<PrivacyPreferences>) => {
    setPrivacyPrefs((prev) => {
      const next = { ...prev, ...patch };
      Storage.savePrivacy(next);
      return next;
    });
  }, []);

  const updateServerPrefs = useCallback((patch: Partial<ServerPreferences>) => {
    setServerPrefs((prev) => {
      const next = { ...prev, ...patch };
      Storage.saveServerPrefs(next);
      return next;
    });
  }, []);

  const clearConnectTimers = () => {
    for (const id of connectTimersRef.current) window.clearTimeout(id);
    connectTimersRef.current = [];
  };

  const flushSessionUsage = useCallback(
    (nowMs: number, serverId: string | null) => {
      if (lastUsageFlushRef.current === null) return;
      const deltaMs = Math.max(0, nowMs - lastUsageFlushRef.current);
      if (deltaMs <= 0) return;
      lastUsageFlushRef.current = nowMs;
      setUsageLedger((prev) => {
        const next = applyUsageDelta(prev, nowMs, serverId, 0, 0, deltaMs);
        Storage.saveUsage(next);
        return next;
      });
    },
    [],
  );

  const disconnect = useCallback(() => {
    clearConnectTimers();
    const currentServerId = activeServer?.id ?? null;
    if (sessionStartRef.current !== null) {
      flushSessionUsage(Date.now(), currentServerId);
    }
    sessionStartRef.current = null;
    lastUsageFlushRef.current = null;
    setConnectionState({ type: 'Disconnected' });
    setLiveSessionUsage(emptyTotals());
    setStats((prev) => ({
      ...prev,
      sessionSeconds: null,
      publicIp: null,
      ipChecked: false,
      downloadBytesPerSecond: null,
      uploadBytesPerSecond: null,
      totalRxBytes: null,
      totalTxBytes: null,
      history: [],
    }));
  }, [activeServer?.id, flushSessionUsage]);

  const connectToServer = useCallback(
    (target: CatalogServer) => {
      if (!isServerEligible(target)) {
        setConnectionState({ type: 'Error', message: 'Selected profile is unavailable.' });
        return;
      }
      clearConnectTimers();
      setActiveServerId(target.id);
      updateServerPrefs({ lastConnectedServerId: target.id });

      // Apply protocol & port overrides strictly in memory (parity with Android engine)
      const effectiveConfig = applyProtocolOverride(target.rawContent, protocolPrefs);
      const validationError = validateOvpnProfile(effectiveConfig);
      if (validationError) {
        setConnectionState({ type: 'Error', message: validationError });
        return;
      }

      setConnectionState({ type: 'Preparing' });
      const t1 = window.setTimeout(() => {
        setConnectionState({ type: 'Connecting' });
        const t2 = window.setTimeout(() => {
          const now = Date.now();
          sessionStartRef.current = now;
          lastUsageFlushRef.current = now;
          setLiveSessionUsage(emptyTotals());
          setConnectionState({ type: 'Connected', connectedAtMs: now });
          setStats({
            downloadBytesPerSecond: null,
            uploadBytesPerSecond: null,
            peakDownloadBytesPerSecond: 0,
            peakUploadBytesPerSecond: 0,
            avgDownloadBytesPerSecond: 0,
            avgUploadBytesPerSecond: 0,
            totalRxBytes: null,
            totalTxBytes: null,
            sessionSeconds: 0,
            publicIp: null,
            ipChecked: false,
            pingMs: null,
            samplingUnavailable: true,
            history: [],
          });

          // Fetch real egress IP trace (no fake IP)
          fetch('https://speed.cloudflare.com/cdn-cgi/trace', { cache: 'no-store' })
            .then((r) => (r.ok ? r.text() : ''))
            .then((txt) => {
              const match = txt.match(/^ip=(.+)$/m);
              setStats((prev) => ({
                ...prev,
                publicIp: match ? match[1].trim() : null,
                ipChecked: true,
              }));
            })
            .catch(() => {
              setStats((prev) => ({ ...prev, ipChecked: true }));
            });
        }, 550);
        connectTimersRef.current.push(t2);
      }, 280);
      connectTimersRef.current.push(t1);
    },
    [protocolPrefs, updateServerPrefs],
  );

  const handlePowerClick = useCallback(() => {
    if (
      connectionState.type === 'Connected' ||
      connectionState.type === 'Preparing' ||
      connectionState.type === 'Connecting' ||
      connectionState.type === 'Reconnecting'
    ) {
      disconnect();
      return;
    }

    if (profiles.length === 0) {
      setImportMenuOpen(true);
      return;
    }

    const chosen =
      serverPrefs.mode === ServerSelectionMode.MANUAL && serverPrefs.manualServerId
        ? profiles.find((s) => s.id === serverPrefs.manualServerId) ?? null
        : selectAutoServer(profiles, serverPrefs.lastConnectedServerId);

    if (!chosen) {
      setConnectionState({ type: 'Error', message: 'No eligible profile available.' });
      return;
    }
    connectToServer(chosen);
  }, [connectionState.type, disconnect, profiles, serverPrefs, connectToServer]);

  // Session clock & periodic usage flush while connected
  useEffect(() => {
    if (connectionState.type !== 'Connected') return;
    const serverId = activeServer?.id ?? null;
    const timer = window.setInterval(() => {
      if (sessionStartRef.current === null) return;
      const now = Date.now();
      const elapsedMs = Math.max(0, now - sessionStartRef.current);
      setStats((prev) => ({ ...prev, sessionSeconds: Math.floor(elapsedMs / 1000) }));
      setLiveSessionUsage({ rxBytes: 0, txBytes: 0, connectedMillis: elapsedMs });
      if (lastUsageFlushRef.current !== null && now - lastUsageFlushRef.current >= 15_000) {
        flushSessionUsage(now, serverId);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [connectionState.type, activeServer?.id, flushSessionUsage]);

  // Cleanup on unmount
  useEffect(() => () => clearConnectTimers(), []);

  // Startup auto-connect policy
  useEffect(() => {
    if (startupAutoConnectedRef.current) return;
    startupAutoConnectedRef.current = true;
    if (!serverPrefs.autoConnectOnStartup || profiles.length === 0) return;

    const numericLatencies: Record<string, number> = {};
    for (const [id, st] of Object.entries(latencyStates)) {
      if (st.type === 'Reachable') numericLatencies[id] = st.latencyMs;
    }
    const target = chooseStartupAutoConnectTarget(
      serverPrefs.autoConnectTarget,
      profiles,
      serverPrefs.lastConnectedServerId,
      numericLatencies,
    );
    if (target) connectToServer(target);
  }, [serverPrefs, profiles, latencyStates, connectToServer]);

  // Profile import handler
  const saveImportedProfile = useCallback(
    (rawName: string, content: string): string | null => {
      const byteSize = new TextEncoder().encode(content).length;
      if (byteSize > MAX_PROFILE_BYTES) {
        return 'Profile exceeds the 512 KiB size limit.';
      }
      const err = validateOvpnProfile(content);
      if (err) return err;

      const meta = parseOvpnMetadata(content);
      const cleanName =
        rawName.replace(/\.ovpn$/i, '').trim().slice(0, 120) ||
        meta.host ||
        `Profile ${profiles.length + 1}`;
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const server: CatalogServer = {
        id,
        country: MY_PROFILES_COUNTRY,
        name: cleanName,
        protocol: meta.protocol,
        description: meta.endpointLabel,
        displayOrder: profiles.length,
        availability: ServerAvailability.Available,
        connectionAvailable: true,
        hostnameOrIp: meta.host,
        port: meta.port || 1194,
        rawContent: content,
        createdAtMs: Date.now(),
      };

      setProfiles((prev) => {
        const next = [...prev, server];
        Storage.saveProfiles(next);
        return next;
      });
      setActiveServerId(server.id);
      updateServerPrefs({ mode: ServerSelectionMode.MANUAL, manualServerId: server.id });
      showToast(`Imported ${server.name}`);
      return null;
    },
    [profiles.length, showToast, updateServerPrefs],
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_PROFILE_BYTES) {
      showToast('File exceeds the 512 KiB size limit.', true);
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      const text = decoder.decode(buf);
      const err = saveImportedProfile(file.name, text);
      if (err) showToast(err, true);
    } catch {
      showToast('Could not read file as valid UTF-8 text.', true);
    }
  };

  const handleDeleteConfirmed = () => {
    if (!serverToDelete) return;
    const id = serverToDelete.id;
    if (activeServer?.id === id && connectionStatus !== ConnectionStatus.Disconnected) {
      disconnect();
    }
    setProfiles((prev) => {
      const next = prev.filter((s) => s.id !== id);
      Storage.saveProfiles(next);
      return next;
    });
    updateServerPrefs({
      manualServerId: serverPrefs.manualServerId === id ? null : serverPrefs.manualServerId,
      lastConnectedServerId:
        serverPrefs.lastConnectedServerId === id ? null : serverPrefs.lastConnectedServerId,
      favoriteServerIds: serverPrefs.favoriteServerIds.filter((fid) => fid !== id),
    });
    if (activeServerId === id) setActiveServerId(null);
    showToast(`Removed ${serverToDelete.name}`);
    setServerToDelete(null);
  };

  const handleToggleFavorite = (serverId: string) => {
    const exists = serverPrefs.favoriteServerIds.includes(serverId);
    const favoriteServerIds = exists
      ? serverPrefs.favoriteServerIds.filter((id) => id !== serverId)
      : [...serverPrefs.favoriteServerIds, serverId];
    updateServerPrefs({ favoriteServerIds });
  };

  // Best-effort browser reachability probe (note: raw TCP probes are unavailable in browsers)
  const handleRefreshLatency = useCallback(async () => {
    if (isTestingLatency || profiles.length === 0) return;
    setIsTestingLatency(true);

    const testingMap: Record<string, ServerLatencyState> = {};
    for (const s of profiles) {
      testingMap[s.id] = canProbeServer(s) ? { type: 'Testing' } : { type: 'Unavailable' };
    }
    setLatencyStates(testingMap);

    await Promise.all(
      profiles.filter(canProbeServer).map(async (server) => {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 3000);
        const started = performance.now();
        try {
          await fetch(`https://${server.hostnameOrIp}`, {
            mode: 'no-cors',
            cache: 'no-store',
            signal: controller.signal,
          });
          const ms = Math.max(1, Math.round(performance.now() - started));
          setLatencyStates((prev) => ({
            ...prev,
            [server.id]: { type: 'Reachable', latencyMs: ms, measuredAtMillis: Date.now() },
          }));
        } catch {
          setLatencyStates((prev) => ({
            ...prev,
            [server.id]: { type: 'Unreachable' },
          }));
        } finally {
          window.clearTimeout(timeout);
        }
      }),
    );

    setIsTestingLatency(false);
  }, [isTestingLatency, profiles]);

  const handleToggleAdBlockingHome = (enabled: boolean) => {
    if (!enabled) {
      updatePrivacy({ adBlocking: false });
      return;
    }
    const candidate = resolveDnsPolicy({ ...privacyPrefs, adBlocking: true });
    if (candidate.conflict) {
      setPrivacyRoute('MAIN');
      showToast('Review DNS conflict in Privacy settings');
    } else {
      updatePrivacy({ adBlocking: true });
    }
  };

  const handleSaveSpeedResult = useCallback((result: SpeedTestResult) => {
    setSpeedHistory((prev) => {
      const next = [result, ...prev].slice(0, 50);
      Storage.saveSpeedHistory(next);
      return next;
    });
  }, []);

  const handleDeleteSpeedResult = useCallback((id: string) => {
    setSpeedHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      Storage.saveSpeedHistory(next);
      return next;
    });
  }, []);

  const handleClearSpeedHistory = useCallback(() => {
    setSpeedHistory([]);
    Storage.saveSpeedHistory([]);
    showToast('Speed test history cleared');
  }, [showToast]);

  const handleResetUsage = useCallback(() => {
    const empty = emptyLedger();
    setUsageLedger(empty);
    Storage.saveUsage(empty);
    showToast('Usage history reset');
  }, [showToast]);

  const showDock = !showProtocol && !privacyRoute && !qrScannerOpen;

  return (
    <div className="rewire-bg min-h-screen w-full text-[var(--fg-primary)] relative">
      {/* Hidden file picker for .ovpn files */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".ovpn,text/plain"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Branded splash overlay */}
      {showSplash && (
        <div className="fixed inset-0 z-50 bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-4">
          <BrandLogo size={72} />
          <span className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg-primary)]">
            Black VPN
          </span>
        </div>
      )}

      {/* Main content area */}
      <main className="w-full min-h-screen">
        {showProtocol ? (
          <ProtocolScreen
            protocolPrefs={protocolPrefs}
            onSave={updateProtocol}
            onBack={() => setShowProtocol(false)}
          />
        ) : privacyRoute ? (
          <PrivacyScreen
            route={privacyRoute}
            privacyPrefs={privacyPrefs}
            onUpdatePrivacy={updatePrivacy}
            onNavigate={setPrivacyRoute}
            onBack={() => setPrivacyRoute(null)}
          />
        ) : destination === AppDestination.Home ? (
          <HomeScreen
            connectionState={connectionState}
            connectionStatus={connectionStatus}
            activeServer={activeServer}
            serverCount={profiles.length}
            selectionMode={serverPrefs.mode}
            protocolPrefs={protocolPrefs}
            privacyPrefs={privacyPrefs}
            resolvedDns={resolvedDns}
            stats={stats}
            trafficWindowSeconds={trafficWindowSeconds}
            onTrafficWindowChange={setTrafficWindowSeconds}
            onPowerClick={handlePowerClick}
            onOpenLocations={() => setDestination(AppDestination.Locations)}
            onOpenProtocol={() => setShowProtocol(true)}
            onOpenDns={() => setPrivacyRoute('DNS')}
            onOpenSplitTunnel={() => setPrivacyRoute('SPLIT')}
            onToggleAdBlocking={handleToggleAdBlockingHome}
            onImportProfile={() => setImportMenuOpen(true)}
          />
        ) : destination === AppDestination.Locations ? (
          <LocationsScreen
            countries={countries}
            servers={profiles}
            activeServer={activeServer}
            connectionStatus={connectionStatus}
            selectionMode={serverPrefs.mode}
            favoriteIds={favoriteIds}
            latencyStates={latencyStates}
            isTestingLatency={isTestingLatency}
            uiState={locationsUi}
            onUiStateChange={setLocationsUi}
            onSelectAuto={() => {
              updateServerPrefs({ mode: ServerSelectionMode.AUTO, manualServerId: null });
              showToast('Automatic gateway selection enabled');
            }}
            onSelectServer={(server) => {
              setActiveServerId(server.id);
              updateServerPrefs({
                mode: ServerSelectionMode.MANUAL,
                manualServerId: server.id,
              });
            }}
            onConnectServer={(server) => {
              updateServerPrefs({
                mode: ServerSelectionMode.MANUAL,
                manualServerId: server.id,
              });
              setDestination(AppDestination.Home);
              connectToServer(server);
            }}
            onToggleFavorite={handleToggleFavorite}
            onRequestDeleteServer={(server) => setServerToDelete(server)}
            onRefreshLatency={() => void handleRefreshLatency()}
            onImportProfile={() => setImportMenuOpen(true)}
          />
        ) : destination === AppDestination.Insights ? (
          <InsightsScreen
            vpnConnected={connectionStatus === ConnectionStatus.Connected}
            activeServer={activeServer}
            servers={profiles}
            usageLedger={usageLedger}
            liveSessionUsage={liveSessionUsage}
            speedHistory={speedHistory}
            onSaveSpeedResult={handleSaveSpeedResult}
            onDeleteSpeedResult={handleDeleteSpeedResult}
            onClearSpeedHistory={handleClearSpeedHistory}
            onResetUsage={handleResetUsage}
          />
        ) : (
          <SettingsScreen
            visualPrefs={visualPrefs}
            protocolPrefs={protocolPrefs}
            serverPrefs={serverPrefs}
            activeServer={activeServer}
            connectionStatus={connectionStatus}
            onUpdateVisual={updateVisual}
            onUpdateServerPrefs={updateServerPrefs}
            onOpenLocations={() => setDestination(AppDestination.Locations)}
            onOpenProtocol={() => setShowProtocol(true)}
            onOpenPrivacy={() => setPrivacyRoute('MAIN')}
          />
        )}
      </main>

      {/* Bottom floating dock */}
      {showDock && <FloatingNavDock selected={destination} onSelect={setDestination} />}

      {/* Import menu dialog */}
      <ImportProfileDialog
        open={importMenuOpen}
        onClose={() => setImportMenuOpen(false)}
        onPickFile={() => fileInputRef.current?.click()}
        onPasteText={() => {
          setPasteInitialName('');
          setPasteInitialContent('');
          setPasteError(null);
          setPasteDialogOpen(true);
        }}
        onScanQr={() => setQrScannerOpen(true)}
      />

      {/* Paste / confirm scanned profile dialog */}
      <PasteProfileDialog
        open={pasteDialogOpen}
        initialName={pasteInitialName}
        initialContent={pasteInitialContent}
        errorMessage={pasteError}
        onClose={() => setPasteDialogOpen(false)}
        onSubmit={(name, content) => {
          const err = saveImportedProfile(name, content);
          if (err) {
            setPasteError(err);
          } else {
            setPasteError(null);
            setPasteDialogOpen(false);
          }
        }}
      />

      {/* QR Scanner modal */}
      <QrScannerModal
        open={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onDecoded={(decodedText) => {
          setQrScannerOpen(false);
          setPasteInitialName('Scanned profile');
          setPasteInitialContent(decodedText);
          setPasteError(null);
          setPasteDialogOpen(true);
        }}
      />

      {/* Delete confirmation dialog */}
      <RewireGlassDialog
        open={Boolean(serverToDelete)}
        onClose={() => setServerToDelete(null)}
        title="Delete profile?"
        dismissButton={
          <button
            type="button"
            onClick={() => setServerToDelete(null)}
            className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
          >
            Cancel
          </button>
        }
        confirmButton={
          <RewirePrimaryButton onClick={handleDeleteConfirmed}>Delete</RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          Remove <strong className="text-[var(--fg-primary)]">{serverToDelete?.name}</strong> from your local profiles? This cannot be undone.
        </p>
      </RewireGlassDialog>

      {/* Lightweight toast */}
      {toast && (
        <div
          role="status"
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-[13px] font-medium shadow-lg border whitespace-nowrap ${
            toast.isError
              ? 'bg-[var(--bg-surface)] border-[var(--error)] text-[var(--error)]'
              : 'rewire-glass-strong border-[var(--outline-variant)] text-[var(--fg-primary)]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default App;
