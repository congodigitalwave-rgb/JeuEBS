import React, { useEffect, useRef } from 'react';

interface PaperRainBackgroundProps {
  className?: string;
  densityMultiplier?: number;
}

interface PaperPiece {
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  vx: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmplitude: number;
  rotation: number;
  rotationSpeed: number;
  flutterPhase: number;
  flutterSpeed: number;
  color: string;
  opacity: number;
  shape: 'ribbon' | 'rect' | 'diamond';
}

const FESTIVE_COLORS = [
  '#F5C542', // Or brillant EBS
  '#D4AF37', // Or classique
  '#EF4444', // Rouge vif Congo / Fête
  '#16A34A', // Vert Congo
  '#0EA5E9', // Bleu océan lumineux
  '#FFFFFF', // Blanc éclatant
  '#2563EB', // Bleu Europe
  '#F59E0B', // Ambre doré
];

function createPiece(width: number, height: number, spawnAboveOnly: boolean): PaperPiece {
  const shapes: PaperPiece['shape'][] = ['ribbon', 'ribbon', 'rect', 'diamond'];
  const shape = shapes[Math.floor(Math.random() * shapes.length)];

  const pieceWidth =
    shape === 'ribbon'
      ? 6 + Math.random() * 5
      : shape === 'rect'
      ? 7 + Math.random() * 6
      : 7 + Math.random() * 4;
  const pieceHeight =
    shape === 'ribbon'
      ? 16 + Math.random() * 14
      : shape === 'rect'
      ? 9 + Math.random() * 7
      : pieceWidth;

  return {
    x: Math.random() * width,
    y: spawnAboveOnly ? -30 - Math.random() * 140 : Math.random() * height,
    width: pieceWidth,
    height: pieceHeight,
    vy: 75 + Math.random() * 95, // px per second
    vx: (Math.random() - 0.5) * 26,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 1.3 + Math.random() * 1.8,
    swayAmplitude: 18 + Math.random() * 28,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 3.2,
    flutterPhase: Math.random() * Math.PI * 2,
    flutterSpeed: 3 + Math.random() * 4.5,
    color: FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)],
    opacity: 0.72 + Math.random() * 0.25,
    shape,
  };
}

export function PaperRainBackground({
  className = 'fixed inset-0 z-[5] pointer-events-none',
  densityMultiplier = 1,
}: PaperRainBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const computeCount = (w: number) => {
      const base = w < 640 ? 68 : w < 1024 ? 95 : 125;
      return Math.round(base * densityMultiplier);
    };

    let pieces: PaperPiece[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = computeCount(width);
      if (pieces.length === 0) {
        pieces = Array.from({ length: targetCount }, () =>
          createPiece(width, height, false)
        );
      } else if (pieces.length < targetCount) {
        while (pieces.length < targetCount) {
          pieces.push(createPiece(width, height, false));
        }
      } else if (pieces.length > targetCount) {
        pieces = pieces.slice(0, targetCount);
      }
    };

    resize();

    const drawPiece = (p: PaperPiece) => {
      const flutterScale = 0.28 + 0.72 * Math.abs(Math.cos(p.flutterPhase));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, flutterScale);
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;

      if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.height / 2);
        ctx.lineTo(p.width / 2, 0);
        ctx.lineTo(0, p.height / 2);
        ctx.lineTo(-p.width / 2, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
      }
      ctx.restore();
    };

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < pieces.length; i++) {
        drawPiece(pieces[i]);
      }
    };

    if (prefersReducedMotion) {
      renderFrame();
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }

    let animationFrameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.swayPhase += p.swaySpeed * dt;
        p.flutterPhase += p.flutterSpeed * dt;
        p.rotation += p.rotationSpeed * dt;

        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmplitude) * dt;

        if (p.x < -30) p.x = width + 25;
        if (p.x > width + 30) p.x = -25;

        if (p.y > height + 35) {
          pieces[i] = createPiece(width, height, true);
        }
      }

      renderFrame();
      animationFrameId = window.requestAnimationFrame(tick);
    };

    animationFrameId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
    };
  }, [densityMultiplier]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
