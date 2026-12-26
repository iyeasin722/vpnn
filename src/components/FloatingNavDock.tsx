import React from 'react';
import { BarChart2, Globe, Home, Settings } from 'lucide-react';
import { AppDestination } from '../types/models';

const NAV_ITEMS: Array<{
  id: AppDestination;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
}> = [
  { id: AppDestination.Home, label: 'Home', icon: Home },
  { id: AppDestination.Locations, label: 'Locations', icon: Globe },
  { id: AppDestination.Insights, label: 'Insights', icon: BarChart2 },
  { id: AppDestination.Settings, label: 'Settings', icon: Settings },
];

export const FloatingNavDock: React.FC<{
  selected: AppDestination;
  onSelect: (dest: AppDestination) => void;
}> = ({ selected, onSelect }) => (
  <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-2">
    <nav
      aria-label="Primary navigation"
      className="rewire-dock w-[296px] h-[58px] rounded-[28px] px-1.5 py-1 flex items-center"
    >
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const active = id === selected;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(id)}
            className="flex-1 h-full rounded-[22px] flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-fill)]"
          >
            <Icon
              size={19}
              className="transition-colors duration-150"
              style={{
                color: active ? 'var(--accent-content)' : 'var(--fg-secondary)',
              }}
            />
            <span
              className="w-[3.5px] h-[3.5px] rounded-full transition-opacity duration-150"
              style={{
                backgroundColor: 'var(--accent-fill)',
                opacity: active ? 1 : 0,
              }}
            />
            <span
              className={`text-[10.5px] leading-none transition-colors duration-150 whitespace-nowrap ${
                active
                  ? 'font-semibold text-[var(--fg-primary)]'
                  : 'font-medium text-[var(--fg-secondary)]'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  </div>
);
