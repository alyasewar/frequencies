"use client";

import { useEffect, useRef } from "react";
import { BANDS, type Band } from "./bands";

export type Mark = { id: string; name: string; freq: number };

const RAD = Math.PI / 180, DEGREES = 12; // between two printed numbers

/** A tuning wheel seen from the side: the scale turns, the needle stays. */
export function Dial({ band, marks, selectedId, live, onHover, onTune, onSeek }: {
  band: Band;
  /** Lowest frequency first. */
  marks: Mark[];
  selectedId: string;
  live: boolean;
  /** What the needle is on while the wheel turns, or null once it rests. */
  onHover: (freq: number | null, id: string | null) => void;
  onTune: (id: string) => void;
  onSeek: (direction: 1 | -1) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wheel = useRef({ at: BANDS[band].from, to: BANDS[band].from, speed: 0 });
  const drag = useRef<{ id: number; y: number; at: number; moved: number } | null>(null);
  const data = useRef({ band, marks, selectedId, live, onHover, onTune });
  const wake = useRef<() => void>(() => {});
  const scroll = useRef(0);
  const here = marks.find((m) => m.id === selectedId), rest = here?.freq;

  useEffect(() => { data.current = { band, marks, selectedId, live, onHover, onTune }; wake.current(); });
  useEffect(() => { if (rest !== undefined && !drag.current) { wheel.current.to = rest; wheel.current.speed = 0; } wake.current(); }, [rest, band]);

  const near = (freq: number) => data.current.marks.reduce<Mark | null>((best, m) => (!best || Math.abs(m.freq - freq) < Math.abs(best.freq - freq) ? m : best), null);
  const tell = () => { const { at } = wheel.current, m = near(at), { step } = BANDS[data.current.band]; data.current.onHover(Math.round(at / step) * step, m && Math.abs(m.freq - at) < step * 0.75 ? m.id : null); };
  /** Lets go: the wheel settles on the closest station, as if it clicked into place. */
  const settle = (freq: number) => { const m = near(freq); data.current.onHover(null, null); if (!m) return; wheel.current.to = m.freq; wake.current(); data.current.onTune(m.id); };

  useEffect(() => {
    const canvas = canvasRef.current, c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const draw = (time: number) => {
      frame = 0;
      const { band: name, marks: list, selectedId: chosen, live: on } = data.current, B = BANDS[name], w = wheel.current;
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const span = B.to - B.from, gap = w.to - w.at;
      if (!drag.current) w.at = still.matches || Math.abs(gap) < span * 0.00002 ? w.to : w.at + gap * 0.12;
      const u = Math.min(H / 878, W / 600), my = H / 2, cx = W / 2 + (1082 - 305) * u;
      const style = getComputedStyle(canvas), ink = style.color, amber = style.getPropertyValue("--needle") || "#ffb000", family = style.fontFamily;
      const spin = (freq: number) => ((freq - w.at) / B.label) * DEGREES; // higher is further up
      const place = (deg: number, r: number): [number, number] => [cx - Math.cos(deg * RAD) * r * u, my - Math.sin(deg * RAD) * r * u];
      const line = (deg: number, r1: number, r2: number, wide: number, alpha: number, colour = ink) => { c.globalAlpha = alpha; c.strokeStyle = colour; c.lineWidth = wide * u; c.beginPath(); c.moveTo(...place(deg, r1)); c.lineTo(...place(deg, r2)); c.stroke(); };
      const fade = (deg: number) => Math.max(0, 1 - (Math.abs(deg) / 36) ** 1.6);

      c.textAlign = "center"; c.textBaseline = "middle"; c.lineCap = "butt";
      const first = Math.ceil(B.from / B.tick), last = Math.floor(B.to / B.tick);
      for (let i = first; i <= last; i++) {
        const freq = i * B.tick, deg = spin(freq); if (Math.abs(deg) > 40) continue;
        const inside = Math.abs(deg) < 6.2, on_ = Math.max(0, 1 - Math.abs(deg) / 2);
        line(deg, 744, 850, inside ? 3.6 + on_ * 1.4 : 3, inside ? 0.45 + on_ * 0.5 : 0.24 * fade(deg) + 0.03);
        // A number fades as it passes under the needle, so the line never strikes it out.
        if (Math.abs(freq / B.label - Math.round(freq / B.label)) < 1e-6) {
          const close = Math.max(0, 1 - Math.abs(deg) / 14); c.globalAlpha = (0.16 + 0.24 * fade(deg) + 0.6 * close) * Math.min(1, Math.max(0, (Math.abs(deg) - 1.3) / 0.9)); c.fillStyle = ink; c.font = `400 ${28 * u}px ${family}`;
          c.save(); c.translate(...place(deg, 918)); c.rotate(deg * RAD); c.fillText(String(freq), 0, 0); c.restore();
        }
      }
      // The dotted ring has a mark for every step. A station makes its mark longer and bright.
      for (let i = Math.ceil(B.from / B.step); i <= Math.floor(B.to / B.step); i++) { const deg = spin(i * B.step); if (Math.abs(deg) < 40) line(deg, 713, 722, 2.4, 0.3 * fade(deg) + 0.05); }
      for (const m of list) { const deg = spin(m.freq); if (Math.abs(deg) < 40) line(deg, 706, 726, 2.6, m.id === chosen ? 1 : 0.2 + 0.45 * fade(deg), m.id === chosen ? amber : ink); }
      // The inner wheel turns faster, like the fine tuning on an old set.
      const pitch = 2.3, off = (spin(B.from) * 1.7) % pitch; for (let k = -18; k <= 18; k++) { const deg = k * pitch + off; if (Math.abs(deg) > 3) line(deg, 590, 650, 3.4, 0.24 * fade(deg) + 0.03); }
      c.globalAlpha = 0.9; c.fillStyle = ink; c.font = `400 ${20 * u}px ${family}`; c.fillText(name, ...place(0, 620));
      if (on) { const beat = still.matches ? 0.8 : 0.5 + 0.5 * Math.sin(time / 260); c.globalAlpha = 0.35 + beat * 0.65; c.fillStyle = amber; c.beginPath(); c.arc(...place(0, 562), 5 * u, 0, 7); c.fill(); }

      // The window and the needle do not move.
      c.globalAlpha = 0.3; c.strokeStyle = ink; c.lineWidth = 1.6 * u; c.lineJoin = "round"; c.beginPath();
      const T = 6.2, out = 875, inn = 697, bend = 1.1, corner = 17;
      const side = (r: number, from: number, to: number) => { for (let k = 0; k <= 12; k++) c.lineTo(...place(from + ((to - from) * k) / 12, r)); };
      c.moveTo(...place(T, out - corner)); c.quadraticCurveTo(...place(T, out), ...place(T - bend, out)); side(out, T - bend, bend - T); c.quadraticCurveTo(...place(-T, out), ...place(-T, out - corner));
      c.lineTo(...place(-T, inn + corner)); c.quadraticCurveTo(...place(-T, inn), ...place(bend * 1.2 - T, inn)); side(inn, bend * 1.2 - T, T - bend * 1.2); c.quadraticCurveTo(...place(T, inn), ...place(T, inn + corner)); c.closePath(); c.stroke();
      line(0, 884, 956, 3, 1, amber); line(0, 706, 728, 3.6, 1, amber);
      c.globalAlpha = 1; c.fillStyle = ink; for (const [at, dir] of [[984, 1], [690, -1]]) { const [x, y] = place(0, at); c.beginPath(); c.moveTo(x, y - 6 * u); c.lineTo(x + 9 * u * dir, y); c.lineTo(x, y + 6 * u); c.fill(); }
      if ((Math.abs(w.to - w.at) > 0 || drag.current || (on && !still.matches)) && !document.hidden) wake.current();
    };
    wake.current = () => { if (!frame) frame = requestAnimationFrame(draw); };
    wake.current();
    const obs = new ResizeObserver(() => wake.current()); obs.observe(canvas);
    const again = () => wake.current(); document.addEventListener("visibilitychange", again); void document.fonts?.ready.then(again);
    const turn = (e: WheelEvent) => {
      e.preventDefault(); const B = BANDS[data.current.band], w = wheel.current;
      w.at = w.to = Math.min(B.to, Math.max(B.from, w.at - (e.deltaY / canvas.clientHeight) * B.label * 3)); tell(); wake.current();
      window.clearTimeout(scroll.current); scroll.current = window.setTimeout(() => settle(w.at), 260);
    };
    canvas.addEventListener("wheel", turn, { passive: false });
    return () => { cancelAnimationFrame(frame); wake.current = () => {}; obs.disconnect(); window.clearTimeout(scroll.current); document.removeEventListener("visibilitychange", again); canvas.removeEventListener("wheel", turn); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const perPixel = () => { const canvas = canvasRef.current; if (!canvas) return 0; const u = Math.min(canvas.clientHeight / 878, canvas.clientWidth / 600); return BANDS[band].label / (DEGREES * RAD * 800 * u); };
  const release = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return; drag.current = null;
    const w = wheel.current, B = BANDS[band];
    if (d.moved < 5) { const box = e.currentTarget.getBoundingClientRect(); settle(w.at - (e.clientY - box.top - box.height / 2) * perPixel()); return; }
    settle(Math.min(B.to, Math.max(B.from, w.at + (e.timeStamp - d.at < 60 ? w.speed * 180 : 0))));
  };
  return (
    <canvas
      ref={canvasRef} className="wheel" role="slider" tabIndex={0}
      aria-label="Tuning dial. Up and down arrows go to the next station"
      aria-valuemin={BANDS[band].from} aria-valuemax={BANDS[band].to} aria-valuenow={rest ?? BANDS[band].from}
      aria-valuetext={here ? `${here.freq} ${BANDS[band].unit}, ${here.name}` : "No station"}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); window.clearTimeout(scroll.current); wheel.current.to = wheel.current.at; drag.current = { id: e.pointerId, y: e.clientY, at: e.timeStamp, moved: 0 }; }}
      onPointerMove={(e) => {
        const d = drag.current; if (!d || d.id !== e.pointerId) return; const w = wheel.current, B = BANDS[band], by = (e.clientY - d.y) * perPixel();
        w.at = w.to = Math.min(B.to, Math.max(B.from, w.at + by)); w.speed = by / Math.max(8, e.timeStamp - d.at); d.moved += Math.abs(e.clientY - d.y); d.y = e.clientY; d.at = e.timeStamp; if (d.moved >= 5) tell(); wake.current();
      }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={(e) => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key] as 1 | -1 | undefined; if (by) { e.preventDefault(); onSeek(by); } }}
    />
  );
}
