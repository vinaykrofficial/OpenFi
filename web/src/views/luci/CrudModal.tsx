import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Save } from 'lucide-react';

export interface FieldDef {
  key: string;
  label: string;
  type?: 'text' | 'select' | 'checkbox' | 'password';
  options?: string[];
  placeholder?: string;
}

export function CrudModal({
  title,
  fields,
  initial,
  onSave,
  onClose,
}: {
  title: string;
  fields: FieldDef[];
  initial: Record<string, unknown>;
  onSave: (values: Record<string, unknown>) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Record<string, unknown>>(initial);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 sm:p-6" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden"
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)', background: 'var(--bg-panel)' }}>
          <h3 className="text-[14px] font-semibold tracking-[-0.01em]">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--bg-pill)] transition-colors" style={{ color: 'var(--text-muted)' }}>
            <X size={15} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave(form);
          }}
          className="p-5 space-y-3.5 max-h-[72vh] overflow-y-auto"
        >
          {fields.map((f) => (
            <div key={f.key} className="space-y-1.5">
              {f.type === 'checkbox' ? (
                <label className="flex items-center justify-between px-3 py-2.5 rounded-lg border cursor-pointer" style={{ background: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}>
                  <span className="text-xs font-medium">{f.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form[f.key])}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })}
                    className="accent-[#006fff]"
                  />
                </label>
              ) : f.type === 'select' ? (
                <>
                  <label className="unifi-label block">{f.label}</label>
                  <select
                    value={String(form[f.key] ?? '')}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  >
                    {(f.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <label className="unifi-label block">{f.label}</label>
                  <input
                    type={f.type || 'text'}
                    value={String(form[f.key] ?? '')}
                    placeholder={f.placeholder}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]"
                    style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
                  />
                </>
              )}
            </div>
          ))}

          <div className="pt-3.5 flex justify-end gap-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium border"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006fff] hover:bg-[#005ee0]"
            >
              <Save size={13} /> Save
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
