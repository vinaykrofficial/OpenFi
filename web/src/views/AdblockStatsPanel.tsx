import React, { useMemo, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

const HOURLY = [
  { label: '21:30', blocked: 3100, cache: 520, upstream: 1120 },
  { label: '22:30', blocked: 1420, cache: 280, upstream: 640 },
  { label: '23:30', blocked: 310, cache: 80, upstream: 160 },
  { label: '00:30', blocked: 220, cache: 70, upstream: 140 },
  { label: '01:30', blocked: 160, cache: 55, upstream: 110 },
  { label: '02:30', blocked: 145, cache: 40, upstream: 95 },
  { label: '03:30', blocked: 140, cache: 45, upstream: 100 },
  { label: '04:30', blocked: 185, cache: 65, upstream: 130 },
  { label: '05:30', blocked: 260, cache: 90, upstream: 170 },
  { label: '06:30', blocked: 640, cache: 180, upstream: 390 },
  { label: '07:30', blocked: 2450, cache: 410, upstream: 1020 },
  { label: '08:30', blocked: 2780, cache: 450, upstream: 920 },
  { label: '09:30', blocked: 1920, cache: 310, upstream: 1210 },
  { label: '10:30', blocked: 380, cache: 110, upstream: 240 },
  { label: '11:30', blocked: 1580, cache: 290, upstream: 610 },
  { label: '12:30', blocked: 1980, cache: 350, upstream: 820 },
  { label: '13:30', blocked: 1180, cache: 240, upstream: 540 },
  { label: '14:30', blocked: 3420, cache: 540, upstream: 1590 },
  { label: '15:30', blocked: 2560, cache: 430, upstream: 960 },
  { label: '16:30', blocked: 1560, cache: 320, upstream: 690 },
  { label: '17:30', blocked: 1920, cache: 410, upstream: 1060 },
  { label: '18:30', blocked: 3950, cache: 580, upstream: 1780 },
  { label: '19:30', blocked: 5240, cache: 740, upstream: 1956 },
  { label: 'now', blocked: 980, cache: 180, upstream: 390 },
];

const UPSTREAMS = [
  { name: 'dns.cloudflare.com: 7 ms', color: '#4285f4', pts: [8, 7, 6, 7, 6, 6, 7, 7, 6, 7, 8, 7, 8, 7, 7, 6, 7, 8, 7, 7, 6, 7, 7, 6] as (number | null)[] },
  { name: 'dns.google: 161 ms', color: '#d99b1e', pts: [null, null, null, null, null, null, null, null, null, null, null, null, 28, 128, null, 82, null, null, null, null, 95, 250, 38, 34] as (number | null)[] },
  { name: 'dns.quad9.net: 510 ms', color: '#8e44ad', pts: [340, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 290, null, null, 380, 345, 790, 410] as (number | null)[] },
];

const TOP_BLOCKED = [
  ['googleads.g.doubleclick.net', 3225],
  ['mobile.events.data.microsoft.com', 2489],
  ['sessions.bugsnag.com', 2422],
  ['settings-win.data.microsoft.com', 2031],
  ['graph.facebook.com', 1733],
  ['browser-intake-datadoghq.com', 1305],
  ['event.dc.oppomobile.com', 1239],
  ['app-measurement.com', 1190],
  ['in1-spiky.clevertap-prod.com', 907],
  ['clevertap-prod.com', 779],
] as const;

const TOP_ALLOWED = [
  ['tp-link.com', 5020],
  ['microsoft.com', 1321],
  ['google.com', 757],
  ['www.google.com', 639],
  ['cloudflare.com', 576],
  ['api.miwifi.com', 387],
  ['play.googleapis.com', 345],
  ['lb._dns-sd._udp.0.2.168.192.in-addr.arpa', 334],
  ['api.whatsapp.net', 325],
  ['i.instagram.com', 229],
] as const;

const TOP_DEVICES = [
  ['MiWiFi-R3L', 15022],
  ['OnePlus-Nord-5', 14348],
  ['RYZEN-PC', 11497],
  ['Archer_C1200', 5031],
  ['Vinay-s-S23', 4925],
] as const;

const QUERY_LOG = [
  { time: '20:45:12', device: 'RYZEN-PC', domain: 'googleads.g.doubleclick.net', status: 'blocked', upstream: '—', ms: '0.05 ms' },
  { time: '20:45:11', device: 'Vinay-s-S23', domain: 'api.whatsapp.net', status: 'allowed', upstream: 'dns.cloudflare.com', ms: '7 ms' },
  { time: '20:45:09', device: 'OnePlus-Nord-5', domain: 'event.dc.oppomobile.com', status: 'blocked', upstream: '—', ms: '0.04 ms' },
  { time: '20:45:07', device: 'MiWiFi-R3L', domain: 'api.miwifi.com', status: 'allowed', upstream: 'cache', ms: '0.06 ms' },
  { time: '20:45:04', device: 'RYZEN-PC', domain: 'settings-win.data.microsoft.com', status: 'blocked', upstream: '—', ms: '0.05 ms' },
  { time: '20:45:01', device: 'Archer_C1200', domain: 'tp-link.com', status: 'allowed', upstream: 'dns.google', ms: '42 ms' },
];

export function AdblockStatsPanel() {
  const [statsOn, setStatsOn] = useState(true);
  const [keepLog, setKeepLog] = useState(true);
  const [showUpstreamTimes, setShowUpstreamTimes] = useState(true);
  const [logStatus, setLogStatus] = useState<'all' | 'blocked' | 'allowed'>('all');
  const [logDevice, setLogDevice] = useState('All');
  const [logQuery, setLogQuery] = useState('');

  const maxBar = Math.max(...HOURLY.map((h) => h.blocked + h.cache + h.upstream));

  const filteredLog = useMemo(() => {
    return QUERY_LOG.filter((q) => {
      if (logStatus !== 'all' && q.status !== logStatus) return false;
      if (logDevice !== 'All' && q.device !== logDevice) return false;
      if (logQuery.trim()) {
        const s = logQuery.toLowerCase();
        return q.domain.toLowerCase().includes(s) || q.device.toLowerCase().includes(s);
      }
      return true;
    });
  }, [logStatus, logDevice, logQuery]);

  // Build SVG path for upstream line chart
  const chartW = 920;
  const chartH = 148;
  const padL = 36;
  const padR = 14;
  const padT = 10;
  const padB = 22;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const xPos = (i: number) => padL + (i / (HOURLY.length - 1)) * innerW;
  const yPos = (v: number) => padT + innerH - (Math.min(820, v) / 820) * innerH;

  return (
    <div className="space-y-5">
      {/* Top Controls matching screenshot */}
      <div className="unifi-card p-4 space-y-2.5">
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Optional. Kept in RAM only (a query log of at most 20,000 queries, about 2 MB) and started anew after a reboot or a restart of the filter. The filter counts the queries it answers; dnsmasq logs nothing.
        </p>

        <button onClick={() => setStatsOn((v) => !v)} className="inline-flex items-center gap-2.5 text-xs font-semibold">
          <span
            className="w-9 h-5 rounded-full p-0.5 transition-colors flex items-center"
            style={{ background: statsOn ? 'var(--unifi-green)' : 'var(--bg-pill)' }}
          >
            <span className={`w-4 h-4 rounded-full bg-white transition-transform ${statsOn ? 'translate-x-4' : ''}`} />
          </span>
          <span>Statistics <span style={{ color: statsOn ? 'var(--text-primary)' : 'var(--text-muted)' }}>{statsOn ? 'on' : 'off'}</span></span>
        </button>

        <div className="space-y-2 pl-2">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={keepLog} onChange={(e) => setKeepLog(e.target.checked)} className="mt-0.5 accent-[#38cc65]" />
            <div>
              <div className="text-xs font-medium">Keep the query log</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                It shows which device asked for which name: tell the people using this network. Off: counters and top lists only.
              </div>
            </div>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={showUpstreamTimes} onChange={(e) => setShowUpstreamTimes(e.target.checked)} className="mt-0.5 accent-[#38cc65]" />
            <div>
              <div className="text-xs font-medium">Show the answer times of the upstream DNS servers</div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                A setting of this browser; the router measures them anyway.
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* Last 24 hours — 5 KPI Cards */}
      <div className="space-y-2">
        <div className="text-xs font-semibold">Last 24 hours</div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="unifi-card px-4 py-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Queries</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">62,135</div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>last 24 hours</div>
          </div>

          <div
            className="rounded-[8px] border px-4 py-3"
            style={{ background: 'rgba(234, 67, 53, 0.08)', borderColor: 'rgba(234, 67, 53, 0.35)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--unifi-red)' }}>Blocked</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>59.8 %</div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>37,154 queries</div>
          </div>

          <div
            className="rounded-[8px] border px-4 py-3"
            style={{ background: 'rgba(66, 133, 244, 0.08)', borderColor: 'rgba(66, 133, 244, 0.35)' }}
          >
            <div className="text-[11px]" style={{ color: 'var(--unifi-blue)' }}>Allowed</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>40.2 %</div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>24,981 queries, 29.5 % of them from the cache</div>
          </div>

          <div className="unifi-card px-4 py-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Local answer</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">64 µs</div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>filter's own time</div>
          </div>

          <div className="unifi-card px-4 py-3">
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Upstream answer</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">226 ms</div>
            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>mean of the upstream servers</div>
          </div>
        </div>
      </div>

      {/* Queries per hour — Stacked Bar Chart */}
      <div className="unifi-card p-4 space-y-2.5">
        <div>
          <div className="text-xs font-semibold">Queries per hour</div>
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            One bar is one hour; the last bar is the current hour so far. Busiest hour: 7,936 queries at 19:30.
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#4c8bf5]" /> allowed, asked upstream</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#34a853]" /> allowed from the cache</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[2px] bg-[#ea4335]" /> blocked</span>
          </div>
        </div>

        <div className="pt-2 flex items-end gap-1 h-[180px] border-b" style={{ borderColor: 'var(--border)' }}>
          {HOURLY.map((h) => {
            const total = h.blocked + h.cache + h.upstream;
            const bPct = (h.blocked / maxBar) * 100;
            const cPct = (h.cache / maxBar) * 100;
            const uPct = (h.upstream / maxBar) * 100;
            return (
              <div
                key={h.label}
                className="flex-1 h-full flex flex-col justify-end group"
                title={`${h.label} · Total ${total.toLocaleString()} (Blocked ${h.blocked.toLocaleString()}, Cache ${h.cache.toLocaleString()}, Upstream ${h.upstream.toLocaleString()})`}
              >
                <div className="w-full rounded-t-[2px] bg-[#4c8bf5] transition-opacity group-hover:opacity-85" style={{ height: `${uPct}%` }} />
                <div className="w-full bg-[#34a853] transition-opacity group-hover:opacity-85" style={{ height: `${cPct}%` }} />
                <div className="w-full bg-[#ea4335] transition-opacity group-hover:opacity-85" style={{ height: `${bPct}%` }} />
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {HOURLY.map((h, i) => (
            <span key={h.label} className={i % 3 === 0 || i === HOURLY.length - 1 ? 'opacity-100' : 'opacity-0 hidden sm:inline'}>
              {h.label}
            </span>
          ))}
        </div>
      </div>

      {/* Upstream answer time, ms */}
      {showUpstreamTimes && (
        <div className="unifi-card p-4 space-y-2">
          <div>
            <div className="text-xs font-semibold">Upstream answer time, ms</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              How long the DNS servers behind the router take to answer: one point is the mean of one hour, in milliseconds. A gap means no measurement in that hour.
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {UPSTREAMS.map((u) => (
                <span key={u.name} className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: u.color }} /> {u.name}
                </span>
              ))}
            </div>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto block select-none">
            {[0, 400, 800].map((tick) => (
              <g key={tick}>
                <line x1={padL} x2={chartW - padR} y1={yPos(tick)} y2={yPos(tick)} stroke="var(--border)" strokeWidth="1" />
                <text x={padL - 6} y={yPos(tick) + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)">{tick}</text>
              </g>
            ))}

            {UPSTREAMS.map((u) => {
              const segments: string[] = [];
              let open = false;
              u.pts.forEach((v, i) => {
                if (v === null) { open = false; return; }
                segments.push(`${open ? 'L' : 'M'} ${xPos(i).toFixed(1)} ${yPos(v).toFixed(1)}`);
                open = true;
              });
              return (
                <g key={u.name}>
                  <path d={segments.join(' ')} fill="none" stroke={u.color} strokeWidth="1.6" />
                  {u.pts.map((v, i) =>
                    v === null ? null : <circle key={i} cx={xPos(i)} cy={yPos(v)} r="2.6" fill={u.color} />
                  )}
                </g>
              );
            })}

            {HOURLY.map((h, i) =>
              i % 3 === 0 || i === HOURLY.length - 1 ? (
                <text key={h.label} x={xPos(i)} y={chartH - 5} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                  {h.label}
                </text>
              ) : null
            )}
          </svg>
        </div>
      )}

      {/* Top lists (24 hours, approximate) — 3 columns */}
      <div className="space-y-2">
        <div className="text-xs font-semibold">Top lists (24 hours, approximate)</div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Most blocked names */}
          <div className="unifi-card overflow-hidden">
            <div className="px-3.5 py-2 border-b text-xs font-semibold" style={{ borderColor: 'var(--border)' }}>Most blocked names</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  <th className="py-1.5 px-3.5 text-left font-medium">Name</th>
                  <th className="py-1.5 px-3.5 text-right font-medium">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {TOP_BLOCKED.map(([name, cnt]) => (
                  <tr key={name} style={{ background: 'rgba(234, 67, 53, 0.08)' }}>
                    <td className="py-1.5 px-3.5 font-mono text-[11px] truncate max-w-[210px]" style={{ color: 'var(--unifi-red)' }}>{name}</td>
                    <td className="py-1.5 px-3.5 text-right tabular-nums">{cnt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Most requested names (allowed) */}
          <div className="unifi-card overflow-hidden">
            <div className="px-3.5 py-2 border-b text-xs font-semibold" style={{ borderColor: 'var(--border)' }}>Most requested names (allowed)</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  <th className="py-1.5 px-3.5 text-left font-medium">Name</th>
                  <th className="py-1.5 px-3.5 text-right font-medium">Count</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {TOP_ALLOWED.map(([name, cnt]) => (
                  <tr key={name} style={{ background: 'rgba(66, 133, 244, 0.08)' }}>
                    <td className="py-1.5 px-3.5 font-mono text-[11px] truncate max-w-[210px]" style={{ color: 'var(--unifi-blue)' }}>{name}</td>
                    <td className="py-1.5 px-3.5 text-right tabular-nums">{cnt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Busiest devices */}
          <div className="unifi-card overflow-hidden">
            <div className="px-3.5 py-2 border-b text-xs font-semibold" style={{ borderColor: 'var(--border)' }}>Busiest devices</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                  <th className="py-1.5 px-3.5 text-left font-medium">Device</th>
                  <th className="py-1.5 px-3.5 text-right font-medium">Queries</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {TOP_DEVICES.map(([dev, cnt]) => (
                  <tr key={dev} className="hover:bg-[var(--bg-card-hover)]">
                    <td className="py-1.5 px-3.5 font-medium" style={{ color: 'var(--unifi-green)' }}>{dev}</td>
                    <td className="py-1.5 px-3.5 text-right tabular-nums">{cnt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Query log */}
      {keepLog && (
        <div className="unifi-card overflow-hidden">
          <div className="px-4 py-3 border-b space-y-2.5" style={{ borderColor: 'var(--border)' }}>
            <div className="text-xs font-semibold">Query log</div>
            <div className="flex flex-wrap gap-2">
              <select
                value={logStatus}
                onChange={(e) => setLogStatus(e.target.value as 'all' | 'blocked' | 'allowed')}
                className="px-3 py-1.5 text-xs rounded-lg border outline-none"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="all">All kept</option>
                <option value="blocked">Blocked only</option>
                <option value="allowed">Allowed only</option>
              </select>
              <select
                value={logDevice}
                onChange={(e) => setLogDevice(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border outline-none"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                <option value="All">All</option>
                {TOP_DEVICES.map(([d]) => <option key={d} value={d}>{d}</option>)}
              </select>
              <div className="relative flex-1 min-w-[200px]">
                <input
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder="name, device or address"
                  className="w-full px-3 py-1.5 pr-8 text-xs rounded-lg border outline-none"
                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                />
                {logQuery && (
                  <button onClick={() => setLogQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>
                    <X size={13} />
                  </button>
                )}
              </div>
              <button
                onClick={() => { setLogQuery(''); setLogStatus('all'); setLogDevice('All'); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2 px-4 unifi-label">Time</th>
                  <th className="py-2 px-3 unifi-label">Device</th>
                  <th className="py-2 px-3 unifi-label">Name</th>
                  <th className="py-2 px-3 unifi-label">Upstream</th>
                  <th className="py-2 px-4 unifi-label text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filteredLog.map((row, idx) => (
                  <tr
                    key={idx}
                    style={{ background: row.status === 'blocked' ? 'rgba(234, 67, 53, 0.06)' : 'transparent' }}
                  >
                    <td className="py-2 px-4 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{row.time}</td>
                    <td className="py-2 px-3 font-medium" style={{ color: 'var(--unifi-green)' }}>{row.device}</td>
                    <td className="py-2 px-3 font-mono text-[11px]" style={{ color: row.status === 'blocked' ? 'var(--unifi-red)' : 'var(--unifi-blue)' }}>{row.domain}</td>
                    <td className="py-2 px-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{row.upstream}</td>
                    <td className="py-2 px-4 text-right tabular-nums text-[11px]">{row.ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
