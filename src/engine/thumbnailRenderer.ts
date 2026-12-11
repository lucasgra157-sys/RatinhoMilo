import {
  DifficultyConfig,
  MazeCell,
  ThemeConfig,
  ThumbnailConfig,
  VisualEffectsConfig,
} from '../types/maze';

export const THUMB_W = 1280;
export const THUMB_H = 720;

export interface ThumbnailRenderInput {
  theme: ThemeConfig;
  diff: DifficultyConfig;
  effects: VisualEffectsConfig;
  thumb: ThumbnailConfig;
  grid: MazeCell[][];
  path: [number, number][];
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawThumbStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.44 : r;
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniMazeBackdrop(
  ctx: CanvasRenderingContext2D,
  grid: MazeCell[][],
  path: [number, number][],
  cols: number,
  rows: number,
  x: number,
  y: number,
  w: number,
  h: number,
  lineColor: string,
  pathColor: string,
  opacity: number
) {
  if (!grid.length || !grid[0]?.length) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const cw = w / cols;
  const ch = h / rows;

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = Math.max(1.2, Math.min(cw, ch) * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      const cx = x + c * cw;
      const cy = y + r * ch;
      if (cell.n) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + cw, cy);
      }
      if (cell.w) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + ch);
      }
      if (r === rows - 1 && cell.s) {
        ctx.moveTo(cx, cy + ch);
        ctx.lineTo(cx + cw, cy + ch);
      }
      if (c === cols - 1 && cell.e) {
        ctx.moveTo(cx + cw, cy);
        ctx.lineTo(cx + cw, cy + ch);
      }
    }
  }
  ctx.stroke();

  if (path.length > 1) {
    ctx.strokeStyle = pathColor;
    ctx.lineWidth = Math.max(2.5, Math.min(cw, ch) * 0.34);
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    path.forEach(([pr, pc], idx) => {
      const px = x + (pc + 0.5) * cw;
      const py = y + (pr + 0.5) * ch;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawHeroMilo(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, nightGlow: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (nightGlow) {
    const aura = ctx.createRadialGradient(0, -10, 20, 0, -10, 210);
    aura.addColorStop(0, 'rgba(255, 232, 110, 0.85)');
    aura.addColorStop(0.55, 'rgba(255, 195, 70, 0.3)');
    aura.addColorStop(1, 'rgba(255, 195, 70, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10, 210, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thick white sticker outline look for high YouTube CTR
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  const body = '#9aa2c8';
  const light = '#f3f4fc';
  const pink = '#ff9ebc';

  // Tail
  ctx.strokeStyle = pink;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-70, 48);
  ctx.bezierCurveTo(-140, 70, -155, -18, -110, -45);
  ctx.stroke();

  // Torso
  ctx.fillStyle = body;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(-18, 42, 68, 52, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(-8, 52, 42, 32, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right waving/pointing arms
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(32, 26);
  ctx.lineTo(84, -8);
  ctx.stroke();
  ctx.strokeStyle = body;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(32, 26);
  ctx.lineTo(84, -8);
  ctx.stroke();
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(88, -10, 12, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = body;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(-44, -76, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(38, -84, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(-44, -76, 21, 0, Math.PI * 2);
  ctx.arc(38, -84, 20, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = body;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, -24, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive excited/wide eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-18, -34, 15, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(22, -34, 15, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1b3a';
  ctx.beginPath();
  ctx.arc(-15, -33, 9, 0, Math.PI * 2);
  ctx.arc(25, -33, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-12, -37, 3.6, 0, Math.PI * 2);
  ctx.arc(28, -37, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Raised eyebrows for drama
  ctx.strokeStyle = '#2b2340';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-18, -50, 14, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(22, -50, 14, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Snout + pink nose + happy/surprised open mouth
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(8, -2, 32, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(10, -10, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.arc(8, 6, 13, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(8, 12, 7, Math.PI, 0);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = '#2b2340';
  ctx.lineWidth = 3.5;
  [-1, 1].forEach((side) => {
    [-8, 0, 8].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(side * 34, -2 + dy * 0.4);
      ctx.lineTo(side * 72, -6 + dy);
      ctx.stroke();
    });
  });

  ctx.restore();
}

function drawHeroCheese(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Golden glow behind cheese
  const glow = ctx.createRadialGradient(0, 0, 25, 0, 0, 195);
  glow.addColorStop(0, 'rgba(255, 238, 105, 0.95)');
  glow.addColorStop(0.5, 'rgba(255, 190, 40, 0.35)');
  glow.addColorStop(1, 'rgba(255, 190, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 195, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  // White sticker outline
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-98, 64);
  ctx.lineTo(84, -76);
  ctx.lineTo(98, 64);
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 22;
  ctx.stroke();

  ctx.fillStyle = '#ffd43b';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#d97706';
  ctx.stroke();

  // Holes
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f59e0b';
  [
    [-25, 22, 16],
    [34, 14, 13],
    [54, 42, 10],
    [15, -18, 11],
  ].forEach(([hx, hy, hr]) => {
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Crown on top of cheese
  ctx.save();
  ctx.translate(42, -78);
  ctx.rotate(0.22);
  ctx.fillStyle = '#ffe066';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-26, 8);
  ctx.lineTo(-30, -24);
  ctx.lineTo(-10, -6);
  ctx.lineTo(0, -32);
  ctx.lineTo(10, -6);
  ctx.lineTo(30, -24);
  ctx.lineTo(26, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawThumbHazards(ctx: CanvasRenderingContext2D) {
  // Top-right/center-bottom dramatic hazard icons with red X or glow
  // 1. Scary Cat Paw
  ctx.save();
  ctx.translate(650, 440);
  ctx.rotate(-0.22);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fb923c';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 16, 46, 38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  [
    [-34, -26],
    [-12, -40],
    [14, -40],
    [36, -24],
  ].forEach(([tx, ty]) => {
    ctx.beginPath();
    ctx.arc(tx, ty, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  });
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.ellipse(0, 20, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Poison Flask
  ctx.save();
  ctx.translate(455, 555);
  ctx.rotate(-0.14);
  ctx.shadowColor = 'rgba(132, 204, 22, 0.8)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#84cc16';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 12, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#d9f99d';
  ctx.fillRect(-10, -34, 20, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☠', 0, 14);
  ctx.restore();

  // 3. Green Stinky Cheese
  ctx.save();
  ctx.translate(825, 560);
  ctx.rotate(0.14);
  ctx.shadowColor = 'rgba(74, 222, 128, 0.75)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(-42, 26);
  ctx.lineTo(36, -30);
  ctx.lineTo(44, 26);
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#22c55e';
  ctx.fill();
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.arc(-8, 10, 7, 0, Math.PI * 2);
  ctx.arc(18, 12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCurvedArrow(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;

  ctx.beginPath();
  ctx.moveTo(395, 360);
  ctx.quadraticCurveTo(645, 220, 885, 345);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.strokeStyle = '#ff2a55';
  ctx.lineWidth = 15;
  ctx.stroke();

  // Arrowhead
  ctx.translate(892, 348);
  ctx.rotate(0.45);
  ctx.fillStyle = '#ff2a55';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-28, -24);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-28, 24);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function renderThumbnailFrame(ctx: CanvasRenderingContext2D, input: ThumbnailRenderInput) {
  const { theme, diff, effects, thumb, grid, path } = input;
  ctx.clearRect(0, 0, THUMB_W, THUMB_H);

  // 1. Vibrant Template Background
  const bg = ctx.createLinearGradient(0, 0, THUMB_W, THUMB_H);
  if (thumb.template === 'noturno') {
    bg.addColorStop(0, '#070b24');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#311042');
  } else if (thumb.template === 'gigante') {
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#450a0a');
  } else if (thumb.template === 'kids') {
    bg.addColorStop(0, '#2563eb');
    bg.addColorStop(0.5, '#7c3aed');
    bg.addColorStop(1, '#db2777');
  } else {
    // 'explosao' default
    bg.addColorStop(0, '#ff4d00');
    bg.addColorStop(0.5, '#f59e0b');
    bg.addColorStop(1, '#6d28d9');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, THUMB_W, THUMB_H);

  // Comic radial sunburst rays
  ctx.save();
  ctx.translate(THUMB_W / 2, THUMB_H * 0.56);
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.fillStyle =
      i % 2 === 0
        ? thumb.template === 'noturno'
          ? 'rgba(139, 92, 246, 0.14)'
          : 'rgba(255, 255, 255, 0.14)'
        : 'rgba(0, 0, 0, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-95, -900);
    ctx.lineTo(95, -900);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Optional Real Maze Backdrop
  if (thumb.showMazePreview) {
    const lineCol = thumb.template === 'noturno' ? '#60a5fa' : '#ffffff';
    const pathCol = thumb.template === 'gigante' ? '#fb7185' : '#fde047';
    const alpha = thumb.template === 'gigante' ? 0.36 : 0.2;
    drawMiniMazeBackdrop(ctx, grid, path, diff.cols, diff.rows, 60, 120, THUMB_W - 120, THUMB_H - 160, lineCol, pathCol, alpha);
  }

  // Night spotlight beam if night template or nightMode
  if (thumb.template === 'noturno' || effects.nightMode) {
    const spot = ctx.createRadialGradient(270, 470, 40, 270, 470, 520);
    spot.addColorStop(0, 'rgba(255, 236, 130, 0.25)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, THUMB_W, THUMB_H);
  }

  // Sparkle stars around scene
  const stars = [
    [130, 245, 22, '#ffd93d'],
    [1150, 240, 26, '#ffd93d'],
    [540, 235, 16, '#ffffff'],
    [770, 240, 18, '#67e8f9'],
    [350, 620, 20, '#ff8fab'],
    [940, 610, 22, '#fde047'],
  ] as const;
  for (const [sx, sy, sr, sc] of stars) {
    drawThumbStar(ctx, sx, sy, sr, sc);
  }

  // 3. Curved Arrow pointing Milo -> Cheese
  if (thumb.showArrow) {
    drawCurvedArrow(ctx);
  }

  // 4. Hazards cluster in middle
  if (thumb.showHazards) {
    drawThumbHazards(ctx);
  }

  // 5. Giant Cheese on Right & Hero Milo on Left
  drawHeroCheese(ctx, 1045, 470, 1.38);
  drawHeroMilo(ctx, 245, 485, 1.48, thumb.template === 'noturno' || effects.nightMode);

  // Big Red "X" mark on Gigante template
  if (thumb.template === 'gigante') {
    ctx.save();
    ctx.translate(645, 360);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, -42);
    ctx.lineTo(42, 42);
    ctx.moveTo(42, -42);
    ctx.lineTo(-42, 42);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  }

  // 6. Top Giant Comic Headline
  const headline = (thumb.headline.trim() || 'LABIRINTO IMPOSSÍVEL?!').toUpperCase();
  ctx.save();
  ctx.translate(THUMB_W / 2, 102);
  ctx.rotate(-0.015);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const fontSize = headline.length > 22 ? 78 : headline.length > 16 ? 90 : 102;
  ctx.font = `900 ${fontSize}px Fredoka, sans-serif`;

  // Heavy 3D black shadow + thick white stroke + bright yellow/gradient fill
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 28;
  ctx.strokeText(headline, 0, 8);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  ctx.strokeText(headline, 0, 0);

  const tg = ctx.createLinearGradient(0, -45, 0, 45);
  tg.addColorStop(0, '#fff7ae');
  tg.addColorStop(0.5, '#ffd43b');
  tg.addColorStop(1, '#ff922b');
  ctx.fillStyle = tg;
  ctx.fillText(headline, 0, 0);
  ctx.restore();

  // 7. Sub-badge pill below headline
  const sub = (thumb.subBadge.trim() || `${diff.cols}×${diff.rows} · ${theme.shortLabel}`).toUpperCase();
  ctx.save();
  ctx.translate(THUMB_W / 2, 198);
  ctx.font = '800 34px Fredoka, sans-serif';
  const subW = Math.min(820, Math.max(380, ctx.measureText(sub).width + 88));
  ctx.fillStyle = '#e11d48';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  roundRectPath(ctx, -subW / 2, -32, subW, 64, 32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sub, 0, 2);
  ctx.restore();

  // 8. Corner Stamp ("NOVO!", "50x42", etc.)
  if (thumb.cornerStamp.trim()) {
    ctx.save();
    ctx.translate(1135, 195);
    ctx.rotate(0.14);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    roundRectPath(ctx, -98, -32, 196, 64, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(thumb.cornerStamp.trim().toUpperCase().slice(0, 12), 0, 2);
    ctx.restore();
  }

  // 9. Channel Badge + Size Tag at bottom center
  if (thumb.showChannelBadge) {
    const ch = effects.channelName.trim() || 'Turma do Milo Kids';
    const label = `${ch}  ·  ${diff.cols}×${diff.rows}`;
    ctx.save();
    ctx.translate(THUMB_W / 2, THUMB_H - 46);
    ctx.font = '700 28px Fredoka, sans-serif';
    const bw = Math.min(720, ctx.measureText(label).width + 64);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 4;
    roundRectPath(ctx, -bw / 2, -26, bw, 52, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  // Crisp outer frame accent
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, THUMB_W - 8, THUMB_H - 8);
}
