import { useEffect, useRef } from 'react';

const COLORS = ['#ffc83d', '#ff3d8b', '#3de0ff', '#4dffb0', '#a77bff', '#fff6dc'];

/**
 * One-shot confetti burst drawn on a fixed, click-through canvas.
 * Re-fires whenever `fireKey` changes. Skipped for reduced-motion users.
 */
export default function Confetti({ fireKey, count = 140, origin = { x: 0.5, y: 0.35 } }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (fireKey === undefined || fireKey === null || fireKey === false) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const ox = origin.x * w;
    const oy = origin.y * h;
    const parts = Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 11;
      return {
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.3 ? 'circle' : 'rect',
        wobble: Math.random() * 10,
      };
    });

    let raf;
    const start = performance.now();
    const DURATION = 3200;
    function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, w, h);
      const fade = t > DURATION - 800 ? Math.max(0, (DURATION - t) / 800) : 1;
      for (const p of parts) {
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.32;
        p.x += p.vx + Math.sin((t / 200) + p.wobble) * 0.6;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      }
      if (t < DURATION) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [fireKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100vh',
        pointerEvents: 'none', zIndex: 60,
      }}
      aria-hidden="true"
    />
  );
}
