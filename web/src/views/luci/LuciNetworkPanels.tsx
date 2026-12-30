import React, { useState, useEffect } from 'react';
import { Pencil, Trash2, Plus, RotateCw, Square, Wifi, WifiOff, Network, Radio, Plug, Lock } from 'lucide-react';
import { uciAdd, uciCommitAndApply, uciDelete, uciGet, uciRevert, uciSet } from '../../api/uci';
import { detectMode } from '../../api/client';
import { ubusCall } from '../../api/ubus';
import { CrudModal } from './CrudModal';
import { DevicesPanel, GlobalNetworkOptionsPanel } from './DevicesPanel';

const inputCls = 'w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

function SaveBar({ cfg, onReset, onToast }: { cfg: string; onReset: () => void; onToast: (msg: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
      <button
        onClick={async () => {
          const ok = await uciCommitAndApply(cfg);
          onToast(ok ? `Saved & applied '${cfg}' via ubus UCI.` : `Failed to apply '${cfg}' via ubus UCI.`);
        }}
        className="px-4 py-1.5 rounded-[6px] text-xs font-semibold text-white"
        style={{ background: '#38cc65' }}
      >
        Save &amp; Apply
      </button>
      <button
        onClick={() => onToast(`Staged '${cfg}' changes.`)}
        className="px-4 py-1.5 rounded-[6px] border text-xs font-medium"
        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
      >
        Save
      </button>
      <button
        onClick={onReset}
        className="px-4 py-1.5 rounded-[6px] border text-xs font-medium"
        style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
      >
        Reset
      </button>
    </div>
  );
}

/* ================================================================== *
 * 1. INTERFACES (1:1 LuCI /admin/network/network)
 * ================================================================== */
interface IfaceRow {
  id: string;
  name: string;
  subtitle?: string;
  proto: string;
  device: string;
  uptime: string;
  mac: string;
  rx: string;
  tx: string;
  ipv4: string;
  gateway: string;
  dns: string;
  mtu: string;
  up: boolean;
}

const INIT_IFACES: IfaceRow[] = [
  { id: 'if-lan', name: 'lan', proto: 'Static address', device: 'br-lan', uptime: '12d 7h 19m', mac: 'A8:42:A1:10:01:01', rx: '102.1 GiB (98M pkt)', tx: '408.2 GiB (305M pkt)', ipv4: '192.168.2.1/24', gateway: '—', dns: '127.0.0.1', mtu: '1500', up: true },
  { id: 'if-ts', name: 'tailscale', proto: 'Unmanaged', device: 'tailscale0', uptime: '8d 14h 02m', mac: '—', rx: '1.2 GiB (840K pkt)', tx: '920 MiB (610K pkt)', ipv4: '100.94.22.18/32', gateway: '—', dns: '100.100.100.100', mtu: '1280', up: true },
  { id: 'if-vpn-lan', name: 'VPN_LAN', proto: 'Static address', device: 'phy1-ap1', uptime: '—', mac: 'A8:42:A1:10:01:05', rx: '0 B (0 pkt)', tx: '0 B (0 pkt)', ipv4: '192.168.30.1/24', gateway: '—', dns: '10.8.0.1', mtu: '1500', up: false },
  { id: 'if-wan', name: 'wan', proto: 'PPPoE', device: 'pppoe-wan', uptime: '12d 7h 18m', mac: 'A8:42:A1:10:01:00', rx: '412.8 GiB (312M pkt)', tx: '98.4 GiB (141M pkt)', ipv4: '103.82.144.218/32', gateway: '103.82.144.1', dns: '127.0.0.1', mtu: '1492', up: true },
  { id: 'if-wan2', name: 'wan2', proto: 'DHCP client', device: 'lan1', uptime: '3d 4h 11m', mac: 'A8:42:A1:10:01:03', rx: '18.4 GiB (14M pkt)', tx: '4.1 GiB (5.2M pkt)', ipv4: '192.168.1.44/24', gateway: '192.168.1.1', dns: '1.1.1.1', mtu: '1500', up: true },
  { id: 'if-wan6', name: 'wan6', proto: 'DHCPv6 client', device: 'wan', uptime: '12d 7h 18m', mac: 'A8:42:A1:10:01:00', rx: '64.2 GiB (48M pkt)', tx: '12.8 GiB (11M pkt)', ipv4: '2406:7400:.../64', gateway: 'fe80::1', dns: '2606:4700:4700::1111', mtu: '1500', up: true },
  { id: 'if-wan26', name: 'wan26', proto: 'DHCPv6 client', device: 'lan1', uptime: '3d 4h 11m', mac: 'A8:42:A1:10:01:03', rx: '2.1 GiB (1.8M pkt)', tx: '640 MiB (520K pkt)', ipv4: '—', gateway: '—', dns: '—', mtu: '1500', up: true },
  { id: 'if-wg', name: 'WG_VPN', subtitle: 'JP-FREE-24-JP-FREE-24.conf', proto: 'WireGuard VPN', device: 'WG_VPN', uptime: '5d 2h 44m', mac: '—', rx: '4.8 GiB (3.2M pkt)', tx: '1.3 GiB (1.4M pkt)', ipv4: '10.8.0.2/24', gateway: '—', dns: '1.1.1.1', mtu: '1420', up: true },
];

function Rj45MiniIcon({ size = 16, active = true }: { size?: number; active?: boolean }) {
  const stroke = active ? 'var(--text-secondary)' : 'var(--text-muted)';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3l-1.5 2h-5L8 17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M8 8v3M12 8v3M16 8v3" />
    </svg>
  );
}

