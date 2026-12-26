import React from 'react';
import { Power } from 'lucide-react';
import { ConnectionStatus } from '../types/models';

export const ConnectionHero: React.FC<{
  status: ConnectionStatus;
  title: string;
  supporting: string;
  enabled: boolean;
  diameter?: number;
  onClick: () => void;
}> = ({ status, title, supporting, enabled, diameter = 204, onClick }) => {
  const discSize = Math.round(diameter * 0.64);
  const radius = diameter / 2;
  const center = radius;

  const isConnected = status === ConnectionStatus.Connected;
  const isConnecting = status === ConnectionStatus.Connecting;
  const isError = status === ConnectionStatus.Error;

  const ringStrokeColor = isConnected
    ? 'rgba(200, 255, 0, 0.72)'
    : isError
      ? 'var(--error)'
      : 'var(--outline)';

  const ticks = Array.from({ length: 60 }, (_, index) => {
    const angle = ((index * 6 - 90) * Math.PI) / 180;
    const major = index % 5 === 0;
    const inner = radius * (major ? 0.835 : 0.875);
    const outer = radius * 0.918;
    return {
      index,
      major,
      x1: center + Math.cos(angle) * inner,
      y1: center + Math.sin(angle) * inner,
      x2: center + Math.cos(angle) * outer,
      y2: center + Math.sin(angle) * outer,
    };
  });

  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      aria-label={`${title}. ${supporting}`}
      style={{ width: diameter, height: diameter }}
      className={`relative rounded-full flex items-center justify-center transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-fill)] ${
        enabled ? 'active:scale-[0.955]' : 'opacity-55 cursor-not-allowed'
      }`}
    >
      <svg
        width={diameter}
        height={diameter}
        viewBox={`0 0 ${diameter} ${diameter}`}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        {/* Outer hairline bezel */}
        <circle
          cx={center}
          cy={center}
          r={radius * 0.955}
          fill="none"
          stroke="var(--outline-variant)"
          strokeOpacity="0.55"
          strokeWidth="1"
        />

        {/* 60 balanced radial tick marks */}
        {ticks.map((t) => (
          <line
            key={t.index}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke="var(--fg-secondary)"
            strokeOpacity={isConnected ? 0.48 : 0.28}
            strokeWidth={t.major ? 1.4 : 0.75}
            strokeLinecap="round"
          />
        ))}

        {/* Mid graphite ring */}
        <circle
          cx={center}
          cy={center}
          r={radius * 0.735}
          fill="none"
          stroke="var(--outline-variant)"
          strokeOpacity="0.85"
          strokeWidth="1"
        />

        {/* Selective state ring */}
        <circle
          cx={center}
          cy={center}
          r={radius * 0.705}
          fill="none"
          stroke={ringStrokeColor}
          strokeOpacity={isConnected ? 0.85 : isError ? 0.75 : 0.55}
          strokeWidth="1.5"
          className="transition-all duration-200"
        />
      </svg>

      {/* Center circular power disc */}
      <div
        style={{
          width: discSize,
          height: discSize,
          backgroundColor: isConnected ? 'var(--accent-fill)' : undefined,
          color: isConnected
            ? 'var(--accent-on-fill)'
            : isError
              ? 'var(--error)'
              : 'var(--fg-primary)',
        }}
        className={`relative rounded-full flex items-center justify-center transition-colors duration-200 ${
          isConnected
            ? 'border border-white/40 shadow-[0_7px_24px_rgba(200,255,0,0.22)]'
            : 'rewire-glass-strong'
        }`}
      >
        {isConnecting ? (
          <span
            className="rounded-full border-[2.6px] border-[var(--outline-variant)]/50 border-t-[var(--accent-content)] animate-spin"
            style={{ width: discSize * 0.28, height: discSize * 0.28 }}
          />
        ) : (
          <Power size={Math.round(discSize * 0.36)} strokeWidth={2.1} />
        )}
      </div>
    </button>
  );
};
