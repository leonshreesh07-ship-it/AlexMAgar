import { VfxStyleId } from '../data/studioData';

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  alpha: number;
}

// Multi-Mode Video-Style VFX Canvas Overlay:
// 1) acoustic-pulse: concentric studio booth soundwave ripples + emerald sweep
// 2) sakura-drift: drifting cherry/magnolia blossom petals + golden light beam
// 3) anamorphic-noir: horizontal cyan/silver lens flare streaks + cinematic vignette
// 4) crimson-prism: kinetic prism refraction bands & crimson rim highlights
export function initVfxOverlayCanvas(
  canvas: HTMLCanvasElement | null,
  getMode: () => VfxStyleId,
  getEnergy?: () => number
): () => void {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = 0;
  let t = 0;

  const petals: Petal[] = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: 0.0005 + Math.random() * 0.001,
    vy: 0.0006 + Math.random() * 0.0012,
    size: 4 + Math.random() * 7,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.03,
    alpha: 0.45 + Math.random() * 0.45,
  }));

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  window.addEventListener('resize', resize, { passive: true });
  resize();

  const render = () => {
    resize();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (prefersReduced) return;

    t += 0.016;
    const energy = getEnergy ? getEnergy() : 0.18;
    const mode = getMode();

    if (mode === 'acoustic-pulse') {
      // Studio Vocal Booth: concentric acoustic pulses centered near condenser mic
      const cx = w * 0.68;
      const cy = h * 0.42;
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.45 + i * 0.25) % 1;
        const radius = (0.06 + phase * 0.45) * Math.min(w, h);
        const alpha = (1 - phase) * (0.26 + energy * 0.35);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(125, 224, 175, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, w / 640);
        ctx.stroke();
      }
      // Subtle studio sweep beam
      const grad = ctx.createLinearGradient(0, 0, w, h);
      const sweep = 0.5 + 0.5 * Math.sin(t * 0.7);
      grad.addColorStop(0, 'rgba(37, 109, 79, 0)');
      grad.addColorStop(Math.max(0.1, Math.min(0.9, sweep)), `rgba(110, 231, 183, ${(0.08 + energy * 0.08).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(37, 109, 79, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (mode === 'sakura-drift') {
      // Blossom Horizon: drifting magnolia/sakura petals + warm horizon flare
      const sunGrad = ctx.createRadialGradient(
        w * 0.44,
        h * 0.48,
        0,
        w * 0.44,
        h * 0.48,
        Math.max(w, h) * 0.45
      );
      sunGrad.addColorStop(0, `rgba(255, 236, 220, ${(0.18 + energy * 0.14).toFixed(3)})`);
      sunGrad.addColorStop(1, 'rgba(255, 236, 220, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      for (const p of petals) {
        p.x = (p.x + p.vx + Math.sin(t + p.y * 4) * 0.0004) % 1.05;
        p.y = (p.y + p.vy) % 1.05;
        p.rot += p.vr;

        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 198, 218, ${p.alpha.toFixed(2)})`;
        ctx.fill();
        ctx.restore();
      }
    } else if (mode === 'anamorphic-noir') {
      // Obsidian Arrival: horizontal anamorphic lens flare + atmospheric dust
      const flareY = h * (0.34 + Math.sin(t * 0.45) * 0.04);
      const flareGrad = ctx.createLinearGradient(0, flareY, w, flareY);
      const intensity = 0.22 + energy * 0.25;
      flareGrad.addColorStop(0, 'rgba(180, 210, 240, 0)');
      flareGrad.addColorStop(0.5, `rgba(215, 230, 245, ${intensity.toFixed(3)})`);
      flareGrad.addColorStop(1, 'rgba(180, 210, 240, 0)');
      ctx.fillStyle = flareGrad;
      ctx.fillRect(0, flareY - 2, w, 4);

      const glowGrad = ctx.createRadialGradient(
        w * 0.52,
        flareY,
        0,
        w * 0.52,
        flareY,
        w * 0.35
      );
      glowGrad.addColorStop(0, `rgba(210, 224, 240, ${(0.12 + energy * 0.1).toFixed(3)})`);
      glowGrad.addColorStop(1, 'rgba(210, 224, 240, 0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, w, h);
    } else if (mode === 'crimson-prism') {
      // Crimson Spotlight: angled prism light bands + rim pulse
      const bands = 3;
      for (let i = 0; i < bands; i++) {
        const offset = ((t * 0.14 + i * 0.33) % 1.4) - 0.2;
        const x0 = offset * w;
        const prism = ctx.createLinearGradient(x0 - 120, 0, x0 + 120, h);
        prism.addColorStop(0, 'rgba(220, 38, 38, 0)');
        prism.addColorStop(0.5, `rgba(232, 65, 72, ${(0.11 + energy * 0.12).toFixed(3)})`);
        prism.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = prism;
        ctx.fillRect(0, 0, w, h);
      }
      // Subtle scan lines
      ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
      for (let y = 0; y < h; y += 6) {
        ctx.fillRect(0, y, w, 1);
      }
    }

    rafId = requestAnimationFrame(render);
  };

  rafId = requestAnimationFrame(render);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}
