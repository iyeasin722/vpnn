export enum AppDestination {
  Home = 'Home',
  Locations = 'Locations',
  Insights = 'Insights',
  Settings = 'Settings',
}

export enum ThemeMode {
  SYSTEM = 'SYSTEM',
  LIGHT = 'LIGHT',
  DARK = 'DARK',
}

export enum ServerSelectionMode {
  AUTO = 'AUTO',
  MANUAL = 'MANUAL',
}

export enum AutoConnectTarget {
  FASTEST = 'FASTEST',
  LAST_USED = 'LAST_USED',
}

export enum VpnProtocol {
  WIREGUARD = 'WIREGUARD',
  OPENVPN = 'OPENVPN',
}

export enum OpenVpnTransport {
  UDP = 'UDP',
  TCP = 'TCP',
}

export enum DnsMode {
  AUTO = 'AUTO',
  PROVIDER = 'PROVIDER',
  CUSTOM = 'CUSTOM',
}

export enum SplitMode {
  ALL = 'ALL',
  EXCLUDE = 'EXCLUDE',
  ONLY = 'ONLY',
}

export enum KillSwitchStatus {
  ACTIVE = 'ACTIVE',
  SETUP_REQUIRED = 'SETUP_REQUIRED',
  OFF = 'OFF',
  UNAVAILABLE = 'UNAVAILABLE',
}

export enum ServerAvailability {
  Available = 'Available',
  Maintenance = 'Maintenance',
}

export enum GatewayProtocolFilter {
  ALL = 'ALL',
  UDP = 'UDP',
  TCP = 'TCP',
}

export enum GatewaySortOrder {
  DEFAULT = 'DEFAULT',
  LATENCY = 'LATENCY',
  NAME = 'NAME',
}

export enum UsagePeriod {
  CURRENT_SESSION = 'CURRENT_SESSION',
  TODAY = 'TODAY',
  LAST_7_DAYS = 'LAST_7_DAYS',
  LAST_30_DAYS = 'LAST_30_DAYS',
  ALL_TIME = 'ALL_TIME',
}

export enum NetworkPath {
  VPN = 'VPN',
  DIRECT = 'DIRECT',
  SPLIT_BYPASS = 'SPLIT_BYPASS',
  UNVERIFIED = 'UNVERIFIED',
}

export enum SpeedTestStage {
  PATH = 'PATH',
  LATENCY = 'LATENCY',
  DOWNLOAD = 'DOWNLOAD',
  UPLOAD = 'UPLOAD',
  DONE = 'DONE',
}

export enum LatencyQuality {
  EXCELLENT = 'EXCELLENT',
  GOOD = 'GOOD',
  FAIR = 'FAIR',
  SLOW = 'SLOW',
}

export enum ConnectionStatus {
  Disconnected = 'Disconnected',
  Connecting = 'Connecting',
  Connected = 'Connected',
  Error = 'Error',
}

export type PrivacyRoute = 'MAIN' | 'DNS' | 'SPLIT';

export type VpnConnectionState =
  | { type: 'Idle' }
  | { type: 'Preparing' }
  | { type: 'Connecting' }
  | { type: 'Reconnecting'; attempt: number }
  | { type: 'Connected'; connectedAtMs: number }
  | { type: 'Disconnecting' }
  | { type: 'Disconnected' }
  | { type: 'Error'; message: string };

export interface Country {
  id: string;
  name: string;
  code: string;
  displayOrder: number;
}

export interface CatalogServer {
  id: string;
  country: Country;
  name: string;
  protocol: string;
  description: string | null;
  displayOrder: number;
  availability: ServerAvailability;
  connectionAvailable: boolean;
  hostnameOrIp: string;
  port: number;
  rawContent: string;
  createdAtMs: number;
}

export interface VisualPreferences {
  themeMode: ThemeMode;
  reduceMotion: boolean;
}

export interface ProtocolPreferences {
  protocol: VpnProtocol;
  openVpnTransport: OpenVpnTransport;
  useCustomPort: boolean;
  customPort: number | null;
}

export interface PrivacyPreferences {
  adBlocking: boolean;
  dnsMode: DnsMode;
  dnsProviderId: string;
  customDnsServers: string[];
  splitMode: SplitMode;
  splitPackages: string[];
}

export interface ServerPreferences {
  mode: ServerSelectionMode;
  manualServerId: string | null;
  favoriteServerIds: string[];
  autoConnectOnStartup: boolean;
  autoConnectTarget: AutoConnectTarget;
  lastConnectedServerId: string | null;
}

export interface DnsProvider {
  id: string;
  provider: string;
  profile: string;
  servers: string[];
  blocksAds?: boolean;
  blocksMalware?: boolean;
  familyFilter?: boolean;
}

export interface ResolvedDns {
  servers: string[];
  providerLabel: string;
  filtering: boolean;
  adBlockingActive: boolean;
  conflict: boolean;
  custom: boolean;
}

export interface TrafficPoint {
  downloadBytesPerSecond: number;
  uploadBytesPerSecond: number;
  atElapsedMillis: number;
}

export interface VpnStatsUiState {
  downloadBytesPerSecond: number | null;
  uploadBytesPerSecond: number | null;
  peakDownloadBytesPerSecond: number;
  peakUploadBytesPerSecond: number;
  avgDownloadBytesPerSecond: number;
  avgUploadBytesPerSecond: number;
  totalRxBytes: number | null;
  totalTxBytes: number | null;
  sessionSeconds: number | null;
  publicIp: string | null;
  ipChecked: boolean;
  pingMs: number | null;
  samplingUnavailable: boolean;
  history: TrafficPoint[];
}

export interface UsageTotals {
  rxBytes: number;
  txBytes: number;
  connectedMillis: number;
}

export interface UsageLedger {
  days: Record<string, UsageTotals>;
  serverDays: Record<string, Record<string, UsageTotals>>;
  total: UsageTotals;
  updatedAtEpochMs: number;
}

export interface SpeedTestResult {
  id: string;
  timestampEpochMs: number;
  downloadMbps: number;
  uploadMbps: number;
  latencyMs: number;
  jitterMs: number;
  endpoint: string;
  vpnConnected: boolean;
  vpnServerId: string | null;
  vpnServerLocation: string | null;
  networkPath: NetworkPath;
  exitIp: string | null;
}

export type ServerLatencyState =
  | { type: 'Idle' }
  | { type: 'Testing' }
  | { type: 'Reachable'; latencyMs: number; measuredAtMillis: number }
  | { type: 'Unreachable' }
  | { type: 'Unavailable' };

export interface LocationsUiState {
  query: string;
  favoritesOnly: boolean;
  protocolFilter: GatewayProtocolFilter;
  sortOrder: GatewaySortOrder;
  expandedCountryIds: string[];
}

export interface SocialPlatform {
  id: string;
  label: string;
  brandColor: string;
  url: string | null;
}
