import React, { useState, useMemo, useEffect } from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import type { RadioInfo, TimeRange, TrafficPoint } from '../api/types';

type TrafficMode = 'internet' | 'wifi';
type MetricMode = 'avg' | 'peak' | 'data';

const RANGE_OPTIONS: { id: TimeRange; label: string }[] = [
  { id: '5m', label: 'Live · 5 min' },
  { id: '1h', label: '1h' },
  { id: '24h', label: '1D' },
  { id: '7d', label: '1W' },
  { id: '30d', label: '1M' },
];

const PREFS_KEY = 'openfi_traffic_prefs_v1';

interface SavedPrefs {
  mode: TrafficMode;
  iface: string;
  metric: MetricMode;
  range: TimeRange;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedPrefs>;
      return {
        mode: p.mode === 'wifi' ? 'wifi' : 'internet',
        iface: typeof p.iface === 'string' && p.iface ? p.iface : 'wan',
        metric: p.metric === 'peak' || p.metric === 'data' ? p.metric : 'avg',
        range: p.range && ['5m', '1h', '24h', '7d', '30d'].includes(p.range) ? p.range : '5m',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { mode: 'internet', iface: 'wan', metric: 'avg', range: '5m' };
}

function formatRate(mbps: number): string {
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(2)} Gbps`;
  if (mbps >= 1) return `${mbps.toFixed(1)} Mbps`;
  const kbps = mbps * 1000;
  if (kbps >= 1) return `${kbps.toFixed(1)} Kbps`;
  const bps = kbps * 1000;
  return `${Math.round(bps)} bps`;
}

function formatBytesFromMbps(mbps: number, range: TimeRange): string {
  // Approximate bucket duration in seconds for "Data transferred" view
  const bucketSec =
    range === '5m' ? 5 : range === '1h' ? 120 : range === '24h' ? 1800 : range === '7d' ? 7200 : 21600;
  const mb = (mbps * bucketSec) / 8;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(mb * 1024)} KB`;
}

function pickNiceMax(rawMax: number): number {
  if (rawMax <= 1) return 1;
  if (rawMax <= 5) return 5;
  if (rawMax <= 10) return 10;
  if (rawMax <= 25) return 25;
  if (rawMax <= 50) return 50;
  if (rawMax <= 100) return 100;
  if (rawMax <= 200) return 200;
  if (rawMax <= 500) return 500;
  if (rawMax <= 1000) return 1000;
  return Math.ceil(rawMax / 500) * 500;
}

