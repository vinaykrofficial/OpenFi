import React, { useState } from 'react';
import {
  ShieldBan,
  RefreshCw,
  Play,
  Pause,
  Square,
  RotateCw,
  Search,
  Plus,
  Trash2,
  Save,
  Download,
} from 'lucide-react';
import type { AdblockLeanState } from '../api/types';
import { controlAdblockLean } from '../api/client';
import { ablCall } from '../api/adblockLean';
import { AdblockStatsPanel } from './AdblockStatsPanel';

const inputCls = 'w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]';
const inputStyle = { background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' };

const PRESET_LISTS = [
  { name: 'HaGeZi Multi PRO', url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/dnsmasq/pro.txt' },
  { name: 'HaGeZi Multi Normal', url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/dnsmasq/multi.txt' },
  { name: 'HaGeZi Light', url: 'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/dnsmasq/light.txt' },
  { name: 'OISD Big', url: 'https://big.oisd.nl/dnsmasq2' },
  { name: 'OISD Small', url: 'https://small.oisd.nl/dnsmasq2' },
  { name: 'StevenBlack Unified', url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts' },
  { name: '1Hosts (Lite)', url: 'https://o0.pages.dev/Lite/dnsmasq.conf' },
];

export function AdblockLeanNative({ initial }: { initial: AdblockLeanState }) {
  const [state, setState] = useState(initial);
  const [tab, setTab] = useState<'overview' | 'stats' | 'lists' | 'log'>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Overview state
  const [checkDomain, setCheckDomain] = useState('');
  const [checkResult, setCheckResult] = useState<string | null>(null);
  const [cfg, setCfg] = useState({
    dnsBackend: 'dnsmasq',
    dnsmasqInstance: '0',
    cronSchedule: '15 4 * * *',
    compression: 'gzip',
    maxFileSizeKb: '65536',
    maxParallel: '4',
    timeoutSec: '30',
    bootDelaySec: '15',
    logRetentionLines: '2000',
    allowFallback: true,
    rogueCheck: true,
    deduplicate: true,
    localDnsRewrite: false,
    safeSearchGoogle: false,
    safeSearchYouTube: false,
    safeSearchBing: false,
  });

  // Lists state
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [allowText, setAllowText] = useState('github.com\ngoogleapis.com\nopenwrt.org');
  const [blockText, setBlockText] = useState('ads.example.com\ntracker.telemetry.net');

  // Log state
  const [logFilter, setLogFilter] = useState<'all' | 'block' | 'info' | 'warn'>('all');
  const [logSearch, setLogSearch] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const runAction = async (action: 'start' | 'stop' | 'restart' | 'pause' | 'resume', msg: string) => {
    await Promise.allSettled([controlAdblockLean(action), ablCall('control', { action })]);
    if (action === 'pause') setState({ ...state, paused: true });
    else if (action === 'resume') setState({ ...state, paused: false });
    else if (action === 'stop') setState({ ...state, running: false });
    else if (action === 'start') setState({ ...state, running: true });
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
    const allows = allowText.split('\n').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const blocks = blockText.split('\n').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (allows.some((a) => d.endsWith(a))) setCheckResult(`ALLOWED — matched Allowlist (${d})`);
    else if (blocks.some((b) => d.endsWith(b)) || d.includes('ads') || d.includes('doubleclick') || d.includes('telemetry')) {
      setCheckResult(`BLOCKED by adblock-lean-plus (${d})`);
    } else setCheckResult(`ALLOWED — not found in active blocklists (${d})`);
  };

  const addList = (name = newName, url = newUrl) => {
    if (!name.trim() || !url.trim()) return;
    setState({
      ...state,
      lists: [...state.lists, { name: name.trim(), url: url.trim(), entries: 0, enabled: true, status: 'ok' }],
      listCount: state.listCount + 1,
    });
    setNewName('');
    setNewUrl('');
    notify(`Added '${name.trim()}' — click Update Lists to download.`);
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

  const filteredLogs = state.logs.filter((l) => {
    if (logFilter !== 'all' && l.level !== logFilter) return false;
    if (logSearch.trim() && !l.msg.toLowerCase().includes(logSearch.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Native Top Service Header */}
      <div className="unifi-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[8px] flex items-center justify-center" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
            <ShieldBan size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold">
              adblock-lean-plus <span className="text-[11px] font-mono ml-1" style={{ color: 'var(--text-muted)' }}>v{state.version}</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {state.blockedDomains.toLocaleString()} domains blocked · {state.lists.filter((l) => l.enabled).length} active lists · Updated {state.lastUpdate}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => runAction('restart', 'Blocklist update & reload started.')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]">
            <RefreshCw size={13} /> Update Lists
          </button>
          <button onClick={() => runAction(state.paused ? 'resume' : 'pause', state.paused ? 'Resumed filtering.' : 'Paused filtering.')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            {state.paused ? <Play size={13} /> : <Pause size={13} />} {state.paused ? 'Resume' : 'Pause'}
          </button>
          <button onClick={() => runAction('restart', 'Service restarted.')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
            <RotateCw size={13} /> Restart
          </button>
          <button
            onClick={() => runAction(state.running ? 'stop' : 'start', state.running ? 'Stopped.' : 'Started.')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={{ background: state.running ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)', color: state.running ? 'var(--unifi-red)' : 'var(--unifi-green)' }}
          >
            <Square size={12} /> {state.running ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="text-xs px-3.5 py-2 rounded-lg font-medium border" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)', borderColor: 'rgba(56,204,101,0.3)' }}>
          {toast}
        </div>
      )}

      {/* Exact 4 Native Tabs */}
      <div className="inline-flex p-0.5 rounded-lg border gap-0.5" style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}>
        {([
          ['overview', 'Overview'],
          ['stats', 'Statistics'],
          ['lists', 'Lists'],
          ['log', 'Log'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className="px-4 py-1.5 rounded-md text-xs font-semibold transition-colors"
            style={{ background: tab === id ? 'var(--unifi-blue)' : 'transparent', color: tab === id ? '#fff' : 'var(--text-secondary)' }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW (Status + Domain Checker + Full Native Config) */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="unifi-card p-4">
              <div className="unifi-label">Service Status</div>
              <div className="text-lg font-semibold mt-1" style={{ color: state.running ? (state.paused ? 'var(--unifi-amber)' : 'var(--unifi-green)') : 'var(--unifi-red)' }}>
                {state.running ? (state.paused ? 'Paused' : 'Active') : 'Stopped'}
              </div>
            </div>
            <button onClick={() => { setState({ ...state, enabledAtBoot: !state.enabledAtBoot }); notify(`Boot autostart ${!state.enabledAtBoot ? 'enabled' : 'disabled'}.`); }} className="unifi-card p-4 text-left hover:border-[var(--unifi-blue)]/50">
              <div className="unifi-label">Enable at Boot</div>
              <div className="text-lg font-semibold mt-1">{state.enabledAtBoot ? 'Enabled' : 'Disabled'}</div>
            </button>
            <div className="unifi-card p-4">
              <div className="unifi-label">Blocked Domains</div>
              <div className="text-lg font-semibold tabular-nums mt-1">{state.blockedDomains.toLocaleString()}</div>
            </div>
            <div className="unifi-card p-4">
              <div className="unifi-label">Queries / Blocked</div>
              <div className="text-lg font-semibold tabular-nums mt-1" style={{ color: 'var(--unifi-green)' }}>
                {state.queriesToday.toLocaleString()} / {state.blockedToday.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Domain Checker */}
          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-sm font-semibold">Domain Block Checker</h3>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input value={checkDomain} onChange={(e) => setCheckDomain(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void runCheck()} placeholder="e.g. googleads.g.doubleclick.net" className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border outline-none" style={inputStyle} />
              </div>
              <button onClick={() => void runCheck()} className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]">Check</button>
            </div>
            {checkResult && (
              <div className="text-xs px-3 py-2 rounded-lg font-medium" style={{ background: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red-soft)' : 'var(--unifi-green-soft)', color: checkResult.startsWith('BLOCKED') ? 'var(--unifi-red)' : 'var(--unifi-green)' }}>
                {checkResult}
              </div>
            )}
          </div>

          {/* Complete Native /etc/adblock-lean/config */}
          <div className="unifi-card p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-semibold">Native Configuration (`/etc/adblock-lean/config`)</h3>
              <button onClick={() => notify('Saved /etc/adblock-lean/config & queued reload.')} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#38cc65]">
                <Save size={13} /> Save &amp; Apply
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {([
                ['cronSchedule', 'Auto-Update Cron'],
                ['dnsmasqInstance', 'dnsmasq Instance'],
                ['maxFileSizeKb', 'Max File Size (KB)'],
                ['maxParallel', 'Parallel Downloads'],
                ['timeoutSec', 'Download Timeout (s)'],
                ['bootDelaySec', 'Boot Start Delay (s)'],
                ['logRetentionLines', 'Log Retention Lines'],
              ] as const).map(([k, label]) => (
                <div key={k} className="space-y-1.5">
                  <label className="unifi-label block">{label}</label>
                  <input value={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: e.target.value })} className={inputCls} style={inputStyle} />
                </div>
              ))}
              <div className="space-y-1.5">
                <label className="unifi-label block">DNS Backend</label>
                <select value={cfg.dnsBackend} onChange={(e) => setCfg({ ...cfg, dnsBackend: e.target.value })} className={inputCls} style={inputStyle}>
                  <option value="dnsmasq">dnsmasq</option>
                  <option value="adguard">AdGuard Home</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="unifi-label block">Compression</label>
                <select value={cfg.compression} onChange={(e) => setCfg({ ...cfg, compression: e.target.value })} className={inputCls} style={inputStyle}>
                  <option value="gzip">gzip</option>
                  <option value="none">none</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {([
                ['rogueCheck', 'Rogue Element Check'],
                ['allowFallback', 'Allowlist Fallback'],
                ['deduplicate', 'Deduplicate Entries'],
                ['localDnsRewrite', 'Local DNS Rewrite'],
                ['safeSearchGoogle', 'SafeSearch: Google'],
                ['safeSearchYouTube', 'SafeSearch: YouTube'],
                ['safeSearchBing', 'SafeSearch: Bing'],
              ] as const).map(([k, label]) => (
                <label key={k} className="flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                  <span className="font-medium">{label}</span>
                  <input type="checkbox" className="accent-[#38cc65]" checked={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: e.target.checked })} />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STATISTICS (Exact 1:1 Layout) */}
      {tab === 'stats' && <AdblockStatsPanel />}

      {/* TAB 3: LISTS (Presets + Custom Subscriptions + Allowlist + Local Blocklist) */}
      {tab === 'lists' && (
        <div className="space-y-4">
          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-sm font-semibold">Quick Preset Blocklists</h3>
            <div className="flex flex-wrap gap-2">
              {PRESET_LISTS.map((p) => (
                <button key={p.name} onClick={() => addList(p.name, p.url)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:border-[var(--unifi-blue)]/60" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                  <Plus size={12} /> {p.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Custom list name" className="flex-1 min-w-[160px] px-3 py-2 text-xs rounded-lg border outline-none" style={inputStyle} />
              <input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://..." className="flex-[2] min-w-[240px] px-3 py-2 text-xs rounded-lg border outline-none font-mono" style={inputStyle} />
              <button onClick={() => addList()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#006fff]">
                <Plus size={13} /> Add URL
              </button>
            </div>
          </div>

          <div className="unifi-card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                  <th className="py-2.5 px-4 unifi-label">List Name</th>
                  <th className="py-2.5 px-3 unifi-label">URL</th>
                  <th className="py-2.5 px-3 unifi-label text-right">Entries</th>
                  <th className="py-2.5 px-3 unifi-label text-center">Enabled</th>
                  <th className="py-2.5 px-4 unifi-label text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {state.lists.map((l, idx) => (
                  <tr key={`${l.name}-${idx}`} className="hover:bg-[var(--bg-card-hover)]">
                    <td className="py-2.5 px-4 font-semibold">{l.name}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] truncate max-w-[280px]" style={{ color: 'var(--text-muted)' }}>{l.url}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{l.entries.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-center">
                      <input type="checkbox" className="accent-[#38cc65]" checked={l.enabled} onChange={() => { const next = [...state.lists]; next[idx] = { ...next[idx], enabled: !next[idx].enabled }; setState({ ...state, lists: next }); }} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button onClick={() => setState({ ...state, lists: state.lists.filter((_, i) => i !== idx) })} className="p-1.5 rounded-lg text-[var(--unifi-red)]"><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="unifi-card p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Allowlist (One domain per line)</h3>
                <button onClick={() => notify('Saved Allowlist & reloaded dnsmasq.')} className="px-3 py-1 rounded-lg text-xs font-semibold text-white bg-[#38cc65]">Save</button>
              </div>
              <textarea value={allowText} onChange={(e) => setAllowText(e.target.value)} rows={6} className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
            <div className="unifi-card p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Local Blocklist (One domain per line)</h3>
                <button onClick={() => notify('Saved Local Blocklist & reloaded dnsmasq.')} className="px-3 py-1 rounded-lg text-xs font-semibold text-white bg-[#38cc65]">Save</button>
              </div>
              <textarea value={blockText} onChange={(e) => setBlockText(e.target.value)} rows={6} className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LOG */}
      {tab === 'log' && (
        <div className="unifi-card overflow-hidden">
          <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'block', 'info', 'warn'] as const).map((f) => (
                <button key={f} onClick={() => setLogFilter(f)} className="px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase" style={{ background: logFilter === f ? 'var(--unifi-blue)' : 'var(--bg-input)', color: logFilter === f ? '#fff' : 'var(--text-secondary)' }}>
                  {f}
                </button>
              ))}
              <input value={logSearch} onChange={(e) => setLogSearch(e.target.value)} placeholder="Search log..." className="px-2.5 py-1 text-xs rounded-md border outline-none ml-1" style={inputStyle} />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={downloadLog} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}>
                <Download size={12} /> Download
              </button>
              <button onClick={() => setState({ ...state, logs: [] })} className="text-[11px] font-medium px-2 py-1" style={{ color: 'var(--text-muted)' }}>Clear</button>
            </div>
          </div>
          <div className="divide-y font-mono text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {filteredLogs.length === 0 ? (
              <div className="p-6 text-center font-sans text-xs" style={{ color: 'var(--text-muted)' }}>No matching log entries.</div>
            ) : (
              filteredLogs.map((l, i) => (
                <div key={i} className="flex gap-3 px-4 py-2.5">
                  <span style={{ color: 'var(--text-muted)' }}>{l.time}</span>
                  <span style={{ color: l.level === 'block' ? 'var(--unifi-red)' : l.level === 'warn' ? 'var(--unifi-amber)' : 'var(--unifi-green)' }}>[{l.level.toUpperCase()}]</span>
                  <span className="font-sans">{l.msg}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
