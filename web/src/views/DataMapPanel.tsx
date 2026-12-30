import React, { useState } from 'react';
import type { ClientDevice, DataMapSnapshot } from '../api/types';
import { GlobeMap } from '../components/GlobeMap';

const COUNTRIES = [
  { code: 'IN', flag: '🇮🇳', name: 'India', pct: 66, label: '66%', lat: 22.9, lon: 79.6, domestic: true, behind: false },
  { code: 'SG', flag: '🇸🇬', name: 'Singapore', pct: 6.8, label: '6.8%', lat: 1.35, lon: 103.8, domestic: false, behind: false },
  { code: 'FR', flag: '🇫🇷', name: 'France', pct: 5.5, label: '5.5%', lat: 46.6, lon: 2.3, domestic: false, behind: false },
  { code: 'US', flag: '🇺🇸', name: 'United States', pct: 2.6, label: '2.6%', lat: 39.5, lon: -99.1, domestic: false, behind: true },
  { code: 'CA', flag: '🇨🇦', name: 'Canada', pct: 2.3, label: '2.3%', lat: 57.7, lon: -101.6, domestic: false, behind: true },
  { code: 'HK', flag: '🇭🇰', name: 'Hong Kong SAR China', pct: 1.6, label: '1.6%', lat: 22.3, lon: 114.2, domestic: false, behind: false },
  { code: 'PL', flag: '🇵🇱', name: 'Poland', pct: 0.7, label: '<1%', lat: 52.1, lon: 19.3, domestic: false, behind: false },
  { code: 'CN', flag: '🇨🇳', name: 'China', pct: 0.6, label: '<1%', lat: 36.6, lon: 103.9, domestic: false, behind: false },
  { code: 'DE', flag: '🇩🇪', name: 'Germany', pct: 0.5, label: '<1%', lat: 51.1, lon: 10.3, domestic: false, behind: false },
  { code: '--', flag: '🌐', name: "Couldn't place", pct: 12, label: '12%', lat: 0, lon: 0, domestic: false, behind: false, unknown: true },
];

const CARRIERS = [
  { label: 'Inside ISP', pct: 3, color: '#10b981' },
  { label: 'Rest of India', pct: 63, color: '#10b981' },
  { label: 'Abroad', pct: 23, color: '#64748b' },
  { label: "Couldn't place", pct: 11, color: '#64748b' },
];

const OPERATORS = [
  { name: 'Google', pct: 26, color: '#10b981' },
  { name: 'Meta', pct: 8.7, color: '#10b981' },
  { name: 'Akamai', pct: 6.2, color: '#10b981' },
  { name: 'OVH', pct: 5.7, color: '#10b981' },
  { name: 'Amazon', pct: 4.5, color: '#10b981' },
  { name: 'Fastly', pct: 4.1, color: '#10b981' },
  { name: 'Cloudflare', pct: 4.1, color: '#10b981' },
  { name: 'Excitel', pct: 3.4, color: '#10b981' },
  { name: 'Everyone else', pct: 37, color: '#64748b' },
];

const PLACEMENTS = [
  { host: '224.0.0.251', flag: '🌐', country: "Couldn't place", rtt: '—', note: "doesn't answer" },
  { host: 'images-eu.ssl-images-amazon.com', flag: '🇮🇳', country: 'India', rtt: '3 ms', note: 'response time' },
  { host: '46-courier2.push.apple.com', flag: '🇮🇳', country: 'India', rtt: '26 ms', note: 'response time' },
  { host: '167.82.58.144', flag: '🇮🇳', country: 'India', rtt: '3 ms', note: 'response time' },
  { host: '104.71.61.106', flag: '🇮🇳', country: 'India', rtt: '3 ms', note: 'response time' },
  { host: '23.210.213.198', flag: '🇮🇳', country: 'India', rtt: '4 ms', note: 'response time' },
  { host: 'steering.nextdns.io', flag: '🇮🇳', country: 'India', rtt: '5 ms', note: 'response time' },
  { host: '149.28.156.54', flag: '🇸🇬', country: 'Singapore', rtt: '71 ms', note: 'registration, timing agrees' },
  { host: 'ocs-ap-south1.heytapcs2.com', flag: '🇮🇳', country: 'India', rtt: '25 ms', note: 'response time' },
  { host: 'push.services.mozilla.com', flag: '🇮🇳', country: 'India', rtt: '3 ms', note: 'response time' },
  { host: 'hses6-vod-jiol.cdn.hotstar.com', flag: '🇫🇷', country: 'France', rtt: '148 ms', note: 'registration, timing agrees' },
  { host: 'client.wns.windows.com', flag: '🇮🇳', country: 'India', rtt: '29 ms', note: 'response time' },
];

