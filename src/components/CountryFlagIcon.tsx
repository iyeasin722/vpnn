import React from 'react';
import { countryFlagEmoji } from '../lib/countryFlags';

/**
 * Crisp inline SVG flags (3:2 viewBox inside a circular/rounded badge) for
 * common VPN gateway locations so flags render consistently on Windows,
 * Linux, macOS, and mobile browsers where emoji fonts vary.
 */
function renderFlagSvg(code: string): React.ReactNode | null {
  switch (code) {
    case 'US':
      return (
        <>
          <rect width="30" height="20" fill="#B22234" />
          <path d="M0 3.08h30M0 6.15h30M0 9.23h30M0 12.31h30M0 15.38h30M0 18.46h30" stroke="#fff" strokeWidth="1.54" />
          <rect width="12" height="10.77" fill="#3C3B6E" />
          <g fill="#fff">
            <circle cx="2.4" cy="2.2" r="0.65" />
            <circle cx="6" cy="2.2" r="0.65" />
            <circle cx="9.6" cy="2.2" r="0.65" />
            <circle cx="4.2" cy="4.3" r="0.65" />
            <circle cx="7.8" cy="4.3" r="0.65" />
            <circle cx="2.4" cy="6.4" r="0.65" />
            <circle cx="6" cy="6.4" r="0.65" />
            <circle cx="9.6" cy="6.4" r="0.65" />
            <circle cx="4.2" cy="8.5" r="0.65" />
            <circle cx="7.8" cy="8.5" r="0.65" />
          </g>
        </>
      );
    case 'GB':
      return (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="2" />
          <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
          <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.6" />
        </>
      );
    case 'DE':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#111111" />
          <rect width="30" height="6.67" y="6.67" fill="#DD0000" />
          <rect width="30" height="6.67" y="13.33" fill="#FFCE00" />
        </>
      );
    case 'NL':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#AE1C28" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#21468B" />
        </>
      );
    case 'FR':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#002395" />
          <rect width="10" height="20" x="10" fill="#FFFFFF" />
          <rect width="10" height="20" x="20" fill="#ED2939" />
        </>
      );
    case 'IT':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#009246" />
          <rect width="10" height="20" x="10" fill="#FFFFFF" />
          <rect width="10" height="20" x="20" fill="#CE2B37" />
        </>
      );
    case 'IE':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#169B62" />
          <rect width="10" height="20" x="10" fill="#FFFFFF" />
          <rect width="10" height="20" x="20" fill="#FF883E" />
        </>
      );
    case 'BE':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#111111" />
          <rect width="10" height="20" x="10" fill="#FDDA24" />
          <rect width="10" height="20" x="20" fill="#EF3340" />
        </>
      );
    case 'RO':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#002B7F" />
          <rect width="10" height="20" x="10" fill="#FCD116" />
          <rect width="10" height="20" x="20" fill="#CE1126" />
        </>
      );
    case 'ES':
      return (
        <>
          <rect width="30" height="5" y="0" fill="#AA151B" />
          <rect width="30" height="10" y="5" fill="#F1BF00" />
          <rect width="30" height="5" y="15" fill="#AA151B" />
        </>
      );
    case 'AT':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#ED2939" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#ED2939" />
        </>
      );
    case 'PL':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#FFFFFF" />
          <rect width="30" height="10" y="10" fill="#DC143C" />
        </>
      );
    case 'UA':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#0057B7" />
          <rect width="30" height="10" y="10" fill="#FFD700" />
        </>
      );
    case 'CZ':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#FFFFFF" />
          <rect width="30" height="10" y="10" fill="#D7141A" />
          <polygon points="0,0 14,10 0,20" fill="#11457E" />
        </>
      );
    case 'HU':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#CD2A3E" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#436F4D" />
        </>
      );
    case 'BG':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="6.67" fill="#00966E" />
          <rect width="30" height="6.67" y="13.33" fill="#D62612" />
        </>
      );
    case 'LU':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#ED2939" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#00A1DE" />
        </>
      );
    case 'CH':
      return (
        <>
          <rect width="30" height="20" fill="#D52B1E" />
          <rect x="13" y="4" width="4" height="12" fill="#FFFFFF" />
          <rect x="9" y="8" width="12" height="4" fill="#FFFFFF" />
        </>
      );
    case 'SE':
      return (
        <>
          <rect width="30" height="20" fill="#006AA7" />
          <rect x="9" y="0" width="4" height="20" fill="#FECC00" />
          <rect x="0" y="8" width="30" height="4" fill="#FECC00" />
        </>
      );
    case 'FI':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect x="9" y="0" width="4" height="20" fill="#003580" />
          <rect x="0" y="8" width="30" height="4" fill="#003580" />
        </>
      );
    case 'DK':
      return (
        <>
          <rect width="30" height="20" fill="#C60C30" />
          <rect x="9.5" y="0" width="3.5" height="20" fill="#FFFFFF" />
          <rect x="0" y="8.25" width="30" height="3.5" fill="#FFFFFF" />
        </>
      );
    case 'NO':
      return (
        <>
          <rect width="30" height="20" fill="#BA0C2F" />
          <rect x="8.5" y="0" width="5" height="20" fill="#FFFFFF" />
          <rect x="0" y="7.5" width="30" height="5" fill="#FFFFFF" />
          <rect x="9.75" y="0" width="2.5" height="20" fill="#00205B" />
          <rect x="0" y="8.75" width="30" height="2.5" fill="#00205B" />
        </>
      );
    case 'IS':
      return (
        <>
          <rect width="30" height="20" fill="#02529C" />
          <rect x="8.5" y="0" width="5" height="20" fill="#FFFFFF" />
          <rect x="0" y="7.5" width="30" height="5" fill="#FFFFFF" />
          <rect x="9.75" y="0" width="2.5" height="20" fill="#DC1E35" />
          <rect x="0" y="8.75" width="30" height="2.5" fill="#DC1E35" />
        </>
      );
    case 'CA':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect width="7" height="20" x="0" fill="#FF0000" />
          <rect width="7" height="20" x="23" fill="#FF0000" />
          <path d="M15 4.2l1.1 2.7 2.4-.9-1.1 2.8 2.4 1.1-2.6 1.5.5 2.1-2-.4V16h-1.4v-2.9l-2 .4.5-2.1-2.6-1.5 2.4-1.1-1.1-2.8 2.4.9z" fill="#FF0000" />
        </>
      );
    case 'JP':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <circle cx="15" cy="10" r="5.5" fill="#BC002D" />
        </>
      );
    case 'BD':
      return (
        <>
          <rect width="30" height="20" fill="#006A4E" />
          <circle cx="13.2" cy="10" r="5.5" fill="#F42A41" />
        </>
      );
    case 'SG':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#EF3340" />
          <rect width="30" height="10" y="10" fill="#FFFFFF" />
          <circle cx="7" cy="5" r="3.2" fill="#FFFFFF" />
          <circle cx="8.2" cy="5" r="2.7" fill="#EF3340" />
        </>
      );
    case 'ID':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#CE1126" />
          <rect width="30" height="10" y="10" fill="#FFFFFF" />
        </>
      );
    case 'IN':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#FF9933" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#138808" />
          <circle cx="15" cy="10" r="2.2" fill="none" stroke="#000080" strokeWidth="0.9" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <circle cx="15" cy="10" r="5" fill="#CD2E3A" />
          <path d="M10 10a5 5 0 0 0 10 0z" fill="#0047A0" />
        </>
      );
    case 'TR':
      return (
        <>
          <rect width="30" height="20" fill="#E30A17" />
          <circle cx="12.5" cy="10" r="5" fill="#FFFFFF" />
          <circle cx="13.9" cy="10" r="4" fill="#E30A17" />
          <polygon points="18.2,10 20.6,9.2 19.1,11.2 19.1,8.8 20.6,10.8" fill="#FFFFFF" />
        </>
      );
    case 'AE':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#00732F" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#111111" />
          <rect width="7.5" height="20" x="0" fill="#FF0000" />
        </>
      );
    case 'TH':
      return (
        <>
          <rect width="30" height="20" fill="#A51931" />
          <rect width="30" height="13.4" y="3.3" fill="#F4F5F8" />
          <rect width="30" height="6.6" y="6.7" fill="#2D2A4A" />
        </>
      );
    case 'VN':
      return (
        <>
          <rect width="30" height="20" fill="#DA251D" />
          <polygon points="15,4.5 16.5,9.2 21.4,9.2 17.4,12 18.9,16.6 15,13.7 11.1,16.6 12.6,12 8.6,9.2 13.5,9.2" fill="#FFFF00" />
        </>
      );
    case 'BR':
      return (
        <>
          <rect width="30" height="20" fill="#009B3A" />
          <polygon points="15,2.5 26.5,10 15,17.5 3.5,10" fill="#FEDF00" />
          <circle cx="15" cy="10" r="4.2" fill="#002776" />
        </>
      );
    case 'AU':
      return (
        <>
          <rect width="30" height="20" fill="#00008B" />
          <path d="M0 0L14 10M14 0L0 10" stroke="#fff" strokeWidth="2.2" />
          <path d="M7 0v10M0 5h14" stroke="#fff" strokeWidth="3.2" />
          <path d="M7 0v10M0 5h14" stroke="#FF0000" strokeWidth="1.6" />
          <circle cx="22.5" cy="6" r="1.1" fill="#fff" />
          <circle cx="25" cy="10" r="1.1" fill="#fff" />
          <circle cx="21" cy="12" r="1.1" fill="#fff" />
          <circle cx="22.5" cy="15.5" r="1.1" fill="#fff" />
          <circle cx="7" cy="15" r="1.7" fill="#fff" />
        </>
      );
    case 'NZ':
      return (
        <>
          <rect width="30" height="20" fill="#00247D" />
          <path d="M0 0L14 10M14 0L0 10" stroke="#fff" strokeWidth="2.2" />
          <path d="M7 0v10M0 5h14" stroke="#fff" strokeWidth="3.2" />
          <path d="M7 0v10M0 5h14" stroke="#CC142B" strokeWidth="1.6" />
          <circle cx="23" cy="5.5" r="1.2" fill="#CC142B" stroke="#fff" strokeWidth="0.4" />
          <circle cx="25.5" cy="9.5" r="1.2" fill="#CC142B" stroke="#fff" strokeWidth="0.4" />
          <circle cx="20.5" cy="10" r="1.2" fill="#CC142B" stroke="#fff" strokeWidth="0.4" />
          <circle cx="23" cy="15" r="1.4" fill="#CC142B" stroke="#fff" strokeWidth="0.4" />
        </>
      );
    case 'HK':
      return (
        <>
          <rect width="30" height="20" fill="#DE2910" />
          <circle cx="15" cy="10" r="4.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray="3.2 2.4" />
          <circle cx="15" cy="10" r="1.3" fill="#FFFFFF" />
        </>
      );
    case 'TW':
      return (
        <>
          <rect width="30" height="20" fill="#FE0000" />
          <rect width="15" height="10" fill="#000095" />
          <circle cx="7.5" cy="5" r="2.7" fill="#FFFFFF" />
        </>
      );
    case 'MX':
      return (
        <>
          <rect width="10" height="20" x="0" fill="#006847" />
          <rect width="10" height="20" x="10" fill="#FFFFFF" />
          <rect width="10" height="20" x="20" fill="#CE1126" />
          <circle cx="15" cy="10" r="2" fill="#8C5A2B" />
        </>
      );
    case 'AR':
      return (
        <>
          <rect width="30" height="6.67" y="0" fill="#74ACDF" />
          <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
          <rect width="30" height="6.67" y="13.33" fill="#74ACDF" />
          <circle cx="15" cy="10" r="2.2" fill="#F6B40E" />
        </>
      );
    case 'IL':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect width="30" height="2.6" y="2.2" fill="#0038B8" />
          <rect width="30" height="2.6" y="15.2" fill="#0038B8" />
          <polygon points="15,6.4 18.2,12 11.8,12" fill="none" stroke="#0038B8" strokeWidth="1" />
          <polygon points="15,13.6 18.2,8 11.8,8" fill="none" stroke="#0038B8" strokeWidth="1" />
        </>
      );
    case 'ZA':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#E03C31" />
          <rect width="30" height="10" y="10" fill="#001489" />
          <path d="M0 0L14 10L0 20H4L16.5 11.8H30V8.2H16.5L4 0Z" fill="#007749" />
          <polygon points="0,3.2 9.5,10 0,16.8" fill="#000000" />
        </>
      );
    case 'PT':
      return (
        <>
          <rect width="12" height="20" x="0" fill="#006600" />
          <rect width="18" height="20" x="12" fill="#FF0000" />
          <circle cx="12" cy="10" r="3.4" fill="#FFCC00" />
        </>
      );
    case 'MY':
      return (
        <>
          <rect width="30" height="20" fill="#CC0001" />
          <path d="M0 2.8h30M0 5.7h30M0 8.6h30M0 11.4h30M0 14.3h30M0 17.1h30" stroke="#fff" strokeWidth="1.4" />
          <rect width="14" height="10.8" fill="#010066" />
          <circle cx="6.2" cy="5.4" r="2.9" fill="#FFCC00" />
          <circle cx="7.2" cy="5.4" r="2.3" fill="#010066" />
        </>
      );
    case 'PH':
      return (
        <>
          <rect width="30" height="10" y="0" fill="#0038A8" />
          <rect width="30" height="10" y="10" fill="#CE1126" />
          <polygon points="0,0 13,10 0,20" fill="#FFFFFF" />
          <circle cx="4.5" cy="10" r="1.9" fill="#FCD116" />
        </>
      );
    default:
      return null;
  }
}

