import React, { useState, useEffect } from 'react';
import {
  Network,
  Shield,
  Lock,
  Cpu,
  Package,
  Terminal,
  FileCode2,
  Save,
  HardDrive,
  Wifi,
  Plus,
  Pencil,
  Trash2,
  Clock,
  Power,
  Lightbulb,
  RotateCcw,
  KeyRound,
  Route,
  Gauge,
  Download,
  Layers,
  Server,
  type LucideIcon,
} from 'lucide-react';
import type { DashboardBundle, PackageItem, ThemeMode, VpnTunnel } from '../api/types';
import { uciCommitAndApply, uciGet, uciSet } from '../api/uci';
import { detectMode } from '../api/client';
import { ubusCall } from '../api/ubus';
import { CrudModal, type FieldDef } from './luci/CrudModal';
import { INITIAL_LUCI_STATE, type LuciState } from './luci/luciData';
import { MountPointsPanel } from './luci/MountPointsPanel';
import { InterfacesPanel, WirelessPanel, FirewallPanel } from './luci/LuciNetworkPanels';
import { DhcpPanel, DnsPanel } from './luci/DhcpDnsSplitPanels';

type SettingsSection =
  | 'system'
  | 'admin'
  | 'software'
  | 'startup'
  | 'cron'
  | 'mounts'
  | 'leds'
  | 'backup'
  | 'interfaces'
  | 'devices'
  | 'wireless'
  | 'dhcp'
  | 'dns'
  | 'firewall'
  | 'routes'
  | 'sqm'
  | 'vpn'
  | 'diagnostics'
  | 'uci';

const MENU: { id: SettingsSection; label: string; group: string; icon: LucideIcon }[] = [
  { id: 'system', label: 'System & NTP', group: 'System', icon: Cpu },
  { id: 'admin', label: 'Admin & SSH', group: 'System', icon: KeyRound },
  { id: 'software', label: 'Software (opkg/apk)', group: 'System', icon: Package },
  { id: 'startup', label: 'Startup (procd)', group: 'System', icon: Power },
  { id: 'cron', label: 'Scheduled Tasks', group: 'System', icon: Clock },
  { id: 'mounts', label: 'Mount Points', group: 'System', icon: HardDrive },
  { id: 'leds', label: 'LED Config', group: 'System', icon: Lightbulb },
  { id: 'backup', label: 'Backup / Flash', group: 'System', icon: RotateCcw },
  { id: 'interfaces', label: 'Interfaces', group: 'Network', icon: Network },
  { id: 'wireless', label: 'Wireless & SSIDs', group: 'Network', icon: Wifi },
  { id: 'dhcp', label: 'DHCP', group: 'Network', icon: HardDrive },
  { id: 'dns', label: 'DNS', group: 'Network', icon: Server },
  { id: 'firewall', label: 'Firewall (fw4)', group: 'Network', icon: Shield },
  { id: 'routes', label: 'Static Routes', group: 'Network', icon: Route },
  { id: 'sqm', label: 'SQM / QoS', group: 'Network', icon: Gauge },
  { id: 'vpn', label: 'VPN Tunnels', group: 'Services', icon: Lock },
  { id: 'diagnostics', label: 'Diagnostics', group: 'Services', icon: Terminal },
  { id: 'uci', label: 'Raw UCI Editor', group: 'Advanced', icon: FileCode2 },
];

const GROUPS = ['System', 'Network', 'Services', 'Advanced'];

const inputCls = 'w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

function TableShell({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border)' }}>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
            {headers.map((h, i) => (
              <th key={h} className={`py-2.5 ${i === 0 ? 'px-4' : 'px-3'} ${i === headers.length - 1 ? 'pr-4 text-right' : ''} unifi-label`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {children}
        </tbody>
      </table>
    </div>
  );
}

function Pill({ label, tone = 'blue' }: { label: string; tone?: 'blue' | 'green' | 'amber' | 'red' | 'muted' | 'purple' }) {
  const map = {
    blue: { bg: 'var(--unifi-blue-soft)', fg: 'var(--unifi-blue)' },
    green: { bg: 'var(--unifi-green-soft)', fg: 'var(--unifi-green)' },
    amber: { bg: 'var(--unifi-amber-soft)', fg: 'var(--unifi-amber)' },
    red: { bg: 'var(--unifi-red-soft)', fg: 'var(--unifi-red)' },
    purple: { bg: 'var(--unifi-purple-soft)', fg: 'var(--unifi-purple)' },
    muted: { bg: 'var(--bg-input)', fg: 'var(--text-muted)' },
  }[tone];
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: map.bg, color: map.fg }}>
      {label}
    </span>
  );
}

