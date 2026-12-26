import {
  AutoConnectTarget,
  CatalogServer,
  DnsMode,
  OpenVpnTransport,
  PrivacyPreferences,
  ProtocolPreferences,
  ServerPreferences,
  ServerSelectionMode,
  SpeedTestResult,
  SplitMode,
  ThemeMode,
  UsageLedger,
  VisualPreferences,
  VpnProtocol,
} from '../types/models';
import { ADGUARD_DNS } from './dnsCatalog';
import { emptyLedger } from './usageAccounting';

const KEYS = {
  visual: 'blackvpn_visual_prefs',
  protocol: 'blackvpn_protocol_prefs',
  privacy: 'blackvpn_privacy_prefs',
  serverPrefs: 'blackvpn_server_prefs',
  profiles: 'blackvpn_profiles',
  usage: 'blackvpn_usage_ledger',
  speedHistory: 'blackvpn_speed_history',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or unavailable; ignore gracefully.
  }
}

export const DEFAULT_VISUAL_PREFS: VisualPreferences = {
  themeMode: ThemeMode.SYSTEM,
  reduceMotion: false,
};

export const DEFAULT_PROTOCOL_PREFS: ProtocolPreferences = {
  protocol: VpnProtocol.OPENVPN,
  openVpnTransport: OpenVpnTransport.UDP,
  useCustomPort: false,
  customPort: null,
};

export const DEFAULT_PRIVACY_PREFS: PrivacyPreferences = {
  adBlocking: false,
  dnsMode: DnsMode.AUTO,
  dnsProviderId: ADGUARD_DNS.id,
  customDnsServers: [],
  splitMode: SplitMode.ALL,
  splitPackages: [],
};

export const DEFAULT_SERVER_PREFS: ServerPreferences = {
  mode: ServerSelectionMode.AUTO,
  manualServerId: null,
  favoriteServerIds: [],
  autoConnectOnStartup: false,
  autoConnectTarget: AutoConnectTarget.LAST_USED,
  lastConnectedServerId: null,
};

export const Storage = {
  loadVisual: (): VisualPreferences => readJson(KEYS.visual, DEFAULT_VISUAL_PREFS),
  saveVisual: (v: VisualPreferences) => writeJson(KEYS.visual, v),

  loadProtocol: (): ProtocolPreferences => readJson(KEYS.protocol, DEFAULT_PROTOCOL_PREFS),
  saveProtocol: (v: ProtocolPreferences) => writeJson(KEYS.protocol, v),

  loadPrivacy: (): PrivacyPreferences => readJson(KEYS.privacy, DEFAULT_PRIVACY_PREFS),
  savePrivacy: (v: PrivacyPreferences) => writeJson(KEYS.privacy, v),

  loadServerPrefs: (): ServerPreferences => readJson(KEYS.serverPrefs, DEFAULT_SERVER_PREFS),
  saveServerPrefs: (v: ServerPreferences) => writeJson(KEYS.serverPrefs, v),

  loadProfiles: (): CatalogServer[] => readJson(KEYS.profiles, []),
  saveProfiles: (v: CatalogServer[]) => writeJson(KEYS.profiles, v),

  loadUsage: (): UsageLedger => readJson(KEYS.usage, emptyLedger()),
  saveUsage: (v: UsageLedger) => writeJson(KEYS.usage, v),

  loadSpeedHistory: (): SpeedTestResult[] => readJson(KEYS.speedHistory, []),
  saveSpeedHistory: (v: SpeedTestResult[]) => writeJson(KEYS.speedHistory, v.slice(0, 100)),
};
