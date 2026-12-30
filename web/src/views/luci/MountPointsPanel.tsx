import React, { useState, useEffect } from 'react';
import { Pencil, Trash2, Plus, GripVertical } from 'lucide-react';
import { uciCommitAndApply, uciGet } from '../../api/uci';
import { detectMode } from '../../api/client';
import { CrudModal } from './CrudModal';

interface MountedFs {
  id: string;
  filesystem: string;
  mountPoint: string;
  available: string;
  used: string;
  canUnmount: boolean;
}

interface MountEntry {
  id: string;
  enabled: boolean;
  uuid: string;
  deviceLabel: string;
  mountPoint: string;
  filesystem: string;
  options: string;
}

interface SwapEntry {
  id: string;
  enabled: boolean;
  uuid: string;
  deviceLabel: string;
}

const INITIAL_MOUNTED: MountedFs[] = [
  { id: 'm1', filesystem: '/dev/root', mountPoint: '/rom', available: '0 B / 9.00 MiB', used: '100.00% (9.00 MiB)', canUnmount: false },
  { id: 'm2', filesystem: 'tmpfs', mountPoint: '/tmp', available: '211.55 MiB / 216.90 MiB', used: '2.47% (5.35 MiB)', canUnmount: false },
  { id: 'm3', filesystem: 'tmpfs', mountPoint: '/tmp/.ujail', available: '4.00 KiB / 4.00 KiB', used: '0.00% (0 B)', canUnmount: false },
  { id: 'm4', filesystem: '/dev/sda1', mountPoint: '/overlay', available: '22.28 GiB / 23.58 GiB', used: '0.37% (88.24 MiB)', canUnmount: false },
  { id: 'm5', filesystem: 'overlayfs:/overlay', mountPoint: '/', available: '22.28 GiB / 23.58 GiB', used: '0.37% (88.24 MiB)', canUnmount: false },
  { id: 'm6', filesystem: 'tmpfs', mountPoint: '/dev', available: '512.00 KiB / 512.00 KiB', used: '0.00% (0 B)', canUnmount: false },
];

const INITIAL_MOUNTS: MountEntry[] = [
  {
    id: 'mp1',
    enabled: true,
    uuid: '1c0fe3af-46eb-4715-b09e-66ce98058734',
    deviceLabel: '/dev/sda1, 24.00 GiB',
    mountPoint: '/overlay',
    filesystem: 'auto (ext4)',
    options: 'defaults',
  },
];

const INITIAL_SWAPS: SwapEntry[] = [
  {
    id: 'sw1',
    enabled: true,
    uuid: 'ce5f1827-85f3-4d79-be7b-b0184dd669a9',
    deviceLabel: '/dev/sda2, 4.65 GiB',
  },
];