export function DataMapPanel({
  datamap,
  clients,
}: {
  datamap: DataMapSnapshot;
  clients: ClientDevice[];
}) {
  const [period, setPeriod] = useState<'now' | 'today' | 'week' | 'month'>('today');
  const [device, setDevice] = useState('all');
  const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);

  const periodLabel = period === 'now' ? 'Right now' : period === 'today' ? 'Today' : period === 'week' ? 'Last 7 days' : 'Last 30 days';
  const globeSnapshot: DataMapSnapshot = {
    ...datamap,
    countries: COUNTRIES.filter((c) => !c.unknown).map((c) => ({
      code: c.code,
      name: c.name,
      lat: c.lat,
      lon: c.lon,
      sharePct: c.pct,
      mb: c.pct * 1000,
      flows: Math.round(c.pct * 120),
      domestic: c.domestic,
    })),
  };

  return (
    <div className="space-y-4">
      {/* Top Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'now' | 'today' | 'week' | 'month')}
            className="min-w-[170px] px-3 py-2 text-xs font-medium rounded-lg border outline-none"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <option value="now">Right now</option>
            <option value="today">Today</option>
            <option value="week">Last 7 days</option>
            <option value="month">Last 30 days</option>
          </select>

          <select
            value={device}
            onChange={(e) => setDevice(e.target.value)}
            className="min-w-[190px] px-3 py-2 text-xs font-medium rounded-lg border outline-none"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <option value="all">All devices</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Checking locations · 48 of 149
        </span>
      </div>

      {/* Main 3-Column Layout: 3 / 6 / 3 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-3 space-y-4">
          {/* Big Domestic % Summary Card */}
          <div className="unifi-card p-5 space-y-4">
            <div>
              <div className="text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">66%</div>
              <div className="text-xs mt-1.5" style={{ color: 'var(--text-muted)' }}>of data stays in India</div>
            </div>
            <div className="pt-3 border-t space-y-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Countries reached</span>
                <span className="font-semibold tabular-nums">27</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-muted)' }}>Period</span>
                <span className="font-semibold">{periodLabel}</span>
              </div>
            </div>
          </div>

          {/* Who carries it (horizontal dot-matrix waffle) */}
          <div className="unifi-card p-5 space-y-3.5">
            <div className="text-xs font-semibold">
              Who carries it <span className="font-normal ml-1" style={{ color: 'var(--text-muted)' }}>share of data</span>
            </div>
            <div className="space-y-3">
              {CARRIERS.map((c) => {
                const filled = Math.max(1, Math.round((c.pct / 100) * 48));
                return (
                  <div key={c.label} className="grid grid-cols-[64px_1fr] gap-2.5 items-center">
                    <div>
                      <div className="text-xs font-semibold tabular-nums">{c.pct}%</div>
                      <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>{c.label}</div>
                    </div>
                    <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
                      {Array.from({ length: 48 }).map((_, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ background: i < filled ? c.color : 'var(--bg-pill)' }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Who runs the servers */}
          <div className="unifi-card p-5 space-y-3">
            <div className="text-xs font-semibold">
              Who runs the servers <span className="font-normal ml-1" style={{ color: 'var(--text-muted)' }}>share of data</span>
            </div>
            <div className="space-y-2.5">
              {OPERATORS.map((op) => (
                <div key={op.name} className="grid grid-cols-[90px_1fr_36px] gap-2 items-center text-xs">
                  <span className="truncate" style={{ color: 'var(--text-secondary)' }}>{op.name}</span>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-pill)' }}>
                    <div className="h-full rounded-full" style={{ width: `${Math.max(4, (op.pct / 38) * 100)}%`, background: op.color }} />
                  </div>
                  <span className="text-right tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {op.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Hero Globe */}
        <div className="xl:col-span-6 unifi-card p-5 flex flex-col justify-between gap-4 min-h-[540px]">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold">
              Where it goes <span className="font-normal ml-1" style={{ color: 'var(--text-muted)' }}>arcs from home, thicker for more data</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span style={{ color: 'var(--text-muted)' }}>Behind the globe</span>
              {COUNTRIES.filter((c) => c.behind).map((c) => (
                <button
                  key={c.code}
                  onClick={() => setFocusCoords([c.lon, c.lat])}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors hover:border-[var(--unifi-blue)]/60"
                  style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
                >
                  <span>{c.flag}</span>
                  <span className="font-medium">{c.name}</span>
                  <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center py-2">
            <GlobeMap data={globeSnapshot} size={390} targetCoords={focusCoords} />
          </div>

          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span>↔ Drag to turn</span>
            <span>Natural Earth · DB-IP · iptoasn</span>
          </div>
        </div>

        {/* RIGHT COLUMN: Countries */}
        <div className="xl:col-span-3 unifi-card p-5 space-y-3">
          <div className="text-xs font-semibold">
            Countries <span className="font-normal ml-1" style={{ color: 'var(--text-muted)' }}>tap one to turn the globe</span>
          </div>
          <div className="space-y-2.5">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                onClick={() => !c.unknown && setFocusCoords([c.lon, c.lat])}
                className="w-full grid grid-cols-[minmax(0,1fr)_58px_34px] gap-2 items-center text-xs text-left py-1 px-1.5 -mx-1.5 rounded-lg transition-colors hover:bg-[var(--bg-card-hover)]"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="shrink-0">{c.flag}</span>
                  <span className="truncate">{c.name}</span>
                </span>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-pill)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(4, (c.pct / 66) * 100)}%`,
                      background: c.unknown ? '#64748b' : '#10b981',
                    }}
                  />
                </div>
                <span className="text-right tabular-nums text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {c.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Table: Check the placements */}
      <div className="unifi-card overflow-hidden">
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-xs font-semibold">
            Check the placements <span className="font-normal ml-1" style={{ color: 'var(--text-muted)' }}>busiest servers right now, and how each was placed</span>
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {PLACEMENTS.map((row) => (
                <tr key={row.host} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-5 font-mono text-[11px]">{row.host}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                      <span>{row.flag}</span>
                      <span>{row.country}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-5 text-right whitespace-nowrap tabular-nums">
                    <span className="font-medium mr-2">{row.rtt}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{row.note}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
