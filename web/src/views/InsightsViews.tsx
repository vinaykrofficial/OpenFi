import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { DashboardBundle, LogEvent } from '../api/types';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function InsightsView({ data }: { data: DashboardBundle }) {
  const { insights } = data;
  const maxLat = Math.max(10, ...insights.dailyLatency.map((d) => d.ms));
  const maxUsage = Math.max(20, ...insights.dailyUsageGb.map((d) => d.downGb + d.upGb));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: '30-Day Uptime', value: `${insights.uptime30dPct}%`, color: 'var(--unifi-green)' },
          { label: 'Evening Latency', value: `${insights.avgEveningLatencyMs} ms`, color: 'var(--unifi-blue)' },
          { label: 'Outages Logged', value: `${insights.outagesCount}`, color: 'var(--unifi-amber)' },
          { label: '30-Day Volume', value: `${insights.totalGb30d} GB`, color: 'var(--unifi-purple)' },
        ].map((k) => (
          <div key={k.label} className="unifi-card p-4">
            <div className="unifi-label">{k.label}</div>
            <div className="text-[24px] font-semibold tracking-[-0.02em] tabular-nums mt-1.5" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="unifi-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">30-Day Evening Latency (ms)</h3>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Amber = Outage day</span>
        </div>
        <div className="flex items-end gap-1.5 h-32 pt-2">
          {insights.dailyLatency.map((d) => (
            <div key={d.day} className="flex-1 flex flex-col items-center justify-end h-full">
              <div
                className="w-full rounded-t-[3px] transition-all hover:opacity-100"
                style={{
                  height: `${Math.max(8, (d.ms / maxLat) * 100)}%`,
                  background: d.outage ? 'var(--unifi-amber)' : 'var(--unifi-blue)',
                  opacity: d.outage ? 0.95 : 0.78,
                }}
                title={`Day ${d.day}: ${d.ms} ms${d.outage ? ' (outage)' : ''}`}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 unifi-card p-5 space-y-3">
          <h3 className="text-[14px] font-semibold">Weekly Device Activity Heatmap</h3>
          <div className="space-y-1.5 overflow-x-auto">
            {insights.heatmap.map((row, rIdx) => (
              <div key={DAYS[rIdx]} className="flex items-center gap-2 min-w-[480px]">
                <span className="w-8 text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>{DAYS[rIdx]}</span>
                <div className="flex-1 grid gap-1" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
                  {row.map((val, cIdx) => {
                    const colors = ['var(--bg-input)', 'rgba(0,111,255,0.2)', 'rgba(0,111,255,0.42)', 'rgba(0,111,255,0.68)', '#006fff'];
                    return (
                      <div key={cIdx} className="h-4 rounded-[3px]" style={{ background: colors[val] }} title={`${DAYS[rIdx]} ${cIdx}:00 · Level ${val}`} />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 space-y-4">
          <div className="unifi-card p-5 space-y-2.5">
            <h3 className="text-[14px] font-semibold">Outage Log</h3>
            {insights.outages.map((o, i) => (
              <div key={i} className="flex items-start gap-2.5 p-3 rounded-xl border text-xs" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                <AlertTriangle size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--unifi-amber)' }} />
                <div>
                  <div className="font-semibold">{o.time} · <span style={{ color: 'var(--unifi-amber)' }}>{o.duration}</span></div>
                  <div style={{ color: 'var(--text-secondary)' }}>{o.reason}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="unifi-card p-5 space-y-2">
            <h3 className="text-[14px] font-semibold">Daily Usage (14 Days)</h3>
            <div className="flex items-end gap-1.5 h-20 pt-1">
              {insights.dailyUsageGb.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col justify-end h-full">
                  <div className="w-full rounded-t-[3px]" style={{ height: `${((d.downGb + d.upGb) / maxUsage) * 100}%`, background: 'var(--unifi-blue)' }} title={`${d.day}: ${d.downGb}G ↓ / ${d.upGb}G ↑`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LogsView({ logs }: { logs: LogEvent[] }) {
  const [cat, setCat] = useState<'all' | LogEvent['category']>('all');
  const filtered = cat === 'all' ? logs : logs.filter((l) => l.category === cat);

  return (
    <div className="unifi-card overflow-hidden">
      <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
        <h2 className="text-[14px] font-semibold">System & Connectivity Logs</h2>
        <div className="inline-flex p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
          {(['all', 'wifi', 'dhcp', 'firewall', 'vpn', 'dns', 'system'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors"
              style={{ background: cat === c ? 'var(--unifi-blue)' : 'transparent', color: cat === c ? '#fff' : 'var(--text-secondary)' }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.map((l) => (
          <div key={l.id} className="px-5 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-3 hover:bg-[var(--bg-card-hover)] transition-colors">
            <span className="font-mono text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>{l.time}</span>
            <span className="px-2 py-0.5 rounded text-[10px] uppercase font-semibold shrink-0" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }}>
              {l.category}
            </span>
            <span className="font-mono text-[11px] shrink-0 font-semibold text-[#006fff]">{l.source}</span>
            <span className="flex-1">{l.message}</span>
            {l.severity === 'warn' ? (
              <AlertTriangle size={14} className="shrink-0" style={{ color: 'var(--unifi-amber)' }} />
            ) : (
              <CheckCircle2 size={14} className="shrink-0" style={{ color: 'var(--unifi-green)' }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
