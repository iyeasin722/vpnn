/**
 * Converts an ISO 3166-1 alpha-2 code into a regional-indicator flag emoji.
 * Returns null for anything that is not exactly two ASCII letters.
 */
export function countryFlagEmoji(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  if (normalized.length !== 2) return null;
  if (!/^[A-Z]{2}$/.test(normalized)) return null;
  const first = String.fromCodePoint(0x1f1e6 + (normalized.charCodeAt(0) - 65));
  const second = String.fromCodePoint(0x1f1e6 + (normalized.charCodeAt(1) - 65));
  return first + second;
}
