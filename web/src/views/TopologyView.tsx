import React, { useState } from 'react';
import { Globe, Router, Wifi, Cable, Usb } from 'lucide-react';
import type { ClientDevice, DashboardBundle } from '../api/types';
import { ClientBrandBadge } from '../components/Icons';
import { Rj45JackSvg } from '../components/PortStrip';

function linkStyle(mbps: number, color: string) {
  const isHeavy = mbps >= 35;
  const isMed = mbps >= 8 && mbps < 35;
  const isLight = mbps > 0.2 && mbps < 8;
  return {
    width: isHeavy ? 3.5 : isMed ? 2.4 : isLight ? 1.5 : 1,
    duration: isHeavy ? '0.45s' : isMed ? '0.85s' : '1.6s',
    active: mbps > 0.2,
    heavy: isHeavy,
    med: isMed,
    color: isHeavy ? 'var(--chart-down)' : color,
  };
}

function ClientNode({ c, isLast = false }: { c: ClientDevice; isLast?: boolean }) {
  const total = c.downMbps + c.upMbps;
  const ls = linkStyle(total, c.connection === 'Wired' ? 'var(--unifi-green)' : c.connection === '5GHz' ? 'var(--unifi-blue)' : 'var(--unifi-amber)');

  return (
    <div className="relative pl-4">
      {/* Continuous vertical spine connecting cleanly to the header/previous card above */}
      <span
        className="absolute left-[5px] -top-2 w-[2px] rounded-full"
        style={{
          bottom: isLast ? '50%' : '-8px',
          background: ls.active ? ls.color : 'var(--border)',
          opacity: ls.active ? 0.55 : 0.7,
        }}
      />

      {/* Crisp horizontal animated branch from spine straight into the card border */}
      <svg
        className="absolute left-[5px] top-1/2 -translate-y-1/2 overflow-visible pointer-events-none"
        width="13"
        height="8"
        viewBox="0 0 13 8"
      >
        <line
          x1="0"
          y1="4"
          x2="11"
          y2="4"
          stroke={ls.active ? ls.color : 'var(--border)'}
          strokeWidth={ls.heavy ? 2.5 : ls.med ? 2 : 1.5}
          strokeDasharray={ls.active ? '3 3' : undefined}
          strokeLinecap="round"
          style={ls.active ? { animation: `flow-dash ${ls.duration} linear infinite` } : undefined}
        />
        <circle cx="11" cy="4" r={ls.heavy ? 2.5 : 2} fill={ls.active ? ls.color : 'var(--border)'} />
      </svg>

      <div
        className="flex items-center gap-2 p-2.5 rounded-[8px] border transition-all"
        style={{
          background: ls.heavy ? 'var(--unifi-blue-soft)' : 'var(--bg-card)',
          borderColor: ls.heavy ? 'var(--unifi-blue)' : ls.med ? 'var(--border)' : 'var(--border-subtle)',
          borderWidth: ls.heavy ? '1.5px' : '1px',
          boxShadow: ls.heavy ? '0 0 0 1px rgba(0,110,255,0.14)' : 'none',
        }}
      >
        <ClientBrandBadge brand={c.brand} model={c.model} size="sm" />
        <div className="min-w-0 flex-1">
          <div className={`text-xs truncate flex items-center gap-1.5 ${ls.heavy ? 'font-bold' : ls.med ? 'font-semibold' : 'font-medium'}`}>
            {ls.active && (
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ background: ls.color, animation: ls.heavy ? 'pulse-led 0.6s infinite' : 'pulse-led 1.4s infinite' }}
              />
            )}
            <span className="truncate">{c.name}</span>
          </div>
          <div className="text-[10px] tabular-nums truncate" style={{ color: 'var(--text-muted)' }}>
            {c.signalDbm ? `${c.signalDbm} dBm · ${c.phyRateMbps}M` : c.portOrSsid}
          </div>
        </div>
        <div className="text-right tabular-nums shrink-0">
          <div className={`${ls.heavy ? 'text-[12px] font-bold' : 'text-[11px] font-semibold'}`} style={{ color: ls.active ? ls.color : 'var(--text-muted)' }}>
            ↓ {c.downMbps.toFixed(1)}
          </div>
          <div className="text-[9px]" style={{ color: 'var(--chart-up)' }}>
            ↑ {c.upMbps.toFixed(1)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TopologyView({ data }: { data: DashboardBundle }) {
  const { status, clients, radios } = data;
  const [onlyActive, setOnlyActive] = useState(false);

  const visible = onlyActive ? clients.filter((c) => c.online && c.downMbps + c.upMbps > 0.2) : clients.filter((c) => c.online);
  const wifi5 = visible.filter((c) => c.connection === '5GHz').sort((a, b) => b.downMbps - a.downMbps);
  const wifi24 = visible.filter((c) => c.connection === '2.4GHz').sort((a, b) => b.downMbps - a.downMbps);
  const wired = visible.filter((c) => c.connection === 'Wired').sort((a, b) => b.downMbps - a.downMbps);

  const wanPort = status.ports.find((p) => p.role === 'wan');
  const lanPorts = status.ports.filter((p) => p.role === 'lan');
  const usbWan = status.isp.multiWan.find((w) => w.iface.toLowerCase().includes('usb') || w.iface.toLowerCase().includes('wwan'));

  return (
    <div className="unifi-dot-canvas rounded-[8px] border p-5 overflow-x-auto" style={{ borderColor: 'var(--border)' }}>
      {/* Header & legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-[15px] font-semibold">Live Traffic Topology</h2>
          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-medium"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Line thickness &amp; flow speed scale with live throughput
            </span>
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10.5px]"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <span style={{ color: 'var(--chart-down)' }}>WAN</span>
              <span>·</span>
              <span style={{ color: 'var(--unifi-amber)' }}>USB</span>
              <span>·</span>
              <span style={{ color: 'var(--unifi-green)' }}>LAN</span>
              <span className="font-sans ml-0.5">breakdown</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
            <span className="w-4 h-[3.5px] rounded-full" style={{ background: 'var(--chart-down)' }} /> Heavy (&gt;35M)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
            <span className="w-4 h-[2px] rounded-full" style={{ background: 'var(--unifi-blue)' }} /> Medium
          </span>
          <button
            onClick={() => setOnlyActive((v) => !v)}
            className="px-2.5 py-1 rounded-[4px] font-semibold border transition-colors"
            style={{
              background: onlyActive ? 'var(--unifi-blue)' : 'var(--bg-card)',
              borderColor: onlyActive ? 'var(--unifi-blue)' : 'var(--border)',
              color: onlyActive ? '#fff' : 'var(--text-secondary)',
            }}
          >
            {onlyActive ? 'Showing Active Only' : 'Show Active Only'}
          </button>
        </div>
      </div>

      <div className="min-w-[1060px] flex flex-col items-center">
        {/* TIER 1: Dual Uplinks (WAN + USB Failover) */}
        <div className="flex items-stretch gap-5">
          {/* Primary WAN */}
          <div className="unifi-card px-4 py-3 flex items-center gap-3" style={{ borderColor: 'var(--chart-down)', borderWidth: '1.5px' }}>
            <div className="w-9 h-9 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-blue-soft)', color: 'var(--chart-down)' }}>
              <Globe size={19} />
            </div>
            <div>
              <div className="unifi-label">WAN · {wanPort ? `${wanPort.speedMbps >= 1000 ? `${wanPort.speedMbps / 1000}G` : `${wanPort.speedMbps}M`}` : 'UP'}</div>
              <div className="text-xs font-bold">{status.isp.name}</div>
              <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--chart-down)' }}>↓ {status.isp.downMbps}M</span> · <span style={{ color: 'var(--chart-up)' }}>↑ {status.isp.upMbps}M</span> · {status.isp.latencyMs}ms
              </div>
            </div>
          </div>

          {/* USB / WWAN Failover */}
          <div className="unifi-card px-4 py-3 flex items-center gap-3" style={{ borderColor: usbWan?.status === 'online' ? 'var(--unifi-green)' : 'var(--border)' }}>
            <div className="w-9 h-9 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-amber-soft)', color: 'var(--unifi-amber)' }}>
              <Usb size={18} />
            </div>
            <div>
              <div className="unifi-label">USB / WWAN</div>
              <div className="text-xs font-semibold">{usbWan?.iface || 'usb0 (No Modem)'}</div>
              <div className="text-[11px]" style={{ color: usbWan?.status === 'online' ? 'var(--unifi-green)' : 'var(--unifi-amber)' }}>
                {usbWan ? `${usbWan.status} · ${usbWan.latencyMs} ms` : 'Standby'}
              </div>
            </div>
          </div>
        </div>

        {/* Animated Uplink Flow */}
        <svg width="260" height="38" viewBox="0 0 260 38">
          <path
            d="M 85 0 V 18 H 130 V 38"
            fill="none"
            stroke="var(--chart-down)"
            strokeWidth="3.5"
            strokeDasharray="6 5"
            style={{ animation: 'flow-dash 0.45s linear infinite' }}
          />
          <path
            d="M 190 0 V 18 H 130"
            fill="none"
            stroke="var(--unifi-amber)"
            strokeWidth="1.5"
            strokeDasharray="4 5"
            opacity="0.55"
          />
        </svg>

        {/* TIER 2: Gateway */}
        <div className="unifi-card px-6 py-4 flex items-center gap-4" style={{ borderColor: 'var(--unifi-green)', borderWidth: '1.5px' }}>
          <div className="w-11 h-11 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
            <Router size={22} />
          </div>
          <div>
            <div className="unifi-label">Gateway · {status.platform.chipset}</div>
            <div className="text-sm font-bold">{status.platform.model}</div>
            <div className="text-[11px] font-mono" style={{ color: 'var(--text-secondary)' }}>
              {status.platform.lanIp} · {status.platform.wirelessDriver} · CPU {status.health.cpuPct}% · {status.health.tempC}°C
            </div>
          </div>
        </div>

        {/* Physical Ports Bar (Per LAN / WAN / USB summary) */}
        <svg width="76%" height="26" viewBox="0 0 600 26" preserveAspectRatio="none">
          <path d="M 300 0 V 26" stroke="var(--unifi-blue)" strokeWidth="2.5" strokeDasharray="5 4" style={{ animation: 'flow-dash 0.7s linear infinite' }} />
        </svg>

        <div className="unifi-card px-4 py-3 w-full max-w-4xl mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="unifi-label">Physical Port Flow (WAN / LAN1–LAN4 / USB)</span>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Live RX/TX per port</span>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {[
              ...(wanPort ? [{ ...wanPort, icon: 'wan' as const }] : []),
              ...lanPorts.map((p) => ({ ...p, icon: 'lan' as const })),
              { id: 'usb0', label: 'USB', role: 'lan' as const, up: Boolean(usbWan), speedMbps: usbWan ? 480 : 0, duplex: 'full' as const, vlan: 'Failover', rxMbps: 0, txMbps: 0, icon: 'usb' as const },
            ].map((p) => {
              const total = p.rxMbps + p.txMbps;
              const heavy = total >= 40;
              return (
                <div
                  key={p.id}
                  className="rounded-[6px] border px-2.5 py-2 text-center transition-colors"
                  style={{
                    background: p.up ? 'rgba(16, 185, 129, 0.06)' : 'var(--bg-panel)',
                    borderColor: p.up
                      ? (heavy ? 'rgba(16, 185, 129, 0.42)' : 'rgba(16, 185, 129, 0.22)')
                      : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between w-full px-0.5 text-[10.5px] font-semibold">
                    <span className="truncate">{p.label}</span>
                    <span
                      className="text-[9.5px] font-medium px-1.5 py-0.5 rounded tabular-nums"
                      style={{
                        background: p.icon === 'wan' ? 'var(--unifi-blue-soft)' : 'var(--bg-pill)',
                        color: p.icon === 'wan' ? 'var(--unifi-blue)' : 'var(--text-secondary)',
                      }}
                    >
                      {p.up ? (p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`) : 'DOWN'}
                    </span>
                  </div>
                  <div className="flex items-center justify-center my-0.5">
                    {p.icon === 'usb' ? (
                      <div
                        className="w-[48px] h-[34px] rounded-[5px] flex items-center justify-center border"
                        style={{ background: '#11141a', borderColor: p.up ? '#f59e0b' : '#334155' }}
                      >
                        <Usb size={17} style={{ color: p.up ? '#fbbf24' : '#71717a' }} />
                      </div>
                    ) : (
                      <Rj45JackSvg up={p.up} speedMbps={p.speedMbps} trafficMbps={total} width={48} height={34} />
                    )}
                  </div>
                  <div className="text-[10px] tabular-nums font-semibold" style={{ color: total > 0.2 ? 'var(--chart-down)' : 'var(--text-muted)' }}>
                    {total > 0 ? `↓${p.rxMbps.toFixed(0)} ↑${p.txMbps.toFixed(0)}` : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Branch lines aligned exactly to all 6 column centers (50, 150, 250, 350, 450, 550) */}
        <svg className="w-full" height="34" viewBox="0 0 600 34" preserveAspectRatio="none">
          {[
            ...lanPorts.map((port, idx) => ({
              key: port.id,
              x: 50 + idx * 100,
              ls: linkStyle(port.rxMbps + port.txMbps, 'var(--unifi-green)'),
            })),
            {
              key: 'wifi5',
              x: 450,
              ls: linkStyle(wifi5.reduce((a, b) => a + b.downMbps + b.upMbps, 0), 'var(--chart-down)'),
            },
            {
              key: 'wifi24',
              x: 550,
              ls: linkStyle(wifi24.reduce((a, b) => a + b.downMbps + b.upMbps, 0), 'var(--unifi-amber)'),
            },
          ].map(({ key, x, ls }) => (
            <g key={key}>
              {/* Base guide line */}
              <path
                d={`M 300 0 V 16 H ${x} V 34`}
                fill="none"
                stroke="var(--border)"
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
              {/* Animated traffic flow overlay for every active LAN & Wi-Fi branch */}
              {ls.active && (
                <path
                  d={`M 300 0 V 16 H ${x} V 34`}
                  fill="none"
                  stroke={ls.color}
                  strokeWidth={ls.width}
                  strokeDasharray="6 5"
                  vectorEffect="non-scaling-stroke"
                  style={{ animation: `flow-dash ${ls.duration} linear infinite` }}
                />
              )}
            </g>
          ))}
        </svg>

        {/* TIER 3: Split per-LAN port columns (LAN 1 – LAN 4) + Wi-Fi Radios */}
        <div className="grid grid-cols-6 gap-3 w-full">
          {lanPorts.map((port) => {
            const portClients = wired.filter((c) => c.portOrSsid.toLowerCase().includes(port.label.toLowerCase()));
            const total = port.rxMbps + port.txMbps;
            const ls = linkStyle(total, 'var(--unifi-green)');
            return (
              <div key={port.id} className="space-y-2">
                <div
                  className="unifi-card px-2.5 py-2 text-center space-y-0.5"
                  style={{
                    borderColor: ls.heavy ? 'var(--chart-down)' : port.up ? 'var(--unifi-green)' : 'var(--border-subtle)',
                    borderWidth: ls.heavy ? '1.5px' : '1px',
                  }}
                >
                  <div className="flex items-center justify-center gap-1 text-[11px] font-semibold">
                    <Cable size={12} style={{ color: port.up ? (ls.heavy ? 'var(--chart-down)' : 'var(--unifi-green)') : 'var(--text-muted)' }} />
                    {port.label}
                  </div>
                  <div className="text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {port.up ? `${port.speedMbps >= 1000 ? `${port.speedMbps / 1000}G` : `${port.speedMbps}M`} · ${port.vlan.replace('VLAN ', 'V')}` : 'Unplugged'}
                  </div>
                  <div className="text-[10px] tabular-nums font-semibold" style={{ color: ls.active ? ls.color : 'var(--text-muted)' }}>
                    {ls.active ? `↓${port.rxMbps.toFixed(1)} ↑${port.txMbps.toFixed(1)}` : '—'}
                  </div>
                </div>
                <div className="space-y-2">
                  {portClients.length === 0 ? (
                    <div className="text-center text-[10px] py-4 rounded-[8px] border border-dashed" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                      {port.up ? 'No active flow' : 'Empty'}
                    </div>
                  ) : (
                    portClients.map((c, idx) => <ClientNode key={c.id} c={c} isLast={idx === portClients.length - 1} />)
                  )}
                </div>
              </div>
            );
          })}

          {/* 5 GHz Radio */}
          <div className="space-y-2">
            <div className="unifi-card px-2.5 py-2 text-center space-y-0.5" style={{ borderColor: 'var(--chart-down)' }}>
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold">
                <Wifi size={12} style={{ color: 'var(--chart-down)' }} /> 5 GHz ({wifi5.length})
              </div>
              <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Ch {radios[1]?.channel} · {radios[1]?.widthMhz}M
              </div>
              <div className="text-[10px] tabular-nums font-semibold" style={{ color: 'var(--chart-down)' }}>
                {wifi5.reduce((a, b) => a + b.downMbps, 0).toFixed(1)}M
              </div>
            </div>
            <div className="space-y-2">
              {wifi5.map((c, idx) => <ClientNode key={c.id} c={c} isLast={idx === wifi5.length - 1} />)}
            </div>
          </div>

          {/* 2.4 GHz Radio */}
          <div className="space-y-2">
            <div className="unifi-card px-2.5 py-2 text-center space-y-0.5" style={{ borderColor: 'var(--unifi-amber)' }}>
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold">
                <Wifi size={12} style={{ color: 'var(--unifi-amber)' }} /> 2.4 GHz ({wifi24.length})
              </div>
              <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Ch {radios[0]?.channel} · {radios[0]?.widthMhz}M
              </div>
              <div className="text-[10px] tabular-nums font-semibold" style={{ color: 'var(--unifi-amber)' }}>
                {wifi24.length > 0 ? `${wifi24.reduce((a, b) => a + b.downMbps, 0).toFixed(1)}M` : '—'}
              </div>
            </div>
            <div className="space-y-2">
              {wifi24.length === 0 ? (
                <div className="text-center text-[10px] py-4 rounded-[8px] border border-dashed" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  No active flow
                </div>
              ) : (
                wifi24.map((c, idx) => <ClientNode key={c.id} c={c} isLast={idx === wifi24.length - 1} />)
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
