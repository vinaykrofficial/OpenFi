import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Network, Plug, Lock, Wifi, X, Plus, Trash2, ChevronDown } from 'lucide-react';
import { uciAdd, uciCommitAndApply, uciDelete, uciGet, uciRevert, uciSet } from '../../api/uci';
import { detectMode } from '../../api/client';

export interface NetworkDeviceRow {
  id: string;
  uciSection?: string;
  name: string;
  type: 'Bridge device' | 'Network device' | 'Tunnel device' | '802.1q VLAN';
  linkSpeed: string;
  mac: string;
  mtu: string;
  description: string;
  // Bridge options
  bridgePorts: string[];
  bringUpEmpty: boolean;
  priority: string;
  ageingTime: string;
  stp: boolean;
  helloInterval: string;
  forwardDelay: string;
  maxAge: string;
  igmpSnooping: boolean;
  multicastQuerier: boolean;
  vlanFiltering: boolean;
  vlans: { id: string; local: boolean; ports: Record<string, 'u' | 't' | '-'> }[];
  // Common options
  autoNeg: string;
  rxFlow: string;
  txFlow: string;
  txQueueLen: string;
  enableIpv6: string;
  ipv6Mtu: string;
  dadTransmits: string;
  // Advanced options
  promisc: string;
  rpFilter: string;
  acceptLocal: string;
  sendRedirects: string;
  honorGarp: string;
  dropGarp: string;
  neighValid: string;
  neighStale: string;
  minArpValid: string;
  ipv6Seg6: string;
  dropUnsolicitedNa: string;
  multicastSupport: string;
  forceIgmp: string;
  forceMld: string;
}

const ALL_PORTS = [
  { id: 'lan1', label: 'Ethernet Adapter: "lan1" (wan2, wan26)' },
  { id: 'lan2', label: 'Ethernet Adapter: "lan2"' },
  { id: 'lan3', label: 'Ethernet Adapter: "lan3"' },
  { id: 'lan4', label: 'Ethernet Adapter: "lan4"' },
  { id: 'wan', label: 'Ethernet Adapter: "wan" (wan6)' },
  { id: 'pppoe-wan', label: 'Tunnel Interface: "pppoe-wan" (wan)' },
  { id: 'tailscale0', label: 'Tunnel Interface: "tailscale0" (tailscale)' },
  { id: 'WG_VPN', label: 'WireGuard Interface: "WG_VPN" (WG_VPN)' },
  { id: 'phy1-ap1', label: 'Wireless Adapter: "phy1-ap1" (VPN_LAN)' },
];

const mkDefaults = (overrides: Partial<NetworkDeviceRow> & Pick<NetworkDeviceRow, 'id' | 'name' | 'type'>): NetworkDeviceRow => ({
  linkSpeed: '—',
  mac: '—',
  mtu: '1500',
  description: '',
  bridgePorts: [],
  bringUpEmpty: false,
  priority: '32767',
  ageingTime: '30',
  stp: false,
  helloInterval: '2',
  forwardDelay: '15',
  maxAge: '20',
  igmpSnooping: false,
  multicastQuerier: false,
  vlanFiltering: false,
  vlans: [{ id: '1', local: true, ports: { lan1: 'u', lan2: 'u', lan3: 'u', lan4: 'u', wan: '-' } }],
  autoNeg: 'automatic (enabled)',
  rxFlow: 'default',
  txFlow: 'default',
  txQueueLen: '1000',
  enableIpv6: 'automatic (enabled)',
  ipv6Mtu: '1492',
  dadTransmits: '1',
  promisc: 'automatic (disabled)',
  rpFilter: 'disabled',
  acceptLocal: 'automatic (disabled)',
  sendRedirects: 'automatic (enabled)',
  honorGarp: 'automatic (disabled)',
  dropGarp: 'automatic (disabled)',
  neighValid: '30000',
  neighStale: '60',
  minArpValid: '0',
  ipv6Seg6: 'automatic (disabled)',
  dropUnsolicitedNa: 'automatic (disabled)',
  multicastSupport: 'automatic (enabled)',
  forceIgmp: 'No enforcement',
  forceMld: 'No enforcement',
  ...overrides,
});

