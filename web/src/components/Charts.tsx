import React from 'react';
import type { TrafficPoint } from '../api/types';

export function TrafficAreaChart({
  points,
  height = 190,
  showWifi = true,
}: {
  points: TrafficPoint[];
  height?: number;
  showWifi?: boolean;
}) {
  const width = 680;
  const padL = 38;
  const padR = 10;
  const padT = 14;
  const padB = 24;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    40,
    ...points.map((p) => Math.max(p.downMbps, p.upMbps, showWifi ? p.wifiMbps : 0))
  ) * 1.15;

  const x = (i: number) => padL + (points.length <= 1 ? innerW : (i / (points.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - (v / maxVal) * innerH;

  const linePath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  const areaPath = (vals: number[]) =>
    `${linePath(vals)} L ${x(vals.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${x(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const downVals = points.map((p) => p.downMbps);
  const upVals = points.map((p) => p.upMbps);
  const wifiVals = points.map((p) => p.wifiMbps);

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelStep = Math.max(1, Math.floor(points.length / 6));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block select-none">
      <defs>
        <linearGradient id="gradDown" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-down)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--chart-down)" stopOpacity="0.01" />
        </linearGradient>
        <linearGradient id="gradUp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-up)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--chart-up)" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {ticks.map((t) => {
        const yPos = padT + innerH * (1 - t);
        return (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={yPos} y2={yPos} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : '3 3'} strokeWidth="1" />
            <text x={padL - 6} y={yPos + 3} textAnchor="end" fontSize="10" fill="var(--text-muted)">
              {Math.round(maxVal * t)}
            </text>
          </g>
        );
      })}

      <path d={areaPath(downVals)} fill="url(#gradDown)" />
      <path d={areaPath(upVals)} fill="url(#gradUp)" />
      <path d={linePath(downVals)} fill="none" stroke="var(--chart-down)" strokeWidth="2.1" strokeLinejoin="round" />
      <path d={linePath(upVals)} fill="none" stroke="var(--chart-up)" strokeWidth="1.8" strokeLinejoin="round" />
      {showWifi && (
        <path d={linePath(wifiVals)} fill="none" stroke="var(--unifi-blue)" strokeWidth="1.5" strokeDasharray="4 3" strokeLinejoin="round" />
      )}

      {points.map((p, i) => {
        if (i % labelStep !== 0 && i !== points.length - 1) return null;
        return (
          <text
            key={i}
            x={x(i)}
            y={height - 6}
            textAnchor={i === points.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}
            fontSize="10"
            fill="var(--text-muted)"
          >
            {p.label}
          </text>
        );
      })}
    </svg>
  );
}

export function Sparkline({ values, color = '#006fff', height = 28 }: { values: number[]; color?: string; height?: number }) {
  const width = 100;
  const max = Math.max(1, ...values);
  const d = values
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i / Math.max(1, values.length - 1)) * width} ${height - (v / max) * (height - 4) - 2}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height }}>
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
