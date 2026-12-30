'use client';

import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  Clock,
  Download,
  Edit3,
  History,
  ImagePlus,
  Loader2,
  Pencil,
  RefreshCw,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AI_COLOR_PALETTES,
  AI_DESIGN_TOOLS,
  AI_INTERIOR_STYLES,
  AI_ROOM_TYPES,
  BUDGET_PRESETS_INR,
  CEILING_DESIGN_OPTIONS,
  DECORATION_PREFERENCE_OPTIONS,
  DEFAULT_AI_REDESIGN_CONFIG,
  FLOORING_MATERIAL_OPTIONS,
  FURNITURE_PREFERENCE_OPTIONS,
  LIGHTING_PREFERENCE_OPTIONS,
  WALL_DESIGN_OPTIONS,
  type AiInteriorRedesignConfig,
  type AiRoomType,
  type CustomizationFieldKey,
  type GeneratedDesignVariation,
  type RoomAnalysisSummary,
  type SavedAiInteriorDesign,
} from '@/lib/ai-interior-redesign';
import AiBeforeAfterViewer, {
  downloadBeforeAfterComparison,
  triggerImageDownload,
} from './ai-before-after-viewer';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 12 * 1024 * 1024;

const QUICK_EDIT_SUGGESTIONS = [
  'Change the sofa colour to blue',
  'Replace the flooring with marble',
  'Add a wooden TV unit',
  'Add warm lighting',
  'Change the wall colour to white',
  'Add a modern false ceiling',
  'Keep everything the same except the curtains',
];

