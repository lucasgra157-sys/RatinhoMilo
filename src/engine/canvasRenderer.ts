import {
  CrumbItem,
  DifficultyConfig,
  HazardItem,
  MazeCell,
  MouseState,
  ThemeConfig,
  VisualEffectsConfig,
} from '../types/maze';
import { renderMaze3DTo2DCanvas } from './maze3dRenderer';

export const CANVAS_W = 1920;
export const CANVAS_H = 1080;
export const FLOOR_Y = 930;
export const WALK_START = 3600;
export const TURN_PAUSE = 210;
export const BASE_SPEED = 0.25; // px per ms (relaxed pace)

export interface MazeMetrics {
  cols: number;
  rows: number;
  cell: number;
  mazeW: number;
  mazeH: number;
  ox: number;
  oy: number;
  isHuge: boolean;
  cellMs: number;
  nodeTimes: number[];
  arriveMs: number;
  celebMs: number;
  outroStart: number;
  totalMs: number;
}

export interface ParticleConfetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vr: number;
  color: string;
  shape: 'rect' | 'circle' | 'star';
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  color: string;
}

export interface RenderContextState {
  metrics: MazeMetrics;
  grid: MazeCell[][];
  path: [number, number][];
  crumbs: CrumbItem[];
  hazards: HazardItem[];
  theme: ThemeConfig;
  diff: DifficultyConfig;
  effects: VisualEffectsConfig;
  mouse: MouseState;
  confetti: ParticleConfetti[];
  bursts: BurstParticle[];
  sparkles: Array<{ x: number; y: number; r: number; p: number }>;
  footprints: Array<{ x: number; y: number; angle: number; alpha: number }>;
  camX: number;
  camY: number;
  camZoom: number;
  minimapCanvas?: HTMLCanvasElement | null;
}

