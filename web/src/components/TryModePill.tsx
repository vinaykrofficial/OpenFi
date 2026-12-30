import React, { useEffect, useState } from 'react';
import { Timer, Check, Undo2 } from 'lucide-react';
import { ubusCall } from '../api/ubus';

/** Compact top-right 5-minute Try Mode countdown pill.
 *  Activates when `./try.json` exists on the router OR when `?try=1` is in the URL (for preview). */
export function TryModePill() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [kept, setKept] = useState(false);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('try') === '1') {
      setRemaining(300);
      return;
    }
    fetch('./try.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { try?: boolean; expiresAt?: number } | null) => {
        if (!alive || !d?.try || !d.expiresAt) return;
        const left = Math.max(0, d.expiresAt - Math.floor(Date.now() / 1000));
        if (left > 0) setRemaining(left);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (remaining === null || kept || remaining <= 0) return;
    const id = setInterval(() => {
      setRemaining((r) => (r !== null && r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [remaining, kept]);

  if (remaining === null) return null;

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const urgent = remaining <= 60;

  const handleKeep = async () => {
    try {
      await ubusCall('file', 'write', { path: '/tmp/openfi-keep', data: '1\n' });
    } catch {
      // preview mode
    }
    setKept(true);
    setTimeout(() => setRemaining(null), 1800);
  };

  const handleRevert = async () => {
    try {
      await ubusCall('file', 'exec', {
        command: '/bin/sh',
        params: ['-c', '/etc/init.d/unifi-lookout stop; /etc/init.d/unifi-lookout disable; rm -rf /www/openfi /usr/share/unifi-lookout /etc/init.d/unifi-lookout /etc/config/unifi-lookout /usr/libexec/rpcd/unifi-lookout /usr/sbin/openfi-collector /tmp/unifi-lookout /tmp/openfi-try-watchdog.sh; /etc/init.d/rpcd reload'],
      });
    } catch {
      // preview mode
    }
    window.location.href = '/';
  };

  if (kept) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
        style={{ background: 'var(--unifi-green-soft)', color: 'var(--unifi-green)', borderColor: 'rgba(56,204,101,0.35)' }}
      >
        <Check size={12} /> OpenFi Kept!
      </span>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[11px] font-semibold tabular-nums"
      style={{
        background: urgent ? 'var(--unifi-red-soft)' : 'var(--unifi-amber-soft)',
        color: urgent ? 'var(--unifi-red)' : 'var(--unifi-amber)',
        borderColor: urgent ? 'rgba(240,56,59,0.35)' : 'rgba(245,165,36,0.35)',
      }}
      title="Try Mode: OpenFi auto-removes and restores original UI when timer hits 00:00"
    >
      <Timer size={12} />
      <span>{mm}:{ss}</span>
      <button
        onClick={handleKeep}
        className="ml-0.5 px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[10px] hover:bg-emerald-600"
        title="Keep OpenFi permanently"
      >
        Keep
      </button>
      <button
        onClick={handleRevert}
        className="p-0.5 rounded hover:bg-black/10"
        title="Revert & remove now"
      >
        <Undo2 size={11} />
      </button>
    </div>
  );
}
