import React, { useEffect, useRef } from 'react';

interface FireworksBurstOverlayProps {
  triggerCount: number;
  className?: string;
}

interface Spark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
}

interface BurstRibbon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  flutter: number;
  flutterSpeed: number;
  width: number;
  height: number;
  color: string;
  alpha: number;
  decay: number;
}

const GALA_PALETTES = [
  ['#F5C542', '#FDE68A', '#FFFFFF', '#D4AF37'], // Or champagne & lumière
  ['#EF4444', '#F5C542', '#FFFFFF', '#FB7185'], // Rouge fête & or
  ['#22C55E', '#F5C542', '#FFFFFF', '#4ADE80'], // Émeraude Congo & or
  ['#38BDF8', '#F5C542', '#FFFFFF', '#60A5FA'], // Bleu ciel royal & or
];

export function FireworksBurstOverlay({
  triggerCount,
  className = 'fixed inset-0 z-[48] pointer-events-none',
}: FireworksBurstOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const ribbonsRef = useRef<BurstRibbon[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnFirework = (cx: number, cy: number, power = 1, withRibbons = true) => {
      const palette =
        GALA_PALETTES[Math.floor(Math.random() * GALA_PALETTES.length)];
      const sparkCount = width < 640 ? Math.round(34 * power) : Math.round(48 * power);

      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.18;
        const speed = (140 + Math.random() * 270) * power;
        sparksRef.current.push({
          x: cx,
          y: cy,
          prevX: cx,
          prevY: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          decay: 0.42 + Math.random() * 0.32,
          size: 1.8 + Math.random() * 2.2,
          gravity: 135,
          drag: 0.96,
          twinkle: Math.random() > 0.45,
        });
      }

      if (withRibbons) {
        const ribbonCount = width < 640 ? 18 : 28;
        for (let i = 0; i < ribbonCount; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = (120 + Math.random() * 290) * power;
          ribbonsRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 60,
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 8,
            flutter: Math.random() * Math.PI * 2,
            flutterSpeed: 5 + Math.random() * 5,
            width: 6 + Math.random() * 5,
            height: 12 + Math.random() * 10,
            color: palette[Math.floor(Math.random() * palette.length)],
            alpha: 1,
            decay: 0.32 + Math.random() * 0.2,
          });
        }
      }
    };

    // Staggered gala fireworks salvo on every trigger
    const timeouts: number[] = [];
    let pendingBursts = 0;
    const scheduleBurst = (delayMs: number, xFrac: number, yFrac: number, power = 1, withRibbons = true) => {
      pendingBursts += 1;
      const id = window.setTimeout(() => {
        pendingBursts = Math.max(0, pendingBursts - 1);
        spawnFirework(width * xFrac, height * yFrac, power, withRibbons);
      }, delayMs);
      timeouts.push(id);
    };

    if (triggerCount === 1) {
      // Initial opening gala salvo around the gift card
      scheduleBurst(60, 0.2, 0.24, 0.95, true);
      scheduleBurst(260, 0.82, 0.22, 0.95, true);
      scheduleBurst(580, 0.5, 0.16, 1.05, false);
      scheduleBurst(920, 0.16, 0.56, 0.85, false);
      scheduleBurst(1180, 0.84, 0.58, 0.85, false);
    } else if (triggerCount > 1) {
      // Grand gift explosion when opening the box into the homepage!
      scheduleBurst(0, 0.5, 0.46, 1.35, true);
      scheduleBurst(140, 0.26, 0.28, 1.05, true);
      scheduleBurst(240, 0.75, 0.26, 1.05, true);
      scheduleBurst(460, 0.5, 0.2, 1.15, true);
      scheduleBurst(720, 0.18, 0.42, 0.95, false);
      scheduleBurst(880, 0.82, 0.42, 0.95, false);
      scheduleBurst(1150, 0.38, 0.18, 0.9, false);
      scheduleBurst(1320, 0.65, 0.2, 0.9, false);
    }

    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Update & draw glowing firework sparks
      const activeSparks: Spark[] = [];
      for (let i = 0; i < sparksRef.current.length; i++) {
        const s = sparksRef.current[i];
        s.prevX = s.x;
        s.prevY = s.y;
        const dragFactor = Math.pow(s.drag, dt * 60);
        s.vx *= dragFactor;
        s.vy = s.vy * dragFactor + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.alpha -= s.decay * dt;

        if (s.alpha > 0.02) {
          activeSparks.push(s);
          const twinkleAlpha = s.twinkle
            ? s.alpha * (0.55 + 0.45 * Math.sin(now * 0.03 + i))
            : s.alpha;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, twinkleAlpha));
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.prevX, s.prevY);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      sparksRef.current = activeSparks;

      // Update & draw burst ribbons
      const activeRibbons: BurstRibbon[] = [];
      for (let i = 0; i < ribbonsRef.current.length; i++) {
        const r = ribbonsRef.current[i];
        const dragFactor = Math.pow(0.97, dt * 60);
        r.vx *= dragFactor;
        r.vy = r.vy * dragFactor + 190 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rotation += r.rotationSpeed * dt;
        r.flutter += r.flutterSpeed * dt;
        r.alpha -= r.decay * dt;

        if (r.alpha > 0.02 && r.y < height + 40) {
          activeRibbons.push(r);
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.rotation);
          ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(r.flutter)));
          ctx.globalAlpha = Math.max(0, Math.min(1, r.alpha));
          ctx.fillStyle = r.color;
          ctx.fillRect(-r.width / 2, -r.height / 2, r.width, r.height);
          ctx.restore();
        }
      }
      ribbonsRef.current = activeRibbons;

      if (
        pendingBursts === 0 &&
        sparksRef.current.length === 0 &&
        ribbonsRef.current.length === 0
      ) {
        rafRef.current = 0;
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      timeouts.forEach((id) => window.clearTimeout(id));
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('resize', resize);
    };
  }, [triggerCount]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
