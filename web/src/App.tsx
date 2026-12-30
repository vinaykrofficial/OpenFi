import React, { useEffect, useState } from 'react';
import { loadDashboard, setClientBlocked, setClientVpnRoute, type DataSourceMode } from './api/client';
import type { DashboardBundle, JiduProfileId, ThemeMode, VpnRouteMode } from './api/types';
import { Layout, type NavId } from './components/Layout';
import { DashboardView } from './views/DashboardView';
import { TopologyView } from './views/TopologyView';
import { ClientsView } from './views/ClientsView';
import { ConnectionsView, RadiosView } from './views/NetworkViews';
import { DataMapPanel } from './views/DataMapPanel';
import { AdGuardView } from './views/ProtectionViews';
import { AdblockLeanNative } from './views/AdblockLeanNative';
import { InsightsView, LogsView } from './views/InsightsViews';
import { SettingsView } from './views/SettingsView';
import { LoginView } from './views/LoginView';
import { hasRealUbusSession, setUbusSession } from './api/ubus';

export default function App() {
  const [active, setActive] = useState<NavId>('dashboard');
  const [profileId, setProfileId] = useState<JiduProfileId>('6j11-qca');
  const [mode, setMode] = useState<DataSourceMode>('mock');
  const [data, setData] = useState<DashboardBundle | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('openfi_theme');
    return saved === 'dark' || saved === 'amoled' || saved === 'light' ? saved : 'light';
  });
  const [redact, setRedact] = useState(false);
  const [authed, setAuthed] = useState(() => localStorage.getItem('openfi_authed') !== '0');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('openfi_theme', theme);
  }, [theme]);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      loadDashboard(profileId).then((res) => {
        if (!alive) return;
        setMode(res.mode);
        setData(res.data);
        // On a real OpenWrt router, require real ubus session login so live data loads!
        if (res.mode === 'live' && !hasRealUbusSession()) {
          setAuthed(false);
        }
      });
    };
    refresh();
    const id = setInterval(() => {
      if (mode === 'live' && hasRealUbusSession()) refresh();
    }, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [profileId, mode, authed]);

  const handleToggleBlock = (clientId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const target = prev.clients.find((c) => c.id === clientId);
      if (target) {
        void setClientBlocked(target.mac, !target.blocked);
      }
      return {
        ...prev,
        clients: prev.clients.map((c) => (c.id === clientId ? { ...c, blocked: !c.blocked } : c)),
      };
    });
  };

  const handleChangeVpn = (clientId: string, vpnRoute: VpnRouteMode) => {
    setData((prev) => {
      if (!prev) return prev;
      const target = prev.clients.find((c) => c.id === clientId);
      if (target) {
        void setClientVpnRoute(target.mac, vpnRoute);
      }
      return {
        ...prev,
        clients: prev.clients.map((c) => (c.id === clientId ? { ...c, vpnRoute } : c)),
      };
    });
  };

  const handleLogout = () => {
    setUbusSession('');
    localStorage.setItem('openfi_authed', '0');
    setAuthed(false);
  };

  if (!authed) {
    return (
      <LoginView
        lanIp={data?.status.platform.lanIp || '192.168.2.1'}
        model={data?.status.platform.model || 'Jidu AX6000'}
        theme={theme}
        onThemeChange={setTheme}
        onLoginSuccess={() => {
          localStorage.setItem('openfi_authed', '1');
          setAuthed(true);
        }}
      />
    );
  }

  if (!data) {
    return (
      <div className="h-screen w-screen flex items-center justify-center text-sm" style={{ background: 'var(--bg-canvas)', color: 'var(--text-secondary)' }}>
        Loading OpenFi Console...
      </div>
    );
  }

  return (
    <Layout
      active={active}
      onSelect={setActive}
      platform={data.status.platform}
      profileId={profileId}
      onProfileChange={setProfileId}
      mode={mode}
      theme={theme}
      onThemeChange={setTheme}
      redact={redact}
      onToggleRedact={() => setRedact((v) => !v)}
      onLogout={handleLogout}
      showAdblock={mode === 'mock' || data.adblockLean.installed}
      showAdguard={mode === 'mock' || data.adguard.installed}
    >
      <div key={active} className="view-enter">
        {active === 'dashboard' && <DashboardView data={data} redact={redact} onNavigate={setActive} />}
        {active === 'topology' && <TopologyView data={data} />}
        {active === 'clients' && (
          <ClientsView
            clients={data.clients}
            redact={redact}
            onToggleBlock={handleToggleBlock}
            onChangeVpn={handleChangeVpn}
          />
        )}
        {active === 'radios' && <RadiosView data={data} />}
        {active === 'connections' && <ConnectionsView data={data} redact={redact} />}
        {active === 'datamap' && <DataMapPanel datamap={data.datamap} clients={data.clients} />}
        {active === 'adblock' && <AdblockLeanNative initial={data.adblockLean} />}
        {active === 'adguard' && <AdGuardView initial={data.adguard} />}
        {active === 'insights' && <InsightsView data={data} />}
        {active === 'logs' && <LogsView logs={data.logs} />}
        {active === 'settings' && <SettingsView data={data} theme={theme} onThemeChange={setTheme} />}
      </div>
    </Layout>
  );
}
