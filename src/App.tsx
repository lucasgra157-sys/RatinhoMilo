import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Download,
  Film,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SeoThumbnailPanel } from './components/SeoThumbnailPanel';
import {
  CAMERA_3D_ANGLES,
  DEFAULT_EFFECTS,
  DEFAULT_THUMBNAIL,
  DIFFICULTIES,
  DIFFICULTY_PRESETS,
  LAYOUT_OPTIONS,
  SIZE_QUICK_CHIPS,
  TRAIL_STYLES,
  WALL_STYLES,
} from './config/styles';
import { THEME_LIST, THEMES } from './config/themes';
import {
  buildMinimapCanvas,
  BurstParticle,
  CANVAS_H,
  CANVAS_W,
  clamp,
  computeMazeMetrics,
  getCellCenter,
  ParticleConfetti,
  renderSceneFrame,
  RenderContextState,
  WALK_START,
} from './engine/canvasRenderer';
import { generateMazeScenario } from './engine/mazeGenerator';
import { disposeMaze3DEngine } from './engine/maze3dRenderer';
import { soundFx } from './engine/soundFx';
import { renderThumbnailFrame, THUMB_H, THUMB_W } from './engine/thumbnailRenderer';
import { DifficultyConfig, DifficultyId, ThemeId, ThumbnailConfig, VisualEffectsConfig } from './types/maze';

