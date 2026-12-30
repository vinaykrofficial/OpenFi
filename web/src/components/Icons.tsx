import React from 'react';
import {
  Laptop,
  Smartphone,
  Tv,
  Gamepad2,
  Cpu,
  Monitor,
  Tablet,
  Wifi,
} from 'lucide-react';
import type { ClientDevice } from '../api/types';

export function ClientBrandBadge({
  brand,
  model,
  size = 'md',
}: {
  brand: ClientDevice['brand'];
  model: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const lower = model.toLowerCase();
  let Icon = Cpu;
  if (lower.includes('macbook') || lower.includes('laptop')) Icon = Laptop;
  else if (lower.includes('pc') || lower.includes('workstation')) Icon = Monitor;
  else if (lower.includes('tv') || lower.includes('oled')) Icon = Tv;
  else if (lower.includes('ps5') || lower.includes('switch')) Icon = Gamepad2;
  else if (lower.includes('ipad') || lower.includes('tablet')) Icon = Tablet;
  else if (lower.includes('pixel') || lower.includes('galaxy') || lower.includes('phone')) Icon = Smartphone;
  else if (lower.includes('ap') || lower.includes('mesh')) Icon = Wifi;

  const palette: Record<ClientDevice['brand'], string> = {
    Apple: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    Samsung: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    Google: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    Sony: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    LG: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    Intel: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    Dell: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    Nintendo: 'bg-red-500/15 text-red-400 border-red-500/30',
    Generic: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
  };

  const dims = size === 'lg' ? 'w-11 h-11 rounded-xl' : size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-lg';
  const iconSize = size === 'lg' ? 20 : size === 'sm' ? 14 : 16;

  return (
    <div className={`inline-flex items-center justify-center border shrink-0 ${dims} ${palette[brand]}`}>
      <Icon size={iconSize} />
    </div>
  );
}

export function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

export function maskIp(ip: string, redact: boolean): string {
  if (!redact) return ip;
  const parts = ip.split('.');
  if (parts.length !== 4) return '•••.•••';
  return `${parts[0]}.${parts[1]}.•••.•••`;
}

export function maskMac(mac: string, redact: boolean): string {
  if (!redact) return mac;
  return `${mac.slice(0, 8)}:••:••:••`;
}
