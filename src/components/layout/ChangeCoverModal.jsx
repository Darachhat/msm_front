import { ImagePlus, RotateCcw, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

const PREVIEW_W = 512;
const PREVIEW_H = 192;
const EXPORT_W = 1280;
const EXPORT_H = 480;

export default function ChangeCoverModal({ open, onClose, currentCover, hasCustomCover, onSaveDataUrl, onReset }) {
  const titleId = useId();
  const { tr } = useLang();
  const toast = useToast();
  const fileInputRef = useRef(null);
  const frameRef = useRef(null);
  const dragRef = useRef(null);

  const [previewSrc, setPreviewSrc] = useState('');
  const [imgMeta, setImgMeta] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setPreviewSrc('');
      setImgMeta(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      return undefined;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const baseScale = imgMeta ? Math.max(PREVIEW_W / imgMeta.width, PREVIEW_H / imgMeta.height) : 1;
  const displayWidth = imgMeta ? imgMeta.width * baseScale * zoom : PREVIEW_W;
  const displayHeight = imgMeta ? imgMeta.height * baseScale * zoom : PREVIEW_H;

  const clampOffset = (x, y, nextZoom = zoom) => {
    if (!imgMeta) return { x: 0, y: 0 };
    const w = imgMeta.width * baseScale * nextZoom;
    const h = imgMeta.height * baseScale * nextZoom;
    const maxX = Math.max(0, (w - PREVIEW_W) / 2);
    const maxY = Math.max(0, (h - PREVIEW_H) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type?.startsWith('image/')) {
      toast.error(tr('សូមជ្រើសរើសឯកសាររូបភាព (JPG, PNG, WebP)', 'Please choose an image file (JPG, PNG, WebP)'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result;
      const img = new Image();
      img.onload = () => {
        setImgMeta({ width: img.width, height: img.height, img });
        setPreviewSrc(src);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.onerror = () => toast.error(tr('មិនអាចផ្ទុករូបភាពបានទេ', 'Could not load image'));
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e) => {
    if (!imgMeta) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const frameW = frameRef.current?.clientWidth || PREVIEW_W;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      scale: PREVIEW_W / frameW,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startX) * dragRef.current.scale;
    const dy = (e.clientY - dragRef.current.startY) * dragRef.current.scale;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleZoomChange = (nextZoom) => {
    const clamped = Math.min(3, Math.max(1, nextZoom));
    setZoom(clamped);
    setOffset((cur) => clampOffset(cur.x, cur.y, clamped));
  };

  const handleSave = () => {
    if (!imgMeta?.img) return;
    setSaving(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_W;
      canvas.height = EXPORT_H;
      const ctx = canvas.getContext('2d');
      const ratio = EXPORT_W / PREVIEW_W;
      const drawW = displayWidth * ratio;
      const drawH = displayHeight * ratio;
      const drawX = (EXPORT_W - drawW) / 2 + offset.x * ratio;
      const drawY = (EXPORT_H - drawH) / 2 + offset.y * ratio;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, EXPORT_W, EXPORT_H);
      ctx.drawImage(imgMeta.img, drawX, drawY, drawW, drawH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      onSaveDataUrl?.(dataUrl);
      toast(tr('បានប្ដូររូបភាពគម្រប', 'Cover photo updated'));
      onClose?.();
    } catch {
      toast.error(tr('មិនអាចរក្សាទុករូបភាពគម្របបានទេ', 'Could not save cover photo'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px] motion-safe:animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="drawer-surface relative z-10 w-full max-w-[580px] overflow-hidden rounded-2xl bg-white p-6 shadow-2xl motion-safe:animate-pop-in sm:px-7 sm:py-6"
      >
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFilePick} />

        {/* Centered header */}
        <div className="relative mb-5 flex items-center justify-center">
          <h2 id={titleId} className="text-lg font-bold text-slate-900 sm:text-xl">
            {tr('ផ្លាស់ប្តូររូបភាពគម្រប', 'Change cover photo')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('បិទ', 'Close')}
            className="absolute right-0 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!previewSrc ? (
          /* Step 1: Current cover preview + choose / reset actions */
          <div>
            <div
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
              className="group relative aspect-[8/3] w-full cursor-pointer overflow-hidden rounded-2xl bg-slate-900 bg-cover bg-center shadow-sm ring-1 ring-slate-200/80"
              style={{ backgroundImage: `url(${currentCover})` }}
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-900/35 text-white opacity-0 transition group-hover:opacity-100">
                <ImagePlus className="h-7 w-7" />
                <span className="text-xs font-semibold">{tr('ចុចដើម្បីជ្រើសរើសរូបភាពថ្មី', 'Click to choose a new photo')}</span>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-slate-500">
              {tr('ណែនាំរូបភាពផ្ដេក (1280 × 480) ប្រភេទ JPG, PNG ឬ WebP', 'Recommended landscape image (1280 × 480) in JPG, PNG, or WebP')}
            </p>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D2971] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] active:bg-[#111a4a]"
            >
              <ImagePlus className="h-4.5 w-4.5" />
              <span>{tr('ជ្រើសរើសរូបភាពគម្រប', 'Choose cover photo')}</span>
            </button>

            {hasCustomCover && onReset && (
              <button
                type="button"
                onClick={() => {
                  onReset();
                  toast(tr('បានត្រឡប់ទៅរូបភាពគម្របដើម', 'Reset to default cover photo'));
                  onClose?.();
                }}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{tr('ត្រឡប់ទៅរូបភាពគម្របដើម', 'Reset to default cover')}</span>
              </button>
            )}
          </div>
        ) : (
          /* Step 2: Interactive banner reposition & zoom preview */
          <div className="flex flex-col items-center">
            <p className="mb-3 text-xs text-slate-500">
              {tr('អូសរូបភាពដើម្បីតម្រឹម ហើយប្រើរបារពង្រីកខាងក្រោម', 'Drag to reposition and use the slider below to zoom')}
            </p>

            <div
              ref={frameRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative aspect-[8/3] w-full cursor-grab touch-none overflow-hidden rounded-2xl bg-slate-900 shadow-inner ring-2 ring-[#1D2971]/30 active:cursor-grabbing"
            >
              <img
                src={previewSrc}
                alt={tr('រូបភាពគម្របសាកល្បង', 'Cover preview')}
                draggable={false}
                className="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
                style={{
                  width: `${(displayWidth / PREVIEW_W) * 100}%`,
                  height: `${(displayHeight / PREVIEW_H) * 100}%`,
                  transform: `translate(-50%, -50%) translate(${(offset.x / PREVIEW_W) * 100}%, ${(offset.y / PREVIEW_H) * 100}%)`,
                }}
              />
            </div>

            <div className="mt-4 flex w-full max-w-xs items-center gap-3">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                aria-label={tr('បង្រួម', 'Zoom out')}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <input
                type="range"
                min="1"
                max="3"
                step="0.02"
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-[#1D2971]"
                aria-label={tr('ពង្រីករូបភាព', 'Zoom')}
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                aria-label={tr('ពង្រីក', 'Zoom in')}
                className="rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex w-full items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary flex-1 rounded-xl py-2.5 text-sm"
              >
                <Upload className="h-4 w-4" />
                <span>{tr('ជ្រើសរើសផ្សេង', 'Choose another')}</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex-1 rounded-xl bg-[#1D2971] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] disabled:opacity-60"
              >
                {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