interface ViewBounds {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// Deterministic seeded background geometry
const SEED_DATA = (() => {
  let s = 99;
  const r = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const dots = Array.from({ length: 60 }, () => ({
    x: r() * CANVAS_W,
    y: r() * 780,
    r: 10 + r() * 18,
    a: 0.08 + r() * 0.14,
  }));

  const stars = Array.from({ length: 24 }, () => ({
    x: r() * CANVAS_W,
    y: r() * 700,
    r: 8 + r() * 11,
    p: r() * 7,
  }));

  const spaceStars = Array.from({ length: 140 }, () => ({
    x: r() * CANVAS_W,
    y: r() * 880,
    r: 1.8 + r() * 4.2,
    p: r() * 7,
  }));

  const clouds = Array.from({ length: 7 }, () => ({
    x: r() * CANVAS_W,
    y: 70 + r() * 360,
    s: 0.7 + r() * 0.9,
  }));

  const petalCols = ['#ff8fab', '#ffd93d', '#ff9f45', '#b983ff', '#ff6b6b'];
  const flowers = Array.from({ length: 20 }, () => ({
    x: 30 + r() * (CANVAS_W - 60),
    y: 948 + r() * 94,
    c: petalCols[(r() * petalCols.length) | 0],
    s: 0.7 + r() * 0.6,
  }));

  const lolliCols = ['#ff5d8f', '#4d96ff', '#6bcb77', '#b983ff', '#ff9f45'];
  const lollis = Array.from({ length: 10 }, () => ({
    x: 60 + r() * (CANVAS_W - 120),
    y: 952 + r() * 70,
    c: lolliCols[(r() * lolliCols.length) | 0],
    s: 0.8 + r() * 0.5,
  }));

  const candyCols = [
    'rgba(255,143,171,.42)',
    'rgba(255,217,61,.42)',
    'rgba(142,203,255,.42)',
    'rgba(185,131,255,.42)',
    'rgba(107,203,119,.42)',
  ];
  const candyDots = Array.from({ length: 48 }, () => ({
    x: r() * CANVAS_W,
    y: r() * 800,
    r: 8 + r() * 15,
    c: candyCols[(r() * candyCols.length) | 0],
  }));

  const butterflies = Array.from({ length: 5 }, () => ({
    x: 150 + r() * (CANVAS_W - 300),
    y: 120 + r() * 520,
    c: petalCols[(r() * petalCols.length) | 0],
    p: r() * 10,
    speed: 0.6 + r() * 0.7,
  }));

  const bubbles = Array.from({ length: 42 }, () => ({
    x: r() * CANVAS_W,
    y: r() * FLOOR_Y,
    r: 5 + r() * 16,
    speed: 35 + r() * 65,
    p: r() * 6,
  }));

  const kelps = Array.from({ length: 16 }, (_, i) => ({
    x: 45 + (i * CANVAS_W) / 15 + (r() - 0.5) * 60,
    h: 180 + r() * 260,
    p: r() * 5,
    c: i % 2 === 0 ? 'rgba(16, 140, 120, 0.5)' : 'rgba(20, 175, 145, 0.45)',
  }));

  const fireflies = Array.from({ length: 46 }, () => ({
    x: r() * CANVAS_W,
    y: 80 + r() * (FLOOR_Y - 120),
    r: 4 + r() * 6,
    p: r() * 10,
  }));

  const snowflakes = Array.from({ length: 90 }, () => ({
    x: r() * CANVAS_W,
    y: r() * FLOOR_Y,
    r: 2.5 + r() * 5.5,
    speed: 45 + r() * 80,
    p: r() * 6,
  }));

  const embers = Array.from({ length: 40 }, () => ({
    x: r() * CANVAS_W,
    y: r() * FLOOR_Y,
    r: 3 + r() * 5,
    speed: 40 + r() * 75,
    p: r() * 6,
  }));

  const dustMotes = Array.from({ length: 45 }, () => ({
    x: r() * CANVAS_W,
    y: 40 + r() * (FLOOR_Y - 80),
    r: 2.5 + r() * 4.5,
    p: r() * 8,
  }));

  return {
    dots,
    stars,
    spaceStars,
    clouds,
    flowers,
    lollis,
    candyDots,
    butterflies,
    bubbles,
    kelps,
    fireflies,
    snowflakes,
    embers,
    dustMotes,
  };
})();

const PLANETS = [
  { x: 220, y: 240, r: 74, c: '#ff9f45', ring: true },
  { x: 1710, y: 500, r: 48, c: '#6bd6c9', ring: false },
  { x: 1500, y: 145, r: 32, c: '#ff8fab', ring: false },
];

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const easeOutBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export function computeMazeMetrics(
  cols: number,
  rows: number,
  path: [number, number][],
  speedScale: number,
  diffMultiplier: number,
  hasIntro: boolean,
  hasOutro: boolean
): MazeMetrics {
  const isHuge = cols > 25 || rows > 20;
  const cell = isHuge ? 74 : Math.min(Math.floor(1560 / cols), Math.floor(620 / rows), 146);
  const mazeW = cols * cell;
  const mazeH = rows * cell;
  const ox = isHuge ? 140 : (CANVAS_W - mazeW) / 2;
  const oy = isHuge ? 140 : 225 + Math.max(0, (620 - mazeH) / 2);

  const effectiveSpeed = BASE_SPEED * speedScale * diffMultiplier;
  const cellMs = cell / effectiveSpeed;
  const turnPause = isHuge ? 55 : TURN_PAUSE;
  const nodeTimes = [0];

  for (let k = 0; k < path.length - 1; k++) {
    let extra = 0;
    if (k > 0) {
      const d1 = [Math.sign(path[k][1] - path[k - 1][1]), Math.sign(path[k][0] - path[k - 1][0])];
      const d2 = [Math.sign(path[k + 1][1] - path[k][1]), Math.sign(path[k + 1][0] - path[k][0])];
      if (d1[0] !== d2[0] || d1[1] !== d2[1]) extra = turnPause / speedScale;
    }
    nodeTimes.push(nodeTimes[k] + cellMs + extra);
  }

  const walkDelay = hasIntro ? WALK_START : 800;
  const arriveMs = walkDelay + nodeTimes[nodeTimes.length - 1];
  const celebMs = arriveMs + 550;
  const outroStart = celebMs + 2800;
  const totalMs = hasOutro ? outroStart + 4200 : celebMs + 3200;

  return {
    cols,
    rows,
    cell,
    mazeW,
    mazeH,
    ox,
    oy,
    isHuge,
    cellMs,
    nodeTimes,
    arriveMs,
    celebMs,
    outroStart,
    totalMs,
  };
}

export function getCellCenter(rc: [number, number], m: MazeMetrics): [number, number] {
  return [m.ox + rc[1] * m.cell + m.cell / 2, m.oy + rc[0] * m.cell + m.cell / 2];
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr2 = i % 2 ? r * 0.45 : r;
    const ang = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    ctx.lineTo(Math.cos(ang) * rr2, Math.sin(ang) * rr2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ============ BACKGROUND & SCENARIOS ============ */
function drawWallDecor(ctx: CanvasRenderingContext2D, t: number, theme: ThemeConfig, effects: VisualEffectsConfig) {
  const showParticles = effects.ambientParticles;

  if (theme.decor === 'dots') {
    for (const d of SEED_DATA.dots) {
      ctx.fillStyle = `rgba(255,255,255,${d.a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of SEED_DATA.stars) {
      const a = 0.22 + 0.25 * Math.sin(t / 500 + s.p);
      drawStar(ctx, s.x, s.y, s.r, `rgba(255,214,90,${a})`);
    }
    // Cozy warm string lights along top
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 85, 60, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_W; x += 240) {
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 120, 75, x + 240, 0);
    }
    ctx.stroke();
    const bulbCols = ['#ffd93d', '#ff8fab', '#8ecbff', '#a8f0c6'];
    for (let i = 0; i < 16; i++) {
      const bx = 60 + i * 120;
      const sag = Math.sin(((bx % 240) / 240) * Math.PI) * 38;
      const glow = 0.65 + 0.35 * Math.sin(t / 350 + i * 1.1);
      ctx.fillStyle = bulbCols[i % bulbCols.length];
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(bx, sag + 8, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (theme.decor === 'garden') {
    // Distant rolling hills
    ctx.fillStyle = 'rgba(130, 210, 120, 0.38)';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.quadraticCurveTo(420, 760, 960, 860);
    ctx.quadraticCurveTo(1500, 770, CANVAS_W, 880);
    ctx.lineTo(CANVAS_W, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    for (const c of SEED_DATA.clouds) {
      const cx = ((c.x + t * 0.015 * c.s) % (CANVAS_W + 360)) - 180;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 70 * c.s, 34 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 52 * c.s, c.y + 8 * c.s, 50 * c.s, 28 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 52 * c.s, c.y + 10 * c.s, 46 * c.s, 25 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated sun
    ctx.save();
    ctx.fillStyle = 'rgba(255,220,90,.95)';
    ctx.beginPath();
    ctx.arc(1730, 140, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,90,.6)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + t / 3000;
      ctx.beginPath();
      ctx.moveTo(1730 + Math.cos(a) * 80, 140 + Math.sin(a) * 80);
      ctx.lineTo(1730 + Math.cos(a) * 105, 140 + Math.sin(a) * 105);
      ctx.stroke();
    }
    ctx.restore();

    // Butterflies
    if (showParticles) {
      for (const b of SEED_DATA.butterflies) {
        const bx = ((b.x + t * 0.04 * b.speed) % (CANVAS_W + 120)) - 60;
        const by = b.y + Math.sin(t / 450 + b.p) * 35;
        const flap = 0.4 + 0.6 * Math.abs(Math.sin(t / 95 + b.p));
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.ellipse(-7, -4, 11 * flap, 8, -0.3, 0, Math.PI * 2);
        ctx.ellipse(7, -4, 11 * flap, 8, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a2b1d';
        ctx.fillRect(-1.5, -8, 3, 14);
        ctx.restore();
      }
    }
  } else if (theme.decor === 'space') {
    // Soft colorful nebula clouds
    const neb1 = ctx.createRadialGradient(380, 260, 40, 380, 260, 440);
    neb1.addColorStop(0, 'rgba(130, 80, 255, 0.25)');
    neb1.addColorStop(1, 'rgba(130, 80, 255, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, CANVAS_W, FLOOR_Y);

    const neb2 = ctx.createRadialGradient(1540, 460, 40, 1540, 460, 420);
    neb2.addColorStop(0, 'rgba(40, 200, 220, 0.2)');
    neb2.addColorStop(1, 'rgba(40, 200, 220, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, CANVAS_W, FLOOR_Y);

    for (const s of SEED_DATA.spaceStars) {
      const a = 0.25 + 0.75 * Math.abs(Math.sin(t / 420 + s.p));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shooting star periodically
    const shootCycle = (t % 5500) / 5500;
    if (shootCycle < 0.22) {
      const sp = shootCycle / 0.22;
      const sx = 1500 - sp * 900;
      const sy = 90 + sp * 280;
      const grad = ctx.createLinearGradient(sx, sy, sx + 120, sy - 38);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 120, sy - 38);
      ctx.stroke();
    }

    for (const p of PLANETS) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.ring) {
        ctx.strokeStyle = 'rgba(255,230,170,.72)';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.65, p.r * 0.45, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.beginPath();
      ctx.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme.decor === 'candy') {
    for (const d of SEED_DATA.candyDots) {
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const rb = [
      'rgba(255,107,107,.28)',
      'rgba(255,217,61,.28)',
      'rgba(107,203,119,.28)',
      'rgba(77,150,255,.28)',
      'rgba(185,131,255,.28)',
    ];
    ctx.lineCap = 'round';
    rb.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.arc(960, 1120, 440 + i * 30, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
  } else if (theme.decor === 'ocean') {
    // Shimmering underwater caustic light shafts
    for (let i = 0; i < 6; i++) {
      const shift = Math.sin(t / 1400 + i) * 60;
      const rx = 200 + i * 300 + shift;
      const rayGrad = ctx.createLinearGradient(rx, 0, rx + 120, FLOOR_Y);
      rayGrad.addColorStop(0, 'rgba(130, 245, 255, 0.22)');
      rayGrad.addColorStop(1, 'rgba(130, 245, 255, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx - 50, 0);
      ctx.lineTo(rx + 90, 0);
      ctx.lineTo(rx + 250, FLOOR_Y);
      ctx.lineTo(rx - 20, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Swaying kelp silhouettes
    for (const k of SEED_DATA.kelps) {
      ctx.strokeStyle = k.c;
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(k.x, FLOOR_Y);
      const sway = Math.sin(t / 800 + k.p) * 35;
      ctx.bezierCurveTo(
        k.x + sway * 0.5,
        FLOOR_Y - k.h * 0.35,
        k.x - sway,
        FLOOR_Y - k.h * 0.7,
        k.x + sway * 0.8,
        FLOOR_Y - k.h
      );
      ctx.stroke();
    }

    // Rising bubbles
    if (showParticles) {
      for (const b of SEED_DATA.bubbles) {
        const by = FLOOR_Y - (((b.y + (t / 1000) * b.speed) % FLOOR_Y));
        const bx = b.x + Math.sin(t / 500 + b.p) * 18;
        ctx.strokeStyle = 'rgba(200, 250, 255, 0.55)';
        ctx.fillStyle = 'rgba(200, 250, 255, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.35, by - b.r * 0.35, b.r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.decor === 'castle') {
    // Glowing moon halo
    ctx.save();
    const moonGrad = ctx.createRadialGradient(1660, 170, 20, 1660, 170, 240);
    moonGrad.addColorStop(0, 'rgba(255, 240, 180, 0.45)');
    moonGrad.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(1660, 170, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.arc(1660, 170, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant castle silhouettes
    ctx.fillStyle = 'rgba(18, 12, 42, 0.65)';
    const towers = [
      { x: 60, w: 90, h: 310 },
      { x: 140, w: 120, h: 240 },
      { x: 1680, w: 110, h: 280 },
      { x: 1780, w: 95, h: 340 },
    ];
    for (const tw of towers) {
      ctx.fillRect(tw.x, FLOOR_Y - tw.h, tw.w, tw.h);
      ctx.beginPath();
      ctx.moveTo(tw.x - 10, FLOOR_Y - tw.h);
      ctx.lineTo(tw.x + tw.w / 2, FLOOR_Y - tw.h - 75);
      ctx.lineTo(tw.x + tw.w + 10, FLOOR_Y - tw.h);
      ctx.closePath();
      ctx.fill();
      // Lit tiny window
      ctx.fillStyle = 'rgba(255, 212, 59, 0.75)';
      ctx.beginPath();
      ctx.arc(tw.x + tw.w / 2, FLOOR_Y - tw.h + 65, 11, Math.PI, 0);
      ctx.lineTo(tw.x + tw.w / 2 + 11, FLOOR_Y - tw.h + 90);
      ctx.lineTo(tw.x + tw.w / 2 - 11, FLOOR_Y - tw.h + 90);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(18, 12, 42, 0.65)';
    }

    // Glowing fireflies
    if (showParticles) {
      for (const f of SEED_DATA.fireflies) {
        const fx = f.x + Math.sin(t / 1100 + f.p) * 35;
        const fy = f.y + Math.cos(t / 900 + f.p) * 28;
        const glow = 0.25 + 0.75 * Math.abs(Math.sin(t / 450 + f.p));
        ctx.fillStyle = `rgba(255, 224, 102, ${glow * 0.28})`;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 240, 150, ${glow})`;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.decor === 'jungle') {
    // Distant volcano silhouette
    ctx.fillStyle = 'rgba(24, 48, 36, 0.72)';
    ctx.beginPath();
    ctx.moveTo(1480, FLOOR_Y);
    ctx.lineTo(1650, 560);
    ctx.lineTo(1750, 560);
    ctx.lineTo(1920, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    // Volcano crater glow
    const vGlow = ctx.createRadialGradient(1700, 560, 10, 1700, 560, 140);
    vGlow.addColorStop(0, 'rgba(255, 120, 30, 0.65)');
    vGlow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = vGlow;
    ctx.beginPath();
    ctx.arc(1700, 560, 140, 0, Math.PI * 2);
    ctx.fill();

    // Jungle palm fronds framing edges
    ctx.fillStyle = 'rgba(20, 75, 45, 0.55)';
    for (let i = 0; i < 5; i++) {
      const ang = -0.4 + i * 0.28 + Math.sin(t / 1200 + i) * 0.04;
      ctx.save();
      ctx.translate(0, 120);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(160, 0, 190, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (showParticles) {
      for (const e of SEED_DATA.embers) {
        const ey = FLOOR_Y - ((e.y + (t / 1000) * e.speed) % FLOOR_Y);
        const ex = e.x + Math.sin(t / 600 + e.p) * 24;
        ctx.fillStyle = 'rgba(255, 175, 70, 0.65)';
        ctx.beginPath();
        ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme.decor === 'snow') {
    // Flowing Aurora Borealis ribbons
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      ctx.save();
      ctx.beginPath();
      const baseY = 140 + rIdx * 85;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= CANVAS_W; x += 80) {
        const y = baseY + Math.sin(x / 260 + t / 1400 + rIdx) * 45;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        rIdx === 0
          ? 'rgba(100, 255, 200, 0.16)'
          : rIdx === 1
          ? 'rgba(116, 192, 252, 0.15)'
          : 'rgba(177, 151, 252, 0.14)';
      ctx.lineWidth = 75;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Snowy mountain silhouettes
    ctx.fillStyle = 'rgba(190, 225, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(260, 620);
    ctx.lineTo(540, FLOOR_Y);
    ctx.lineTo(1460, FLOOR_Y);
    ctx.lineTo(1710, 580);
    ctx.lineTo(CANVAS_W, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    if (showParticles) {
      for (const sf of SEED_DATA.snowflakes) {
        const sy = (sf.y + (t / 1000) * sf.speed) % FLOOR_Y;
        const sx = (sf.x + Math.sin(t / 700 + sf.p) * 32 + CANVAS_W) % CANVAS_W;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(sx, sy, sf.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Soft ambient dust motes for light themes
  if (showParticles && (theme.decor === 'dots' || theme.decor === 'candy')) {
    for (const m of SEED_DATA.dustMotes) {
      const mx = m.x + Math.sin(t / 1200 + m.p) * 20;
      const my = m.y + Math.cos(t / 1000 + m.p) * 16;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFloor(ctx: CanvasRenderingContext2D, t: number, theme: ThemeConfig) {
  ctx.fillStyle = theme.base;
  ctx.fillRect(0, FLOOR_Y - 42, CANVAS_W, 42);
  ctx.fillStyle = 'rgba(0,0,0,.06)';
  ctx.fillRect(0, FLOOR_Y - 42, CANVAS_W, 6);

  if (theme.floor === 'wood') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#d19a66');
    fg.addColorStop(1, '#a9713f');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    ctx.strokeStyle = 'rgba(90,50,20,.28)';
    ctx.lineWidth = 4;
    for (let y = FLOOR_Y + 50; y < CANVAS_H; y += 52) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
  } else if (theme.floor === 'grass') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#86cf58');
    fg.addColorStop(1, '#5fa83c');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    for (const f of SEED_DATA.flowers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.s, f.s);
      ctx.fillStyle = f.c;
      for (let p = 0; p < 5; p++) {
        const a = (Math.PI * 2 * p) / 5 + t / 2000;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd93d';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme.floor === 'moon') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#c6c9d6');
    fg.addColorStop(1, '#8f95ab');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    ctx.fillStyle = 'rgba(70,75,100,.35)';
    for (let i = 0; i < 12; i++) {
      const x = (i * 211 + 80) % CANVAS_W;
      const y = FLOOR_Y + 30 + ((i * 97) % (CANVAS_H - FLOOR_Y - 70));
      const r = 14 + ((i * 13) % 26);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.floor === 'candy') {
    ctx.fillStyle = '#fff6fa';
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    const ts = 76;
    for (let y = FLOOR_Y, ry = 0; y < CANVAS_H; y += ts, ry++) {
      for (let x = 0, rx = 0; x < CANVAS_W; x += ts, rx++) {
        if ((rx + ry) % 2 === 0) {
          ctx.fillStyle = '#ffd6e8';
          ctx.fillRect(x, y, Math.min(ts, CANVAS_W - x), Math.min(ts, CANVAS_H - y));
        }
      }
    }
    for (const l of SEED_DATA.lollis) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.scale(l.s, l.s);
      ctx.strokeStyle = '#c9a520';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 46);
      ctx.stroke();
      ctx.fillStyle = l.c;
      ctx.beginPath();
      ctx.arc(0, -6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -6, 15, 0.4, 3.4);
      ctx.stroke();
      ctx.restore();
    }
  } else if (theme.floor === 'sand') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#f4d58d');
    fg.addColorStop(1, '#d9ab5b');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 150 + 40) % CANVAS_W, FLOOR_Y + 45 + (i % 3) * 32, 36, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.floor === 'cobble') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#4a4369');
    fg.addColorStop(1, '#2c2642');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    ctx.strokeStyle = 'rgba(20, 15, 35, 0.5)';
    ctx.lineWidth = 4;
    for (let y = FLOOR_Y + 35; y < CANVAS_H; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }
  } else if (theme.floor === 'moss') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#6a994e');
    fg.addColorStop(1, '#386641');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
  } else if (theme.floor === 'ice') {
    const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
    fg.addColorStop(0, '#e7f5ff');
    fg.addColorStop(1, '#a5d8ff');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 10; i++) {
      const rx = i * 210;
      ctx.beginPath();
      ctx.moveTo(rx, FLOOR_Y);
      ctx.lineTo(rx + 60, FLOOR_Y);
      ctx.lineTo(rx - 20, CANVAS_H);
      ctx.lineTo(rx - 80, CANVAS_H);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/* ============ MAZE BOARD & 6 WALL STYLES (WITH VIEWPORT CULLING) ============ */
function getVisibleBounds(state: RenderContextState): ViewBounds {
  const { metrics: m, camX, camY, camZoom, effects } = state;
  const useCam = m.isHuge || (effects.cameraFollow && camZoom > 1.001);
  if (!useCam) {
    return {
      minRow: 0,
      maxRow: m.rows - 1,
      minCol: 0,
      maxCol: m.cols - 1,
      left: 0,
      right: CANVAS_W,
      top: 0,
      bottom: CANVAS_H,
    };
  }
  const halfW = CANVAS_W / (2 * camZoom);
  const halfH = CANVAS_H / (2 * camZoom);
  const left = camX - halfW - m.cell * 2;
  const right = camX + halfW + m.cell * 2;
  const top = camY - halfH - m.cell * 2;
  const bottom = camY + halfH + m.cell * 2;

  return {
    minCol: clamp(Math.floor((left - m.ox) / m.cell), 0, m.cols - 1),
    maxCol: clamp(Math.ceil((right - m.ox) / m.cell), 0, m.cols - 1),
    minRow: clamp(Math.floor((top - m.oy) / m.cell), 0, m.rows - 1),
    maxRow: clamp(Math.ceil((bottom - m.oy) / m.cell), 0, m.rows - 1),
    left,
    right,
    top,
    bottom,
  };
}

function buildWallSegments(
  grid: MazeCell[][],
  m: MazeMetrics,
  bounds: ViewBounds,
  offX = 0,
  offY = 0
) {
  const segs: Array<[number, number, number, number]> = [];
  for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
    for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
      const x = m.ox + c * m.cell + offX;
      const y = m.oy + r * m.cell + offY;
      const w = grid[r][c];
      if (w.n) segs.push([x, y, x + m.cell, y]);
      if (w.w) segs.push([x, y, x, y + m.cell]);
      if (r === m.rows - 1 && w.s) segs.push([x, y + m.cell, x + m.cell, y + m.cell]);
      if (c === m.cols - 1 && w.e) segs.push([x + m.cell, y, x + m.cell, y + m.cell]);
    }
  }
  return segs;
}

function strokeSegs(ctx: CanvasRenderingContext2D, segs: Array<[number, number, number, number]>) {
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segs) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
}

function drawMazeWalls(
  ctx: CanvasRenderingContext2D,
  grid: MazeCell[][],
  m: MazeMetrics,
  bounds: ViewBounds,
  theme: ThemeConfig,
  effects: VisualEffectsConfig,
  t: number
) {
  const style = effects.wallStyle;
  const thick = Math.max(6, m.cell * 0.14);
  const segs = buildWallSegments(grid, m, bounds, 0, 0);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === '3d') {
    ctx.strokeStyle = 'rgba(15, 10, 25, 0.25)';
    ctx.lineWidth = thick * 1.15;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 5, 9));

    ctx.strokeStyle = theme.wallShadow;
    ctx.lineWidth = thick * 1.05;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 0, 4));

    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = thick;
    strokeSegs(ctx, segs);

    ctx.strokeStyle = theme.wallHighlight;
    ctx.lineWidth = Math.max(2.5, thick * 0.34);
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, -1, -2));
  } else if (style === 'hedge') {
    ctx.strokeStyle = 'rgba(10, 40, 15, 0.28)';
    ctx.lineWidth = thick * 1.4;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 4, 7));

    ctx.strokeStyle = '#1b5e20';
    ctx.lineWidth = thick * 1.28;
    strokeSegs(ctx, segs);

    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = thick * 0.96;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 0, -1));

    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    const step = Math.max(14, m.cell * 0.28);
    for (const [x1, y1, x2, y2] of segs) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const count = Math.max(2, Math.round(len / step));
      for (let i = 0; i <= count; i++) {
        const p = i / count;
        const lx = x1 + (x2 - x1) * p;
        const ly = y1 + (y2 - y1) * p - 2;
        ctx.moveTo(lx + thick * 0.34, ly);
        ctx.arc(lx, ly, thick * 0.34, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  } else if (style === 'neon') {
    const pulse = 0.8 + 0.2 * Math.sin(t / 300);
    ctx.shadowColor = theme.wallColor;
    ctx.shadowBlur = 22 * pulse;

    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = thick * 0.95;
    strokeSegs(ctx, segs);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, thick * 0.32);
    strokeSegs(ctx, segs);
  } else if (style === 'wood') {
    ctx.strokeStyle = 'rgba(40, 20, 5, 0.28)';
    ctx.lineWidth = thick * 1.15;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 4, 7));

    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = thick * 1.08;
    strokeSegs(ctx, segs);

    ctx.strokeStyle = '#c88d55';
    ctx.lineWidth = thick * 0.8;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 0, -1));

    ctx.strokeStyle = '#e7b98a';
    ctx.lineWidth = Math.max(2, thick * 0.26);
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, -1, -2.5));
  } else if (style === 'crystal') {
    ctx.shadowColor = theme.wallHighlight;
    ctx.shadowBlur = 14;

    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = thick * 1.05;
    strokeSegs(ctx, segs);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.lineWidth = thick * 0.52;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, -1, -1.5));

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, thick * 0.18);
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, -2, -2.5));
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,.2)';
    ctx.lineWidth = thick * 1.25;
    strokeSegs(ctx, buildWallSegments(grid, m, bounds, 3, 5));

    ctx.strokeStyle = '#1e1b2e';
    ctx.lineWidth = thick * 1.12;
    strokeSegs(ctx, segs);

    ctx.strokeStyle = theme.wallColor;
    ctx.lineWidth = thick * 0.78;
    strokeSegs(ctx, segs);
  }

  ctx.restore();
}

