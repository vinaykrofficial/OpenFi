import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Cpu,
  ShieldCheck,
  Wifi,
  Activity,
  ChevronRight,
  HardDrive,
  Thermometer,
  Globe,
} from 'lucide-react';
import type { DashboardBundle, TimeRange } from '../api/types';
import { TrafficAreaChart } from '../components/Charts';
import { PortStrip } from '../components/PortStrip';
import { GlobeMap } from '../components/GlobeMap';
import { ClientBrandBadge, formatUptime, maskIp } from '../components/Icons';
import type { NavId } from '../components/Layout';

export function DashboardView({
  data,
  redact,
  onNavigate,
}: {
  data: DashboardBundle;
  redact: boolean;
  onNavigate: (id: NavId) => void;
}) {
  const [range, setRange] = useState<TimeRange>('5m');
  const { status, clients, radios, adguard, adblockLean, datamap } = data;
  const pts = data.traffic[range];
  const avgDown = pts.reduce((a, b) => a + b.downMbps, 0) / pts.length;
  const peakDown = Math.max(...pts.map((p) => p.downMbps));
  const onlineClients = clients.filter((c) => c.online);

  return (
    <div className="space-y-4">
      {/* Top Gateway + ISP Activity Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 unifi-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(18,184,134,0.75)]" />
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--unifi-green)' }}>
                  Online · {status.isp.uptimePct}%
                </span>
              </div>
              <h2 className="text-[17px] font-semibold tracking-[-0.015em] mt-1.5">{status.platform.model}</h2>
              <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {status.platform.soc} · <span className="font-mono text-[11px]">{status.platform.wirelessDriver}</span>
              </p>
            </div>
            <div
              className="flex flex-col items-center justify-center rounded-xl px-3 py-1.5 border shrink-0"
              style={{ background: 'var(--unifi-blue-soft)', borderColor: 'rgba(0,111,255,0.22)' }}
            >
              <span className="text-[10px] font-medium" style={{ color: 'var(--unifi-blue)' }}>Wi-Fi</span>
              <span className="text-base font-bold leading-tight tabular-nums" style={{ color: 'var(--unifi-blue)' }}>
                {status.health.wifiScore}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl p-3 border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">ISP Provider</div>
              <div className="font-semibold mt-1 truncate">{status.isp.name}</div>
              <div className="tabular-nums text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {maskIp(status.isp.ip, redact)}
              </div>
            </div>
            <div className="rounded-xl p-3 border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">WAN Latency</div>
              <div className="font-semibold mt-1 tabular-nums">{status.isp.latencyMs} ms</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--unifi-green)' }}>
                {status.isp.lossPct}% packet loss
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            {status.isp.multiWan.map((w) => (
              <span
                key={w.iface}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-lg border"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: w.status === 'online' ? 'var(--unifi-green)' : w.status === 'standby' ? 'var(--unifi-amber)' : 'var(--unifi-red)' }}
                />
                {w.iface}
              </span>
            ))}
            <span className="ml-auto text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              Up {formatUptime(status.health.uptimeSec)}
            </span>
          </div>
        </div>

        <div className="xl:col-span-8 unifi-card p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-semibold tracking-[-0.01em]">Internet & Wi-Fi Activity</h3>
              <div className="flex flex-wrap items-center gap-4 mt-1 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-[#006fff]">
                  <ArrowDown size={13} /> {status.isp.downMbps.toFixed(1)} Mbps
                </span>
                <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--unifi-green)' }}>
                  <ArrowUp size={13} /> {status.isp.upMbps.toFixed(1)} Mbps
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Avg {avgDown.toFixed(1)} · Peak {peakDown.toFixed(1)} Mbps
                </span>
              </div>
            </div>

            <div className="inline-flex p-0.5 rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
              {(['5m', '1h', '24h', '7d', '30d'] as TimeRange[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className="px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all"
                  style={{
                    background: range === r ? 'var(--unifi-blue)' : 'transparent',
                    color: range === r ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <TrafficAreaChart points={pts} height={190} showWifi />
        </div>
      </div>

      {/* Physical RJ45 Ports + System Resources */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 unifi-card p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold tracking-[-0.01em]">Port Manager</h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Green 1G/2.5G · Amber 100M · Gold activity
            </span>
          </div>
          <PortStrip ports={status.ports} />
        </div>

        <div className="xl:col-span-5 unifi-card p-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'CPU Load', value: `${status.health.cpuPct}%`, sub: `Load ${status.health.loadAvg[0]}`, pct: status.health.cpuPct, icon: Cpu, color: '#006fff' },
            { label: 'Memory', value: `${status.health.ramPct}%`, sub: `${status.health.ramAvailMb} MB free / ${status.health.ramTotalMb} MB`, pct: status.health.ramPct, icon: HardDrive, color: '#845ef7' },
            { label: 'SoC Temp', value: `${status.health.tempC}°C`, sub: status.platform.chipset, pct: Math.min(100, status.health.tempC), icon: Thermometer, color: status.health.tempC > 65 ? '#fa5252' : '#12b886' },
            { label: 'Conntrack', value: `${status.health.conntrackUsed}`, sub: `of ${status.health.conntrackMax}`, pct: Math.round((status.health.conntrackUsed / status.health.conntrackMax) * 100), icon: Activity, color: '#15aabf' },
            ...(status.health.usbStorage
              ? [{
                  label: status.health.usbStorage.extroot ? 'Extroot USB' : 'USB Storage',
                  value: `${(status.health.usbStorage.totalGb - status.health.usbStorage.usedGb).toFixed(1)} GB`,
                  sub: `free · ${status.health.usbStorage.usedGb}/${status.health.usbStorage.totalGb} GB (${status.health.usbStorage.device})`,
                  pct: Math.max(2, Math.round((status.health.usbStorage.usedGb / status.health.usbStorage.totalGb) * 100)),
                  icon: HardDrive,
                  color: '#38cc65',
                }]
              : []),
            ...(status.health.swapActive
              ? [{
                  label: 'Swap RAM',
                  value: `${(status.health.swapTotalMb / 1024).toFixed(1)} GB`,
                  sub: `${status.health.swapUsedMb} MB used · Active`,
                  pct: Math.max(2, Math.round((status.health.swapUsedMb / status.health.swapTotalMb) * 100)),
                  icon: Activity,
                  color: '#f5a524',
                }]
              : []),
          ].map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.label} className="rounded-xl border p-3 flex flex-col justify-between" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-1">
                  <span className="unifi-label truncate">{m.label}</span>
                  <Icon size={13} style={{ color: 'var(--text-muted)' }} />
                </div>
                <div className="text-[19px] font-semibold tracking-[-0.02em] tabular-nums mt-1">{m.value}</div>
                <div className="w-full h-1.5 rounded-full overflow-hidden mt-2" style={{ background: 'var(--bg-pill)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${m.pct}%`, background: m.color }} />
                </div>
                <div className="text-[10px] mt-1 truncate" style={{ color: 'var(--text-muted)' }} title={m.sub}>{m.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Bento Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 unifi-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold">Active Clients ({onlineClients.length})</h3>
            <button onClick={() => onNavigate('clients')} className="text-xs font-medium inline-flex items-center gap-0.5 text-[var(--unifi-blue)] hover:underline">
              View all <ChevronRight size={13} />
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {onlineClients.slice(0, 5).map((c) => (
              <div key={c.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <ClientBrandBadge brand={c.brand} model={c.model} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{c.name}</div>
                  <div className="text-[11px] truncate font-mono" style={{ color: 'var(--text-muted)' }}>
                    {c.connection} · {maskIp(c.ip, redact)}
                  </div>
                </div>
                <div className="text-right text-[11px] tabular-nums shrink-0">
                  <div className="font-semibold flex items-center justify-end gap-1.5">
                    <span style={{ color: 'var(--chart-down)' }}>↓ {c.downMbps.toFixed(1)}</span>
                    <span style={{ color: 'var(--chart-up)' }}>↑ {c.upMbps.toFixed(1)}</span>
                    <span className="font-normal text-[10px]" style={{ color: 'var(--text-muted)' }}>Mbps</span>
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>{c.todayGb.toFixed(1)} GB today</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 unifi-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold inline-flex items-center gap-1.5">
              <ShieldCheck size={15} style={{ color: 'var(--unifi-green)' }} /> DNS Protection
            </h3>
            {(adguard.installed || adblockLean.installed) && (
              <button
                onClick={() => onNavigate(adblockLean.installed ? 'adblock' : 'adguard')}
                className="text-xs font-medium inline-flex items-center gap-0.5 text-[var(--unifi-blue)] hover:underline"
              >
                Manage <ChevronRight size={13} />
              </button>
            )}
          </div>

          {!adguard.installed && !adblockLean.installed ? (
            <div className="rounded-xl border border-dashed p-4 text-center text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
              No adblocker detected (`adblock-lean` / `AdGuard Home`).
            </div>
          ) : (
            <div className={`grid gap-2.5 ${adguard.installed && adblockLean.installed ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {adguard.installed && (
                <button
                  onClick={() => onNavigate('adguard')}
                  className="rounded-xl border p-3 text-left transition-colors hover:border-[var(--unifi-blue)]/50"
                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="unifi-label">AdGuard Home</div>
                  <div className="text-lg font-semibold tabular-nums mt-1" style={{ color: 'var(--unifi-green)' }}>
                    {adguard.blocked24h.toLocaleString()}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {adguard.running ? `${adguard.blockedPct}% blocked` : 'Stopped'}
                  </div>
                </button>
              )}
              {adblockLean.installed && (
                <button
                  onClick={() => onNavigate('adblock')}
                  className="rounded-xl border p-3 text-left transition-colors hover:border-[var(--unifi-blue)]/50"
                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="unifi-label">adblock-lean-plus</div>
                  <div className="text-lg font-semibold tabular-nums mt-1">
                    {adblockLean.blockedDomains >= 1000 ? `${(adblockLean.blockedDomains / 1000).toFixed(0)}k` : adblockLean.blockedDomains}
                  </div>
                  <div className="text-[11px]" style={{ color: adblockLean.running ? 'var(--unifi-green)' : 'var(--text-muted)' }}>
                    {adblockLean.running ? (adblockLean.paused ? 'Paused' : 'Active') : 'Stopped'} · {adblockLean.listCount} lists
                  </div>
                </button>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            {radios.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <span className="inline-flex items-center gap-2 font-medium">
                  <Wifi size={13} className="text-[var(--unifi-blue)]" /> {r.band} · Ch {r.channel} ({r.widthMhz}M)
                </span>
                <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {r.clientsCount} clients · {r.retriesPct}% retry
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 unifi-card p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold inline-flex items-center gap-1.5">
              <Globe size={15} className="text-[var(--unifi-blue)]" /> Where Data Goes
            </h3>
            <button onClick={() => onNavigate('datamap')} className="text-xs font-medium inline-flex items-center gap-0.5 text-[var(--unifi-blue)] hover:underline">
              Explore <ChevronRight size={13} />
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <GlobeMap data={datamap} size={154} compact />
            <div className="flex-1 space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Domestic ({datamap.homeCity.split(',')[1]?.trim()})</span>
                  <span className="font-semibold tabular-nums">{datamap.domesticPct}%</span>
                </div>
                <div className="h-1.5 rounded-full mt-1" style={{ background: 'var(--bg-pill)' }}>
                  <div className="h-full rounded-full" style={{ width: `${datamap.domesticPct}%`, background: 'var(--unifi-green)' }} />
                </div>
              </div>
              {datamap.countries.slice(1, 4).map((c) => (
                <div key={c.code} className="flex items-center justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>{c.name}</span>
                  <span className="font-medium tabular-nums">{c.sharePct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
