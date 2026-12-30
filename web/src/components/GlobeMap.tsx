import React, { useMemo, useState } from 'react';
import type { DataMapSnapshot } from '../api/types';

/** Lightweight interactive 3D dotted globe ("Where Your Data Goes") inspired by EasyWRT + LOOKOUT-JIDU. */
export function GlobeMap({
  data,
  size = 280,
  compact = false,
}: {
  data: DataMapSnapshot;
  size?: number;
  compact?: boolean;
}) {
  const [rotLon, setRotLon] = useState(data.homeLon - 8);
  const [rotLat, setRotLat] = useState(18);
  const [dragging, setDragging] = useState(false);
  const [lastPos, setLastPos] = useState<{ x: number; y: number } | null>(null);

  const dots = useMemo(() => {
    const out: { lat: number; lon: number }[] = [];
    for (let lat = -60; lat <= 72; lat += 8) {
      const step = Math.max(8, Math.round(9 / Math.max(0.35, Math.cos((lat * Math.PI) / 180))));
      for (let lon = -180; lon < 180; lon += step) {
        // Stylized continental landmass mask for ultra-lightweight zero-asset globe
        const inNA = lat > 14 && lat < 70 && lon > -140 && lon < -58;
        const inSA = lat > -54 && lat < 12 && lon > -82 && lon < -36;
        const inEU = lat > 36 && lat < 68 && lon > -10 && lon < 42;
        const inAF = lat > -34 && lat < 34 && lon > -16 && lon < 50;
        const inAS = lat > 6 && lat < 68 && lon > 42 && lon < 146;
        const inAU = lat > -38 && lat < -12 && lon > 112 && lon < 152;
        if (inNA || inSA || inEU || inAF || inAS || inAU) {
          out.push({ lat, lon });
        }
      }
    }
    return out;
  }, []);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  const project = (lat: number, lon: number) => {
    const phi = (lat * Math.PI) / 180;
    const lam = ((lon - rotLon) * Math.PI) / 180;
    const phi0 = (rotLat * Math.PI) / 180;
    const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lam);
    const x = cx + r * Math.cos(phi) * Math.sin(lam);
    const y = cy - r * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(lam));
    return { x, y, visible: cosC > 0 };
  };

  const home = project(data.homeLat, data.homeLon);

  return (
    <div
      className="relative select-none flex items-center justify-center"
      style={{ cursor: compact ? 'default' : dragging ? 'grabbing' : 'grab' }}
      onPointerDown={(e) => {
        if (compact) return;
        setDragging(true);
        setLastPos({ x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => {
        if (!dragging || !lastPos || compact) return;
        setRotLon((prev) => prev - (e.clientX - lastPos.x) * 0.45);
        setRotLat((prev) => Math.max(-45, Math.min(55, prev + (e.clientY - lastPos.y) * 0.35)));
        setLastPos({ x: e.clientX, y: e.clientY });
      }}
      onPointerUp={() => setDragging(false)}
      onPointerLeave={() => setDragging(false)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <radialGradient id="globeSphere" cx="38%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0.92" />
          </radialGradient>
        </defs>

        <circle cx={cx} cy={cy} r={r} fill="url(#globeSphere)" stroke="var(--border)" strokeWidth="1.2" />

        {/* Graticule rings */}
        <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.32} fill="none" stroke="var(--border)" strokeOpacity="0.35" strokeDasharray="2 3" />
        <ellipse cx={cx} cy={cy} rx={r * 0.55} ry={r} fill="none" stroke="var(--border)" strokeOpacity="0.3" strokeDasharray="2 3" />

        {/* Land dots */}
        {dots.map((d, i) => {
          const p = project(d.lat, d.lon);
          if (!p.visible) return null;
          return <circle key={i} cx={p.x} cy={p.y} r={compact ? 1.2 : 1.75} fill="#60a5fa" opacity={0.42} />;
        })}

        {/* Traffic arcs from home */}
        {data.countries.map((c) => {
          if (c.domestic) return null;
          const dest = project(c.lat, c.lon);
          if (!home.visible && !dest.visible) return null;
          const mx = (home.x + dest.x) / 2;
          const my = (home.y + dest.y) / 2 - Math.min(48, Math.hypot(home.x - dest.x, home.y - dest.y) * 0.32);
          return (
            <g key={c.code}>
              <path
                d={`M ${home.x} ${home.y} Q ${mx} ${my} ${dest.x} ${dest.y}`}
                fill="none"
                stroke="#006fff"
                strokeWidth={Math.max(1.2, c.sharePct / 11)}
                strokeOpacity="0.78"
                strokeDasharray="4 4"
                className="topo-flow"
              />
              {dest.visible && (
                <g>
                  <circle cx={dest.x} cy={dest.y} r="4.5" fill="#10b981" stroke="#0f1115" strokeWidth="1.5" />
                  {!compact && (
                    <text x={dest.x + 7} y={dest.y + 3} fontSize="10" fill="var(--text-primary)" fontWeight="600">
                      {c.code} {c.sharePct}%
                    </text>
                  )}
                </g>
              )}
            </g>
          );
        })}

        {/* Home beacon */}
        {home.visible && (
          <g>
            <circle cx={home.x} cy={home.y} r="8" fill="#006fff" opacity="0.22" />
            <circle cx={home.x} cy={home.y} r="4" fill="#006fff" stroke="#fff" strokeWidth="1.5" />
          </g>
        )}
      </svg>
    </div>
  );
}
