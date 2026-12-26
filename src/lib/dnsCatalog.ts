import { DnsMode, DnsProvider, PrivacyPreferences, ResolvedDns } from '../types/models';

export const ADGUARD_DNS: DnsProvider = {
  id: 'adguard',
  provider: 'AdGuard DNS',
  profile: 'Ads & trackers',
  servers: ['94.140.14.14', '94.140.15.15', '2a10:50c0::ad1:ff', '2a10:50c0::ad2:ff'],
  blocksAds: true,
  blocksMalware: true,
};

export const DNS_PROVIDERS: DnsProvider[] = [
  ADGUARD_DNS,
  {
    id: 'adguard-family',
    provider: 'AdGuard DNS',
    profile: 'Family protection',
    servers: ['94.140.14.15', '94.140.15.16', '2a10:50c0::bad1:ff', '2a10:50c0::bad2:ff'],
    blocksAds: true,
    blocksMalware: true,
    familyFilter: true,
  },
  {
    id: 'adguard-unfiltered',
    provider: 'AdGuard DNS',
    profile: 'Unfiltered',
    servers: ['94.140.14.140', '94.140.14.141', '2a10:50c0::1:ff', '2a10:50c0::2:ff'],
  },
  {
    id: 'cloudflare',
    provider: 'Cloudflare',
    profile: '1.1.1.1',
    servers: ['1.1.1.1', '1.0.0.1', '2606:4700:4700::1111', '2606:4700:4700::1001'],
  },
  {
    id: 'cloudflare-malware',
    provider: 'Cloudflare',
    profile: 'Malware blocking',
    servers: ['1.1.1.2', '1.0.0.2', '2606:4700:4700::1112', '2606:4700:4700::1002'],
    blocksMalware: true,
  },
  {
    id: 'cloudflare-family',
    provider: 'Cloudflare',
    profile: 'Family',
    servers: ['1.1.1.3', '1.0.0.3', '2606:4700:4700::1113', '2606:4700:4700::1003'],
    blocksMalware: true,
    familyFilter: true,
  },
  {
    id: 'google',
    provider: 'Google',
    profile: 'Public DNS',
    servers: ['8.8.8.8', '8.8.4.4', '2001:4860:4860::8888', '2001:4860:4860::8844'],
  },
  {
    id: 'quad9',
    provider: 'Quad9',
    profile: 'Secure',
    servers: ['9.9.9.9', '149.112.112.112', '2620:fe::fe', '2620:fe::9'],
    blocksMalware: true,
  },
  {
    id: 'quad9-unfiltered',
    provider: 'Quad9',
    profile: 'Unfiltered',
    servers: ['9.9.9.10', '149.112.112.10', '2620:fe::10', '2620:fe::fe:10'],
  },
  {
    id: 'controld',
    provider: 'Control D',
    profile: 'Free DNS',
    servers: ['76.76.2.0', '76.76.10.0', '2606:1a40::', '2606:1a40:1::'],
  },
  {
    id: 'mullvad',
    provider: 'Mullvad',
    profile: 'Public DNS',
    servers: ['194.242.2.2', '194.242.2.3', '2a07:e340::2', '2a07:e340::3'],
  },
  {
    id: 'cleanbrowsing-security',
    provider: 'CleanBrowsing',
    profile: 'Security filter',
    servers: ['185.228.168.9', '185.228.169.9', '2a0d:2a00:1::2', '2a0d:2a00:2::2'],
    blocksMalware: true,
  },
  {
    id: 'cleanbrowsing-family',
    provider: 'CleanBrowsing',
    profile: 'Family filter',
    servers: ['185.228.168.168', '185.228.169.168', '2a0d:2a00:1::', '2a0d:2a00:2::'],
    blocksMalware: true,
    familyFilter: true,
  },
  {
    id: 'opendns',
    provider: 'OpenDNS',
    profile: 'Standard',
    servers: ['208.67.222.222', '208.67.220.220', '2620:119:35::35', '2620:119:53::53'],
  },
  {
    id: 'opendns-family',
    provider: 'OpenDNS',
    profile: 'FamilyShield',
    servers: ['208.67.222.123', '208.67.220.123', '2620:119:35::123', '2620:119:53::123'],
    blocksMalware: true,
    familyFilter: true,
  },
];

export function dnsProviderById(id: string): DnsProvider {
  return DNS_PROVIDERS.find((p) => p.id === id) ?? ADGUARD_DNS;
}

export function searchDnsProviders(query: string): DnsProvider[] {
  const value = query.trim().toLowerCase();
  if (!value) return DNS_PROVIDERS;
  return DNS_PROVIDERS.filter(
    (p) => p.provider.toLowerCase().includes(value) || p.profile.toLowerCase().includes(value),
  );
}

const IPV4_REGEX =
  /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

export function isIpv4(value: string): boolean {
  return IPV4_REGEX.test(value);
}

export function isIpv6(value: string): boolean {
  if (!value.includes(':') || value.includes('/')) return false;
  if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
  if (value.includes(':::')) return false;
  const doubleColonParts = value.split('::');
  if (doubleColonParts.length > 2) return false;
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
    const right = doubleColonParts[1] ? doubleColonParts[1].split(':') : [];
    if (left.length + right.length >= 8) return false;
    return [...left, ...right].every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
  }
  const groups = value.split(':');
  return groups.length === 8 && groups.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g));
}

export function parseCustomDns(text: string): { ok: true; servers: string[] } | { ok: false; error: string } {
  const parts = text
    .split(/[,\s\n\t]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return { ok: false, error: 'Enter at least one DNS server address.' };
  }
  if (parts.length > 4) {
    return { ok: false, error: 'Use at most four DNS servers.' };
  }
  for (const part of parts) {
    if (part.startsWith('http') || part.startsWith('tls://') || part.includes('/')) {
      return {
        ok: false,
        error: 'Encrypted DNS (DoH/DoT) is not supported in this build. Enter an IPv4 or IPv6 address.',
      };
    }
    if (!isIpv4(part) && !isIpv6(part)) {
      return { ok: false, error: `“${part}” is not a valid IPv4 or IPv6 address.` };
    }
  }
  return { ok: true, servers: Array.from(new Set(parts)) };
}

export function resolveDnsPolicy(preferences: PrivacyPreferences): ResolvedDns {
  if (preferences.dnsMode === DnsMode.CUSTOM) {
    const valid = preferences.customDnsServers.filter((s) => isIpv4(s) || isIpv6(s));
    return {
      servers: valid,
      providerLabel: valid.length === 0 ? 'Custom DNS (invalid)' : 'Custom DNS',
      filtering: false,
      adBlockingActive: false,
      conflict: preferences.adBlocking && valid.length > 0,
      custom: true,
    };
  }

  const chosen =
    preferences.dnsMode === DnsMode.PROVIDER
      ? dnsProviderById(preferences.dnsProviderId)
      : preferences.adBlocking
        ? ADGUARD_DNS
        : null;

  if (!chosen) {
    return {
      servers: [],
      providerLabel: 'Automatic · VPN server DNS',
      filtering: false,
      adBlockingActive: false,
      conflict: false,
      custom: false,
    };
  }

  const blocksAds = Boolean(chosen.blocksAds);
  return {
    servers: chosen.servers,
    providerLabel: `${chosen.provider} · ${chosen.profile}`,
    filtering: blocksAds,
    adBlockingActive: preferences.adBlocking && blocksAds,
    conflict: preferences.adBlocking && !blocksAds,
    custom: false,
  };
}