function getZoneColors(r: IfaceRow): { bg: string; fg: string } {
  const n = r.name.toLowerCase();
  const p = r.proto.toLowerCase();
  if (n === 'lan') return { bg: '#86efac', fg: '#14532d' };
  if (n.startsWith('wan')) return { bg: '#fca5a5', fg: '#7f1d1d' };
  if (n.includes('tailscale')) return { bg: '#93c5fd', fg: '#1e3a8a' };
  if (p.includes('wireguard') || n.startsWith('wg')) return { bg: '#d8b4fe', fg: '#581c87' };
  if (n.includes('vpn') || n.includes('iot') || n.includes('guest')) return { bg: '#a5b4fc', fg: '#312e81' };
  return { bg: 'var(--unifi-blue-soft)', fg: 'var(--unifi-blue)' };
}

function InterfaceAdaptiveBadge({ r }: { r: IfaceRow }) {
  const zone = getZoneColors(r);
  const dev = r.device.toLowerCase();
  const proto = r.proto.toLowerCase();
  const isBridge = dev.startsWith('br-');
  const isPppoe = proto.includes('pppoe') || dev.startsWith('pppoe-');
  const isWg = proto.includes('wireguard') || r.name.toLowerCase().startsWith('wg');
  const isWifi = dev.includes('phy') || dev.includes('wlan') || dev.includes('ap');

  const renderDeviceIcons = () => {
    if (isBridge) {
      return (
        <div className="flex items-center justify-center gap-0.5 text-[var(--text-muted)]">
          <Network size={14} strokeWidth={1.7} />
          <span className="text-[11px] font-medium opacity-75">(</span>
          <Rj45MiniIcon size={14} active={r.up} />
          <Rj45MiniIcon size={14} active={r.up} />
          <Rj45MiniIcon size={14} active={r.up} />
          <Wifi size={13} strokeWidth={1.9} style={{ color: r.up ? 'var(--text-secondary)' : 'var(--text-muted)' }} />
          <span className="text-[11px] font-medium opacity-75">)</span>
        </div>
      );
    }
    if (isPppoe) {
      return (
        <div className="flex items-center justify-center gap-0.5 text-[var(--text-muted)]">
          <Plug size={13} strokeWidth={1.8} />
          <span className="text-[11px] font-medium opacity-75">(</span>
          <Rj45MiniIcon size={15} active={r.up} />
          <span className="text-[11px] font-medium opacity-75">)</span>
        </div>
      );
    }
    if (isWg) {
      return <Lock size={15} strokeWidth={1.8} style={{ color: 'var(--text-secondary)' }} />;
    }
    if (isWifi) {
      return r.up
        ? <Wifi size={15} strokeWidth={1.8} style={{ color: 'var(--text-secondary)' }} />
        : <WifiOff size={15} strokeWidth={1.8} style={{ color: 'var(--text-muted)', opacity: 0.7 }} />;
    }
    return <Rj45MiniIcon size={17} active={r.up} />;
  };

  return (
    <div
      className="w-[116px] shrink-0 rounded-[7px] border overflow-hidden shadow-xs"
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      <div
        className="px-2 py-1 text-center leading-tight"
        style={{ background: zone.bg, color: zone.fg }}
      >
        <div className="text-[11.5px] font-bold truncate">{r.name}</div>
        {r.subtitle && (
          <div className="text-[8.5px] font-medium opacity-85 truncate mt-0.5">{r.subtitle}</div>
        )}
      </div>
      <div className="px-1.5 py-1.5 flex flex-col items-center justify-center gap-1 min-h-[42px]">
        {renderDeviceIcons()}
        <span className="text-[10.5px] font-medium font-mono leading-none truncate max-w-full" style={{ color: 'var(--text-secondary)' }}>
          {r.device}
        </span>
      </div>
    </div>
  );
}

