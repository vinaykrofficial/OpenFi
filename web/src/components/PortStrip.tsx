import React from 'react';
import type { PortState } from '../api/types';

/** Reusable EasyWRT-style animated RJ45 jack SVG with 8 gold pins & flashing link/activity LEDs. */
export function Rj45JackSvg({
  up,
  speedMbps,
  trafficMbps,
  width = 56,
  height = 40,
}: {
  up: boolean;
  speedMbps: number;
  trafficMbps: number;
  width?: number;
  height?: number;
}) {
  const isGiga = up && speedMbps >= 1000;
  const isFast = up && speedMbps > 0 && speedMbps < 1000;
  const ledColor = isGiga ? '#10b981' : isFast ? '#f59e0b' : '#475569';
  const activityClass = !up ? '' : trafficMbps > 40 ? 'led-activity-fast' : trafficMbps > 0.5 ? 'led-activity' : '';

  return (
    <svg width={width} height={height} viewBox="0 0 56 40" className="my-0.5 shrink-0">
      {/* Outer housing */}
      <rect x="2" y="2" width="52" height="36" rx="5" fill="#11141a" stroke={up ? ledColor : '#334155'} strokeOpacity={up ? 0.55 : 0.7} strokeWidth="1.1" />
      {/* Left link LED (solid) */}
      <rect x="6" y="6" width="8" height="4" rx="1" fill={ledColor} opacity={up ? 1 : 0.3} />
      {/* Right activity LED (flashing) */}
      <rect
        x="42"
        y="6"
        width="8"
        height="4"
        rx="1"
        fill={up ? '#fbbf24' : '#334155'}
        opacity={up ? 0.95 : 0.3}
        className={activityClass}
      />
      {/* Jack cavity */}
      <path d="M12 13 H44 V29 H36 V34 H20 V29 H12 Z" fill="#07080b" stroke="#262c38" strokeWidth="1" />
      {/* 8 gold contact pins */}
      {Array.from({ length: 8 }).map((_, i) => (
        <rect
          key={i}
          x={15 + i * 3.4}
          y={14}
          width="1.8"
          height="8"
          rx="0.5"
          fill={up ? '#eab308' : '#71717a'}
          opacity={up ? 0.95 : 0.55}
        />
      ))}
    </svg>
  );
}

/** EasyWRT-style RJ45 jack port icons with 8 gold pins, solid link LED & flashing activity LED. */
export function PortStrip({ ports }: { ports: PortState[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
      {ports.map((p) => {
        const traffic = p.rxMbps + p.txMbps;

        return (
          <div
            key={p.id}
            className="flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors hover:border-[var(--unifi-green)]"
            style={{
              background: p.up ? 'rgba(16, 185, 129, 0.06)' : 'var(--bg-panel)',
              borderColor: p.up ? 'rgba(16, 185, 129, 0.22)' : 'var(--border-subtle)',
            }}
            title={`${p.label} · ${p.vlan} · ${p.up ? `${p.speedMbps} Mbps ${p.duplex}` : 'Unplugged'}`}
          >
            <div className="flex items-center justify-between w-full px-0.5">
              <span className="text-[11px] font-semibold tracking-wide" style={{ color: 'var(--text-primary)' }}>
                {p.label}
              </span>
              <span
                className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                style={{
                  background: p.role === 'wan' ? 'var(--unifi-blue-soft)' : 'var(--bg-pill)',
                  color: p.role === 'wan' ? 'var(--unifi-blue)' : 'var(--text-secondary)',
                }}
              >
                {p.up ? (p.speedMbps >= 1000 ? `${p.speedMbps / 1000}G` : `${p.speedMbps}M`) : 'DOWN'}
              </span>
            </div>

            <Rj45JackSvg up={p.up} speedMbps={p.speedMbps} trafficMbps={traffic} />

            <div className="flex items-center justify-between w-full text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <span>{p.vlan.replace('VLAN ', 'V')}</span>
              <span>{p.up ? `↓${p.rxMbps.toFixed(1)}` : '—'}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