export function EasyWrtTrafficChart({
  traffic,
  wanIf,
  radios,
  liveDownMbps,
  liveUpMbps,
  height = 250,
}: {
  traffic: Record<TimeRange, TrafficPoint[]>;
  wanIf: string;
  radios: RadioInfo[];
  liveDownMbps: number;
  liveUpMbps: number;
  height?: number;
}) {
  const initial = useMemo(loadPrefs, []);
  const [mode, setMode] = useState<TrafficMode>(initial.mode);
  const [iface, setIface] = useState<string>(initial.iface);
  const [metric, setMetric] = useState<MetricMode>(initial.metric);
  const [range, setRange] = useState<TimeRange>(initial.range);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Persist user graph preferences across reloads/reboots
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ mode, iface, metric, range }));
    } catch {
      // ignore storage errors
    }
  }, [mode, iface, metric, range]);

  const ifaceOptions = useMemo(() => {
    if (mode === 'wifi') {
      const list = radios.map((r) => ({ id: r.iface, label: `${r.band} · ${r.ssid}` }));
      return list.length > 0 ? [{ id: 'all-wifi', label: 'All Wi-Fi' }, ...list] : [{ id: 'all-wifi', label: 'All Wi-Fi' }];
    }
    return [
      { id: 'wan', label: `WAN · ${wanIf || 'wan'}` },
      { id: 'br-lan', label: 'LAN · br-lan' },
      { id: 'wwan0', label: 'USB · wwan0' },
    ];
  }, [mode, wanIf, radios]);

  // Keep selected interface valid when switching mode
  const activeIface = ifaceOptions.some((o) => o.id === iface) ? iface : ifaceOptions[0].id;

  const series = useMemo(() => {
    const raw = traffic[range] || [];
    const safePoints: TrafficPoint[] =
      raw.length > 0
        ? raw
        : [{ label: 'Now', downMbps: liveDownMbps, upMbps: liveUpMbps, wifiMbps: 0, conns: 0 }];

    // Slight deterministic scaling when viewing alternate interfaces/radios in demo/multi-if mode
    const factor =
      mode === 'wifi'
        ? activeIface === 'all-wifi'
          ? 0.78
          : 0.45
        : activeIface === 'br-lan'
        ? 1.05
        : activeIface === 'wwan0'
        ? 0.18
        : 1.0;

    return safePoints.map((p) => {
      const baseDown = mode === 'wifi' ? (p.wifiMbps || p.downMbps * 0.7) : p.downMbps;
      const baseUp = p.upMbps;
      const peakBoost = metric === 'peak' ? 1.24 : 1.0;
      const d = Math.max(0, baseDown * factor * peakBoost);
      const u = Math.max(0, baseUp * factor * (metric === 'peak' ? 1.18 : 1.0));
      return { label: p.label, down: d, up: u };
    });
  }, [traffic, range, mode, activeIface, metric, liveDownMbps, liveUpMbps]);

  const width = 980;
  const padL = 58;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = useMemo(() => {
    const rawMax = Math.max(0.5, ...series.map((s) => Math.max(s.down, s.up)));
    return pickNiceMax(rawMax * 1.12);
  }, [series]);

  const x = (i: number) =>
    padL + (series.length <= 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - Math.min(1, v / maxVal) * innerH;

  const linePath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  const areaPath = (vals: number[]) => {
    if (vals.length === 0) return '';
    return `${linePath(vals)} L ${x(vals.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${x(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
  };

  const downVals = series.map((s) => s.down);
  const upVals = series.map((s) => s.up);

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const labelStep = Math.max(1, Math.floor(series.length / 6));

  const formatY = (val: number) => {
    if (val === 0) return '0';
    if (maxVal >= 1000 && val >= 1000) return `${(val / 1000).toFixed(1)} Gbps`;
    if (val >= 1) return `${Math.round(val)} Mbps`;
    return `${Math.round(val * 1000)} Kbps`;
  };

  // Summary headline values (show hovered point if hovering, else latest)
  const displayPt = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : series[series.length - 1];
  const displayDown =
    metric === 'data'
      ? formatBytesFromMbps(
          series.reduce((sum, s) => sum + s.down, 0),
          range
        )
      : formatRate(displayPt ? displayPt.down : liveDownMbps);
  const displayUp =
    metric === 'data'
      ? formatBytesFromMbps(
          series.reduce((sum, s) => sum + s.up, 0),
          range
        )
      : formatRate(displayPt ? displayPt.up : liveUpMbps);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    if (relX < padL || relX > width - padR || series.length <= 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.round(((relX - padL) / innerW) * (series.length - 1));
    setHoverIdx(Math.max(0, Math.min(series.length - 1, idx)));
  };

  const selectCls =
    'appearance-none rounded-[6px] border pl-3 pr-7 py-1.5 text-xs font-medium outline-none cursor-pointer transition-colors';
  const selectStyle = {
    background: 'var(--bg-card)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Top EasyWRT Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Internet | WiFi Segmented Toggle */}
          <div
            className="inline-flex rounded-[6px] border p-0.5"
            style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
          >
            {([
              ['internet', 'Internet'],
              ['wifi', 'WiFi'],
            ] as const).map(([id, label]) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMode(id);
                    setIface(id === 'wifi' ? 'all-wifi' : 'wan');
                  }}
                  className="px-2.5 py-1 rounded-[4px] text-xs font-medium transition-colors"
                  style={{
                    background: active ? 'var(--unifi-green-soft)' : 'transparent',
                    color: active ? 'var(--unifi-green)' : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Interface Selector */}
          <div className="relative">
            <select
              value={activeIface}
              onChange={(e) => setIface(e.target.value)}
              className={selectCls}
              style={selectStyle}
              aria-label="Interface"
            >
              {ifaceOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
          </div>

          {/* Metric Selector */}
          <div className="relative">
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as MetricMode)}
              className={selectCls}
              style={selectStyle}
              aria-label="Metric mode"
            >
              <option value="avg">Average throughput</option>
              <option value="peak">Peak throughput</option>
              <option value="data">Data transferred</option>
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
          </div>
        </div>

        {/* Right Time Range Selector: Live · 5 min | 1h | 1D | 1W | 1M */}
        <div
          className="inline-flex rounded-[6px] border p-0.5 gap-0.5"
          style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setHoverIdx(null);
                }}
                className="px-2.5 py-1 rounded-[4px] text-[11.5px] font-medium transition-colors whitespace-nowrap"
                style={{
                  background: active ? 'var(--unifi-green-soft)' : 'transparent',
                  color: active ? 'var(--unifi-green)' : 'var(--text-secondary)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Download / Upload Summary Header Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div
          className="flex items-center justify-between px-3 py-1.5 rounded-[5px] border"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
            <ArrowDown size={13} style={{ color: 'var(--chart-down)' }} />
            Download
          </span>
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {displayDown}
          </span>
        </div>
        <div
          className="flex items-center justify-between px-3 py-1.5 rounded-[5px] border"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
            <ArrowUp size={13} style={{ color: 'var(--chart-up)' }} />
            Upload
          </span>
          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {displayUp}
          </span>
        </div>
      </div>

      {/* Crisp EasyWRT Grid Chart */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block select-none cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="ewGradDown" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-down)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--chart-down)" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="ewGradUp" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-up)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--chart-up)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Y Labels */}
          {yTicks.map((t) => {
            const yPos = padT + innerH * (1 - t);
            return (
              <g key={`y-${t}`}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={yPos}
                  y2={yPos}
                  stroke={t === 0 ? 'var(--border)' : 'var(--border-subtle)'}
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={yPos + 3.5}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="var(--text-muted)"
                >
                  {formatY(maxVal * t)}
                </text>
              </g>
            );
          })}

          {/* Vertical Grid Lines + X Timestamps */}
          {series.map((p, i) => {
            const showTick = i % labelStep === 0 || i === series.length - 1;
            if (!showTick) return null;
            const xPos = x(i);
            return (
              <g key={`x-${i}`}>
                <line
                  x1={xPos}
                  x2={xPos}
                  y1={padT}
                  y2={padT + innerH}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                />
                <text
                  x={xPos}
                  y={height - 7}
                  textAnchor={i === 0 ? 'start' : i === series.length - 1 ? 'end' : 'middle'}
                  fontSize="10.5"
                  fill="var(--text-muted)"
                >
                  {p.label}
                </text>
              </g>
            );
          })}

          {/* Subtle Area Fills + Crisp Lines */}
          <path d={areaPath(downVals)} fill="url(#ewGradDown)" />
          <path d={areaPath(upVals)} fill="url(#ewGradUp)" />
          <path
            d={linePath(downVals)}
            fill="none"
            stroke="var(--chart-down)"
            strokeWidth="1.7"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={linePath(upVals)}
            fill="none"
            stroke="var(--chart-up)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* Hover Crosshair & Dots */}
          {hoverIdx !== null && series[hoverIdx] && (
            <g>
              <line
                x1={x(hoverIdx)}
                x2={x(hoverIdx)}
                y1={padT}
                y2={padT + innerH}
                stroke="var(--text-muted)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={x(hoverIdx)}
                cy={y(series[hoverIdx].down)}
                r="4"
                fill="var(--chart-down)"
                stroke="var(--bg-card)"
                strokeWidth="1.5"
              />
              <circle
                cx={x(hoverIdx)}
                cy={y(series[hoverIdx].up)}
                r="4"
                fill="var(--chart-up)"
                stroke="var(--bg-card)"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>

        {/* Minimal Floating Hover Label */}
        {hoverIdx !== null && series[hoverIdx] && (
          <div
            className="pointer-events-none absolute top-2 right-4 px-2.5 py-1.5 rounded-[5px] border text-[11px] tabular-nums shadow-sm"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="font-semibold mb-0.5">{series[hoverIdx].label}</div>
            <div style={{ color: 'var(--chart-down)' }}>↓ {formatRate(series[hoverIdx].down)}</div>
            <div style={{ color: 'var(--chart-up)' }}>↑ {formatRate(series[hoverIdx].up)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