export function InterfacesPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [subTab, setSubTab] = useState<'interfaces' | 'devices' | 'global'>('interfaces');
  const [rows, setRows] = useState<IfaceRow[]>(INIT_IFACES);
  const [edit, setEdit] = useState<IfaceRow | 'new' | null>(null);

  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setRows([]);
      void uciGet('network').then((vals) => {
        if (!active || !vals) return;
        const loaded: IfaceRow[] = [];
        for (const [sec, opt] of Object.entries(vals)) {
          if (opt['.type'] !== 'interface' || sec === 'loopback') continue;
          const proto = String(opt.proto || 'none');
          loaded.push({
            id: sec,
            name: sec,
            proto: proto === 'static' ? 'Static address' : proto === 'dhcp' ? 'DHCP client' : proto === 'dhcpv6' ? 'DHCPv6 client' : proto === 'pppoe' ? 'PPPoE' : proto === 'wireguard' ? 'WireGuard VPN' : proto,
            device: String(opt.device || opt.ifname || sec),
            uptime: '—',
            mac: opt.macaddr ? String(opt.macaddr) : '—',
            rx: '—',
            tx: '—',
            ipv4: opt.ipaddr ? `${String(opt.ipaddr)}${opt.netmask ? ` (${String(opt.netmask)})` : ''}` : '—',
            gateway: opt.gateway ? String(opt.gateway) : '—',
            dns: Array.isArray(opt.dns) ? opt.dns.join(', ') : String(opt.dns || '—'),
            mtu: opt.mtu ? String(opt.mtu) : '1500',
            up: opt.disabled !== '1' && opt.disabled !== 1 && opt.auto !== '0',
          });
        }
        setRows(loaded);
      });
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-4">
      {/* 3-tab LuCI /admin/network/network bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div
          className="inline-flex rounded-[6px] border p-0.5 gap-0.5"
          style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          {([
            ['interfaces', 'Interfaces'],
            ['devices', 'Devices'],
            ['global', 'Global network options'],
          ] as const).map(([id, label]) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className="px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors"
                style={{
                  background: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--unifi-green)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
        {subTab === 'interfaces' && (
          <button onClick={() => setEdit('new')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-semibold text-white bg-[#006fff]">
            <Plus size={13} /> Add new interface...
          </button>
        )}
      </div>

      {subTab === 'devices' && <DevicesPanel onToast={onToast} />}
      {subTab === 'global' && <GlobalNetworkOptionsPanel onToast={onToast} />}

      {subTab === 'interfaces' && (
        <>
          <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.id} className="rounded-[8px] border p-4 grid grid-cols-1 xl:grid-cols-12 gap-3 items-center" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            <div className="xl:col-span-3 flex items-center gap-3">
              <InterfaceAdaptiveBadge r={r} />
              <div className="min-w-0">
                <div className="text-[11px] font-medium flex items-center gap-1.5" style={{ color: r.up ? 'var(--unifi-green)' : 'var(--text-muted)' }}>
                  <span className={`w-1.5 h-1.5 rounded-full ${r.up ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
                  {r.up ? 'Active' : 'Down'}
                </div>
                <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>MTU {r.mtu}</div>
              </div>
            </div>

            <div className="xl:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-[11px]">
              <div><span style={{ color: 'var(--text-muted)' }}>Protocol: </span><b>{r.proto}</b></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Uptime: </span><span className="tabular-nums">{r.uptime}</span></div>
              <div><span style={{ color: 'var(--text-muted)' }}>IPv4: </span><span className="font-mono text-[#006fff]">{r.ipv4}</span></div>
              <div><span style={{ color: 'var(--text-muted)' }}>RX: </span><span className="tabular-nums">{r.rx}</span></div>
              <div><span style={{ color: 'var(--text-muted)' }}>TX: </span><span className="tabular-nums">{r.tx}</span></div>
              <div><span style={{ color: 'var(--text-muted)' }}>MAC: </span><span className="font-mono">{r.mac}</span></div>
            </div>

            <div className="xl:col-span-3 flex flex-wrap xl:justify-end gap-1.5">
              <button onClick={() => onToast(`Restarted interface '${r.name}'.`)} className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <RotateCw size={11} className="inline mr-1" />Restart
              </button>
              <button onClick={async () => { const nextUp = !r.up; await uciSet('network', r.id, { disabled: nextUp ? '0' : '1' }); setRows(rows.map((x) => (x.id === r.id ? { ...x, up: nextUp } : x))); onToast(`${nextUp ? 'Started' : 'Stopped'} '${r.name}' — click Save & Apply to commit.`); }} className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
                <Square size={10} className="inline mr-1" />{r.up ? 'Stop' : 'Start'}
              </button>
              <button onClick={() => setEdit(r)} className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold text-white bg-[#006fff]">
                <Pencil size={11} className="inline mr-1" />Edit
              </button>
              <button onClick={async () => { await uciDelete('network', r.id); setRows(rows.filter((x) => x.id !== r.id)); onToast(`Deleted interface '${r.name}' — click Save & Apply to commit.`); }} className="px-2.5 py-1 rounded-[5px] text-[11px] font-semibold" style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)' }}>
                <Trash2 size={11} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <SaveBar cfg="network" onReset={() => { setRows(INIT_IFACES); onToast('Interfaces reset.'); }} onToast={onToast} />
        </>
      )}

      {edit && (
        <CrudModal
          title={edit === 'new' ? 'Create New Interface' : `Edit Interface: ${edit.name.toUpperCase()}`}
          fields={[
            { key: 'name', label: 'Name' },
            { key: 'proto', label: 'Protocol', type: 'select', options: ['Static address', 'DHCP client', 'PPPoE', 'WireGuard VPN', 'DHCPv6 client'] },
            { key: 'device', label: 'Device' },
            { key: 'ipv4', label: 'IPv4 address / CIDR' },
            { key: 'gateway', label: 'IPv4 gateway' },
            { key: 'dns', label: 'Custom DNS servers' },
            { key: 'mtu', label: 'Override MTU' },
            { key: 'mac', label: 'Override MAC address' },
          ]}
          initial={edit === 'new' ? { name: '', proto: 'Static address', device: 'br-lan.30', ipv4: '192.168.30.1/24', gateway: '', dns: '1.1.1.1', mtu: '1500', mac: '', rx: '0 B', tx: '0 B', uptime: '0s', up: true } : { ...edit }}
          onSave={async (vals) => {
            const p = String(vals.proto || 'Static address').toLowerCase();
            const protoKey = p.includes('pppoe') ? 'pppoe' : p.includes('dhcpv6') ? 'dhcpv6' : p.includes('dhcp') ? 'dhcp' : p.includes('wireguard') ? 'wireguard' : 'static';
            const uciPayload: Record<string, unknown> = {
              proto: protoKey,
              device: String(vals.device || ''),
              ...(vals.ipv4 && String(vals.ipv4) !== '—' ? { ipaddr: String(vals.ipv4).split('/')[0] } : {}),
              ...(vals.gateway && String(vals.gateway) !== '—' ? { gateway: String(vals.gateway) } : {}),
              ...(vals.dns && String(vals.dns) !== '—' ? { dns: String(vals.dns).split(',').map((s) => s.trim()).filter(Boolean) } : {}),
              ...(vals.mtu ? { mtu: String(vals.mtu) } : {}),
              ...(vals.mac && String(vals.mac) !== '—' ? { macaddr: String(vals.mac) } : {}),
            };
            if (edit === 'new') {
              const secName = String(vals.name || `if_${Date.now()}`).replace(/[^a-zA-Z0-9_]/g, '_');
              const sec = await uciAdd('network', 'interface', secName, uciPayload);
              setRows([...rows, { id: sec || secName, ...(vals as Omit<IfaceRow, 'id'>) }]);
            } else {
              await uciSet('network', edit.id, uciPayload);
              setRows(rows.map((x) => (x.id === edit.id ? { ...x, ...(vals as Partial<IfaceRow>) } : x)));
            }
            setEdit(null);
            onToast('Staged interface changes — click Save & Apply to commit.');
          }}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

/* ================================================================== *
 * 2. WIRELESS (1:1 LuCI /admin/network/wireless)
 * ================================================================== */
interface WifiSsidRow {
  id: string;
  uciSection?: string;
  radio: string;
  ssid: string;
  bssid: string;
  mode: string;
  encryption: string;
  network: string;
  channel: string;
  width: string;
  txpower: string;
  clients: number;
  signal: string;
  enabled: boolean;
}

interface AssocStation {
  network: string;
  mac: string;
  host: string;
  signalNoise: string;
  rxTxRate: string;
}

const INIT_SSIDS: WifiSsidRow[] = [
  { id: 'ws1', radio: 'radio0', ssid: 'Ajay Niwas 2.4', bssid: '28:A9:15:8D:C5:2C', mode: 'Master', encryption: 'WPA3 SAE (CCMP)', network: 'lan', channel: '1', width: 'HE40', txpower: '20 dBm', clients: 2, signal: '-58 / -92 dBm', enabled: true },
  { id: 'ws2', radio: 'radio1', ssid: 'Ajay Niwas Mesh', bssid: '28:A9:15:8D:C5:2D', mode: 'Master', encryption: 'WPA3 SAE (CCMP)', network: 'lan', channel: '153', width: 'HE160', txpower: '23 dBm', clients: 5, signal: '-51 / -95 dBm', enabled: false },
  { id: 'ws3', radio: 'radio1', ssid: 'Ajay Niwas VPN', bssid: '28:A9:15:8D:C5:2E', mode: 'Master', encryption: 'WPA3 SAE (CCMP)', network: 'VPN_LAN', channel: '153', width: 'HE160', txpower: '23 dBm', clients: 0, signal: '—', enabled: false },
];

export function WirelessPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [ssids, setSsids] = useState<WifiSsidRow[]>(INIT_SSIDS);
  const [edit, setEdit] = useState<{ mode: 'new'; radio: string } | { mode: 'edit'; row: WifiSsidRow } | null>(null);
  const [stations, setStations] = useState<AssocStation[]>([]);

  const [radios, setRadios] = useState<{ id: string; title: string; hw: string; band: string }[]>([
    { id: 'radio0', title: 'radio0', hw: 'Qualcomm Atheros IPQ9574 802.11ax/b/g/n', band: 'Channel: 1 (2.412 GHz) | Bitrate: ? Mbit/s' },
    { id: 'radio1', title: 'radio1', hw: 'Qualcomm Atheros QCN6024/9024/9074 802.11ac/ax/n', band: 'Channel: 153 (5.765 GHz) | Bitrate: ? Mbit/s' },
  ]);

  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setSsids([]);
      setRadios([]);
      setStations([]);

      void uciGet('wireless').then((vals) => {
        if (!active || !vals) return;
        const loadedRadios: { id: string; title: string; hw: string; band: string }[] = [];
        const loaded: WifiSsidRow[] = [];
        for (const [sec, opt] of Object.entries(vals)) {
          if (opt['.type'] === 'wifi-device') {
            const band = String(opt.band || (String(opt.hwmode || '').includes('a') ? '5g' : '2g'));
            const htmode = String(opt.htmode || '');
            const ch = String(opt.channel || 'auto');
            loadedRadios.push({
              id: sec,
              title: sec,
              hw: `${band === '5g' ? '5 GHz' : band === '6g' ? '6 GHz' : '2.4 GHz'} Radio${htmode ? ` (${htmode})` : ''}`,
              band: `Channel: ${ch}`,
            });
          } else if (opt['.type'] === 'wifi-iface') {
            loaded.push({
              id: sec,
              uciSection: sec,
              radio: String(opt.device || 'radio0'),
              ssid: String(opt.ssid || sec),
              bssid: opt.macaddr ? String(opt.macaddr) : '—',
              mode: String(opt.mode || 'ap').toLowerCase() === 'ap' ? 'Master' : String(opt.mode),
              encryption: String(opt.encryption || 'none'),
              network: Array.isArray(opt.network) ? opt.network.join(', ') : String(opt.network || 'lan'),
              channel: 'auto',
              width: 'auto',
              txpower: 'auto',
              clients: 0,
              signal: '—',
              enabled: opt.disabled !== '1' && opt.disabled !== 1 && opt.disabled !== true,
            });
          }
        }
        if (loadedRadios.length > 0) setRadios(loadedRadios);
        setSsids(loaded);
      });

      void ubusCall<{ clients?: Array<{ name?: string; mac?: string; connection?: string; port_or_ssid?: string; online?: boolean; signal_dbm?: number; phy_rate_mbps?: number }> }>('unifi-lookout', 'clients', {})
        .then((res) => {
          if (!active || !Array.isArray(res?.clients)) return;
          setStations(
            res.clients
              .filter((c) => c.online && (c.connection === '5GHz' || c.connection === '2.4GHz'))
              .map((c) => ({
                network: c.port_or_ssid || c.connection || 'Wi-Fi',
                mac: (c.mac || '—').toUpperCase(),
                host: c.name || '—',
                signalNoise: typeof c.signal_dbm === 'number' ? `${c.signal_dbm} dBm` : '—',
                rxTxRate: typeof c.phy_rate_mbps === 'number' ? `${c.phy_rate_mbps} Mbit/s` : '—',
              }))
          );
        })
        .catch(() => {});
    });
    return () => { active = false; };
  }, []);

  const toggleEnabled = async (s: WifiSsidRow) => {
    const nextEnabled = !s.enabled;
    if (s.uciSection) {
      const ok = await uciSet('wireless', s.uciSection, { disabled: nextEnabled ? '0' : '1' });
      if (!ok) {
        onToast(`Failed to toggle ${s.ssid} on router.`);
        return;
      }
    }
    setSsids((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled: nextEnabled } : x)));
    onToast(`${nextEnabled ? 'Enabled' : 'Disabled'} ${s.ssid} — click Save & Apply to commit.`);
  };

  const removeSsid = async (s: WifiSsidRow) => {
    if (s.uciSection) {
      const ok = await uciDelete('wireless', s.uciSection);
      if (!ok) {
        onToast(`Failed to remove ${s.ssid} on router.`);
        return;
      }
    }
    setSsids((prev) => prev.filter((x) => x.id !== s.id));
    onToast(`Removed ${s.ssid} — click Save & Apply to commit.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-[15px] font-semibold">Wireless Overview</h2>
      </div>

      {radios.map((rad) => {
        const list = ssids.filter((s) => s.radio === rad.id);
        return (
          <div key={rad.id} className="space-y-0 border rounded-[8px] overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            {/* Radio header */}
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b" style={{ background: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[74px] flex items-center gap-1.5 text-[11px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                  <Radio size={14} className="text-[#006fff]" />
                  <span>{rad.title}</span>
                </div>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{rad.hw}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{rad.band}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onToast(`Restarted ${rad.title}.`)}
                  className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-card-hover)]"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  Restart
                </button>
                <button
                  onClick={() => onToast(`Scanning nearby channels on ${rad.title}...`)}
                  className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-card-hover)]"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--unifi-green)' }}
                >
                  Scan
                </button>
                <button
                  onClick={() => setEdit({ mode: 'new', radio: rad.id })}
                  className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-card-hover)]"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--unifi-green)' }}
                >
                  Add
                </button>
              </div>
            </div>

            {/* SSID rows */}
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {list.map((s) => (
                <div key={s.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-[240px]">
                    <div className="w-[74px] flex items-center gap-1.5 shrink-0 text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {s.enabled ? (
                        <>
                          <Wifi size={14} style={{ color: 'var(--unifi-green)' }} />
                          <span>{s.signal.split('/')[0].trim()}</span>
                        </>
                      ) : (
                        <>
                          <WifiOff size={14} style={{ color: 'var(--unifi-red)', opacity: 0.7 }} />
                          <span>disabled</span>
                        </>
                      )}
                    </div>
                    <div>
                      <div className="text-[12px]" style={{ color: 'var(--text-primary)' }}>
                        <b>SSID:</b> {s.ssid} <span className="mx-1" style={{ color: 'var(--border)' }}>|</span> <b>Mode:</b> {s.mode}
                      </div>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {s.enabled ? (
                          <>
                            <b>BSSID:</b> <span className="font-mono">{s.bssid}</span> <span className="mx-1">|</span> <b>Encryption:</b> {s.encryption}
                          </>
                        ) : (
                          <>
                            <b>BSSID:</b> <span className="font-mono">{s.bssid}</span> <span className="mx-1">|</span> <b>Encryption:</b> {s.encryption}
                            <div className="italic mt-0.5" style={{ color: 'var(--text-muted)' }}>Wireless is not associated</div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => void toggleEnabled(s)}
                      className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-card-hover)]"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                    >
                      {s.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => setEdit({ mode: 'edit', row: s })}
                      className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-card-hover)]"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--unifi-green)' }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => void removeSsid(s)}
                      className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--unifi-red-soft)]"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--unifi-red)' }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* Associated Stations Table */}
      <div className="space-y-2 pt-2">
        <h3 className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Associated Stations</h3>
        <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <th className="py-2 pr-3 font-semibold">Network</th>
                <th className="py-2 px-3 font-semibold">MAC address</th>
                <th className="py-2 px-3 font-semibold">Host</th>
                <th className="py-2 px-3 font-semibold">Signal / Noise</th>
                <th className="py-2 pl-3 font-semibold">RX Rate / TX Rate</th>
              </tr>
            </thead>
            <tbody>
              {stations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                    No information available
                  </td>
                </tr>
              ) : (
                stations.map((st) => (
                  <tr key={st.mac} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-2 pr-3 font-medium">{st.network}</td>
                    <td className="py-2 px-3 font-mono">{st.mac}</td>
                    <td className="py-2 px-3">{st.host}</td>
                    <td className="py-2 px-3 tabular-nums">{st.signalNoise}</td>
                    <td className="py-2 pl-3 tabular-nums">{st.rxTxRate}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SaveBar
        cfg="wireless"
        onReset={async () => {
          await uciRevert('wireless');
          setSsids(INIT_SSIDS);
          onToast('Reverted wireless changes.');
        }}
        onToast={onToast}
      />

      {edit && (
        <CrudModal
          title={edit.mode === 'new' ? `Add Wireless Network (${edit.radio})` : `Edit ${edit.row.ssid}`}
          fields={[
            { key: 'radio', label: 'Radio', type: 'select', options: ['radio0', 'radio1'] },
            { key: 'ssid', label: 'ESSID' },
            { key: 'mode', label: 'Mode', type: 'select', options: ['Master', 'Client', 'Mesh Point'] },
            { key: 'encryption', label: 'Encryption', type: 'select', options: ['WPA3 SAE (CCMP)', 'WPA2/WPA3 Mixed (SAE)', 'WPA2 PSK (CCMP)', 'Open'] },
            { key: 'network', label: 'Network' },
            { key: 'channel', label: 'Channel' },
            { key: 'width', label: 'Width', type: 'select', options: ['HE20', 'HE40', 'HE80', 'HE160'] },
            { key: 'txpower', label: 'TX Power' },
            { key: 'enabled', label: 'Enabled', type: 'checkbox' },
          ]}
          initial={
            edit.mode === 'new'
              ? { radio: edit.radio, ssid: 'Guest-WiFi', bssid: '—', mode: 'Master', encryption: 'WPA3 SAE (CCMP)', network: 'lan', channel: edit.radio === 'radio0' ? '6' : '36', width: 'HE80', txpower: '20 dBm', clients: 0, signal: '—', enabled: true }
              : { ...edit.row }
          }
          onSave={async (vals) => {
            const uciPayload = {
              device: String(vals.radio || 'radio0'),
              mode: String(vals.mode || 'Master').toLowerCase() === 'master' ? 'ap' : String(vals.mode).toLowerCase(),
              ssid: String(vals.ssid || ''),
              encryption: String(vals.encryption || 'sae-mixed'),
              network: String(vals.network || 'lan'),
              disabled: vals.enabled ? '0' : '1',
            };
            if (edit.mode === 'new') {
              const sec = await uciAdd('wireless', 'wifi-iface', undefined, uciPayload);
              if (!sec) {
                onToast('Failed to add SSID on router.');
                return;
              }
              setSsids((prev) => [...prev, { id: sec, uciSection: sec, ...(vals as Omit<WifiSsidRow, 'id'>) }]);
            } else {
              if (edit.row.uciSection) {
                const ok = await uciSet('wireless', edit.row.uciSection, uciPayload);
                if (!ok) {
                  onToast('Failed to update SSID on router.');
                  return;
                }
              }
              setSsids((prev) => prev.map((x) => (x.id === edit.row.id ? { ...x, ...(vals as Partial<WifiSsidRow>) } : x)));
            }
            setEdit(null);
            onToast('Staged wireless changes — click Save & Apply to commit.');
          }}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

/* ================================================================== *
 * 3. DHCP & DNS (1:1 LuCI /admin/network/dhcp tabbed)
 * ================================================================== */
export function DhcpDnsPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'general' | 'forwards' | 'leases' | 'hostnames' | 'filter' | 'advanced'>('general');
  const [general, setGeneral] = useState({
    domainNeeded: true,
    authoritative: true,
    localService: true,
    rebindProtection: true,
    domain: 'lan',
    local: '/lan/',
    leaseFile: '/tmp/dhcp.leases',
    forwards: '127.0.0.1#5353',
    cacheSize: '1000',
    dnsPort: '53',
    logQueries: true,
    logAsync: true,
  });
  const [leases, setLeases] = useState([
    { id: 'l1', name: 'Workstation-PC', mac: '04:D9:F5:88:12:CA', ip: '192.168.2.20', time: 'infinite' },
    { id: 'l2', name: 'Proxmox-Homelab', mac: '74:86:7A:14:9B:31', ip: '192.168.2.10', time: 'infinite' },
    { id: 'l3', name: 'Home-NAS', mac: '00:11:32:C4:88:1F', ip: '192.168.2.12', time: 'infinite' },
  ]);
  const [hosts, setHosts] = useState([
    { id: 'h1', domain: 'router.lan', ip: '192.168.2.1' },
    { id: 'h2', domain: 'adguard.lan', ip: '192.168.2.1' },
  ]);
  const [modal, setModal] = useState<'lease' | 'host' | null>(null);

  return (
    <div className="space-y-4">
      <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-[16px] font-semibold">DHCP and DNS</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Dnsmasq is a lightweight DHCP server and DNS forwarder</p>
      </div>

      <div className="inline-flex flex-wrap p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
        {([
          ['general', 'General Settings'],
          ['forwards', 'Forwards'],
          ['leases', 'Static Leases'],
          ['hostnames', 'Hostnames'],
          ['filter', 'Filter'],
          ['advanced', 'Advanced'],
        ] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors" style={{ background: tab === id ? 'var(--unifi-blue)' : 'transparent', color: tab === id ? '#fff' : 'var(--text-secondary)' }}>
            {label}
          </button>
        ))}
      </div>

      {(tab === 'general' || tab === 'forwards' || tab === 'filter' || tab === 'advanced') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div className="space-y-1.5"><label className="unifi-label block">Local domain</label><input value={general.domain} onChange={(e) => setGeneral({ ...general, domain: e.target.value })} className={inputCls} style={inputStyle} /></div>
          <div className="space-y-1.5"><label className="unifi-label block">Local server</label><input value={general.local} onChange={(e) => setGeneral({ ...general, local: e.target.value })} className={inputCls} style={inputStyle} /></div>
          <div className="space-y-1.5 sm:col-span-2"><label className="unifi-label block">DNS forwardings</label><input value={general.forwards} onChange={(e) => setGeneral({ ...general, forwards: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} /></div>
          <div className="space-y-1.5"><label className="unifi-label block">Cache size</label><input value={general.cacheSize} onChange={(e) => setGeneral({ ...general, cacheSize: e.target.value })} className={inputCls} style={inputStyle} /></div>
          <div className="space-y-1.5"><label className="unifi-label block">DNS server port</label><input value={general.dnsPort} onChange={(e) => setGeneral({ ...general, dnsPort: e.target.value })} className={inputCls} style={inputStyle} /></div>
          {([
            ['domainNeeded', 'Domain required'],
            ['authoritative', 'Authoritative DHCP'],
            ['rebindProtection', 'Rebind protection'],
            ['logQueries', 'Log queries'],
          ] as const).map(([k, label]) => (
            <label key={k} className="flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <span className="font-medium">{label}</span>
              <input type="checkbox" className="accent-[#38cc65]" checked={general[k]} onChange={(e) => setGeneral({ ...general, [k]: e.target.checked })} />
            </label>
          ))}
        </div>
      )}

      {tab === 'leases' && (
        <div className="space-y-3">
          <button onClick={() => setModal('lease')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-semibold text-white bg-[#006fff]"><Plus size={13} /> Add Static Lease</button>
          <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}><th className="py-2 px-4 unifi-label">Hostname</th><th className="py-2 px-3 unifi-label">MAC</th><th className="py-2 px-3 unifi-label">IPv4</th><th className="py-2 px-3 unifi-label">Lease</th><th className="py-2 px-4 text-right unifi-label">Delete</th></tr></thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {leases.map((l) => (
                  <tr key={l.id}><td className="py-2 px-4 font-semibold">{l.name}</td><td className="py-2 px-3 font-mono text-[11px]">{l.mac}</td><td className="py-2 px-3 font-mono text-[11px] text-[#006fff]">{l.ip}</td><td className="py-2 px-3">{l.time}</td><td className="py-2 px-4 text-right"><button onClick={() => setLeases(leases.filter((x) => x.id !== l.id))} className="text-[var(--unifi-red)] p-1"><Trash2 size={13} /></button></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'hostnames' && (
        <div className="space-y-3">
          <button onClick={() => setModal('host')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-semibold text-white bg-[#006fff]"><Plus size={13} /> Add Hostname</button>
          <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}><th className="py-2 px-4 unifi-label">Hostname</th><th className="py-2 px-3 unifi-label">IP address</th><th className="py-2 px-4 text-right unifi-label">Delete</th></tr></thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {hosts.map((h) => (
                  <tr key={h.id}><td className="py-2 px-4 font-mono font-semibold">{h.domain}</td><td className="py-2 px-3 font-mono text-[#006fff]">{h.ip}</td><td className="py-2 px-4 text-right"><button onClick={() => setHosts(hosts.filter((x) => x.id !== h.id))} className="text-[var(--unifi-red)] p-1"><Trash2 size={13} /></button></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SaveBar cfg="dhcp" onReset={() => onToast('DHCP & DNS reset.')} onToast={onToast} />

      {modal === 'lease' && (
        <CrudModal title="Add Static Lease" fields={[{ key: 'name', label: 'Hostname' }, { key: 'mac', label: 'MAC Address' }, { key: 'ip', label: 'IPv4 Address' }, { key: 'time', label: 'Lease Time' }]} initial={{ name: '', mac: '', ip: '192.168.2.', time: 'infinite' }} onSave={(v) => { setLeases([...leases, { id: `l-${Date.now()}`, ...(v as Omit<typeof leases[number], 'id'>) }]); setModal(null); }} onClose={() => setModal(null)} />
      )}
      {modal === 'host' && (
        <CrudModal title="Add Hostname" fields={[{ key: 'domain', label: 'Domain' }, { key: 'ip', label: 'IP Address' }]} initial={{ domain: '', ip: '192.168.2.' }} onSave={(v) => { setHosts([...hosts, { id: `h-${Date.now()}`, ...(v as Omit<typeof hosts[number], 'id'>) }]); setModal(null); }} onClose={() => setModal(null)} />
      )}
    </div>
  );
}

/* ================================================================== *
 * 4. FIREWALL (1:1 LuCI /admin/network/firewall tabbed)
 * ================================================================== */
export function FirewallPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'general' | 'forwards' | 'rules' | 'nat'>('general');
  const [synFlood, setSynFlood] = useState(true);
  const [dropInvalid, setDropInvalid] = useState(true);
  const [offload, setOffload] = useState<'none' | 'sw' | 'hw'>('hw');
  const [zones, setZones] = useState([
    { id: 'z1', name: 'lan ⇒ wan', input: 'ACCEPT', output: 'ACCEPT', forward: 'ACCEPT', masq: false },
    { id: 'z2', name: 'wan ⇒ REJECT', input: 'REJECT', output: 'ACCEPT', forward: 'REJECT', masq: true },
    { id: 'z3', name: 'iot ⇒ wan', input: 'REJECT', output: 'ACCEPT', forward: 'ACCEPT', masq: false },
  ]);
  const [forwards, setForwards] = useState([
    { id: 'pf1', name: 'WireGuard Server', proto: 'UDP', srcPort: '51820', dest: '192.168.2.1:51820', enabled: true },
    { id: 'pf2', name: 'PS5 Remote Play', proto: 'UDP', srcPort: '8572', dest: '192.168.2.62:8572', enabled: false },
  ]);
  const [rules, setRules] = useState([
    { id: 'r1', name: 'Allow-DHCP-Renew', match: 'wan → router (UDP 68)', action: 'ACCEPT', enabled: true },
    { id: 'r2', name: 'Block-IoT-to-LAN', match: 'iot → lan (any)', action: 'REJECT', enabled: true },
  ]);

  return (
    <div className="space-y-4">
      <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-[16px] font-semibold">Firewall (fw4 / nftables)</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Zones, Port Forwards, Traffic Rules, NAT &amp; Hardware Flow Offloading</p>
      </div>

      <div className="inline-flex flex-wrap p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
        {([
          ['general', 'General Settings'],
          ['forwards', 'Port Forwards'],
          ['rules', 'Traffic Rules'],
          ['nat', 'NAT Rules'],
        ] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors" style={{ background: tab === id ? 'var(--unifi-blue)' : 'transparent', color: tab === id ? '#fff' : 'var(--text-secondary)' }}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="flex items-center justify-between px-3 py-2.5 rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <span>Enable SYN-flood protection</span>
              <input type="checkbox" className="accent-[#38cc65]" checked={synFlood} onChange={(e) => setSynFlood(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between px-3 py-2.5 rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <span>Drop invalid packets</span>
              <input type="checkbox" className="accent-[#38cc65]" checked={dropInvalid} onChange={(e) => setDropInvalid(e.target.checked)} />
            </label>
            <select value={offload} onChange={(e) => setOffload(e.target.value as 'none' | 'sw' | 'hw')} className={inputCls} style={inputStyle}>
              <option value="none">Flow Offloading: Off</option>
              <option value="sw">Software flow offloading</option>
              <option value="hw">Hardware flow offloading</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full text-left text-xs">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}><th className="py-2 px-4 unifi-label">Zone ⇒ Forwardings</th><th className="py-2 px-3 unifi-label">Input</th><th className="py-2 px-3 unifi-label">Output</th><th className="py-2 px-3 unifi-label">Forward</th><th className="py-2 px-3 unifi-label">Masquerading</th></tr></thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {zones.map((z) => (
                  <tr key={z.id}>
                    <td className="py-2.5 px-4 font-semibold">{z.name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{z.input}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{z.output}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{z.forward}</td>
                    <td className="py-2.5 px-3"><input type="checkbox" className="accent-[#38cc65]" checked={z.masq} onChange={() => setZones(zones.map((x) => (x.id === z.id ? { ...x, masq: !x.masq } : x)))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'forwards' && (
        <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}><th className="py-2 px-4 unifi-label">Name</th><th className="py-2 px-3 unifi-label">Proto</th><th className="py-2 px-3 unifi-label">External</th><th className="py-2 px-3 unifi-label">Destination</th><th className="py-2 px-4 text-right unifi-label">Enabled</th></tr></thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {forwards.map((pf) => (
                <tr key={pf.id}>
                  <td className="py-2.5 px-4 font-semibold">{pf.name}</td>
                  <td className="py-2.5 px-3">{pf.proto}</td>
                  <td className="py-2.5 px-3 font-mono">:{pf.srcPort}</td>
                  <td className="py-2.5 px-3 font-mono text-[#006fff]">{pf.dest}</td>
                  <td className="py-2.5 px-4 text-right"><input type="checkbox" className="accent-[#38cc65]" checked={pf.enabled} onChange={() => setForwards(forwards.map((x) => (x.id === pf.id ? { ...x, enabled: !x.enabled } : x)))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'rules' && (
        <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}><th className="py-2 px-4 unifi-label">Name</th><th className="py-2 px-3 unifi-label">Match</th><th className="py-2 px-3 unifi-label">Action</th><th className="py-2 px-4 text-right unifi-label">Enabled</th></tr></thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4 font-semibold">{r.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{r.match}</td>
                  <td className="py-2.5 px-3 font-semibold" style={{ color: r.action === 'ACCEPT' ? 'var(--unifi-green)' : 'var(--unifi-red)' }}>{r.action}</td>
                  <td className="py-2.5 px-4 text-right"><input type="checkbox" className="accent-[#38cc65]" checked={r.enabled} onChange={() => setRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'nat' && (
        <div className="rounded-[8px] border p-5 text-xs" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
          Custom SNAT / MASQUERADE rules managed via `fw4` (`nftables`). Add rules directly here or via Raw UCI Editor (`/etc/config/firewall`).
        </div>
      )}

      <SaveBar cfg="firewall" onReset={() => onToast('Firewall config reset.')} onToast={onToast} />
    </div>
  );
}
