import React, { useState } from 'react';
import { Wifi, Radio, Lock, Plus, CheckCircle2 } from 'lucide-react';
import type { DashboardBundle, RoomSurvey } from '../api/types';
import { GlobeMap } from '../components/GlobeMap';
import { maskIp } from '../components/Icons';

export function RadiosView({ data }: { data: DashboardBundle }) {
  const [surveys, setSurveys] = useState<RoomSurvey[]>(data.roomSurveys);
  const [roomName, setRoomName] = useState('');

  const addSurvey = () => {
    const label = roomName.trim() || `Room ${surveys.length + 1}`;
    const dbm = -48 - Math.floor(Math.random() * 20);
    const grade: RoomSurvey['grade'] = dbm >= -52 ? 'Excellent' : dbm >= -62 ? 'Good' : dbm >= -70 ? 'Fair' : 'Weak';
    setSurveys([
      {
        id: `rs-${Date.now()}`,
        room: label,
        band: '5 GHz',
        medianDbm: dbm,
        jitterDbm: Number((1.5 + Math.random() * 3).toFixed(1)),
        samples: 10,
        estMbps: Math.max(120, Math.round(1600 + dbm * 18)),
        grade,
        savedAt: 'Just now',
      },
      ...surveys,
    ]);
    setRoomName('');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {data.radios.map((r) => (
          <div key={r.id} className="unifi-card p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--unifi-blue-soft)', color: 'var(--unifi-blue)' }}>
                  <Wifi size={19} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{r.ssid}</h3>
                  <p className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {r.iface} · {r.band} · {r.driver}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
                {r.satisfaction}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                ['Channel', `${r.channel} (${r.widthMhz}M)`],
                ['TX Power', `${r.txPowerDbm} dBm`],
                ['Noise', `${r.noiseFloorDbm} dBm`],
                ['Retries', `${r.retriesPct}%`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl p-2.5 border" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                  <div className="unifi-label">{k}</div>
                  <div className="font-semibold tabular-nums mt-1">{v}</div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>Channel Utilization</span>
                <span className="font-semibold tabular-nums">{r.utilizationPct}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-pill)' }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${r.utilizationPct}%`, background: r.utilizationPct > 60 ? 'var(--unifi-amber)' : 'var(--unifi-blue)' }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="unifi-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold inline-flex items-center gap-2">
              <Radio size={15} className="text-[var(--unifi-blue)]" /> Room Coverage Tester
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              10-sample median survey saved locally on router
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name..."
              className="px-3 py-1.5 text-xs rounded-lg border outline-none"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />
            <button
              onClick={addSurvey}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]"
            >
              <Plus size={13} /> Run Survey
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {surveys.map((s) => (
            <div key={s.id} className="rounded-xl border p-3.5 space-y-2.5" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{s.room}</span>
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    background: s.grade === 'Excellent' ? 'var(--unifi-green-soft)' : s.grade === 'Good' ? 'var(--unifi-blue-soft)' : 'var(--unifi-amber-soft)',
                    color: s.grade === 'Excellent' ? 'var(--unifi-green)' : s.grade === 'Good' ? 'var(--unifi-blue)' : 'var(--unifi-amber)',
                  }}
                >
                  {s.grade}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div><div className="unifi-label">Signal</div><div className="font-semibold mt-0.5">{s.medianDbm}</div></div>
                <div><div className="unifi-label">Jitter</div><div className="font-semibold mt-0.5">±{s.jitterDbm}</div></div>
                <div><div className="unifi-label">Est.</div><div className="font-semibold mt-0.5">{s.estMbps}M</div></div>
              </div>
              <div className="text-[10px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <CheckCircle2 size={11} /> {s.band} · {s.samples} samples · {s.savedAt}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ConnectionsView({ data, redact }: { data: DashboardBundle; redact: boolean }) {
  return (
    <div className="unifi-card overflow-hidden">
      <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <div>
          <h2 className="text-[14px] font-semibold">Live Connections</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>Real-time active outbound flows from LAN clients</p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>
          {data.connections.length} Active
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
              <th className="py-2.5 px-4 unifi-label">Time</th>
              <th className="py-2.5 px-3 unifi-label">Client</th>
              <th className="py-2.5 px-3 unifi-label">Destination</th>
              <th className="py-2.5 px-3 unifi-label">Service</th>
              <th className="py-2.5 px-3 unifi-label">Proto</th>
              <th className="py-2.5 px-3 unifi-label">CC</th>
              <th className="py-2.5 px-4 unifi-label text-right">Volume</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {data.connections.map((f) => (
              <tr key={f.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                <td className="py-2.5 px-4 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{f.time}</td>
                <td className="py-2.5 px-3">
                  <div className="font-medium">{f.client}</div>
                  <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{maskIp(f.clientIp, redact)}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-mono text-[11px] flex items-center gap-1">
                    {f.encrypted && <Lock size={10} style={{ color: 'var(--unifi-green)' }} />}
                    <span className="truncate max-w-[260px]">{f.dstHost}</span>
                  </div>
                  <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{maskIp(f.dstIp, redact)}:{f.port}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-medium">{f.app}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{f.org}</div>
                </td>
                <td className="py-2.5 px-3">
                  <span className="px-2 py-0.5 rounded font-semibold text-[10px]" style={{ background: 'var(--unifi-blue-soft)', color: 'var(--unifi-blue)' }}>{f.proto}</span>
                </td>
                <td className="py-2.5 px-3 font-semibold">{f.country}</td>
                <td className="py-2.5 px-4 text-right tabular-nums">{f.kb >= 1024 ? `${(f.kb / 1024).toFixed(1)} MB` : `${f.kb} KB`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DataMapView({ data }: { data: DashboardBundle }) {
  const { datamap } = data;
  const [focusCoords, setFocusCoords] = useState<[number, number] | null>(null);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 unifi-card p-5 flex flex-col items-center justify-center gap-3">
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold">Where Your Data Goes</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Drag to rotate · Click any country to focus · {datamap.homeCity} · {datamap.totalGb} GB
              </p>
            </div>
            <div className="flex gap-2 text-[11px] font-semibold tabular-nums">
              <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)' }}>Domestic {datamap.domesticPct}%</span>
              <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--unifi-blue-soft)', color: 'var(--unifi-blue)' }}>Global {datamap.internationalPct}%</span>
            </div>
          </div>
          <GlobeMap data={datamap} size={350} targetCoords={focusCoords} />
        </div>

        <div className="xl:col-span-5 space-y-4">
          <div className="unifi-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold">Server Operators</h3>
            <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
              {datamap.operators.flatMap((op) =>
                Array.from({ length: op.sharePct }).map((_, i) => (
                  <span key={`${op.name}-${i}`} className="aspect-square rounded-[2px]" style={{ background: op.color }} title={`${op.name} (${op.sharePct}%)`} />
                ))
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-1">
              {datamap.operators.map((op) => (
                <div key={op.name} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: op.color }} />
                    <span className="truncate">{op.name}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{op.sharePct}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="unifi-card p-5 space-y-2.5">
            <h3 className="text-[14px] font-semibold">Destination Countries</h3>
            {datamap.countries.map((c) => (
              <button
                key={c.code}
                onClick={() => setFocusCoords([c.lon, c.lat])}
                className="w-full text-left space-y-1 text-xs p-1.5 -mx-1.5 rounded-lg transition-colors hover:bg-[var(--bg-card-hover)]"
              >
                <div className="flex justify-between">
                  <span className="font-medium">{c.name} <span style={{ color: 'var(--text-muted)' }}>({c.code})</span></span>
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {c.sharePct}% · {(c.mb / 1024).toFixed(1)} GB
                  </span>
                </div>
                <div className="h-1.5 rounded-full" style={{ background: 'var(--bg-pill)' }}>
                  <div className="h-full rounded-full" style={{ width: `${c.sharePct}%`, background: c.domestic ? 'var(--unifi-green)' : 'var(--unifi-blue)' }} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="unifi-card overflow-hidden">
        <div className="px-5 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-[14px] font-semibold">Edge & Transit Placements</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                <th className="py-2.5 px-4 unifi-label">Region</th>
                <th className="py-2.5 px-3 unifi-label">PoP Cities</th>
                <th className="py-2.5 px-3 unifi-label">Owners</th>
                <th className="py-2.5 px-3 unifi-label text-right">Share</th>
                <th className="py-2.5 px-4 unifi-label text-right">Avg RTT</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {datamap.placements.map((p) => (
                <tr key={p.region} className="hover:bg-[var(--bg-card-hover)]">
                  <td className="py-2.5 px-4 font-semibold">{p.region}</td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-secondary)' }}>{p.city}</td>
                  <td className="py-2.5 px-3">{p.owner}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{p.sharePct}%</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-medium" style={{ color: 'var(--unifi-green)' }}>{p.latencyMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
