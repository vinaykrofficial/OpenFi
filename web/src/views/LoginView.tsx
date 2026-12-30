import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Sun, Moon, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import { OpenFiLogo } from '../components/OpenFiLogo';
import type { ThemeMode } from '../api/types';
import { detectMode } from '../api/client';
import { setUbusSession, ubusCall } from '../api/ubus';

export function LoginView({
  lanIp,
  model,
  theme,
  onThemeChange,
  onLoginSuccess,
}: {
  lanIp: string;
  model: string;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  onLoginSuccess: (username: string) => void;
}) {
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextTheme: Record<ThemeMode, ThemeMode> = { light: 'dark', dark: 'amoled', amoled: 'light' };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const mode = await detectMode();
      if (mode === 'live') {
        const res = await ubusCall<{ ubus_rpc_session?: string }>('session', 'login', {
          username: username.trim() || 'root',
          password,
        });
        if (!res?.ubus_rpc_session) {
          throw new Error('Invalid username or password.');
        }
        setUbusSession(res.ubus_rpc_session);
      } else {
        await new Promise((r) => setTimeout(r, 250));
      }
      onLoginSuccess(username.trim() || 'root');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-screen flex flex-col items-center justify-center p-4 relative overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      {/* UniFi OS style ambient radial glows */}
      <div
        className="pointer-events-none absolute -top-40 -left-40 w-[560px] h-[560px] rounded-full opacity-25 blur-[110px]"
        style={{ background: 'radial-gradient(circle, #006eff 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-44 -right-40 w-[620px] h-[620px] rounded-full opacity-20 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #44c6fd 0%, #a354e3 55%, transparent 75%)' }}
      />

      {/* Subtle masked dot grid */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(var(--dot-grid) 1.2px, transparent 1.2px)',
          backgroundSize: '26px 26px',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 65% at 50% 50%, #000 35%, transparent 100%)',
          maskImage: 'radial-gradient(ellipse 70% 65% at 50% 50%, #000 35%, transparent 100%)',
        }}
      />

      {/* Concentric UniFi signal rings behind card */}
      <svg
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[920px] h-[920px] opacity-[0.14]"
        viewBox="0 0 920 920"
        fill="none"
      >
        <circle cx="460" cy="460" r="210" stroke="var(--unifi-blue)" strokeWidth="1.2" />
        <circle cx="460" cy="460" r="300" stroke="var(--unifi-blue)" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="460" cy="460" r="395" stroke="var(--unifi-blue)" strokeWidth="0.9" />
      </svg>

      {/* Top-right theme switcher */}
      <button
        onClick={() => onThemeChange(nextTheme[theme])}
        title={`Theme: ${theme.toUpperCase()}`}
        className="absolute top-4 right-4 z-10 w-9 h-9 rounded-lg border flex items-center justify-center transition-colors hover:border-[var(--unifi-blue)]/50 backdrop-blur-md"
        style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
      >
        {theme === 'light' ? <Sun size={16} /> : theme === 'amoled' ? <Sparkles size={16} /> : <Moon size={16} />}
      </button>

      {/* Main Login Card */}
      <div
        className="unifi-card relative z-10 w-full max-w-[390px] p-7 space-y-6 backdrop-blur-md"
        style={{
          boxShadow: theme === 'light'
            ? '0 20px 60px rgba(0, 80, 216, 0.08), 0 1px 3px rgba(33, 35, 39, 0.06)'
            : '0 24px 64px rgba(0, 0, 0, 0.5), 0 0 1px rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* Brand */}
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="rounded-[12px]" style={{ boxShadow: '0 6px 20px rgba(0,110,255,0.28)' }}>
            <OpenFiLogo size={48} />
          </div>
          <div>
            <h1 className="text-[20px] font-semibold tracking-[-0.02em]">OpenFi</h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {model}
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              className="text-xs px-3 py-2 rounded-lg border font-medium"
              style={{ background: 'var(--unifi-red-soft)', color: 'var(--unifi-red)', borderColor: 'rgba(240,56,59,0.28)' }}
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="unifi-label block">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="root"
              className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label className="unifi-label block">Password</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Enter router password"
                className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border outline-none transition-colors focus:border-[var(--unifi-blue)]"
                style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded"
                style={{ color: 'var(--text-muted)' }}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-[#006fff] hover:bg-[#005ee0] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
            {!loading && <ArrowRight size={15} />}
          </button>
        </form>

        <div className="pt-3 border-t flex items-center justify-between text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={13} style={{ color: 'var(--unifi-green)' }} /> Local ubus auth
          </span>
          <a
            href="https://github.com/vinaykrofficial"
            target="_blank"
            rel="noreferrer"
            className="font-medium hover:underline"
            style={{ color: 'var(--unifi-blue)' }}
          >
            @vinaykrofficial
          </a>
        </div>
      </div>

      <p className="relative z-10 mt-5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
        <a href="https://github.com/vinaykrofficial/OpenFi" target="_blank" rel="noreferrer" className="hover:underline">
          github.com/vinaykrofficial/OpenFi
        </a>
      </p>
    </div>
  );
}