const INIT_DEVICES: NetworkDeviceRow[] = [
  mkDefaults({ id: 'd-br-lan', name: 'br-lan', type: 'Bridge device', linkSpeed: '1 Gbit/s', mac: '28:A9:15:8D:C5:28', mtu: '1500', bridgePorts: ['lan2', 'lan3', 'lan4'] }),
  mkDefaults({ id: 'd-wan', name: 'wan', type: 'Network device', linkSpeed: '1 Gbit/s', mac: 'B4:86:18:AA:41:28', mtu: '1500' }),
  mkDefaults({ id: 'd-lan1', name: 'lan1', type: 'Network device', linkSpeed: '1 Gbit/s', mac: '28:A9:15:8D:C5:28', mtu: '1500' }),
  mkDefaults({ id: 'd-lan2', name: 'lan2', type: 'Network device', linkSpeed: '1 Gbit/s', mac: '28:A9:15:8D:C5:28', mtu: '1500' }),
  mkDefaults({ id: 'd-lan3', name: 'lan3', type: 'Network device', linkSpeed: '1 Gbit/s', mac: '28:A9:15:8D:C5:28', mtu: '1500' }),
  mkDefaults({ id: 'd-lan4', name: 'lan4', type: 'Network device', linkSpeed: '1 Gbit/s', mac: '28:A9:15:8D:C5:28', mtu: '1500' }),
  mkDefaults({ id: 'd-pppoe', name: 'pppoe-wan', type: 'Tunnel device', mtu: '1492' }),
  mkDefaults({ id: 'd-ts', name: 'tailscale0', type: 'Tunnel device', mtu: '1280' }),
  mkDefaults({ id: 'd-wg', name: 'WG_VPN', type: 'Network device', mtu: '1420', description: 'JP-FREE-24-JP-FREE-24.conf' }),
  mkDefaults({ id: 'd-ap', name: 'phy1-ap1', type: 'Network device', mac: '28:A9:15:8D:C5:2C', mtu: '1500' }),
];

function Rj45Mini({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-3l-1.5 2h-5L8 17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
      <path d="M8 8v3M12 8v3M16 8v3" />
    </svg>
  );
}

function DeviceTypeIcon({ name, type }: { name: string; type: NetworkDeviceRow['type'] }) {
  const n = name.toLowerCase();
  if (type === 'Bridge device' || n.startsWith('br-')) return <Network size={14} style={{ color: 'var(--text-secondary)' }} />;
  if (n.startsWith('pppoe-')) return <Plug size={13} style={{ color: 'var(--text-secondary)' }} />;
  if (n.startsWith('wg')) return <Lock size={13} style={{ color: 'var(--text-secondary)' }} />;
  if (n.includes('phy') || n.includes('wlan')) return <Wifi size={13} style={{ color: 'var(--text-secondary)' }} />;
  return <Rj45Mini size={14} />;
}

const inputCls = 'w-full px-2.5 py-1.5 text-xs rounded-[5px] border outline-none transition-colors focus:border-[var(--unifi-green)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

function FormRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-2 py-2 items-start">
      <label className="text-xs font-medium pt-1.5 text-left sm:text-right sm:pr-3" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </label>
      <div className="space-y-1">
        {children}
        {hint && <p className="text-[10.5px] leading-snug" style={{ color: 'var(--text-muted)' }}>{hint}</p>}
      </div>
    </div>
  );
}

function boolFromUci(v: unknown): boolean {
  return v === true || v === '1' || v === 1 || v === 'true';
}

function tristateFromUci(v: unknown, def: string): string {
  if (v === '1' || v === 1 || v === true) return 'enabled';
  if (v === '0' || v === 0 || v === false) return 'disabled';
  return def;
}

function tristateToUci(v: string): string | undefined {
  if (v === 'enabled') return '1';
  if (v === 'disabled') return '0';
  return undefined;
}

function deviceRowToUci(d: NetworkDeviceRow): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: d.name,
    type: d.type === 'Bridge device' ? 'bridge' : d.type === '802.1q VLAN' ? '8021q' : undefined,
    mtu: d.mtu || undefined,
    macaddr: d.mac && d.mac !== '—' ? d.mac : undefined,
    txqueuelen: d.txQueueLen || undefined,
    autoneg: tristateToUci(d.autoNeg),
    rxpause: d.rxFlow === 'enabled' ? '1' : d.rxFlow === 'disabled' ? '0' : undefined,
    txpause: d.txFlow === 'enabled' ? '1' : d.txFlow === 'disabled' ? '0' : undefined,
    promisc: tristateToUci(d.promisc),
    rpfilter: d.rpFilter === 'strict' ? '1' : d.rpFilter === 'loose' ? '2' : undefined,
    acceptlocal: tristateToUci(d.acceptLocal),
    sendredirects: tristateToUci(d.sendRedirects),
    arp_accept: tristateToUci(d.honorGarp),
    drop_gratuitous_arp: tristateToUci(d.dropGarp),
    neighreachabletime: d.neighValid || undefined,
    neighgcstaletime: d.neighStale || undefined,
    dadtransmits: d.dadTransmits || undefined,
    ipv6segmentrouting: tristateToUci(d.ipv6Seg6),
    drop_unsolicited_na: tristateToUci(d.dropUnsolicitedNa),
    multicast: tristateToUci(d.multicastSupport),
    igmpversion: d.forceIgmp.startsWith('IGMPv') ? d.forceIgmp.slice(5) : undefined,
    mldversion: d.forceMld.startsWith('MLDv') ? d.forceMld.slice(4) : undefined,
  };
  if (d.type === 'Bridge device') {
    out.ports = d.bridgePorts;
    out.bridge_empty = d.bringUpEmpty ? '1' : '0';
    out.priority = d.priority || undefined;
    out.ageing_time = d.ageingTime || undefined;
    out.stp = d.stp ? '1' : '0';
    out.hello_time = d.helloInterval || undefined;
    out.forward_delay = d.forwardDelay || undefined;
    out.max_age = d.maxAge || undefined;
    out.igmp_snooping = d.igmpSnooping ? '1' : '0';
    out.multicast_querier = d.multicastQuerier ? '1' : '0';
    out.vlan_filtering = d.vlanFiltering ? '1' : '0';
  } else {
    out.ipv6 = tristateToUci(d.enableIpv6);
    out.ip6mtu = d.ipv6Mtu || undefined;
  }
  // Remove undefined keys so UCI doesn't choke
  return Object.fromEntries(Object.entries(out).filter(([, val]) => val !== undefined));
}