interface HistoryEntry {
  id: string;
  label: string;
  imageDataUrl: string;
  promptUsed: string;
  createdAt: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ACCEPTED_TYPES.has(file.type.toLowerCase())) {
      reject(new Error('Unsupported format. Please upload JPG, JPEG, PNG, or WEBP.'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      reject(new Error('File size exceeds 12 MB limit.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export default function AiInteriorRedesignSection({
  projectId,
  ownerId,
}: {
  projectId?: string | null;
  ownerId?: string;
}) {
  const roomInputRef = useRef<HTMLInputElement | null>(null);
  const inspirationInputRef = useRef<HTMLInputElement | null>(null);

  const [roomImage, setRoomImage] = useState<string | null>(null);
  const [roomFileName, setRoomFileName] = useState<string>('');
  const [inspirationImage, setInspirationImage] = useState<string | null>(null);
  const [inspirationFileName, setInspirationFileName] = useState<string>('');
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [detectingRoom, setDetectingRoom] = useState(false);
  const [roomAnalysis, setRoomAnalysis] = useState<RoomAnalysisSummary | null>(null);
  const [dreamPrompt, setDreamPrompt] = useState('');

  const [config, setConfig] = useState<AiInteriorRedesignConfig>(DEFAULT_AI_REDESIGN_CONFIG);

  const [providerStatus, setProviderStatus] = useState<{
    checked: boolean;
    configured: boolean;
    provider: string | null;
    message?: string;
  }>({ checked: false, configured: true, provider: null });

  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [variations, setVariations] = useState<GeneratedDesignVariation[]>([]);
  const [activeVariationIdx, setActiveVariationIdx] = useState(0);
  const [activePromptUsed, setActivePromptUsed] = useState('');

  // Edit / Undo / Redo / History
  const [editInstruction, setEditInstruction] = useState('');
  const [editingDesign, setEditingDesign] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);

  // Save / Saved Gallery / Compare
  const [saveName, setSaveName] = useState('');
  const [savingDesign, setSavingDesign] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedAiInteriorDesign[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const selectedToolMeta = useMemo(
    () => AI_DESIGN_TOOLS.find((t) => t.id === config.tool) ?? AI_DESIGN_TOOLS[0],
    [config.tool]
  );
  const relevantFields = useMemo(
    () => new Set<CustomizationFieldKey>(selectedToolMeta.relevantFields),
    [selectedToolMeta]
  );

  const activeGeneratedImage =
    historyIndex >= 0 && history[historyIndex]
      ? history[historyIndex].imageDataUrl
      : variations[activeVariationIdx]?.imageDataUrl ?? null;

  const ownerHeaders = useMemo(
    (): Record<string, string> => (ownerId ? { 'x-realhouz-owner-id': ownerId } : {}),
    [ownerId]
  );

  const fetchSavedDesigns = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
      const res = await fetch(`/api/interior-ai/designs${qs}`, {
        headers: ownerHeaders,
      });
      if (res.ok) {
        const data = (await res.json()) as { designs?: SavedAiInteriorDesign[] };
        setSavedDesigns(data.designs ?? []);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingSaved(false);
    }
  }, [ownerHeaders, projectId]);

  useEffect(() => {
    void fetchSavedDesigns();
    fetch('/api/interior-ai/generate')
      .then((r) => r.json())
      .then((data: { configured?: boolean; provider?: string | null; message?: string }) => {
        setProviderStatus({
          checked: true,
          configured: Boolean(data.configured),
          provider: data.provider ?? null,
          message: data.message,
        });
      })
      .catch(() => {
        setProviderStatus({ checked: true, configured: true, provider: null });
      });
  }, [fetchSavedDesigns]);

  const handleRoomFile = async (file: File) => {
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setRoomImage(dataUrl);
      setRoomFileName(file.name);
      setRoomAnalysis(null);
      setGenerationError(null);

      // Auto-detect room type
      setDetectingRoom(true);
      try {
        const res = await fetch('/api/interior-ai/detect-room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomImageDataUrl: dataUrl }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            analysis?: RoomAnalysisSummary | null;
          };
          if (payload.analysis) {
            setRoomAnalysis(payload.analysis);
            setConfig((prev) => ({
              ...prev,
              roomType: payload.analysis!.detectedRoomType as AiRoomType,
            }));
          }
        }
      } catch {
        // Auto-detection is optional
      } finally {
        setDetectingRoom(false);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleInspirationFile = async (file: File) => {
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setInspirationImage(dataUrl);
      setInspirationFileName(file.name);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load inspiration image.');
    }
  };

  const handleGenerate = async (customDreamPrompt?: string) => {
    if (!roomImage) {
      setGenerationError('Please upload a room image first.');
      return;
    }
    const effectiveDreamPrompt = (customDreamPrompt ?? '').trim();
    if (customDreamPrompt !== undefined && !effectiveDreamPrompt) {
      setGenerationError('Please describe your dream interior before generating.');
      return;
    }
    setGenerating(true);
    setGenerationError(null);
    setSaveNotice(null);

    try {
      const res = await fetch('/api/interior-ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomImageDataUrl: roomImage,
          inspirationImageDataUrl: inspirationImage,
          dreamPrompt: effectiveDreamPrompt || undefined,
          config,
          roomAnalysis,
        }),
      });
      const payload = (await res.json()) as {
        variations?: GeneratedDesignVariation[];
        promptUsed?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !payload.variations?.length) {
        if (payload.code === 'AI_PROVIDER_UNCONFIGURED') {
          setProviderStatus({
            checked: true,
            configured: false,
            provider: null,
            message: payload.error,
          });
        }
        throw new Error(payload.error || 'AI interior design generation failed.');
      }

      setVariations(payload.variations);
      setActiveVariationIdx(0);
      setActivePromptUsed(payload.promptUsed || payload.variations[0].promptUsed);
      setHistory([
        {
          id: `hist-${Date.now()}`,
          label: `Initial ${selectedToolMeta.label} (${config.style})`,
          imageDataUrl: payload.variations[0].imageDataUrl,
          promptUsed: payload.promptUsed || payload.variations[0].promptUsed,
          createdAt: new Date().toISOString(),
        },
      ]);
      setHistoryIndex(0);
      setSaveName(`${config.roomType} · ${config.style}`);
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Unable to generate AI interior design.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleEditDesign = async () => {
    if (!activeGeneratedImage || !editInstruction.trim()) return;
    setEditingDesign(true);
    setGenerationError(null);

    try {
      const res = await fetch('/api/interior-ai/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentImageDataUrl: activeGeneratedImage,
          originalImageDataUrl: roomImage,
          instruction: editInstruction.trim(),
          roomType: config.roomType,
          style: config.style,
          preservation: config.preservation,
        }),
      });
      const payload = (await res.json()) as {
        updatedDesign?: GeneratedDesignVariation;
        promptUsed?: string;
        error?: string;
      };
      if (!res.ok || !payload.updatedDesign) {
        throw new Error(payload.error || 'Could not apply design edit.');
      }

      const nextEntry: HistoryEntry = {
        id: `hist-${Date.now()}`,
        label: editInstruction.trim(),
        imageDataUrl: payload.updatedDesign.imageDataUrl,
        promptUsed: payload.promptUsed || payload.updatedDesign.promptUsed,
        createdAt: new Date().toISOString(),
      };
      const nextHistory = [...history.slice(0, historyIndex + 1), nextEntry];
      setHistory(nextHistory);
      setHistoryIndex(nextHistory.length - 1);
      setActivePromptUsed(nextEntry.promptUsed);
      setEditInstruction('');
    } catch (err) {
      setGenerationError(err instanceof Error ? err.message : 'Unable to apply design edit.');
    } finally {
      setEditingDesign(false);
    }
  };

  const handleSelectVariation = (idx: number) => {
    setActiveVariationIdx(idx);
    const chosen = variations[idx];
    if (chosen) {
      setHistory([
        {
          id: `hist-${Date.now()}`,
          label: `Variation ${idx + 1} (${config.style})`,
          imageDataUrl: chosen.imageDataUrl,
          promptUsed: chosen.promptUsed,
          createdAt: chosen.createdAt,
        },
      ]);
      setHistoryIndex(0);
      setActivePromptUsed(chosen.promptUsed);
    }
  };

  const handleSaveDesign = async () => {
    if (!roomImage || !activeGeneratedImage) return;
    setSavingDesign(true);
    setSaveNotice(null);
    try {
      const res = await fetch('/api/interior-ai/designs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...ownerHeaders,
        },
        body: JSON.stringify({
          projectId: projectId ?? null,
          name: saveName.trim() || `${config.roomType} · ${config.style}`,
          tool: config.tool,
          roomType: config.roomType,
          style: config.style,
          originalImageDataUrl: roomImage,
          generatedImageDataUrl: activeGeneratedImage,
          variations: variations.map((v) => ({
            id: v.id,
            imageUrl: v.imageDataUrl,
            promptUsed: v.promptUsed,
          })),
          config,
          promptUsed: activePromptUsed,
          editHistory: history.map((h) => ({
            instruction: h.label,
            imageUrl: h.imageDataUrl,
            createdAt: h.createdAt,
          })),
        }),
      });
      const payload = (await res.json()) as { design?: SavedAiInteriorDesign; error?: string };
      if (!res.ok || !payload.design) {
        throw new Error(payload.error || 'Could not save design.');
      }
      setSavedDesigns((prev) => [payload.design!, ...prev]);
      setSaveNotice('AI Interior Design saved to your RealHouz account.');
    } catch (err) {
      setSaveNotice(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingDesign(false);
    }
  };

  const handleRenameSaved = async (id: string) => {
    if (!renameDraft.trim()) return;
    try {
      const res = await fetch(`/api/interior-ai/designs/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...ownerHeaders },
        body: JSON.stringify({ name: renameDraft.trim() }),
      });
      if (res.ok) {
        const data = (await res.json()) as { design?: SavedAiInteriorDesign };
        if (data.design) {
          setSavedDesigns((prev) => prev.map((d) => (d.id === id ? data.design! : d)));
        }
        setRenamingId(null);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteSaved = async (id: string) => {
    try {
      const res = await fetch(`/api/interior-ai/designs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: ownerHeaders,
      });
      if (res.ok) {
        setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
        setCompareIds((prev) => prev.filter((cid) => cid !== id));
      }
    } catch {
      // ignore
    }
  };

  const comparedSaved = useMemo(
    () => savedDesigns.filter((d) => compareIds.includes(d.id)).slice(0, 2),
    [compareIds, savedDesigns]
  );

  return (
    <section
      id="ai-interior-redesign-section"
      aria-label="AI Interior Redesign"
      className="mt-4 space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs sm:p-6"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DEC8] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#926C15] text-white shadow-xs">
            <Wand2 size={18} />
          </span>
          <div>
            <h2 className="!m-0 !text-lg font-bold text-[#1C1710] sm:!text-xl">
              AI Interior Redesign
            </h2>
            <p className="!m-0 text-xs text-[#6B5E48]">
              Upload your room photo, pick an AI design tool &amp; style, and generate photorealistic
              redesigns while preserving doors, windows, walls &amp; perspective.
            </p>
          </div>
        </div>
        {providerStatus.checked && !providerStatus.configured && (
          <div className="flex items-start gap-2 rounded-xl border border-[#DBB42C] bg-[#FAF5E4] px-3 py-2 text-xs text-[#1C1710]">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#926C15]" />
            <span>
              <strong>API Setup Required:</strong> {providerStatus.message}
            </span>
          </div>
        )}
      </div>

      {/* Step 1: Room Image Upload + Optional Inspiration Image */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Room Upload (2 cols) */}
        <div className="space-y-2 lg:col-span-2">
          <div className="flex items-center justify-between">
            <strong className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
              1. Upload Room Image (JPG, JPEG, PNG, WEBP)
            </strong>
            {detectingRoom && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#926C15]">
                <Loader2 size={12} className="animate-spin" /> Detecting room type…
              </span>
            )}
            {roomAnalysis && !detectingRoom && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF5E4] px-2.5 py-0.5 text-[11px] font-semibold text-[#76550F]">
                <Sparkles size={11} /> AI Detected: {roomAnalysis.detectedRoomType} (
                {roomAnalysis.confidence}%)
              </span>
            )}
          </div>

          <input
            ref={roomInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            aria-label="Upload room image"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleRoomFile(file);
              e.target.value = '';
            }}
          />

          {!roomImage ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => roomInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') roomInputRef.current?.click();
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleRoomFile(file);
              }}
              className={`flex min-h-[210px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragOver
                  ? 'border-[#926C15] bg-[#FAF5E4]'
                  : 'border-[#E6DEC8] bg-[#FAF7EF]/60 hover:border-[#926C15]'
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#926C15]/10 text-[#926C15]">
                <Upload size={22} />
              </span>
              <strong className="text-sm font-bold text-[#1C1710]">
                Drag &amp; drop your room photo here, or click to browse
              </strong>
              <span className="text-xs text-[#6B5E48]">
                Supports JPG, JPEG, PNG, WEBP up to 12 MB · Preserves walls, doors &amp; windows
              </span>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-[#FAF7EF]">
              <div className="relative">
                <img
                  src={roomImage}
                  alt="Uploaded room preview"
                  className="max-h-[260px] w-full object-contain bg-[#1C1710]/5"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] bg-white px-3 py-2">
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-bold text-[#1C1710]">
                      {roomFileName || 'Uploaded Room'}
                    </span>
                    {roomAnalysis?.observedElements?.length ? (
                      <span className="block truncate text-[11px] text-[#6B5E48]">
                        Detected: {roomAnalysis.observedElements.join(', ')}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => roomInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                    >
                      <RefreshCw size={12} /> Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRoomImage(null);
                        setRoomFileName('');
                        setRoomAnalysis(null);
                        setVariations([]);
                        setHistory([]);
                        setHistoryIndex(-1);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#6B5E48] hover:text-[#1C1710]"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Optional Reference / Inspiration Image */}
        <div className="space-y-2">
          <strong className="block text-xs font-bold uppercase tracking-wider text-[#926C15]">
            Reference / Inspiration (Optional)
          </strong>
          <input
            ref={inspirationInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            aria-label="Upload inspiration image"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleInspirationFile(file);
              e.target.value = '';
            }}
          />
          {!inspirationImage ? (
            <button
              type="button"
              onClick={() => inspirationInputRef.current?.click()}
              className="flex min-h-[210px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E6DEC8] bg-[#FAF7EF]/50 p-4 text-center transition hover:border-[#926C15]"
            >
              <ImagePlus size={22} className="text-[#926C15]" />
              <span className="text-xs font-bold text-[#1C1710]">
                Add Inspiration Photo
              </span>
              <span className="text-[11px] text-[#6B5E48]">
                Transfer mood, materials or colour tone from a reference interior
              </span>
            </button>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white">
              <img
                src={inspirationImage}
                alt="Inspiration reference preview"
                className="h-[195px] w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 border-t border-[#E6DEC8] px-3 py-2">
                <span className="truncate text-[11px] font-semibold text-[#1C1710]">
                  {inspirationFileName || 'Reference'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => inspirationInputRef.current?.click()}
                    className="rounded border border-[#E6DEC8] px-2 py-0.5 text-[11px] font-semibold text-[#1C1710]"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspirationImage(null);
                      setInspirationFileName('');
                    }}
                    className="rounded border border-[#E6DEC8] px-2 py-0.5 text-[11px] font-semibold text-[#6B5E48]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800"
        >
          <AlertCircle size={14} /> {uploadError}
        </div>
      )}

      {/* Describe Your Dream Interior (always visible below upload section) */}
      <div
        id="describe-dream-interior-section"
        className="space-y-3 rounded-2xl border border-[#926C15]/35 bg-[#FAF7EF]/70 p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor="dream-interior-prompt"
              className="block text-sm font-bold text-[#1C1710]"
            >
              Describe Your Dream Interior
            </label>
            <p className="!m-0 text-xs text-[#6B5E48]">
              Enter a custom prompt describing furniture, colours, lighting, flooring, materials,
              decorations, and interior styles. Your original room structure, walls, doors,
              windows, and perspective will be preserved.
            </p>
          </div>
        </div>

        <textarea
          id="dream-interior-prompt"
          rows={3}
          value={dreamPrompt}
          onChange={(e) => setDreamPrompt(e.target.value)}
          placeholder="Describe how you want to redesign your room, including furniture, colours, lighting, flooring, materials and decorations..."
          className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-xs text-[#1C1710] placeholder:text-[#6B5E48]/65 focus:border-[#926C15] focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleGenerate(dreamPrompt)}
            disabled={generating || !roomImage || !dreamPrompt.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#76550F] disabled:opacity-50"
          >
              {generating ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Generating AI Interior Design…
                </>
              ) : (
                <>
                  <Sparkles size={15} /> Generate AI Interior Design
                </>
              )}
            </button>

            {generationError && (
              <div
                role="alert"
                className="flex flex-1 items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <AlertCircle size={14} className="shrink-0" /> {generationError}
                </span>
                <button
                  type="button"
                  onClick={() => void handleGenerate(dreamPrompt.trim() ? dreamPrompt : undefined)}
                  className="shrink-0 rounded-lg border border-red-300 bg-white px-2.5 py-1 font-bold text-red-800 hover:bg-red-100"
                >
                  Retry
                </button>
              </div>
            )}
          </div>

          {roomImage && activeGeneratedImage && !generating && (
            <div className="space-y-3 border-t border-[#E6DEC8] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
                  Original vs. Generated Interior
                </strong>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerImageDownload(
                        activeGeneratedImage,
                        `realhouz-${config.roomType.toLowerCase().replace(/\s+/g, '-')}-dream-interior.png`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                  >
                    <Download size={13} /> Download
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void downloadBeforeAfterComparison(
                        roomImage,
                        activeGeneratedImage,
                        `realhouz-${config.roomType.toLowerCase().replace(/\s+/g, '-')}-before-after.png`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                  >
                    <Download size={13} /> Before/After Comparison
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerate(dreamPrompt.trim() ? dreamPrompt : undefined)}
                    disabled={generating}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1710] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#926C15] disabled:opacity-50"
                  >
                    <RefreshCw size={13} /> Regenerate
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-white">
                  <div className="border-b border-[#E6DEC8] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
                    Original Room
                  </div>
                  <img
                    src={roomImage}
                    alt="Original room side-by-side"
                    className="max-h-[320px] w-full object-contain bg-[#FAF7EF]"
                  />
                </div>
                <div className="overflow-hidden rounded-xl border border-[#926C15]/40 bg-white">
                  <div className="border-b border-[#E6DEC8] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                    AI Generated Interior
                  </div>
                  <img
                    src={activeGeneratedImage}
                    alt="Generated dream interior side-by-side"
                    className="max-h-[320px] w-full object-contain bg-[#FAF7EF]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

      {/* Step 2: AI Design Tools (11 selectable visual cards) */}
      <div className="space-y-2.5">
        <strong className="block text-xs font-bold uppercase tracking-wider text-[#926C15]">
          2. Select AI Design Tool (11)
        </strong>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {AI_DESIGN_TOOLS.map((tool) => {
            const active = config.tool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                aria-pressed={active}
                onClick={() => setConfig((prev) => ({ ...prev, tool: tool.id }))}
                className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 ${
                  active
                    ? 'border-[#926C15] bg-[#FAF5E4] shadow-xs ring-1 ring-[#926C15]'
                    : 'border-[#E6DEC8] bg-white hover:border-[#926C15]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-xs font-bold text-[#1C1710]">{tool.label}</span>
                  {active && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#926C15] text-white">
                      <Check size={10} />
                    </span>
                  )}
                </div>
                <span className="mt-1.5 text-[11px] leading-snug text-[#6B5E48]">
                  {tool.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Room Type Selection (12 image-based cards) */}
      <div className="space-y-2.5">
        <strong className="block text-xs font-bold uppercase tracking-wider text-[#926C15]">
          3. Room Type (12)
        </strong>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {AI_ROOM_TYPES.map((room) => {
            const active = config.roomType === room.id;
            return (
              <button
                key={room.id}
                type="button"
                aria-pressed={active}
                onClick={() => setConfig((prev) => ({ ...prev, roomType: room.id }))}
                className={`group overflow-hidden rounded-xl border text-left transition duration-200 hover:-translate-y-0.5 ${
                  active
                    ? 'border-[#926C15] ring-2 ring-[#926C15]/30'
                    : 'border-[#E6DEC8] bg-white hover:border-[#926C15]'
                }`}
              >
                <div className="relative overflow-hidden bg-[#FAF7EF]">
                  <img
                    src={room.previewImage}
                    alt={room.label}
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {active && (
                    <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#926C15] text-white shadow">
                      <Check size={11} />
                    </span>
                  )}
                </div>
                <div
                  className={`px-2 py-1.5 text-xs font-bold ${
                    active ? 'bg-[#926C15] text-white' : 'bg-white text-[#1C1710]'
                  }`}
                >
                  {room.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 4: Interior Design Styles (14 image-based cards) */}
      {relevantFields.has('style') && (
        <div className="space-y-2.5">
          <strong className="block text-xs font-bold uppercase tracking-wider text-[#926C15]">
            4. Interior Design Style (14)
          </strong>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {AI_INTERIOR_STYLES.map((styleOpt) => {
              const active = config.style === styleOpt.id;
              return (
                <button
                  key={styleOpt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setConfig((prev) => ({ ...prev, style: styleOpt.id }))}
                  className={`group overflow-hidden rounded-xl border text-left transition duration-200 hover:-translate-y-0.5 ${
                    active
                      ? 'border-[#926C15] ring-2 ring-[#926C15]/35'
                      : 'border-[#E6DEC8] bg-white hover:border-[#926C15]'
                  }`}
                >
                  <div className="relative overflow-hidden bg-[#FAF7EF]">
                    <img
                      src={styleOpt.previewImage}
                      alt={`${styleOpt.label} interior style`}
                      className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#926C15] text-white shadow">
                        <Check size={11} />
                      </span>
                    )}
                  </div>
                  <div className="p-2">
                    <span className="block text-xs font-bold text-[#1C1710]">{styleOpt.label}</span>
                    <span className="block truncate text-[10px] text-[#6B5E48]">
                      {styleOpt.tagline}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 5: Tool-Relevant Additional Customization Fields */}
      <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-[#FAF7EF]/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
            5. {selectedToolMeta.label} Configuration
          </strong>
          <span className="text-[11px] text-[#6B5E48]">
            Showing fields relevant to <strong>{selectedToolMeta.label}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {relevantFields.has('colorPalette') && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <span className="block text-xs font-bold text-[#1C1710]">Colour Palette Swatches</span>
              <div className="grid grid-cols-2 gap-1.5">
                {AI_COLOR_PALETTES.map((pal) => {
                  const active = config.colorPaletteId === pal.id;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, colorPaletteId: pal.id }))}
                      className={`flex flex-col gap-1 rounded-lg border p-2 text-left transition ${
                        active
                          ? 'border-[#926C15] bg-[#FAF5E4]'
                          : 'border-[#E6DEC8] hover:border-[#926C15]'
                      }`}
                    >
                      <span className="truncate text-[11px] font-semibold text-[#1C1710]">
                        {pal.label}
                      </span>
                      <span className="flex gap-1">
                        {pal.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {relevantFields.has('customColor') && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <label htmlFor="ai-custom-color" className="block text-xs font-bold text-[#1C1710]">
                Custom Accent Colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="ai-custom-color"
                  type="color"
                  value={config.customColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, customColor: e.target.value }))}
                  className="h-9 w-12 cursor-pointer rounded border border-[#E6DEC8]"
                />
                <input
                  type="text"
                  aria-label="Custom colour hex"
                  value={config.customColor}
                  onChange={(e) => setConfig((prev) => ({ ...prev, customColor: e.target.value }))}
                  className="w-full rounded-lg border border-[#E6DEC8] px-2.5 py-1.5 text-xs font-mono text-[#1C1710]"
                />
              </div>
            </div>
          )}

          {relevantFields.has('furniture') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Furniture Preferences
              <select
                value={config.furniturePreference}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, furniturePreference: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {FURNITURE_PREFERENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('flooring') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Flooring Material
              <select
                value={config.flooringMaterial}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, flooringMaterial: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {FLOORING_MATERIAL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('wallDesign') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Wall Design &amp; Texture
              <select
                value={config.wallDesign}
                onChange={(e) => setConfig((prev) => ({ ...prev, wallDesign: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {WALL_DESIGN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('ceilingDesign') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Ceiling Design
              <select
                value={config.ceilingDesign}
                onChange={(e) => setConfig((prev) => ({ ...prev, ceilingDesign: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {CEILING_DESIGN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('lighting') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Lighting Preferences
              <select
                value={config.lightingPreference}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, lightingPreference: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {LIGHTING_PREFERENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('decoration') && (
            <label className="block space-y-1 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs font-bold text-[#1C1710]">
              Decoration Preferences
              <select
                value={config.decorationPreference}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, decorationPreference: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-normal text-[#1C1710]"
              >
                {DECORATION_PREFERENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          )}

          {relevantFields.has('budgetInr') && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <label htmlFor="ai-budget-inr" className="block text-xs font-bold text-[#1C1710]">
                Budget Preference (INR)
              </label>
              <select
                id="ai-budget-inr"
                value={config.budgetInr}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, budgetInr: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs text-[#1C1710]"
              >
                {BUDGET_PRESETS_INR.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {relevantFields.has('creativity') && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <span className="block text-xs font-bold text-[#1C1710]">
                Design Creativity Level
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, creativityLevel: lvl }))}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize transition ${
                      config.creativityLevel === lvl
                        ? 'border-[#926C15] bg-[#926C15] text-white'
                        : 'border-[#E6DEC8] bg-white text-[#1C1710]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {relevantFields.has('variations') && (
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <span className="block text-xs font-bold text-[#1C1710]">
                Number of Design Variations
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, variations: n }))}
                    className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                      config.variations === n
                        ? 'border-[#926C15] bg-[#926C15] text-white'
                        : 'border-[#E6DEC8] bg-white text-[#1C1710]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Preservation Toggles */}
        {relevantFields.has('preservation') && (
          <div className="rounded-xl border border-[#E6DEC8] bg-white p-3">
            <span className="mb-2 block text-xs font-bold text-[#1C1710]">
              Architectural &amp; Layout Preservation
            </span>
            <div className="flex flex-wrap gap-3">
              {(
                [
                  ['preserveExistingFurniture', 'Preserve existing furniture'],
                  ['preserveRoomLayout', 'Preserve room layout'],
                  ['preserveDoors', 'Preserve doors'],
                  ['preserveWindows', 'Preserve windows'],
                  ['preserveStructuralWalls', 'Preserve structural walls'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#1C1710]"
                >
                  <input
                    type="checkbox"
                    checked={config.preservation[key]}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        preservation: {
                          ...prev.preservation,
                          [key]: e.target.checked,
                        },
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#926C15]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Generate CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => void handleGenerate(dreamPrompt.trim() ? dreamPrompt : undefined)}
            disabled={generating || !roomImage}
            className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#76550F] disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Generating AI Interior Design…
              </>
            ) : (
              <>
                <Sparkles size={16} /> Generate AI Interior Design
              </>
            )}
          </button>

          {generationError && (
            <div
              role="alert"
              className="flex flex-1 items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <AlertCircle size={14} className="shrink-0" /> {generationError}
              </span>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                className="shrink-0 rounded-lg border border-red-300 bg-white px-2.5 py-1 font-bold text-red-800 hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Loading Animation */}
      {generating && (
        <div
          role="status"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#926C15]/30 bg-gradient-to-br from-[#FAF5E4] to-white p-8 text-center"
        >
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#926C15] text-white shadow-md">
            <Sparkles size={24} className="animate-pulse" />
          </div>
          <strong className="text-sm font-bold text-[#1C1710]">
            Transforming your {config.roomType} into {config.style} style…
          </strong>
          <p className="max-w-md text-xs text-[#6B5E48]">
            Analyzing perspective, preserving structural walls, doors &amp; windows, and rendering{' '}
            {config.variations} photorealistic variation{config.variations > 1 ? 's' : ''}.
          </p>
        </div>
      )}

      {/* Generated Results + Before/After + AI Customization + Save */}
      {roomImage && activeGeneratedImage && !generating && (
        <div className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="block text-sm font-bold text-[#1C1710]">
                AI Redesign Result · {config.roomType} ({config.style})
              </strong>
              <span className="text-[11px] text-[#6B5E48]">
                Drag the comparison slider or switch to Side-by-Side, Fullscreen, or Zoom.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (historyIndex > 0) setHistoryIndex((i) => i - 1);
                }}
                disabled={historyIndex <= 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
              >
                <Undo2 size={12} /> Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  if (historyIndex < history.length - 1) setHistoryIndex((i) => i + 1);
                }}
                disabled={historyIndex >= history.length - 1}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
              >
                <Redo2 size={12} /> Redo
              </button>
              <button
                type="button"
                onClick={() => {
                  if (history.length > 0) setHistoryIndex(0);
                }}
                disabled={historyIndex <= 0}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
              >
                <RotateCcw size={12} /> Reset to Original
              </button>
              <button
                type="button"
                onClick={() => setShowHistoryPanel((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710]"
              >
                <History size={12} /> Design History ({history.length})
              </button>
            </div>
          </div>

          <AiBeforeAfterViewer
            originalImage={roomImage}
            activeImage={activeGeneratedImage}
            variations={variations}
            activeVariationIndex={activeVariationIdx}
            onSelectVariation={handleSelectVariation}
            roomLabel={config.roomType}
            styleLabel={config.style}
          />

          {/* History Drawer */}
          {showHistoryPanel && history.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] p-3">
              <strong className="flex items-center gap-1.5 text-xs font-bold text-[#1C1710]">
                <Clock size={13} className="text-[#926C15]" /> Design Iteration History
              </strong>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {history.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setHistoryIndex(idx)}
                    className={`overflow-hidden rounded-lg border text-left transition ${
                      idx === historyIndex
                        ? 'border-[#926C15] ring-2 ring-[#926C15]/30'
                        : 'border-[#E6DEC8] bg-white'
                    }`}
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={item.label}
                      className="h-16 w-full object-cover"
                    />
                    <span className="block truncate px-2 py-1 text-[10px] font-semibold text-[#1C1710]">
                      {idx + 1}. {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Natural-Language AI Design Customization */}
          <div className="space-y-2.5 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3">
            <strong className="flex items-center gap-1.5 text-xs font-bold text-[#926C15]">
              <Edit3 size={13} /> AI Design Customization (Natural Language)
            </strong>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_EDIT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setEditInstruction(s)}
                  className="rounded-full border border-[#E6DEC8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1710] hover:border-[#926C15]"
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                aria-label="Design customization instruction"
                value={editInstruction}
                onChange={(e) => setEditInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleEditDesign();
                }}
                placeholder="E.g., Change the sofa colour to blue, add a wooden TV unit, keep everything else the same…"
                className="flex-1 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs text-[#1C1710]"
              />
              <button
                type="button"
                onClick={() => void handleEditDesign()}
                disabled={editingDesign || !editInstruction.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1C1710] px-4 py-2 text-xs font-bold text-white hover:bg-[#926C15] disabled:opacity-50"
              >
                {editingDesign ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Applying…
                  </>
                ) : (
                  <>
                    <Wand2 size={13} /> Edit Design
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#926C15] bg-white px-3.5 py-2 text-xs font-bold text-[#926C15] hover:bg-[#926C15] hover:text-white disabled:opacity-50"
              >
                <RefreshCw size={13} /> Regenerate Design
              </button>
            </div>
          </div>

          {/* Save to Account / Project */}
          <div className="flex flex-col gap-2 rounded-xl border border-[#E6DEC8] bg-white p-3 sm:flex-row sm:items-center">
            <input
              type="text"
              aria-label="Saved design name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Name this AI design (e.g. Living Room Modern Gold)"
              className="flex-1 rounded-lg border border-[#E6DEC8] px-3 py-1.5 text-xs text-[#1C1710]"
            />
            <button
              type="button"
              onClick={() => void handleSaveDesign()}
              disabled={savingDesign}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#926C15] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#76550F] disabled:opacity-50"
            >
              {savingDesign ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Save Generated Design
            </button>
          </div>
          {saveNotice && (
            <p className="!m-0 text-xs font-semibold text-[#76550F]">{saveNotice}</p>
          )}
        </div>
      )}

      {/* Saved AI Interior Designs Gallery & Comparison */}
      <div className="space-y-3 border-t border-[#E6DEC8] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
            Saved AI Interior Designs ({savedDesigns.length})
          </strong>
          {loadingSaved && (
            <span className="text-[11px] text-[#6B5E48]">Loading saved designs…</span>
          )}
        </div>

        {comparedSaved.length === 2 && (
          <div className="space-y-2 rounded-2xl border border-[#926C15]/40 bg-[#FAF5E4]/50 p-3">
            <div className="flex items-center justify-between">
              <strong className="flex items-center gap-1.5 text-xs font-bold text-[#1C1710]">
                <ArrowLeftRight size={13} className="text-[#926C15]" /> Comparing Saved Designs
              </strong>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B5E48] hover:text-[#1C1710]"
              >
                <X size={12} /> Clear comparison
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {comparedSaved.map((d) => (
                <div key={d.id} className="overflow-hidden rounded-xl border border-[#E6DEC8] bg-white">
                  <img
                    src={d.generatedImageUrl}
                    alt={d.name}
                    className="h-56 w-full object-cover"
                  />
                  <div className="px-3 py-2">
                    <strong className="block text-xs font-bold text-[#1C1710]">{d.name}</strong>
                    <span className="text-[11px] text-[#6B5E48]">
                      {d.roomType} · {d.style}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {savedDesigns.length === 0 ? (
          <p className="!m-0 rounded-xl border border-dashed border-[#E6DEC8] bg-[#FAF7EF]/50 px-4 py-4 text-xs text-[#6B5E48]">
            No saved AI interior designs yet. Generate a redesign above and click{' '}
            <strong>Save Generated Design</strong> to store it with your RealHouz account.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedDesigns.map((item) => {
              const isCompared = compareIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#E6DEC8] bg-white shadow-xs"
                >
                  <img
                    src={item.generatedImageUrl}
                    alt={item.name}
                    className="h-40 w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <div>
                      {renamingId === item.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            className="flex-1 rounded border border-[#926C15] px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameSaved(item.id)}
                            className="rounded bg-[#926C15] px-2 py-1 text-[11px] font-bold text-white"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <strong className="block truncate text-xs font-bold text-[#1C1710]">
                          {item.name}
                        </strong>
                      )}
                      <span className="block text-[11px] text-[#6B5E48]">
                        {item.roomType} · {item.style}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRoomImage(item.originalImageUrl);
                          setConfig(item.config);
                          setVariations([
                            {
                              id: item.id,
                              index: 1,
                              imageDataUrl: item.generatedImageUrl,
                              promptUsed: item.promptUsed,
                              provider: 'Saved',
                              model: 'saved',
                              createdAt: item.createdAt,
                            },
                          ]);
                          setActiveVariationIdx(0);
                          setHistory([
                            {
                              id: `saved-${item.id}`,
                              label: item.name,
                              imageDataUrl: item.generatedImageUrl,
                              promptUsed: item.promptUsed,
                              createdAt: item.createdAt,
                            },
                          ]);
                          setHistoryIndex(0);
                        }}
                        className="rounded border border-[#E6DEC8] px-2 py-1 text-[11px] font-semibold text-[#1C1710] hover:border-[#926C15]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerImageDownload(
                            item.generatedImageUrl,
                            `${item.name.toLowerCase().replace(/\s+/g, '-')}.png`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#E6DEC8] px-2 py-1 text-[11px] font-semibold text-[#1C1710]"
                      >
                        <Download size={10} /> Image
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void downloadBeforeAfterComparison(
                            item.originalImageUrl,
                            item.generatedImageUrl,
                            `${item.name.toLowerCase().replace(/\s+/g, '-')}-compare.png`
                          )
                        }
                        className="rounded border border-[#E6DEC8] px-2 py-1 text-[11px] font-semibold text-[#1C1710]"
                      >
                        Compare DL
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCompareIds((prev) =>
                            prev.includes(item.id)
                              ? prev.filter((x) => x !== item.id)
                              : [...prev.slice(-1), item.id]
                          )
                        }
                        className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                          isCompared
                            ? 'border-[#926C15] bg-[#926C15] text-white'
                            : 'border-[#E6DEC8] text-[#1C1710]'
                        }`}
                      >
                        {isCompared ? 'Selected' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Rename ${item.name}`}
                        onClick={() => {
                          setRenamingId(item.id);
                          setRenameDraft(item.name);
                        }}
                        className="rounded border border-[#E6DEC8] p-1 text-[#6B5E48] hover:text-[#1C1710]"
                      >
                        <Pencil size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => void handleDeleteSaved(item.id)}
                        className="rounded border border-[#E6DEC8] p-1 text-[#6B5E48] hover:text-red-600"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
