import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Maximize2,
  RefreshCw,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import {
  THUMBNAIL_HEADLINE_PRESETS,
  THUMBNAIL_TEMPLATES,
} from '../config/styles';
import { generateYouTubeSeo } from '../engine/seoGenerator';
import {
  renderThumbnailFrame,
  THUMB_H,
  THUMB_W,
} from '../engine/thumbnailRenderer';
import {
  DifficultyConfig,
  MazeCell,
  ThemeConfig,
  ThumbnailConfig,
  VisualEffectsConfig,
} from '../types/maze';

interface SeoThumbnailPanelProps {
  theme: ThemeConfig;
  diff: DifficultyConfig;
  effects: VisualEffectsConfig;
  thumb: ThumbnailConfig;
  onChangeThumb: (next: ThumbnailConfig) => void;
  grid: MazeCell[][];
  path: [number, number][];
  durationSec: number;
  previewOnStage: boolean;
  onTogglePreviewOnStage: () => void;
  onDownloadThumb: () => void;
  onApplyTitleToVideo: (title: string) => void;
}

export const SeoThumbnailPanel: React.FC<SeoThumbnailPanelProps> = ({
  theme,
  diff,
  effects,
  thumb,
  onChangeThumb,
  grid,
  path,
  durationSec,
  previewOnStage,
  onTogglePreviewOnStage,
  onDownloadThumb,
  onApplyTitleToVideo,
}) => {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [seoVariant, setSeoVariant] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const seo = useMemo(
    () => generateYouTubeSeo(theme, diff, effects, durationSec, seoVariant),
    [theme, diff, effects, durationSec, seoVariant]
  );

  useEffect(() => {
    const cvs = thumbCanvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    renderThumbnailFrame(ctx, {
      theme,
      diff,
      effects,
      thumb,
      grid,
      path,
    });
  }, [theme, diff, effects, thumb, grid, path]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const updateThumb = <K extends keyof ThumbnailConfig>(key: K, val: ThumbnailConfig[K]) => {
    onChangeThumb({ ...thumb, [key]: val });
  };

  return (
    <div className="space-y-5">
      {/* 1. Thumbnail Studio */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Criador de Thumbnail
            </h2>
            <p className="text-[11px] text-slate-400">
              Capa 1280×720 de alto clique para YouTube Kids
            </p>
          </div>
          <button
            type="button"
            onClick={onTogglePreviewOnStage}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
              previewOnStage
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            {previewOnStage ? 'Voltar ao Vídeo' : 'Ver no Palco'}
          </button>
        </div>

        {/* Mini Live Canvas Preview */}
        <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/15 bg-slate-950 shadow-lg">
          <canvas
            ref={thumbCanvasRef}
            width={THUMB_W}
            height={THUMB_H}
            className="w-full h-full block"
          />
        </div>

        <button
          type="button"
          onClick={onDownloadThumb}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Baixar Thumbnail Chamativa PNG (1280×720)
        </button>

        {/* Template Selector */}
        <div>
          <span className="block text-xs font-medium text-slate-300 mb-2">
            Estilo da Capa
          </span>
          <div className="grid grid-cols-2 gap-2">
            {THUMBNAIL_TEMPLATES.map((tpl) => {
              const active = thumb.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => updateThumb('template', tpl.id)}
                  className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-400/10'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: tpl.accent }}
                    />
                    <span className="text-xs font-semibold text-white truncate">
                      {tpl.label}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 line-clamp-2">
                    {tpl.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Headline Presets */}
        <div>
          <span className="block text-xs font-medium text-slate-300 mb-1.5">
            Ideias Prontas de Chamada
          </span>
          <div className="flex flex-wrap gap-1.5">
            {THUMBNAIL_HEADLINE_PRESETS.map((preset) => (
              <button
                key={preset.headline}
                type="button"
                onClick={() =>
                  onChangeThumb({
                    ...thumb,
                    headline: preset.headline,
                    subBadge: preset.subBadge,
                    cornerStamp: preset.cornerStamp,
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 transition-colors cursor-pointer"
              >
                {preset.headline}
              </button>
            ))}
          </div>
        </div>

        {/* Editable Text Fields */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Manchete Principal (Grande)
            </label>
            <input
              type="text"
              value={thumb.headline}
              maxLength={30}
              onChange={(e) => updateThumb('headline', e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Faixa de Destaque
              </label>
              <input
                type="text"
                value={thumb.subBadge}
                maxLength={30}
                onChange={(e) => updateThumb('subBadge', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Selo Canto
              </label>
              <input
                type="text"
                value={thumb.cornerStamp}
                maxLength={12}
                onChange={(e) => updateThumb('cornerStamp', e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d111a] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { key: 'showArrow' as const, label: 'Seta Vermelha' },
              { key: 'showHazards' as const, label: 'Perigos (Gato/Veneno)' },
              { key: 'showMazePreview' as const, label: 'Mapa ao Fundo' },
              { key: 'showChannelBadge' as const, label: 'Nome do Canal' },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/10 text-[11px] text-slate-200 cursor-pointer"
              >
                <span className="truncate">{opt.label}</span>
                <input
                  type="checkbox"
                  checked={thumb[opt.key]}
                  onChange={(e) => updateThumb(opt.key, e.target.checked)}
                  className="w-3.5 h-3.5 accent-amber-400 cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* 2. YouTube SEO Optimizer */}
      <div className="pt-4 border-t border-white/10 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-sm font-semibold text-white">
              SEO para YouTube Kids
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSeoVariant((v) => v + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Variar Textos
          </button>
        </div>

        {/* SEO Readiness Checklist */}
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/20 space-y-1">
          {seo.scoreChecks.map((chk) => (
            <div key={chk.label} className="flex items-center gap-2 text-[11px]">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  chk.ok ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className={chk.ok ? 'text-emerald-100' : 'text-amber-200'}>
                {chk.label}
              </span>
            </div>
          ))}
        </div>

        {/* Optimized Titles */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-300">
            Títulos Otimizados (clique para copiar)
          </span>
          {seo.titles.map((t, idx) => {
            const key = `title-${idx}`;
            return (
              <div
                key={key}
                className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="text-amber-300 font-medium">{t.hook}</span>
                  <span className="tabular-nums">{t.text.length}/100</span>
                </div>
                <p className="text-xs text-white font-medium leading-snug">{t.text}</p>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => copyText(key, t.text)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {copiedKey === key ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copiar Título
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyTitleToVideo(t.text)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 text-[11px] text-sky-200 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Usar na Cena
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Description with Chapters */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-300">
              Descrição + Capítulos Automáticos
            </span>
            <button
              type="button"
              onClick={() => copyText('desc', seo.description)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer"
            >
              {copiedKey === 'desc' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  Copiada
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copiar
                </>
              )}
            </button>
          </div>
          <textarea
            readOnly
            rows={6}
            value={seo.description}
            className="w-full p-2.5 rounded-xl bg-[#0d111a] border border-white/15 text-[11px] text-slate-200 leading-relaxed focus:outline-none resize-none"
          />
        </div>

        {/* Tags */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Tag className="w-3.5 h-3.5 text-amber-300" />
              Tags ({seo.tags.length}/500)
            </span>
            <button
              type="button"
              onClick={() => copyText('tags', seo.tags)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer"
            >
              {copiedKey === 'tags' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  Copiadas
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copiar Tags
                </>
              )}
            </button>
          </div>
          <textarea
            readOnly
            rows={3}
            value={seo.tags}
            className="w-full p-2.5 rounded-xl bg-[#0d111a] border border-white/15 text-[11px] text-slate-300 leading-relaxed focus:outline-none resize-none"
          />
        </div>
      </div>
    </div>
  );
};