function drawMazeBoard(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  bounds: ViewBounds
) {
  const { metrics: m, grid, theme, effects } = state;

  // Board drop shadow
  ctx.fillStyle = 'rgba(15, 10, 25, 0.24)';
  roundRectPath(ctx, m.ox - 42 + 10, m.oy - 42 + 18, m.mazeW + 84, m.mazeH + 84, 34);
  ctx.fill();

  // Board surface
  const isNeon = effects.wallStyle === 'neon';
  const bg = ctx.createLinearGradient(0, m.oy - 40, 0, m.oy + m.mazeH + 40);
  if (isNeon && !theme.isDark) {
    bg.addColorStop(0, '#181430');
    bg.addColorStop(1, '#100d24');
  } else {
    bg.addColorStop(0, theme.boardA);
    bg.addColorStop(1, theme.boardB);
  }
  ctx.fillStyle = bg;
  roundRectPath(ctx, m.ox - 40, m.oy - 40, m.mazeW + 80, m.mazeH + 80, 30);
  ctx.fill();

  // Subtle checkerboard grid floor inside maze (culled to visible bounds)
  ctx.save();
  roundRectPath(ctx, m.ox, m.oy, m.mazeW, m.mazeH, 12);
  ctx.clip();
  ctx.fillStyle = isNeon || theme.isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.03)';
  for (let r = bounds.minRow; r <= bounds.maxRow; r++) {
    for (let c = bounds.minCol; c <= bounds.maxCol; c++) {
      if ((r + c) % 2 === 0) {
        ctx.fillRect(m.ox + c * m.cell, m.oy + r * m.cell, m.cell, m.cell);
      }
    }
  }
  ctx.restore();

  // Board frame
  ctx.lineWidth = 10;
  ctx.strokeStyle = theme.boardEdge;
  roundRectPath(ctx, m.ox - 40, m.oy - 40, m.mazeW + 80, m.mazeH + 80, 30);
  ctx.stroke();

  drawMazeWalls(ctx, grid, m, bounds, theme, effects, t);
}

