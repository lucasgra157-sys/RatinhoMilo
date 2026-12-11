export type ThemeId =
  | 'quarto'
  | 'jardim'
  | 'espaco'
  | 'doces'
  | 'oceano'
  | 'castelo'
  | 'selva'
  | 'neve';

export type DifficultyId =
  | 'FACIL'
  | 'MEDIO'
  | 'DIFICIL'
  | 'EXPERT'
  | 'LENDARIO'
  | 'GRANDE'
  | 'SUPER'
  | 'GIGANTE'
  | 'CUSTOM';

export type MazeWallStyleId = '3d' | 'hedge' | 'neon' | 'wood' | 'crystal' | 'cartoon';

export type MazeLayoutId = 'dfs' | 'prim' | 'spiral' | 'braid';

export type TrailStyleId = 'dashed' | 'rainbow' | 'sparkles' | 'footprints';

export type RenderMode = '2d' | '3d';

export type Camera3DAngle = 'chase' | 'isometric' | 'overhead';

export type ThumbnailTemplateId = 'explosao' | 'noturno' | 'gigante' | 'kids';

export interface ThumbnailConfig {
  template: ThumbnailTemplateId;
  headline: string;
  subBadge: string;
  cornerStamp: string;
  showArrow: boolean;
  showHazards: boolean;
  showMazePreview: boolean;
  showChannelBadge: boolean;
}

export interface ThemeConfig {
  id: ThemeId;
  label: string;
  shortLabel: string;
  accent: string;
  isDark: boolean;
  wallTop: string;
  wallMid: string;
  wallBot: string;
  decor: 'dots' | 'garden' | 'space' | 'candy' | 'ocean' | 'castle' | 'jungle' | 'snow';
  floor: 'wood' | 'grass' | 'moon' | 'candy' | 'sand' | 'cobble' | 'moss' | 'ice';
  base: string;
  boardA: string;
  boardB: string;
  boardEdge: string;
  wallColor: string;
  wallHighlight: string;
  wallShadow: string;
  titleColor: string;
  titleStroke: string;
  trail: string;
  glowColor: string;
  accessory: 'none' | 'cap' | 'helmet' | 'crown' | 'snorkel' | 'wizard' | 'explorer' | 'beanie';
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  cols: number;
  rows: number;
  speedMultiplier: number;
}

export interface MazeCell {
  n: boolean;
  e: boolean;
  s: boolean;
  w: boolean;
  visited: boolean;
}

export interface CrumbItem {
  row: number;
  col: number;
  collectedAt: number | null;
  type: 'crumb' | 'star';
}

export type HazardType =
  | 'cat_paw'
  | 'poison'
  | 'green_cheese'
  | 'mousetrap'
  | 'spikes'
  | 'bomb';

export interface HazardItem {
  row: number;
  col: number;
  type: HazardType;
  phase: number;
  angle: number;
}

export interface VisualEffectsConfig {
  renderMode: RenderMode;
  camera3DAngle: Camera3DAngle;
  wallStyle: MazeWallStyleId;
  layoutMode: MazeLayoutId;
  trailStyle: TrailStyleId;
  cameraFollow: boolean;
  showMinimap: boolean;
  dangerousHazards: boolean;
  nightMode: boolean;
  godRays: boolean;
  ambientParticles: boolean;
  vignette: boolean;
  collectibleCrumbs: boolean;
  thematicHat: boolean;
  showIntroCard: boolean;
  showOutroCard: boolean;
  soundEnabled: boolean;
  fps: 30 | 60;
  speedScale: number;
  channelName: string;
  customTitle: string;
  customCta: string;
}

export interface MouseState {
  x: number;
  y: number;
  dir: number;
  angle: number;
  pose: 'idle' | 'walk' | 'cheer';
  phase: number;
  jump: number;
  pausing: boolean;
  seg: number;
  fx: number;
  squashX: number;
  squashY: number;
}
