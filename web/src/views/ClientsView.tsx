import React, { useMemo, useState } from 'react';
import {
  Search,
  ShieldBan,
  ShieldCheck,
  Download,
  X,
  ArrowRight,
  Lock,
} from 'lucide-react';
import type { ClientDevice, VpnRouteMode } from '../api/types';
import { ClientBrandBadge, maskIp, maskMac } from '../components/Icons';
import { Sparkline } from '../components/Charts';

export function ClientsView({
  clients,
  redact,
  onToggleBlock,
  onChangeVpn,
}: {
  clients: ClientDevice[];
  redact: boolean;
  onToggleBlock: (id: string) => void;
  onChangeVpn: (id: string, mode: VpnRouteMode) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'online' | '5GHz' | '2.4GHz' | 'Wired' | 'blocked'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(clients[0]?.id ?? null);
  const [pcapMsg, setPcapMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      if (filter === 'online' && !c.online) return false;
      if (filter === 'blocked' && !c.blocked) return false;
      if ((filter === '5GHz' || filter === '2.4GHz' || filter === 'Wired') && c.connection !== filter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.brand.toLowerCase().includes(q) ||
        c.ip.includes(q) ||
        c.mac.toLowerCase().includes(q)
      );
    });
  }, [clients, query, filter]);

  const selected = clients.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      {/* Compact UniFi summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Clients', val: clients.length, tone: 'var(--text-primary)' },
          { label: 'Online Now', val: clients.filter((c) => c.online).length, tone: 'var(--unifi-green)' },
          { label: 'VPN Routed', val: clients.filter((c) => c.vpnRoute !== 'direct').length, tone: 'var(--unifi-purple)' },
          { label: 'Blocked', val: clients.filter((c) => c.blocked).length, tone: 'var(--unifi-red)' },
        ].map((s) => (
          <div key={s.label} className="unifi-card px-4 py-3 flex items-center justify-between">
            <span className="unifi-label">{s.label}</span>
            <span className="text-lg font-semibold tabular-nums" style={{ color: s.tone }}>{s.val}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Client Table */}
        <div className={`${selected ? 'xl:col-span-8' : 'xl:col-span-12'} unifi-card overflow-hidden`}>
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clients, IP, or MAC..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
            </div>
            <div className="inline-flex p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
              {(['all', 'online', '5GHz', '2.4GHz', 'Wired', 'blocked'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors"
                  style={{
                    background: filter === f ? 'var(--unifi-blue)' : 'transparent',
                    color: filter === f ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {f === 'all' ? 'All' : f === 'blocked' ? 'Blocked' : f}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2.5 px-4 unifi-label">Device</th>
                  <th className="py-2.5 px-3 unifi-label">IP / MAC</th>
                  <th className="py-2.5 px-3 unifi-label">Link</th>
                  <th className="py-2.5 px-3 unifi-label">VPN</th>
                  <th className="py-2.5 px-3 unifi-label text-right">Throughput</th>
                  <th className="py-2.5 px-4 unifi-label text-right">Today</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filtered.map((c) => {
                  const isSel = c.id === selectedId;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-card-hover)]"
                      style={{ background: isSel ? 'var(--unifi-blue-soft)' : 'transparent' }}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <ClientBrandBadge brand={c.brand} model={c.model} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.blocked ? 'bg-red-500' : c.online ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
                              <span className="truncate">{c.name}</span>
                            </div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>{c.model}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        <div>{maskIp(c.ip, redact)}</div>
                        <div style={{ color: 'var(--text-muted)' }}>{maskMac(c.mac, redact)}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium">{c.connection}</div>
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {c.signalDbm ? `${c.signalDbm} dBm` : c.portOrSsid}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            background: c.vpnRoute === 'direct' ? 'var(--bg-input)' : 'var(--unifi-purple-soft)',
                            color: c.vpnRoute === 'direct' ? 'var(--text-muted)' : 'var(--unifi-purple)',
                          }}
                        >
                          {c.vpnRoute !== 'direct' && <Lock size={9} />}
                          {c.vpnRoute === 'direct' ? 'Direct' : c.vpnRoute === 'wireguard' ? 'WG' : 'TS'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {c.online ? (
                          <>
                            <div className="font-semibold text-[#006fff]">↓ {c.downMbps.toFixed(1)}</div>
                            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>↑ {c.upMbps.toFixed(1)}</div>
                          </>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>{c.lastSeen}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-medium">{c.todayGb.toFixed(1)} GB</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Client Inspector Drawer */}
        {selected && (
          <div className="xl:col-span-4 unifi-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-3 min-w-0">
                <ClientBrandBadge brand={selected.brand} model={selected.model} size="lg" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold truncate">{selected.name}</h3>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>{selected.model}</p>
                </div>
              </div>
              <button onClick={() => setSelectedId(null)} className="p-1 rounded-lg hover:bg-[var(--bg-pill)]" style={{ color: 'var(--text-muted)' }}>
                <X size={15} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onToggleBlock(selected.id)}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border transition-colors"
                style={{
                  background: selected.blocked ? 'var(--unifi-green-soft)' : 'var(--unifi-red-soft)',
                  color: selected.blocked ? 'var(--unifi-green)' : 'var(--unifi-red)',
                  borderColor: selected.blocked ? 'rgba(18,184,134,0.28)' : 'rgba(250,82,82,0.28)',
                }}
              >
                {selected.blocked ? <ShieldCheck size={14} /> : <ShieldBan size={14} />}
                {selected.blocked ? 'Unblock' : 'Block'}
              </button>
              <button
                onClick={() => {
                  setPcapMsg(`30s tcpdump queued for ${selected.ip}`);
                  setTimeout(() => setPcapMsg(null), 2600);
                }}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <Download size={14} /> Capture .pcap
              </button>
            </div>
            {pcapMsg && (
              <div className="text-[11px] px-3 py-1.5 rounded-lg" style={{ background: 'var(--unifi-blue-soft)', color: 'var(--unifi-blue)' }}>{pcapMsg}</div>
            )}

            <div className="space-y-1.5">
              <div className="unifi-label">VPN Policy Route</div>
              <div className="grid grid-cols-3 p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                {(['direct', 'wireguard', 'tailscale'] as VpnRouteMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => onChangeVpn(selected.id, m)}
                    className="py-1.5 rounded-md text-[11px] font-semibold capitalize transition-colors"
                    style={{
                      background: selected.vpnRoute === m ? 'var(--unifi-blue)' : 'transparent',
                      color: selected.vpnRoute === m ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border p-3 space-y-1.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">24h Activity</div>
              <Sparkline values={selected.activity24h} color="#006fff" height={40} />
            </div>

            <div className="space-y-1.5">
              <div className="unifi-label">Path Trace</div>
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                {selected.path.map((hop, i) => (
                  <React.Fragment key={i}>
                    <span className="px-2 py-1 rounded-md border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                      {hop}
                    </span>
                    {i < selected.path.length - 1 && <ArrowRight size={10} style={{ color: 'var(--text-muted)' }} />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="unifi-label">Top Domains</div>
              {selected.usingNow.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selected.usingNow.map((u) => (
                    <span key={u} className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
                      {u}
                    </span>
                  ))}
                </div>
              )}
              <div className="divide-y rounded-xl border overflow-hidden" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                {selected.topDomains.map((d) => (
                  <div key={d.domain} className="flex justify-between text-xs px-3 py-2">
                    <span className="font-mono text-[11px]">{d.domain}</span>
                    <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>{d.hits}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
