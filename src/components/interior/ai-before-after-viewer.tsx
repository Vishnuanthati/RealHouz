'use client';

import {
  Columns2,
  Download,
  Expand,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useState } from 'react';
import type { GeneratedDesignVariation } from '@/lib/ai-interior-redesign';

export type ComparisonViewMode = 'slider' | 'side-by-side' | 'after' | 'before';

export function triggerImageDownload(dataUrlOrUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrlOrUrl;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadBeforeAfterComparison(
  beforeSrc: string,
  afterSrc: string,
  filename = 'realhouz-before-after-interior.png'
) {
  const loadImg = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load image for comparison export.'));
      img.src = src;
    });

  const [beforeImg, afterImg] = await Promise.all([loadImg(beforeSrc), loadImg(afterSrc)]);
  const targetH = Math.max(beforeImg.naturalHeight || 720, afterImg.naturalHeight || 720, 720);
  const beforeW = Math.round(
    ((beforeImg.naturalWidth || 960) / (beforeImg.naturalHeight || 720)) * targetH
  );
  const afterW = Math.round(
    ((afterImg.naturalWidth || 960) / (afterImg.naturalHeight || 720)) * targetH
  );
  const gap = 24;
  const headerH = 52;

  const canvas = document.createElement('canvas');
  canvas.width = beforeW + afterW + gap * 3;
  canvas.height = targetH + headerH + gap;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1C1710';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('BEFORE (Original Room)', gap, 34);
  ctx.fillStyle = '#926C15';
  ctx.fillText('AFTER (RealHouz AI Interior Redesign)', beforeW + gap * 2, 34);

  ctx.drawImage(beforeImg, gap, headerH, beforeW, targetH);
  ctx.drawImage(afterImg, beforeW + gap * 2, headerH, afterW, targetH);

  const dataUrl = canvas.toDataURL('image/png');
  triggerImageDownload(dataUrl, filename);
}

export default function AiBeforeAfterViewer({
  originalImage,
  activeImage,
  variations,
  activeVariationIndex,
  onSelectVariation,
  roomLabel,
  styleLabel,
}: {
  originalImage: string;
  activeImage: string;
  variations: GeneratedDesignVariation[];
  activeVariationIndex: number;
  onSelectVariation: (idx: number) => void;
  roomLabel: string;
  styleLabel: string;
}) {
  const [viewMode, setViewMode] = useState<ComparisonViewMode>('slider');
  const [sliderPos, setSliderPos] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  const renderStage = (inModal = false) => (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              viewMode === 'slider'
                ? 'bg-[#926C15] text-white'
                : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
            }`}
          >
            <SlidersHorizontal size={12} /> Comparison Slider
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side-by-side')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              viewMode === 'side-by-side'
                ? 'bg-[#926C15] text-white'
                : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
            }`}
          >
            <Columns2 size={12} /> Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setViewMode('after')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              viewMode === 'after'
                ? 'bg-[#926C15] text-white'
                : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
            }`}
          >
            AI Result
          </button>
          <button
            type="button"
            onClick={() => setViewMode('before')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              viewMode === 'before'
                ? 'bg-[#926C15] text-white'
                : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
            }`}
          >
            Original
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
          >
            <ZoomOut size={12} />
          </button>
          <span className="min-w-[42px] text-center text-xs font-bold text-[#6B5E48]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 2.5}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
          >
            <ZoomIn size={12} />
          </button>

          <button
            type="button"
            onClick={() =>
              triggerImageDownload(
                activeImage,
                `realhouz-${roomLabel.toLowerCase().replace(/\s+/g, '-')}-ai.png`
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
          >
            <Download size={12} /> HD Image
          </button>
          <button
            type="button"
            onClick={() =>
              void downloadBeforeAfterComparison(
                originalImage,
                activeImage,
                `realhouz-${roomLabel.toLowerCase().replace(/\s+/g, '-')}-comparison.png`
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
          >
            <Download size={12} /> Before/After
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={inModal ? 'Exit fullscreen preview' : 'Fullscreen preview'}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
          >
            {inModal ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            {inModal ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
      </div>

      {/* Viewport */}
      {viewMode === 'side-by-side' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]">
            <div className="border-b border-[#E6DEC8] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
              Original Room
            </div>
            <div className="overflow-auto">
              <img
                src={originalImage}
                alt="Original uploaded room"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="h-auto max-h-[460px] w-full object-contain transition-transform duration-200"
              />
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-[#926C15]/40 bg-[#FAF7EF]">
            <div className="border-b border-[#E6DEC8] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
              AI Redesigned · {styleLabel}
            </div>
            <div className="overflow-auto">
              <img
                src={activeImage}
                alt="AI generated interior design"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="h-auto max-h-[460px] w-full object-contain transition-transform duration-200"
              />
            </div>
          </div>
        </div>
      ) : viewMode === 'slider' ? (
        <div className="relative overflow-hidden rounded-xl border border-[#E6DEC8] bg-[#1C1710]/5">
          <div
            className={`relative mx-auto w-full overflow-hidden select-none ${
              inModal ? 'max-h-[72vh]' : 'max-h-[480px]'
            }`}
          >
            <img
              src={activeImage}
              alt="AI generated interior design"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
              className="block max-h-[480px] w-full object-contain transition-transform duration-200"
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <img
                src={originalImage}
                alt="Original uploaded room"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="block h-full max-h-[480px] w-full object-contain transition-transform duration-200"
              />
            </div>

            {/* Divider line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#926C15] text-white shadow-md">
                <Expand size={13} />
              </div>
            </div>

            <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#1C1710]/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Before
            </span>
            <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-[#926C15]/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              After · {styleLabel}
            </span>

            <input
              type="range"
              aria-label="Before and after comparison slider"
              min={0}
              max={100}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </div>
      ) : (
        <div className="overflow-auto rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] p-2">
          <img
            src={viewMode === 'before' ? originalImage : activeImage}
            alt={viewMode === 'before' ? 'Original uploaded room' : 'AI generated interior design'}
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            className="mx-auto max-h-[480px] w-full object-contain transition-transform duration-200"
          />
        </div>
      )}

      {/* Variations Strip */}
      {variations.length > 1 && (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
            Generated Design Variations ({variations.length})
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {variations.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVariation(idx)}
                className={`group relative overflow-hidden rounded-xl border text-left transition ${
                  idx === activeVariationIndex
                    ? 'border-[#926C15] ring-2 ring-[#926C15]/30'
                    : 'border-[#E6DEC8] hover:border-[#926C15]'
                }`}
              >
                <img
                  src={v.imageDataUrl}
                  alt={`Design variation ${idx + 1}`}
                  className="h-20 w-full object-cover"
                />
                <span
                  className={`block px-2 py-1 text-[10px] font-bold ${
                    idx === activeVariationIndex
                      ? 'bg-[#926C15] text-white'
                      : 'bg-white text-[#1C1710]'
                  }`}
                >
                  Variation {idx + 1}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {renderStage(false)}
      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen AI Interior Preview"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C1710]/85 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="max-h-[95vh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <strong className="text-sm font-bold text-[#1C1710]">
                {roomLabel} · {styleLabel} AI Interior Preview
              </strong>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1 text-xs font-semibold text-[#6B5E48] hover:text-[#1C1710]"
              >
                <X size={13} /> Close
              </button>
            </div>
            {renderStage(true)}
          </div>
        </div>
      )}
    </>
  );
}
