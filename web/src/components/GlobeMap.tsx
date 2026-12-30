import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DataMapSnapshot } from '../api/types';
import { ND_WORLD } from './worldData';

const RAD = Math.PI / 180;

function slerp(a: [number, number], b: [number, number], t: number): [number, number, number] {
  const vec = (q: [number, number]) => [
    Math.cos(q[1] * RAD) * Math.cos(q[0] * RAD),
    Math.cos(q[1] * RAD) * Math.sin(q[0] * RAD),
    Math.sin(q[1] * RAD),
  ];
  const A = vec(a);
  const B = vec(b);
  const dot = Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]));
  const d = Math.acos(dot);
  const s = Math.sin(d) || 1;
  const k1 = Math.sin((1 - t) * d) / s;
  const k2 = Math.sin(t * d) / s;
  const P = [k1 * A[0] + k2 * B[0], k1 * A[1] + k2 * B[1], k1 * A[2] + k2 * B[2]];
  return [Math.atan2(P[1], P[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, P[2]))) / RAD, d];
}

/** Native HiDPI Canvas 3D dotted globe using Natural Earth 110m (public domain). */
export function GlobeMap({
  data,
  size = 340,
  compact = false,
  targetCoords,
}: {
  data: DataMapSnapshot;
  size?: number;
  compact?: boolean;
  targetCoords?: [number, number] | null; // [lon, lat]
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rot, setRot] = useState({ lam: data.homeLon, phi: 18 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  // Precompute evenly spaced land dots once from Natural Earth 110m bitmap
  const landDots = useMemo(() => {
    const out: [number, number, number][] = [];
    ND_WORLD.rows.forEach((row, ri) => {
      const lat = ND_WORLD.lat0 - ri * ND_WORLD.step;
      const bits = [...row].map((h) => parseInt(h, 16).toString(2).padStart(4, '0')).join('');
      const dl = ND_WORLD.step / Math.max(0.2, Math.cos(lat * RAD));
      const sp = Math.sin(lat * RAD);
      const cp = Math.cos(lat * RAD);
      for (let lon = -180 + dl / 2; lon < 180; lon += dl) {
        const i = Math.floor((lon + 180) / ND_WORLD.step);
        if (bits[i] === '1') {
          out.push([lon * RAD, sp, cp]);
        }
      }
    });
    return out;
  }, []);

  // Smoothly turn to selected country
  useEffect(() => {
    if (!targetCoords) return;
    const [tLon, tLat] = targetCoords;
    const l0 = rot.lam;
    const p0 = rot.phi;
    const dl = ((tLon - l0 + 540) % 360) - 180;
    const dp = Math.max(-35, Math.min(45, tLat * 0.7)) - p0;
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 650);
      const ease = 1 - Math.pow(1 - k, 3);
      setRot({ lam: l0 + dl * ease, phi: p0 + dp * ease });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetCoords?.[0], targetCoords?.[1]]);

  // Draw HiDPI globe
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      cv.width = size * dpr;
      cv.height = size * dpr;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const styles = getComputedStyle(document.documentElement);
      const theme = document.documentElement.getAttribute('data-theme') || 'light';
      const isLight = theme === 'light';
      const sea1 = isLight ? '#eef3f9' : theme === 'amoled' ? '#090c12' : '#1b2029';
      const sea2 = isLight ? '#dde6f2' : theme === 'amoled' ? '#04060a' : '#13161b';
      const landColor = isLight ? '#64748b' : '#8da2be';
      const borderColor = styles.getPropertyValue('--border').trim() || '#34383d';
      const blue = styles.getPropertyValue('--unifi-blue').trim() || '#006eff';
      const green = styles.getPropertyValue('--unifi-green').trim() || '#38cc65';
      const textPrimary = styles.getPropertyValue('--text-primary').trim() || '#212327';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const R = size * 0.44;

      // Ocean sphere gradient
      const grad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      grad.addColorStop(0, sea1);
      grad.addColorStop(1, sea2);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      const l0 = rot.lam * RAD;
      const f0 = rot.phi * RAD;
      const sf = Math.sin(f0);
      const cf = Math.cos(f0);
      const dotBase = Math.max(0.95, R * ND_WORLD.step * RAD * 0.27);

      // Resampled Natural Earth 110m land dots
      ctx.fillStyle = landColor;
      for (let i = 0; i < landDots.length; i++) {
        const [lon, sp, cp] = landDots[i];
        const l = lon - l0;
        const Z = sf * sp + cf * cp * Math.cos(l);
        if (Z <= 0) continue;
        const X = cp * Math.sin(l);
        const Y = cf * sp - sf * cp * Math.cos(l);
        ctx.globalAlpha = 0.2 + 0.72 * Z;
        ctx.beginPath();
        ctx.arc(cx + R * X, cy - R * Y, dotBase * (0.55 + 0.45 * Z), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const proj = (lon: number, lat: number, h = 1): [number, number, number] => {
        const l = lon * RAD - l0;
        const p = lat * RAD;
        const cp = Math.cos(p);
        const sp = Math.sin(p);
        const X = cp * Math.sin(l);
        const Y = cf * sp - sf * cp * Math.cos(l);
        const Z = sf * sp + cf * cp * Math.cos(l);
        return [cx + R * h * X, cy - R * h * Y, Z];
      };

      const home: [number, number] = ND_WORLD.c.IN || [data.homeLon, data.homeLat];
      const homeP = proj(home[0], home[1]);

      // Spherical arcs from home to destinations
      if (homeP[2] > 0.05) {
        ctx.strokeStyle = blue;
        ctx.lineCap = 'round';
        data.countries.forEach((ct) => {
          if (ct.domestic) return;
          const to: [number, number] = ND_WORLD.c[ct.code] || [ct.lon, ct.lat];
          ctx.lineWidth = Math.max(1.1, Math.min(3.4, 0.9 + ct.sharePct / 10));
          ctx.globalAlpha = 0.38 + Math.min(0.55, ct.sharePct / 24);
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= 56; i++) {
            const t = i / 56;
            const [lo, la, d] = slerp(home, to, t);
            const h = 1 + Math.sin(Math.PI * t) * Math.min(0.11, d * 0.08);
            const [x, y] = proj(lo, la, h);
            if (proj(lo, la)[2] > 0.02) {
              if (pen) ctx.lineTo(x, y);
              else ctx.moveTo(x, y);
              pen = true;
            } else {
              pen = false;
            }
          }
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }

      // Destination pins + labels
      data.countries.forEach((ct) => {
        const ll: [number, number] = ct.domestic ? home : ND_WORLD.c[ct.code] || [ct.lon, ct.lat];
        const [x, y, z] = proj(ll[0], ll[1]);
        if (z <= 0.08) return;
        ctx.beginPath();
        ctx.arc(x, y, ct.domestic ? 5.5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = ct.domestic ? green : blue;
        ctx.fill();
        ctx.strokeStyle = isLight ? '#ffffff' : '#131416';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (!compact) {
          ctx.font = '600 10.5px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
          ctx.fillStyle = textPrimary;
          ctx.fillText(`${ct.code} ${ct.sharePct}%`, x + 8, y + 3.5);
        }
      });
    };

    draw();
    const obs = new MutationObserver(draw);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, [data, landDots, rot, size, compact]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: size,
        height: size,
        cursor: compact ? 'default' : 'grab',
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        if (compact) return;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active || compact) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        setRot((r) => ({
          lam: r.lam - dx * 0.45,
          phi: Math.max(-45, Math.min(55, r.phi + dy * 0.35)),
        }));
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    />
  );
}
