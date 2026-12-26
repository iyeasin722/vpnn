import { OpenVpnTransport, ProtocolPreferences, VpnProtocol } from '../types/models';

export const MIN_PORT = 1;
export const MAX_PORT = 65535;

export const WIREGUARD_PRESETS = [51820, 443, 123, 53];
export const OPENVPN_UDP_PRESETS = [1194, 443, 53, 8080];
export const OPENVPN_TCP_PRESETS = [443, 1194, 8443, 80];

export function presetsForProtocol(protocol: VpnProtocol, transport: OpenVpnTransport): number[] {
  if (protocol === VpnProtocol.WIREGUARD) return WIREGUARD_PRESETS;
  return transport === OpenVpnTransport.UDP ? OPENVPN_UDP_PRESETS : OPENVPN_TCP_PRESETS;
}

export function defaultPortFor(protocol: VpnProtocol, transport: OpenVpnTransport): number {
  if (protocol === VpnProtocol.WIREGUARD) return 51820;
  return transport === OpenVpnTransport.UDP ? 1194 : 443;
}

export function getEffectivePort(prefs: ProtocolPreferences): number {
  if (
    prefs.useCustomPort &&
    prefs.customPort !== null &&
    prefs.customPort >= MIN_PORT &&
    prefs.customPort <= MAX_PORT
  ) {
    return prefs.customPort;
  }
  return defaultPortFor(prefs.protocol, prefs.openVpnTransport);
}

export function getProtocolSummaryLabel(prefs: ProtocolPreferences): string {
  const port = getEffectivePort(prefs);
  if (prefs.protocol === VpnProtocol.WIREGUARD) {
    return `WireGuard · ${port}`;
  }
  return `OpenVPN · ${prefs.openVpnTransport} · ${port}`;
}

export type PortValidationResult =
  | { type: 'Valid'; port: number }
  | { type: 'Empty' }
  | { type: 'Invalid'; message: string };

export function validatePort(raw: string): PortValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { type: 'Empty' };
  if (!/^\d+$/.test(trimmed)) {
    return { type: 'Invalid', message: `Enter digits only (${MIN_PORT}–${MAX_PORT}).` };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(parsed) || parsed < MIN_PORT || parsed > MAX_PORT) {
    return { type: 'Invalid', message: `Port must be between ${MIN_PORT} and ${MAX_PORT}.` };
  }
  return { type: 'Valid', port: parsed };
}

/**
 * Applies OpenVPN transport and custom port overrides strictly in memory,
 * preserving inline certificate blocks and comments verbatim.
 */
export function applyProtocolOverride(configText: string, prefs: ProtocolPreferences): string {
  if (prefs.protocol !== VpnProtocol.OPENVPN) return configText;

  const targetProto = prefs.openVpnTransport === OpenVpnTransport.UDP ? 'udp' : 'tcp-client';
  const customPort =
    prefs.useCustomPort &&
    prefs.customPort !== null &&
    prefs.customPort >= MIN_PORT &&
    prefs.customPort <= MAX_PORT
      ? prefs.customPort
      : null;

  const lines = configText.split(/\r?\n/);
  const output: string[] = [];
  let inInlineBlock: string | null = null;
  let sawProto = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (inInlineBlock !== null) {
      output.push(raw);
      if (trimmed.toLowerCase() === `</${inInlineBlock}>`) {
        inInlineBlock = null;
      }
      continue;
    }
    if (trimmed.startsWith('<') && trimmed.endsWith('>') && !trimmed.startsWith('</')) {
      inInlineBlock = trimmed.slice(1, -1).toLowerCase();
      output.push(raw);
      continue;
    }
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) {
      output.push(raw);
      continue;
    }

    const directive = trimmed.split(/\s+/)[0].toLowerCase();
    if (directive === 'proto') {
      if (!sawProto) {
        output.push(`proto ${targetProto}`);
        sawProto = true;
      }
    } else if (directive === 'remote') {
      const tokens = trimmed.split('#')[0].split(';')[0].trim().split(/\s+/);
      if (tokens.length >= 2) {
        const host = tokens[1];
        const parsedPort = tokens[2] ? Number.parseInt(tokens[2], 10) : NaN;
        const port =
          customPort ??
          (Number.isInteger(parsedPort) && parsedPort >= MIN_PORT && parsedPort <= MAX_PORT
            ? parsedPort
            : defaultPortFor(VpnProtocol.OPENVPN, prefs.openVpnTransport));
        output.push(`remote ${host} ${port}`);
      } else {
        output.push(raw);
      }
    } else {
      output.push(raw);
    }
  }

  if (!sawProto) {
    const insertAt = output.findIndex((line) => {
      const t = line.trim();
      return t.toLowerCase().startsWith('remote ') || t.startsWith('<');
    });
    output.splice(insertAt >= 0 ? insertAt : output.length, 0, `proto ${targetProto}`);
  }

  return output.join('\n');
}