export function MountPointsPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [globalCfg, setGlobalCfg] = useState({
    anonSwap: false,
    anonMount: false,
    autoSwap: true,
    autoMount: true,
    checkFs: true,
  });
  const [mounted, setMounted] = useState<MountedFs[]>(INITIAL_MOUNTED);
  const [mounts, setMounts] = useState<MountEntry[]>(INITIAL_MOUNTS);
  const [swaps, setSwaps] = useState<SwapEntry[]>(INITIAL_SWAPS);
  const [editMount, setEditMount] = useState<MountEntry | 'new' | null>(null);
  const [editSwap, setEditSwap] = useState<SwapEntry | 'new' | null>(null);

  useEffect(() => {
    let active = true;
    void detectMode().then((mode) => {
      if (!active || mode !== 'live') return;
      setMounted([]);
      setMounts([]);
      setSwaps([]);
      void uciGet('fstab').then((vals) => {
        if (!active || !vals) return;
        const loadedMounts: MountEntry[] = [];
        const loadedSwaps: SwapEntry[] = [];
        for (const [sec, opt] of Object.entries(vals)) {
          if (opt['.type'] === 'global') {
            setGlobalCfg({
              anonSwap: opt.anon_swap === '1' || opt.anon_swap === 1,
              anonMount: opt.anon_mount === '1' || opt.anon_mount === 1,
              autoSwap: opt.auto_swap !== '0' && opt.auto_swap !== 0,
              autoMount: opt.auto_mount !== '0' && opt.auto_mount !== 0,
              checkFs: opt.check_fs === '1' || opt.check_fs === 1,
            });
          } else if (opt['.type'] === 'mount') {
            loadedMounts.push({
              id: sec,
              enabled: opt.enabled !== '0' && opt.enabled !== 0,
              uuid: String(opt.uuid || ''),
              deviceLabel: String(opt.device || opt.label || ''),
              mountPoint: String(opt.target || ''),
              filesystem: String(opt.fstype || 'auto'),
              options: String(opt.options || 'defaults'),
            });
          } else if (opt['.type'] === 'swap') {
            loadedSwaps.push({
              id: sec,
              enabled: opt.enabled !== '0' && opt.enabled !== 0,
              uuid: String(opt.uuid || ''),
              deviceLabel: String(opt.device || opt.label || ''),
            });
          }
        }
        setMounts(loadedMounts);
        setSwaps(loadedSwaps);
      });
    });
    return () => { active = false; };
  }, []);

  const resetAll = () => {
    setGlobalCfg({ anonSwap: false, anonMount: false, autoSwap: true, autoMount: true, checkFs: true });
    setMounted(INITIAL_MOUNTED);
    setMounts(INITIAL_MOUNTS);
    setSwaps(INITIAL_SWAPS);
    onToast('Mount Points reset to last saved state.');
  };

  const saveApply = async (mode: 'apply' | 'save') => {
    if (mode === 'apply') {
      const ok = await uciCommitAndApply('fstab');
      onToast(ok ? "Saved & applied 'fstab' configuration via ubus UCI." : "Failed to apply 'fstab' configuration via ubus UCI.");
    } else {
      onToast("Staged 'fstab' changes (Save & Apply to commit).");
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="text-[16px] font-semibold">Mount Points</h2>
      </div>

      {/* Global Settings — exact 1:1 LuCI layout */}
      <section className="space-y-4">
        <h3 className="text-xs font-semibold">Global Settings</h3>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-y-4 gap-x-4 text-xs items-start">
          {/* Generate Config */}
          <div className="md:col-span-3 md:pt-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>Generate Config</div>
          <div className="md:col-span-9 space-y-1">
            <button
              onClick={() => onToast('Generated fstab defaults from currently attached filesystems & swap.')}
              className="px-3.5 py-1.5 rounded-[6px] border text-xs font-medium transition-colors hover:border-[var(--unifi-blue)]/50"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
            >
              Generate Config
            </button>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Find all currently attached filesystems and swap and replace configuration with defaults based on what was detected
            </p>
          </div>

          {/* Mount attached devices */}
          <div className="md:col-span-3 md:pt-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>Mount attached devices</div>
          <div className="md:col-span-9 space-y-1">
            <button
              onClick={() => onToast('Attempted to enable configured mount points for attached devices.')}
              className="px-3.5 py-1.5 rounded-[6px] border text-xs font-medium transition-colors hover:border-[var(--unifi-blue)]/50"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
            >
              Mount attached devices
            </button>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Attempt to enable configured mount points for attached devices
            </p>
          </div>

          {/* 5 Global Checkboxes */}
          {([
            ['anonSwap', 'Anonymous Swap', 'Mount swap not specifically configured'],
            ['anonMount', 'Anonymous Mount', 'Mount filesystems not specifically configured'],
            ['autoSwap', 'Automount Swap', 'Automatically mount swap on hotplug'],
            ['autoMount', 'Automount Filesystem', 'Automatically mount filesystems on hotplug'],
            ['checkFs', 'Check filesystems before mount', 'Automatically check filesystem for errors before mounting'],
          ] as const).map(([key, label, desc]) => (
            <React.Fragment key={key}>
              <div className="md:col-span-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{label}</div>
              <div className="md:col-span-9 space-y-1">
                <input
                  type="checkbox"
                  checked={globalCfg[key]}
                  onChange={(e) => setGlobalCfg({ ...globalCfg, [key]: e.target.checked })}
                  className="w-4 h-4 accent-[#38cc65] cursor-pointer"
                />
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{desc}</p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* Mounted file systems */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold">Mounted file systems</h3>
        <div className="overflow-x-auto rounded-[8px] border" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
                <th className="py-2.5 px-4 font-semibold">Filesystem</th>
                <th className="py-2.5 px-3 font-semibold">Mount Point</th>
                <th className="py-2.5 px-3 font-semibold">Available</th>
                <th className="py-2.5 px-3 font-semibold">Used</th>
                <th className="py-2.5 px-4 font-semibold text-right">Unmount</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {mounted.map((fs) => (
                <tr key={fs.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                  <td className="py-2.5 px-4 font-mono text-[11px]">{fs.filesystem}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{fs.mountPoint}</td>
                  <td className="py-2.5 px-3 tabular-nums text-[11px]">{fs.available}</td>
                  <td className="py-2.5 px-3 tabular-nums text-[11px]">{fs.used}</td>
                  <td className="py-2.5 px-4 text-right">
                    {fs.canUnmount ? (
                      <button
                        onClick={() => {
                          setMounted(mounted.filter((x) => x.id !== fs.id));
                          onToast(`Unmounted ${fs.mountPoint}`);
                        }}
                        className="px-2.5 py-1 rounded text-[11px] font-semibold"
                        style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)' }}
                      >
                        Unmount
                      </button>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mount Points CRUD */}
      <section className="rounded-[8px] border p-4 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
        <div>
          <h3 className="text-xs font-semibold">Mount Points</h3>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Mount Points define at which point a memory device will be attached to the filesystem
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                <th className="py-2 px-2 font-semibold w-16">Enabled</th>
                <th className="py-2 px-3 font-semibold">Device</th>
                <th className="py-2 px-3 font-semibold">Mount point</th>
                <th className="py-2 px-3 font-semibold">Filesystem</th>
                <th className="py-2 px-3 font-semibold">Mount options</th>
                <th className="py-2 px-2 text-right font-semibold w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {mounts.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-2">
                    <input
                      type="checkbox"
                      checked={m.enabled}
                      onChange={() => setMounts(mounts.map((x) => (x.id === m.id ? { ...x, enabled: !x.enabled } : x)))}
                      className="w-4 h-4 accent-[#38cc65] cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    UUID: {m.uuid} ({m.deviceLabel})
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{m.mountPoint}</td>
                  <td className="py-2.5 px-3 text-[11px]">{m.filesystem}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{m.options}</td>
                  <td className="py-2.5 px-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="p-1 cursor-grab" style={{ color: 'var(--text-muted)' }} title="Reorder">
                        <GripVertical size={13} />
                      </span>
                      <button
                        onClick={() => setEditMount(m)}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:border-[var(--unifi-blue)]/60"
                        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                      >
                        <Pencil size={11} className="inline mr-1" /> Edit
                      </button>
                      <button
                        onClick={() => {
                          setMounts(mounts.filter((x) => x.id !== m.id));
                          onToast(`Deleted mount point ${m.mountPoint}`);
                        }}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium"
                        style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)', borderColor: 'rgba(240,56,59,0.28)' }}
                      >
                        <Trash2 size={11} className="inline mr-1" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          onClick={() => setEditMount('new')}
          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
          style={{ color: 'var(--unifi-green)' }}
        >
          <Plus size={13} /> Add
        </button>
      </section>

      {/* SWAP CRUD */}
      <section className="rounded-[8px] border p-4 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
        <div>
          <h3 className="text-xs font-semibold">SWAP</h3>
          <p className="text-[11px] mt-0.5 max-w-3xl" style={{ color: 'var(--text-muted)' }}>
            If your physical memory is insufficient unused data can be temporarily swapped to a swap-device resulting in a higher amount of usable RAM. Be aware that swapping data is a very slow process as the swap-device cannot be accessed with the high datarates of the RAM.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                <th className="py-2 px-2 font-semibold w-16">Enabled</th>
                <th className="py-2 px-3 font-semibold">Device</th>
                <th className="py-2 px-2 text-right font-semibold w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {swaps.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-2">
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      onChange={() => setSwaps(swaps.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
                      className="w-4 h-4 accent-[#38cc65] cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    UUID: {s.uuid} ({s.deviceLabel})
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="p-1 cursor-grab" style={{ color: 'var(--text-muted)' }} title="Reorder">
                        <GripVertical size={13} />
                      </span>
                      <button
                        onClick={() => setEditSwap(s)}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium hover:border-[var(--unifi-blue)]/60"
                        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                      >
                        <Pencil size={11} className="inline mr-1" /> Edit
                      </button>
                      <button
                        onClick={() => {
                          setSwaps(swaps.filter((x) => x.id !== s.id));
                          onToast(`Deleted swap device ${s.deviceLabel}`);
                        }}
                        className="px-2.5 py-1 rounded-[5px] border text-[11px] font-medium"
                        style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)', borderColor: 'rgba(240,56,59,0.28)' }}
                      >
                        <Trash2 size={11} className="inline mr-1" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          onClick={() => setEditSwap('new')}
          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
          style={{ color: 'var(--unifi-green)' }}
        >
          <Plus size={13} /> Add
        </button>
      </section>

      {/* Bottom LuCI Save & Apply / Save / Reset action bar */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={() => void saveApply('apply')}
          className="px-4 py-1.5 rounded-[6px] text-xs font-semibold text-white"
          style={{ background: '#38cc65' }}
        >
          Save &amp; Apply
        </button>
        <button
          onClick={() => void saveApply('save')}
          className="px-4 py-1.5 rounded-[6px] border text-xs font-medium"
          style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
        >
          Save
        </button>
        <button
          onClick={resetAll}
          className="px-4 py-1.5 rounded-[6px] border text-xs font-medium"
          style={{ background: 'var(--bg-input)', borderColor: 'var(--border)' }}
        >
          Reset
        </button>
      </div>

      {/* Modals */}
      {editMount && (
        <CrudModal
          title={editMount === 'new' ? 'Add Mount Point' : 'Edit Mount Point'}
          fields={[
            { key: 'enabled', label: 'Enable this mount', type: 'checkbox' },
            { key: 'uuid', label: 'UUID', placeholder: '1c0fe3af-46eb-4715-b09e-66ce98058734' },
            { key: 'deviceLabel', label: 'Device & Size', placeholder: '/dev/sda1, 24.00 GiB' },
            { key: 'mountPoint', label: 'Mount point', placeholder: '/mnt/usb' },
            { key: 'filesystem', label: 'Filesystem', type: 'select', options: ['auto (ext4)', 'ext4', 'f2fs', 'btrfs', 'vfat', 'exfat', 'ntfs'] },
            { key: 'options', label: 'Mount options', placeholder: 'defaults,noatime' },
          ]}
          initial={editMount === 'new' ? { enabled: true, uuid: '', deviceLabel: '/dev/sdb1', mountPoint: '/mnt/usb', filesystem: 'auto (ext4)', options: 'defaults' } : { ...editMount }}
          onSave={(vals) => {
            if (editMount === 'new') {
              setMounts([...mounts, { id: `mp-${Date.now()}`, ...(vals as Omit<MountEntry, 'id'>) }]);
              onToast('Added new Mount Point.');
            } else {
              setMounts(mounts.map((x) => (x.id === editMount.id ? { ...x, ...(vals as Partial<MountEntry>) } : x)));
              onToast('Updated Mount Point.');
            }
            setEditMount(null);
          }}
          onClose={() => setEditMount(null)}
        />
      )}

      {editSwap && (
        <CrudModal
          title={editSwap === 'new' ? 'Add SWAP Device' : 'Edit SWAP Device'}
          fields={[
            { key: 'enabled', label: 'Enable this swap', type: 'checkbox' },
            { key: 'uuid', label: 'UUID', placeholder: 'ce5f1827-85f3-4d79-be7b-b0184dd669a9' },
            { key: 'deviceLabel', label: 'Device & Size', placeholder: '/dev/sda2, 4.65 GiB' },
          ]}
          initial={editSwap === 'new' ? { enabled: true, uuid: '', deviceLabel: '/dev/sdb2' } : { ...editSwap }}
          onSave={(vals) => {
            if (editSwap === 'new') {
              setSwaps([...swaps, { id: `sw-${Date.now()}`, ...(vals as Omit<SwapEntry, 'id'>) }]);
              onToast('Added new SWAP device.');
            } else {
              setSwaps(swaps.map((x) => (x.id === editSwap.id ? { ...x, ...(vals as Partial<SwapEntry>) } : x)));
              onToast('Updated SWAP device.');
            }
            setEditSwap(null);
          }}
          onClose={() => setEditSwap(null)}
        />
      )}
    </div>
  );
}