export function DevicesPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [devices, setDevices] = useState<NetworkDeviceRow[]>(INIT_DEVICES);
  const [editing, setEditing] = useState<NetworkDeviceRow | null>(null);
  const [modalTab, setModalTab] = useState<'general' | 'advanced' | 'vlan'>('general');
  const [portsMenuOpen, setPortsMenuOpen] = useState(false);

  // Load real /etc/config/network devices when running on a live OpenWrt router
  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setDevices([]);
      void uciGet('network').then((vals) => {
      if (!active || !vals) return;
      const loaded: NetworkDeviceRow[] = [];
      for (const [sec, opt] of Object.entries(vals)) {
        if (opt['.type'] !== 'device') continue;
        const name = String(opt.name || sec);
        const typeStr = String(opt.type || '').toLowerCase();
        const type: NetworkDeviceRow['type'] =
          typeStr === 'bridge' ? 'Bridge device'
            : typeStr === '8021q' ? '802.1q VLAN'
            : name.startsWith('pppoe-') || name.includes('tailscale') ? 'Tunnel device'
            : 'Network device';
        const ports = Array.isArray(opt.ports) ? opt.ports.map(String) : [];
        loaded.push(
          mkDefaults({
            id: sec,
            uciSection: sec,
            name,
            type,
            mac: opt.macaddr ? String(opt.macaddr) : '—',
            mtu: opt.mtu ? String(opt.mtu) : '1500',
            bridgePorts: ports,
            bringUpEmpty: boolFromUci(opt.bridge_empty),
            priority: opt.priority ? String(opt.priority) : '32767',
            ageingTime: opt.ageing_time ? String(opt.ageing_time) : '30',
            stp: boolFromUci(opt.stp),
            helloInterval: opt.hello_time ? String(opt.hello_time) : '2',
            forwardDelay: opt.forward_delay ? String(opt.forward_delay) : '15',
            maxAge: opt.max_age ? String(opt.max_age) : '20',
            igmpSnooping: boolFromUci(opt.igmp_snooping),
            multicastQuerier: boolFromUci(opt.multicast_querier),
            vlanFiltering: boolFromUci(opt.vlan_filtering),
            autoNeg: tristateFromUci(opt.autoneg, 'automatic (enabled)'),
            rxFlow: opt.rxpause === '1' ? 'enabled' : opt.rxpause === '0' ? 'disabled' : 'default',
            txFlow: opt.txpause === '1' ? 'enabled' : opt.txpause === '0' ? 'disabled' : 'default',
            txQueueLen: opt.txqueuelen ? String(opt.txqueuelen) : '1000',
            enableIpv6: tristateFromUci(opt.ipv6, 'automatic (enabled)'),
            ipv6Mtu: opt.ip6mtu ? String(opt.ip6mtu) : '1492',
            dadTransmits: opt.dadtransmits ? String(opt.dadtransmits) : '1',
            promisc: tristateFromUci(opt.promisc, 'automatic (disabled)'),
            rpFilter: opt.rpfilter === '1' ? 'strict' : opt.rpfilter === '2' ? 'loose' : 'disabled',
            acceptLocal: tristateFromUci(opt.acceptlocal, 'automatic (disabled)'),
            sendRedirects: tristateFromUci(opt.sendredirects, 'automatic (enabled)'),
            honorGarp: tristateFromUci(opt.arp_accept, 'automatic (disabled)'),
            dropGarp: tristateFromUci(opt.drop_gratuitous_arp, 'automatic (disabled)'),
            neighValid: opt.neighreachabletime ? String(opt.neighreachabletime) : '30000',
            neighStale: opt.neighgcstaletime ? String(opt.neighgcstaletime) : '60',
            ipv6Seg6: tristateFromUci(opt.ipv6segmentrouting, 'automatic (disabled)'),
            dropUnsolicitedNa: tristateFromUci(opt.drop_unsolicited_na, 'automatic (disabled)'),
            multicastSupport: tristateFromUci(opt.multicast, 'automatic (enabled)'),
            forceIgmp: opt.igmpversion ? `IGMPv${opt.igmpversion}` : 'No enforcement',
            forceMld: opt.mldversion ? `MLDv${opt.mldversion}` : 'No enforcement',
          })
        );
      }
      if (loaded.length > 0) setDevices(loaded);
      });
    });
    return () => { active = false; };
  }, []);

  const openEdit = (d: NetworkDeviceRow) => {
    setEditing({
      ...d,
      bridgePorts: [...d.bridgePorts],
      vlans: d.vlans.map((v) => ({ ...v, ports: { ...v.ports } })),
    });
    setModalTab('general');
    setPortsMenuOpen(false);
  };

  const openNew = () => {
    openEdit(
      mkDefaults({
        id: `d-new-${Date.now()}`,
        name: 'br-custom',
        type: 'Bridge device',
        bridgePorts: ['lan2'],
      })
    );
  };

  const saveModal = async () => {
    if (!editing) return;
    const payload = deviceRowToUci(editing);
    let savedSection = editing.uciSection;
    if (savedSection) {
      const ok = await uciSet('network', savedSection, payload);
      if (!ok) {
        onToast(`Failed to stage changes for '${editing.name}' on router.`);
        return;
      }
    } else {
      const sec = await uciAdd('network', 'device', undefined, payload);
      if (!sec) {
        onToast(`Failed to create device '${editing.name}' on router.`);
        return;
      }
      savedSection = sec;
    }
    const updated = { ...editing, uciSection: savedSection };
    setDevices((prev) => {
      const idx = prev.findIndex((x) => x.id === updated.id);
      if (idx === -1) return [...prev, updated];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
    setEditing(null);
    onToast(`Staged '${updated.name}' in /etc/config/network — click Save & Apply to commit.`);
  };

  const isBridge = editing?.type === 'Bridge device';

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[13px] font-semibold pb-2" style={{ color: 'var(--text-primary)' }}>
          Devices
        </h3>
        <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <th className="py-2 pr-3 font-semibold">Device</th>
                <th className="py-2 px-3 font-semibold">Type</th>
                <th className="py-2 px-3 font-semibold">Link Speed</th>
                <th className="py-2 px-3 font-semibold">MAC Address</th>
                <th className="py-2 px-3 font-semibold">MTU</th>
                <th className="py-2 px-3 font-semibold">Description</th>
                <th className="py-2 pl-3 font-semibold text-right w-[170px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {devices.map((d) => (
                <tr key={d.id} className="hover:bg-[var(--bg-card-hover)]">
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2 font-medium font-mono text-[11.5px]" style={{ color: 'var(--text-primary)' }}>
                      <DeviceTypeIcon name={d.name} type={d.type} />
                      {d.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-secondary)' }}>{d.type}</td>
                  <td className="py-2.5 px-3 tabular-nums" style={{ color: 'var(--text-secondary)' }}>{d.linkSpeed}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>{d.mac}</td>
                  <td className="py-2.5 px-3 tabular-nums" style={{ color: 'var(--text-secondary)' }}>{d.mtu}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{d.description}</td>
                  <td className="py-2.5 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => openEdit(d)}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--bg-panel)]"
                        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                      >
                        Configure...
                      </button>
                      <button
                        onClick={async () => {
                          if (d.uciSection) {
                            const ok = await uciDelete('network', d.uciSection);
                            if (!ok) {
                              onToast(`Failed to unconfigure '${d.name}' on router.`);
                              return;
                            }
                          }
                          setDevices((prev) => prev.filter((x) => x.id !== d.id));
                          onToast(`Staged removal of '${d.name}' — click Save & Apply to commit.`);
                        }}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:bg-[var(--unifi-red-soft)]"
                        style={{ borderColor: 'var(--border)', color: 'var(--unifi-red)' }}
                      >
                        Unconfigure
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          onClick={openNew}
          className="mt-3 text-xs font-semibold hover:underline"
          style={{ color: 'var(--unifi-green)' }}
        >
          Add device configuration...
        </button>
      </div>

      {/* Save bar */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={async () => {
            const ok = await uciCommitAndApply('network');
            onToast(ok ? "Committed & applied '/etc/config/network' on router." : "Failed to apply '/etc/config/network' via ubus.");
          }}
          className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
          style={{ background: 'var(--unifi-green)' }}
        >
          Save &amp; Apply
        </button>
        <button
          onClick={() => onToast("Staged 'network' device changes — click Save & Apply to commit.")}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Save
        </button>
        <button
          onClick={async () => {
            await uciRevert('network');
            setDevices(INIT_DEVICES);
            onToast('Reverted staged network device changes.');
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Reset
        </button>
      </div>

      {/* Configure Device Modal (Bridge / Network / Tunnel) — portaled to document.body to avoid header/transform clipping */}
      {editing && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
          style={{ background: 'rgba(15, 23, 42, 0.48)', backdropFilter: 'blur(2px)' }}
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-[680px] max-h-[88vh] rounded-[8px] border shadow-2xl flex flex-col overflow-hidden"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {editing.type}: <span className="font-mono">{editing.name}</span>
              </h3>
              <button onClick={() => setEditing(null)} className="p-1 rounded hover:bg-[var(--bg-card-hover)]" style={{ color: 'var(--text-muted)' }}>
                <X size={15} />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-5 pt-2.5 flex gap-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              {([
                ['general', 'General device options'],
                ['advanced', 'Advanced device options'],
                ...(isBridge ? [['vlan', 'Bridge VLAN filtering'] as const] : []),
              ] as const).map(([id, label]) => {
                const active = modalTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setModalTab(id)}
                    className="px-3 py-1.5 text-xs font-medium border-b-2 transition-colors -mb-px"
                    style={{
                      borderColor: active ? 'var(--unifi-green)' : 'transparent',
                      color: active ? 'var(--unifi-green)' : 'var(--text-secondary)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-3">
              {modalTab === 'general' && (
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  <FormRow label="Device type">
                    <select
                      value={editing.type}
                      onChange={(e) => setEditing({ ...editing, type: e.target.value as NetworkDeviceRow['type'] })}
                      className={inputCls}
                      style={inputStyle}
                    >
                      <option value="Bridge device">Bridge device</option>
                      <option value="Network device">Network device</option>
                      <option value="Tunnel device">Tunnel device</option>
                      <option value="802.1q VLAN">802.1q VLAN</option>
                    </select>
                  </FormRow>

                  <FormRow label={isBridge ? 'Device name' : 'Existing device'}>
                    <input
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      className={`${inputCls} font-mono`}
                      style={inputStyle}
                    />
                  </FormRow>

                  {isBridge && (
                    <>
                      <FormRow
                        label="Bridge ports"
                        hint="Specifies the wired ports to attach to this bridge. In order to attach wireless networks, choose the associated interface as network in the wireless settings."
                      >
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setPortsMenuOpen((o) => !o)}
                            className="w-full px-2.5 py-1.5 rounded-[5px] border text-xs flex flex-wrap items-center justify-between gap-2 text-left"
                            style={inputStyle}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              {editing.bridgePorts.length === 0 ? (
                                <span style={{ color: 'var(--text-muted)' }}>Select ports...</span>
                              ) : (
                                editing.bridgePorts.map((p) => (
                                  <span
                                    key={p}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] border text-[11px] font-mono"
                                    style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
                                  >
                                    <DeviceTypeIcon name={p} type="Network device" />
                                    {p}
                                  </span>
                                ))
                              )}
                            </div>
                            <ChevronDown size={13} style={{ color: 'var(--text-muted)' }} />
                          </button>
                          {portsMenuOpen && (
                            <div
                              className="mt-1 rounded-[6px] border shadow-lg p-1.5 space-y-0.5 z-20"
                              style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                            >
                              {ALL_PORTS.map((port) => {
                                const checked = editing.bridgePorts.includes(port.id);
                                return (
                                  <label
                                    key={port.id}
                                    className="flex items-center gap-2 px-2 py-1.5 rounded-[4px] text-xs cursor-pointer hover:bg-[var(--bg-card-hover)]"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      className="accent-[#38cc65]"
                                      onChange={(e) => {
                                        const next = e.target.checked
                                          ? [...editing.bridgePorts, port.id]
                                          : editing.bridgePorts.filter((x) => x !== port.id);
                                        setEditing({ ...editing, bridgePorts: next });
                                      }}
                                    />
                                    <DeviceTypeIcon name={port.id} type="Network device" />
                                    <span className="truncate">{port.label}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </FormRow>

                      <FormRow label="Bring up empty bridge" hint="Bring up the bridge interface even if no ports are attached.">
                        <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                          <input
                            type="checkbox"
                            className="accent-[#38cc65]"
                            checked={editing.bringUpEmpty}
                            onChange={(e) => setEditing({ ...editing, bringUpEmpty: e.target.checked })}
                          />
                        </label>
                      </FormRow>
                    </>
                  )}

                  <FormRow label="MTU">
                    <input value={editing.mtu} onChange={(e) => setEditing({ ...editing, mtu: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>

                  <FormRow label="MAC address">
                    <input value={editing.mac} onChange={(e) => setEditing({ ...editing, mac: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>

                  <FormRow label="Auto negotiation" hint="Disable to manually control the duplex and link speed of the network device.">
                    <select value={editing.autoNeg} onChange={(e) => setEditing({ ...editing, autoNeg: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (enabled)">automatic (enabled)</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>

                  <FormRow label="Controls the receive (RX) flow control">
                    <select value={editing.rxFlow} onChange={(e) => setEditing({ ...editing, rxFlow: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="default">default</option>
                      <option value="enabled">enabled</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>

                  <FormRow label="Controls the transmission (TX) flow control">
                    <select value={editing.txFlow} onChange={(e) => setEditing({ ...editing, txFlow: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="default">default</option>
                      <option value="enabled">enabled</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>

                  <FormRow label="TX queue length">
                    <input value={editing.txQueueLen} onChange={(e) => setEditing({ ...editing, txQueueLen: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>

                  {!isBridge && (
                    <>
                      <FormRow label="Enable IPv6">
                        <select value={editing.enableIpv6} onChange={(e) => setEditing({ ...editing, enableIpv6: e.target.value })} className={inputCls} style={inputStyle}>
                          <option value="automatic (enabled)">automatic (enabled)</option>
                          <option value="disabled">disabled</option>
                        </select>
                      </FormRow>
                      <FormRow label="IPv6 MTU">
                        <input value={editing.ipv6Mtu} onChange={(e) => setEditing({ ...editing, ipv6Mtu: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="DAD transmits">
                        <input value={editing.dadTransmits} onChange={(e) => setEditing({ ...editing, dadTransmits: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                    </>
                  )}
                </div>
              )}

              {modalTab === 'advanced' && (
                <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {isBridge && (
                    <>
                      <FormRow label="Priority">
                        <input value={editing.priority} onChange={(e) => setEditing({ ...editing, priority: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="Ageing time" hint="Timeout in seconds for learned MAC addresses in the forwarding database.">
                        <input value={editing.ageingTime} onChange={(e) => setEditing({ ...editing, ageingTime: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="Enable STP" hint="Enables the Spanning Tree Protocol on this bridge.">
                        <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={editing.stp} onChange={(e) => setEditing({ ...editing, stp: e.target.checked })} />
                      </FormRow>
                      <FormRow label="Hello interval" hint="Interval in seconds for STP hello packets.">
                        <input value={editing.helloInterval} onChange={(e) => setEditing({ ...editing, helloInterval: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="Forward delay" hint="Time in seconds spent in listening and learning states.">
                        <input value={editing.forwardDelay} onChange={(e) => setEditing({ ...editing, forwardDelay: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="Maximum age" hint="Timeout in seconds until topology updates on link loss.">
                        <input value={editing.maxAge} onChange={(e) => setEditing({ ...editing, maxAge: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                      </FormRow>
                      <FormRow label="Enable IGMP snooping" hint="Enables IGMP snooping on this bridge.">
                        <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={editing.igmpSnooping} onChange={(e) => setEditing({ ...editing, igmpSnooping: e.target.checked })} />
                      </FormRow>
                      <FormRow label="Enable multicast querier">
                        <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={editing.multicastQuerier} onChange={(e) => setEditing({ ...editing, multicastQuerier: e.target.checked })} />
                      </FormRow>
                    </>
                  )}
                  <FormRow label="Enable promiscuous mode">
                    <select value={editing.promisc} onChange={(e) => setEditing({ ...editing, promisc: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Reverse path filter">
                    <select value={editing.rpFilter} onChange={(e) => setEditing({ ...editing, rpFilter: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="disabled">disabled</option>
                      <option value="loose">loose</option>
                      <option value="strict">strict</option>
                    </select>
                  </FormRow>
                  <FormRow label="Accept local" hint="Accept packets with local source addresses.">
                    <select value={editing.acceptLocal} onChange={(e) => setEditing({ ...editing, acceptLocal: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Send ICMP redirects">
                    <select value={editing.sendRedirects} onChange={(e) => setEditing({ ...editing, sendRedirects: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (enabled)">automatic (enabled)</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Honor gratuitous ARP" hint="When enabled, new IP/MAC entries are added from received gratuitous ARP requests or replies.">
                    <select value={editing.honorGarp} onChange={(e) => setEditing({ ...editing, honorGarp: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Drop gratuitous ARP" hint="Drop all gratuitous ARP frames (prevents spoofing attacks when paired with strict firewall).">
                    <select value={editing.dropGarp} onChange={(e) => setEditing({ ...editing, dropGarp: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Neighbour cache validity" hint="Timeout in milliseconds.">
                    <input value={editing.neighValid} onChange={(e) => setEditing({ ...editing, neighValid: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>
                  <FormRow label="Stale neighbour cache timeout" hint="Timeout in seconds.">
                    <input value={editing.neighStale} onChange={(e) => setEditing({ ...editing, neighStale: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>
                  <FormRow label="Minimum ARP validity time" hint="Minimum required time in seconds before an ARP entry may be replaced. Prevents ARP cache thrashing.">
                    <input value={editing.minArpValid} onChange={(e) => setEditing({ ...editing, minArpValid: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
                  </FormRow>
                  <FormRow label="Enable IPv6 segment routing">
                    <select value={editing.ipv6Seg6} onChange={(e) => setEditing({ ...editing, ipv6Seg6: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Drop unsolicited NA" hint="Drop all unsolicited neighbor advertisements, for example if there's a known good NA proxy on the network and such frames need not be used or in the case of 802.11, must not be used to prevent attacks.">
                    <select value={editing.dropUnsolicitedNa} onChange={(e) => setEditing({ ...editing, dropUnsolicitedNa: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (disabled)">automatic (disabled)</option>
                      <option value="enabled">enabled</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Enable multicast support">
                    <select value={editing.multicastSupport} onChange={(e) => setEditing({ ...editing, multicastSupport: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="automatic (enabled)">automatic (enabled)</option>
                      <option value="disabled">disabled</option>
                    </select>
                  </FormRow>
                  <FormRow label="Force IGMP version">
                    <select value={editing.forceIgmp} onChange={(e) => setEditing({ ...editing, forceIgmp: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="No enforcement">No enforcement</option>
                      <option value="IGMPv1">IGMPv1</option>
                      <option value="IGMPv2">IGMPv2</option>
                      <option value="IGMPv3">IGMPv3</option>
                    </select>
                  </FormRow>
                  <FormRow label="Force MLD version">
                    <select value={editing.forceMld} onChange={(e) => setEditing({ ...editing, forceMld: e.target.value })} className={inputCls} style={inputStyle}>
                      <option value="No enforcement">No enforcement</option>
                      <option value="MLDv1">MLDv1</option>
                      <option value="MLDv2">MLDv2</option>
                    </select>
                  </FormRow>
                </div>
              )}

              {modalTab === 'vlan' && isBridge && (
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      className="accent-[#38cc65]"
                      checked={editing.vlanFiltering}
                      onChange={(e) => setEditing({ ...editing, vlanFiltering: e.target.checked })}
                    />
                    Enable VLAN filtering
                  </label>
                  <div className="overflow-x-auto border rounded-[6px]" style={{ borderColor: 'var(--border)' }}>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-panel)' }}>
                          <th className="py-2 px-3 font-semibold">VLAN ID</th>
                          <th className="py-2 px-3 font-semibold">Local</th>
                          {['lan1', 'lan2', 'lan3', 'lan4', 'wan'].map((p) => (
                            <th key={p} className="py-2 px-2 font-semibold text-center font-mono">{p}</th>
                          ))}
                          <th className="py-2 px-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                        {editing.vlans.map((v, vIdx) => (
                          <tr key={vIdx}>
                            <td className="py-2 px-3">
                              <input
                                value={v.id}
                                onChange={(e) => {
                                  const next = [...editing.vlans];
                                  next[vIdx] = { ...next[vIdx], id: e.target.value };
                                  setEditing({ ...editing, vlans: next });
                                }}
                                className="w-16 px-2 py-1 rounded border text-xs font-mono"
                                style={inputStyle}
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                className="accent-[#38cc65]"
                                checked={v.local}
                                onChange={(e) => {
                                  const next = [...editing.vlans];
                                  next[vIdx] = { ...next[vIdx], local: e.target.checked };
                                  setEditing({ ...editing, vlans: next });
                                }}
                              />
                            </td>
                            {['lan1', 'lan2', 'lan3', 'lan4', 'wan'].map((p) => {
                              const mode = v.ports[p] || '-';
                              return (
                                <td key={p} className="py-2 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const cycle: Record<'u' | 't' | '-', 'u' | 't' | '-'> = { '-': 'u', u: 't', t: '-' };
                                      const next = [...editing.vlans];
                                      next[vIdx] = { ...next[vIdx], ports: { ...next[vIdx].ports, [p]: cycle[mode] } };
                                      setEditing({ ...editing, vlans: next });
                                    }}
                                    className="px-2 py-0.5 rounded border text-[11px] font-mono font-semibold"
                                    style={{
                                      background: mode === 'u' ? 'var(--unifi-green-soft)' : mode === 't' ? 'var(--unifi-blue-soft)' : 'var(--bg-input)',
                                      color: mode === 'u' ? 'var(--unifi-green)' : mode === 't' ? 'var(--unifi-blue)' : 'var(--text-muted)',
                                      borderColor: 'var(--border)',
                                    }}
                                  >
                                    {mode === '-' ? 'not used' : mode === 'u' ? 'U' : 'T'}
                                  </button>
                                </td>
                              );
                            })}
                            <td className="py-2 px-2 text-right">
                              <button
                                type="button"
                                onClick={() => setEditing({ ...editing, vlans: editing.vlans.filter((_, i) => i !== vIdx) })}
                                className="p-1 text-[var(--unifi-red)]"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        vlans: [...editing.vlans, { id: String((editing.vlans.length + 1) * 10), local: true, ports: { lan1: '-', lan2: '-', lan3: '-', lan4: '-', wan: '-' } }],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-[5px] text-xs font-semibold"
                    style={{ color: 'var(--unifi-green)' }}
                  >
                    <Plus size={13} /> Add VLAN
                  </button>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={saveModal}
                className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
                style={{ background: 'var(--unifi-green)' }}
              >
                Save
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export function GlobalNetworkOptionsPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [ula, setUla] = useState('fd8c:42a1:1001::/48');
  const [packetSteering, setPacketSteering] = useState('2');
  const [steeringFlows, setSteeringFlows] = useState('128');
  const [dhcpDefaultDuid, setDhcpDefaultDuid] = useState('');
  const [tcpL3mdev, setTcpL3mdev] = useState(false);
  const [udpL3mdev, setUdpL3mdev] = useState(false);

  useEffect(() => {
    let active = true;
    void uciGet('network').then((vals) => {
      if (!active || !vals || !vals.globals) return;
      const g = vals.globals;
      if (g.ula_prefix !== undefined) setUla(String(g.ula_prefix));
      if (g.packet_steering !== undefined) setPacketSteering(String(g.packet_steering));
      if (g.steering_flows !== undefined) setSteeringFlows(String(g.steering_flows));
      if (g.dhcp_default_duid !== undefined) setDhcpDefaultDuid(String(g.dhcp_default_duid));
      if (g.tcp_l3mdev_accept !== undefined) setTcpL3mdev(boolFromUci(g.tcp_l3mdev_accept));
      if (g.udp_l3mdev_accept !== undefined) setUdpL3mdev(boolFromUci(g.udp_l3mdev_accept));
    });
    return () => { active = false; };
  }, []);

  const stageGlobals = async () => {
    const payload: Record<string, unknown> = {
      ula_prefix: ula.trim(),
      packet_steering: packetSteering,
      steering_flows: steeringFlows.trim(),
      tcp_l3mdev_accept: tcpL3mdev ? '1' : '0',
      udp_l3mdev_accept: udpL3mdev ? '1' : '0',
    };
    if (dhcpDefaultDuid.trim()) payload.dhcp_default_duid = dhcpDefaultDuid.trim();
    return await uciSet('network', 'globals', payload);
  };

  return (
    <div className="space-y-4">
      <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
        <FormRow label="IPv6 ULA-Prefix" hint="Unique Local Address prefix assigned to LAN interfaces.">
          <input value={ula} onChange={(e) => setUla(e.target.value)} className={`${inputCls} font-mono`} style={inputStyle} />
        </FormRow>
        <FormRow label="Packet steering" hint="Enable packet steering across CPUs. May help or hinder network speed.">
          <select value={packetSteering} onChange={(e) => setPacketSteering(e.target.value)} className={inputCls} style={inputStyle}>
            <option value="0">Disabled</option>
            <option value="1">Enabled</option>
            <option value="2">Enabled (all CPUs)</option>
          </select>
        </FormRow>
        <FormRow label="Steering flows (RPS)" hint="Directs packet flows to specific CPUs where the local socket owner listens (set to 0 to disable, recommended 128 or 256).">
          <input value={steeringFlows} onChange={(e) => setSteeringFlows(e.target.value)} className={`${inputCls} font-mono`} style={inputStyle} />
        </FormRow>
        <FormRow label="DHCP default DUID" hint="Optional default DHCPv6 Unique Identifier (hex) shared by interfaces unless overridden.">
          <input value={dhcpDefaultDuid} onChange={(e) => setDhcpDefaultDuid(e.target.value)} placeholder="auto (generated from MAC)" className={`${inputCls} font-mono`} style={inputStyle} />
        </FormRow>
        <FormRow label="TCP L3 master device accept" hint="Allow TCP sockets bound to wildcard addresses to accept connections across VRF/L3Mdev domains.">
          <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={tcpL3mdev} onChange={(e) => setTcpL3mdev(e.target.checked)} />
        </FormRow>
        <FormRow label="UDP L3 master device accept" hint="Allow UDP sockets bound to wildcard addresses to receive packets across VRF/L3Mdev domains.">
          <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={udpL3mdev} onChange={(e) => setUdpL3mdev(e.target.checked)} />
        </FormRow>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={async () => {
            const staged = await stageGlobals();
            if (!staged) {
              onToast('Failed to stage Global network options on router.');
              return;
            }
            const ok = await uciCommitAndApply('network');
            onToast(ok ? 'Committed & applied Global network options on router.' : 'Failed to apply Global network options.');
          }}
          className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
          style={{ background: 'var(--unifi-green)' }}
        >
          Save &amp; Apply
        </button>
        <button
          onClick={async () => {
            const ok = await stageGlobals();
            onToast(ok ? 'Staged Global network options in /etc/config/network.' : 'Failed to stage Global network options.');
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Save
        </button>
        <button
          onClick={async () => {
            await uciRevert('network');
            setUla('fd8c:42a1:1001::/48');
            setPacketSteering('2');
            setSteeringFlows('128');
            setDhcpDefaultDuid('');
            setTcpL3mdev(false);
            setUdpL3mdev(false);
            onToast('Reverted Global network options.');
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
