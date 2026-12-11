import {
  Camera3DAngle,
  DifficultyConfig,
  DifficultyId,
  MazeLayoutId,
  MazeWallStyleId,
  ThumbnailConfig,
  ThumbnailTemplateId,
  TrailStyleId,
  VisualEffectsConfig,
} from '../types/maze';

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  FACIL: { id: 'FACIL', label: 'Fácil (6×5)', cols: 6, rows: 5, speedMultiplier: 0.85 },
  MEDIO: { id: 'MEDIO', label: 'Médio (8×7)', cols: 8, rows: 7, speedMultiplier: 0.85 },
  DIFICIL: { id: 'DIFICIL', label: 'Difícil (12×9)', cols: 12, rows: 9, speedMultiplier: 0.9 },
  EXPERT: { id: 'EXPERT', label: 'Expert (15×10)', cols: 15, rows: 10, speedMultiplier: 0.95 },
  LENDARIO: { id: 'LENDARIO', label: 'Lendário (20×12)', cols: 20, rows: 12, speedMultiplier: 1.0 },
  GRANDE: { id: 'GRANDE', label: 'Grande (40×32)', cols: 40, rows: 32, speedMultiplier: 1.05 },
  SUPER: { id: 'SUPER', label: 'Super (50×42)', cols: 50, rows: 42, speedMultiplier: 1.1 },
  GIGANTE: { id: 'GIGANTE', label: 'Gigante (100×90)', cols: 100, rows: 90, speedMultiplier: 1.15 },
  CUSTOM: { id: 'CUSTOM', label: 'Personalizado', cols: 50, rows: 42, speedMultiplier: 1.1 },
};

export const DIFFICULTY_PRESETS = Object.values(DIFFICULTIES).filter((d) => d.id !== 'CUSTOM');
export const DIFFICULTY_LIST = Object.values(DIFFICULTIES);

export const SIZE_QUICK_CHIPS: Array<{ label: string; cols: number; rows: number }> = [
  { label: '24×18', cols: 24, rows: 18 },
  { label: '32×26', cols: 32, rows: 26 },
  { label: '40×32', cols: 40, rows: 32 },
  { label: '50×42', cols: 50, rows: 42 },
  { label: '70×56', cols: 70, rows: 56 },
  { label: '100×90', cols: 100, rows: 90 },
];

export interface WallStyleOption {
  id: MazeWallStyleId;
  label: string;
  description: string;
}

export const WALL_STYLES: WallStyleOption[] = [
  { id: '3d', label: '3D Profundidade', description: 'Blocos em relevo com sombra e topo iluminado' },
  { id: 'hedge', label: 'Sebe Viva', description: 'Arbustos orgânicos com folhagem e profundidade' },
  { id: 'neon', label: 'Neon Glow', description: 'Tubos luminosos com brilho energético' },
  { id: 'wood', label: 'Blocos de Madeira', description: 'Peças de brinquedo com encaixes e veios' },
  { id: 'crystal', label: 'Cristal Mágico', description: 'Paredes facetadas translúcidas com reflexos' },
  { id: 'cartoon', label: 'Cartoon Bold', description: 'Traço clássico com contorno e brilho vivo' },
];

export interface LayoutOption {
  id: MazeLayoutId;
  label: string;
  description: string;
}

export const LAYOUT_OPTIONS: LayoutOption[] = [
  { id: 'dfs', label: 'Corredores Longos', description: 'Caminhos sinuosos clássicos com grandes voltas' },
  { id: 'prim', label: 'Muitas Esquinas', description: 'Bifurcações frequentes onde o Milo pensa mais' },
  { id: 'spiral', label: 'Efeito Espiral', description: 'Trechos compridos em zigue-zague dramático' },
  { id: 'braid', label: 'Com Atalhos', description: 'Alguns loops abertos formando câmaras extras' },
];

export interface TrailStyleOption {
  id: TrailStyleId;
  label: string;
}

export const TRAIL_STYLES: TrailStyleOption[] = [
  { id: 'dashed', label: 'Pontilhado Luminoso' },
  { id: 'rainbow', label: 'Arco-Íris Contínuo' },
  { id: 'sparkles', label: 'Poeira Estelar' },
  { id: 'footprints', label: 'Patinhas do Milo' },
];

export const CAMERA_3D_ANGLES: Array<{ id: Camera3DAngle; label: string; description: string }> = [
  { id: 'chase', label: 'Perseguição 3D', description: 'Câmera dinâmica atrás do Milo pelos corredores' },
  { id: 'isometric', label: 'Isométrica 3D', description: 'Visão inclinada estilo diorama de brinquedo' },
  { id: 'overhead', label: 'Aérea 3D', description: 'Ângulo alto mostrando profundidade e curvas' },
];

export const DEFAULT_EFFECTS: VisualEffectsConfig = {
  renderMode: '2d',
  camera3DAngle: 'chase',
  wallStyle: '3d',
  layoutMode: 'dfs',
  trailStyle: 'rainbow',
  cameraFollow: true,
  showMinimap: true,
  dangerousHazards: true,
  nightMode: true,
  godRays: true,
  ambientParticles: true,
  vignette: true,
  collectibleCrumbs: true,
  thematicHat: true,
  showIntroCard: true,
  showOutroCard: true,
  soundEnabled: false,
  fps: 30,
  speedScale: 1.0,
  channelName: 'Turma do Milo Kids',
  customTitle: 'Ajude o Milo a achar o queijo! 🧀',
  customCta: 'INSCREVA-SE 🔔',
};

export interface ThumbnailTemplateOption {
  id: ThumbnailTemplateId;
  label: string;
  description: string;
  accent: string;
}

export const THUMBNAIL_TEMPLATES: ThumbnailTemplateOption[] = [
  {
    id: 'explosao',
    label: 'Desafio Épico',
    description: 'Raios vibrantes, Milo vs armadilhas e seta para o queijo',
    accent: '#ff6b35',
  },
  {
    id: 'noturno',
    label: 'Mistério Noturno',
    description: 'Lanterna brilhante no escuro com veneno e neon',
    accent: '#7c3aed',
  },
  {
    id: 'gigante',
    label: 'Labirinto 99%',
    description: 'Mapa real do labirinto ao fundo com X vermelho',
    accent: '#ef4444',
  },
  {
    id: 'kids',
    label: 'Kids Colorido',
    description: 'Arco-íris alegre com estrelas e queijo gigante',
    accent: '#ec4899',
  },
];

export const THUMBNAIL_HEADLINE_PRESETS: Array<{ headline: string; subBadge: string; cornerStamp: string }> = [
  { headline: 'LABIRINTO IMPOSSÍVEL?!', subBadge: '99% NÃO ACHAM O QUEIJO', cornerStamp: 'NOVO!' },
  { headline: 'CUIDADO COM O GATO!', subBadge: 'FUGA NO ESCURO 🌙', cornerStamp: 'PERIGO!' },
  { headline: 'QUAL É O CAMINHO?', subBadge: 'DESAFIO DO MILO 🧀', cornerStamp: 'KIDS' },
  { headline: 'NÃO TOQUE NO VENENO!', subBadge: 'LABIRINTO GIGANTE', cornerStamp: 'DIFÍCIL!' },
];

export const DEFAULT_THUMBNAIL: ThumbnailConfig = {
  template: 'explosao',
  headline: 'LABIRINTO IMPOSSÍVEL?!',
  subBadge: '99% NÃO ACHAM O QUEIJO',
  cornerStamp: 'NOVO!',
  showArrow: true,
  showHazards: true,
  showMazePreview: true,
  showChannelBadge: true,
};

