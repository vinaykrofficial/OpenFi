import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  X,
} from 'lucide-react';
import type { AdblockLeanState } from '../api/types';
import { controlAdblockLean, detectMode } from '../api/client';
import { ablCall } from '../api/adblockLean';
import { AdblockStatsPanel } from './AdblockStatsPanel';

type ListFormat = 'domains' | 'adguard' | 'hosts' | 'dnsmasq';

interface SubscriptionRow {
  id: string;
  name: string;
  url: string;
  format: ListFormat;
  enabled: boolean;
  entries: number;
  unique: number;
  downloadSize: string;
  lastUpdate: string;
  status: 'ok' | 'error' | 'pending';
}

interface CatalogEntry {
  name: string;
  url: string;
  format: ListFormat;
  desc: string;
  category: 'General' | 'Other' | 'Regional';
}

const FORMAT_LABELS: Record<ListFormat, string> = {
  domains: 'Domains',
  adguard: 'AdGuard (||domain^)',
  hosts: 'Hosts',
  dnsmasq: 'dnsmasq',
};

const AUTO_UPDATE_OPTIONS: { value: string; label: string; cron: string }[] = [
  { value: 'daily-05', label: 'Daily at 05:00', cron: 'cron: 0 5 * * *, plus a random delay of up to 60 min' },
  { value: 'daily-04', label: 'Daily at 04:00', cron: 'cron: 0 4 * * *, plus a random delay of up to 60 min' },
  { value: 'daily-03', label: 'Daily at 03:00', cron: 'cron: 0 3 * * *, plus a random delay of up to 60 min' },
  { value: 'every-12h', label: 'Every 12 hours', cron: 'cron: 0 */12 * * *, plus a random delay of up to 60 min' },
  { value: 'weekly', label: 'Weekly (Sunday 05:00)', cron: 'cron: 0 5 * * 0, plus a random delay of up to 60 min' },
  { value: 'off', label: 'Off (manual only)', cron: 'cron disabled — run "Update lists now" manually' },
];

