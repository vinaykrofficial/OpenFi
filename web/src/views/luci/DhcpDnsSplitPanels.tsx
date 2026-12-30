import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { uciAdd, uciCommitAndApply, uciDelete, uciGet, uciRevert, uciSet } from '../../api/uci';
import { detectMode } from '../../api/client';
import { ubusCall } from '../../api/ubus';
import { CrudModal } from './CrudModal';

const inputCls = 'w-full px-3 py-1.5 text-xs rounded-[5px] border outline-none transition-colors focus:border-[var(--unifi-green)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

function SaveBar({ cfg, onReset, onToast }: { cfg: string; onReset: () => void; onToast: (msg: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
      <button
        onClick={async () => {
          const ok = await uciCommitAndApply(cfg);
          onToast(ok ? `Committed & applied '/etc/config/${cfg}' on router.` : `Failed to apply '/etc/config/${cfg}' via ubus.`);
        }}
        className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
        style={{ background: 'var(--unifi-green)' }}
      >
        Save &amp; Apply
      </button>
      <button
        onClick={() => onToast(`Staged '${cfg}' changes — click Save & Apply to commit.`)}
        className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
      >
        Save
      </button>
      <button
        onClick={onReset}
        className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
      >
        Reset
      </button>
    </div>
  );
}

function SubTabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly [T, string][];
  active: T;
  onChange: (t: T) => void;
}) {
  return (
    <div
      className="inline-flex flex-wrap rounded-[6px] border p-0.5 gap-0.5"
      style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
    >
      {tabs.map(([id, label]) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className="px-3.5 py-1.5 rounded-[4px] text-xs font-medium transition-colors"
            style={{
              background: isActive ? 'var(--bg-card)' : 'transparent',
              color: isActive ? 'var(--unifi-green)' : 'var(--text-secondary)',
              boxShadow: isActive ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function FormRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-2 py-2.5 items-start">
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

/* ================================================================== *
 * DHCP PANEL (1:1 EasyWRT / LuCI: Leases | dnsmasq | odhcpd)
 * ================================================================== */
interface StaticLeaseRow {
  id: string;
  uciSection?: string;
  name: string;
  mac: string;
  ip: string;
  leasetime: string;
  duid: string;
  hostid: string;
  tag: string;
  matchTag: string;
}

interface ActiveLeaseV4 {
  hostname: string;
  ip: string;
  mac: string;
  duid: string;
  iaid: string;
  expires: string;
}

const DEMO_ACTIVE_V4: ActiveLeaseV4[] = [
  { hostname: 'iZ206 (iZ206.lan)', ip: '192.168.2.100', mac: 'FA:AF:FD:17:31:69', duid: '—', iaid: '—', expires: '7h 6m 45s' },
  { hostname: '—', ip: '192.168.2.101', mac: 'A2:E3:AF:8D:12:49', duid: '—', iaid: '—', expires: '10h 30m 32s' },
  { hostname: 'Mi-11X (Mi-11X.lan)', ip: '192.168.2.110', mac: 'F6:48:0D:CD:7C:FB', duid: '—', iaid: '—', expires: '6h 3m 26s' },
  { hostname: 'Archer_C1200 (Archer_C1200.lan)', ip: '192.168.2.113', mac: 'B0:4E:26:D6:5D:CC', duid: '—', iaid: '—', expires: '11h 53m 57s' },
  { hostname: 'SetTopBox-539C (SetTopBox-539C.lan)', ip: '192.168.2.119', mac: '88:42:D0:87:78:D6', duid: '—', iaid: '—', expires: '10h 38m 31s' },
  { hostname: 'Vinay-s-S23 (Vinay-s-S23.lan)', ip: '192.168.2.124', mac: '96:0F:AF:D9:CD:BE', duid: '—', iaid: '—', expires: '10h 16m 39s' },
  { hostname: 'iPad (iPad.lan)', ip: '192.168.2.155', mac: '82:CD:B3:95:5D:78', duid: '—', iaid: '—', expires: '5h 33m 17s' },
  { hostname: 'OnePlus-Nord-4 (OnePlus-Nord-4.lan)', ip: '192.168.2.171', mac: '3E:C6:06:9A:D7:5D', duid: '—', iaid: '—', expires: '11h 9m 17s' },
  { hostname: 'RYZEN-PC (RYZEN-PC.lan)', ip: '192.168.2.217', mac: 'C8:7F:54:52:4F:99', duid: '—', iaid: '—', expires: '11h 28m 23s' },
  { hostname: 'TL-SG108E_Switch (TL-SG108E_Switch.lan)', ip: '192.168.2.219', mac: '00:E0:E7:F7:E7:18', duid: '—', iaid: '—', expires: '8h 33m 38s' },
  { hostname: 'MiWiFi-R3L (MiWiFi-R3L.lan)', ip: '192.168.2.248', mac: 'F0:B4:29:CF:D6:51', duid: '—', iaid: '—', expires: '7h 7m 46s' },
  { hostname: 'OnePlus-Nord-5 (OnePlus-Nord-5.lan)', ip: '192.168.2.249', mac: 'CE:FD:98:E3:26:39', duid: '—', iaid: '—', expires: '10h 38m 45s' },
];

function formatLeaseRemaining(expiryEpoch: number): string {
  const diff = Math.max(0, expiryEpoch - Math.floor(Date.now() / 1000));
  if (expiryEpoch === 0) return 'infinite';
  if (diff === 0) return 'expired';
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${h}h ${m}m ${s}s`;
}

export function DhcpPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'leases' | 'dnsmasq' | 'odhcpd'>('leases');
  const [leases, setLeases] = useState<StaticLeaseRow[]>([]);
  const [editLease, setEditLease] = useState<StaticLeaseRow | 'new' | null>(null);
  const [activeV4, setActiveV4] = useState<ActiveLeaseV4[]>(DEMO_ACTIVE_V4);

  const [dm, setDm] = useState({
    authoritative: true,
    quietdhcp: false,
    sequential_ip: false,
    readethers: true,
    leasefile: '/tmp/dhcp.leases',
    dhcpscript: '',
    nohosts: false,
    addnhosts: '',
    noresolv: false,
    resolvfile: '/tmp/resolv.conf.d/resolv.conf.auto',
    serversfile: '',
    localservice: true,
    nonwildcard: true,
    boguspriv: true,
    iface: '',
    notinterface: '',
    enable_tftp: false,
    tftp_root: '',
    dhcp_boot: '',
    dhcpleasemax: '150',
    ednspacket_max: '1232',
    queryport: '',
    minport: '',
    maxport: '',
    dnsforwardmax: '150',
    cachesize: '1000',
    local_ttl: '',
    neg_ttl: '',
    logdhcp: false,
    logfacility: '',
  });

  const [od, setOd] = useState({
    leasefile: '/tmp/hosts/odhcpd',
    leasetrigger: '/usr/sbin/odhcpd-update',
    loglevel: '4',
    maindhcp: false,
  });

  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setActiveV4([]);
      // Load real active DHCPv4 leases from /tmp/dhcp.leases via ubus file.read
      void ubusCall<{ data?: string }>('file', 'read', { path: '/tmp/dhcp.leases' })
        .then((res) => {
          if (!active || !res?.data) return;
          const parsed: ActiveLeaseV4[] = [];
          for (const line of res.data.split(/\r?\n/)) {
            const parts = line.trim().split(/\s+/);
            if (parts.length < 4) continue;
            const [expStr, mac, ip, host, cid] = parts;
            parsed.push({
              hostname: host && host !== '*' ? host : '—',
              ip,
              mac: mac.toUpperCase(),
              duid: cid && cid !== '*' ? cid : '—',
              iaid: '—',
              expires: formatLeaseRemaining(Number(expStr) || 0),
            });
          }
          setActiveV4(parsed);
        })
        .catch(() => {
          // Fallback: pull DHCP clients from unifi-lookout collector
          void ubusCall<{ clients?: Array<{ name?: string; ip?: string; mac?: string }> }>('unifi-lookout', 'clients', {})
            .then((cl) => {
              if (!active || !Array.isArray(cl?.clients)) return;
              setActiveV4(
                cl.clients
                  .filter((c) => c.ip && c.ip !== '—')
                  .map((c) => ({
                    hostname: c.name || '—',
                    ip: c.ip || '—',
                    mac: (c.mac || '—').toUpperCase(),
                    duid: '—',
                    iaid: '—',
                    expires: 'active',
                  }))
              );
            })
            .catch(() => {});
        });
      void uciGet('dhcp').then((vals) => {
        if (!active || !vals) return;
        const loaded: StaticLeaseRow[] = [];
        for (const [sec, opt] of Object.entries(vals)) {
          if (opt['.type'] === 'host') {
            loaded.push({
              id: sec,
              uciSection: sec,
              name: String(opt.name || ''),
              mac: Array.isArray(opt.mac) ? opt.mac.join(', ') : String(opt.mac || ''),
              ip: String(opt.ip || ''),
              leasetime: String(opt.leasetime || ''),
              duid: Array.isArray(opt.duid) ? opt.duid.join(', ') : String(opt.duid || ''),
              hostid: String(opt.hostid || ''),
              tag: String(opt.tag || ''),
              matchTag: String(opt.match_tag || ''),
            });
          } else if (opt['.type'] === 'dnsmasq') {
            setDm((prev) => ({
              ...prev,
              authoritative: opt.authoritative !== '0' && opt.authoritative !== 0,
              quietdhcp: opt.quietdhcp === '1' || opt.quietdhcp === 1,
              sequential_ip: opt.sequential_ip === '1' || opt.sequential_ip === 1,
              readethers: opt.readethers !== '0' && opt.readethers !== 0,
              leasefile: String(opt.leasefile || prev.leasefile),
              dhcpscript: String(opt.dhcpscript || ''),
              nohosts: opt.nohosts === '1' || opt.nohosts === 1,
              addnhosts: Array.isArray(opt.addnhosts) ? opt.addnhosts.join(', ') : String(opt.addnhosts || ''),
              noresolv: opt.noresolv === '1' || opt.noresolv === 1,
              resolvfile: String(opt.resolvfile || prev.resolvfile),
              serversfile: String(opt.serversfile || ''),
              localservice: opt.localservice !== '0' && opt.localservice !== 0,
              nonwildcard: opt.nonwildcard !== '0' && opt.nonwildcard !== 0,
              boguspriv: opt.boguspriv !== '0' && opt.boguspriv !== 0,
              iface: Array.isArray(opt.interface) ? opt.interface.join(', ') : String(opt.interface || ''),
              notinterface: Array.isArray(opt.notinterface) ? opt.notinterface.join(', ') : String(opt.notinterface || ''),
              enable_tftp: opt.enable_tftp === '1' || opt.enable_tftp === 1,
              tftp_root: String(opt.tftp_root || ''),
              dhcp_boot: String(opt.dhcp_boot || ''),
              dhcpleasemax: String(opt.dhcpleasemax || prev.dhcpleasemax),
              ednspacket_max: String(opt.ednspacket_max || prev.ednspacket_max),
              queryport: String(opt.queryport || ''),
              minport: String(opt.minport || ''),
              maxport: String(opt.maxport || ''),
              dnsforwardmax: String(opt.dnsforwardmax || prev.dnsforwardmax),
              cachesize: String(opt.cachesize || prev.cachesize),
              local_ttl: String(opt.local_ttl || ''),
              neg_ttl: String(opt.neg_ttl || ''),
              logdhcp: opt.logdhcp === '1' || opt.logdhcp === 1,
              logfacility: String(opt.logfacility || ''),
            }));
          } else if (opt['.type'] === 'odhcpd') {
            setOd((prev) => ({
              ...prev,
              leasefile: String(opt.leasefile || prev.leasefile),
              leasetrigger: String(opt.leasetrigger || prev.leasetrigger),
              loglevel: String(opt.loglevel || prev.loglevel),
              maindhcp: opt.maindhcp === '1' || opt.maindhcp === 1,
            }));
          }
        }
        setLeases(loaded);
      });
    });
    return () => { active = false; };
  }, []);

  const stageDm = async () => {
    const payload: Record<string, unknown> = {
      authoritative: dm.authoritative ? '1' : '0',
      quietdhcp: dm.quietdhcp ? '1' : '0',
      sequential_ip: dm.sequential_ip ? '1' : '0',
      readethers: dm.readethers ? '1' : '0',
      leasefile: dm.leasefile,
      nohosts: dm.nohosts ? '1' : '0',
      noresolv: dm.noresolv ? '1' : '0',
      resolvfile: dm.resolvfile,
      localservice: dm.localservice ? '1' : '0',
      nonwildcard: dm.nonwildcard ? '1' : '0',
      boguspriv: dm.boguspriv ? '1' : '0',
      enable_tftp: dm.enable_tftp ? '1' : '0',
      dhcpleasemax: dm.dhcpleasemax,
      ednspacket_max: dm.ednspacket_max,
      dnsforwardmax: dm.dnsforwardmax,
      cachesize: dm.cachesize,
      logdhcp: dm.logdhcp ? '1' : '0',
    };
    if (dm.dhcpscript.trim()) payload.dhcpscript = dm.dhcpscript.trim();
    if (dm.addnhosts.trim()) payload.addnhosts = dm.addnhosts.split(',').map((s) => s.trim()).filter(Boolean);
    if (dm.serversfile.trim()) payload.serversfile = dm.serversfile.trim();
    if (dm.iface.trim()) payload.interface = dm.iface.split(',').map((s) => s.trim()).filter(Boolean);
    if (dm.notinterface.trim()) payload.notinterface = dm.notinterface.split(',').map((s) => s.trim()).filter(Boolean);
    if (dm.tftp_root.trim()) payload.tftp_root = dm.tftp_root.trim();
    if (dm.dhcp_boot.trim()) payload.dhcp_boot = dm.dhcp_boot.trim();
    if (dm.queryport.trim()) payload.queryport = dm.queryport.trim();
    if (dm.minport.trim()) payload.minport = dm.minport.trim();
    if (dm.maxport.trim()) payload.maxport = dm.maxport.trim();
    if (dm.local_ttl.trim()) payload.local_ttl = dm.local_ttl.trim();
    if (dm.neg_ttl.trim()) payload.neg_ttl = dm.neg_ttl.trim();
    if (dm.logfacility.trim()) payload.logfacility = dm.logfacility.trim();
    return await uciSet('dhcp', '@dnsmasq[0]', payload);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">DHCP</h2>
      </div>

      <SubTabBar
        tabs={[
          ['leases', 'Leases'],
          ['dnsmasq', 'dnsmasq'],
          ['odhcpd', 'odhcpd'],
        ] as const}
        active={tab}
        onChange={setTab}
      />

      {tab === 'leases' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-[11.5px] leading-relaxed max-w-3xl" style={{ color: 'var(--text-muted)' }}>
              Static leases are used to assign fixed IP addresses and symbolic hostnames to DHCP clients. Use the <b>Add</b> button to add a new lease entry.
            </p>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs min-w-[760px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="py-2 pr-2 font-semibold">Hostname</th>
                    <th className="py-2 px-2 font-semibold">MAC Addresses</th>
                    <th className="py-2 px-2 font-semibold">IPv4 address</th>
                    <th className="py-2 px-2 font-semibold">Lease time</th>
                    <th className="py-2 px-2 font-semibold">DUID/IAIDs</th>
                    <th className="py-2 px-2 font-semibold">IPv6 Token</th>
                    <th className="py-2 px-2 font-semibold">Set Tag</th>
                    <th className="py-2 px-2 font-semibold">Match Tag</th>
                    <th className="py-2 pl-2 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {leases.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-5 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                        This section contains no values yet
                      </td>
                    </tr>
                  ) : (
                    leases.map((l) => (
                      <tr key={l.id} className="hover:bg-[var(--bg-card-hover)]">
                        <td className="py-2 pr-2 font-medium">{l.name || '—'}</td>
                        <td className="py-2 px-2 font-mono text-[11px]">{l.mac || '—'}</td>
                        <td className="py-2 px-2 font-mono text-[11px]">{l.ip || '—'}</td>
                        <td className="py-2 px-2">{l.leasetime || 'default'}</td>
                        <td className="py-2 px-2 font-mono text-[11px]">{l.duid || '—'}</td>
                        <td className="py-2 px-2 font-mono text-[11px]">{l.hostid || '—'}</td>
                        <td className="py-2 px-2">{l.tag || '—'}</td>
                        <td className="py-2 px-2">{l.matchTag || '—'}</td>
                        <td className="py-2 pl-2 text-right">
                          <div className="inline-flex gap-1">
                            <button onClick={() => setEditLease(l)} className="p-1 text-[#006fff]"><Pencil size={12} /></button>
                            <button
                              onClick={async () => {
                                if (l.uciSection) await uciDelete('dhcp', l.uciSection);
                                setLeases((prev) => prev.filter((x) => x.id !== l.id));
                                onToast(`Removed static lease '${l.name || l.mac}'.`);
                              }}
                              className="p-1 text-[var(--unifi-red)]"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <button
              onClick={() => setEditLease('new')}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline pt-1"
              style={{ color: 'var(--unifi-green)' }}
            >
              <Plus size={13} /> Add
            </button>
          </div>

          {/* Active DHCPv4 Leases */}
          <div className="space-y-1.5">
            <h3 className="text-[13px] font-semibold">Active DHCPv4 Leases</h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="py-2 pr-3 font-semibold">Hostname</th>
                    <th className="py-2 px-3 font-semibold">IPv4 address</th>
                    <th className="py-2 px-3 font-semibold">MAC address</th>
                    <th className="py-2 px-3 font-semibold">DUID</th>
                    <th className="py-2 px-3 font-semibold">IAID</th>
                    <th className="py-2 pl-3 font-semibold">Remaining time</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {activeV4.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-5 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                        There are no active leases
                      </td>
                    </tr>
                  ) : (
                    activeV4.map((a) => (
                      <tr key={a.mac} className="hover:bg-[var(--bg-card-hover)]">
                        <td className="py-2 pr-3">{a.hostname}</td>
                        <td className="py-2 px-3 font-mono text-[11px] tabular-nums">{a.ip}</td>
                        <td className="py-2 px-3 font-mono text-[11px]">{a.mac}</td>
                        <td className="py-2 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{a.duid}</td>
                        <td className="py-2 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{a.iaid}</td>
                        <td className="py-2 pl-3 tabular-nums" style={{ color: 'var(--text-secondary)' }}>{a.expires}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active DHCPv6 Leases */}
          <div className="space-y-1.5">
            <h3 className="text-[13px] font-semibold">Active DHCPv6 Leases</h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="py-2 pr-3 font-semibold">Interface</th>
                    <th className="py-2 px-3 font-semibold">Hostname</th>
                    <th className="py-2 px-3 font-semibold">IPv6 addresses</th>
                    <th className="py-2 px-3 font-semibold">DUID</th>
                    <th className="py-2 px-3 font-semibold">IAID</th>
                    <th className="py-2 pl-3 font-semibold">Remaining time</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                      There are no active leases
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Self-generated IPv6 Addresses */}
          <div className="space-y-1.5">
            <h3 className="text-[13px] font-semibold">Self-generated IPv6 Addresses</h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="py-2 pr-3 font-semibold">Interface</th>
                    <th className="py-2 px-3 font-semibold">Hostname</th>
                    <th className="py-2 px-3 font-semibold">IPv6 addresses</th>
                    <th className="py-2 px-3 font-semibold">DUID</th>
                    <th className="py-2 pl-3 font-semibold">Remaining time</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={5} className="py-5 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                      There are no self-generated addresses
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'dnsmasq' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Authoritative" hint="This is the only DHCP server in the local network.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.authoritative} onChange={(e) => setDm({ ...dm, authoritative: e.target.checked })} />
          </FormRow>
          <FormRow label="Quiet DHCP" hint="Suppress logging of routine DHCP operations.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.quietdhcp} onChange={(e) => setDm({ ...dm, quietdhcp: e.target.checked })} />
          </FormRow>
          <FormRow label="Sequential allocation" hint="Allocate IP addresses sequentially, starting from the lowest available.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.sequential_ip} onChange={(e) => setDm({ ...dm, sequential_ip: e.target.checked })} />
          </FormRow>
          <FormRow label="Read /etc/ethers" hint="Read /etc/ethers to configure the DHCP server.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.readethers} onChange={(e) => setDm({ ...dm, readethers: e.target.checked })} />
          </FormRow>
          <FormRow label="Lease file" hint="File to store DHCP lease information.">
            <input value={dm.leasefile} onChange={(e) => setDm({ ...dm, leasefile: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Lease script" hint="Script to run whenever a DHCP lease is added, renewed, or deleted.">
            <input value={dm.dhcpscript} onChange={(e) => setDm({ ...dm, dhcpscript: e.target.value })} placeholder="/usr/sbin/my-lease-hook" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Ignore /etc/hosts">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.nohosts} onChange={(e) => setDm({ ...dm, nohosts: e.target.checked })} />
          </FormRow>
          <FormRow label="Additional hosts files" hint="Comma-separated paths to extra hosts files.">
            <input value={dm.addnhosts} onChange={(e) => setDm({ ...dm, addnhosts: e.target.value })} placeholder="/etc/hosts.extra" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Ignore resolv file" hint="Do not read upstream nameservers from resolv file.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.noresolv} onChange={(e) => setDm({ ...dm, noresolv: e.target.checked })} />
          </FormRow>
          <FormRow label="Resolve file" hint="Local DNS file containing upstream resolvers.">
            <input value={dm.resolvfile} onChange={(e) => setDm({ ...dm, resolvfile: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Additional servers file" hint="File containing upstream DNS servers (e.g. from adblock-lean or VPN).">
            <input value={dm.serversfile} onChange={(e) => setDm({ ...dm, serversfile: e.target.value })} placeholder="/tmp/dnsmasq.servers" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Local service only" hint="Limit DNS service to subnets interfaces on which we are serving DNS.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.localservice} onChange={(e) => setDm({ ...dm, localservice: e.target.checked })} />
          </FormRow>
          <FormRow label="Non-wildcard" hint="Bind only to configured interface addresses instead of wildcard address.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.nonwildcard} onChange={(e) => setDm({ ...dm, nonwildcard: e.target.checked })} />
          </FormRow>
          <FormRow label="Bogus private" hint="Do not forward reverse lookups for local RFC1918 networks.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.boguspriv} onChange={(e) => setDm({ ...dm, boguspriv: e.target.checked })} />
          </FormRow>
          <FormRow label="Listen interfaces" hint="Limit listening to these interfaces (comma-separated, empty = all).">
            <input value={dm.iface} onChange={(e) => setDm({ ...dm, iface: e.target.value })} placeholder="lan, iot" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Exclude interfaces" hint="Prevent listening on these interfaces (comma-separated).">
            <input value={dm.notinterface} onChange={(e) => setDm({ ...dm, notinterface: e.target.value })} placeholder="wan" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Enable TFTP server">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.enable_tftp} onChange={(e) => setDm({ ...dm, enable_tftp: e.target.checked })} />
          </FormRow>
          <FormRow label="TFTP server root">
            <input value={dm.tftp_root} onChange={(e) => setDm({ ...dm, tftp_root: e.target.value })} placeholder="/srv/tftp" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Network boot image">
            <input value={dm.dhcp_boot} onChange={(e) => setDm({ ...dm, dhcp_boot: e.target.value })} placeholder="pxelinux.0" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Max. DHCP leases">
            <input value={dm.dhcpleasemax} onChange={(e) => setDm({ ...dm, dhcpleasemax: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Max. EDNS0 packet size">
            <input value={dm.ednspacket_max} onChange={(e) => setDm({ ...dm, ednspacket_max: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="DNS query port">
            <input value={dm.queryport} onChange={(e) => setDm({ ...dm, queryport: e.target.value })} placeholder="random" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Min query port">
            <input value={dm.minport} onChange={(e) => setDm({ ...dm, minport: e.target.value })} placeholder="1024" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Max query port">
            <input value={dm.maxport} onChange={(e) => setDm({ ...dm, maxport: e.target.value })} placeholder="65535" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Max. concurrent queries">
            <input value={dm.dnsforwardmax} onChange={(e) => setDm({ ...dm, dnsforwardmax: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Cache size">
            <input value={dm.cachesize} onChange={(e) => setDm({ ...dm, cachesize: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Local TTL (s)">
            <input value={dm.local_ttl} onChange={(e) => setDm({ ...dm, local_ttl: e.target.value })} placeholder="0" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Negative cache TTL (s)">
            <input value={dm.neg_ttl} onChange={(e) => setDm({ ...dm, neg_ttl: e.target.value })} placeholder="default" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Log DHCP" hint="Log extra information about DHCP transactions.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={dm.logdhcp} onChange={(e) => setDm({ ...dm, logdhcp: e.target.checked })} />
          </FormRow>
          <FormRow label="Log facility" hint="Log to syslog facility or file path.">
            <input value={dm.logfacility} onChange={(e) => setDm({ ...dm, logfacility: e.target.value })} placeholder="DAEMON" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
        </div>
      )}

      {tab === 'odhcpd' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Lease file">
            <input value={od.leasefile} onChange={(e) => setOd({ ...od, leasefile: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Lease trigger">
            <input value={od.leasetrigger} onChange={(e) => setOd({ ...od, leasetrigger: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="DHCPv6 log level">
            <select value={od.loglevel} onChange={(e) => setOd({ ...od, loglevel: e.target.value })} className={inputCls} style={inputStyle}>
              <option value="0">0 - Emergency</option>
              <option value="3">3 - Error</option>
              <option value="4">4 - Warning</option>
              <option value="6">6 - Info</option>
              <option value="7">7 - Debug</option>
            </select>
          </FormRow>
          <FormRow label="Main DHCP" hint="Use odhcpd as the main DHCPv4/v6 server instead of dnsmasq.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={od.maindhcp} onChange={(e) => setOd({ ...od, maindhcp: e.target.checked })} />
          </FormRow>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={async () => {
            if (tab === 'dnsmasq') {
              const staged = await stageDm();
              if (!staged) {
                onToast('Failed to stage dnsmasq settings on router.');
                return;
              }
            }
            if (tab === 'odhcpd') {
              const staged = await uciSet('dhcp', 'odhcpd', {
                leasefile: od.leasefile,
                leasetrigger: od.leasetrigger,
                loglevel: od.loglevel,
                maindhcp: od.maindhcp ? '1' : '0',
              });
              if (!staged) {
                onToast('Failed to stage odhcpd settings on router.');
                return;
              }
            }
            const ok = await uciCommitAndApply('dhcp');
            onToast(ok ? "Committed & applied '/etc/config/dhcp' on router." : "Failed to apply '/etc/config/dhcp' via ubus.");
          }}
          className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
          style={{ background: 'var(--unifi-green)' }}
        >
          Save &amp; Apply
        </button>
        <button
          onClick={async () => {
            if (tab === 'dnsmasq') await stageDm();
            if (tab === 'odhcpd') {
              await uciSet('dhcp', 'odhcpd', {
                leasefile: od.leasefile,
                leasetrigger: od.leasetrigger,
                loglevel: od.loglevel,
                maindhcp: od.maindhcp ? '1' : '0',
              });
            }
            onToast("Staged 'dhcp' changes — click Save & Apply to commit.");
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Save
        </button>
        <button
          onClick={async () => {
            await uciRevert('dhcp');
            onToast('Reverted staged DHCP changes.');
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Reset
        </button>
      </div>

      {editLease && (
        <CrudModal
          title={editLease === 'new' ? 'Add Static Lease' : `Edit Lease: ${editLease.name || editLease.mac}`}
          fields={[
            { key: 'name', label: 'Hostname' },
            { key: 'mac', label: 'MAC Address(es)' },
            { key: 'ip', label: 'IPv4 Address' },
            { key: 'leasetime', label: 'Lease Time (e.g. 12h, 2d, infinite)' },
            { key: 'duid', label: 'DUID/IAIDs' },
            { key: 'hostid', label: 'IPv6 Token' },
            { key: 'tag', label: 'Set Tag' },
            { key: 'matchTag', label: 'Match Tag' },
          ]}
          initial={
            editLease === 'new'
              ? { name: '', mac: '', ip: '', leasetime: '12h', duid: '', hostid: '', tag: '', matchTag: '' }
              : { ...editLease }
          }
          onSave={async (vals) => {
            const payload = {
              name: String(vals.name || ''),
              mac: String(vals.mac || ''),
              ip: String(vals.ip || ''),
              leasetime: String(vals.leasetime || '12h'),
              ...(vals.duid ? { duid: String(vals.duid) } : {}),
              ...(vals.hostid ? { hostid: String(vals.hostid) } : {}),
              ...(vals.tag ? { tag: String(vals.tag) } : {}),
              ...(vals.matchTag ? { match_tag: String(vals.matchTag) } : {}),
            };
            if (editLease === 'new') {
              const sec = await uciAdd('dhcp', 'host', undefined, payload);
              if (sec) setLeases((prev) => [...prev, { id: sec, uciSection: sec, ...(vals as Omit<StaticLeaseRow, 'id'>) }]);
            } else {
              if (editLease.uciSection) await uciSet('dhcp', editLease.uciSection, payload);
              setLeases((prev) => prev.map((x) => (x.id === editLease.id ? { ...x, ...(vals as Partial<StaticLeaseRow>) } : x)));
            }
            setEditLease(null);
            onToast('Staged static lease — click Save & Apply to commit.');
          }}
          onClose={() => setEditLease(null)}
        />
      )}
    </div>
  );
}

/* ================================================================== *
 * DNS PANEL (Exact 1:1 OpenWrt/EasyWRT dns.js: 7 Tabs)
 * General | Forwards | Files | Cache | Filter | Records | Advanced
 * ================================================================== */
export function DnsPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'general' | 'forwards' | 'files' | 'cache' | 'filter' | 'records' | 'advanced'>('general');

  const [gen, setGen] = useState({
    domain: 'lan',
    local: '/lan/',
    port: '53',
    domainneeded: true,
    localise_queries: true,
    expandhosts: true,
    logqueries: false,
  });

  const [forwards, setForwards] = useState<string[]>(['127.0.0.1#5353']);
  const [newForward, setNewForward] = useState('');
  const [addresses, setAddresses] = useState<string[]>([]);
  const [newAddress, setNewAddress] = useState('');
  const [fwdOpts, setFwdOpts] = useState({
    allservers: false,
    strictorder: false,
    queryport: '',
    minport: '',
    maxport: '',
    dnsforwardmax: '150',
  });

  const [files, setFiles] = useState({
    useHosts: true,
    addnhosts: '',
    noresolv: false,
    resolvfile: '/tmp/resolv.conf.d/resolv.conf.auto',
    serversfile: '',
    readethers: true,
  });

  const [cache, setCache] = useState({
    cachesize: '1000',
    nonegcache: false,
    local_ttl: '0',
    min_cache_ttl: '0',
    max_cache_ttl: '3600',
    neg_ttl: '',
    cache_rr: '',
  });

  const [filter, setFilter] = useState({
    rebind_protection: true,
    rebind_localhost: false,
    rebind_domain: '',
    boguspriv: true,
    filter_aaaa: false,
    filter_a: false,
    filter_srv: false,
    filter_https: false,
    filter_unknown: false,
    filterwin2k: false,
    bogusnxdomain: '',
  });

  const [hosts, setHosts] = useState<{ id: string; ip: string; name: string }[]>([
    { id: 'h1', ip: '192.168.2.1', name: 'openfi.lan' },
  ]);
  const [newHostIp, setNewHostIp] = useState('');
  const [newHostName, setNewHostName] = useState('');
  const [cnames, setCnames] = useState<{ id: string; cname: string; target: string }[]>([]);
  const [newCname, setNewCname] = useState('');
  const [newCnameTarget, setNewCnameTarget] = useState('');
  const [srvs, setSrvs] = useState<{ id: string; srv: string; target: string; port: string }[]>([]);
  const [newSrv, setNewSrv] = useState('');
  const [newSrvTarget, setNewSrvTarget] = useState('');
  const [newSrvPort, setNewSrvPort] = useState('');
  const [mxs, setMxs] = useState<{ id: string; domain: string; relay: string; pref: string }[]>([]);
  const [newMxDomain, setNewMxDomain] = useState('');
  const [newMxRelay, setNewMxRelay] = useState('');
  const [newMxPref, setNewMxPref] = useState('10');
  const [txts, setTxts] = useState<{ id: string; name: string; value: string }[]>([]);
  const [newTxtName, setNewTxtName] = useState('');
  const [newTxtVal, setNewTxtVal] = useState('');

  const [adv, setAdv] = useState({
    dnssec: false,
    dnsseccheckunsigned: false,
    ednspacket_max: '1232',
    ipset: '',
    nftset: '',
    logfacility: '',
    add_subnet: '',
    fast_retry: '',
  });

  useEffect(() => {
    let active = true;
    void uciGet('dhcp').then((vals) => {
      if (!active || !vals) return;
      const loadedHosts: { id: string; ip: string; name: string }[] = [];
      const loadedCnames: { id: string; cname: string; target: string }[] = [];
      const loadedSrvs: { id: string; srv: string; target: string; port: string }[] = [];
      const loadedMxs: { id: string; domain: string; relay: string; pref: string }[] = [];
      const loadedTxts: { id: string; name: string; value: string }[] = [];
      for (const [sec, opt] of Object.entries(vals)) {
        if (opt['.type'] === 'domain') {
          loadedHosts.push({ id: sec, name: String(opt.name || ''), ip: String(opt.ip || '') });
        } else if (opt['.type'] === 'cname') {
          loadedCnames.push({ id: sec, cname: String(opt.cname || ''), target: String(opt.target || '') });
        } else if (opt['.type'] === 'srvhost') {
          loadedSrvs.push({ id: sec, srv: String(opt.srv || ''), target: String(opt.target || ''), port: String(opt.port || '0') });
        } else if (opt['.type'] === 'mxhost') {
          loadedMxs.push({ id: sec, domain: String(opt.domain || ''), relay: String(opt.relay || ''), pref: String(opt.pref || '10') });
        } else if (opt['.type'] === 'txthost') {
          loadedTxts.push({ id: sec, name: String(opt.name || ''), value: String(opt.value || '') });
        } else if (opt['.type'] === 'dnsmasq') {
          setGen((prev) => ({
            ...prev,
            domain: String(opt.domain || prev.domain),
            local: String(opt.local || prev.local),
            port: String(opt.port || prev.port),
            domainneeded: opt.domainneeded !== '0' && opt.domainneeded !== 0,
            localise_queries: opt.localise_queries !== '0' && opt.localise_queries !== 0,
            expandhosts: opt.expandhosts !== '0' && opt.expandhosts !== 0,
            logqueries: opt.logqueries === '1' || opt.logqueries === 1,
          }));
          if (Array.isArray(opt.server)) setForwards(opt.server.map(String));
          if (Array.isArray(opt.address)) setAddresses(opt.address.map(String));
          setFwdOpts((prev) => ({
            ...prev,
            allservers: opt.allservers === '1' || opt.allservers === 1,
            strictorder: opt.strictorder === '1' || opt.strictorder === 1,
            queryport: String(opt.queryport || ''),
            minport: String(opt.minport || ''),
            maxport: String(opt.maxport || ''),
            dnsforwardmax: String(opt.dnsforwardmax || prev.dnsforwardmax),
          }));
          setFiles((prev) => ({
            ...prev,
            useHosts: opt.nohosts !== '1' && opt.nohosts !== 1,
            addnhosts: Array.isArray(opt.addnhosts) ? opt.addnhosts.join(', ') : String(opt.addnhosts || ''),
            noresolv: opt.noresolv === '1' || opt.noresolv === 1,
            resolvfile: String(opt.resolvfile || prev.resolvfile),
            serversfile: String(opt.serversfile || ''),
            readethers: opt.readethers !== '0' && opt.readethers !== 0,
          }));
          setCache((prev) => ({
            ...prev,
            cachesize: String(opt.cachesize || prev.cachesize),
            nonegcache: opt.nonegcache === '1' || opt.nonegcache === 1,
            local_ttl: String(opt.local_ttl || prev.local_ttl),
            min_cache_ttl: String(opt.min_cache_ttl || prev.min_cache_ttl),
            max_cache_ttl: String(opt.max_cache_ttl || prev.max_cache_ttl),
            neg_ttl: String(opt.neg_ttl || ''),
            cache_rr: Array.isArray(opt.cache_rr) ? opt.cache_rr.join(', ') : String(opt.cache_rr || ''),
          }));
          setFilter((prev) => ({
            ...prev,
            rebind_protection: opt.rebind_protection !== '0' && opt.rebind_protection !== 0,
            rebind_localhost: opt.rebind_localhost === '1' || opt.rebind_localhost === 1,
            rebind_domain: Array.isArray(opt.rebind_domain) ? opt.rebind_domain.join(', ') : String(opt.rebind_domain || ''),
            boguspriv: opt.boguspriv !== '0' && opt.boguspriv !== 0,
            filter_aaaa: opt.filter_aaaa === '1' || opt.filter_aaaa === 1,
            filter_a: opt.filter_a === '1' || opt.filter_a === 1,
            filter_srv: opt.filter_srv === '1' || opt.filter_srv === 1,
            filter_https: opt.filter_https === '1' || opt.filter_https === 1,
            filter_unknown: opt.filter_unknown === '1' || opt.filter_unknown === 1,
            filterwin2k: opt.filterwin2k === '1' || opt.filterwin2k === 1,
            bogusnxdomain: Array.isArray(opt.bogusnxdomain) ? opt.bogusnxdomain.join(', ') : String(opt.bogusnxdomain || ''),
          }));
          setAdv((prev) => ({
            ...prev,
            dnssec: opt.dnssec === '1' || opt.dnssec === 1,
            dnsseccheckunsigned: opt.dnsseccheckunsigned === '1' || opt.dnsseccheckunsigned === 1,
            ednspacket_max: String(opt.ednspacket_max || prev.ednspacket_max),
            ipset: Array.isArray(opt.ipset) ? opt.ipset.join(', ') : String(opt.ipset || ''),
            nftset: Array.isArray(opt.nftset) ? opt.nftset.join(', ') : String(opt.nftset || ''),
            logfacility: String(opt.logfacility || ''),
            add_subnet: String(opt.add_subnet || ''),
            fast_retry: String(opt.fast_retry || ''),
          }));
        }
      }
      if (loadedHosts.length > 0) setHosts(loadedHosts);
      if (loadedCnames.length > 0) setCnames(loadedCnames);
      if (loadedSrvs.length > 0) setSrvs(loadedSrvs);
      if (loadedMxs.length > 0) setMxs(loadedMxs);
      if (loadedTxts.length > 0) setTxts(loadedTxts);
    });
    return () => { active = false; };
  }, []);

  const stageAllDns = async () => {
    const payload: Record<string, unknown> = {
      domain: gen.domain,
      local: gen.local,
      port: gen.port,
      domainneeded: gen.domainneeded ? '1' : '0',
      localise_queries: gen.localise_queries ? '1' : '0',
      expandhosts: gen.expandhosts ? '1' : '0',
      logqueries: gen.logqueries ? '1' : '0',
      server: forwards,
      address: addresses,
      allservers: fwdOpts.allservers ? '1' : '0',
      strictorder: fwdOpts.strictorder ? '1' : '0',
      dnsforwardmax: fwdOpts.dnsforwardmax,
      nohosts: files.useHosts ? '0' : '1',
      noresolv: files.noresolv ? '1' : '0',
      resolvfile: files.resolvfile,
      readethers: files.readethers ? '1' : '0',
      cachesize: cache.cachesize,
      nonegcache: cache.nonegcache ? '1' : '0',
      local_ttl: cache.local_ttl,
      min_cache_ttl: cache.min_cache_ttl,
      max_cache_ttl: cache.max_cache_ttl,
      rebind_protection: filter.rebind_protection ? '1' : '0',
      rebind_localhost: filter.rebind_localhost ? '1' : '0',
      boguspriv: filter.boguspriv ? '1' : '0',
      filter_aaaa: filter.filter_aaaa ? '1' : '0',
      filter_a: filter.filter_a ? '1' : '0',
      filter_srv: filter.filter_srv ? '1' : '0',
      filter_https: filter.filter_https ? '1' : '0',
      filter_unknown: filter.filter_unknown ? '1' : '0',
      filterwin2k: filter.filterwin2k ? '1' : '0',
      dnssec: adv.dnssec ? '1' : '0',
      dnsseccheckunsigned: adv.dnsseccheckunsigned ? '1' : '0',
      ednspacket_max: adv.ednspacket_max,
    };
    if (fwdOpts.queryport.trim()) payload.queryport = fwdOpts.queryport.trim();
    if (fwdOpts.minport.trim()) payload.minport = fwdOpts.minport.trim();
    if (fwdOpts.maxport.trim()) payload.maxport = fwdOpts.maxport.trim();
    if (files.addnhosts.trim()) payload.addnhosts = files.addnhosts.split(',').map((s) => s.trim()).filter(Boolean);
    if (files.serversfile.trim()) payload.serversfile = files.serversfile.trim();
    if (cache.neg_ttl.trim()) payload.neg_ttl = cache.neg_ttl.trim();
    if (cache.cache_rr.trim()) payload.cache_rr = cache.cache_rr.split(',').map((s) => s.trim()).filter(Boolean);
    if (filter.rebind_domain.trim()) payload.rebind_domain = filter.rebind_domain.split(',').map((s) => s.trim()).filter(Boolean);
    if (filter.bogusnxdomain.trim()) payload.bogusnxdomain = filter.bogusnxdomain.split(',').map((s) => s.trim()).filter(Boolean);
    if (adv.ipset.trim()) payload.ipset = adv.ipset.split(',').map((s) => s.trim()).filter(Boolean);
    if (adv.nftset.trim()) payload.nftset = adv.nftset.split(',').map((s) => s.trim()).filter(Boolean);
    if (adv.logfacility.trim()) payload.logfacility = adv.logfacility.trim();
    if (adv.add_subnet.trim()) payload.add_subnet = adv.add_subnet.trim();
    if (adv.fast_retry.trim()) payload.fast_retry = adv.fast_retry.trim();
    return await uciSet('dhcp', '@dnsmasq[0]', payload);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-[15px] font-semibold">DNS</h2>

      <SubTabBar
        tabs={[
          ['general', 'General'],
          ['forwards', 'Forwards'],
          ['files', 'Files'],
          ['cache', 'Cache'],
          ['filter', 'Filter'],
          ['records', 'Records'],
          ['advanced', 'Advanced'],
        ] as const}
        active={tab}
        onChange={setTab}
      />

      {tab === 'general' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Domain required" hint="Don't forward DNS requests without DNS name.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={gen.domainneeded} onChange={(e) => setGen({ ...gen, domainneeded: e.target.checked })} />
          </FormRow>
          <FormRow label="Localise queries" hint="Localise hostname depending on the requesting subnet if multiple IPs are available.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={gen.localise_queries} onChange={(e) => setGen({ ...gen, localise_queries: e.target.checked })} />
          </FormRow>
          <FormRow label="Expand hosts" hint="Add local domain suffix to names served from hosts files.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={gen.expandhosts} onChange={(e) => setGen({ ...gen, expandhosts: e.target.checked })} />
          </FormRow>
          <FormRow label="Local server" hint="Local domain specification. Names matching this domain are never forwarded and are resolved from DHCP or hosts files only.">
            <input value={gen.local} onChange={(e) => setGen({ ...gen, local: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Local domain" hint="Local domain suffix appended to DHCP names and hosts file entries.">
            <input value={gen.domain} onChange={(e) => setGen({ ...gen, domain: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="DNS server port" hint="Listening port for inbound DNS queries.">
            <input value={gen.port} onChange={(e) => setGen({ ...gen, port: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Log queries" hint="Write received DNS requests to syslog.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={gen.logqueries} onChange={(e) => setGen({ ...gen, logqueries: e.target.checked })} />
          </FormRow>
        </div>
      )}

      {tab === 'forwards' && (
        <div className="space-y-5 max-w-2xl">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">DNS forwardings</h3>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              List of DNS servers to forward requests to (e.g. <code>1.1.1.1</code>, <code>127.0.0.1#5353</code>, <code>/example.com/10.0.0.1</code>).
            </p>
            <div className="space-y-2">
              {forwards.map((f, idx) => (
                <div key={`${f}-${idx}`} className="flex items-center gap-2">
                  <input value={f} onChange={(e) => setForwards((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))} className={`${inputCls} font-mono`} style={inputStyle} />
                  <button onClick={() => setForwards((prev) => prev.filter((_, i) => i !== idx))} className="px-2.5 py-1.5 rounded-[5px] border text-xs" style={{ borderColor: 'var(--border)', color: 'var(--unifi-red)' }}>Delete</button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input value={newForward} onChange={(e) => setNewForward(e.target.value)} placeholder="e.g. 9.9.9.9" className={`${inputCls} font-mono`} style={inputStyle} />
              <button onClick={() => { if (!newForward.trim()) return; setForwards((p) => [...p, newForward.trim()]); setNewForward(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold shrink-0" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-xs font-semibold">Addresses (domain → IP overrides)</h3>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Force a domain to resolve to a fixed IP (e.g. <code>/router.home/192.168.2.1</code>).</p>
            <div className="space-y-2">
              {addresses.map((a, idx) => (
                <div key={`${a}-${idx}`} className="flex items-center gap-2">
                  <input value={a} onChange={(e) => setAddresses((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))} className={`${inputCls} font-mono`} style={inputStyle} />
                  <button onClick={() => setAddresses((prev) => prev.filter((_, i) => i !== idx))} className="px-2.5 py-1.5 rounded-[5px] border text-xs" style={{ borderColor: 'var(--border)', color: 'var(--unifi-red)' }}>Delete</button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input value={newAddress} onChange={(e) => setNewAddress(e.target.value)} placeholder="/example.local/192.168.2.10" className={`${inputCls} font-mono`} style={inputStyle} />
              <button onClick={() => { if (!newAddress.trim()) return; setAddresses((p) => [...p, newAddress.trim()]); setNewAddress(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold shrink-0" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
          </div>

          <div className="divide-y pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <FormRow label="All servers" hint="Query all available upstream servers simultaneously.">
              <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={fwdOpts.allservers} onChange={(e) => setFwdOpts({ ...fwdOpts, allservers: e.target.checked })} />
            </FormRow>
            <FormRow label="Strict order" hint="Query upstream servers strictly in the order listed.">
              <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={fwdOpts.strictorder} onChange={(e) => setFwdOpts({ ...fwdOpts, strictorder: e.target.checked })} />
            </FormRow>
            <FormRow label="DNS query port">
              <input value={fwdOpts.queryport} onChange={(e) => setFwdOpts({ ...fwdOpts, queryport: e.target.value })} placeholder="random" className={`${inputCls} font-mono`} style={inputStyle} />
            </FormRow>
            <FormRow label="Min / Max query port">
              <div className="flex gap-2">
                <input value={fwdOpts.minport} onChange={(e) => setFwdOpts({ ...fwdOpts, minport: e.target.value })} placeholder="1024" className={`${inputCls} font-mono`} style={inputStyle} />
                <input value={fwdOpts.maxport} onChange={(e) => setFwdOpts({ ...fwdOpts, maxport: e.target.value })} placeholder="65535" className={`${inputCls} font-mono`} style={inputStyle} />
              </div>
            </FormRow>
            <FormRow label="Max. concurrent queries">
              <input value={fwdOpts.dnsforwardmax} onChange={(e) => setFwdOpts({ ...fwdOpts, dnsforwardmax: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
            </FormRow>
          </div>
        </div>
      )}

      {tab === 'files' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Use /etc/hosts" hint="Serve static entries from /etc/hosts.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={files.useHosts} onChange={(e) => setFiles({ ...files, useHosts: e.target.checked })} />
          </FormRow>
          <FormRow label="Additional hosts files" hint="Comma-separated paths to extra hosts files.">
            <input value={files.addnhosts} onChange={(e) => setFiles({ ...files, addnhosts: e.target.value })} placeholder="/etc/hosts.extra" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Ignore resolve file" hint="Do not read upstream nameservers from resolv file.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={files.noresolv} onChange={(e) => setFiles({ ...files, noresolv: e.target.checked })} />
          </FormRow>
          <FormRow label="Resolve file" hint="Local DNS file containing upstream resolvers.">
            <input value={files.resolvfile} onChange={(e) => setFiles({ ...files, resolvfile: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Additional servers file" hint="File listing extra upstream servers (e.g. adblock-lean or VPN).">
            <input value={files.serversfile} onChange={(e) => setFiles({ ...files, serversfile: e.target.value })} placeholder="/tmp/dnsmasq.servers" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Read /etc/ethers">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={files.readethers} onChange={(e) => setFiles({ ...files, readethers: e.target.checked })} />
          </FormRow>
        </div>
      )}

      {tab === 'cache' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Cache size" hint="Size of DNS query cache (0 disables caching).">
            <input value={cache.cachesize} onChange={(e) => setCache({ ...cache, cachesize: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="No negative cache" hint="Do not cache negative (NXDOMAIN) replies.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={cache.nonegcache} onChange={(e) => setCache({ ...cache, nonegcache: e.target.checked })} />
          </FormRow>
          <FormRow label="Local TTL (s)" hint="TTL returned for local hosts/DHCP records.">
            <input value={cache.local_ttl} onChange={(e) => setCache({ ...cache, local_ttl: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Min cache TTL (s)">
            <input value={cache.min_cache_ttl} onChange={(e) => setCache({ ...cache, min_cache_ttl: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Max cache TTL (s)">
            <input value={cache.max_cache_ttl} onChange={(e) => setCache({ ...cache, max_cache_ttl: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Negative cache TTL (s)">
            <input value={cache.neg_ttl} onChange={(e) => setCache({ ...cache, neg_ttl: e.target.value })} placeholder="default" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Cache RR types" hint="Comma-separated extra RR types to cache (e.g. ANY, TXT).">
            <input value={cache.cache_rr} onChange={(e) => setCache({ ...cache, cache_rr: e.target.value })} placeholder="ANY" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
        </div>
      )}

      {tab === 'filter' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="Rebind protection" hint="Discard upstream RFC1918 responses.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.rebind_protection} onChange={(e) => setFilter({ ...filter, rebind_protection: e.target.checked })} />
          </FormRow>
          <FormRow label="Allow localhost" hint="Allow upstream responses in the 127.0.0.0/8 range.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.rebind_localhost} onChange={(e) => setFilter({ ...filter, rebind_localhost: e.target.checked })} />
          </FormRow>
          <FormRow label="Domain whitelist" hint="Domains exempt from rebind protection (comma-separated).">
            <input value={filter.rebind_domain} onChange={(e) => setFilter({ ...filter, rebind_domain: e.target.value })} placeholder="plex.direct" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Filter private (boguspriv)" hint="Do not forward reverse lookups for local networks.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.boguspriv} onChange={(e) => setFilter({ ...filter, boguspriv: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter IPv6 AAAA records">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filter_aaaa} onChange={(e) => setFilter({ ...filter, filter_aaaa: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter IPv4 A records">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filter_a} onChange={(e) => setFilter({ ...filter, filter_a: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter SRV records">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filter_srv} onChange={(e) => setFilter({ ...filter, filter_srv: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter HTTPS/SVCB records">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filter_https} onChange={(e) => setFilter({ ...filter, filter_https: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter unknown query types">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filter_unknown} onChange={(e) => setFilter({ ...filter, filter_unknown: e.target.checked })} />
          </FormRow>
          <FormRow label="Filter useless (filterwin2k)" hint="Filter useless Windows DNS requests.">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={filter.filterwin2k} onChange={(e) => setFilter({ ...filter, filterwin2k: e.target.checked })} />
          </FormRow>
          <FormRow label="Bogus NXDomain" hint="Comma-separated IPs to convert to NXDOMAIN.">
            <input value={filter.bogusnxdomain} onChange={(e) => setFilter({ ...filter, bogusnxdomain: e.target.value })} placeholder="64.94.110.11" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
        </div>
      )}

      {tab === 'records' && (
        <div className="space-y-6 max-w-3xl">
          {/* Hostnames */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">Hostnames (`domain`)</h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}><th className="py-1.5 pr-3 font-semibold">Hostname</th><th className="py-1.5 px-3 font-semibold">IP Address</th><th className="py-1.5 pl-3 text-right"></th></tr></thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {hosts.map((h) => (
                    <tr key={h.id}><td className="py-1.5 pr-3 font-mono">{h.name}</td><td className="py-1.5 px-3 font-mono">{h.ip}</td><td className="py-1.5 pl-3 text-right"><button onClick={async () => { await uciDelete('dhcp', h.id); setHosts((p) => p.filter((x) => x.id !== h.id)); }} className="text-xs text-[var(--unifi-red)]">Delete</button></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <input value={newHostName} onChange={(e) => setNewHostName(e.target.value)} placeholder="nas.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[150px]" style={inputStyle} />
              <input value={newHostIp} onChange={(e) => setNewHostIp(e.target.value)} placeholder="192.168.2.50" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[150px]" style={inputStyle} />
              <button onClick={async () => { if (!newHostName.trim() || !newHostIp.trim()) return; const sec = await uciAdd('dhcp', 'domain', undefined, { name: newHostName.trim(), ip: newHostIp.trim() }); setHosts((p) => [...p, { id: sec || `h-${Date.now()}`, name: newHostName.trim(), ip: newHostIp.trim() }]); setNewHostName(''); setNewHostIp(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
          </div>

          {/* CNAMEs */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">CNAMEs (`cname`)</h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}><th className="py-1.5 pr-3 font-semibold">Domain</th><th className="py-1.5 px-3 font-semibold">Target</th><th className="py-1.5 pl-3 text-right"></th></tr></thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {cnames.length === 0 ? <tr><td colSpan={3} className="py-3 text-center italic" style={{ color: 'var(--text-muted)' }}>No CNAME records</td></tr> : cnames.map((c) => (
                    <tr key={c.id}><td className="py-1.5 pr-3 font-mono">{c.cname}</td><td className="py-1.5 px-3 font-mono">{c.target}</td><td className="py-1.5 pl-3 text-right"><button onClick={async () => { await uciDelete('dhcp', c.id); setCnames((p) => p.filter((x) => x.id !== c.id)); }} className="text-xs text-[var(--unifi-red)]">Delete</button></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <input value={newCname} onChange={(e) => setNewCname(e.target.value)} placeholder="alias.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[150px]" style={inputStyle} />
              <input value={newCnameTarget} onChange={(e) => setNewCnameTarget(e.target.value)} placeholder="server.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[150px]" style={inputStyle} />
              <button onClick={async () => { if (!newCname.trim() || !newCnameTarget.trim()) return; const sec = await uciAdd('dhcp', 'cname', undefined, { cname: newCname.trim(), target: newCnameTarget.trim() }); setCnames((p) => [...p, { id: sec || `cn-${Date.now()}`, cname: newCname.trim(), target: newCnameTarget.trim() }]); setNewCname(''); setNewCnameTarget(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
          </div>

          {/* SRV */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">SRV records (`srvhost`)</h3>
            <div className="flex flex-wrap gap-2">
              <input value={newSrv} onChange={(e) => setNewSrv(e.target.value)} placeholder="_ldap._tcp.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[140px]" style={inputStyle} />
              <input value={newSrvTarget} onChange={(e) => setNewSrvTarget(e.target.value)} placeholder="target.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[130px]" style={inputStyle} />
              <input value={newSrvPort} onChange={(e) => setNewSrvPort(e.target.value)} placeholder="389" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono w-20" style={inputStyle} />
              <button onClick={async () => { if (!newSrv.trim() || !newSrvTarget.trim()) return; const sec = await uciAdd('dhcp', 'srvhost', undefined, { srv: newSrv.trim(), target: newSrvTarget.trim(), port: newSrvPort || '0' }); setSrvs((p) => [...p, { id: sec || `sv-${Date.now()}`, srv: newSrv.trim(), target: newSrvTarget.trim(), port: newSrvPort || '0' }]); setNewSrv(''); setNewSrvTarget(''); setNewSrvPort(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
            {srvs.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-3 py-1.5 rounded-[5px] border text-xs font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>{s.srv} → {s.target}:{s.port}</span>
                <button onClick={async () => { await uciDelete('dhcp', s.id); setSrvs((p) => p.filter((x) => x.id !== s.id)); }} className="text-[var(--unifi-red)]">Delete</button>
              </div>
            ))}
          </div>

          {/* MX */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">MX records (`mxhost`)</h3>
            <div className="flex flex-wrap gap-2">
              <input value={newMxDomain} onChange={(e) => setNewMxDomain(e.target.value)} placeholder="example.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[140px]" style={inputStyle} />
              <input value={newMxRelay} onChange={(e) => setNewMxRelay(e.target.value)} placeholder="mail.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[130px]" style={inputStyle} />
              <input value={newMxPref} onChange={(e) => setNewMxPref(e.target.value)} placeholder="10" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono w-20" style={inputStyle} />
              <button onClick={async () => { if (!newMxDomain.trim() || !newMxRelay.trim()) return; const sec = await uciAdd('dhcp', 'mxhost', undefined, { domain: newMxDomain.trim(), relay: newMxRelay.trim(), pref: newMxPref || '10' }); setMxs((p) => [...p, { id: sec || `mx-${Date.now()}`, domain: newMxDomain.trim(), relay: newMxRelay.trim(), pref: newMxPref || '10' }]); setNewMxDomain(''); setNewMxRelay(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
            {mxs.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-3 py-1.5 rounded-[5px] border text-xs font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>{m.domain} → {m.relay} (pref {m.pref})</span>
                <button onClick={async () => { await uciDelete('dhcp', m.id); setMxs((p) => p.filter((x) => x.id !== m.id)); }} className="text-[var(--unifi-red)]">Delete</button>
              </div>
            ))}
          </div>

          {/* TXT */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold">TXT records (`txthost`)</h3>
            <div className="flex flex-wrap gap-2">
              <input value={newTxtName} onChange={(e) => setNewTxtName(e.target.value)} placeholder="_dmarc.lan" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[140px]" style={inputStyle} />
              <input value={newTxtVal} onChange={(e) => setNewTxtVal(e.target.value)} placeholder="v=DMARC1; p=none" className="px-2.5 py-1.5 text-xs rounded-[5px] border font-mono flex-1 min-w-[160px]" style={inputStyle} />
              <button onClick={async () => { if (!newTxtName.trim() || !newTxtVal.trim()) return; const sec = await uciAdd('dhcp', 'txthost', undefined, { name: newTxtName.trim(), value: newTxtVal.trim() }); setTxts((p) => [...p, { id: sec || `tx-${Date.now()}`, name: newTxtName.trim(), value: newTxtVal.trim() }]); setNewTxtName(''); setNewTxtVal(''); }} className="px-3 py-1.5 rounded-[5px] border text-xs font-semibold" style={{ borderColor: 'var(--border)', color: 'var(--unifi-green)' }}>Add</button>
            </div>
            {txts.map((t) => (
              <div key={t.id} className="flex items-center justify-between px-3 py-1.5 rounded-[5px] border text-xs font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                <span>{t.name} = "{t.value}"</span>
                <button onClick={async () => { await uciDelete('dhcp', t.id); setTxts((p) => p.filter((x) => x.id !== t.id)); }} className="text-[var(--unifi-red)]">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'advanced' && (
        <div className="divide-y max-w-2xl" style={{ borderColor: 'var(--border-subtle)' }}>
          <FormRow label="DNSSEC">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={adv.dnssec} onChange={(e) => setAdv({ ...adv, dnssec: e.target.checked })} />
          </FormRow>
          <FormRow label="DNSSEC check unsigned">
            <input type="checkbox" className="accent-[#38cc65] mt-1.5" checked={adv.dnsseccheckunsigned} onChange={(e) => setAdv({ ...adv, dnsseccheckunsigned: e.target.checked })} />
          </FormRow>
          <FormRow label="Max. EDNS0 packet size">
            <input value={adv.ednspacket_max} onChange={(e) => setAdv({ ...adv, ednspacket_max: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="IP sets (`ipset`)" hint="Comma-separated domain→ipset rules.">
            <input value={adv.ipset} onChange={(e) => setAdv({ ...adv, ipset: e.target.value })} placeholder="/example.com/my_set" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="NFT sets (`nftset`)" hint="Comma-separated domain→nftables set rules.">
            <input value={adv.nftset} onChange={(e) => setAdv({ ...adv, nftset: e.target.value })} placeholder="/example.com/4#inet#fw4#my_set" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Log facility">
            <input value={adv.logfacility} onChange={(e) => setAdv({ ...adv, logfacility: e.target.value })} placeholder="DAEMON" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Add EDNS client subnet">
            <input value={adv.add_subnet} onChange={(e) => setAdv({ ...adv, add_subnet: e.target.value })} placeholder="32,128" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
          <FormRow label="Fast retry">
            <input value={adv.fast_retry} onChange={(e) => setAdv({ ...adv, fast_retry: e.target.value })} placeholder="default" className={`${inputCls} font-mono`} style={inputStyle} />
          </FormRow>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={async () => {
            const staged = await stageAllDns();
            if (!staged) {
              onToast('Failed to stage DNS settings on router.');
              return;
            }
            const ok = await uciCommitAndApply('dhcp');
            onToast(ok ? 'Committed & applied DNS settings on router.' : 'Failed to apply DNS settings via ubus.');
          }}
          className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white"
          style={{ background: 'var(--unifi-green)' }}
        >
          Save &amp; Apply
        </button>
        <button
          onClick={async () => {
            const ok = await stageAllDns();
            onToast(ok ? 'Staged DNS settings in /etc/config/dhcp.' : 'Failed to stage DNS settings.');
          }}
          className="px-4 py-1.5 rounded-[5px] border text-xs font-medium"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          Save
        </button>
        <button
          onClick={async () => {
            await uciRevert('dhcp');
            onToast('Reverted staged DNS changes.');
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