function formatDuration(totalSec: number): string {
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${s.toString().padStart(2, '0')}s`;
}

type InspectorTab = 'cenarios' | 'labirinto' | 'efeitos' | 'exportar' | 'seo';

interface SimulationRuntime {
  renderState: RenderContextState;
  elapsedMs: number;
  lastNow: number;
  confettiSpawned: boolean;
  lastPlayedSeg: number;
  wasPausing: boolean;
  lastFootprintDist: number;
  lastFootX: number;
  lastFootY: number;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageThumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);

  const [themeId, setThemeId] = useState<ThemeId>('quarto');
  const [diffId, setDiffId] = useState<DifficultyId>('SUPER');
  const [customCols, setCustomCols] = useState(50);
  const [customRows, setCustomRows] = useState(42);
  const [draftCols, setDraftCols] = useState(50);
  const [draftRows, setDraftRows] = useState(42);
  const [effects, setEffects] = useState<VisualEffectsConfig>(DEFAULT_EFFECTS);
  const [thumbConfig, setThumbConfig] = useState<ThumbnailConfig>(DEFAULT_THUMBNAIL);
  const [previewThumbOnStage, setPreviewThumbOnStage] = useState(false);
  const [activeTab, setActiveTab] = useState<InspectorTab>('cenarios');

  const [isPlaying, setIsPlaying] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recProgress, setRecProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [timelineProgress, setTimelineProgress] = useState(0);
  const [durationSec, setDurationSec] = useState(14);

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  const customSizeRef = useRef({ cols: customCols, rows: customRows });
  customSizeRef.current = { cols: customCols, rows: customRows };

  const resolveDiffConfig = useCallback(
    (dId: DifficultyId, colsOverride?: number, rowsOverride?: number): DifficultyConfig => {
      if (dId !== 'CUSTOM') return DIFFICULTIES[dId];
      const cols = clamp(Math.round(colsOverride ?? customSizeRef.current.cols), 6, 120);
      const rows = clamp(Math.round(rowsOverride ?? customSizeRef.current.rows), 5, 100);
      const speedMultiplier = clamp(0.85 + ((cols * rows) / 9000) * 0.3, 0.85, 1.18);
      return {
        id: 'CUSTOM',
        label: `Personalizado (${cols}×${rows})`,
        cols,
        rows,
        speedMultiplier,
      };
    },
    []
  );

  // Build initial maze state
  const createInitialRuntime = useCallback(
    (
      tId: ThemeId,
      dId: DifficultyId,
      fx: VisualEffectsConfig,
      colsOverride?: number,
      rowsOverride?: number
    ): SimulationRuntime => {
      const diff = resolveDiffConfig(dId, colsOverride, rowsOverride);
      const theme = THEMES[tId];
      const { grid, path, crumbs, hazards } = generateMazeScenario(diff.rows, diff.cols, fx.layoutMode);
      const metrics = computeMazeMetrics(
        diff.cols,
        diff.rows,
        path,
        fx.speedScale,
        diff.speedMultiplier,
        fx.showIntroCard,
        fx.showOutroCard
      );
      const [sx, sy] = getCellCenter(path[0], metrics);

      const minimapCanvas = metrics.isHuge
        ? buildMinimapCanvas(grid, diff.rows, diff.cols, theme)
        : null;

      return {
        renderState: {
          metrics,
          grid,
          path,
          crumbs,
          hazards,
          theme,
          diff,
          effects: fx,
          mouse: {
            x: sx,
            y: sy,
            dir: 1,
            angle: 0,
            pose: 'idle',
            phase: 0,
            jump: 0,
            pausing: false,
            seg: 0,
            fx: 0,
            squashX: 1,
            squashY: 1,
          },
          confetti: [],
          bursts: [],
          sparkles: [],
          footprints: [],
          camX: metrics.isHuge ? sx + 120 : CANVAS_W / 2,
          camY: metrics.isHuge ? sy + 80 : CANVAS_H / 2,
          camZoom: metrics.isHuge ? 0.95 : 1,
          minimapCanvas,
        },
        elapsedMs: 0,
        lastNow: performance.now(),
        confettiSpawned: false,
        lastPlayedSeg: -1,
        wasPausing: false,
        lastFootprintDist: 0,
        lastFootX: sx,
        lastFootY: sy,
      };
    },
    []
  );

  const simRef = useRef<SimulationRuntime | null>(null);
  if (!simRef.current) {
    simRef.current = createInitialRuntime(themeId, diffId, effects);
  }

  const regenerateMaze = useCallback(
    (
      nextDiffId = diffId,
      nextThemeId = themeId,
      nextFx = effects,
      colsOverride?: number,
      rowsOverride?: number
    ) => {
      const next = createInitialRuntime(nextThemeId, nextDiffId, nextFx, colsOverride, rowsOverride);
      simRef.current = next;
      setDurationSec(Math.round(next.renderState.metrics.totalMs / 1000));
      setTimelineProgress(0);
      setPreviewThumbOnStage(false);
    },
    [createInitialRuntime, diffId, effects, themeId]
  );

  // Sync theme & visual effects live without wiping maze unless layout/diff changed
  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    const diff = resolveDiffConfig(diffId);
    const theme = THEMES[themeId];
    sim.renderState.theme = theme;
    sim.renderState.effects = effects;
    sim.renderState.diff = diff;

    const updatedMetrics = computeMazeMetrics(
      diff.cols,
      diff.rows,
      sim.renderState.path,
      effects.speedScale,
      diff.speedMultiplier,
      effects.showIntroCard,
      effects.showOutroCard
    );
    sim.renderState.metrics = updatedMetrics;
    if (updatedMetrics.isHuge) {
      sim.renderState.minimapCanvas = buildMinimapCanvas(
        sim.renderState.grid,
        diff.rows,
        diff.cols,
        theme
      );
    } else {
      sim.renderState.minimapCanvas = null;
    }
    setDurationSec(Math.round(updatedMetrics.totalMs / 1000));
    soundFx.setEnabled(effects.soundEnabled);
  }, [themeId, diffId, customCols, customRows, effects, resolveDiffConfig]);

  // Spawn celebration particles
  const spawnCelebration = (state: RenderContextState) => {
    const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff9f45', '#b983ff', '#ff8fab', '#ffffff'];
    const shapes: Array<'rect' | 'circle' | 'star'> = ['rect', 'circle', 'star'];
    const confetti: ParticleConfetti[] = [];

    for (let i = 0; i < 180; i++) {
      confetti.push({
        x: Math.random() * CANVAS_W,
        y: -60 - Math.random() * 900,
        vx: (Math.random() - 0.5) * 110,
        vy: 190 + Math.random() * 380,
        w: 12 + Math.random() * 14,
        h: 8 + Math.random() * 10,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 8,
        color: colors[(Math.random() * colors.length) | 0],
        shape: shapes[(Math.random() * shapes.length) | 0],
      });
    }

    const [gx, gy] = getCellCenter(state.path[state.path.length - 1], state.metrics);
    const bursts: BurstParticle[] = [];
    for (let i = 0; i < 65; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 440;
      bursts.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        life: 1.1 + Math.random() * 0.6,
        maxLife: 1.5,
        size: 6 + Math.random() * 9,
        color: colors[(Math.random() * colors.length) | 0],
      });
    }

    const sparkles = Array.from({ length: 24 }, () => ({
      x: gx - state.metrics.cell + Math.random() * state.metrics.cell * 2,
      y: gy - state.metrics.cell + Math.random() * state.metrics.cell * 2,
      r: 7 + Math.random() * 11,
      p: Math.random() * 7,
    }));

    state.confetti = confetti;
    state.bursts = bursts;
    state.sparkles = sparkles;
  };

  // Step physics & animation state for given elapsedMs t
  const updateSimulation = useCallback((sim: SimulationRuntime, dt: number, t: number, snapCamera = false) => {
    const state = sim.renderState;
    const { metrics: m, path, mouse, effects: fx } = state;
    const walkStart = fx.showIntroCard ? WALK_START : 800;
    const [sx, sy] = getCellCenter(path[0], m);

    if (t < m.arriveMs) {
      const local = Math.max(0, t - walkStart);
      let k = 0;
      while (k < m.nodeTimes.length - 2 && m.nodeTimes[k + 1] <= local) k++;
      const segDur = m.nodeTimes[k + 1] - m.nodeTimes[k];
      const intoSeg = clamp(local - m.nodeTimes[k], 0, segDur);
      const f = clamp(intoSeg / m.cellMs, 0, 1);

      const [ax, ay] = getCellCenter(path[k], m);
      const [bx, by] = getCellCenter(path[k + 1], m);
      mouse.x = ax + (bx - ax) * f;
      mouse.y = ay + (by - ay) * f;

      const dx = bx - ax;
      const dy = by - ay;
      if (Math.abs(dx) > 0.1) mouse.dir = Math.sign(dx);
      mouse.angle = Math.atan2(dy, dx);
      mouse.pausing = intoSeg > m.cellMs && f >= 1;
      mouse.pose = t < walkStart || mouse.pausing ? 'idle' : 'walk';
      mouse.seg = k;
      mouse.fx = f;

      if (t < walkStart) {
        mouse.x = sx;
        mouse.y = sy;
        mouse.pausing = false;
      }

      // Squash & stretch when walking
      if (mouse.pose === 'walk') {
        const stride = Math.sin(mouse.phase * 2);
        mouse.squashX = 1 + stride * 0.045;
        mouse.squashY = 1 - stride * 0.045;
      } else {
        mouse.squashX = 1;
        mouse.squashY = 1;
      }

      // Trigger step & think sound effects
      if (mouse.pose === 'walk' && k !== sim.lastPlayedSeg && isPlayingRef.current) {
        sim.lastPlayedSeg = k;
        soundFx.playStep();
      }
      if (mouse.pausing && !sim.wasPausing && isPlayingRef.current) {
        soundFx.playThink();
      }
      sim.wasPausing = mouse.pausing;

      // Record footprints
      if (fx.trailStyle === 'footprints' && mouse.pose === 'walk') {
        const dist = Math.hypot(mouse.x - sim.lastFootX, mouse.y - sim.lastFootY);
        if (dist > Math.max(20, m.cell * 0.34)) {
          sim.lastFootX = mouse.x;
          sim.lastFootY = mouse.y;
          state.footprints.push({
            x: mouse.x,
            y: mouse.y + m.cell * 0.15,
            angle: mouse.angle,
            alpha: 1,
          });
          if (state.footprints.length > 260) state.footprints.shift();
        }
      }

      // Collect crumbs along the path
      if (fx.collectibleCrumbs) {
        for (const crumb of state.crumbs) {
          if (crumb.collectedAt === null) {
            const [cx, cy] = getCellCenter([crumb.row, crumb.col], m);
            if (Math.hypot(mouse.x - cx, mouse.y - cy) < m.cell * 0.42) {
              crumb.collectedAt = t;
              if (isPlayingRef.current) soundFx.playCrumb();
            }
          }
        }
      }
    } else {
      const [gx, gy] = getCellCenter(path[path.length - 1], m);
      mouse.x = gx;
      mouse.y = gy;
      mouse.pose = 'cheer';
      mouse.pausing = false;
      mouse.seg = path.length - 2;
      mouse.fx = 1;
      mouse.squashX = 1;
      mouse.squashY = 1;
    }

    mouse.jump = t >= m.celebMs ? Math.abs(Math.sin((t - m.celebMs) / 170)) * m.cell * 0.35 : 0;
    mouse.phase += dt * (mouse.pose === 'walk' ? 15 : 3);

    if (t >= m.celebMs && !sim.confettiSpawned) {
      sim.confettiSpawned = true;
      spawnCelebration(state);
      if (isPlayingRef.current) soundFx.playFanfare();
    }

    // Update confetti & bursts
    for (const c of state.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.vx += Math.sin(c.y / 90) * 8 * dt;
      if (c.y > CANVAS_H + 60) {
        c.y = -60;
        c.x = Math.random() * CANVAS_W;
      }
    }
    for (const b of state.bursts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 320 * dt;
      b.life = Math.max(0, b.life - dt);
    }

    // Dynamic camera follow & zoom
    let targetZoom = 1;
    let targetX = CANVAS_W / 2;
    let targetY = CANVAS_H / 2;

    if (m.isHuge) {
      if (t < walkStart) {
        // Intro view framing the top-left entrance
        targetZoom = 0.92;
        targetX = m.ox + 420;
        targetY = m.oy + 260;
      } else if (t < m.arriveMs) {
        // Smooth follow camera with gentle directional look-ahead
        targetZoom = fx.cameraFollow ? 1.16 : 0.85;
        const lookAhead = fx.cameraFollow ? 85 : 0;
        const desiredX = mouse.x + Math.cos(mouse.angle) * lookAhead;
        const desiredY = mouse.y + Math.sin(mouse.angle) * lookAhead;
        const halfW = CANVAS_W / (2 * targetZoom);
        const halfH = CANVAS_H / (2 * targetZoom);
        const minCamX = m.ox - 90 + halfW;
        const maxCamX = m.ox + m.mazeW + 90 - halfW;
        const minCamY = m.oy - 90 + halfH;
        const maxCamY = m.oy + m.mazeH + 90 - halfH;
        targetX = minCamX < maxCamX ? clamp(desiredX, minCamX, maxCamX) : m.ox + m.mazeW / 2;
        targetY = minCamY < maxCamY ? clamp(desiredY, minCamY, maxCamY) : m.oy + m.mazeH / 2;
      } else {
        // Celebration view centered on Milo & the Cheese
        targetZoom = 1.04;
        const [gx, gy] = getCellCenter(path[path.length - 1], m);
        const halfW = CANVAS_W / (2 * targetZoom);
        const halfH = CANVAS_H / (2 * targetZoom);
        targetX = clamp(gx - 120, m.ox - 90 + halfW, m.ox + m.mazeW + 90 - halfW);
        targetY = clamp(gy - 80, m.oy - 90 + halfH, m.oy + m.mazeH + 90 - halfH);
      }
    } else if (fx.cameraFollow && t >= walkStart && t < m.arriveMs) {
      const densityZoom = m.cols >= 15 ? 1.45 : m.cols >= 12 ? 1.32 : 1.18;
      const easeIn = clamp((t - walkStart) / 900, 0, 1);
      const easeOut = clamp((m.arriveMs - t) / 1100, 0, 1);
      const zoomBlend = Math.min(easeIn, easeOut);
      targetZoom = 1 + (densityZoom - 1) * zoomBlend;

      const halfW = CANVAS_W / (2 * targetZoom);
      const halfH = CANVAS_H / (2 * targetZoom);
      targetX = clamp(mouse.x, halfW, CANVAS_W - halfW);
      targetY = clamp(mouse.y, halfH, CANVAS_H - halfH);
    }

    const camLerp = snapCamera ? 1 : clamp(dt * 4.5, 0, 1);
    state.camZoom += (targetZoom - state.camZoom) * camLerp;
    state.camX += (targetX - state.camX) * camLerp;
    state.camY += (targetY - state.camY) * camLerp;
  }, []);

  // Main animation loop
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      const sim = simRef.current;
      const cvs = canvasRef.current;
      if (sim && cvs) {
        const ctx = cvs.getContext('2d');
        if (ctx) {
          let dt = (now - sim.lastNow) / 1000;
          sim.lastNow = now;
          dt = Math.min(dt, 0.05);

          if (isPlayingRef.current || isRecordingRef.current) {
            sim.elapsedMs += dt * 1000;
            const total = sim.renderState.metrics.totalMs;

            if (isRecordingRef.current) {
              setRecProgress(clamp((sim.elapsedMs / total) * 100, 0, 100));
              if (
                sim.elapsedMs >= total + 350 &&
                mediaRecRef.current &&
                mediaRecRef.current.state !== 'inactive'
              ) {
                mediaRecRef.current.stop();
              }
            } else if (sim.elapsedMs >= total) {
              // Loop with a fresh maze automatically when playing
              const next = createInitialRuntime(
                sim.renderState.theme.id,
                sim.renderState.diff.id,
                sim.renderState.effects,
                sim.renderState.diff.cols,
                sim.renderState.diff.rows
              );
              simRef.current = next;
              setDurationSec(Math.round(next.renderState.metrics.totalMs / 1000));
            }
          }

          const currentSim = simRef.current!;
          const stepDt = isPlayingRef.current || isRecordingRef.current ? dt : 0;
          updateSimulation(currentSim, stepDt, currentSim.elapsedMs);
          renderSceneFrame(ctx, currentSim.elapsedMs, currentSim.renderState, isRecordingRef.current, stepDt);

          const prog = clamp(currentSim.elapsedMs / currentSim.renderState.metrics.totalMs, 0, 1);
          setTimelineProgress(prog);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      disposeMaze3DEngine();
    };
  }, [createInitialRuntime, updateSimulation]);

  // Scrubbing timeline handler
  const handleScrub = (pct: number) => {
    const sim = simRef.current;
    if (!sim || isRecording) return;
    const targetMs = pct * sim.renderState.metrics.totalMs;

    // Reset collectibles/celebration if scrubbing backward
    if (targetMs < sim.elapsedMs) {
      sim.confettiSpawned = false;
      sim.renderState.confetti = [];
      sim.renderState.bursts = [];
      sim.renderState.sparkles = [];
      sim.renderState.footprints = [];
      for (const c of sim.renderState.crumbs) {
        if (c.collectedAt !== null && c.collectedAt > targetMs) {
          c.collectedAt = null;
        }
      }
    }
    sim.elapsedMs = targetMs;
    updateSimulation(sim, 0, targetMs, true);
    setTimelineProgress(pct);
  };

  const handleRestartFromStart = () => {
    const sim = simRef.current;
    if (!sim || isRecording) return;
    sim.elapsedMs = 0;
    sim.confettiSpawned = false;
    sim.renderState.confetti = [];
    sim.renderState.bursts = [];
    sim.renderState.sparkles = [];
    sim.renderState.footprints = [];
    sim.lastPlayedSeg = -1;
    for (const c of sim.renderState.crumbs) c.collectedAt = null;
    updateSimulation(sim, 0, 0, true);
    setTimelineProgress(0);
    setIsPlaying(true);
  };

  const handleDownloadSnapshot = () => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const url = cvs.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `milo-labirinto-${themeId}-${diffId.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatusMessage('Captura 1920×1080 salva como PNG.');
  };

  const handleDownloadThumbnail = () => {
    const sim = simRef.current;
    if (!sim) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = THUMB_W;
    offscreen.height = THUMB_H;
    const octx = offscreen.getContext('2d');
    if (!octx) return;

    const d = resolveDiffConfig(diffId);
    renderThumbnailFrame(octx, {
      theme: THEMES[themeId],
      diff: d,
      effects,
      thumb: thumbConfig,
      grid: sim.renderState.grid,
      path: sim.renderState.path,
    });

    const url = offscreen.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `milo-thumbnail-${d.cols}x${d.rows}-${themeId}-1280x720.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatusMessage('Thumbnail 1280×720 salva como PNG!');
  };

  const handleExportVideo = async () => {
    const cvs = canvasRef.current;
    if (!cvs || isRecording) return;
    if (!cvs.captureStream || typeof MediaRecorder === 'undefined') {
      setStatusMessage('Este navegador não suporta gravação de vídeo.');
      return;
    }

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) {
      setStatusMessage('Nenhum formato de vídeo suportado neste navegador.');
      return;
    }

    // Prepare fresh maze run for clean recording
    setPreviewThumbOnStage(false);
    const fresh = createInitialRuntime(themeId, diffId, effects);
    simRef.current = fresh;
    setDurationSec(Math.round(fresh.renderState.metrics.totalMs / 1000));
    setIsPlaying(true);
    setIsRecording(true);
    setRecProgress(0);
    recChunksRef.current = [];
    setStatusMessage(`Gravando em ${effects.fps}fps (${Math.round(fresh.renderState.metrics.totalMs / 1000)}s)...`);

    const stream = cvs.captureStream(effects.fps);
    if (effects.soundEnabled) {
      const audioStream = soundFx.getRecordingStream();
      if (audioStream) {
        audioStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
    }

    try {
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: effects.fps === 60 ? 18_000_000 : 12_000_000,
      });
      mediaRecRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(recChunksRef.current, { type: mime.split(';')[0] });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `milo-labirinto-${diffId.toLowerCase()}-${themeId}-${effects.wallStyle}-1080p.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);

        setIsRecording(false);
        setRecProgress(100);
        mediaRecRef.current = null;
        setStatusMessage(`Vídeo exportado em .${ext.toUpperCase()} (1920×1080)!`);
      };

      recorder.start(250);
    } catch (err) {
      setIsRecording(false);
      setStatusMessage(`Erro ao iniciar gravação: ${err instanceof Error ? err.message : 'desconhecido'}`);
    }
  };

  // Spacebar shortcut for Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        if (!isRecordingRef.current) setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentTheme = THEMES[themeId];
  const currentDiff = resolveDiffConfig(diffId);

  // Render full-stage thumbnail overlay when active
  useEffect(() => {
    if (!previewThumbOnStage) return;
    const cvs = stageThumbCanvasRef.current;
    const sim = simRef.current;
    if (!cvs || !sim) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    renderThumbnailFrame(ctx, {
      theme: currentTheme,
      diff: currentDiff,
      effects,
      thumb: thumbConfig,
      grid: sim.renderState.grid,
      path: sim.renderState.path,
    });
  }, [previewThumbOnStage, currentTheme, currentDiff, effects, thumbConfig]);

  const applyCustomSize = (cols: number, rows: number) => {
    const c = clamp(Math.round(cols), 6, 120);
    const r = clamp(Math.round(rows), 5, 100);
    setCustomCols(c);
    setCustomRows(r);
    setDraftCols(c);
    setDraftRows(r);
    setDiffId('CUSTOM');
    regenerateMaze('CUSTOM', themeId, effects, c, r);
  };

  const updateEffect = <K extends keyof VisualEffectsConfig>(key: K, val: VisualEffectsConfig[K]) => {
    setEffects((prev) => ({ ...prev, [key]: val }));
  };

  const tabItems = useMemo(
    () => [
      { id: 'cenarios' as const, label: 'Cenários', icon: Layers },
      { id: 'labirinto' as const, label: 'Labirinto', icon: Grid3X3 },
      { id: 'efeitos' as const, label: 'Efeitos', icon: Sparkles },
      { id: 'exportar' as const, label: 'Texto & Vídeo', icon: Type },
      { id: 'seo' as const, label: 'SEO & Thumb', icon: ImageIcon },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-[#0d111a] text-slate-100 flex flex-col">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-white/10 bg-[#111723]">
        <a
          href="#studio"
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Milo Labirinto Studio
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          {tabItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id ? 'text-amber-300' : 'hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={isRecording}
            onClick={handleExportVideo}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-4 h-4" />
            {isRecording ? `Gravando ${Math.round(recProgress)}%` : 'Exportar Vídeo 1080p'}
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main id="studio" className="flex-1 max-w-[1600px] w-full mx-auto px-4 lg:px-6 py-5 grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-6 items-start">
        {/* Left: Dominant 16:9 Canvas Stage & Transport Controls */}
        <section className="flex flex-col gap-3.5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-200">{currentTheme.label}</span>
              <span aria-hidden="true">·</span>
              <span>{currentDiff.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-sky-300">
                {effects.renderMode === '3d' ? 'Modo 3D' : 'Modo 2D'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">1920×1080</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{effects.fps}fps</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">~{formatDuration(durationSec)}</span>
            </div>
            {statusMessage && <span className="text-emerald-300 font-medium">{statusMessage}</span>}
          </div>

          {/* 16:9 Canvas Viewport */}
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/10 shadow-2xl">
            {isRecording && (
              <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2 bg-black/70 backdrop-blur-sm px-3 py-1.5 rounded-lg text-xs font-semibold text-white">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                GRAVANDO 1080p
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full h-full block"
            />
            {previewThumbOnStage && !isRecording && (
              <div className="absolute inset-0 z-10 bg-black">
                <canvas
                  ref={stageThumbCanvasRef}
                  width={THUMB_W}
                  height={THUMB_H}
                  className="w-full h-full block"
                />
                <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadThumbnail}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar Thumb PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewThumbOnStage(false)}
                    className="px-3 py-1.5 rounded-lg bg-black/75 hover:bg-black/90 text-white text-xs font-semibold border border-white/20 cursor-pointer"
                  >
                    Voltar ao Vídeo
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Playback & Timeline Scrubber */}
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl bg-[#131926] border border-white/10">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/10 hover:bg-white/15 text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={isRecording}
              onClick={handleRestartFromStart}
              title="Reiniciar do início"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>

            <button
              type="button"
              disabled={isRecording}
              onClick={() => regenerateMaze(diffId, themeId, effects)}
              title="Gerar um novo labirinto"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-xs font-medium text-sky-200 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Novo Labirinto
            </button>

            {/* Scrubber */}
            <div className="flex-1 min-w-[160px] flex items-center gap-3 px-2">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(timelineProgress * 1000)}
                disabled={isRecording}
                onChange={(e) => handleScrub(Number(e.target.value) / 1000)}
                aria-label="Linha do tempo da animação"
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-white/15 rounded-lg"
              />
              <span className="text-xs font-mono tabular-nums text-slate-400 w-14 text-right">
                {formatDuration(Math.round(timelineProgress * durationSec))}
              </span>
            </div>

            <button
              type="button"
              disabled={isRecording}
              onClick={() =>
                updateEffect('renderMode', effects.renderMode === '3d' ? '2d' : '3d')
              }
              title={
                effects.renderMode === '3d'
                  ? 'Voltar para visualização 2D'
                  : 'Ativar labirinto em 3D'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
                effects.renderMode === '3d'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                  : 'bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D
            </button>

            <button
              type="button"
              disabled={isRecording}
              onClick={() => updateEffect('nightMode', !effects.nightMode)}
              title={effects.nightMode ? 'Desativar modo noturno' : 'Ativar modo noturno'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
                effects.nightMode
                  ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30'
                  : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {effects.nightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              Noite
            </button>

            <button
              type="button"
              onClick={() => updateEffect('soundEnabled', !effects.soundEnabled)}
              title={effects.soundEnabled ? 'Desativar som' : 'Ativar som'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effects.soundEnabled
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {effects.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Som
            </button>

            <button
              type="button"
              onClick={handleDownloadSnapshot}
              title="Salvar imagem PNG para capa do YouTube"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Capa PNG
            </button>
          </div>
        </section>

        {/* Right: Studio Inspector Panel */}
        <aside className="rounded-xl bg-[#131926] border border-white/10 overflow-hidden flex flex-col">
          {/* Segmented Control Tabs */}
          <div className="grid grid-cols-5 gap-1 p-1.5 bg-[#0e131d] border-b border-white/10">
            {tabItems.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1c2538] text-amber-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-full">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 space-y-6 max-h-[calc(100vh-180px)] overflow-y-auto">
            {activeTab === 'cenarios' && (
              <>
                <div>
                  <h2 className="font-display text-base font-semibold text-white mb-1">
                    Cenários Imersivos
                  </h2>
                  <p className="text-xs text-slate-400 mb-3">
                    Escolha o mundo do vídeo. Cada cenário inclui iluminação, chão e partículas próprias.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {THEME_LIST.map((t) => {
                      const active = t.id === themeId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => setThemeId(t.id)}
                          className={`group text-left p-3 rounded-xl border transition-all cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'border-amber-400 bg-amber-400/10'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <span
                              className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                              style={{
                                background: `linear-gradient(135deg, ${t.wallTop}, ${t.wallColor})`,
                              }}
                            />
                            <span className="text-xs font-semibold text-white truncate">
                              {t.shortLabel}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">{t.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-slate-300 mb-2.5">
                    Dificuldade & Tamanho do Labirinto
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {DIFFICULTY_PRESETS.map((d) => {
                      const active = d.id === diffId;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => {
                            setDiffId(d.id);
                            setDraftCols(d.cols);
                            setDraftRows(d.rows);
                            regenerateMaze(d.id, themeId, effects);
                          }}
                          className={`flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'bg-amber-400 text-slate-950 font-semibold'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span>{d.label}</span>
                          <span className="tabular-nums opacity-80">
                            {d.cols}×{d.rows}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Maze Size Tool */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                      Escolher Tamanho Livre
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-sky-300">
                      Atual: {currentDiff.cols}×{currentDiff.rows}
                    </span>
                  </div>

                  {/* Quick dimension chips */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {SIZE_QUICK_CHIPS.map((chip) => {
                      const isCurrent =
                        currentDiff.cols === chip.cols && currentDiff.rows === chip.rows;
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          disabled={isRecording}
                          onClick={() => applyCustomSize(chip.cols, chip.rows)}
                          className={`py-1.5 px-2 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            isCurrent
                              ? 'bg-sky-400 text-slate-950'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sliders + Numeric Inputs */}
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                        <span>Colunas (Largura)</span>
                        <input
                          type="number"
                          min={6}
                          max={120}
                          value={draftCols}
                          disabled={isRecording}
                          onChange={(e) =>
                            setDraftCols(clamp(Number(e.target.value) || 6, 6, 120))
                          }
                          className="w-16 px-2 py-0.5 rounded bg-[#0d111a] border border-white/15 text-right font-mono text-xs text-white"
                        />
                      </div>
                      <input
                        type="range"
                        min={6}
                        max={120}
                        step={1}
                        value={draftCols}
                        disabled={isRecording}
                        onChange={(e) => setDraftCols(Number(e.target.value))}
                        className="w-full accent-sky-400 cursor-pointer h-1.5"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                        <span>Linhas (Altura)</span>
                        <input
                          type="number"
                          min={5}
                          max={100}
                          value={draftRows}
                          disabled={isRecording}
                          onChange={(e) =>
                            setDraftRows(clamp(Number(e.target.value) || 5, 5, 100))
                          }
                          className="w-16 px-2 py-0.5 rounded bg-[#0d111a] border border-white/15 text-right font-mono text-xs text-white"
                        />
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        step={1}
                        value={draftRows}
                        disabled={isRecording}
                        onChange={(e) => setDraftRows(Number(e.target.value))}
                        className="w-full accent-sky-400 cursor-pointer h-1.5"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => applyCustomSize(draftCols, draftRows)}
                      className="w-full py-2 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Gerar Labirinto {draftCols}×{draftRows}
                    </button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'labirinto' && (
              <>
                <div className="space-y-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white mb-1">
                      Dimensão do Labirinto
                    </h2>
                    <p className="text-xs text-slate-400">
                      Alterne entre o estilo cartoon 2D e o labirinto 3D imersivo com câmera dinâmica.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => updateEffect('renderMode', '2d')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        effects.renderMode === '2d'
                          ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      2D Ilustrado
                    </button>
                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => updateEffect('renderMode', '3d')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 ${
                        effects.renderMode === '3d'
                          ? 'border-sky-400 bg-sky-400/15 text-sky-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <Box className="w-3.5 h-3.5" />
                      Labirinto 3D
                    </button>
                  </div>

                  {effects.renderMode === '3d' && (
                    <div className="space-y-1.5 pt-1">
                      <span className="block text-[11px] font-medium text-sky-300">
                        Ângulo da Câmera 3D
                      </span>
                      <div className="grid grid-cols-1 gap-1.5">
                        {CAMERA_3D_ANGLES.map((ang) => {
                          const active = effects.camera3DAngle === ang.id;
                          return (
                            <button
                              key={ang.id}
                              type="button"
                              disabled={isRecording}
                              onClick={() => updateEffect('camera3DAngle', ang.id)}
                              className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                                active
                                  ? 'border-sky-400 bg-sky-400/10'
                                  : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                              }`}
                            >
                              <div className="text-xs font-semibold text-white">{ang.label}</div>
                              <div className="text-[10px] text-slate-400">{ang.description}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h3 className="font-display text-base font-semibold text-white mb-1">
                    Estilo das Paredes
                  </h3>
                  <p className="text-xs text-slate-400 mb-3">
                    Altera o acabamento arquitetônico das paredes em tempo real.
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {WALL_STYLES.map((ws) => {
                      const active = effects.wallStyle === ws.id;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => updateEffect('wallStyle', ws.id)}
                          className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'border-amber-400 bg-amber-400/10'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white">{ws.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{ws.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <h3 className="text-xs font-semibold text-slate-300 mb-2.5">
                    Desenho / Algoritmo do Labirinto
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    {LAYOUT_OPTIONS.map((lo) => {
                      const active = effects.layoutMode === lo.id;
                      return (
                        <button
                          key={lo.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => {
                            const nextFx = { ...effects, layoutMode: lo.id };
                            setEffects(nextFx);
                            regenerateMaze(diffId, themeId, nextFx);
                          }}
                          className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'border-sky-400 bg-sky-400/10'
                              : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white">{lo.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{lo.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'efeitos' && (
              <>
                <div>
                  <h2 className="font-display text-base font-semibold text-white mb-1">
                    Estilo do Rastro
                  </h2>
                  <div className="grid grid-cols-2 gap-2 mt-2.5">
                    {TRAIL_STYLES.map((ts) => {
                      const active = effects.trailStyle === ts.id;
                      return (
                        <button
                          key={ts.id}
                          type="button"
                          disabled={isRecording}
                          onClick={() => updateEffect('trailStyle', ts.id)}
                          className={`px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-slate-950 font-semibold'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {ts.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-300 mb-1">
                    Efeitos Visuais Imersivos
                  </h3>

                  {[
                    {
                      key: 'nightMode' as const,
                      label: 'Modo Noturno com Brilho',
                      desc: 'Escurece o labirinto e ilumina o caminho com aura dourada ao redor do Milo',
                    },
                    {
                      key: 'dangerousHazards' as const,
                      label: 'Objetos Perigosos',
                      desc: 'Patinhas de gato, frasco de veneno, queijo verde, ratoeiras e bombas nos caminhos errados',
                    },
                    {
                      key: 'cameraFollow' as const,
                      label: 'Câmera Cinematográfica',
                      desc: 'Acompanha o Milo com zoom suave nos corredores',
                    },
                    {
                      key: 'showMinimap' as const,
                      label: 'Minimapa Radar (100×90)',
                      desc: 'Mostra a posição do Milo em tempo real no labirinto gigante',
                    },
                    {
                      key: 'ambientParticles' as const,
                      label: 'Partículas do Cenário',
                      desc: 'Vagalumes, neve, bolhas, borboletas ou brasas',
                    },
                    {
                      key: 'godRays' as const,
                      label: 'Raios de Luz & Aura',
                      desc: 'Brilho dourado ao redor do queijo e luz ambiente',
                    },
                    {
                      key: 'collectibleCrumbs' as const,
                      label: 'Migalhas & Estrelas',
                      desc: 'Itens colecionáveis ao longo do caminho certo',
                    },
                    {
                      key: 'thematicHat' as const,
                      label: 'Chapéu Temático do Milo',
                      desc: 'Capacete espacial, coroa, snorkel, chapéu mágico',
                    },
                    {
                      key: 'vignette' as const,
                      label: 'Vinheta de Cinema',
                      desc: 'Moldura suave nas bordas para destaque central',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 cursor-pointer hover:bg-white/[0.05] transition-colors"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">{item.label}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={effects[item.key]}
                        disabled={isRecording}
                        onChange={(e) => updateEffect(item.key, e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-amber-400 rounded cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'exportar' && (
              <>
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white mb-1">
                      Personalização do Vídeo
                    </h2>
                    <p className="text-xs text-slate-400 mb-3">
                      Edite os textos exibidos no vídeo e configure velocidade e taxa de quadros.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Nome do Canal Kids
                    </label>
                    <input
                      type="text"
                      value={effects.channelName}
                      maxLength={32}
                      disabled={isRecording}
                      onChange={(e) => updateEffect('channelName', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Título no topo da cena
                    </label>
                    <input
                      type="text"
                      value={effects.customTitle}
                      maxLength={48}
                      disabled={isRecording}
                      onChange={(e) => updateEffect('customTitle', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Botão final (Call to Action)
                    </label>
                    <input
                      type="text"
                      value={effects.customCta}
                      maxLength={28}
                      disabled={isRecording}
                      onChange={(e) => updateEffect('customCta', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-slate-200 cursor-pointer">
                      <span>Intro Canal Kids</span>
                      <input
                        type="checkbox"
                        checked={effects.showIntroCard}
                        disabled={isRecording}
                        onChange={(e) => updateEffect('showIntroCard', e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                    </label>
                    <label className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-slate-200 cursor-pointer">
                      <span>Ending Canal Kids</span>
                      <input
                        type="checkbox"
                        checked={effects.showOutroCard}
                        disabled={isRecording}
                        onChange={(e) => updateEffect('showOutroCard', e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isRecording || !effects.showIntroCard}
                      onClick={() => handleScrub(0.005)}
                      className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Pré-visualizar Intro
                    </button>
                    <button
                      type="button"
                      disabled={isRecording || !effects.showOutroCard}
                      onClick={() => {
                        const sim = simRef.current;
                        if (!sim) return;
                        const pct = clamp(
                          (sim.renderState.metrics.outroStart + 400) / sim.renderState.metrics.totalMs,
                          0,
                          0.99
                        );
                        handleScrub(pct);
                      }}
                      className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Pré-visualizar Ending
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                      <span>Velocidade do Milo</span>
                      <span className="font-mono tabular-nums text-amber-300">
                        {effects.speedScale.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={3.0}
                      step={0.1}
                      value={effects.speedScale}
                      disabled={isRecording}
                      onChange={(e) => updateEffect('speedScale', Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-300 mb-1.5">
                      Qualidade de Gravação
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {([30, 60] as const).map((fpsVal) => (
                        <button
                          key={fpsVal}
                          type="button"
                          disabled={isRecording}
                          onClick={() => updateEffect('fps', fpsVal)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            effects.fps === fpsVal
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          1080p · {fpsVal} FPS
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={handleExportVideo}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    {isRecording
                      ? `Gravando cena (${Math.round(recProgress)}%)...`
                      : `Exportar Vídeo 1080p (~${formatDuration(durationSec)})`}
                  </button>

                  {isRecording && (
                    <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-150"
                        style={{ width: `${recProgress}%` }}
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    A gravação captura o canvas em resolução nativa 1920×1080. Caso seu navegador não suporte MP4 nativo, o arquivo será salvo em WebM compatível com qualquer editor.
                  </p>
                </div>
              </>
            )}

            {activeTab === 'seo' && simRef.current && (
              <SeoThumbnailPanel
                theme={currentTheme}
                diff={currentDiff}
                effects={effects}
                thumb={thumbConfig}
                onChangeThumb={setThumbConfig}
                grid={simRef.current.renderState.grid}
                path={simRef.current.renderState.path}
                durationSec={durationSec}
                previewOnStage={previewThumbOnStage}
                onTogglePreviewOnStage={() => setPreviewThumbOnStage((v) => !v)}
                onDownloadThumb={handleDownloadThumbnail}
                onApplyTitleToVideo={(title) => {
                  updateEffect('customTitle', title.slice(0, 48));
                  setStatusMessage('Título aplicado ao vídeo!');
                }}
              />
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
