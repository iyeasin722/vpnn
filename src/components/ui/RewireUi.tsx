import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Info, Search, X } from 'lucide-react';
import { CountryFlagIcon } from '../CountryFlagIcon';
import { SOCIAL_LINKS } from '../../lib/socialLinks';
import { SocialPlatform } from '../../types/models';

export const BrandLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 28,
  className = '',
}) => (
  <div
    className={`rounded-full overflow-hidden bg-[#101010] shrink-0 flex items-center justify-center ${className}`}
    style={{ width: size, height: size }}
  >
    <img
      src="/assets/ic_home_brand.png"
      alt="Black VPN"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover"
      onError={(e) => {
        const el = e.currentTarget;
        el.style.display = 'none';
      }}
    />
  </div>
);

export const CountryFlagBadge: React.FC<{
  code: string;
  countryName: string;
  size?: number;
}> = ({ code, countryName, size = 30 }) => (
  <CountryFlagIcon code={code} countryName={countryName} size={size} />
);

export const RewireSectionLabel: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`text-[11px] font-medium uppercase tracking-[0.11em] text-[var(--fg-secondary)] pl-1 pt-5 pb-1.5 ${className}`}
  >
    {children}
  </div>
);

export const RewireDivider: React.FC<{ startInset?: number; className?: string }> = ({
  startInset = 0,
  className = '',
}) => (
  <div
    className={`h-px bg-[var(--outline-variant)]/55 ${className}`}
    style={{ marginLeft: startInset }}
  />
);

export const RewireSwitch: React.FC<{
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
}> = ({ checked, onChange, disabled = false, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      if (!disabled && onChange) onChange(!checked);
    }}
    className={`relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-full border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-fill)] ${
      checked
        ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)]'
        : 'bg-[var(--bg-surface-variant)] border-[var(--outline)]/55'
    } ${disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
  >
    <span
      className={`inline-block rounded-full transition-transform duration-150 ${
        checked
          ? 'h-[22px] w-[22px] translate-x-[23px] bg-[var(--accent-on-fill)]'
          : 'h-[16px] w-[16px] translate-x-[6px] bg-[var(--fg-secondary)]'
      }`}
    />
  </button>
);

export const RewireChip: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
}> = ({ label, selected, onClick, disabled = false, className = '', fullWidth = false }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`px-3.5 py-2 rounded-[12px] text-[13px] font-medium whitespace-nowrap transition-colors duration-150 border ${
      fullWidth ? 'w-full justify-center' : ''
    } inline-flex items-center ${
      selected
        ? 'bg-[var(--bg-surface)] text-[var(--fg-primary)] border-[var(--accent-fill)] font-semibold'
        : 'bg-transparent text-[var(--fg-secondary)] border-[var(--outline-variant)]/75 hover:text-[var(--fg-primary)]'
    } ${disabled ? 'opacity-45' : ''} ${className}`}
  >
    {label}
  </button>
);

export const RewirePrimaryButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
}> = ({ children, onClick, disabled = false, className = '', type = 'button' }) => (
  <button
    type={type}
    disabled={disabled}
    onClick={onClick}
    className={`min-h-[48px] px-5 py-2.5 rounded-[14px] text-[14px] font-semibold bg-[var(--accent-fill)] text-[var(--accent-on-fill)] hover:bg-[var(--accent-pressed)] active:scale-[0.985] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap ${
      disabled ? 'opacity-35 cursor-not-allowed' : ''
    } ${className}`}
  >
    {children}
  </button>
);

export const RewireOutlinedButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}> = ({ children, onClick, disabled = false, className = '' }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`min-h-[46px] px-4 py-2 rounded-[14px] text-[14px] font-semibold border border-[var(--outline-variant)] text-[var(--fg-primary)] hover:bg-[var(--bg-surface-variant)]/60 active:scale-[0.985] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap ${
      disabled ? 'opacity-45 cursor-not-allowed' : ''
    } ${className}`}
  >
    {children}
  </button>
);

export const RewireSearchField: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}> = ({ value, onChange, placeholder, className = '' }) => (
  <div className={`relative flex items-center ${className}`}>
    <Search
      size={18}
      className="absolute left-3.5 text-[var(--fg-secondary)] pointer-events-none"
    />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full h-[46px] pl-10 pr-16 rounded-[14px] bg-transparent border border-[var(--outline-variant)]/85 text-[15px] text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:outline-none focus:border-[var(--accent-content)] transition-colors"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="absolute right-3 text-[12px] font-semibold text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] px-1.5 py-1"
      >
        Clear
      </button>
    )}
  </div>
);

export const RewireSettingRow: React.FC<{
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  subtitleColor?: string;
  status?: string;
  statusColor?: string;
  onClick?: () => void;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  disabled?: boolean;
  compact?: boolean;
}> = ({
  icon,
  title,
  subtitle,
  subtitleColor,
  status,
  statusColor,
  onClick,
  trailing,
  showChevron,
  disabled = false,
  compact = false,
}) => {
  const shouldShowChevron = showChevron ?? Boolean(onClick);
  const content = (
    <div
      className={`w-full flex items-center gap-3.5 text-left ${
        compact ? 'min-h-[48px] py-2' : 'min-h-[56px] py-2.5'
      } ${onClick ? 'px-1 -mx-1 rounded-[12px] hover:bg-[var(--bg-surface-variant)]/40 transition-colors' : ''}`}
    >
      {icon && (
        <span className="shrink-0 text-[var(--fg-secondary)] flex items-center justify-center w-5 h-5">
          {icon}
        </span>
      )}
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span
          className={`${compact ? 'text-[14px]' : 'text-[15.5px]'} font-medium text-[var(--fg-primary)] truncate ${
            disabled ? 'opacity-45' : ''
          }`}
        >
          {title}
        </span>
        {subtitle && (
          <span
            className="text-[12.5px] leading-[1.35] line-clamp-2"
            style={{ color: subtitleColor ?? 'var(--fg-secondary)' }}
          >
            {subtitle}
          </span>
        )}
      </div>
      {trailing ? (
        <div className="shrink-0">{trailing}</div>
      ) : (
        (status || shouldShowChevron) && (
          <div className="shrink-0 flex items-center gap-1.5">
            {status && (
              <span
                className="text-[12.5px] font-medium whitespace-nowrap tabular-nums"
                style={{ color: statusColor ?? 'var(--fg-secondary)' }}
              >
                {status}
              </span>
            )}
            {shouldShowChevron && (
              <ChevronRight size={17} className="text-[var(--fg-secondary)] shrink-0" />
            )}
          </div>
        )
      )}
    </div>
  );

  if (onClick && !trailing) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-fill)] rounded-[12px]"
      >
        {content}
      </button>
    );
  }
  return <div onClick={onClick && !disabled ? onClick : undefined}>{content}</div>;
};

export const RewirePageHeader: React.FC<{
  title: string;
  subtitle?: string;
  onBack?: () => void;
  trailing?: React.ReactNode;
}> = ({ title, subtitle, onBack, trailing }) => (
  <div className="flex items-center gap-2 py-2">
    {onBack && (
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[var(--fg-primary)] hover:bg-[var(--bg-surface-variant)]/70 transition-colors shrink-0"
      >
        <ChevronLeft size={24} />
      </button>
    )}
    <div className="flex-1 min-w-0">
      <h1 className="text-[21px] font-semibold tracking-[-0.01em] text-[var(--fg-primary)] truncate">
        {title}
      </h1>
      {subtitle && (
        <p className="text-[12.5px] text-[var(--fg-secondary)] truncate">{subtitle}</p>
      )}
    </div>
    {trailing}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="w-full py-10 px-4 flex flex-col items-center text-center gap-2">
    <Info size={26} className="text-[var(--fg-secondary)] mb-1" />
    <h3 className="text-[16px] font-semibold text-[var(--fg-primary)]">{title}</h3>
    <p className="text-[13.5px] text-[var(--fg-secondary)] max-w-[360px] leading-[1.45]">
      {description}
    </p>
    {actionLabel && onAction && (
      <div className="mt-2">
        <RewireOutlinedButton onClick={onAction}>{actionLabel}</RewireOutlinedButton>
      </div>
    )}
  </div>
);

export const RewireGlassDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  confirmButton?: React.ReactNode;
  dismissButton?: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, confirmButton, dismissButton, maxWidth = 'max-w-[460px]' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`rewire-dialog w-full ${maxWidth} rounded-[28px] p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold text-[var(--fg-primary)]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--fg-secondary)] hover:bg-[var(--bg-surface-variant)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div>{children}</div>
        {(dismissButton || confirmButton) && (
          <div className="flex items-center justify-end gap-2 pt-1">
            {dismissButton}
            {confirmButton}
          </div>
        )}
      </div>
    </div>
  );
};