/* ============ TRAILS, CRUMBS, HOLE, CHEESE ============ */
function drawTrail(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  bounds: ViewBounds
) {
  const { metrics: m, path, mouse, theme, effects, footprints } = state;
  const walkStart = effects.showIntroCard ? WALK_START : 800;
  const local = clamp(t - walkStart, 0, m.nodeTimes[m.nodeTimes.length - 1]);
  if (local <= 0) return;

  if (effects.trailStyle === 'footprints') {
    ctx.save();
    for (const fp of footprints) {
      if (fp.x < bounds.left || fp.x > bounds.right || fp.y < bounds.top || fp.y > bounds.bottom) {
        continue;
      }
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.fillStyle = theme.isDark
        ? `rgba(255, 220, 120, ${fp.alpha * 0.7})`
        : `rgba(120, 75, 45, ${fp.alpha * 0.45})`;
      const s = Math.max(4, m.cell * 0.065);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.2, s * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 1.2, -s * 0.6, s * 0.4, 0, Math.PI * 2);
      ctx.arc(s * 1.4, 0, s * 0.4, 0, Math.PI * 2);
      ctx.arc(s * 1.2, s * 0.6, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const buildPath = () => {
    ctx.beginPath();
    const [sx, sy] = getCellCenter(path[0], m);
    ctx.moveTo(sx, sy);
    for (let k = 0; k < mouse.seg; k++) {
      const [px, py] = getCellCenter(path[k + 1], m);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(mouse.x, mouse.y);
  };

  if (effects.trailStyle === 'rainbow') {
    const grad = m.isHuge
      ? ctx.createLinearGradient(bounds.left, bounds.top, bounds.right, bounds.bottom)
      : ctx.createLinearGradient(m.ox, m.oy, m.ox + m.mazeW, m.oy + m.mazeH);
    grad.addColorStop(0, '#ff6b6b');
    grad.addColorStop(0.25, '#ffd93d');
    grad.addColorStop(0.5, '#6bcb77');
    grad.addColorStop(0.75, '#4d96ff');
    grad.addColorStop(1, '#b983ff');
    ctx.shadowColor = 'rgba(255, 217, 61, 0.5)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(7, m.cell * 0.16);
    buildPath();
    ctx.stroke();
  } else if (effects.trailStyle === 'sparkles') {
    ctx.strokeStyle = theme.trail;
    ctx.lineWidth = Math.max(5, m.cell * 0.1);
    ctx.shadowColor = theme.trail;
    ctx.shadowBlur = 16;
    buildPath();
    ctx.stroke();

    // Sparkling stars along visited nodes (culled to visible bounds)
    for (let k = 0; k <= mouse.seg; k++) {
      const [px, py] = getCellCenter(path[k], m);
      if (px < bounds.left || px > bounds.right || py < bounds.top || py > bounds.bottom) {
        continue;
      }
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t / 250 + k));
      drawStar(ctx, px, py, Math.max(5, m.cell * 0.11) * pulse, '#fff3bf');
    }
  } else {
    ctx.strokeStyle = theme.trail;
    ctx.lineWidth = Math.max(6, m.cell * 0.14);
    ctx.setLineDash([m.cell * 0.08, m.cell * 0.22]);
    buildPath();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCrumbs(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  bounds: ViewBounds
) {
  if (!state.effects.collectibleCrumbs) return;
  const { crumbs, metrics: m } = state;

  for (let i = 0; i < crumbs.length; i++) {
    const crumb = crumbs[i];
    const [cx, cy] = getCellCenter([crumb.row, crumb.col], m);
    if (cx < bounds.left || cx > bounds.right || cy < bounds.top || cy > bounds.bottom) {
      continue;
    }

    if (crumb.collectedAt !== null) {
      const elapsed = t - crumb.collectedAt;
      if (elapsed > 450) continue;
      const p = elapsed / 450;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      drawStar(ctx, cx, cy - p * m.cell * 0.55, m.cell * 0.18 * (1 + p * 0.5), '#ffd93d');
      ctx.restore();
      continue;
    }

    const bob = Math.sin(t / 260 + i) * m.cell * 0.06;
    const r = m.cell * 0.16;

    ctx.save();
    ctx.translate(cx, cy + bob);
    if (crumb.type === 'star') {
      ctx.shadowColor = 'rgba(255, 217, 61, 0.7)';
      ctx.shadowBlur = 10;
      drawStar(ctx, 0, 0, r * 1.15, '#ffd93d');
    } else {
      ctx.fillStyle = '#ffd93d';
      ctx.strokeStyle = '#d98e2b';
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.7);
      ctx.lineTo(r * 0.9, -r * 0.8);
      ctx.lineTo(r, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawHazards(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  bounds: ViewBounds
) {
  if (!state.effects.dangerousHazards) return;
  const { hazards, metrics: m } = state;
  const s = m.cell * 0.34;

  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    const [hx, hy] = getCellCenter([h.row, h.col], m);
    if (hx < bounds.left || hx > bounds.right || hy < bounds.top || hy > bounds.bottom) {
      continue;
    }

    ctx.save();
    ctx.translate(hx, hy);

    // Subtle red warning aura on floor
    ctx.fillStyle = 'rgba(235, 55, 65, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.45, s * 0.85, s * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    if (h.type === 'cat_paw') {
      // Moving tabby cat paw reaching & swiping inside the wrong corridor
      const lunge = Math.sin(t / 210 + h.phase);
      const extend = (lunge * 0.5 + 0.5) * s * 0.55;
      const swipeAngle = Math.sin(t / 300 + h.phase) * 0.28;

      ctx.rotate(h.angle + swipeAngle);
      ctx.translate(-s * 0.35 + extend, 0);

      // Claw swipe motion arc when lunging forward
      if (lunge > 0.35) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${(lunge - 0.35) * 0.8})`;
        ctx.lineWidth = Math.max(2, s * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(s * 0.52, 0, s * 0.55, -0.5, 0.5);
        ctx.stroke();
      }

      // Fuzzy orange tabby arm
      ctx.fillStyle = '#f59f42';
      ctx.strokeStyle = '#9c5214';
      ctx.lineWidth = Math.max(2, s * 0.08);
      roundRectPath(ctx, -s * 0.95, -s * 0.36, s * 1.15, s * 0.72, s * 0.34);
      ctx.fill();
      ctx.stroke();

      // Tabby stripes
      ctx.fillStyle = '#c96a1b';
      ctx.fillRect(-s * 0.65, -s * 0.32, s * 0.14, s * 0.22);
      ctx.fillRect(-s * 0.35, -s * 0.32, s * 0.14, s * 0.22);

      // Fluffy paw pad + claws
      ctx.fillStyle = '#ffd8a8';
      ctx.beginPath();
      ctx.arc(s * 0.28, 0, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pink toe beans
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(s * 0.18, 0, s * 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Sharp extending claws
      const clawExt = s * (0.22 + (lunge * 0.5 + 0.5) * 0.26);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = Math.max(1.2, s * 0.04);
      [-0.24, -0.08, 0.08, 0.24].forEach((offsetY) => {
        ctx.beginPath();
        ctx.moveTo(s * 0.56, offsetY * s - s * 0.05);
        ctx.lineTo(s * 0.56 + clawExt, offsetY * s);
        ctx.lineTo(s * 0.56, offsetY * s + s * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else if (h.type === 'poison') {
      // Bubbling poison flask
      const wobble = Math.sin(t / 280 + h.phase) * 0.08;
      ctx.rotate(wobble);

      // Toxic bubbles rising above flask
      for (let b = 0; b < 3; b++) {
        const bp = ((t / 900 + h.phase + b * 0.33) % 1);
        const bx = Math.sin(bp * 6 + b) * s * 0.2;
        const by = -s * 0.72 - bp * s * 0.55;
        ctx.fillStyle = `rgba(130, 255, 80, ${(1 - bp) * 0.85})`;
        ctx.beginPath();
        ctx.arc(bx, by, s * (0.12 - bp * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }

      // Cork
      ctx.fillStyle = '#b07d4f';
      roundRectPath(ctx, -s * 0.18, -s * 0.88, s * 0.36, s * 0.24, s * 0.06);
      ctx.fill();

      // Bottle neck & round glass body
      ctx.fillStyle = '#3b2459';
      ctx.strokeStyle = '#c49bff';
      ctx.lineWidth = Math.max(2, s * 0.08);
      roundRectPath(ctx, -s * 0.22, -s * 0.68, s * 0.44, s * 0.34, s * 0.08);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing neon-green toxic liquid inside bottom half
      ctx.fillStyle = '#69f042';
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.48, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();

      // Mini skull badge
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.09, s * 0.15, s * 0.18, s * 0.11);
      ctx.fillStyle = '#2b133d';
      ctx.beginPath();
      ctx.arc(-s * 0.06, s * 0.04, s * 0.045, 0, Math.PI * 2);
      ctx.arc(s * 0.06, s * 0.04, s * 0.045, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === 'green_cheese') {
      // Spoiled moldy green cheese with stink waves & flies
      const bob = Math.sin(t / 280 + h.phase) * s * 0.06;
      ctx.translate(0, bob);

      // Green cheese wedge
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, s * 0.45);
      ctx.lineTo(s * 0.62, -s * 0.48);
      ctx.lineTo(s * 0.68, s * 0.45);
      ctx.closePath();
      ctx.fillStyle = '#74c64b';
      ctx.fill();
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.strokeStyle = '#3b6e22';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Moldy dark green spots
      ctx.fillStyle = '#3e7a24';
      [
        [-0.14, 0.18, 0.12],
        [0.24, 0.12, 0.09],
        [0.4, 0.28, 0.07],
      ].forEach(([cx, cy, cr]) => {
        ctx.beginPath();
        ctx.arc(cx * s, cy * s, cr * s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Wavy green stink lines
      ctx.strokeStyle = 'rgba(130, 235, 70, 0.85)';
      ctx.lineWidth = Math.max(1.8, s * 0.07);
      ctx.lineCap = 'round';
      for (let w = -1; w <= 1; w += 2) {
        const sx = w * s * 0.24;
        const wave = Math.sin(t / 180 + w + h.phase) * s * 0.12;
        ctx.beginPath();
        ctx.moveTo(sx, -s * 0.2);
        ctx.quadraticCurveTo(sx + wave, -s * 0.5, sx - wave, -s * 0.82);
        ctx.stroke();
      }

      // Orbiting buzz flies
      for (let f = 0; f < 2; f++) {
        const fa = t / 180 + h.phase + f * Math.PI;
        const fx = Math.cos(fa) * s * 0.65;
        const fy = -s * 0.35 + Math.sin(fa * 2) * s * 0.22;
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(2, s * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.type === 'mousetrap') {
      // Wooden spring-loaded mousetrap that twitches menacingly
      const twitch = Math.sin(t / 110 + h.phase) > 0.85 ? (Math.random() - 0.5) * 0.14 : 0;
      ctx.rotate(-0.2 + twitch);

      // Wooden board
      ctx.fillStyle = '#d49a5a';
      ctx.strokeStyle = '#6d441e';
      ctx.lineWidth = Math.max(2, s * 0.08);
      roundRectPath(ctx, -s * 0.65, -s * 0.38, s * 1.3, s * 0.76, s * 0.1);
      ctx.fill();
      ctx.stroke();

      // Metallic snap bar
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(2.5, s * 0.1);
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.28);
      ctx.lineTo(-s * 0.45, s * 0.28);
      ctx.lineTo(s * 0.15, s * 0.28);
      ctx.stroke();

      // Spring coil
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(2, s * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      ctx.stroke();

      // Bait plate
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(s * 0.36, 0, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === 'spikes') {
      // Spinning sawblade / sharp danger spikes
      ctx.rotate(t / 150 + h.phase);
      const teeth = 8;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(2, s * 0.07);
      ctx.beginPath();
      for (let k = 0; k < teeth * 2; k++) {
        const rad = k % 2 === 0 ? s * 0.78 : s * 0.42;
        const ang = (Math.PI * 2 * k) / (teeth * 2);
        if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cartoon bomb with sizzling spark fuse
      const pulse = 1 + 0.06 * Math.sin(t / 140 + h.phase);
      ctx.scale(pulse, pulse);

      // Fuse
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = Math.max(2, s * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.45);
      ctx.quadraticCurveTo(s * 0.42, -s * 0.78, s * 0.62, -s * 0.64);
      ctx.stroke();

      // Fuse spark
      const sparkR = s * (0.16 + 0.08 * Math.sin(t / 55 + h.phase));
      drawStar(ctx, s * 0.64, -s * 0.64, sparkR, '#ffd93d');
      drawStar(ctx, s * 0.64, -s * 0.64, sparkR * 0.55, '#ff4d4d');

      // Fuse cap
      ctx.fillStyle = '#64748b';
      roundRectPath(ctx, -s * 0.16, -s * 0.58, s * 0.34, s * 0.2, s * 0.05);
      ctx.fill();

      // Bomb sphere
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(2, s * 0.08);
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Specular shine
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.2, -s * 0.1, s * 0.16, s * 0.09, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawHole(ctx: CanvasRenderingContext2D, m: MazeMetrics, path: [number, number][]) {
  const [hx, hy] = getCellCenter(path[0], m);
  const r = m.cell * 0.34;
  ctx.fillStyle = '#4a3520';
  ctx.beginPath();
  ctx.moveTo(hx - r, hy + r * 0.9);
  ctx.arc(hx, hy + r * 0.9, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#23170d';
  ctx.beginPath();
  ctx.arc(hx, hy + r * 0.9, r * 0.72, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
}

function drawCheese(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { metrics: m, path, effects } = state;
  const [gx, gy] = getCellCenter(path[path.length - 1], m);
  const s = m.cell * 0.64 * (1 + 0.05 * Math.sin(t / 280));

  ctx.save();
  ctx.translate(gx, gy + s * 0.14);

  // Radiant golden goal aura
  if (effects.godRays) {
    const aura = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 1.45);
    aura.addColorStop(0, 'rgba(255, 224, 90, 0.55)');
    aura.addColorStop(1, 'rgba(255, 224, 90, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(60,30,10,.18)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.45, s * 0.6, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-s * 0.6, s * 0.4);
  ctx.lineTo(s * 0.55, -s * 0.45);
  ctx.lineTo(s * 0.6, s * 0.4);
  ctx.closePath();
  ctx.fillStyle = '#ffcf4d';
  ctx.fill();
  ctx.lineWidth = s * 0.07;
  ctx.strokeStyle = '#d98e2b';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.fillStyle = '#f2a93b';
  [
    [-0.15, 0.15, 0.1],
    [0.2, 0.1, 0.08],
    [0.35, 0.25, 0.06],
  ].forEach(([hx, hy, hr]) => {
    ctx.beginPath();
    ctx.arc(hx * s, hy * s, hr * s, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

/* ============ MILO CHARACTER + ACCESSORIES ============ */
function drawMouseAccessory(ctx: CanvasRenderingContext2D, theme: ThemeConfig, t: number) {
  const acc = theme.accessory;
  if (acc === 'helmet') {
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 235, 255, 0.85)';
    ctx.fillStyle = 'rgba(140, 235, 255, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(36, -62, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(22, -84, 12, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (acc === 'crown') {
    ctx.save();
    ctx.translate(30, -92);
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#d98e2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-18, -16);
    ctx.lineTo(-6, -4);
    ctx.lineTo(0, -20);
    ctx.lineTo(6, -4);
    ctx.lineTo(18, -16);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'wizard') {
    ctx.save();
    ctx.translate(28, -88);
    ctx.fillStyle = '#5f3dc4';
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 4, 28, 7, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.lineTo(-2, -38);
    ctx.lineTo(16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'explorer') {
    ctx.save();
    ctx.translate(30, -86);
    ctx.fillStyle = '#d4a373';
    ctx.strokeStyle = '#6c4827';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 4, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, 16, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'beanie') {
    ctx.save();
    ctx.translate(30, -84);
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.arc(0, 4, 20, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-20, 0, 40, 7);
    ctx.beginPath();
    ctx.arc(0, -18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (acc === 'snorkel') {
    ctx.save();
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, -55);
    ctx.lineTo(14, -55);
    ctx.lineTo(14, -104 + Math.sin(t / 220) * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(130, 247, 255, 0.55)';
    ctx.strokeStyle = '#38d9a9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(42, -66, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (acc === 'cap') {
    ctx.save();
    ctx.translate(30, -84);
    ctx.fillStyle = '#4d96ff';
    ctx.beginPath();
    ctx.arc(0, 2, 19, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.ellipse(16, 2, 16, 5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMouseChar(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { mouse: m, metrics, theme, effects } = state;
  const cell = metrics.cell;
  const sc = cell / 165;
  const bob = m.pose === 'walk' ? Math.abs(Math.sin(m.phase)) * 8 * sc : Math.sin(t / 700) * 3 * sc;

  ctx.save();
  ctx.translate(m.x, m.y + cell * 0.3 - m.jump * 0.6 - bob);

  // Night mode glowing aura behind Milo
  if (effects.nightMode) {
    const pulse = 1 + 0.08 * Math.sin(t / 220);
    const auraR = cell * 1.15 * pulse;
    const aura = ctx.createRadialGradient(0, -cell * 0.2, cell * 0.1, 0, -cell * 0.2, auraR);
    aura.addColorStop(0, 'rgba(255, 240, 150, 0.72)');
    aura.addColorStop(0.45, 'rgba(255, 210, 90, 0.28)');
    aura.addColorStop(1, 'rgba(255, 210, 90, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -cell * 0.2, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(20,10,5,.2)';
  ctx.beginPath();
  ctx.ellipse(0, m.jump * 0.6 + cell * 0.16, cell * 0.34, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(m.dir * sc * m.squashX, sc * m.squashY);
  if (m.pose === 'walk') ctx.rotate(0.055 * Math.sin(m.phase * 2));
  if (m.pose === 'cheer') ctx.rotate(Math.sin(t / 150) * 0.07);

  if (effects.nightMode) {
    ctx.shadowColor = 'rgba(255, 232, 130, 0.85)';
    ctx.shadowBlur = 18;
  }

  const body = '#9aa2c8';
  const light = '#eef0fb';
  const pink = '#f7a8b8';
  const wag = Math.sin((m.pose === 'idle' ? t / 300 : m.phase) * 1.6) * 13;

  // Tail
  ctx.strokeStyle = pink;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-42, -18);
  ctx.bezierCurveTo(-92, -6, -108, -52 + wag, -74, -72 + wag);
  ctx.stroke();

  // Feet
  const sw = m.pose === 'walk' ? Math.sin(m.phase) * 11 : 0;
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.ellipse(10 + sw, -5, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-16 - sw, -5, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(0,0,0,.2)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-6, -34, 44, 31, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(0, -26, 26, 18, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Arms
  ctx.strokeStyle = body;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  if (m.pose === 'cheer') {
    const w2 = Math.sin(t / 120) * 9;
    ctx.beginPath();
    ctx.moveTo(6, -46);
    ctx.lineTo(-4, -78 + w2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(20, -46);
    ctx.lineTo(30, -78 - w2);
    ctx.stroke();
    ctx.fillStyle = pink;
    ctx.beginPath();
    ctx.arc(-4, -80 + w2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, -80 - w2, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const swA = m.pose === 'walk' ? Math.sin(m.phase) * 8 : 0;
    ctx.beginPath();
    ctx.moveTo(8, -40);
    ctx.lineTo(20 + swA, -24);
    ctx.stroke();
    ctx.fillStyle = pink;
    ctx.beginPath();
    ctx.arc(21 + swA, -23, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = body;
  ctx.strokeStyle = 'rgba(0,0,0,.2)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(32, -60, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears with subtle bounce
  const earFlop = m.pose === 'walk' ? Math.sin(m.phase * 2) * 2.5 : 0;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(18, -86 + earFlop, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(40, -90 - earFlop * 0.5, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(19, -85 + earFlop, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(40, -89 - earFlop * 0.5, 8, 0, Math.PI * 2);
  ctx.fill();

  // Snout & nose
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(50, -54, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(60, -56, 6, 0, Math.PI * 2);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = 'rgba(40,30,60,.5)';
  ctx.lineWidth = 2;
  [
    [-8, 0],
    [0, 6],
    [8, 12],
  ].forEach(([dy, dx]) => {
    ctx.beginPath();
    ctx.moveTo(58, -54 + dy * 0.4);
    ctx.lineTo(84 + dx * 0.3, -58 + dy);
    ctx.stroke();
  });

  // Eyes
  const blink = (t / 1000 + 2.2) % 3.4 < 0.13;
  if (blink) {
    ctx.strokeStyle = '#2b2340';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(34, -66);
    ctx.lineTo(46, -66);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2b2340';
    ctx.beginPath();
    ctx.arc(41, -66, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(43, -68, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (m.pose === 'cheer') {
    ctx.strokeStyle = '#2b2340';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(50, -48, 7, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,140,160,.38)';
  ctx.beginPath();
  ctx.arc(34, -48, 7, 0, Math.PI * 2);
  ctx.fill();

  if (effects.thematicHat) {
    drawMouseAccessory(ctx, theme, t);
  }

  ctx.restore();

  // Thinking "?" bubble on turns
  if (m.pausing) {
    const by = m.y - cell * 0.62 + Math.sin(t / 200) * 6;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#c9bde8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(m.x + m.dir * cell * 0.25, by, cell * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m.x + m.dir * cell * 0.12, by + cell * 0.22, cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7b5cd6';
    ctx.font = `700 ${Math.max(14, Math.round(cell * 0.3))}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', m.x + m.dir * cell * 0.25, by + 2);
    ctx.restore();
  }
}

/* ============ MINIMAP RADAR FOR 100x90 LABYRINTH ============ */
export function buildMinimapCanvas(
  grid: MazeCell[][],
  rows: number,
  cols: number,
  theme: ThemeConfig
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cvs = document.createElement('canvas');
  const pad = 8;
  const w = 240;
  const h = Math.round((rows / cols) * (w - pad * 2) + pad * 2);
  cvs.width = w;
  cvs.height = h;
  const mctx = cvs.getContext('2d');
  if (!mctx) return null;

  mctx.fillStyle = theme.isDark ? 'rgba(12, 16, 30, 0.82)' : 'rgba(20, 24, 38, 0.78)';
  roundRectPath(mctx, 0, 0, w, h, 14);
  mctx.fill();

  const innerW = w - pad * 2;
  const cw = innerW / cols;
  const ch = (h - pad * 2) / rows;

  mctx.strokeStyle = theme.wallHighlight;
  mctx.globalAlpha = 0.55;
  mctx.lineWidth = Math.max(0.7, cw * 0.35);
  mctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cw;
      const y = pad + r * ch;
      const cell = grid[r][c];
      if (cell.n) {
        mctx.moveTo(x, y);
        mctx.lineTo(x + cw, y);
      }
      if (cell.w) {
        mctx.moveTo(x, y);
        mctx.lineTo(x, y + ch);
      }
      if (r === rows - 1 && cell.s) {
        mctx.moveTo(x, y + ch);
        mctx.lineTo(x + cw, y + ch);
      }
      if (c === cols - 1 && cell.e) {
        mctx.moveTo(x + cw, y);
        mctx.lineTo(x + cw, y + ch);
      }
    }
  }
  mctx.stroke();

  mctx.globalAlpha = 1;
  mctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  mctx.lineWidth = 2;
  roundRectPath(mctx, 1, 1, w - 2, h - 2, 14);
  mctx.stroke();

  return cvs;
}

function drawMinimap(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { metrics: m, minimapCanvas, mouse, camX, camY, camZoom, effects } = state;
  if (!m.isHuge || !effects.showMinimap || !minimapCanvas) return;

  const mw = minimapCanvas.width;
  const mh = minimapCanvas.height;
  const mx = CANVAS_W - mw - 28;
  const my = 28;
  const pad = 8;
  const innerW = mw - pad * 2;
  const innerH = mh - pad * 2;

  ctx.save();
  ctx.drawImage(minimapCanvas, mx, my);

  // Camera viewport box
  const viewW = CANVAS_W / camZoom;
  const viewH = CANVAS_H / camZoom;
  const vx = mx + pad + ((camX - viewW / 2 - m.ox) / m.mazeW) * innerW;
  const vy = my + pad + ((camY - viewH / 2 - m.oy) / m.mazeH) * innerH;
  const vw = (viewW / m.mazeW) * innerW;
  const vh = (viewH / m.mazeH) * innerH;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(
    clamp(vx, mx + pad, mx + mw - pad),
    clamp(vy, my + pad, my + mh - pad),
    Math.min(vw, innerW),
    Math.min(vh, innerH)
  );

  // Cheese goal dot
  const gx = mx + pad + innerW - 3;
  const gy = my + pad + innerH - 3;
  ctx.fillStyle = '#ffd93d';
  ctx.beginPath();
  ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Milo real-time radar pulse
  const px = mx + pad + clamp((mouse.x - m.ox) / m.mazeW, 0, 1) * innerW;
  const py = my + pad + clamp((mouse.y - m.oy) / m.mazeH, 0, 1) * innerH;
  const pulse = 5 + 3 * Math.abs(Math.sin(t / 220));
  ctx.fillStyle = 'rgba(255, 107, 157, 0.45)';
  ctx.beginPath();
  ctx.arc(px, py, pulse + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff4d88';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Label below minimap
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '600 18px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${m.cols}×${m.rows}`, mx + mw / 2, my + mh + 22);
  ctx.restore();
}

/* ============ NIGHT MODE LIGHTING MASK ============ */
let cachedLightCanvas: HTMLCanvasElement | null = null;
function getLightCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!cachedLightCanvas) {
    cachedLightCanvas = document.createElement('canvas');
    cachedLightCanvas.width = 960;
    cachedLightCanvas.height = 540;
  }
  return cachedLightCanvas;
}

function worldToScreen(
  wx: number,
  wy: number,
  state: RenderContextState,
  applyCam: boolean
): [number, number] {
  if (!applyCam) return [wx, wy];
  return [
    (wx - state.camX) * state.camZoom + CANVAS_W / 2,
    (wy - state.camY) * state.camZoom + CANVAS_H / 2,
  ];
}

function punchLightHole(
  lctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  r: number,
  strength = 1
) {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hr = r * 0.5;
  if (hx + hr < 0 || hx - hr > 960 || hy + hr < 0 || hy - hr > 540) return;

  const grad = lctx.createRadialGradient(hx, hy, hr * 0.12, hx, hy, hr);
  grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
  grad.addColorStop(0.55, `rgba(0, 0, 0, ${strength * 0.55})`);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lctx.fillStyle = grad;
  lctx.beginPath();
  lctx.arc(hx, hy, hr, 0, Math.PI * 2);
  lctx.fill();
}

function drawNightLightingMask(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  bounds: ViewBounds,
  applyCam: boolean
) {
  if (!state.effects.nightMode) return;
  const lightCanvas = getLightCanvas();
  if (!lightCanvas) return;
  const lctx = lightCanvas.getContext('2d');
  if (!lctx) return;

  const { metrics: m, mouse, path, hazards, crumbs, effects } = state;
  // Softly brighten night sky during celebration fireworks
  const celebFade = t >= m.celebMs ? clamp((t - m.celebMs) / 700, 0, 1) : 0;
  const darkness = 0.84 - celebFade * 0.42;

  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, 960, 540);
  lctx.fillStyle = `rgba(4, 8, 28, ${darkness})`;
  lctx.fillRect(0, 0, 960, 540);

  lctx.globalCompositeOperation = 'destination-out';

  const zoomFactor = applyCam ? state.camZoom : 1;
  // 1. Milo's bright warm lantern spotlight
  const [msx, msy] = worldToScreen(mouse.x, mouse.y, state, applyCam);
  const pulse = 1 + 0.04 * Math.sin(t / 240);
  const miloLightR = Math.max(290, m.cell * 4.2 * zoomFactor) * pulse;
  punchLightHole(lctx, msx, msy, miloLightR, 1);

  // 2. Cheese golden beacon light
  const [gx, gy] = getCellCenter(path[path.length - 1], m);
  const [gsx, gsy] = worldToScreen(gx, gy, state, applyCam);
  punchLightHole(lctx, gsx, gsy, Math.max(170, m.cell * 2.4 * zoomFactor), 0.92);

  // 3. Subtle glows for dangerous hazards & uncollected stars
  if (effects.dangerousHazards) {
    for (const h of hazards) {
      if (h.type !== 'poison' && h.type !== 'green_cheese' && h.type !== 'bomb') continue;
      const [hx, hy] = getCellCenter([h.row, h.col], m);
      if (hx < bounds.left || hx > bounds.right || hy < bounds.top || hy > bounds.bottom) continue;
      const [hsx, hsy] = worldToScreen(hx, hy, state, applyCam);
      punchLightHole(lctx, hsx, hsy, Math.max(85, m.cell * 1.15 * zoomFactor), 0.65);
    }
  }
  if (effects.collectibleCrumbs) {
    for (const c of crumbs) {
      if (c.collectedAt !== null) continue;
      const [cx, cy] = getCellCenter([c.row, c.col], m);
      if (cx < bounds.left || cx > bounds.right || cy < bounds.top || cy > bounds.bottom) continue;
      const [csx, csy] = worldToScreen(cx, cy, state, applyCam);
      punchLightHole(lctx, csx, csy, Math.max(70, m.cell * 0.95 * zoomFactor), 0.55);
    }
  }

  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0, CANVAS_W, CANVAS_H);

  // Additive warm golden lantern sheen on Milo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowR = Math.max(160, m.cell * 2.1 * zoomFactor) * pulse;
  const sheen = ctx.createRadialGradient(msx, msy, 8, msx, msy, glowR);
  sheen.addColorStop(0, 'rgba(255, 224, 120, 0.24)');
  sheen.addColorStop(0.5, 'rgba(255, 190, 80, 0.08)');
  sheen.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(msx, msy, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ============ SCREEN-SPACE OVERLAYS & KIDS INTRO / ENDING ============ */
function drawTitleHeader(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { metrics: m, theme, effects } = state;
  if (t >= m.celebMs) return;
  if (effects.showIntroCard && t < WALK_START - 200) return;

  const title = effects.customTitle.trim() || 'Ajude o Milo a achar o queijo! 🧀';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pulse = 1 + 0.025 * Math.sin(t / 400);
  const titleY = m.isHuge ? 66 : Math.max(85, m.oy - 82);
  ctx.translate(960, titleY);
  ctx.scale(pulse, pulse);
  ctx.font = m.isHuge ? '700 46px Fredoka, sans-serif' : '700 54px Fredoka, sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = effects.nightMode ? '#090e26' : theme.titleStroke;
  ctx.strokeText(title, 0, 0);
  ctx.fillStyle = effects.nightMode ? '#ffd93d' : theme.titleColor;
  ctx.fillText(title, 0, 0);
  ctx.restore();
}

function drawKidsMascotBadge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number) {
  ctx.save();
  ctx.translate(cx, cy);

  // Medallion circle
  ctx.fillStyle = '#fff9db';
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mini Milo portrait waving
  const wave = Math.sin(t / 140) * 0.18;
  ctx.scale(r / 88, r / 88);
  ctx.rotate(Math.sin(t / 350) * 0.05);

  const body = '#9aa2c8';
  const light = '#eef0fb';
  const pink = '#f7a8b8';

  // Waving paw
  ctx.save();
  ctx.translate(-34, 18);
  ctx.rotate(wave - 0.5);
  ctx.strokeStyle = body;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-18, -28);
  ctx.stroke();
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(-19, -30, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ears
  ctx.fillStyle = body;
  ctx.strokeStyle = '#4b4470';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-28, -32, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, -32, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(-28, -32, 13, 0, Math.PI * 2);
  ctx.arc(28, -32, 13, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 4, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(0, 16, 22, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(0, 10, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Happy eyes
  ctx.fillStyle = '#2b2340';
  ctx.beginPath();
  ctx.arc(-14, -4, 6, 0, Math.PI * 2);
  ctx.arc(14, -4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-12, -6, 2.2, 0, Math.PI * 2);
  ctx.arc(16, -6, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#2b2340';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 17, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
}

function drawIntro(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  if (!state.effects.showIntroCard || t > WALK_START - 100) return;

  const fadeOut = t < WALK_START - 650 ? 1 : clamp(1 - (t - (WALK_START - 650)) / 550, 0, 1);
  const scale = easeOutBack(clamp(t / 500, 0, 1));
  const title = state.effects.customTitle.trim() || 'Ajude o Milo a achar o queijo!';
  const channel = state.effects.channelName.trim() || 'Turma do Milo Kids';

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // Playful Kids Channel full-frame curtain backdrop
  const bg = ctx.createRadialGradient(960, 540, 120, 960, 540, 1100);
  bg.addColorStop(0, 'rgba(67, 40, 130, 0.92)');
  bg.addColorStop(1, 'rgba(18, 22, 54, 0.96)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Rotating pastel starburst sunbeams
  ctx.save();
  ctx.translate(960, 540);
  ctx.rotate(t / 3500);
  for (let i = 0; i < 12; i++) {
    ctx.rotate((Math.PI * 2) / 12);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 217, 61, 0.08)' : 'rgba(142, 203, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-130, -1300);
    ctx.lineTo(130, -1300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Floating decorative stars
  const starCols = ['#ffd93d', '#ff8fab', '#8ecbff', '#6bcb77'];
  for (let i = 0; i < 12; i++) {
    const sx = 140 + ((i * 155) % 1640);
    const sy = 140 + ((i * 210) % 800) + Math.sin(t / 400 + i) * 20;
    drawStar(ctx, sx, sy, 18 + (i % 3) * 6, starCols[i % starCols.length]);
  }

  // Main Kids Intro Card
  ctx.translate(960, 560);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 12;
  roundRectPath(ctx, -560, -240, 1120, 490, 56);
  ctx.fill();
  ctx.stroke();

  // Channel Banner Pill floating at top of card
  ctx.fillStyle = '#ff5d8f';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  roundRectPath(ctx, -270, -284, 540, 80, 40);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px Fredoka, sans-serif';
  ctx.fillText(`★ ${channel} ★`, 0, -244);

  // Mascot waving inside Intro
  drawKidsMascotBadge(ctx, 0, -110, 74, t);

  ctx.lineJoin = 'round';
  ctx.font = '700 76px Fredoka, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#fff';
  ctx.strokeText('HORA DO LABIRINTO! 🧀', 0, 18);
  ctx.fillStyle = '#5f3dc4';
  ctx.fillText('HORA DO LABIRINTO! 🧀', 0, 18);

  ctx.font = '600 40px Fredoka, sans-serif';
  ctx.fillStyle = '#ff6b6b';
  ctx.fillText(title.slice(0, 40), 0, 108);

  ctx.font = '600 30px Fredoka, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(`${state.diff.label}  ·  ${state.theme.label}`, 0, 182);
  ctx.restore();
}

function drawEnding(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { metrics: m, effects } = state;
  if (!effects.showOutroCard || t < m.outroStart) return;

  const p = clamp((t - m.outroStart) / 600, 0, 1);
  const scale = easeOutBack(p);
  const channel = effects.channelName.trim() || 'Turma do Milo Kids';
  const ctaText = effects.customCta.trim() || 'INSCREVA-SE 🔔';

  ctx.save();
  ctx.globalAlpha = p;

  // Translucent colorful kids ending backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, 'rgba(20, 24, 62, 0.88)');
  bg.addColorStop(1, 'rgba(42, 22, 78, 0.92)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.translate(960, 540);
  ctx.scale(scale, scale);

  // Main rounded Kids End-Screen board
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 12;
  roundRectPath(ctx, -680, -340, 1360, 680, 56);
  ctx.fill();
  ctx.stroke();

  // Top Header: Channel Name & Thanks
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5d8f';
  ctx.font = '700 40px Fredoka, sans-serif';
  ctx.fillText(channel, 0, -250);

  ctx.fillStyle = '#4c1d95';
  ctx.font = '700 72px Fredoka, sans-serif';
  ctx.fillText('Obrigado por assistir! 🎉', 0, -172);

  // Left: Waving Milo Mascot
  drawKidsMascotBadge(ctx, -380, 48, 150, t);

  // Right Top: Next Adventure Preview Card
  ctx.save();
  ctx.translate(220, -10);
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  roundRectPath(ctx, -330, -105, 660, 210, 32);
  ctx.fill();
  ctx.stroke();

  // Mini stylized cheese & stars inside Next Video preview
  drawStar(ctx, -220, -20, 34, '#ffd93d');
  drawStar(ctx, -165, 28, 22, '#ff8fab');
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'left';
  ctx.font = '700 36px Fredoka, sans-serif';
  ctx.fillText('Próximo Desafio do Milo 🧀', -115, -28);
  ctx.fillStyle = '#64748b';
  ctx.font = '600 26px Fredoka, sans-serif';
  ctx.fillText('Novos labirintos todos os dias!', -115, 24);
  ctx.restore();

  // Right Bottom: Subscribe + Like Buttons
  const bp = 1 + 0.045 * Math.sin(t / 190);
  ctx.save();
  ctx.translate(65, 195);
  ctx.scale(bp, bp);
  ctx.fillStyle = '#e62e2d';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  roundRectPath(ctx, -210, -48, 420, 96, 48);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ctaText, 0, 2);
  ctx.restore();

  ctx.save();
  ctx.translate(420, 195);
  ctx.fillStyle = '#3b82f6';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  roundRectPath(ctx, -125, -48, 250, 96, 48);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 38px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIKE 👍', 0, 2);
  ctx.restore();

  ctx.restore();
}

function drawCelebration(ctx: CanvasRenderingContext2D, t: number, state: RenderContextState) {
  const { metrics: m, confetti, bursts, sparkles, effects } = state;
  if (t < m.celebMs) return;

  const p = clamp((t - m.celebMs) / 500, 0, 1);
  const pulse = 1 + 0.045 * Math.sin(t / 220);

  // Fade out banner smoothly once Kids Ending starts
  const outroFade =
    effects.showOutroCard && t >= m.outroStart
      ? clamp(1 - (t - m.outroStart) / 350, 0, 1)
      : 1;

  if (outroFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = p * outroFade;
    ctx.translate(960, 155);
    ctx.scale(pulse * easeOutBack(clamp((t - m.celebMs) / 450, 0, 1)), pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '700 112px Fredoka, sans-serif';
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#fff';
    ctx.strokeText('CONSEGUIU! 🧀', 0, 0);
    const g = ctx.createLinearGradient(0, -60, 0, 60);
    g.addColorStop(0, '#ffd93d');
    g.addColorStop(1, '#ff9f45');
    ctx.fillStyle = g;
    ctx.fillText('CONSEGUIU! 🧀', 0, 0);

    ctx.font = '600 48px Fredoka, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#fff';
    ctx.strokeText('O Milo encontrou o queijo!', 0, 96);
    ctx.fillStyle = '#5f3dc4';
    ctx.fillText('O Milo encontrou o queijo!', 0, 96);
    ctx.restore();
  }

  // Ending Card sits behind falling confetti so celebration stays festive
  drawEnding(ctx, t, state);

  // Confetti
  for (const c of confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    if (c.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, c.w * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.shape === 'star') {
      drawStar(ctx, 0, 0, c.w * 0.5, c.color);
    } else {
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    }
    ctx.restore();
  }

  // Burst fireworks
  for (const b of bursts) {
    const alpha = clamp(b.life / b.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const s of sparkles) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(t / 280 + s.p));
    drawStar(ctx, s.x, s.y, s.r * (0.6 + a * 0.6), `rgba(255,236,150,${a})`);
  }
}

function drawAtmospherePostFX(ctx: CanvasRenderingContext2D, state: RenderContextState) {
  if (state.effects.godRays && !state.theme.isDark && !state.effects.nightMode) {
    ctx.save();
    const ray = ctx.createRadialGradient(960, 0, 100, 960, 320, 1200);
    ray.addColorStop(0, 'rgba(255, 248, 220, 0.16)');
    ray.addColorStop(1, 'rgba(255, 248, 220, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }

  if (state.effects.vignette) {
    ctx.save();
    const vig = ctx.createRadialGradient(960, 540, 560, 960, 540, 1180);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(6, 8, 18, 0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }
}

export function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  state: RenderContextState,
  isRecording: boolean,
  dt = 0.016
) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  if (state.effects.renderMode === '3d') {
    // 1. Real-time Three.js 3D world blitted onto the 1920x1080 export canvas
    renderMaze3DTo2DCanvas(ctx, state, t, dt);
  } else {
    // 1. 2D Background sky + decor + floor
    const skyHeight = state.metrics.isHuge ? CANVAS_H : FLOOR_Y;
    const wg = ctx.createLinearGradient(0, 0, 0, skyHeight);
    wg.addColorStop(0, state.theme.wallTop);
    wg.addColorStop(0.6, state.theme.wallMid);
    wg.addColorStop(1, state.theme.wallBot);
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, CANVAS_W, skyHeight);
    drawWallDecor(ctx, t, state.theme, state.effects);
    if (!state.metrics.isHuge) {
      drawFloor(ctx, t, state.theme);
    }

    // 2. World camera transform (for huge 100x90 tracking or normal zoom follow)
    const bounds = getVisibleBounds(state);
    const applyCam = state.metrics.isHuge || (state.effects.cameraFollow && state.camZoom > 1.001);

    ctx.save();
    if (applyCam) {
      ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
      ctx.scale(state.camZoom, state.camZoom);
      ctx.translate(-state.camX, -state.camY);
    }

    drawMazeBoard(ctx, t, state, bounds);
    drawTrail(ctx, t, state, bounds);
    drawCrumbs(ctx, t, state, bounds);
    drawHazards(ctx, t, state, bounds);
    drawHole(ctx, state.metrics, state.path);
    drawCheese(ctx, t, state);
    drawMouseChar(ctx, t, state);

    ctx.restore();

    // 2.5 Night Mode darkness mask with glowing Milo lantern & beacon lights
    drawNightLightingMask(ctx, t, state, bounds, applyCam);
  }

  // 3. Screen-space title, minimap, celebration/ending, intro & cinematic post-FX
  drawTitleHeader(ctx, t, state);
  drawMinimap(ctx, t, state);
  drawCelebration(ctx, t, state);
  drawIntro(ctx, t, state);
  drawAtmospherePostFX(ctx, state);

  if (!isRecording) {
    const w = (CANVAS_W * (t % state.metrics.totalMs)) / state.metrics.totalMs;
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(0, 0, w, 6);
  }
}
