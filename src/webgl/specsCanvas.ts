import { WORLD_THEMES, WorldId } from '../data/studioData';

// Interactive 3D Rotating Audio-Reactive Harmonic Sphere & Studio Spectrum
export function initSpecsCanvas(
  canvas: HTMLCanvasElement | null,
  getEnergy?: () => number
): () => void {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let angle = 0;
  const baseSpeed = 0.009;
  let hoverBoost = 0;
  let smoothEnergy = 0;
  let rafId = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const onEnter = () => {
    hoverBoost = 0.018;
  };
  const onLeave = () => {
    hoverBoost = 0;
  };

  const parent = canvas.parentElement;
  parent?.addEventListener('pointerenter', onEnter);
  parent?.addEventListener('pointerleave', onLeave);
  window.addEventListener('resize', resize, { passive: true });
  resize();

  const rings = [
    { y: -0.78, r: 0.42 },
    { y: -0.52, r: 0.68 },
    { y: -0.22, r: 0.84 },
    { y: 0.0, r: 0.9 },
    { y: 0.22, r: 0.84 },
    { y: 0.52, r: 0.68 },
    { y: 0.78, r: 0.42 },
  ];

  const draw = () => {
    resize();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const worldAttr = (document.documentElement.getAttribute('data-world') ||
      'alpine') as WorldId;
    const world = WORLD_THEMES[worldAttr] ?? WORLD_THEMES.alpine;
    const acc = isDark ? world.glDarkAccent : world.glLightAccent;
    const accRgb = `${Math.round(acc[0] * 255)}, ${Math.round(acc[1] * 255)}, ${Math.round(acc[2] * 255)}`;

    const rawEnergy = getEnergy ? getEnergy() : 0;
    smoothEnergy += (rawEnergy - smoothEnergy) * 0.2;

    const strokeMain = isDark
      ? 'rgba(239, 243, 241, 0.22)'
      : 'rgba(17, 22, 20, 0.2)';
    const strokeAccent = `rgba(${accRgb}, ${0.72 + smoothEnergy * 0.28})`;

    const cx = w * 0.72;
    const cy = h * 0.45;
    const pulseScale = 1 + smoothEnergy * 0.14;
    const scaleY = Math.min(w, h) * 0.34 * pulseScale;
    const scaleX = scaleY;

    if (!prefersReduced) {
      angle += baseSpeed + hoverBoost + smoothEnergy * 0.025;
    }

    ctx.lineWidth = Math.max(1.2, w / 440);
    for (let i = 0; i < rings.length; i++) {
      const { y, r } = rings[i];
      ctx.beginPath();
      ctx.strokeStyle = i === 3 ? strokeAccent : strokeMain;
      const rx = r * scaleX;
      const ry = r * scaleX * 0.26;
      const py = cy - y * scaleY;
      ctx.ellipse(cx, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const meridians = 14;
    for (let m = 0; m < meridians; m++) {
      const theta = angle + (m * Math.PI * 2) / meridians;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      ctx.beginPath();
      ctx.strokeStyle = m % 3 === 0 ? strokeAccent : strokeMain;
      for (let i = 0; i < rings.length; i++) {
        const { y, r } = rings[i];
        const px = cx + cosT * r * scaleX;
        const py = cy - y * scaleY + sinT * r * scaleX * 0.26;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    if (!prefersReduced) {
      rafId = requestAnimationFrame(draw);
    }
  };

  rafId = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(rafId);
    parent?.removeEventListener('pointerenter', onEnter);
    parent?.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('resize', resize);
  };
}