const SocialSvg: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
          <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V22h3.4z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
          <path d="M21.4 4.6a1 1 0 0 0-1.1-.1L3.3 11.2a.8.8 0 0 0 .1 1.5l4.4 1.4 1.7 5.2a.6.6 0 0 0 1 .2l2.4-2.3 4.3 3.1a.9.9 0 0 0 1.4-.5l3.1-14a1 1 0 0 0-.3-1.2zm-4.2 3.8-7.4 6.6-.3 2.7-1.1-3.5 8.8-5.8z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
          <path d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.3 4.7 4.9-1.3A10 10 0 1 0 12 2zm5.6 14.1c-.2.7-1.4 1.3-1.9 1.4-.5.1-1.1.1-1.8-.1a16 16 0 0 1-1.6-.6c-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.4.5-.3.4c-.1.1-.2.3-.1.5.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-.9c.2-.2.3-.2.6-.1l1.8.8c.2.1.4.2.4.3.1.2.1.7-.1 1.4z" />
        </svg>
      );
    default:
      return null;
  }
};

export const SocialLinksRow: React.FC<{
  onOpen?: (platform: SocialPlatform) => void;
}> = ({ onOpen }) => (
  <div className="grid grid-cols-4 gap-2 w-full">
    {SOCIAL_LINKS.map((platform) => {
      const enabled = Boolean(platform.url);
      return (
        <a
          key={platform.id}
          href={platform.url ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!enabled}
          onClick={(e) => {
            if (!enabled) {
              e.preventDefault();
              return;
            }
            if (onOpen) onOpen(platform);
          }}
          className={`flex flex-col items-center gap-1.5 rounded-[14px] py-0.5 transition-opacity ${
            enabled ? 'opacity-100' : 'opacity-40 pointer-events-none'
          }`}
        >
          <div className="w-full h-12 rounded-[14px] bg-[var(--bg-surface-variant)] hover:bg-[var(--bg-surface-highest)] transition-colors flex items-center justify-center text-[var(--fg-secondary)]">
            <SocialSvg id={platform.id} />
          </div>
          <span className="text-[11px] font-medium text-[var(--fg-secondary)] truncate">
            {platform.label}
          </span>
        </a>
      );
    })}
  </div>
);
