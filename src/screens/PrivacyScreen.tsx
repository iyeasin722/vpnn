import React, { useMemo, useState } from 'react';
import { Check, GitBranch, Globe, Lock, Plus, Shield } from 'lucide-react';
import {
  RewireChip,
  RewireDivider,
  RewireGlassDialog,
  RewireOutlinedButton,
  RewirePageHeader,
  RewirePrimaryButton,
  RewireSearchField,
  RewireSectionLabel,
  RewireSettingRow,
  RewireSwitch,
} from '../components/ui/RewireUi';
import {
  ADGUARD_DNS,
  DNS_PROVIDERS,
  parseCustomDns,
  resolveDnsPolicy,
  searchDnsProviders,
} from '../lib/dnsCatalog';
import {
  DnsMode,
  PrivacyPreferences,
  PrivacyRoute,
  SplitMode,
} from '../types/models';

export interface PrivacyScreenProps {
  route: PrivacyRoute;
  privacyPrefs: PrivacyPreferences;
  onUpdatePrivacy: (patch: Partial<PrivacyPreferences>) => void;
  onNavigate: (route: PrivacyRoute) => void;
  onBack: () => void;
}

type DnsFilter = 'ALL' | 'ADS' | 'MALWARE' | 'FAMILY';

export const PrivacyScreen: React.FC<PrivacyScreenProps> = ({
  route,
  privacyPrefs,
  onUpdatePrivacy,
  onNavigate,
  onBack,
}) => {
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);

  // DNS Picker state
  const [dnsTab, setDnsTab] = useState<'BUILTIN' | 'CUSTOM'>(
    privacyPrefs.dnsMode === DnsMode.CUSTOM ? 'CUSTOM' : 'BUILTIN',
  );
  const [dnsQuery, setDnsQuery] = useState('');
  const [dnsFilter, setDnsFilter] = useState<DnsFilter>('ALL');
  const [customDialogOpen, setCustomDialogOpen] = useState(false);
  const [customText, setCustomText] = useState(privacyPrefs.customDnsServers.join('\n'));
  const [customError, setCustomError] = useState<string | null>(null);

  const resolvedDns = useMemo(() => resolveDnsPolicy(privacyPrefs), [privacyPrefs]);

  const filteredProviders = useMemo(() => {
    const bySearch = searchDnsProviders(dnsQuery);
    if (dnsFilter === 'ALL') return bySearch;
    if (dnsFilter === 'ADS') return bySearch.filter((p) => p.blocksAds);
    if (dnsFilter === 'MALWARE') return bySearch.filter((p) => p.blocksMalware);
    return bySearch.filter((p) => p.familyFilter);
  }, [dnsQuery, dnsFilter]);

  const handleToggleAdBlocking = (enabled: boolean) => {
    if (!enabled) {
      onUpdatePrivacy({ adBlocking: false });
      return;
    }
    const candidate = resolveDnsPolicy({ ...privacyPrefs, adBlocking: true });
    if (candidate.conflict) {
      setConflictDialogOpen(true);
    } else {
      onUpdatePrivacy({ adBlocking: true });
    }
  };

  const handleSaveCustomDns = () => {
    const parsed = parseCustomDns(customText);
    if (!parsed.ok) {
      setCustomError(parsed.error);
      return;
    }
    setCustomError(null);
    onUpdatePrivacy({
      dnsMode: DnsMode.CUSTOM,
      customDnsServers: parsed.servers,
    });
    setCustomDialogOpen(false);
  };

  // --- DNS PICKER VIEW ---
  if (route === 'DNS') {
    return (
      <div className="w-full max-w-[780px] mx-auto px-5 pt-4 pb-16 flex flex-col gap-4">
        <RewirePageHeader
          title="DNS resolver"
          subtitle={resolvedDns.providerLabel}
          onBack={() => onNavigate('MAIN')}
        />

        <div className="rewire-glass rounded-[20px] p-4 flex flex-col gap-1">
          <span className="text-[11px] uppercase tracking-[0.09em] text-[var(--fg-secondary)] font-medium">
            Active DNS
          </span>
          <span className="text-[16px] font-semibold text-[var(--fg-primary)]">
            {resolvedDns.providerLabel}
          </span>
          <span className="text-[12px] font-mono-data text-[var(--fg-secondary)]">
            {resolvedDns.servers.length > 0
              ? resolvedDns.servers.join(' · ')
              : 'Uses resolver pushed by your VPN profile'}
          </span>
        </div>

        {/* Automatic row */}
        <button
          type="button"
          onClick={() => onUpdatePrivacy({ dnsMode: DnsMode.AUTO })}
          className={`w-full rounded-[16px] px-4 py-3 border flex items-center justify-between gap-3 text-left transition-colors ${
            privacyPrefs.dnsMode === DnsMode.AUTO
              ? 'bg-[var(--bg-surface)] border-[var(--accent-fill)]'
              : 'border-[var(--outline-variant)]/75 hover:bg-[var(--bg-surface-variant)]/40'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-[14.5px] font-semibold text-[var(--fg-primary)]">Automatic</span>
            <span className="text-[12px] text-[var(--fg-secondary)]">
              {privacyPrefs.adBlocking ? 'AdGuard DNS (ad blocking enabled)' : 'VPN server DNS'}
            </span>
          </div>
          {privacyPrefs.dnsMode === DnsMode.AUTO && (
            <Check size={18} className="text-[var(--accent-content)] shrink-0" />
          )}
        </button>

        {/* Tabs */}
        <div className="flex items-center gap-6 border-b border-[var(--outline-variant)]/55">
          <button
            type="button"
            onClick={() => setDnsTab('BUILTIN')}
            className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-colors ${
              dnsTab === 'BUILTIN'
                ? 'border-[var(--accent-fill)] text-[var(--fg-primary)]'
                : 'border-transparent text-[var(--fg-secondary)]'
            }`}
          >
            Built-in ({DNS_PROVIDERS.length})
          </button>
          <button
            type="button"
            onClick={() => setDnsTab('CUSTOM')}
            className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-colors ${
              dnsTab === 'CUSTOM'
                ? 'border-[var(--accent-fill)] text-[var(--fg-primary)]'
                : 'border-transparent text-[var(--fg-secondary)]'
            }`}
          >
            Custom
          </button>
        </div>

        {dnsTab === 'BUILTIN' ? (
          <>
            <RewireSearchField
              value={dnsQuery}
              onChange={setDnsQuery}
              placeholder="Search DNS providers"
            />
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'ADS', label: 'Ad blocking' },
                { id: 'MALWARE', label: 'Malware' },
                { id: 'FAMILY', label: 'Family' },
              ].map((f) => (
                <RewireChip
                  key={f.id}
                  label={f.label}
                  selected={dnsFilter === f.id}
                  onClick={() => setDnsFilter(f.id as DnsFilter)}
                />
              ))}
            </div>
            <div className="rewire-glass rounded-[20px] overflow-hidden">
              {filteredProviders.map((provider, idx) => {
                const selected =
                  privacyPrefs.dnsMode === DnsMode.PROVIDER &&
                  privacyPrefs.dnsProviderId === provider.id;
                const tags = [
                  provider.blocksAds ? 'Ads' : null,
                  provider.blocksMalware ? 'Malware' : null,
                  provider.familyFilter ? 'Family' : null,
                ].filter(Boolean);

                return (
                  <div key={provider.id}>
                    {idx > 0 && <RewireDivider startInset={16} />}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePrivacy({
                          dnsMode: DnsMode.PROVIDER,
                          dnsProviderId: provider.id,
                        })
                      }
                      className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                        selected
                          ? 'bg-[var(--accent-fill)]/10'
                          : 'hover:bg-[var(--bg-surface-variant)]/35'
                      }`}
                    >
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-[14.5px] font-semibold text-[var(--fg-primary)]">
                          {provider.provider} · {provider.profile}
                        </span>
                        <span className="text-[11.5px] font-mono-data text-[var(--fg-secondary)] truncate">
                          {provider.servers.slice(0, 2).join(', ')}
                          {tags.length > 0 ? `  ·  ${tags.join(' / ')}` : ''}
                        </span>
                      </div>
                      {selected && (
                        <Check size={18} className="text-[var(--accent-content)] shrink-0" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="rewire-glass rounded-[20px] p-5 flex flex-col gap-3">
            <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
              Enter up to four IPv4 or IPv6 DNS server addresses. Encrypted DNS (DoH/DoT) URLs are not supported in this build.
            </p>
            {privacyPrefs.customDnsServers.length > 0 && (
              <div className="rounded-[12px] border border-[var(--outline-variant)] px-3.5 py-2.5 text-[13px] font-mono-data text-[var(--fg-primary)]">
                {privacyPrefs.customDnsServers.join(', ')}
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <RewirePrimaryButton
                onClick={() => {
                  setCustomText(privacyPrefs.customDnsServers.join('\n'));
                  setCustomError(null);
                  setCustomDialogOpen(true);
                }}
              >
                <Plus size={16} />
                {privacyPrefs.customDnsServers.length > 0 ? 'Edit custom DNS' : 'Add custom DNS'}
              </RewirePrimaryButton>
              {privacyPrefs.dnsMode === DnsMode.CUSTOM && (
                <RewireOutlinedButton onClick={() => onUpdatePrivacy({ dnsMode: DnsMode.AUTO })}>
                  Use automatic
                </RewireOutlinedButton>
              )}
            </div>
          </div>
        )}

        <RewireGlassDialog
          open={customDialogOpen}
          onClose={() => setCustomDialogOpen(false)}
          title="Custom DNS servers"
          dismissButton={
            <button
              type="button"
              onClick={() => setCustomDialogOpen(false)}
              className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
            >
              Cancel
            </button>
          }
          confirmButton={<RewirePrimaryButton onClick={handleSaveCustomDns}>Save</RewirePrimaryButton>}
        >
          <div className="flex flex-col gap-2">
            <textarea
              rows={4}
              value={customText}
              onChange={(e) => {
                setCustomError(null);
                setCustomText(e.target.value);
              }}
              placeholder={'1.1.1.1\n1.0.0.1'}
              className="p-3 rounded-[12px] bg-transparent border border-[var(--outline-variant)] font-mono-data text-[13px] text-[var(--fg-primary)] focus:outline-none focus:border-[var(--accent-content)]"
            />
            {customError ? (
              <p className="text-[12px] text-[var(--error)]">{customError}</p>
            ) : (
              <p className="text-[11.5px] text-[var(--fg-secondary)]">
                Separate addresses with commas, spaces, or new lines (max 4).
              </p>
            )}
          </div>
        </RewireGlassDialog>
      </div>
    );
  }

  // --- SPLIT TUNNELLING VIEW ---
  if (route === 'SPLIT') {
    return (
      <div className="w-full max-w-[780px] mx-auto px-5 pt-4 pb-16 flex flex-col gap-4">
        <RewirePageHeader
          title="Split tunnelling"
          subtitle="Per-app routing preferences"
          onBack={() => onNavigate('MAIN')}
        />

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: SplitMode.ALL, label: 'All apps' },
            { id: SplitMode.EXCLUDE, label: 'Exclude' },
            { id: SplitMode.ONLY, label: 'Only' },
          ].map((mode) => (
            <RewireChip
              key={mode.id}
              label={mode.label}
              selected={privacyPrefs.splitMode === mode.id}
              onClick={() => onUpdatePrivacy({ splitMode: mode.id })}
              fullWidth
            />
          ))}
        </div>

        <div className="rewire-glass rounded-[20px] p-5 flex flex-col gap-2">
          <span className="text-[15px] font-semibold text-[var(--fg-primary)]">
            System app routing unavailable in browser
          </span>
          <p className="text-[13px] text-[var(--fg-secondary)] leading-[1.45]">
            Listing installed device packages and enforcing per-app VPN bypass requires the Android VpnService API. Your selected routing mode (
            {privacyPrefs.splitMode}) is saved locally for reference.
          </p>
          {privacyPrefs.splitPackages.length > 0 && (
            <div className="pt-2 flex justify-end">
              <RewireOutlinedButton onClick={() => onUpdatePrivacy({ splitPackages: [] })}>
                Clear selection
              </RewireOutlinedButton>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MAIN PRIVACY SCREEN ---
  return (
    <div className="w-full max-w-[780px] mx-auto px-5 pt-4 pb-16 flex flex-col gap-2">
      <RewirePageHeader
        title="Privacy & Protection"
        subtitle="DNS filtering, routing, and kill switch"
        onBack={onBack}
      />

      <RewireSectionLabel>Filtering & DNS</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-1 flex flex-col">
        <RewireSettingRow
          icon={<Shield size={18} />}
          title="Ad blocking"
          subtitle={
            resolvedDns.conflict
              ? 'Paused while a non-filtering DNS resolver is selected'
              : privacyPrefs.adBlocking
                ? 'AdGuard DNS filtering enabled'
                : 'Blocks ads and trackers via DNS'
          }
          subtitleColor={resolvedDns.conflict ? 'var(--error)' : undefined}
          trailing={
            <RewireSwitch
              checked={privacyPrefs.adBlocking}
              onChange={handleToggleAdBlocking}
              ariaLabel="Toggle ad blocking"
            />
          }
        />
        <RewireDivider startInset={34} />
        <RewireSettingRow
          icon={<Globe size={18} />}
          title="DNS resolver"
          subtitle={resolvedDns.providerLabel}
          onClick={() => onNavigate('DNS')}
        />
      </div>

      <RewireSectionLabel>Routing</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-1 flex flex-col">
        <RewireSettingRow
          icon={<GitBranch size={18} />}
          title="Split tunnelling"
          subtitle={
            privacyPrefs.splitMode === SplitMode.ALL
              ? 'All apps routed through VPN'
              : privacyPrefs.splitMode === SplitMode.EXCLUDE
                ? `Exclude selected apps (${privacyPrefs.splitPackages.length})`
                : `Only selected apps (${privacyPrefs.splitPackages.length})`
          }
          onClick={() => onNavigate('SPLIT')}
        />
      </div>

      <RewireSectionLabel>Kill switch</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Lock size={18} className="text-[var(--fg-secondary)] shrink-0" />
            <span className="text-[15px] font-medium text-[var(--fg-primary)]">
              System kill switch
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full border border-[var(--outline-variant)] text-[11.5px] font-medium text-[var(--fg-secondary)]">
            Unavailable
          </span>
        </div>
        <p className="text-[12.5px] text-[var(--fg-secondary)] leading-[1.45] pl-[30px]">
          OS-level traffic blocking (Always-on VPN and “Block connections without VPN”) is enforced by Android system settings and is not available inside a web browser.
        </p>
      </div>

      <RewireGlassDialog
        open={conflictDialogOpen}
        onClose={() => setConflictDialogOpen(false)}
        title="DNS conflict"
        dismissButton={
          <button
            type="button"
            onClick={() => {
              setConflictDialogOpen(false);
              onUpdatePrivacy({ adBlocking: true });
            }}
            className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)]"
          >
            Keep my DNS
          </button>
        }
        confirmButton={
          <RewirePrimaryButton
            onClick={() => {
              setConflictDialogOpen(false);
              onUpdatePrivacy({
                adBlocking: true,
                dnsMode: DnsMode.PROVIDER,
                dnsProviderId: ADGUARD_DNS.id,
              });
            }}
          >
            Use AdGuard DNS
          </RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          Your current DNS resolver does not filter ads. Switch to AdGuard DNS to enable ad and tracker blocking, or keep your custom resolver.
        </p>
      </RewireGlassDialog>
    </div>
  );
};
