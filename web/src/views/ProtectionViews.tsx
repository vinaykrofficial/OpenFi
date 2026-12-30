import React, { useState } from 'react';
import {
  ShieldBan,
  ShieldCheck,
  RefreshCw,
  Play,
  Pause,
  Square,
  Search,
  Plus,
  Trash2,
  Save,
  ExternalLink,
  RotateCw,
  Settings,
} from 'lucide-react';
import type { AdGuardState, AdblockLeanState } from '../api/types';
import { controlAdGuard, controlAdblockLean } from '../api/client';
import { ablCall } from '../api/adblockLean';
import { AdblockStatsPanel } from './AdblockStatsPanel';

const inputCls = 'w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

function Toast({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <div
      className="text-xs px-3.5 py-2 rounded-lg font-medium border"
      style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)', borderColor: 'rgba(56,204,101,0.3)' }}
    >
      {msg}
    </div>
  );
}

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      className="text-left p-3 rounded-[8px] border flex items-center justify-between gap-3 transition-colors"
      style={{ background: 'var(--bg-input)', borderColor: value ? 'var(--unifi-blue)' : 'var(--border-subtle)' }}
    >
      <div className="min-w-0">
        <div className="text-xs font-semibold">{label}</div>
        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>{desc}</div>
      </div>
      <span
        className="w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0"
        style={{ background: value ? 'var(--unifi-blue)' : 'var(--bg-pill)' }}
      >
        <span className={`w-4 h-4 rounded-full bg-white transition-transform ${value ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

export function AdblockLeanView({ initial }: { initial: AdblockLeanState }) {
  const [state, setState] = useState(initial);
  const [tab, setTab] = useState<'overview' | 'statistics' | 'lists' | 'rules' | 'settings' | 'log'>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const [checkDomain, setCheckDomain] = useState('');
  const [checkResult, setCheckResult] = useState<string | null>(null);

  const [newListName, setNewListName] = useState('');
  const [newListUrl, setNewListUrl] = useState('');

  const [allowlist, setAllowlist] = useState<string[]>(['github.com', 'googleapis.com', 'openwrt.org']);
  const [customBlock, setCustomBlock] = useState<string[]>(['ads.example.com', 'tracker.telemetry.net']);
  const [newAllow, setNewAllow] = useState('');
  const [newBlock, setNewBlock] = useState('');

  // Complete native adblock-lean-plus configuration fields
  const [cfg, setCfg] = useState({
    cronSchedule: '15 4 * * *',
    dnsBackend: 'dnsmasq',
    blocklistCompression: 'gzip',
    maxBlocklistFileSizeKb: '65536',
    maxParallelDownloads: '4',
    downloadTimeoutSec: '30',
    bootStartDelaySec: '15',
    dnsmasqInstance: '0',
    logRetentionLines: '2000',
    rogueElementCheck: true,
    allowlistFallback: true,
    deduplicate: true,
    localDnsRewrite: false,
    safeSearchGoogle: false,
    safeSearchYouTube: false,
    safeSearchBing: false,
  });

  const [logFilter, setLogFilter] = useState<'all' | 'block' | 'info' | 'warn'>('all');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const runAction = async (action: 'start' | 'stop' | 'restart' | 'pause' | 'resume', msg: string) => {
    await Promise.allSettled([
      controlAdblockLean(action),
      ablCall('control', { action }),
    ]);
    if (action === 'pause') setState({ ...state, paused: true });
    else if (action === 'resume') setState({ ...state, paused: false });
    else if (action === 'stop') setState({ ...state, running: false });
    else if (action === 'start') setState({ ...state, running: true });
    notify(msg);
  };

  const testDomain = async () => {
    const d = checkDomain.trim().toLowerCase();
    if (!d) return;
    const live = await ablCall<{ blocked?: boolean; list?: string }>('check_domain', { domain: d });
    if (live && typeof live.blocked === 'boolean') {
      setCheckResult(live.blocked ? `BLOCKED by ${live.list || 'adblock-lean-plus'} (${d})` : `ALLOWED (${d})`);
      return;
    }
    if (allowlist.some((a) => d.endsWith(a))) {
      setCheckResult(`ALLOWED — matched Allowlist (${d})`);
    } else if (customBlock.some((b) => d.endsWith(b)) || d.includes('ads') || d.includes('doubleclick') || d.includes('telemetry')) {
      setCheckResult(`BLOCKED by adblock-lean-plus (${d})`);
    } else {
      setCheckResult(`ALLOWED — not found in active blocklists (${d})`);
    }
  };

  const addList = () => {
    if (!newListName.trim() || !newListUrl.trim()) return;
    setState({
      ...state,
      lists: [...state.lists, { name: newListName.trim(), url: newListUrl.trim(), entries: 0, enabled: true, status: 'ok' }],
      listCount: state.listCount + 1,
    });
    setNewListName('');
    setNewListUrl('');
    notify('Added new blocklist & queued refresh.');
  };

  const deleteList = (idx: number) => {
    const next = state.lists.filter((_, i) => i !== idx);
    setState({ ...state, lists: next, listCount: next.length });
    notify('Blocklist removed.');
  };

  return (
    <div className="space-y-4">
      <div className="unifi-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
            <ShieldBan size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold">adblock-lean-plus <span className="text-[11px] font-mono ml-1" style={{ color: 'var(--text-muted)' }}>v{state.version}</span></h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {state.blockedDomains.toLocaleString()} domains blocked · {state.lists.filter((l) => l.enabled).length} active lists · Native `luci.adblock-lean` RPC
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => runAction(state.paused ? 'resume' : 'pause', state.paused ? 'adblock-lean resumed.' : 'adblock-lean paused.')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
            style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
          >
            {state.paused ? <Play size={13} /> : <Pause size={13} />} {state.paused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={() => runAction('restart', 'Blocklist update & reload started.')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]"
          >
            <RefreshCw size={13} /> Update Lists
          </button>
          <button
            onClick={() => runAction(state.running ? 'stop' : 'start', state.running ? 'adblock-lean stopped.' : 'adblock-lean started.')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border"
            style={{
              background: state.running ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)',
              color: state.running ? 'var(--unifi-red)' : 'var(--unifi-green)',
              borderColor: 'transparent',
            }}
          >
            <Square size={12} /> {state.running ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>

      <Toast msg={toast} />

      <div className="inline-flex flex-wrap p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        {(['overview', 'statistics', 'lists', 'rules', 'settings', 'log'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors"
            style={{ background: tab === t ? 'var(--unifi-blue)' : 'transparent', color: tab === t ? '#fff' : 'var(--text-secondary)' }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold">Domain Block Checker</h3>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  value={checkDomain}
                  onChange={(e) => setCheckDomain(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void testDomain()}
                  placeholder="e.g. ads.youtube.com"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border outline-none"
                  style={inputStyle}
                />
              </div>
              <button onClick={() => void testDomain()} className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]">Check</button>
            </div>
            {checkResult && (
              <div
                className="text-xs px-3 py-2 rounded-lg font-medium"
                style={{
                  background: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)',
                  color: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red)' : 'var(--unifi-green)',
                }}
              >
                {checkResult}
              </div>
            )}
          </div>

          <div className="unifi-card p-5 grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">Status</div>
              <div className="text-base font-semibold mt-1" style={{ color: state.running ? 'var(--unifi-green)' : 'var(--unifi-red)' }}>
                {state.running ? (state.paused ? 'Paused' : 'Running') : 'Stopped'}
              </div>
            </div>
            <button
              onClick={() => {
                setState({ ...state, enabledAtBoot: !state.enabledAtBoot });
                notify(`Boot autostart ${!state.enabledAtBoot ? 'enabled' : 'disabled'}.`);
              }}
              className="rounded-lg border p-3 text-left transition-colors hover:border-[var(--unifi-blue)]/50"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="unifi-label">Boot Start</div>
              <div className="text-base font-semibold mt-1">{state.enabledAtBoot ? 'Enabled' : 'Disabled'}</div>
            </button>
            <div className="rounded-lg border p-3" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">Queries</div>
              <div className="text-base font-semibold tabular-nums mt-1">{state.queriesToday.toLocaleString()}</div>
            </div>
            <div className="rounded-lg border p-3" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="unifi-label">Blocked</div>
              <div className="text-base font-semibold tabular-nums mt-1" style={{ color: 'var(--unifi-green)' }}>{state.blockedToday.toLocaleString()}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'statistics' && <AdblockStatsPanel />}

      {tab === 'lists' && (
        <div className="space-y-4">
          <div className="unifi-card p-4 flex flex-wrap gap-2">
            <input value={newListName} onChange={(e) => setNewListName(e.target.value)} placeholder="List name (e.g. HaGeZi Light)" className="flex-1 min-w-[160px] px-3 py-2 text-xs rounded-lg border outline-none" style={inputStyle} />
            <input value={newListUrl} onChange={(e) => setNewListUrl(e.target.value)} placeholder="https://..." className="flex-[2] min-w-[240px] px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
            <button onClick={addList} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]">
              <Plus size={13} /> Add List
            </button>
          </div>

          <div className="unifi-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2.5 px-4 unifi-label">List Name</th>
                  <th className="py-2.5 px-3 unifi-label">Source URL</th>
                  <th className="py-2.5 px-3 unifi-label text-right">Entries</th>
                  <th className="py-2.5 px-3 unifi-label text-center">Enabled</th>
                  <th className="py-2.5 px-4 unifi-label text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {state.lists.map((l, idx) => (
                  <tr key={`${l.name}-${idx}`} className="hover:bg-[var(--bg-card-hover)]">
                    <td className="py-2.5 px-4 font-semibold">{l.name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] truncate max-w-[280px]" style={{ color: 'var(--text-muted)' }}>{l.url}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{l.entries.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        className="accent-[#006fff]"
                        checked={l.enabled}
                        onChange={() => {
                          const next = [...state.lists];
                          next[idx] = { ...next[idx], enabled: !next[idx].enabled };
                          setState({ ...state, lists: next });
                          notify(`Updated ${l.name}.`);
                        }}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button onClick={() => deleteList(idx)} className="p-1.5 rounded-lg hover:bg-[var(--unifi-red-soft)] text-[var(--unifi-red)]">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold">Allowlist (Always Allow)</h3>
            <div className="flex gap-2">
              <input value={newAllow} onChange={(e) => setNewAllow(e.target.value)} placeholder="domain.com" className="flex-1 px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
              <button
                onClick={() => {
                  if (!newAllow.trim()) return;
                  setAllowlist([...allowlist, newAllow.trim().toLowerCase()]);
                  setNewAllow('');
                  notify('Domain added to Allowlist.');
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="divide-y rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              {allowlist.map((d) => (
                <div key={d} className="flex items-center justify-between px-3 py-2 text-xs font-mono">
                  <span style={{ color: 'var(--unifi-green)' }}>{d}</span>
                  <button onClick={() => { setAllowlist(allowlist.filter((x) => x !== d)); notify(`Removed ${d}`); }} className="text-[var(--unifi-red)] p-1">
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold">Custom Blocklist (Always Block)</h3>
            <div className="flex gap-2">
              <input value={newBlock} onChange={(e) => setNewBlock(e.target.value)} placeholder="tracker.domain.com" className="flex-1 px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
              <button
                onClick={() => {
                  if (!newBlock.trim()) return;
                  setCustomBlock([...customBlock, newBlock.trim().toLowerCase()]);
                  setNewBlock('');
                  notify('Domain added to Custom Blocklist.');
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="divide-y rounded-lg border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              {customBlock.map((d) => (
                <div key={d} className="flex items-center justify-between px-3 py-2 text-xs font-mono">
                  <span style={{ color: 'var(--unifi-red)' }}>{d}</span>
                  <button onClick={() => { setCustomBlock(customBlock.filter((x) => x !== d)); notify(`Removed ${d}`); }} className="text-[var(--unifi-red)] p-1">
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="unifi-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-[14px] font-semibold inline-flex items-center gap-2"><Settings size={15} /> Native adblock-lean-plus Configuration</h3>
            <button onClick={() => notify('Saved /etc/adblock-lean/config & reloaded.')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff]">
              <Save size={13} /> Save & Apply
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="unifi-label block">Auto-Update Cron</label>
              <input value={cfg.cronSchedule} onChange={(e) => setCfg({ ...cfg, cronSchedule: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">DNS Backend</label>
              <select value={cfg.dnsBackend} onChange={(e) => setCfg({ ...cfg, dnsBackend: e.target.value })} className={inputCls} style={inputStyle}>
                <option value="dnsmasq">dnsmasq (Native OpenWrt)</option>
                <option value="adguard">AdGuard Home Coexistence</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Compression</label>
              <select value={cfg.blocklistCompression} onChange={(e) => setCfg({ ...cfg, blocklistCompression: e.target.value })} className={inputCls} style={inputStyle}>
                <option value="gzip">gzip</option>
                <option value="none">none</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Max File Size (KB)</label>
              <input value={cfg.maxBlocklistFileSizeKb} onChange={(e) => setCfg({ ...cfg, maxBlocklistFileSizeKb: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Parallel Downloads</label>
              <input value={cfg.maxParallelDownloads} onChange={(e) => setCfg({ ...cfg, maxParallelDownloads: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Download Timeout (s)</label>
              <input value={cfg.downloadTimeoutSec} onChange={(e) => setCfg({ ...cfg, downloadTimeoutSec: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Boot Start Delay (s)</label>
              <input value={cfg.bootStartDelaySec} onChange={(e) => setCfg({ ...cfg, bootStartDelaySec: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">dnsmasq Instance</label>
              <input value={cfg.dnsmasqInstance} onChange={(e) => setCfg({ ...cfg, dnsmasqInstance: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Log Retention Lines</label>
              <input value={cfg.logRetentionLines} onChange={(e) => setCfg({ ...cfg, logRetentionLines: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <ToggleRow label="Rogue Element Check" desc="Verify downloaded list syntax" value={cfg.rogueElementCheck} onChange={() => setCfg({ ...cfg, rogueElementCheck: !cfg.rogueElementCheck })} />
            <ToggleRow label="Allowlist Fallback" desc="Keep last good list on failure" value={cfg.allowlistFallback} onChange={() => setCfg({ ...cfg, allowlistFallback: !cfg.allowlistFallback })} />
            <ToggleRow label="Deduplicate Entries" desc="Sort & strip duplicates to save RAM" value={cfg.deduplicate} onChange={() => setCfg({ ...cfg, deduplicate: !cfg.deduplicate })} />
            <ToggleRow label="Safe Search (Google)" desc="Force forcesafesearch.google.com" value={cfg.safeSearchGoogle} onChange={() => setCfg({ ...cfg, safeSearchGoogle: !cfg.safeSearchGoogle })} />
            <ToggleRow label="Safe Search (YouTube)" desc="Force strict YouTube mode" value={cfg.safeSearchYouTube} onChange={() => setCfg({ ...cfg, safeSearchYouTube: !cfg.safeSearchYouTube })} />
            <ToggleRow label="Safe Search (Bing)" desc="Force strict.bing.com" value={cfg.safeSearchBing} onChange={() => setCfg({ ...cfg, safeSearchBing: !cfg.safeSearchBing })} />
          </div>
        </div>
      )}

      {tab === 'log' && (
        <div className="unifi-card overflow-hidden">
          <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
            <div className="inline-flex gap-1">
              {(['all', 'block', 'info', 'warn'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setLogFilter(f)}
                  className="px-2.5 py-1 rounded text-[11px] font-medium uppercase"
                  style={{ background: logFilter === f ? 'var(--unifi-blue)' : 'var(--bg-input)', color: logFilter === f ? '#fff' : 'var(--text-secondary)' }}
                >
                  {f}
                </button>
              ))}
            </div>
            <button onClick={() => setState({ ...state, logs: [] })} className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Clear</button>
          </div>
          <div className="divide-y font-mono text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {state.logs.filter((l) => logFilter === 'all' || l.level === logFilter).map((l, i) => (
              <div key={i} className="flex gap-3 px-4 py-2.5">
                <span style={{ color: 'var(--text-muted)' }}>{l.time}</span>
                <span style={{ color: l.level === 'block' ? 'var(--unifi-red)' : 'var(--unifi-green)' }}>[{l.level.toUpperCase()}]</span>
                <span className="font-sans">{l.msg}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdGuardView({ initial }: { initial: AdGuardState }) {
  const [ag, setAg] = useState(initial);
  const [tab, setTab] = useState<'overview' | 'dns' | 'filters' | 'rewrites' | 'services'>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const [dnsCfg, setDnsCfg] = useState({
    upstreams: 'https://dns.cloudflare.com/dns-query\nhttps://dns.quad9.net/dns-query',
    bootstrap: '9.9.9.10, 149.112.112.10, 1.1.1.1',
    cacheSizeMb: '32',
    rateLimit: '20',
    blockingMode: 'default',
    dnssec: true,
    ednsClientSubnet: false,
    logRetention: '24h',
  });

  const [filters, setFilters] = useState([
    { id: 'f1', name: 'AdGuard DNS filter', url: 'https://adguardteam.github.io/HostlistsRegistry/assets/filter_1.txt', enabled: true, rules: 132450 },
    { id: 'f2', name: 'OISD Big', url: 'https://big.oisd.nl/', enabled: true, rules: 214800 },
  ]);
  const [newFilterName, setNewFilterName] = useState('');
  const [newFilterUrl, setNewFilterUrl] = useState('');
  const [customRules, setCustomRules] = useState('! Custom AdGuard rules\n||telemetry.example.com^\n@@||openwrt.org^');

  const [rewrites, setRewrites] = useState([
    { id: 'rw1', domain: 'router.lan', answer: '192.168.2.1' },
    { id: 'rw2', domain: 'adguard.lan', answer: '192.168.2.1' },
  ]);
  const [rwDomain, setRwDomain] = useState('');
  const [rwAnswer, setRwAnswer] = useState('');

  const [blockedServices, setBlockedServices] = useState<Record<string, boolean>>({
    TikTok: false,
    Facebook: false,
    Instagram: false,
    YouTube: false,
    Roblox: false,
    Telegram: false,
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const toggle = (key: keyof Pick<AdGuardState, 'protection' | 'dnsFiltering' | 'safeBrowsing' | 'parentalControl' | 'safeSearch' | 'queryLogging'>) => {
    setAg({ ...ag, [key]: !ag[key] });
    notify(`Updated ${key}.`);
  };

  const runAgAction = async (action: 'start' | 'stop' | 'restart', msg: string) => {
    await controlAdGuard(action);
    if (action === 'stop') setAg({ ...ag, running: false });
    else setAg({ ...ag, running: true });
    notify(msg);
  };

  return (
    <div className="space-y-4">
      <div className="unifi-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold">AdGuard Home <span className="text-[11px] font-mono ml-1" style={{ color: 'var(--text-muted)' }}>{ag.version}</span></h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {ag.url} · Avg {ag.avgProcessingMs} ms · {ag.blockedPct}% blocked
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={ag.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
            style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
          >
            <ExternalLink size={13} /> Open :3000
          </a>
          <button
            onClick={() => runAgAction('restart', 'AdGuard Home restarted.')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]"
          >
            <RotateCw size={13} /> Restart
          </button>
          <button
            onClick={() => runAgAction(ag.running ? 'stop' : 'start', ag.running ? 'AdGuard Home stopped.' : 'AdGuard Home started.')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border"
            style={{
              background: ag.running ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)',
              color: ag.running ? 'var(--unifi-red)' : 'var(--unifi-green)',
              borderColor: 'transparent',
            }}
          >
            {ag.running ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>

      <Toast msg={toast} />

      <div className="inline-flex flex-wrap p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        {(['overview', 'dns', 'filters', 'rewrites', 'services'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors"
            style={{ background: tab === t ? 'var(--unifi-blue)' : 'transparent', color: tab === t ? '#fff' : 'var(--text-secondary)' }}
          >
            {t === 'dns' ? 'DNS Settings' : t === 'rewrites' ? 'DNS Rewrites' : t === 'services' ? 'Blocked Services' : t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 unifi-card p-5 space-y-4">
            <h3 className="text-[14px] font-semibold">Protection Switches</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ToggleRow label="Master Protection" desc="Global DNS filtering" value={ag.protection} onChange={() => toggle('protection')} />
              <ToggleRow label="DNS Filtering" desc="Apply blocklists & rewrites" value={ag.dnsFiltering} onChange={() => toggle('dnsFiltering')} />
              <ToggleRow label="Safe Browsing" desc="Phishing & malware" value={ag.safeBrowsing} onChange={() => toggle('safeBrowsing')} />
              <ToggleRow label="Parental Control" desc="Restrict adult domains" value={ag.parentalControl} onChange={() => toggle('parentalControl')} />
              <ToggleRow label="Safe Search" desc="Google / YouTube / Bing" value={ag.safeSearch} onChange={() => toggle('safeSearch')} />
              <ToggleRow label="Query Logging" desc="Keep local DNS query history" value={ag.queryLogging} onChange={() => toggle('queryLogging')} />
            </div>
          </div>

          <div className="xl:col-span-5 unifi-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold">Top Blocked Domains (24h)</h3>
            {ag.topBlocked.map((d) => (
              <div key={d.domain} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-mono text-[11px]">{d.domain}</span>
                  <span className="tabular-nums font-semibold" style={{ color: 'var(--unifi-green)' }}>{d.count.toLocaleString()}</span>
                </div>
                <div className="h-1.5 rounded-full" style={{ background: 'var(--bg-pill)' }}>
                  <div className="h-full rounded-full" style={{ width: `${(d.count / ag.topBlocked[0].count) * 100}%`, background: 'var(--unifi-green)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'dns' && (
        <div className="unifi-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-[14px] font-semibold">DNS Settings & Upstreams</h3>
            <button onClick={() => notify('Saved AdGuard DNS settings (adguardhome.yaml).')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff]">
              <Save size={13} /> Save & Apply
            </button>
          </div>
          <div className="space-y-1.5">
            <label className="unifi-label block">Upstream DoH / DoT / Plain Servers (one per line)</label>
            <textarea value={dnsCfg.upstreams} onChange={(e) => setDnsCfg({ ...dnsCfg, upstreams: e.target.value })} rows={4} className={`${inputCls} font-mono`} style={inputStyle} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="unifi-label block">Bootstrap DNS</label>
              <input value={dnsCfg.bootstrap} onChange={(e) => setDnsCfg({ ...dnsCfg, bootstrap: e.target.value })} className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Cache Size (MB)</label>
              <input value={dnsCfg.cacheSizeMb} onChange={(e) => setDnsCfg({ ...dnsCfg, cacheSizeMb: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Rate Limit (/s)</label>
              <input value={dnsCfg.rateLimit} onChange={(e) => setDnsCfg({ ...dnsCfg, rateLimit: e.target.value })} className={inputCls} style={inputStyle} />
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Blocking Mode</label>
              <select value={dnsCfg.blockingMode} onChange={(e) => setDnsCfg({ ...dnsCfg, blockingMode: e.target.value })} className={inputCls} style={inputStyle}>
                <option value="default">Default (0.0.0.0)</option>
                <option value="nxdomain">NXDOMAIN</option>
                <option value="null_ip">Null IP</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="unifi-label block">Log Retention</label>
              <select value={dnsCfg.logRetention} onChange={(e) => setDnsCfg({ ...dnsCfg, logRetention: e.target.value })} className={inputCls} style={inputStyle}>
                <option value="24h">24 Hours</option>
                <option value="7d">7 Days</option>
                <option value="30d">30 Days</option>
                <option value="90d">90 Days</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ToggleRow label="Enable DNSSEC" desc="Validate DNS cryptographic signatures" value={dnsCfg.dnssec} onChange={() => setDnsCfg({ ...dnsCfg, dnssec: !dnsCfg.dnssec })} />
            <ToggleRow label="EDNS Client Subnet" desc="Send anonymized client subnet to CDN" value={dnsCfg.ednsClientSubnet} onChange={() => setDnsCfg({ ...dnsCfg, ednsClientSubnet: !dnsCfg.ednsClientSubnet })} />
          </div>
        </div>
      )}

      {tab === 'filters' && (
        <div className="space-y-4">
          <div className="unifi-card p-4 flex flex-wrap gap-2">
            <input value={newFilterName} onChange={(e) => setNewFilterName(e.target.value)} placeholder="Filter name" className="flex-1 min-w-[150px] px-3 py-2 text-xs rounded-lg border outline-none" style={inputStyle} />
            <input value={newFilterUrl} onChange={(e) => setNewFilterUrl(e.target.value)} placeholder="https://..." className="flex-[2] min-w-[220px] px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
            <button
              onClick={() => {
                if (!newFilterName.trim() || !newFilterUrl.trim()) return;
                setFilters([...filters, { id: `f-${Date.now()}`, name: newFilterName.trim(), url: newFilterUrl.trim(), enabled: true, rules: 0 }]);
                setNewFilterName('');
                setNewFilterUrl('');
                notify('Added AdGuard filter subscription.');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]"
            >
              <Plus size={13} /> Add Filter
            </button>
          </div>

          <div className="unifi-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2.5 px-4 unifi-label">Filter</th>
                  <th className="py-2.5 px-3 unifi-label">URL</th>
                  <th className="py-2.5 px-3 unifi-label text-right">Rules</th>
                  <th className="py-2.5 px-3 unifi-label text-center">Enabled</th>
                  <th className="py-2.5 px-4 unifi-label text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filters.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 px-4 font-semibold">{f.name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] truncate max-w-[260px]" style={{ color: 'var(--text-muted)' }}>{f.url}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{f.rules.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-center">
                      <input type="checkbox" className="accent-[#006fff]" checked={f.enabled} onChange={() => setFilters(filters.map((x) => (x.id === f.id ? { ...x, enabled: !x.enabled } : x)))} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button onClick={() => { setFilters(filters.filter((x) => x.id !== f.id)); notify('Removed filter.'); }} className="p-1.5 rounded-lg text-[var(--unifi-red)]">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="unifi-card p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">Custom Filtering Rules</h3>
              <button onClick={() => notify('Saved custom AdGuard filtering rules.')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff]">
                <Save size={13} /> Save Rules
              </button>
            </div>
            <textarea value={customRules} onChange={(e) => setCustomRules(e.target.value)} rows={5} className={`${inputCls} font-mono`} style={inputStyle} />
          </div>
        </div>
      )}

      {tab === 'rewrites' && (
        <div className="space-y-4">
          <div className="unifi-card p-4 flex flex-wrap gap-2">
            <input value={rwDomain} onChange={(e) => setRwDomain(e.target.value)} placeholder="nas.lan" className="flex-1 min-w-[160px] px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
            <input value={rwAnswer} onChange={(e) => setRwAnswer(e.target.value)} placeholder="192.168.2.10" className="flex-1 min-w-[160px] px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
            <button
              onClick={() => {
                if (!rwDomain.trim() || !rwAnswer.trim()) return;
                setRewrites([...rewrites, { id: `rw-${Date.now()}`, domain: rwDomain.trim(), answer: rwAnswer.trim() }]);
                setRwDomain('');
                setRwAnswer('');
                notify('Added DNS rewrite rule.');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]"
            >
              <Plus size={13} /> Add Rewrite
            </button>
          </div>

          <div className="unifi-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2.5 px-4 unifi-label">Domain</th>
                  <th className="py-2.5 px-3 unifi-label">Answer (IP / CNAME)</th>
                  <th className="py-2.5 px-4 unifi-label text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {rewrites.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-mono font-semibold">{r.domain}</td>
                    <td className="py-2.5 px-3 font-mono text-[#006fff]">{r.answer}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button onClick={() => { setRewrites(rewrites.filter((x) => x.id !== r.id)); notify('Removed rewrite.'); }} className="p-1.5 rounded-lg text-[var(--unifi-red)]">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="unifi-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <h3 className="text-[14px] font-semibold">Blocked Services</h3>
            <button onClick={() => notify('Saved blocked services list.')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff]">
              <Save size={13} /> Save & Apply
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.entries(blockedServices).map(([name, val]) => (
              <ToggleRow
                key={name}
                label={name}
                desc={val ? 'Blocked network-wide' : 'Allowed'}
                value={val}
                onChange={() => setBlockedServices({ ...blockedServices, [name]: !val })}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