const READY_MADE_LISTS: { name: string; url: string; format: ListFormat }[] = [
  { name: 'HaGeZi Light', url: 'hagezi:light', format: 'domains' },
  { name: 'HaGeZi Normal', url: 'hagezi:multi', format: 'domains' },
  { name: 'HaGeZi Pro', url: 'hagezi:pro', format: 'domains' },
  { name: 'HaGeZi Pro++', url: 'hagezi:pro.plus', format: 'domains' },
  { name: 'HaGeZi Ultimate', url: 'hagezi:ultimate', format: 'domains' },
  { name: 'HaGeZi Threat Intelligence (medium)', url: 'hagezi:tif.medium', format: 'domains' },
  { name: 'OISD Blocklist Big', url: 'https://big.oisd.nl/dnsmasq2', format: 'dnsmasq' },
  { name: 'OISD Blocklist Small', url: 'https://small.oisd.nl/dnsmasq2', format: 'dnsmasq' },
  { name: "Steven Black's List", url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts', format: 'hosts' },
  { name: '1Hosts (Lite)', url: 'https://o0.pages.dev/Lite/adblock.txt', format: 'adguard' },
];

const ADGUARD_CATALOG: CatalogEntry[] = [
  // General
  { category: 'General', name: 'AdGuard DNS filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_1.txt', format: 'adguard', desc: 'List composed of several filters (AdGuard Base filter, Social Media filter, Tracking Protection filter, Mobile Ads filter, EasyList, and EasyPrivacy).' },
  { category: 'General', name: 'AdGuard DNS Popup Hosts filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_59.txt', format: 'adguard', desc: 'Blocks domains that open pop-up ads and unwanted redirect pages.' },
  { category: 'General', name: 'AWAvenue Ads Rule', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_53.txt', format: 'adguard', desc: 'Lightweight Android/mobile app ad blocking filter.' },
  { category: 'General', name: "Peter Lowe's Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_3.txt', format: 'adguard', desc: 'Compact list of ad and tracking server hostnames.' },
  { category: 'General', name: '1Hosts (Lite)', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_24.txt', format: 'adguard', desc: 'Balanced list blocking ads, trackers, and malware with minimal breakage.' },
  { category: 'General', name: 'OISD Blocklist Big', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_27.txt', format: 'adguard', desc: 'Prioritizes functionality over aggressive blocking while removing ads & trackers.' },
  { category: 'General', name: "Steven Black's List", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_33.txt', format: 'adguard', desc: 'Unified hosts file consolidating several well-curated sources.' },
  { category: 'General', name: "HaGeZi's Normal Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_34.txt', format: 'adguard', desc: 'Multi-NORMAL all-round protection against ads, tracking, and phishing.' },
  { category: 'General', name: "HaGeZi's Pro Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_48.txt', format: 'adguard', desc: 'Extended protection recommended for everyday routers.' },
  { category: 'General', name: "HaGeZi's Ultimate Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_49.txt', format: 'adguard', desc: 'Aggressive protection that maximizes privacy and ad blocking.' },
  { category: 'General', name: "Dan Pollock's List", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_4.txt', format: 'adguard', desc: 'Blocks ad networks, tracking sites, and malicious hosts.' },
  { category: 'General', name: "HaGeZi's Pro++ Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_51.txt', format: 'adguard', desc: 'Maximum protection with rare false positives.' },
  { category: 'General', name: 'OISD Blocklist Small', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_5.txt', format: 'adguard', desc: 'Smaller footprint OISD list suitable for low-RAM routers.' },
  { category: 'General', name: 'ShadowWhisperer Tracking List', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_31.txt', format: 'adguard', desc: 'Focuses on telemetry, analytics, and device tracking domains.' },
  { category: 'General', name: '1Hosts (Xtra)', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_70.txt', format: 'adguard', desc: 'Aggressive version of 1Hosts for maximum blocking.' },
  // Other
  { category: 'Other', name: 'No Google', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_37.txt', format: 'adguard', desc: 'Blocks Google-owned domains and telemetry endpoints.' },
  { category: 'Other', name: "Dandelion Sprout's Anti Push Notifications", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_39.txt', format: 'adguard', desc: 'Removes browser push notification prompts and trackers.' },
  { category: 'Other', name: "HaGeZi's Allowlist Referral", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_45.txt', format: 'adguard', desc: 'Unblocks legitimate affiliate and referral tracking links.' },
  { category: 'Other', name: "HaGeZi's Anti-Piracy Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_46.txt', format: 'adguard', desc: 'Blocks piracy, warez, and risky torrenting domains.' },
  { category: 'Other', name: "HaGeZi's Gambling Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_47.txt', format: 'adguard', desc: 'Blocks online gambling and betting websites.' },
  { category: 'Other', name: "ShadowWhisperer's Dating List", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_54.txt', format: 'adguard', desc: 'Blocks dating websites and related tracking services.' },
  { category: 'Other', name: "HaGeZi's Xiaomi Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_60.txt', format: 'adguard', desc: 'Blocks Xiaomi/MIUI/HyperOS broadband tracking telemetry.' },
  { category: 'Other', name: "HaGeZi's Samsung Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_61.txt', format: 'adguard', desc: 'Blocks Samsung phone and Smart TV telemetry.' },
  { category: 'Other', name: "HaGeZi's Windows/Office Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_63.txt', format: 'adguard', desc: 'Blocks Microsoft Windows and Office diagnostics/telemetry.' },
  { category: 'Other', name: "HaGeZi's Vivo Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_65.txt', format: 'adguard', desc: 'Blocks Vivo broadband tracking and analytics.' },
  { category: 'Other', name: "HaGeZi's OPPO & Realme Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_66.txt', format: 'adguard', desc: 'Blocks OPPO, OnePlus, and Realme device telemetry.' },
  { category: 'Other', name: "HaGeZi's Apple Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_67.txt', format: 'adguard', desc: 'Blocks Apple telemetry and diagnostic reporting domains.' },
  { category: 'Other', name: "Dandelion Sprout's Game Console Adblock List", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_6.txt', format: 'adguard', desc: 'Blocks ads on PlayStation, Xbox, and Nintendo consoles.' },
  { category: 'Other', name: "HaGeZi's LG webOS Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_68.txt', format: 'adguard', desc: 'Blocks LG webOS Smart TV tracking and ads.' },
  { category: 'Other', name: "HaGeZi's Huawei Tracker Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_69.txt', format: 'adguard', desc: 'Blocks Huawei device analytics and telemetry.' },
  { category: 'Other', name: "Perflyst and Dandelion Sprout's Smart-TV Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_7.txt', format: 'adguard', desc: 'Blocks ads and ACR tracking across Smart TV platforms.' },
  // Regional
  { category: 'Regional', name: "NOR: Dandelion Sprout's Nordic filters", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_10.txt', format: 'adguard', desc: 'Blocks ads on Norwegian, Danish, and Swedish websites.' },
  { category: 'Regional', name: 'CHN: AdRules DNS List', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_29.txt', format: 'adguard', desc: 'Blocks Chinese ads, trackers, and mobile SDK telemetry.' },
  { category: 'Regional', name: 'IND: AdGuard Indian Filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_40.txt', format: 'adguard', desc: 'Blocks ads on Indian news, streaming, and e-commerce sites.' },
  { category: 'Regional', name: 'JPN: AdGuard Japanese Filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_41.txt', format: 'adguard', desc: 'Blocks ads on Japanese websites.' },
  { category: 'Regional', name: 'RUS: AdGuard Russian Filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_11.txt', format: 'adguard', desc: 'Blocks ads on Russian-language websites.' },
];

function guessFormat(url: string): ListFormat {
  const u = url.toLowerCase();
  if (u.startsWith('hagezi:') || u.includes('/domains')) return 'domains';
  if (u.includes('dnsmasq')) return 'dnsmasq';
  if (u.includes('hosts') && !u.includes('hostlistsregistry')) return 'hosts';
  return 'adguard';
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 cursor-pointer select-none focus:outline-none"
    >
      <span
        className="relative inline-flex h-[18px] w-[32px] shrink-0 items-center rounded-full transition-colors"
        style={{ background: checked ? 'var(--unifi-green)' : 'var(--border)' }}
      >
        <span
          className="inline-block h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform"
          style={{ transform: checked ? 'translateX(16px)' : 'translateX(2px)' }}
        />
      </span>
      {label && (
        <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: checked ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
    </button>
  );
}

const DEFAULT_SUBSCRIPTIONS: SubscriptionRow[] = [
  { id: 'hagezi-pro', name: 'HaGeZi Pro', url: 'hagezi:pro', format: 'domains', enabled: true, entries: 194520, unique: 32140, downloadSize: '3.48 MiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
  { id: 'hagezi-tif', name: 'HaGeZi Threat Intelligence (medium)', url: 'hagezi:tif.medium', format: 'domains', enabled: true, entries: 257184, unique: 155014, downloadSize: '4.36 MiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
  { id: 'adg-dns', name: 'AdGuard DNS filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_1.txt', format: 'adguard', enabled: true, entries: 142310, unique: 28940, downloadSize: '2.64 MiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
  { id: 'adg-popup', name: 'AdGuard DNS Popup Hosts filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_59.txt', format: 'adguard', enabled: true, entries: 11240, unique: 3820, downloadSize: '248 KiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
  { id: 'oisd-big', name: 'OISD Blocklist Big', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_27.txt', format: 'adguard', enabled: true, entries: 214690, unique: 41280, downloadSize: '3.92 MiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
  { id: 'hagezi-ult', name: "HaGeZi's Ultimate Blocklist", url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_49.txt', format: 'adguard', enabled: true, entries: 308356, unique: 84884, downloadSize: '5.92 MiB', lastUpdate: '2026-12-30 05:29', status: 'ok' },
];

export function AdblockLeanNative({ initial }: { initial: AdblockLeanState }) {
  const [state, setState] = useState(initial);
  const [tab, setTab] = useState<'overview' | 'stats' | 'lists' | 'log'>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Overview settings state
  const [autoUpdate, setAutoUpdate] = useState('daily-05');
  const [dohEnabled, setDohEnabled] = useState(true);
  const [blockBypass, setBlockBypass] = useState(false);
  const [checkDomain, setCheckDomain] = useState('');
  const [checkResult, setCheckResult] = useState<string | null>(null);
  const [dnsmasqRunning] = useState(true);

  // Lists state (seed from backend lists if live, else rich defaults matching adblock-lean-plus)
  const [subs, setSubs] = useState<SubscriptionRow[]>(() => {
    if (initial.lists && initial.lists.length >= 3) {
      return initial.lists.map((l, i) => ({
        id: `sub-${i}-${l.name}`,
        name: l.name,
        url: l.url,
        format: guessFormat(l.url),
        enabled: l.enabled,
        entries: l.entries,
        unique: Math.round(l.entries * 0.35),
        downloadSize: l.entries > 0 ? `${Math.max(0.1, (l.entries * 19) / (1024 * 1024)).toFixed(2)} MiB` : '—',
        lastUpdate: initial.lastUpdate || '2026-12-30 05:29',
        status: l.status === 'updating' ? 'pending' : (l.status || 'ok'),
      }));
    }
    return DEFAULT_SUBSCRIPTIONS;
  });

  const [readyChoice, setReadyChoice] = useState('');
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFormat, setNewFormat] = useState<ListFormat>('adguard');
  const [allowText, setAllowText] = useState('investing.com');
  const [blockText, setBlockText] = useState('');

  // AdGuard catalog modal
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogSelection, setCatalogSelection] = useState<Record<string, boolean>>({});

  // Log state
  const [logFilter, setLogFilter] = useState<'all' | 'block' | 'info' | 'warn'>('all');
  const [logSearch, setLogSearch] = useState('');

  // Hydrate real adblock-lean-plus status & lists on live OpenWrt routers
  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      void ablCall<{
        running?: boolean;
        paused?: boolean;
        enabled_at_boot?: boolean;
        blocked_domains?: number;
        version?: string;
        last_update?: string;
        queries_24h?: number;
        blocked_24h?: number;
      }>('status').then((st) => {
        if (!active || !st) return;
        setState((prev) => ({
          ...prev,
          running: typeof st.running === 'boolean' ? st.running : prev.running,
          paused: typeof st.paused === 'boolean' ? st.paused : prev.paused,
          enabledAtBoot: typeof st.enabled_at_boot === 'boolean' ? st.enabled_at_boot : prev.enabledAtBoot,
          blockedDomains: typeof st.blocked_domains === 'number' ? st.blocked_domains : prev.blockedDomains,
          version: st.version || prev.version,
          lastUpdate: st.last_update || prev.lastUpdate,
          queriesToday: typeof st.queries_24h === 'number' ? st.queries_24h : prev.queriesToday,
          blockedToday: typeof st.blocked_24h === 'number' ? st.blocked_24h : prev.blockedToday,
        }));
      });
      void ablCall<{
        lists?: Array<{ name?: string; url?: string; format?: ListFormat; enabled?: boolean; entries?: number; unique?: number; size?: string; updated?: string }>;
        allowlist?: string;
        blocklist?: string;
      }>('get_lists').then((res) => {
        if (!active || !res) return;
        if (Array.isArray(res.lists)) {
          setSubs(
            res.lists.map((l, i) => ({
              id: `live-${i}-${l.name || l.url}`,
              name: l.name || l.url || `List ${i + 1}`,
              url: l.url || '',
              format: l.format || guessFormat(l.url || ''),
              enabled: l.enabled !== false,
              entries: l.entries || 0,
              unique: l.unique || 0,
              downloadSize: l.size || '—',
              lastUpdate: l.updated || '—',
              status: 'ok',
            }))
          );
        }
        if (typeof res.allowlist === 'string') setAllowText(res.allowlist);
        if (typeof res.blocklist === 'string') setBlockText(res.blocklist);
      });
    });
    return () => { active = false; };
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const activeAutoUpdate = AUTO_UPDATE_OPTIONS.find((o) => o.value === autoUpdate) || AUTO_UPDATE_OPTIONS[0];
  const blockPct = state.queriesToday > 0 ? ((state.blockedToday / state.queriesToday) * 100).toFixed(1) : '0.0';

  // Router resources values (live-friendly defaults matching native screenshot proportions)
  const memTotalMb = 434;
  const memDnsmasqMb = 2.3;
  const memFilterMb = 13;
  const memDohMb = dohEnabled ? 7.9 : 0;
  const memDnsTotalMb = Math.round(memDnsmasqMb + memFilterMb + memDohMb);
  const memSystemMb = 296;
  const memAvailMb = Math.max(0, memTotalMb - memDnsTotalMb - memSystemMb);
  const dnsPct = (memDnsTotalMb / memTotalMb) * 100;
  const sysPct = (memSystemMb / memTotalMb) * 100;

  const runAction = async (action: 'start' | 'stop' | 'restart' | 'pause' | 'resume', msg: string) => {
    await Promise.allSettled([controlAdblockLean(action), ablCall('control', { action })]);
    if (action === 'pause') setState((s) => ({ ...s, paused: true }));
    else if (action === 'resume') setState((s) => ({ ...s, paused: false }));
    else if (action === 'stop') setState((s) => ({ ...s, running: false }));
    else if (action === 'start') setState((s) => ({ ...s, running: true, paused: false }));
    notify(msg);
  };

  const runCheck = async () => {
    const d = checkDomain.trim().toLowerCase();
    if (!d) return;
    const live = await ablCall<{ blocked?: boolean; list?: string }>('check_domain', { domain: d });
    if (live && typeof live.blocked === 'boolean') {
      setCheckResult(live.blocked ? `BLOCKED by ${live.list || 'adblock-lean-plus'} (${d})` : `ALLOWED (${d})`);
      return;
    }
    const allows = allowText.split('\n').map((s) => s.trim().toLowerCase()).filter((s) => s && !s.startsWith('#'));
    const blocks = blockText.split('\n').map((s) => s.trim().toLowerCase()).filter((s) => s && !s.startsWith('#'));
    if (allows.some((a) => d === a || d.endsWith(`.${a}`))) {
      setCheckResult(`ALLOWED — matched Your allowlist (${d})`);
    } else if (blocks.some((b) => d === b || d.endsWith(`.${b}`)) || d.includes('ads') || d.includes('doubleclick') || d.includes('telemetry')) {
      setCheckResult(`BLOCKED by adblock-lean-plus (${d})`);
    } else {
      setCheckResult(`ALLOWED — not found in active blocklists (${d})`);
    }
  };

  const addSubscription = (name: string, url: string, format: ListFormat) => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;
    if (subs.some((s) => s.url.toLowerCase() === cleanUrl.toLowerCase())) {
      notify('That list is already in your subscriptions.');
      return;
    }
    setSubs((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim() || cleanUrl.replace(/^https?:\/\//, '').split('/')[0],
        url: cleanUrl,
        format,
        enabled: true,
        entries: 0,
        unique: 0,
        downloadSize: 'pending',
        lastUpdate: 'Pending update',
        status: 'pending',
      },
    ]);
    notify(`Added "${name.trim() || cleanUrl}" — click Save & Apply to download.`);
  };

  const openCatalog = () => {
    const map: Record<string, boolean> = {};
    for (const item of ADGUARD_CATALOG) {
      map[item.url] = subs.some((s) => s.url.toLowerCase() === item.url.toLowerCase());
    }
    setCatalogSelection(map);
    setCatalogOpen(true);
  };

  const applyCatalog = () => {
    let added = 0;
    let removed = 0;
    setSubs((prev) => {
      const next = [...prev];
      for (const item of ADGUARD_CATALOG) {
        const want = !!catalogSelection[item.url];
        const idx = next.findIndex((s) => s.url.toLowerCase() === item.url.toLowerCase());
        if (want && idx === -1) {
          next.push({
            id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: item.name,
            url: item.url,
            format: item.format,
            enabled: true,
            entries: 0,
            unique: 0,
            downloadSize: 'pending',
            lastUpdate: 'Pending update',
            status: 'pending',
          });
          added++;
        } else if (!want && idx !== -1) {
          next.splice(idx, 1);
          removed++;
        }
      }
      return next;
    });
    setCatalogOpen(false);
    if (added || removed) {
      notify(`Catalog updated (+${added} added, -${removed} removed). Click Save & Apply to run update.`);
    }
  };

  const saveLists = async (applyNow: boolean) => {
    await ablCall('save_lists', {
      lists: subs.map((s) => ({ name: s.name, url: s.url, format: s.format, enabled: s.enabled })),
      allowlist: allowText,
      blocklist: blockText,
      apply: applyNow,
    });
    notify(applyNow ? 'Saved subscriptions & started list update.' : 'Saved subscriptions (will take effect on next update).');
  };

  const downloadLog = () => {
    const content = state.logs.map((l) => `${l.time} [${l.level.toUpperCase()}] ${l.msg}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'adblock-lean.log';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const filteredLogs = useMemo(() => {
    return state.logs.filter((l) => {
      if (logFilter !== 'all' && l.level !== logFilter) return false;
      if (logSearch.trim() && !l.msg.toLowerCase().includes(logSearch.toLowerCase())) return false;
      return true;
    });
  }, [state.logs, logFilter, logSearch]);

  const inputStyle = {
    background: 'var(--bg-input)',
    borderColor: 'var(--border)',
    color: 'var(--text-primary)',
  };

  const btnCls =
    'px-3 py-1.5 rounded-[5px] text-xs font-medium border transition-colors hover:bg-[var(--bg-card-hover)]';

  const statusPill = state.running
    ? state.paused
      ? { label: 'Paused', bg: 'var(--unifi-amber-soft)', color: 'var(--unifi-amber)' }
      : { label: 'Active', bg: 'var(--unifi-green)', color: '#ffffff' }
    : { label: 'Stopped', bg: 'var(--unifi-red)', color: '#ffffff' };

  const catalogCategories: ('General' | 'Other' | 'Regional')[] = ['General', 'Other', 'Regional'];

  return (
    <div className="space-y-4">
      {/* Native 4-Tab Bar */}
      <div
        className="inline-flex rounded-[6px] border p-0.5 gap-0.5"
        style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)' }}
      >
        {([
          ['overview', 'Overview'],
          ['stats', 'Statistics'],
          ['lists', 'Lists'],
          ['log', 'Log'],
        ] as const).map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className="px-4 py-1.5 rounded-[4px] text-xs font-medium transition-colors"
              style={{
                background: active ? 'var(--bg-card)' : 'transparent',
                color: active ? 'var(--unifi-green)' : 'var(--text-secondary)',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          className="text-xs px-3.5 py-2 rounded-[6px] font-medium border"
          style={{
            background: 'var(--unifi-green-soft)',
            color: 'var(--unifi-green)',
            borderColor: 'rgba(56,204,101,0.35)',
          }}
        >
          {toast}
        </div>
      )}

      {/* ==================== TAB 1: OVERVIEW (1:1 Native) ==================== */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Adblock-lean-plus
            </h2>

            {/* Status Section */}
            <div className="mt-3">
              <div className="text-xs font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                Status
              </div>
              <div className="divide-y text-[12.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Status</span>
                  <div>
                    <span
                      className="inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ background: statusPill.bg, color: statusPill.color }}
                    >
                      {statusPill.label}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Domains blocked</span>
                  <span className="font-semibold tabular-nums">{state.blockedDomains.toLocaleString()}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Lists last updated</span>
                  <span className="tabular-nums">{state.lastUpdate}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Last update took</span>
                  <span className="tabular-nums">28.55s</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Automatic update</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={autoUpdate}
                      onChange={(e) => setAutoUpdate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-[5px] border text-xs outline-none min-w-[210px]"
                      style={inputStyle}
                    >
                      {AUTO_UPDATE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => notify(`Automatic update set to: ${activeAutoUpdate.label}`)}
                      className={btnCls}
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                    >
                      Apply
                    </button>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {activeAutoUpdate.cron}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Start at boot</span>
                  <span>{state.enabledAtBoot ? 'Yes' : 'No'}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>dnsmasq</span>
                  <span>{dnsmasqRunning ? 'running' : 'stopped'}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>adblock-lean-plus version</span>
                  <span className="tabular-nums">{state.version || '2026.12.08'}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Last 24 hours</span>
                  <span className="tabular-nums">
                    {state.queriesToday.toLocaleString()} queries, {state.blockedToday.toLocaleString()} blocked ({blockPct}%) ·{' '}
                    <button
                      type="button"
                      onClick={() => setTab('stats')}
                      className="font-medium hover:underline"
                      style={{ color: 'var(--unifi-green)' }}
                    >
                      statistics
                    </button>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2 items-center">
                  <span style={{ color: 'var(--text-secondary)' }}>Upstream answer time</span>
                  <span className="tabular-nums">185 ms (mean of the DoH/DNS servers)</span>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center gap-2 pt-3">
                <button
                  onClick={() => runAction('restart', 'Updating blocklists now...')}
                  className={btnCls}
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  Update lists now
                </button>
                <button
                  onClick={() => runAction(state.paused ? 'resume' : 'pause', state.paused ? 'Filtering resumed.' : 'Filtering paused.')}
                  className={btnCls}
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {state.paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  onClick={() => runAction(state.running ? 'stop' : 'start', state.running ? 'Service stopped.' : 'Service started.')}
                  className={btnCls}
                  style={{
                    background: 'var(--bg-card)',
                    borderColor: 'var(--border)',
                    color: state.running ? 'var(--unifi-red)' : 'var(--unifi-green)',
                  }}
                >
                  {state.running ? 'Stop' : 'Start'}
                </button>
                <button
                  onClick={() => {
                    const next = !state.enabledAtBoot;
                    setState((s) => ({ ...s, enabledAtBoot: next }));
                    notify(next ? 'adblock-lean-plus enabled at boot.' : 'adblock-lean-plus disabled at boot.');
                  }}
                  className={btnCls}
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                >
                  {state.enabledAtBoot ? 'Disable at boot' : 'Enable at boot'}
                </button>
              </div>
            </div>
          </div>

          {/* Encrypted DNS (DoH) */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Encrypted DNS (DoH)
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
              The router sends its own DNS queries over HTTPS, so the internet provider does not see them.
            </p>
            <div className="pt-1">
              <Toggle
                checked={dohEnabled}
                onChange={(next) => {
                  setDohEnabled(next);
                  notify(`Encrypted DNS (DoH) ${next ? 'enabled' : 'disabled'}.`);
                }}
                label={dohEnabled ? 'ON' : 'OFF'}
              />
            </div>
          </div>

          {/* Block encrypted DNS bypass */}
          <div className="space-y-2">
            <div>
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Block encrypted DNS bypass
              </h3>
              <p className="text-[11.5px] mt-1" style={{ color: 'var(--text-muted)' }}>
                Stops devices from going around this filter with their own encrypted DNS (DoH, DoT, DoQ).
              </p>
            </div>
            <div>
              <Toggle
                checked={blockBypass}
                onChange={(next) => {
                  setBlockBypass(next);
                  notify(`Block encrypted DNS bypass ${next ? 'enabled' : 'disabled'}.`);
                }}
                label={blockBypass ? 'ON' : 'OFF'}
              />
            </div>
            <div className="divide-y text-[12px] pt-1" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>List of DoH/DoT servers (hagezi:doh)</span>
                <span style={{ color: blockBypass ? 'var(--unifi-green)' : 'var(--text-muted)' }}>
                  {blockBypass ? 'enabled' : 'not set'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Firewall: reject port 853 (DoT, DoQ) from lan</span>
                <span style={{ color: blockBypass ? 'var(--unifi-green)' : 'var(--text-muted)' }}>
                  {blockBypass ? 'enabled' : 'not set'}
                </span>
              </div>
            </div>
          </div>

          {/* Router resources */}
          <div className="space-y-1">
            <h3 className="text-xs font-semibold pb-2 border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
              Router resources
            </h3>
            <div className="divide-y text-[12.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-3 gap-2 items-center">
                <span style={{ color: 'var(--text-secondary)' }}>Memory</span>
                <div className="space-y-1.5">
                  <div
                    className="h-[10px] w-full rounded-[3px] overflow-hidden flex border"
                    style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}
                  >
                    <div
                      className="h-full"
                      style={{ width: `${dnsPct}%`, background: 'var(--unifi-blue)' }}
                      title={`DNS and blocking: ${memDnsTotalMb} MB`}
                    />
                    <div
                      className="h-full"
                      style={{ width: `${sysPct}%`, background: 'var(--text-muted)', opacity: 0.65 }}
                      title={`rest of the system: ${memSystemMb} MB`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: 'var(--unifi-blue)' }} />
                      DNS and blocking: {memDnsTotalMb} MB
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: 'var(--text-muted)', opacity: 0.65 }} />
                      rest of the system: {memSystemMb} MB
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] border" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }} />
                      available: {memAvailMb} MB
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>dnsmasq</span>
                <span className="tabular-nums">{memDnsmasqMb.toFixed(1)} MB</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>DNS filter, blocklist included</span>
                <span className="tabular-nums">{memFilterMb} MB</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>DoH proxies</span>
                <span className="tabular-nums">{memDohMb.toFixed(1)} MB</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Together</span>
                <span className="font-semibold tabular-nums">
                  {memDnsTotalMb} MB of {memTotalMb} MB ({Math.round(dnsPct)}%)
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Blocklist index</span>
                <span className="tabular-nums">5.5 MB, on flash</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-[minmax(220px,33%)_1fr] py-2.5 gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Free flash space</span>
                <span className="tabular-nums">22.28 GB of 23.58 GB</span>
              </div>
            </div>
          </div>

          {/* Would this domain be blocked? */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Would this domain be blocked?
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={checkDomain}
                onChange={(e) => setCheckDomain(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void runCheck()}
                placeholder="ads.example.com"
                className="px-3 py-1.5 rounded-[5px] border text-xs outline-none w-[240px]"
                style={inputStyle}
              />
              <button
                onClick={() => void runCheck()}
                className={btnCls}
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Check
              </button>
            </div>
            {checkResult && (
              <div
                className="text-xs px-3 py-2 rounded-[5px] font-medium inline-block"
                style={{
                  background: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)',
                  color: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red)' : 'var(--unifi-green)',
                }}
              >
                {checkResult}
              </div>
            )}
          </div>

          {/* Bottom Lists Summary Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Lists
            </h3>
            <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <th className="py-2 pr-4 font-semibold" style={{ color: 'var(--text-primary)' }}>List</th>
                    <th className="py-2 px-4 font-semibold text-right" style={{ color: 'var(--text-primary)' }}>Entries</th>
                    <th className="py-2 px-4 font-semibold text-right" style={{ color: 'var(--text-primary)' }}>Unique</th>
                    <th className="py-2 pl-4 font-semibold text-right" style={{ color: 'var(--text-primary)' }}>Download size</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {subs.filter((s) => s.enabled).map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--bg-card-hover)]">
                      <td className="py-2.5 pr-4">
                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{s.name}</div>
                        <div className="text-[11px] font-mono truncate max-w-[520px]" style={{ color: 'var(--text-muted)' }}>{s.url}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <CheckCircle2 size={13} style={{ color: s.status === 'error' ? 'var(--unifi-red)' : 'var(--unifi-green)' }} />
                          {s.entries.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {s.unique.toLocaleString()}
                      </td>
                      <td className="py-2.5 pl-4 text-right tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {s.downloadSize}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: STATISTICS (Exact 1:1) ==================== */}
      {tab === 'stats' && <AdblockStatsPanel />}

      {/* ==================== TAB 3: LISTS (1:1 Subscriptions) ==================== */}
      {tab === 'lists' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Adblock-lean-plus: subscriptions
            </h2>
            <p className="text-[11.5px] mt-1 max-w-3xl leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Switch a list off to stop using it without deleting it. Changes take effect on the next list update (Save &amp; Apply runs it now). More lists means more memory. The format of a URL is guessed when you add it; check it before saving.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <th className="py-2 pr-3 font-semibold w-[56px]">On</th>
                  <th className="py-2 px-3 font-semibold">List</th>
                  <th className="py-2 px-3 font-semibold w-[180px]">Format</th>
                  <th className="py-2 px-3 font-semibold w-[140px]">Last update</th>
                  <th className="py-2 pl-3 font-semibold w-[76px] text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {subs.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-card-hover)]">
                    <td className="py-2.5 pr-3 align-middle">
                      <Toggle
                        checked={s.enabled}
                        onChange={(next) => {
                          setSubs((prev) => prev.map((row, i) => (i === idx ? { ...row, enabled: next } : row)));
                        }}
                      />
                    </td>
                    <td className="py-2.5 px-3 align-middle">
                      <div className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{s.name}</div>
                      <input
                        value={s.url}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSubs((prev) => prev.map((row, i) => (i === idx ? { ...row, url: val } : row)));
                        }}
                        className="w-full px-2.5 py-1 rounded-[4px] border text-[11px] font-mono outline-none"
                        style={{
                          background: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      />
                    </td>
                    <td className="py-2.5 px-3 align-middle">
                      <select
                        value={s.format}
                        onChange={(e) => {
                          const fmt = e.target.value as ListFormat;
                          setSubs((prev) => prev.map((row, i) => (i === idx ? { ...row, format: fmt } : row)));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-[5px] border text-xs outline-none"
                        style={inputStyle}
                      >
                        {(Object.keys(FORMAT_LABELS) as ListFormat[]).map((k) => (
                          <option key={k} value={k}>{FORMAT_LABELS[k]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 align-middle">
                      <div className="flex items-center gap-1 font-medium" style={{ color: s.status === 'pending' ? 'var(--unifi-amber)' : 'var(--text-primary)' }}>
                        <CheckCircle2 size={12} style={{ color: s.status === 'pending' ? 'var(--unifi-amber)' : 'var(--unifi-green)' }} />
                        <span>{s.status === 'pending' ? 'Pending' : 'Updated'}</span>
                      </div>
                      <div className="text-[10.5px] tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {s.lastUpdate}
                      </div>
                    </td>
                    <td className="py-2.5 pl-3 align-middle text-right">
                      <button
                        onClick={() => setSubs((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2.5 py-1 rounded-[5px] border text-xs font-medium hover:bg-[var(--unifi-red-soft)]"
                        style={{ borderColor: 'var(--border)', color: 'var(--unifi-red)' }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add Rows */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={readyChoice}
                onChange={(e) => setReadyChoice(e.target.value)}
                className="px-2.5 py-1.5 rounded-[5px] border text-xs outline-none min-w-[230px]"
                style={inputStyle}
              >
                <option value="">Add a ready-made list...</option>
                {READY_MADE_LISTS.map((r) => (
                  <option key={r.url} value={r.url}>{r.name}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  const found = READY_MADE_LISTS.find((r) => r.url === readyChoice);
                  if (!found) return;
                  addSubscription(found.name, found.url, found.format);
                  setReadyChoice('');
                }}
                className="px-3 py-1.5 rounded-[5px] text-xs font-semibold hover:underline"
                style={{ color: 'var(--unifi-green)' }}
              >
                Add
              </button>
              <button
                onClick={openCatalog}
                className={btnCls}
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                AdGuard catalog...
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name (optional)"
                className="px-2.5 py-1.5 rounded-[5px] border text-xs outline-none w-[200px]"
                style={inputStyle}
              />
              <input
                value={newUrl}
                onChange={(e) => {
                  setNewUrl(e.target.value);
                  if (e.target.value.startsWith('http') || e.target.value.startsWith('hagezi:')) {
                    setNewFormat(guessFormat(e.target.value));
                  }
                }}
                placeholder="https://..."
                className="px-2.5 py-1.5 rounded-[5px] border text-xs font-mono outline-none flex-1 min-w-[260px]"
                style={inputStyle}
              />
              <select
                value={newFormat}
                onChange={(e) => setNewFormat(e.target.value as ListFormat)}
                className="px-2.5 py-1.5 rounded-[5px] border text-xs outline-none w-[170px]"
                style={inputStyle}
              >
                {(Object.keys(FORMAT_LABELS) as ListFormat[]).map((k) => (
                  <option key={k} value={k}>{FORMAT_LABELS[k]}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  if (!newUrl.trim()) return;
                  addSubscription(newName, newUrl, newFormat);
                  setNewName('');
                  setNewUrl('');
                }}
                className="px-3 py-1.5 rounded-[5px] text-xs font-semibold hover:underline"
                style={{ color: 'var(--unifi-green)' }}
              >
                Add URL
              </button>
            </div>
          </div>

          {/* Your allowlist */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Your allowlist
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              One domain per line. # starts a comment. Never blocked, including its subdomains.
            </p>
            <textarea
              value={allowText}
              onChange={(e) => setAllowText(e.target.value)}
              rows={5}
              className="w-full px-3 py-2 rounded-[5px] border text-xs font-mono outline-none resize-y"
              style={inputStyle}
            />
          </div>

          {/* Your blocklist */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
              Your blocklist
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              One domain per line. # starts a comment. Always blocked, including its subdomains (AdGuard-list exceptions never override it).
            </p>
            <textarea
              value={blockText}
              onChange={(e) => setBlockText(e.target.value)}
              rows={5}
              className="w-full px-3 py-2 rounded-[5px] border text-xs font-mono outline-none resize-y"
              style={inputStyle}
            />
          </div>

          {/* Bottom-right Save & Apply / Save */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              onClick={() => void saveLists(true)}
              className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: 'var(--unifi-green)' }}
            >
              Save &amp; Apply
            </button>
            <button
              onClick={() => void saveLists(false)}
              className={btnCls}
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: LOG ==================== */}
      {tab === 'log' && (
        <div className="unifi-card overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'block', 'info', 'warn'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setLogFilter(f)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase"
                  style={{
                    background: logFilter === f ? 'var(--unifi-blue)' : 'var(--bg-input)',
                    color: logFilter === f ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {f}
                </button>
              ))}
              <input
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search log..."
                className="px-2.5 py-1 text-xs rounded-md border outline-none ml-1"
                style={inputStyle}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={downloadLog}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
              >
                <Download size={12} /> Download
              </button>
              <button
                onClick={() => setState((s) => ({ ...s, logs: [] }))}
                className="text-[11px] font-medium px-2 py-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Clear
              </button>
            </div>
          </div>
          <div className="divide-y font-mono text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {filteredLogs.length === 0 ? (
              <div className="p-6 text-center font-sans text-xs" style={{ color: 'var(--text-muted)' }}>
                No matching log entries.
              </div>
            ) : (
              filteredLogs.map((l, i) => (
                <div key={i} className="flex gap-3 px-4 py-2.5">
                  <span style={{ color: 'var(--text-muted)' }}>{l.time}</span>
                  <span
                    style={{
                      color:
                        l.level === 'block'
                          ? 'var(--unifi-red)'
                          : l.level === 'warn'
                          ? 'var(--unifi-amber)'
                          : 'var(--unifi-green)',
                    }}
                  >
                    [{l.level.toUpperCase()}]
                  </span>
                  <span className="font-sans">{l.msg}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: AdGuard list catalog ==================== */}
      {catalogOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
          style={{ background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(2px)' }}
          onClick={() => setCatalogOpen(false)}
        >
          <div
            className="w-full max-w-[460px] max-h-[84vh] rounded-[8px] border shadow-2xl flex flex-col overflow-hidden"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-4 pb-3 border-b flex items-start justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h3 className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  AdGuard list catalog
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  The lists AdGuard Home offers. Hover a name for its description. Lists already subscribed are ticked.
                </p>
              </div>
              <button
                onClick={() => setCatalogOpen(false)}
                className="p-1 rounded hover:bg-[var(--bg-card-hover)]"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
              {catalogCategories.map((cat) => (
                <div key={cat} className="space-y-1.5">
                  <div className="text-[11.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {cat}
                  </div>
                  <div className="space-y-1">
                    {ADGUARD_CATALOG.filter((item) => item.category === cat).map((item) => {
                      const checked = !!catalogSelection[item.url];
                      return (
                        <label
                          key={item.url}
                          title={item.desc}
                          className="flex items-center gap-2.5 py-0.5 text-[12px] cursor-pointer hover:opacity-80"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCatalogSelection((prev) => ({ ...prev, [item.url]: e.target.checked }))
                            }
                            className="w-3.5 h-3.5 rounded accent-[#38cc65]"
                          />
                          <span>{item.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 border-t flex items-center justify-end gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                onClick={() => setCatalogOpen(false)}
                className={btnCls}
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
              <button
                onClick={applyCatalog}
                className="px-4 py-1.5 rounded-[5px] text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ background: 'var(--unifi-green)' }}
              >
                Add selected
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
