export interface OvpnGatewayMetadata {
  host: string;
  port: number;
  protocol: string;
  endpointLabel: string | null;
}

const DEFAULT_OPENVPN_PORT = 1194;

function normalizeProtocol(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith('udp')) return 'udp';
  if (lower.startsWith('tcp')) return 'tcp';
  return lower || 'openvpn';
}

/**
 * Extracts real `remote` and `proto` metadata from `.ovpn` client config text.
 * Mirrors com.tahmidx.vpn.data.local.OvpnMetadataParser.
 */
export function parseOvpnMetadata(content: string): OvpnGatewayMetadata {
  let host = '';
  let port = 0;
  let protoFromDirective: string | null = null;
  let protoFromRemote: string | null = null;
  let inInlineBlock: string | null = null;

  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;

    if (inInlineBlock !== null) {
      if (line.toLowerCase() === `</${inInlineBlock}>`) {
        inInlineBlock = null;
      }
      continue;
    }

    if (line.startsWith('<') && line.endsWith('>') && !line.startsWith('</')) {
      inInlineBlock = line.slice(1, -1).toLowerCase();
      continue;
    }

    const clean = line.split('#')[0].split(';')[0].trim();
    if (!clean) continue;
    const tokens = clean.split(/\s+/);
    const directive = tokens[0].toLowerCase();

    if (directive === 'proto' && protoFromDirective === null && tokens.length >= 2) {
      protoFromDirective = normalizeProtocol(tokens[1]);
    } else if (directive === 'remote' && !host && tokens.length >= 2) {
      host = tokens[1].trim();
      const parsedPort = tokens[2] ? Number.parseInt(tokens[2], 10) : NaN;
      port = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535
        ? parsedPort
        : DEFAULT_OPENVPN_PORT;
      if (tokens.length >= 4) {
        protoFromRemote = normalizeProtocol(tokens[3]);
      }
    }
  }

  const protocol = protoFromRemote ?? protoFromDirective ?? 'openvpn';
  const finalPort = host ? port : 0;
  const endpointLabel =
    host && finalPort >= 1 && finalPort <= 65535
      ? `${host}:${finalPort}`
      : host || null;

  return { host, port: finalPort, protocol, endpointLabel };
}