export const CountryFlagIcon: React.FC<{
  code: string;
  countryName: string;
  size?: number;
}> = ({ code, countryName, size = 30 }) => {
  const normalized = (code || '').trim().toUpperCase();
  const svgContent = renderFlagSvg(normalized);
  const emoji = !svgContent ? countryFlagEmoji(normalized) : null;

  return (
    <div
      className="shrink-0 rounded-full overflow-hidden flex items-center justify-center bg-[var(--bg-surface-variant)] border border-[var(--outline-variant)]/70"
      style={{ width: size, height: size }}
      aria-label={countryName}
      title={countryName}
    >
      {svgContent ? (
        <svg
          viewBox="0 0 30 20"
          className="w-full h-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {svgContent}
        </svg>
      ) : emoji ? (
        <span style={{ fontSize: size * 0.62, lineHeight: 1 }} aria-hidden="true">
          {emoji}
        </span>
      ) : normalized && normalized !== 'ZZ' && /^[A-Z]{2,3}$/.test(normalized) ? (
        <span
          className="font-semibold tracking-wider text-[var(--fg-secondary)] uppercase leading-none"
          style={{ fontSize: Math.max(8, size * 0.3) }}
          aria-hidden="true"
        >
          {normalized}
        </span>
      ) : (
        <svg
          viewBox="0 0 24 24"
          className="text-[var(--fg-secondary)]"
          style={{ width: size * 0.56, height: size * 0.56 }}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </svg>
      )}
    </div>
  );
};
