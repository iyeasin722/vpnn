import React, { useState } from 'react';
import {
  Globe,
  Info,
  Network,
  Power,
  RefreshCw,
  Shield,
  Sliders,
} from 'lucide-react';
import {
  RewireChip,
  RewireDivider,
  RewireGlassDialog,
  RewireOutlinedButton,
  RewirePageHeader,
  RewirePrimaryButton,
  RewireSectionLabel,
  RewireSettingRow,
  RewireSwitch,
  SocialLinksRow,
} from '../components/ui/RewireUi';
import { getProtocolSummaryLabel } from '../lib/protocol';
import {
  AutoConnectTarget,
  CatalogServer,
  ConnectionStatus,
  ProtocolPreferences,
  ServerPreferences,
  ServerSelectionMode,
  ThemeMode,
  VisualPreferences,
} from '../types/models';

export interface SettingsScreenProps {
  visualPrefs: VisualPreferences;
  protocolPrefs: ProtocolPreferences;
  serverPrefs: ServerPreferences;
  activeServer: CatalogServer | null;
  connectionStatus: ConnectionStatus;
  onUpdateVisual: (patch: Partial<VisualPreferences>) => void;
  onUpdateServerPrefs: (patch: Partial<ServerPreferences>) => void;
  onOpenLocations: () => void;
  onOpenProtocol: () => void;
  onOpenPrivacy: () => void;
}

const APP_VERSION = '0.9.0';

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  visualPrefs,
  protocolPrefs,
  serverPrefs,
  activeServer,
  connectionStatus,
  onUpdateVisual,
  onUpdateServerPrefs,
  onOpenLocations,
  onOpenProtocol,
  onOpenPrivacy,
}) => {
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);

  const serverSelectionSubtitle =
    serverPrefs.mode === ServerSelectionMode.AUTO
      ? 'Automatic'
      : activeServer
        ? activeServer.name
        : 'Manual selection';

  return (
    <div className="w-full max-w-[780px] mx-auto px-5 pt-4 pb-28 flex flex-col gap-2">
      <RewirePageHeader title="Settings" subtitle="Preferences, protocol, and app info" />

      {/* Appearance */}
      <RewireSectionLabel>Appearance</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-3 flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <span className="text-[14.5px] font-medium text-[var(--fg-primary)]">Theme</span>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: ThemeMode.SYSTEM, label: 'System' },
              { id: ThemeMode.LIGHT, label: 'Light' },
              { id: ThemeMode.DARK, label: 'Dark' },
            ].map((item) => (
              <RewireChip
                key={item.id}
                label={item.label}
                selected={visualPrefs.themeMode === item.id}
                onClick={() => onUpdateVisual({ themeMode: item.id })}
                fullWidth
              />
            ))}
          </div>
        </div>
        <RewireDivider />
        <RewireSettingRow
          title="Reduce motion"
          subtitle="Minimize transitions and skip splash animation"
          compact
          trailing={
            <RewireSwitch
              checked={visualPrefs.reduceMotion}
              onChange={(reduceMotion) => onUpdateVisual({ reduceMotion })}
              ariaLabel="Toggle reduce motion"
            />
          }
        />
      </div>

      {/* Connection */}
      <RewireSectionLabel>Connection</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-1 flex flex-col">
        <RewireSettingRow
          icon={<Power size={18} />}
          title="Tunnel status"
          subtitle={connectionStatus}
          status={connectionStatus === ConnectionStatus.Connected ? 'Active' : undefined}
          statusColor="var(--accent-content)"
        />
        <RewireDivider startInset={34} />
        <RewireSettingRow
          icon={<Globe size={18} />}
          title="Server selection"
          subtitle={serverSelectionSubtitle}
          onClick={onOpenLocations}
        />
        <RewireDivider startInset={34} />
        <RewireSettingRow
          icon={<Network size={18} />}
          title="Protocol & Port"
          subtitle={getProtocolSummaryLabel(protocolPrefs)}
          onClick={onOpenProtocol}
        />
        <RewireDivider startInset={34} />
        <RewireSettingRow
          icon={<Sliders size={18} />}
          title="Auto-connect on startup"
          subtitle="Automatically start a session when the app opens"
          trailing={
            <RewireSwitch
              checked={serverPrefs.autoConnectOnStartup}
              onChange={(autoConnectOnStartup) => onUpdateServerPrefs({ autoConnectOnStartup })}
              ariaLabel="Toggle auto-connect on startup"
            />
          }
        />
        {serverPrefs.autoConnectOnStartup && (
          <div className="pb-3.5 pt-1 pl-[34px] flex items-center gap-2">
            <RewireChip
              label="Fastest"
              selected={serverPrefs.autoConnectTarget === AutoConnectTarget.FASTEST}
              onClick={() => onUpdateServerPrefs({ autoConnectTarget: AutoConnectTarget.FASTEST })}
            />
            <RewireChip
              label="Last used"
              selected={serverPrefs.autoConnectTarget === AutoConnectTarget.LAST_USED}
              onClick={() => onUpdateServerPrefs({ autoConnectTarget: AutoConnectTarget.LAST_USED })}
            />
          </div>
        )}
      </div>

      {/* Updates */}
      <RewireSectionLabel>Updates</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-3 flex flex-col gap-3">
        <RewireSettingRow
          icon={<RefreshCw size={18} />}
          title={`Black VPN v${APP_VERSION}`}
          subtitle="Manual release channel · no background updater"
          compact
        />
        <RewireOutlinedButton onClick={() => setUpdateDialogOpen(true)}>
          Check build status
        </RewireOutlinedButton>
      </div>

      {/* Privacy */}
      <RewireSectionLabel>Privacy</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-1 flex flex-col">
        <RewireSettingRow
          icon={<Shield size={18} />}
          title="Privacy & Protection"
          subtitle="Ad blocking, DNS resolver, split tunnelling, kill switch"
          onClick={onOpenPrivacy}
        />
        <RewireDivider startInset={34} />
        <p className="py-3 text-[12px] text-[var(--fg-secondary)] leading-[1.45]">
          Profiles, favorites, usage totals, and speed test history are stored exclusively in this browser’s local storage. No analytics or account credentials are collected.
        </p>
      </div>

      {/* About */}
      <RewireSectionLabel>About</RewireSectionLabel>
      <div className="rewire-glass rounded-[20px] px-4 py-3 flex flex-col gap-3">
        <RewireSettingRow icon={<Info size={18} />} title="App" status="Black VPN" compact />
        <RewireDivider startInset={34} />
        <RewireSettingRow title="Version" status={APP_VERSION} compact />
        <RewireDivider startInset={34} />
        <RewireSettingRow title="Build type" status="Web (React)" compact />
        <RewireDivider />
        <div className="pt-1">
          <SocialLinksRow />
        </div>
      </div>

      <RewireGlassDialog
        open={updateDialogOpen}
        onClose={() => setUpdateDialogOpen(false)}
        title="Build status"
        confirmButton={
          <RewirePrimaryButton onClick={() => setUpdateDialogOpen(false)}>OK</RewirePrimaryButton>
        }
      >
        <p className="text-[13.5px] text-[var(--fg-secondary)] leading-[1.45]">
          You are running Black VPN v{APP_VERSION} (Web build, manual release channel). Updates are distributed directly from the project repository.
        </p>
      </RewireGlassDialog>
    </div>
  );
};
