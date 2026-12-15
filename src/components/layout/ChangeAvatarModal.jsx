import { Clock, Info, RotateCcw, Smile, Upload, UserRound, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';
import PortraitPickerIllustration from './PortraitPickerIllustration';

const CROP_VIEW_SIZE = 220;
const EXPORT_SIZE = 320;

export default function ChangeAvatarModal({ open, onClose, hasCustomAvatar, onSaveDataUrl, onReset }) {
  const titleId = useId();
  const { tr } = useLang();
  const toast = useToast();
  const fileInputRef = useRef(null);
  const dragRef = useRef(null);

  const [previewSrc, setPreviewSrc] = useState('');
  const [imgMeta, setImgMeta] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [showTip, setShowTip] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setPreviewSrc('');
      setImgMeta(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setShowTip(false);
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

  const baseScale = imgMeta ? Math.max(CROP_VIEW_SIZE / imgMeta.width, CROP_VIEW_SIZE / imgMeta.height) : 1;
  const displayWidth = imgMeta ? imgMeta.width * baseScale * zoom : CROP_VIEW_SIZE;
  const displayHeight = imgMeta ? imgMeta.height * baseScale * zoom : CROP_VIEW_SIZE;

  const clampOffset = (x, y, nextZoom = zoom) => {
    if (!imgMeta) return { x: 0, y: 0 };
    const w = imgMeta.width * baseScale * nextZoom;
    const h = imgMeta.height * baseScale * nextZoom;
    const maxX = Math.max(0, (w - CROP_VIEW_SIZE) / 2);
    const maxY = Math.max(0, (h - CROP_VIEW_SIZE) / 2);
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
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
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
      canvas.width = EXPORT_SIZE;
      canvas.height = EXPORT_SIZE;
      const ctx = canvas.getContext('2d');
      const ratio = EXPORT_SIZE / CROP_VIEW_SIZE;
      const drawW = displayWidth * ratio;
      const drawH = displayHeight * ratio;
      const drawX = (EXPORT_SIZE - drawW) / 2 + offset.x * ratio;
      const drawY = (EXPORT_SIZE - drawH) / 2 + offset.y * ratio;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
      ctx.drawImage(imgMeta.img, drawX, drawY, drawW, drawH);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      onSaveDataUrl?.(dataUrl);
      toast(tr('បានប្ដូររូបភាពប្រវត្តិរូប', 'Profile photo updated'));
      onClose?.();
    } catch {
      toast.error(tr('មិនអាចរក្សាទុករូបភាពបានទេ', 'Could not save profile photo'));
    } finally {
      setSaving(false);
    }
  };

  const guidelines = [
    {
      icon: Smile,
      text: tr('រូបភាពរបស់អ្នក និងមានគុណភាពល្អ', 'Your own photo with good quality'),
      info: tr('គាំទ្រឯកសារ JPG, PNG, WebP — គួរជ្រើសរើសរូបភាពច្បាស់ មិនព្រិល និងមានពន្លឺគ្រប់គ្រាន់។', 'Supports JPG, PNG, WebP — choose a sharp, well-lit portrait.'),
    },
    {
      icon: UserRound,
      text: tr('សម្លៀកបំពាក់សមរម្យ', 'Appropriate attire'),
    },
    {
      icon: Clock,
      text: tr('ថតចុងក្រោយបង្អស់ក្នុងរយៈពេល៦ខែ', 'Taken within the last 6 months'),
    },
  ];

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
        className="drawer-surface relative z-10 w-full max-w-[740px] overflow-hidden rounded-2xl bg-white p-6 shadow-2xl motion-safe:animate-pop-in sm:px-9 sm:py-8"
      >
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFilePick} />

        {/* Centered title + close button */}
        <div className="relative mb-6 flex items-center justify-center">
          <h2 id={titleId} className="text-lg font-bold text-slate-900 sm:text-xl">
            {tr('ផ្លាស់ប្តូររូបភាព', 'Change profile photo')}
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
          /* Step 1: Illustration + photo guidelines + Choose photo button */
          <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[270px_1fr] sm:gap-8">
            <div className="flex items-center justify-center">
              <PortraitPickerIllustration className="h-60 w-60 text-[var(--app-primary,#1D2971)] sm:h-68 sm:w-68" />
            </div>

            <div>
              <p className="mb-4 text-sm font-semibold text-slate-800">
                {tr('រូបភាពដែលជ្រើសរើសត្រូវមាន៖', 'The selected photo should have:')}
              </p>

              <ul className="space-y-3.5">
                {guidelines.map(({ icon: Icon, text, info }) => (
                  <li key={text} className="flex items-center gap-3 text-sm text-slate-600">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="flex-1">{text}</span>
                    {info && (
                      <button
                        type="button"
                        onClick={() => setShowTip((v) => !v)}
                        title={info}
                        aria-label={info}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#1D2971] dark:hover:bg-slate-800"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {showTip && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                  {guidelines[0].info}
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-6 w-full rounded-xl bg-[#1D2971] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#16215c] active:bg-[#111a4a]"
              >
                {tr('ជ្រើសរើសរូបភាព', 'Choose photo')}
              </button>

              {hasCustomAvatar && onReset && (
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    toast(tr('បានត្រឡប់ទៅរូបភាពដើម', 'Reset to default photo'));
                    onClose?.();
                  }}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{tr('ត្រឡប់ទៅរូបភាពដើម', 'Reset to default photo')}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Step 2: Interactive circular preview & crop */
          <div className="flex flex-col items-center">
            <p className="mb-4 text-xs text-slate-500">
              {tr('អូសរូបភាពដើម្បីតម្រឹម ហើយប្រើរបារពង្រីកខាងក្រោម', 'Drag to reposition and use the slider below to zoom')}
            </p>

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative cursor-grab touch-none overflow-hidden rounded-full bg-slate-100 shadow-inner ring-4 ring-[#1D2971]/20 active:cursor-grabbing"
              style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
            >
              <img
                src={previewSrc}
                alt={tr('រូបភាពសាកល្បង', 'Preview')}
                draggable={false}
                className="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
                style={{
                  width: displayWidth,
                  height: displayHeight,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                }}
              />
            </div>

            <div className="mt-5 flex w-full max-w-xs items-center gap-3">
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

            <div className="mt-6 flex w-full max-w-md items-center gap-3">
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
