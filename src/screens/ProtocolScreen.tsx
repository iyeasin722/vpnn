import React, { useEffect, useState } from 'react';
import {
  RewireChip,
  RewireDivider,
  RewireOutlinedButton,
  RewirePageHeader,
  RewirePrimaryButton,
  RewireSectionLabel,
  RewireSwitch,
} from '../components/ui/RewireUi';
import {
  defaultPortFor,
  getProtocolSummaryLabel,
  MAX_PORT,
  MIN_PORT,
  presetsForProtocol,
  validatePort,
} from '../lib/protocol';
import { OpenVpnTransport, ProtocolPreferences, VpnProtocol } from '../types/models';

export interface ProtocolScreenProps {
  protocolPrefs: ProtocolPreferences;
  onSave: (next: ProtocolPreferences) => void;
  onBack: () => void;
}

export const ProtocolScreen: React.FC<ProtocolScreenProps> = ({
  protocolPrefs,
  onSave,
  onBack,
}) => {
  const [draft, setDraft] = useState<ProtocolPreferences>(protocolPrefs);
  const [portText, setPortText] = useState<string>(
    protocolPrefs.customPort !== null ? String(protocolPrefs.customPort) : '',
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraft(protocolPrefs);
    setPortText(protocolPrefs.customPort !== null ? String(protocolPrefs.customPort) : '');
  }, [protocolPrefs]);

  const portValidation = draft.useCustomPort ? validatePort(portText) : null;
  const presets = presetsForProtocol(draft.protocol, draft.openVpnTransport);
  const defaultPort = defaultPortFor(draft.protocol, draft.openVpnTransport);

  const canApply =
    !draft.useCustomPort || (portValidation !== null && portValidation.type === 'Valid');

  const handleApply = () => {
    if (draft.useCustomPort) {
      const checked = validatePort(portText);
      if (checked.type !== 'Valid') {
        setFeedback(
          checked.type === 'Invalid' ? checked.message : `Enter a port (${MIN_PORT}–${MAX_PORT}).`,
        );
        return;
      }
      const next: ProtocolPreferences = { ...draft, customPort: checked.port };
      onSave(next);
      setFeedback(`Saved ${getProtocolSummaryLabel(next)}`);
    } else {
      const next: ProtocolPreferences = { ...draft, customPort: null };
      onSave(next);
      setFeedback(`Saved ${getProtocolSummaryLabel(next)}`);
    }
  };

  const handleReset = () => {
    const defaults: ProtocolPreferences = {
      protocol: VpnProtocol.OPENVPN,
      openVpnTransport: OpenVpnTransport.UDP,
      useCustomPort: false,
      customPort: null,
    };
    setDraft(defaults);
    setPortText('');
    onSave(defaults);
    setFeedback('Reset to default (OpenVPN · UDP · 1194)');
  };

  return (
    <div className="w-full max-w-[760px] mx-auto px-5 pt-4 pb-16 flex flex-col gap-3">
      <RewirePageHeader
        title="Protocol & Port"
        subtitle="Transport override applied in memory"
        onBack={onBack}
      />

      {/* Active summary */}
      <div className="rewire-glass rounded-[20px] p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] uppercase tracking-[0.09em] text-[var(--fg-secondary)] font-medium">
            Active configuration
          </span>
          <span className="text-[17px] font-semibold text-[var(--fg-primary)] tabular-nums">
            {getProtocolSummaryLabel(protocolPrefs)}
          </span>
        </div>
        <span className="px-2.5 py-1 rounded-full border border-[var(--outline-variant)] text-[11.5px] font-medium text-[var(--accent-content)]">
          {protocolPrefs.protocol === VpnProtocol.OPENVPN ? 'Bundled' : 'Pending'}
        </span>
      </div>

      {/* Tunnel protocol cards */}
      <RewireSectionLabel>Tunnel protocol</RewireSectionLabel>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          {
            id: VpnProtocol.OPENVPN,
            title: 'OpenVPN',
            subtitle: 'Supported config parser & transport override',
            badge: 'Bundled',
          },
          {
            id: VpnProtocol.WIREGUARD,
            title: 'WireGuard',
            subtitle: 'Engine not bundled in this release',
            badge: 'Pending',
          },
        ].map((item) => {
          const selected = draft.protocol === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, protocol: item.id }));
              }}
              className={`rounded-[20px] p-4 border text-left flex flex-col gap-2 transition-colors ${
                selected
                  ? 'bg-[var(--bg-surface)] border-[var(--accent-fill)]'
                  : 'rewire-glass border-[var(--outline-variant)]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15.5px] font-semibold text-[var(--fg-primary)]">
                  {item.title}
                </span>
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    selected ? 'border-[var(--accent-fill)]' : 'border-[var(--outline)]'
                  }`}
                >
                  {selected && (
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-fill)]" />
                  )}
                </span>
              </div>
              <span className="text-[12.5px] text-[var(--fg-secondary)] leading-[1.35]">
                {item.subtitle}
              </span>
              <span className="text-[11px] font-medium text-[var(--fg-secondary)]">{item.badge}</span>
            </button>
          );
        })}
      </div>

      {draft.protocol === VpnProtocol.WIREGUARD && (
        <div className="rounded-[16px] border border-[var(--outline)]/55 bg-[var(--bg-surface-variant)]/45 px-4 py-3 text-[12.5px] text-[var(--fg-secondary)] leading-[1.45]">
          WireGuard kernel/userspace engine is not bundled in Black VPN v0.9.0. Selecting WireGuard stores your preference for future builds, while OpenVPN remains active for imported `.ovpn` profiles.
        </div>
      )}

      {/* OpenVPN Transport */}
      {draft.protocol === VpnProtocol.OPENVPN && (
        <>
          <RewireSectionLabel>OpenVPN transport</RewireSectionLabel>
          <div className="grid grid-cols-2 gap-2.5">
            <RewireChip
              label="UDP · 1194"
              selected={draft.openVpnTransport === OpenVpnTransport.UDP}
              onClick={() => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, openVpnTransport: OpenVpnTransport.UDP }));
              }}
              fullWidth
            />
            <RewireChip
              label="TCP · 443"
              selected={draft.openVpnTransport === OpenVpnTransport.TCP}
              onClick={() => {
                setFeedback(null);
                setDraft((prev) => ({ ...prev, openVpnTransport: OpenVpnTransport.TCP }));
              }}
              fullWidth
            />
          </div>
        </>
      )}

      {/* Custom port */}
      <RewireSectionLabel>Port configuration</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[14.5px] font-medium text-[var(--fg-primary)]">
              Use custom port
            </span>
            <span className="text-[12px] text-[var(--fg-secondary)] tabular-nums">
              Default for selection: {defaultPort}
            </span>
          </div>
          <RewireSwitch
            checked={draft.useCustomPort}
            onChange={(useCustomPort) => {
              setFeedback(null);
              setDraft((prev) => ({ ...prev, useCustomPort }));
              if (useCustomPort && !portText) setPortText(String(defaultPort));
            }}
            ariaLabel="Toggle custom port"
          />
        </div>

        {draft.useCustomPort && (
          <>
            <RewireDivider />
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="custom-port-input"
                className="text-[12px] font-medium text-[var(--fg-secondary)]"
              >
                Port ({MIN_PORT}–{MAX_PORT})
              </label>
              <input
                id="custom-port-input"
                type="text"
                inputMode="numeric"
                value={portText}
                onChange={(e) => {
                  setFeedback(null);
                  setPortText(e.target.value);
                }}
                placeholder={String(defaultPort)}
                className="h-[46px] px-3.5 rounded-[12px] bg-transparent border border-[var(--outline-variant)] text-[15px] font-mono-data tabular-nums text-[var(--fg-primary)] focus:outline-none focus:border-[var(--accent-content)]"
              />
              {portValidation?.type === 'Invalid' && (
                <span className="text-[12px] text-[var(--error)]">{portValidation.message}</span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <RewireChip
                  key={preset}
                  label={String(preset)}
                  selected={portText === String(preset)}
                  onClick={() => {
                    setFeedback(null);
                    setPortText(String(preset));
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {feedback && (
        <p className="text-[12.5px] font-medium text-[var(--accent-content)] px-1">{feedback}</p>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <RewireOutlinedButton onClick={handleReset}>Reset</RewireOutlinedButton>
        <RewirePrimaryButton disabled={!canApply} onClick={handleApply}>
          Apply
        </RewirePrimaryButton>
      </div>
    </div>
  );
};