export function SettingsView({
  data,
  theme,
  onThemeChange,
}: {
  data: DashboardBundle;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
}) {
  const [section, setSection] = useState<SettingsSection>('interfaces');
  const [luci, setLuci] = useState<LuciState>(INITIAL_LUCI_STATE);
  const [packages, setPackages] = useState<PackageItem[]>(data.packages);
  const [pkgTab, setPkgTab] = useState<'installed' | 'available' | 'updates'>('installed');
  const [pkgQuery, setPkgQuery] = useState('');
  const [vpns, setVpns] = useState<VpnTunnel[]>(data.vpnTunnels);
  const [selectedUci, setSelectedUci] = useState('unifi-lookout');
  const [installedTheme, setInstalledTheme] = useState('/luci-static/openfi');
  const [toast, setToast] = useState<string | null>(null);
  const [diagTarget, setDiagTarget] = useState('1.1.1.1');
  const [diagOut, setDiagOut] = useState('Ready — enter a host/IP and click Ping, Traceroute, or Nslookup.');

  // On live routers, strip mock VPN tunnels & mock package updates and load real VPN interfaces
  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setPackages([]);
      setVpns([]);
      void uciGet('network').then((vals) => {
        if (!active || !vals) return;
        const realVpns: VpnTunnel[] = [];
        for (const [sec, opt] of Object.entries(vals)) {
          if (opt['.type'] !== 'interface') continue;
          const proto = String(opt.proto || '').toLowerCase();
          if (proto === 'wireguard' || sec.toLowerCase().includes('wg') || sec.toLowerCase().includes('tailscale')) {
            const addr = Array.isArray(opt.addresses) ? opt.addresses.join(', ') : String(opt.ipaddr || '—');
            realVpns.push({
              id: sec,
              name: sec,
              type: sec.toLowerCase().includes('tailscale') ? 'tailscale' : 'wireguard',
              endpoint: String(opt.endpoint_host || '—'),
              ip: addr,
              status: opt.disabled === '1' || opt.disabled === 1 ? 'disconnected' : 'connected',
              rxMb: 0,
              txMb: 0,
              handshake: '—',
              peers: 0,
            });
          }
        }
        setVpns(realVpns);
      });
    });
    return () => { active = false; };
  }, []);

  const runDiagnostic = async (tool: 'Ping' | 'Traceroute' | 'Nslookup') => {
    const target = diagTarget.trim();
    if (!target) return;
    const mode = await detectMode();
    if (mode !== 'live') {
      setDiagOut(`[${tool}] ${target} -> OK (preview mode, live uses /ubus file.exec)`);
      return;
    }
    setDiagOut(`Running ${tool} on ${target}...`);
    try {
      const command = tool === 'Ping' ? '/bin/ping' : tool === 'Traceroute' ? '/usr/bin/traceroute' : '/usr/bin/nslookup';
      const params = tool === 'Ping' ? ['-c', '3', target] : tool === 'Traceroute' ? ['-m', '10', target] : [target];
      const res = await ubusCall<{ stdout?: string; stderr?: string; code?: number }>('file', 'exec', { command, params }, 15000);
      setDiagOut((res.stdout || res.stderr || `Exit code ${res.code ?? 0}`).trim());
    } catch {
      setDiagOut(`[${tool}] Failed to execute on router (check rpcd file.exec permission).`);
    }
  };
  const [modal, setModal] = useState<{
    title: string;
    fields: FieldDef[];
    initial: Record<string, unknown>;
    onSave: (vals: Record<string, unknown>) => void;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const applyConfig = async (cfg: string, msg?: string) => {
    const ok = await uciCommitAndApply(cfg);
    showToast(ok ? (msg || `Saved & applied '${cfg}' via ubus UCI.`) : `Failed to apply '${cfg}' via ubus UCI.`);
  };

  const openCrud = <T extends { id: string }>(
    cfg: string,
    title: string,
    list: T[],
    setList: (next: T[]) => void,
    fields: FieldDef[],
    defaults: Record<string, unknown>,
    editing?: T
  ) => {
    setModal({
      title: editing ? `Edit ${title}` : `Create ${title}`,
      fields,
      initial: editing ? { ...editing } : defaults,
      onSave: async (vals) => {
        if (editing) {
          setList(list.map((it) => (it.id === editing.id ? ({ ...it, ...vals } as T) : it)));
        } else {
          setList([...list, { id: `id-${Date.now()}`, ...vals } as T]);
        }
        setModal(null);
        await applyConfig(cfg, `${editing ? 'Updated' : 'Created'} ${title} & staged '${cfg}'.`);
      },
    });
  };

  const removeItem = async <T extends { id: string }>(cfg: string, label: string, list: T[], setList: (next: T[]) => void, id: string) => {
    setList(list.filter((it) => it.id !== id));
    await applyConfig(cfg, `Deleted ${label} from '${cfg}'.`);
  };

  const ActionBtns = ({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) => (
    <div className="inline-flex items-center gap-0.5">
      <button onClick={onEdit} title="Edit" className="p-1.5 rounded-lg transition-colors hover:bg-[var(--unifi-blue-soft)] text-[var(--unifi-blue)]">
        <Pencil size={13} />
      </button>
      <button onClick={onDelete} title="Delete" className="p-1.5 rounded-lg transition-colors hover:bg-[var(--unifi-red-soft)] text-[var(--unifi-red)]">
        <Trash2 size={13} />
      </button>
    </div>
  );

  const SectionHeader = ({ title, sub, onAdd, addLabel, onSave }: { title: string; sub?: string; onAdd?: () => void; addLabel?: string; onSave?: () => void }) => (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {sub && <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        {onAdd && (
          <button onClick={onAdd} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors hover:border-[var(--unifi-blue)]/50" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            <Plus size={13} /> {addLabel || 'Add'}
          </button>
        )}
        {onSave && (
          <button onClick={onSave} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]">
            <Save size={13} /> Save & Apply
          </button>
        )}
      </div>
    </div>
  );

  const SubHeader = ({ title, addLabel, onAdd }: { title: string; addLabel: string; onAdd: () => void }) => (
    <div className="flex items-center justify-between">
      <h3 className="unifi-label">{title}</h3>
      <button
        onClick={onAdd}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors hover:border-[var(--unifi-blue)]/50"
        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
      >
        <Plus size={12} /> {addLabel}
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Grouped UniFi Aâ€“Z LuCI Sidebar */}
      <aside className="lg:col-span-3 unifi-card p-3 space-y-3 lg:sticky lg:top-0 max-h-[82vh] overflow-y-auto">
        {GROUPS.map((grp) => (
          <div key={grp} className="space-y-0.5">
            <div className="px-2.5 py-1 unifi-label">{grp}</div>
            {MENU.filter((m) => m.group === grp).map((m) => {
              const Icon = m.icon;
              const active = section === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setSection(m.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{
                    background: active ? 'var(--unifi-blue-soft)' : 'transparent',
                    color: active ? 'var(--unifi-blue)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon size={14} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      {/* Main Editable Panel */}
      <div className="lg:col-span-9 unifi-card p-5 space-y-5 min-w-0">
        {toast && (
          <div className="text-xs px-3.5 py-2 rounded-lg font-medium border" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)', borderColor: 'rgba(18,184,134,0.28)' }}>
            {toast}
          </div>
        )}

        {/* INTERFACES — full 1:1 LuCI */}
        {section === 'interfaces' && <InterfacesPanel onToast={showToast} />}

        {/* DEVICES / VLANS */}
        {section === 'devices' && (
          <div className="space-y-4">
            <SectionHeader
              title="Devices, Bridges & 802.1Q VLANs"
              addLabel="Add Device"
              onAdd={() => openCrud('network', 'Device', luci.devices, (devices) => setLuci({ ...luci, devices }), [
                { key: 'name', label: 'Device Name', placeholder: 'br-lan.30' },
                { key: 'type', label: 'Type', type: 'select', options: ['bridge', 'vlan8021q', 'veth'] },
                { key: 'ports', label: 'Ports', placeholder: 'lan1 lan2' },
                { key: 'vlanId', label: 'VLAN ID' },
                { key: 'mtu', label: 'MTU' },
              ], { name: '', type: 'vlan8021q', ports: '', vlanId: '30', mtu: '1500' })}
              onSave={() => applyConfig('network')}
            />
            <TableShell headers={['Device', 'Type', 'Ports', 'VLAN', 'MTU', 'Actions']}>
              {luci.devices.map((d) => (
                <tr key={d.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-mono font-semibold text-[11px]">{d.name}</td>
                  <td className="py-2.5 px-3"><Pill label={d.type} tone="purple" /></td>
                  <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>{d.ports}</td>
                  <td className="py-2.5 px-3 tabular-nums">{d.vlanId || 'â€”'}</td>
                  <td className="py-2.5 px-3 tabular-nums">{d.mtu}</td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('network', 'Device', luci.devices, (devices) => setLuci({ ...luci, devices }), [
                        { key: 'name', label: 'Name' },
                        { key: 'type', label: 'Type', type: 'select', options: ['bridge', 'vlan8021q', 'veth'] },
                        { key: 'ports', label: 'Ports' },
                        { key: 'vlanId', label: 'VLAN ID' },
                        { key: 'mtu', label: 'MTU' },
                      ], {}, d)}
                      onDelete={() => removeItem('network', d.name, luci.devices, (devices) => setLuci({ ...luci, devices }), d.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* WIRELESS — full 1:1 LuCI */}
        {section === 'wireless' && <WirelessPanel onToast={showToast} />}

        {/* DHCP — separate 1:1 EasyWRT/LuCI tab */}
        {section === 'dhcp' && <DhcpPanel onToast={showToast} />}

        {/* DNS — separate 1:1 EasyWRT/LuCI tab */}
        {section === 'dns' && <DnsPanel onToast={showToast} />}

        {/* FIREWALL — full 1:1 LuCI */}
        {section === 'firewall' && <FirewallPanel onToast={showToast} />}

        {/* STATIC ROUTES */}
        {section === 'routes' && (
          <div className="space-y-4">
            <SectionHeader
              title="Static Routes (IPv4 / IPv6)"
              addLabel="Add Route"
              onAdd={() => openCrud('network', 'Route', luci.routes, (routes) => setLuci({ ...luci, routes }), [
                { key: 'interface', label: 'Interface' },
                { key: 'target', label: 'Target' },
                { key: 'netmask', label: 'Netmask' },
                { key: 'gateway', label: 'Gateway' },
                { key: 'metric', label: 'Metric' },
              ], { interface: 'lan', target: '', netmask: '255.255.255.0', gateway: '', metric: '0' })}
              onSave={() => applyConfig('network')}
            />
            <TableShell headers={['Interface', 'Target', 'Netmask', 'Gateway', 'Metric', 'Actions']}>
              {luci.routes.map((rt) => (
                <tr key={rt.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4"><Pill label={rt.interface} tone="blue" /></td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{rt.target}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{rt.netmask}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{rt.gateway}</td>
                  <td className="py-2.5 px-3 tabular-nums">{rt.metric}</td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('network', 'Route', luci.routes, (routes) => setLuci({ ...luci, routes }), [
                        { key: 'interface', label: 'Interface' },
                        { key: 'target', label: 'Target' },
                        { key: 'netmask', label: 'Netmask' },
                        { key: 'gateway', label: 'Gateway' },
                        { key: 'metric', label: 'Metric' },
                      ], {}, rt)}
                      onDelete={() => removeItem('network', rt.target, luci.routes, (routes) => setLuci({ ...luci, routes }), rt.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* SQM / QOS */}
        {section === 'sqm' && (
          <div className="space-y-4">
            <SectionHeader
              title="SQM / QoS (CAKE & fq_codel)"
              addLabel="Add Queue"
              onAdd={() => openCrud('sqm', 'SQM Queue', luci.sqm, (sqm) => setLuci({ ...luci, sqm }), [
                { key: 'name', label: 'Name' },
                { key: 'iface', label: 'Interface' },
                { key: 'downloadKbps', label: 'Download (kbps)' },
                { key: 'uploadKbps', label: 'Upload (kbps)' },
                { key: 'qdisc', label: 'Qdisc', type: 'select', options: ['cake', 'fq_codel'] },
                { key: 'script', label: 'Script', placeholder: 'piece_of_cake.qos' },
                { key: 'enabled', label: 'Enabled', type: 'checkbox' },
              ], { name: '', iface: 'pppoe-wan', downloadKbps: '250000', uploadKbps: '250000', qdisc: 'cake', script: 'piece_of_cake.qos', enabled: true })}
              onSave={() => applyConfig('sqm')}
            />
            <TableShell headers={['Name', 'Interface', 'Qdisc', 'Limits (kbps)', 'Status', 'Actions']}>
              {luci.sqm.map((q) => (
                <tr key={q.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-semibold">{q.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{q.iface}</td>
                  <td className="py-2.5 px-3"><Pill label={q.qdisc} tone="purple" /></td>
                  <td className="py-2.5 px-3 tabular-nums text-[11px]">â†“ {q.downloadKbps} / â†‘ {q.uploadKbps}</td>
                  <td className="py-2.5 px-3"><Pill label={q.enabled ? 'Active' : 'Off'} tone={q.enabled ? 'green' : 'muted'} /></td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('sqm', 'SQM Queue', luci.sqm, (sqm) => setLuci({ ...luci, sqm }), [
                        { key: 'name', label: 'Name' },
                        { key: 'iface', label: 'Interface' },
                        { key: 'downloadKbps', label: 'Download (kbps)' },
                        { key: 'uploadKbps', label: 'Upload (kbps)' },
                        { key: 'qdisc', label: 'Qdisc', type: 'select', options: ['cake', 'fq_codel'] },
                        { key: 'script', label: 'Script' },
                        { key: 'enabled', label: 'Enabled', type: 'checkbox' },
                      ], {}, q)}
                      onDelete={() => removeItem('sqm', q.name, luci.sqm, (sqm) => setLuci({ ...luci, sqm }), q.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* SYSTEM & NTP */}
        {section === 'system' && (
          <div className="space-y-5">
            <SectionHeader title="System, Timezone & Language/Style" onSave={() => applyConfig('system')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                ['hostname', 'Hostname'],
                ['timezone', 'Timezone'],
                ['ntpServers', 'NTP Time Servers'],
                ['logBufferKb', 'Log Buffer (KiB)'],
                ['logRemote', 'Remote Syslog Server'],
                ['conloglevel', 'Console Log Level'],
              ].map(([k, label]) => (
                <div key={k} className="space-y-1.5">
                  <label className="unifi-label block">{label}</label>
                  <input
                    value={luci.system[k as keyof typeof luci.system]}
                    onChange={(e) => setLuci({ ...luci, system: { ...luci.system, [k]: e.target.value } })}
                    className={inputCls}
                    style={inputStyle}
                  />
                </div>
              ))}
            </div>

            {/* Language & Style (OpenWrt Theme Switcher) */}
            <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-xs font-semibold">Language &amp; Style (OpenWrt Theme)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="unifi-label block">Installed OpenWrt Theme (Design)</label>
                  <div className="flex gap-2">
                    <select
                      value={installedTheme}
                      onChange={(e) => setInstalledTheme(e.target.value)}
                      className={inputCls}
                      style={inputStyle}
                    >
                      <option value="/luci-static/openfi">OpenFi (Default)</option>
                      <option value="/luci-static/easywrt">EasyWRT / Cortex</option>
                      <option value="/luci-static/bootstrap">Bootstrap (OpenWrt Stock)</option>
                      <option value="/luci-static/argon">Argon</option>
                      <option value="/luci-static/material">Material</option>
                    </select>
                    <button
                      onClick={async () => {
                        await uciSet('luci', 'main', { mediaurlbase: installedTheme });
                        await uciCommitAndApply('luci');
                        showToast(`Applied OpenWrt theme '${installedTheme}' (luci.main.mediaurlbase).`);
                      }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0] shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="unifi-label block">Color Mode</label>
                  <div className="grid grid-cols-3 p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                    {(['light', 'dark', 'amoled'] as ThemeMode[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          onThemeChange(t);
                          showToast(`Theme switched to ${t.toUpperCase()}.`);
                        }}
                        className="py-1.5 rounded-md text-xs font-semibold capitalize transition-colors"
                        style={{
                          background: theme === t ? 'var(--unifi-blue)' : 'transparent',
                          color: theme === t ? '#fff' : 'var(--text-secondary)',
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="unifi-label block">Language</label>
                  <select className={inputCls} style={inputStyle} defaultValue="en">
                    <option value="en">English (auto)</option>
                    <option value="hi">Hindi (à¤¹à¤¿à¤¨à¥à¤¦à¥€)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ADMIN & SSH */}
        {section === 'admin' && (
          <div className="space-y-5">
            <SectionHeader title="Administration & SSH (Dropbear)" onSave={() => applyConfig('dropbear')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="unifi-label block">SSH Port</label>
                <input value={luci.admin.sshPort} onChange={(e) => setLuci({ ...luci, admin: { ...luci.admin, sshPort: e.target.value } })} className={inputCls} style={inputStyle} />
              </div>
              <div className="space-y-1.5">
                <label className="unifi-label block">Listen Interface</label>
                <input value={luci.admin.sshInterface} onChange={(e) => setLuci({ ...luci, admin: { ...luci.admin, sshInterface: e.target.value } })} className={inputCls} style={inputStyle} />
              </div>
            </div>
            <div className="space-y-2">
              <SubHeader
                title="Authorized SSH Keys"
                addLabel="Add Key"
                onAdd={() => openCrud('dropbear', 'SSH Key', luci.admin.sshKeys, (sshKeys) => setLuci({ ...luci, admin: { ...luci.admin, sshKeys } }), [
                  { key: 'label', label: 'Label' },
                  { key: 'key', label: 'Public Key' },
                ], { label: '', key: 'ssh-ed25519 ...' })}
              />
              <TableShell headers={['Label', 'Public Key', 'Actions']}>
                {luci.admin.sshKeys.map((k) => (
                  <tr key={k.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                    <td className="py-2.5 px-4 font-semibold">{k.label}</td>
                    <td className="py-2.5 px-3 font-mono text-[10px] truncate max-w-sm" style={{ color: 'var(--text-muted)' }}>{k.key}</td>
                    <td className="py-2.5 pr-4 text-right">
                      <button onClick={() => removeItem('dropbear', k.label, luci.admin.sshKeys, (sshKeys) => setLuci({ ...luci, admin: { ...luci.admin, sshKeys } }), k.id)} className="p-1.5 rounded-lg hover:bg-[var(--unifi-red-soft)] text-[var(--unifi-red)]">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </TableShell>
            </div>
          </div>
        )}

        {/* SOFTWARE */}
        {section === 'software' && (() => {
          const installedList = packages.filter((p) => p.installed);
          const availableList = packages.filter((p) => !p.installed);
          const updatesList = packages.filter((p) => p.installed && Boolean(p.newVersion));
          const baseList = pkgTab === 'installed' ? installedList : pkgTab === 'available' ? availableList : updatesList;
          const q = pkgQuery.trim().toLowerCase();
          const shown = q
            ? baseList.filter((p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
            : baseList;

          return (
            <div className="space-y-4">
              <SectionHeader
                title="Software & Packages (opkg / apk)"
                sub="Browse installed packages, install new apps, and apply upgrades"
                addLabel="Update Lists"
                onAdd={() => showToast('Package lists updated (preview mode).')}
                onSave={pkgTab === 'updates' && updatesList.length > 0 ? () => {
                  setPackages(packages.map((x) => (x.newVersion ? { ...x, version: x.newVersion, newVersion: undefined } : x)));
                  showToast(`Upgraded ${updatesList.length} package(s).`);
                } : undefined}
              />

              {/* Segmented Tabs + Search */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                  {([
                    ['installed', `Installed (${installedList.length})`],
                    ['available', `Available (${availableList.length})`],
                    ['updates', `Updates (${updatesList.length})`],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setPkgTab(id)}
                      className="px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors"
                      style={{
                        background: pkgTab === id ? 'var(--unifi-blue)' : 'transparent',
                        color: pkgTab === id ? '#fff' : 'var(--text-secondary)',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <input
                  value={pkgQuery}
                  onChange={(e) => setPkgQuery(e.target.value)}
                  placeholder="Filter packages..."
                  className="px-3 py-1.5 text-xs rounded-lg border outline-none min-w-[210px] focus:border-[var(--unifi-blue)]"
                  style={inputStyle}
                />
              </div>

              {shown.length === 0 ? (
                <div className="rounded-xl border border-dashed py-10 text-center text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  {pkgTab === 'updates' ? 'All installed packages are up to date.' : 'No packages match your filter.'}
                </div>
              ) : (
                <TableShell headers={['Package', 'Category', 'Version', 'Size', 'Action']}>
                  {shown.map((p) => (
                    <tr key={p.name} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-semibold text-[11px]">{p.name}</div>
                        <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{p.description}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px]">{p.category}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {p.version}
                        {p.newVersion && <span className="ml-1 font-semibold" style={{ color: 'var(--unifi-amber)' }}>â†’ {p.newVersion}</span>}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {p.sizeKb >= 1024 ? `${(p.sizeKb / 1024).toFixed(1)} MB` : `${p.sizeKb} KB`}
                      </td>
                      <td className="py-2.5 pr-4 text-right">
                        {pkgTab === 'updates' ? (
                          <button
                            onClick={() => {
                              setPackages(packages.map((x) => (x.name === p.name && x.newVersion ? { ...x, version: x.newVersion, newVersion: undefined } : x)));
                              showToast(`Upgraded ${p.name} to ${p.newVersion}`);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                            style={{ background: 'var(--unifi-amber-soft)', color: 'var(--unifi-amber)' }}
                          >
                            Upgrade
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setPackages(packages.map((x) => (x.name === p.name ? { ...x, installed: !x.installed, newVersion: undefined } : x)));
                              showToast(`${p.installed ? 'Removed' : 'Installed'} ${p.name}`);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                            style={{
                              background: p.installed ? 'var(--unifi-red-soft)' : 'var(--unifi-blue-soft)',
                              color: p.installed ? 'var(--unifi-red)' : 'var(--unifi-blue)',
                            }}
                          >
                            {p.installed ? 'Remove' : 'Install'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </TableShell>
              )}
            </div>
          );
        })()}

        {/* STARTUP */}
        {section === 'startup' && (
          <div className="space-y-4">
            <SectionHeader title="Startup & Initscripts (procd)" sub="Manage daemon state & boot autostart" />
            <TableShell headers={['Priority', 'Service', 'Boot', 'State', 'Control']}>
              {luci.services.map((s) => (
                <tr key={s.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 tabular-nums font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{s.priority}</td>
                  <td className="py-2.5 px-3"><b className="font-mono text-[11px]">{s.name}</b><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{s.description}</div></td>
                  <td className="py-2.5 px-3">
                    <button onClick={() => setLuci({ ...luci, services: luci.services.map((x) => (x.id === s.id ? { ...x, enabledAtBoot: !x.enabledAtBoot } : x)) })}>
                      <Pill label={s.enabledAtBoot ? 'Enabled' : 'Disabled'} tone={s.enabledAtBoot ? 'green' : 'muted'} />
                    </button>
                  </td>
                  <td className="py-2.5 px-3"><Pill label={s.running ? 'Running' : 'Stopped'} tone={s.running ? 'blue' : 'muted'} /></td>
                  <td className="py-2.5 pr-4 text-right">
                    <button
                      onClick={() => {
                        setLuci({ ...luci, services: luci.services.map((x) => (x.id === s.id ? { ...x, running: !x.running } : x)) });
                        showToast(`${s.running ? 'Stopped' : 'Started'} ${s.name}`);
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border"
                      style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                    >
                      {s.running ? 'Stop' : 'Start'}
                    </button>
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* CRON */}
        {section === 'cron' && (
          <div className="space-y-4">
            <SectionHeader
              title="Scheduled Tasks (Crontab)"
              addLabel="Add Cron"
              onAdd={() => openCrud('cron', 'Cron Job', luci.crons, (crons) => setLuci({ ...luci, crons }), [
                { key: 'schedule', label: 'Schedule', placeholder: '0 4 * * *' },
                { key: 'command', label: 'Command' },
                { key: 'enabled', label: 'Enabled', type: 'checkbox' },
              ], { schedule: '0 4 * * *', command: '', enabled: true })}
              onSave={() => applyConfig('cron')}
            />
            <TableShell headers={['Schedule', 'Command', 'Status', 'Actions']}>
              {luci.crons.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#006fff] whitespace-nowrap">{c.schedule}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{c.command}</td>
                  <td className="py-2.5 px-3"><Pill label={c.enabled ? 'On' : 'Off'} tone={c.enabled ? 'green' : 'muted'} /></td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('cron', 'Cron Job', luci.crons, (crons) => setLuci({ ...luci, crons }), [
                        { key: 'schedule', label: 'Schedule' },
                        { key: 'command', label: 'Command' },
                        { key: 'enabled', label: 'Enabled', type: 'checkbox' },
                      ], {}, c)}
                      onDelete={() => removeItem('cron', c.command, luci.crons, (crons) => setLuci({ ...luci, crons }), c.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* MOUNTS â€” full 1:1 native LuCI Mount Points page */}
        {section === 'mounts' && <MountPointsPanel onToast={showToast} />}

        {/* LEDS */}
        {section === 'leds' && (
          <div className="space-y-4">
            <SectionHeader
              title="LED Configuration"
              addLabel="Add LED Rule"
              onAdd={() => openCrud('system', 'LED Rule', luci.leds, (leds) => setLuci({ ...luci, leds }), [
                { key: 'name', label: 'Name' },
                { key: 'sysfs', label: 'LED Sysfs' },
                { key: 'trigger', label: 'Trigger', type: 'select', options: ['netdev', 'default-on', 'heartbeat', 'none', 'timer'] },
                { key: 'dev', label: 'Device (for netdev)' },
              ], { name: '', sysfs: '', trigger: 'default-on', dev: '' })}
              onSave={() => applyConfig('system')}
            />
            <TableShell headers={['Name', 'Sysfs', 'Trigger', 'Device', 'Actions']}>
              {luci.leds.map((ld) => (
                <tr key={ld.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-semibold">{ld.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>{ld.sysfs}</td>
                  <td className="py-2.5 px-3"><Pill label={ld.trigger} tone="purple" /></td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{ld.dev || 'â€”'}</td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('system', 'LED Rule', luci.leds, (leds) => setLuci({ ...luci, leds }), [
                        { key: 'name', label: 'Name' },
                        { key: 'sysfs', label: 'LED Sysfs' },
                        { key: 'trigger', label: 'Trigger', type: 'select', options: ['netdev', 'default-on', 'heartbeat', 'none', 'timer'] },
                        { key: 'dev', label: 'Device' },
                      ], {}, ld)}
                      onDelete={() => removeItem('system', ld.name, luci.leds, (leds) => setLuci({ ...luci, leds }), ld.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* BACKUP / FLASH */}
        {section === 'backup' && (
          <div className="space-y-4">
            <SectionHeader title="Backup / Flash Firmware / Reboot" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="rounded-xl border p-4 space-y-2.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-sm">Backup Archive</div>
                <p style={{ color: 'var(--text-secondary)' }}>Download `/etc` configs including `/etc/unifi-lookout/data`.</p>
                <button onClick={() => showToast('Backup archive download triggered (preview).')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#006fff] text-white font-semibold hover:bg-[#005ee0]">
                  <Download size={13} /> Generate Archive
                </button>
              </div>
              <div className="rounded-xl border p-4 space-y-2.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-sm">Reboot & Reset</div>
                <p style={{ color: 'var(--text-secondary)' }}>Safe restart or factory default reset.</p>
                <div className="flex gap-2">
                  <button onClick={() => showToast('Reboot queued (preview mode).')} className="px-3 py-1.5 rounded-lg font-semibold" style={{ background: 'var(--unifi-amber-soft)', color: 'var(--unifi-amber)' }}>Reboot Router</button>
                  <button onClick={() => showToast('Factory reset confirmation required.')} className="px-3 py-1.5 rounded-lg font-semibold" style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)' }}>Reset Defaults</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VPN */}
        {section === 'vpn' && (
          <div className="space-y-4">
            <SectionHeader
              title="VPN Tunnels (WireGuard, Tailscale & OpenVPN)"
              addLabel="Add Tunnel"
              onAdd={() => openCrud('network', 'VPN Tunnel', vpns, setVpns, [
                { key: 'name', label: 'Tunnel Name' },
                { key: 'type', label: 'Type', type: 'select', options: ['wireguard', 'tailscale', 'openvpn'] },
                { key: 'endpoint', label: 'Endpoint' },
                { key: 'ip', label: 'Tunnel IP' },
              ], { name: '', type: 'wireguard', endpoint: '', ip: '10.8.0.3/24', status: 'disconnected', rxMb: 0, txMb: 0, handshake: 'Never', peers: 1 })}
              onSave={() => applyConfig('network')}
            />
            <TableShell headers={['Tunnel', 'Type', 'Address', 'Endpoint', 'Status', 'Actions']}>
              {vpns.map((t) => (
                <tr key={t.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-semibold">{t.name}</td>
                  <td className="py-2.5 px-3"><Pill label={t.type} tone="purple" /></td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{t.ip}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>{t.endpoint}</td>
                  <td className="py-2.5 px-3"><Pill label={t.status} tone={t.status === 'connected' ? 'green' : 'muted'} /></td>
                  <td className="py-2.5 pr-4 text-right">
                    <ActionBtns
                      onEdit={() => openCrud('network', 'VPN Tunnel', vpns, setVpns, [
                        { key: 'name', label: 'Name' },
                        { key: 'type', label: 'Type', type: 'select', options: ['wireguard', 'tailscale', 'openvpn'] },
                        { key: 'endpoint', label: 'Endpoint' },
                        { key: 'ip', label: 'Tunnel IP' },
                      ], {}, t)}
                      onDelete={() => removeItem('network', t.name, vpns, setVpns, t.id)}
                    />
                  </td>
                </tr>
              ))}
            </TableShell>
          </div>
        )}

        {/* DIAGNOSTICS */}
        {section === 'diagnostics' && (
          <div className="space-y-4">
            <SectionHeader title="Network Diagnostics (Ping / Traceroute / Nslookup)" />
            <div className="flex flex-wrap gap-2">
              <input value={diagTarget} onChange={(e) => setDiagTarget(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2 text-xs rounded-lg border outline-none" style={inputStyle} />
              {(['Ping', 'Traceroute', 'Nslookup'] as const).map((tool) => (
                <button key={tool} onClick={() => void runDiagnostic(tool)} className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]">
                  {tool}
                </button>
              ))}
            </div>
            <pre className="rounded-xl border p-4 font-mono text-[11px] overflow-x-auto" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>{diagOut}</pre>
          </div>
        )}

        {/* RAW UCI */}
        {section === 'uci' && (
          <div className="space-y-3">
            <SectionHeader title="Raw UCI Config Browser & Editor" sub="Direct edit fallback for any /etc/config/* file" onSave={() => applyConfig(selectedUci)} />
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(luci.rawUci).map((cfg) => (
                <button
                  key={cfg}
                  onClick={() => setSelectedUci(cfg)}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-mono font-medium transition-colors"
                  style={{ background: selectedUci === cfg ? 'var(--unifi-blue)' : 'var(--bg-input)', color: selectedUci === cfg ? '#fff' : 'var(--text-secondary)' }}
                >
                  /etc/config/{cfg}
                </button>
              ))}
            </div>
            <textarea
              value={luci.rawUci[selectedUci] || ''}
              onChange={(e) => setLuci({ ...luci, rawUci: { ...luci.rawUci, [selectedUci]: e.target.value } })}
              rows={13}
              className="w-full p-4 rounded-xl border font-mono text-xs outline-none focus:border-[var(--unifi-blue)]"
              style={inputStyle}
            />
          </div>
        )}
      </div>

      {modal && (
        <CrudModal
          title={modal.title}
          fields={modal.fields}
          initial={modal.initial}
          onSave={modal.onSave}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
