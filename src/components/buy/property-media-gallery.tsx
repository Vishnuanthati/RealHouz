'use client';

import { Camera, ChevronLeft, ChevronRight, Film, Maximize2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PropertyMediaItem } from '@/app/api/properties/[id]/route';

export default function PropertyMediaGallery({
  propertyName,
  photos,
  videos,
}: {
  propertyName: string;
  photos: PropertyMediaItem[];
  videos: PropertyMediaItem[];
}) {
  const [tab, setTab] = useState<'photos' | 'videos'>('photos');
  const [photoIdx, setPhotoIdx] = useState(0);
  const [videoIdx, setVideoIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const activePhoto = photos[photoIdx] ?? photos[0];
  const activeVideo = videos[videoIdx] ?? videos[0];

  const prevPhoto = () => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length);
  const nextPhoto = () => setPhotoIdx((i) => (i + 1) % photos.length);

  return (
    <div className="space-y-3">
      {/* Photos / Videos Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] p-1">
          <button
            type="button"
            onClick={() => setTab('photos')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'photos'
                ? 'bg-[#926C15] text-white shadow-xs'
                : 'text-[#6B5E48] hover:text-[#1C1710]'
            }`}
          >
            <Camera size={14} />
            Photos ({photos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('videos')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'videos'
                ? 'bg-[#926C15] text-white shadow-xs'
                : 'text-[#6B5E48] hover:text-[#1C1710]'
            }`}
          >
            <Film size={14} />
            Videos ({videos.length})
          </button>
        </div>

        {tab === 'photos' && activePhoto && (
          <span className="rounded-full border border-[#E6DEC8] bg-white px-3 py-1 text-[11px] font-semibold text-[#6B5E48]">
            {activePhoto.category} · {photoIdx + 1}/{photos.length}
          </span>
        )}
      </div>

      {/* Main Stage */}
      {tab === 'photos' && activePhoto ? (
        <div
          className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#E6DEC8] bg-[#F5F1E8]"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            if (dx > 40) prevPhoto();
            else if (dx < -40) nextPhoto();
            touchStartX.current = null;
          }}
        >
          <img
            src={activePhoto.url}
            alt={`${propertyName} — ${activePhoto.title}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="!mb-0 text-sm font-semibold">{activePhoto.title}</p>
                {activePhoto.isPlaceholder && (
                  <span className="text-[11px] text-[#F4E7C3]">
                    Illustrative placeholder preview
                  </span>
                )}
              </div>
            </div>
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevPhoto}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1C1710] shadow-md transition hover:bg-white"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={nextPhoto}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1C1710] shadow-md transition hover:bg-white"
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setZoomed(true)}
            aria-label="Zoom property photo"
            className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] shadow-sm transition hover:bg-white"
          >
            <Maximize2 size={13} /> Zoom
          </button>
        </div>
      ) : activeVideo ? (
        <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-[#1C1710]">
          <video
            key={activeVideo.url}
            src={activeVideo.url}
            controls
            playsInline
            preload="metadata"
            className="aspect-[16/10] w-full object-cover"
          />
          <div className="flex items-center justify-between bg-white px-4 py-2.5 text-xs">
            <span className="font-semibold text-[#1C1710]">{activeVideo.title}</span>
            {activeVideo.isPlaceholder && (
              <span className="rounded-full bg-[#FAF7EF] px-2.5 py-0.5 text-[11px] font-medium text-[#6B5E48]">
                Illustrative walkthrough
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center rounded-2xl border border-[#E6DEC8] bg-[#FAF7EF] text-sm text-[#6B5E48]">
          No videos uploaded for this property.
        </div>
      )}

      {/* Thumbnails Strip */}
      {tab === 'photos' && photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setPhotoIdx(idx)}
              aria-label={`View ${photo.title}`}
              className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                idx === photoIdx
                  ? 'border-[#926C15] ring-2 ring-[#926C15]/25'
                  : 'border-[#E6DEC8] opacity-75 hover:opacity-100'
              }`}
            >
              <img src={photo.url} alt={photo.title} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {tab === 'videos' && videos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {videos.map((vid, idx) => (
            <button
              key={vid.id}
              type="button"
              onClick={() => setVideoIdx(idx)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                idx === videoIdx
                  ? 'border-[#926C15] bg-[#926C15] text-white'
                  : 'border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
              }`}
            >
              <Film size={13} />
              {vid.category}
            </button>
          ))}
        </div>
      )}

      {/* Zoom Lightbox */}
      {zoomed && activePhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed property image"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Close zoom"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1C1710] shadow-lg"
          >
            <X size={20} />
          </button>
          <img
            src={activePhoto.url}
            alt={activePhoto.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
