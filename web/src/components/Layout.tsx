import React from 'react';
import {
  LayoutDashboard,
  GitBranch,
  Laptop,
  Wifi,
  Activity,
  Globe,
  ShieldBan,
  ShieldCheck,
  BarChart3,
  ScrollText,
  Settings,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Sparkles,
  ChevronRight,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import type { JiduProfileId, PlatformInfo, ThemeMode } from '../api/types';
import { OpenFiLogo } from './OpenFiLogo';
import { TryModePill } from './TryModePill';

export type NavId =
  | 'dashboard'
  | 'topology'
  | 'clients'
  | 'radios'
  | 'connections'
  | 'datamap'
  | 'adblock'
  | 'adguard'
  | 'insights'
  | 'logs'
  | 'settings';

export const NAV_ITEMS: { id: NavId; label: string; icon: LucideIcon; group: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Monitor' },
  { id: 'topology', label: 'Topology', icon: GitBranch, group: 'Monitor' },
  { id: 'clients', label: 'Client Devices', icon: Laptop, group: 'Monitor' },
  { id: 'radios', label: 'Wi-Fi Radios', icon: Wifi, group: 'Network' },
  { id: 'connections', label: 'Live Flows', icon: Activity, group: 'Network' },
  { id: 'datamap', label: 'Data Map', icon: Globe, group: 'Network' },
  { id: 'adblock', label: 'Adblock Lean', icon: ShieldBan, group: 'Protect' },
  { id: 'adguard', label: 'AdGuard Home', icon: ShieldCheck, group: 'Protect' },
  { id: 'insights', label: 'Insights', icon: BarChart3, group: 'Analyze' },
  { id: 'logs', label: 'System Logs', icon: ScrollText, group: 'Analyze' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'System' },
];

export function Layout({
  active,
  onSelect,
  platform,
  profileId,
  onProfileChange,
  mode,
  theme,
  onThemeChange,
  redact,
  onToggleRedact,
  onLogout,
  showAdblock = true,
  showAdguard = true,
  children,
}: {
  active: NavId;
  onSelect: (id: NavId) => void;
  platform: PlatformInfo;
  profileId: JiduProfileId;
  onProfileChange: (id: JiduProfileId) => void;
  mode: 'mock' | 'live';
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  redact: boolean;
  onToggleRedact: () => void;
  onLogout: () => void;
  showAdblock?: boolean;
  showAdguard?: boolean;
  children: React.ReactNode;
}) {
  const nextTheme: Record<ThemeMode, ThemeMode> = { dark: 'amoled', amoled: 'light', light: 'dark' };
  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.id === 'adblock' && !showAdblock) return false;
    if (item.id === 'adguard' && !showAdguard) return false;
    return true;
  });
  const currentNav = NAV_ITEMS.find((n) => n.id === active);

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ background: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      {/* Exact EasyWRT 51px icon rail */}
      <aside
        className="flex flex-col items-center py-2 w-[51px] shrink-0 border-r z-20"
        style={{ background: 'var(--bg-rail)', borderColor: 'var(--border)' }}
      >
        <button
          onClick={() => onSelect('dashboard')}
          title="OpenFi — OpenWrt Console"
          className="mb-3 rounded-[9px] flex items-center justify-center transition-transform hover:scale-105"
          style={{ boxShadow: '0 2px 10px rgba(0,110,255,0.28)' }}
        >
          <OpenFiLogo size={32} />
        </button>

        <nav className="flex-1 flex flex-col gap-0.5 w-full px-1.5 overflow-y-auto">
          {visibleNav.map((item, idx) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const prevGroup = idx > 0 ? visibleNav[idx - 1].group : item.group;
            const showDivider = idx > 0 && item.group !== prevGroup;

            return (
              <React.Fragment key={item.id}>
                {showDivider && (
                  <div className="my-1.5 mx-2 h-px" style={{ background: 'var(--border-subtle)' }} />
                )}
                <button
                  onClick={() => onSelect(item.id)}
                  title={item.label}
                  className="relative group w-full h-9 rounded-lg flex items-center justify-center transition-all"
                  style={{
                    background: isActive ? 'var(--unifi-blue-soft)' : 'transparent',
                    color: isActive ? 'var(--unifi-blue)' : 'var(--text-secondary)',
                  }}
                >
                  {isActive && (
                    <span
                      className="absolute -left-1.5 top-2 bottom-2 w-[3px] rounded-r-full"
                      style={{ background: 'var(--unifi-blue)' }}
                    />
                  )}
                  <Icon size={17} />
                  <span
                    className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-12 whitespace-nowrap text-[11px] font-medium px-2.5 py-1.5 rounded-lg border shadow-xl z-50"
                    style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  >
                    {item.label}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <button
          onClick={() => onThemeChange(nextTheme[theme])}
          title={`Theme: ${theme.toUpperCase()} (click to cycle)`}
          className="mt-2 w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--bg-pill)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          {theme === 'light' ? <Sun size={16} /> : theme === 'amoled' ? <Sparkles size={16} /> : <Moon size={16} />}
        </button>

        <button
          onClick={onLogout}
          title="Sign Out"
          className="mt-1 w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:bg-[var(--unifi-red-soft)]"
          style={{ color: 'var(--text-secondary)' }}
        >
          <LogOut size={16} />
        </button>
      </aside>

      {/* Main console area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Exact EasyWRT 50px top console header */}
        <header
          className="h-[50px] shrink-0 px-4 border-b flex items-center justify-between gap-4"
          style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline text-xs font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              OpenFi
            </span>
            <ChevronRight size={13} className="hidden sm:inline" style={{ color: 'var(--text-muted)' }} />
            <span className="hidden md:inline text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {platform.family}
            </span>
            <ChevronRight size={13} className="hidden md:inline" style={{ color: 'var(--text-muted)' }} />
            <h1 className="text-[14px] font-semibold tracking-[-0.01em] truncate">
              {currentNav?.label}
            </h1>
            <span
              className="hidden md:inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ml-1.5"
              style={{
                background: mode === 'live' ? 'var(--unifi-green-soft)' : 'var(--unifi-amber-soft)',
                color: mode === 'live' ? 'var(--unifi-green)' : 'var(--unifi-amber)',
                borderColor: mode === 'live' ? 'rgba(18,184,134,0.28)' : 'rgba(245,159,0,0.28)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: mode === 'live' ? 'var(--unifi-green)' : 'var(--unifi-amber)' }} />
              {mode === 'live' ? 'Live ubus' : 'Beta · Mock'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <TryModePill />
            <select
              value={profileId}
              onChange={(e) => onProfileChange(e.target.value as JiduProfileId)}
              aria-label="JIDU Hardware Profile"
              className="text-[11px] font-medium rounded-lg px-2.5 py-1.5 border outline-none cursor-pointer transition-colors hover:border-[var(--unifi-blue)]/50"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              <option value="6j11-qca">JIDU 6J11 · Qualcomm (ath11k)</option>
              <option value="6j01-mtk">JIDU 6J01 · MediaTek (mt76)</option>
              <option value="6101-qca">JIDU 6101 · Qualcomm (ath11k)</option>
            </select>

            <span
              className="hidden lg:inline-flex items-center text-[10px] font-mono font-medium px-2 py-1.5 rounded-lg border"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              title="Active collector backend (Go/Rust drop-in ready)"
            >
              {platform.collector}
            </span>

            <div
              className="inline-flex items-center p-0.5 rounded-lg border gap-0.5"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
              role="group"
              aria-label="Color mode"
            >
              {([
                ['light', Sun, 'Light'],
                ['dark', Moon, 'Dark'],
                ['amoled', Sparkles, 'AMOLED'],
              ] as const).map(([id, Icon, label]) => (
                <button
                  key={id}
                  onClick={() => onThemeChange(id)}
                  title={`${label} mode`}
                  className="w-7 h-6 rounded-md flex items-center justify-center transition-colors"
                  style={{
                    background: theme === id ? 'var(--unifi-blue)' : 'transparent',
                    color: theme === id ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  <Icon size={13} />
                </button>
              ))}
            </div>

            <button
              onClick={onToggleRedact}
              title={redact ? 'Show IP/MAC addresses' : 'Hide IP/MAC addresses (Privacy mode)'}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg border transition-colors hover:border-[var(--unifi-blue)]/50"
              style={{
                background: redact ? 'var(--unifi-blue-soft)' : 'var(--bg-input)',
                borderColor: redact ? 'var(--unifi-blue)' : 'var(--border)',
                color: redact ? 'var(--unifi-blue)' : 'var(--text-secondary)',
              }}
            >
              {redact ? <EyeOff size={13} /> : <Eye size={13} />}
              <span className="hidden sm:inline">{redact ? 'Hidden' : 'Privacy'}</span>
            </button>
          </div>
        </header>

        {/* Balanced UniFi view canvas */}
        <main className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="max-w-[1480px] mx-auto space-y-4">{children}</div>
        </main>
      </div>
    </div>
  );
}
