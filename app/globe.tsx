"use client";

import { useEffect, useRef } from "react";
import { LAND } from "./land";

export type Spot = { id: string; name: string; lat: number; lon: number };

const RAD = Math.PI / 180;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** The point on Earth where the sun is overhead right now. */
function sunNow(date = new Date()) {
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60;
  return { lat: -23.44 * Math.cos(((day + 10) / 365) * 2 * Math.PI), lon: wrap((12 - hours) * 15) };
}

/**
 * The tuner. The ring carries the 24 hours of the day, set to the sun's time at
 * each meridian, and turns with the globe: whatever sits under the needle is
 * the place you are listening to and the hour it is there.
 */
export function Globe({ spots, selectedId, playing, theme, onTune, onStep }: {
  spots: Spot[];
  selectedId: string;
  playing: boolean;
  /** Changes whenever the page colours do, so the canvas follows the fade. */
  theme: string;
  onTune: (id: string) => void;
  onStep: (offset: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ lon: 20, lat: 18, toLon: 55, toLat: 25, spin: 0 });
  const drag = useRef<{ id: number; x: number; y: number; moved: number; at: number } | null>(null);
  const data = useRef({ spots, selectedId, playing });
  const fading = useRef(0);
  const wake = useRef<() => void>(() => {});
  const index = spots.findIndex((s) => s.id === selectedId);

  useEffect(() => {
    data.current = { spots, selectedId, playing };
    const spot = spots.find((s) => s.id === selectedId);
    if (spot && !drag.current) {
      view.current.spin = 0;
      view.current.toLon = view.current.lon + wrap(spot.lon - view.current.lon);
      view.current.toLat = Math.max(-50, Math.min(55, spot.lat * 0.8));
    }
    wake.current();
  }, [spots, selectedId, playing]);

  useEffect(() => { fading.current = performance.now() + 900; wake.current(); }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const draw = (time: number) => {
      frame = 0;
      const v = view.current;
      const size = canvas.clientWidth;
      if (!size) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr)) { canvas.width = Math.round(size * dpr); canvas.height = canvas.width; }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, size, size);

      if (!drag.current) {
        if (still.matches) { v.lon = v.toLon; v.lat = v.toLat; }
        else { v.lon += (v.toLon - v.lon) * 0.09; v.lat += (v.toLat - v.lat) * 0.09; }
      }
      const moving = Boolean(drag.current) || Math.abs(v.toLon - v.lon) + Math.abs(v.toLat - v.lat) > 0.02;

      const ink = getComputedStyle(canvas).color;
      const mid = size / 2;
      const R = size * 0.385;
      const ring = size * 0.45;
      const sun = sunNow();
      const s0 = Math.sin(v.lat * RAD), c0 = Math.cos(v.lat * RAD);
      const ss = Math.sin(sun.lat * RAD), cs = Math.cos(sun.lat * RAD);
      const project = (lat: number, lon: number) => {
        const p = lat * RAD, l = (lon - v.lon) * RAD;
        const sp = Math.sin(p), cp = Math.cos(p), cl = Math.cos(l);
        return { x: mid + R * cp * Math.sin(l), y: mid - R * (c0 * sp - s0 * cp * cl), z: s0 * sp + c0 * cp * cl };
      };

      c.fillStyle = ink; c.strokeStyle = ink;
      c.globalAlpha = 0.07;
      c.beginPath(); c.arc(mid, mid, R, 0, 7); c.fill();

      // Land: full dots where it is day, pinpricks where it is night.
      c.globalAlpha = 1;
      const unit = size / 640;
      for (let i = 0; i < LAND.length; i += 2) {
        const p = project(LAND[i], LAND[i + 1]);
        if (p.z < 0.02) continue;
        const sunZ = ss * Math.sin(LAND[i] * RAD) + cs * Math.cos(LAND[i] * RAD) * Math.cos((LAND[i + 1] - sun.lon) * RAD);
        const lit = Math.max(0, Math.min(1, (sunZ + 0.12) / 0.24));
        const r = (0.75 + lit * 1.45) * (0.45 + p.z * 0.55) * unit;
        c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
      }

      // The hour ring.
      c.textAlign = "center"; c.textBaseline = "middle";
      for (let m = 0; m < 96; m++) {
        const hour = m / 4;
        const lon = sun.lon + (hour - 12) * 15;
        const a = wrap(lon - v.lon) * RAD - Math.PI / 2;
        const whole = m % 4 === 0;
        const near = Math.max(0, 1 - Math.abs(wrap(lon - v.lon)) / 40);
        c.globalAlpha = whole ? 0.9 : 0.35 + near * 0.4;
        c.lineWidth = (whole ? 2 : 1.2) * unit;
        const inner = ring - (whole ? 13 : 7) * unit;
        c.beginPath(); c.moveTo(mid + Math.cos(a) * inner, mid + Math.sin(a) * inner); c.lineTo(mid + Math.cos(a) * ring, mid + Math.sin(a) * ring); c.stroke();
        if (whole && hour % 2 === 0) {
          c.font = `600 ${Math.max(12, (13 + near * 6) * unit)}px ${getComputedStyle(canvas).fontFamily}`;
          c.fillText(String(hour).padStart(2, "0"), mid + Math.cos(a) * (ring + 17 * unit), mid + Math.sin(a) * (ring + 17 * unit));
        }
      }
      c.globalAlpha = 1;

      const { spots: list, selectedId: chosen, playing: live } = data.current;
      const dotR = (list.length > 90 ? 3.8 : 5) * unit;
      for (const s of list) {
        const p = project(s.lat, s.lon);
        if (p.z < 0 || s.id === chosen) continue;
        c.lineWidth = (list.length > 90 ? 1.6 : 2) * unit;
        c.beginPath(); c.arc(p.x, p.y, dotR * (0.6 + p.z * 0.4), 0, 7);
        c.fillStyle = getComputedStyle(canvas).getPropertyValue("--page") || "#fff"; c.fill(); c.stroke();
        c.fillStyle = ink;
      }
      const here = list.find((s) => s.id === chosen);
      if (here) {
        const p = project(here.lat, here.lon);
        if (p.z > 0) {
          if (live) for (let k = 0; k < 3; k++) {
            const t = still.matches ? (k + 1) / 4 : ((time / 2600 + k / 3) % 1);
            c.globalAlpha = (1 - t) * 0.8; c.lineWidth = 2.4 * unit;
            c.beginPath(); c.arc(p.x, p.y, (10 + t * 110) * unit, 0, 7); c.stroke();
          }
          c.globalAlpha = 1;
          c.beginPath(); c.arc(p.x, p.y, 10 * unit, 0, 7); c.fill();
        }
      }
      // The needle stays put; the world turns under it.
      c.lineWidth = 4 * unit; c.lineCap = "round";
      c.beginPath(); c.moveTo(mid, mid - ring - 4 * unit); c.lineTo(mid, mid - R + 6 * unit); c.stroke(); c.lineCap = "butt";

      if ((moving || time < fading.current || (live && !still.matches)) && !document.hidden) wake.current();
    };
    wake.current = () => { if (!frame) frame = requestAnimationFrame(draw); };
    wake.current();
    const obs = new ResizeObserver(() => wake.current());
    obs.observe(canvas);
    const again = () => wake.current();
    document.addEventListener("visibilitychange", again);
    const minute = window.setInterval(again, 60000);
    return () => { cancelAnimationFrame(frame); frame = 0; wake.current = () => {}; obs.disconnect(); document.removeEventListener("visibilitychange", again); window.clearInterval(minute); };
  }, []);

  const nearestTo = (lat: number, lon: number) => {
    let best: Spot | undefined, score = -2;
    for (const s of data.current.spots) {
      const d = Math.sin(lat * RAD) * Math.sin(s.lat * RAD) + Math.cos(lat * RAD) * Math.cos(s.lat * RAD) * Math.cos((s.lon - lon) * RAD);
      if (d > score) { score = d; best = s; }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp };
    view.current.spin = 0;
    wake.current();
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const v = view.current, per = 150 / e.currentTarget.clientWidth;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    v.lon -= dx * per;
    v.lat = Math.max(-70, Math.min(70, v.lat + dy * per));
    v.spin = (-dx * per) / Math.max(8, e.timeStamp - d.at);
    d.x = e.clientX; d.y = e.clientY; d.at = e.timeStamp; d.moved += Math.hypot(dx, dy);
    wake.current();
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const v = view.current;
    if (e.type === "pointercancel") {
      v.toLon = v.lon; v.toLat = v.lat; v.spin = 0;
      wake.current();
      return;
    }
    let lat = v.lat, lon = v.lon;
    if (d.moved < 6 && e.type === "pointerup") {
      // A tap: undo the projection to find which place was touched.
      const box = e.currentTarget.getBoundingClientRect();
      const R = box.width * 0.385;
      const x = (e.clientX - box.left - box.width / 2) / R, y = -(e.clientY - box.top - box.height / 2) / R;
      const rho = Math.hypot(x, y);
      if (rho >= 1) { v.toLon = v.lon; v.toLat = v.lat; return; }
      const z = Math.sqrt(1 - rho * rho), p0 = v.lat * RAD;
      lat = Math.asin(z * Math.sin(p0) + y * Math.cos(p0)) / RAD;
      lon = v.lon + Math.atan2(x, z * Math.cos(p0) - y * Math.sin(p0)) / RAD;
    } else if (e.timeStamp - d.at < 60) lon += v.spin * 260; // let a flick carry on
    const next = nearestTo(lat, lon);
    if (!next) return;
    v.toLon = v.lon + wrap(next.lon - v.lon);
    v.toLat = Math.max(-50, Math.min(55, next.lat * 0.8));
    wake.current();
    onTune(next.id);
  };

  return (
    <canvas
      ref={canvasRef}
      className="globe"
      role="slider"
      tabIndex={0}
      aria-label="Station tuner. Left and right arrows move to the next station around the world"
      aria-valuemin={1}
      aria-valuemax={Math.max(1, spots.length)}
      aria-valuenow={index + 1}
      aria-valuetext={spots[index]?.name ?? "No station"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onStep(-1); }
        if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onStep(1); }
      }}
    />
  );
}
