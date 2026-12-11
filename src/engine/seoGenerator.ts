import { DifficultyConfig, ThemeConfig, VisualEffectsConfig } from '../types/maze';

export interface YouTubeSeoBundle {
  titles: Array<{ text: string; hook: string }>;
  description: string;
  tags: string;
  hashtags: string[];
  scoreChecks: Array<{ label: string; ok: boolean }>;
}

function fmtTimestamp(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

export function generateYouTubeSeo(
  theme: ThemeConfig,
  diff: DifficultyConfig,
  effects: VisualEffectsConfig,
  durationSec: number,
  variant = 0
): YouTubeSeoBundle {
  const sizeLabel = `${diff.cols}×${diff.rows}`;
  const channel = effects.channelName.trim() || 'Turma do Milo Kids';
  const themeName = theme.shortLabel;
  const nightPhrase = effects.nightMode ? 'no Escuro (Modo Noturno)' : '';
  const hazardPhrase = effects.dangerousHazards
    ? 'Desviando de Patinhas de Gato, Veneno e Queijo Verde'
    : 'em Corrida Super Rápida';

  const titlePool: Array<{ text: string; hook: string }> = [
    {
      text: `Milo no Labirinto ${sizeLabel} ${nightPhrase} — Vai Achar o Queijo? 🧀`.replace(/\s+/g, ' ').trim(),
      hook: 'Curiosidade + Tamanho exato',
    },
    {
      text: `DESAFIO KIDS: Labirinto Gigante ${themeName} (${sizeLabel}) com Armadilhas! 🐭`,
      hook: 'Alta busca Infantil + Tema',
    },
    {
      text: `99% Erram! Ajude o Ratinho Milo ${effects.nightMode ? 'no Escuro 🌙' : `em ${themeName}`} 🧀`,
      hook: 'Alto CTR para Thumbnail',
    },
    {
      text: `Fuga do Rato Milo: Labirinto ${sizeLabel} ${themeName} | ${channel}`,
      hook: 'Marca do Canal + Palavra-chave',
    },
  ];

  // Rotate pool cleanly based on variant so "Regerar Sugestões" gives fresh order
  const titles = [
    titlePool[variant % titlePool.length],
    titlePool[(variant + 1) % titlePool.length],
    titlePool[(variant + 2) % titlePool.length],
  ];

  const walkStartSec = effects.showIntroCard ? 3.6 : 0.8;
  const celebSec = Math.max(walkStartSec + 4, durationSec - (effects.showOutroCard ? 7 : 3));
  const outroSec = effects.showOutroCard ? Math.max(celebSec + 2, durationSec - 4) : durationSec;

  const hashtags = [
    '#LabirintoInfantil',
    '#RatinhoMilo',
    '#DesenhoInfantil',
    effects.nightMode ? '#ModoNoturno' : '#DesafioKids',
    `#${themeName.replace(/[^a-zA-Z0-9]/g, '')}`,
  ];

  const description = [
    `🐭🧀 Bem-vindos ao canal ${channel}! Hoje o ratinho Milo enfrenta um super labirinto de ${sizeLabel} células no cenário ${theme.label}${effects.nightMode ? ' totalmente no MODO NOTURNO com brilho especial' : ''}!`,
    '',
    `⚠️ Será que o Milo consegue encontrar o queijo dourado ${hazardPhrase.toLowerCase()}? Comente em quantos segundos você descobriu a saída!`,
    '',
    '📌 Capítulos do Vídeo:',
    `${fmtTimestamp(0)} ${effects.showIntroCard ? 'Abertura do Canal Kids' : 'Início do Desafio'}`,
    `${fmtTimestamp(walkStartSec)} Milo entra no labirinto ${sizeLabel}`,
    `${fmtTimestamp(celebSec)} Milo encontra o Queijo & Festa! 🎉`,
    ...(effects.showOutroCard ? [`${fmtTimestamp(outroSec)} Próximo Desafio & Inscreva-se`] : []),
    '',
    '🔔 Gostou da aventura? Deixe seu LIKE 👍, se inscreva no canal e ative o sininho para acompanhar novos labirintos do Milo todos os dias!',
    '',
    hashtags.join(' '),
  ].join('\n');

  const rawTags = [
    'labirinto do rato',
    'ratinho milo',
    'labirinto infantil',
    'desenho infantil educativo',
    'desafio do labirinto',
    `labirinto ${sizeLabel}`,
    `labirinto ${diff.cols}x${diff.rows}`,
    theme.label.toLowerCase(),
    themeName.toLowerCase(),
    effects.nightMode ? 'labirinto modo noturno' : 'labirinto colorido',
    effects.dangerousHazards ? 'armadilhas labirinto' : 'jogo de labirinto kids',
    'vídeo para crianças',
    'animação infantil 1080p',
    'encontre a saída',
    'queijo no labirinto',
    channel.toLowerCase(),
  ];

  // Respect YouTube's 500-char tags limit cleanly
  const keptTags: string[] = [];
  let charCount = 0;
  for (const tag of rawTags) {
    const nextLen = charCount + (keptTags.length > 0 ? 2 : 0) + tag.length;
    if (nextLen <= 495) {
      keptTags.push(tag);
      charCount = nextLen;
    }
  }
  const tags = keptTags.join(', ');

  const scoreChecks = [
    { label: 'Título com até 70 caracteres (ideal para busca)', ok: titles[0].text.length <= 70 },
    { label: 'Capítulos automáticos na descrição', ok: true },
    { label: `Tags otimizadas (${tags.length}/500 caracteres)`, ok: tags.length >= 180 && tags.length <= 500 },
    { label: 'Hashtags infantis estratégicas incluídas', ok: hashtags.length >= 4 },
  ];

  return {
    titles,
    description,
    tags,
    hashtags,
    scoreChecks,
  };
}
