const INLINE_BLOCKS = new Set(['ca', 'cert', 'key', 'tls-auth', 'tls-crypt', 'tls-crypt-v2']);
const INLINE_DIRECTIVES = new Set([...INLINE_BLOCKS, 'auth-user-pass']);

const ALLOWED_DIRECTIVES = new Set([
  'client', 'dev', 'dev-type', 'proto', 'remote', 'remote-random', 'remote-cert-tls',
  'verify-x509-name', 'resolv-retry', 'nobind', 'persist-key', 'persist-tun', 'auth',
  'auth-nocache', 'cipher', 'data-ciphers', 'data-ciphers-fallback', 'tls-version-min',
  'tls-cipher', 'key-direction', 'verb', 'mute', 'keepalive', 'ping', 'ping-restart',
  'connect-retry', 'connect-retry-max', 'tun-mtu', 'mssfix', 'route', 'route-delay',
  'redirect-gateway', 'dhcp-option', 'pull', 'pull-filter', 'explicit-exit-notify',
  'sndbuf', 'rcvbuf', 'disable-dco', 'tls-client', 'hand-window', 'link-mtu',
  ...INLINE_DIRECTIVES,
]);

const FORBIDDEN_DIRECTIVES = new Set([
  'config', 'cd', 'chroot', 'plugin', 'script-security', 'up', 'down', 'route-up',
  'ipchange', 'client-connect', 'client-disconnect', 'learn-address', 'management',
  'askpass', 'pkcs12', 'secret', 'crl-verify', 'extra-certs', 'dh', 'setenv',
  'http-proxy-user-pass', 'tls-export-cert', 'user', 'group',
]);

/**
 * Conservative import checks mirroring com.tahmidx.vpn.data.local.ProfileValidator.
 * Returns null if valid, or a user-facing error message if invalid.
 */
export function validateOvpnProfile(text: string): string | null {
  const byteSize = new TextEncoder().encode(text).length;
  if (!text.trim() || text.includes('\u0000') || byteSize > 512 * 1024) {
    return 'Profile is empty or too large.';
  }

  let block: string | null = null;
  let blockHasContent = false;
  let client = false;
  let remote = false;
  let certificateValidation = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;

    if (block !== null) {
      if (line.toLowerCase() === `</${block}>`) {
        if (!blockHasContent) return 'Profile contains an empty inline block.';
        block = null;
      } else {
        if (line.startsWith('<')) return 'Profile contains an invalid inline block.';
        blockHasContent = true;
      }
      continue;
    }

    if (line.startsWith('<')) {
      const name = line.slice(1, -1).toLowerCase();
      if (!line.endsWith('>') || !INLINE_BLOCKS.has(name)) {
        return 'Profile contains an unsupported inline block.';
      }
      block = name;
      blockHasContent = false;
      continue;
    }

    const match = line.match(/^(\S+)(?:\s+([\s\S]*))?$/);
    if (!match) continue;
    const directive = match[1].toLowerCase();
    const args = (match[2] ?? '').trim();

    if (directive === 'auth-user-pass') {
      return 'Username/password profiles are not supported yet.';
    }
    if (
      FORBIDDEN_DIRECTIVES.has(directive) ||
      !ALLOWED_DIRECTIVES.has(directive) ||
      (INLINE_DIRECTIVES.has(directive) && args.length > 0)
    ) {
      return 'Profile contains a disallowed directive or local file reference.';
    }

    if (directive === 'client') client = true;
    if (directive === 'remote' && args.length > 0) remote = true;
    if (directive === 'remote-cert-tls' && args.toLowerCase() === 'server') {
      certificateValidation = true;
    }
  }

  if (block !== null || !client || !remote || !certificateValidation) {
    return 'Profile must be a complete client configuration with server certificate validation.';
  }

  return null;
}
