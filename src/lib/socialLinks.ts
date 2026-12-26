import { SocialPlatform } from '../types/models';

const ALLOWED_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  't.me',
  'telegram.me',
  'wa.me',
  'chat.whatsapp.com',
  'whatsapp.com',
  'www.whatsapp.com',
]);

export function isSafeSocialUrl(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const uri = new URL(raw);
    if (uri.protocol !== 'https:') return false;
    if (uri.username || uri.password) return false;
    return ALLOWED_HOSTS.has(uri.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function validatedWhatsAppUrl(raw: string): string | null {
  const value = raw.trim();
  if (!isSafeSocialUrl(value)) return null;
  const uri = new URL(value);
  const path = uri.pathname;
  const host = uri.hostname.toLowerCase();
  if (host === 'wa.me') return /^\/[0-9]{6,15}$/.test(path) ? value : null;
  if (host === 'chat.whatsapp.com') return /^\/[A-Za-z0-9_-]{10,}$/.test(path) ? value : null;
  if (host === 'whatsapp.com' || host === 'www.whatsapp.com') {
    return /^\/channel\/[A-Za-z0-9_-]{10,}$/.test(path) ? value : null;
  }
  return null;
}

export const SOCIAL_LINKS: SocialPlatform[] = [
  {
    id: 'facebook',
    label: 'Facebook',
    brandColor: '#1877F2',
    url: 'https://facebook.com/rewire.page',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    brandColor: '#FF0033',
    url: 'https://www.youtube.com/@tahmidxtech',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    brandColor: '#29A9EB',
    url: 'https://t.me/rewirevpn',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    brandColor: '#25D366',
    url: validatedWhatsAppUrl('https://wa.me/8801811151919'),
  },
];
