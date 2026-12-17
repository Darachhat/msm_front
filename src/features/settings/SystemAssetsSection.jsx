import { Image as ImageIcon, RotateCcw, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { errMsg } from '@/lib/api';
import { loadPublicAssets } from '@/lib/assets';
import { systemAssetSettings } from '@/lib/backend';
import { CardGridSkeleton } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

function AssetCard({ asset, editable, busy, onUpload, onReset }) {
  const { tr } = useLang();
  const inputRef = useRef(null);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="relative flex h-36 items-center justify-center bg-slate-50 p-3">
        <img
          src={asset.url}
          alt={tr(asset.name_kh || asset.name, asset.name)}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
        <span
          className={`absolute top-2 right-2 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium ${
            asset.is_custom ? 'text-[#1D2971]' : 'text-slate-500'
          }`}
        >
          {asset.is_custom ? tr('ផ្ទាល់ខ្លួន (R2)', 'Custom (R2)') : tr('លំនាំដើម', 'Default')}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 border-t border-slate-100 p-3">
        <div>
          <div className="text-sm font-medium text-slate-900">{tr(asset.name_kh || asset.name, asset.name)}</div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{asset.code}</div>
        </div>

        {editable && (
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onUpload(asset, file);
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="btn-secondary flex-1 justify-center py-1.5 text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              {busy ? tr('កំពុងផ្ទុកឡើង...', 'Uploading...') : tr('ប្តូររូបភាព', 'Replace')}
            </button>
            {asset.is_custom && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onReset(asset)}
                title={tr('ត្រឡប់ទៅលំនាំដើម', 'Reset to default')}
                className="btn-icon border border-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SystemAssetsSection() {
  const { tr } = useLang();
  const { can } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState('BRANDING');
  const [busyCode, setBusyCode] = useState('');

  const editable = can('reportSettings', 'update');

  const load = () => {
    setLoading(true);
    systemAssetSettings
      .list()
      .then(setAssets)
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUpload = async (asset, file) => {
    setBusyCode(asset.code);
    try {
      const updated = await systemAssetSettings.upload(asset.code, file);
      setAssets((prev) => prev.map((a) => (a.code === asset.code ? updated : a)));
      await loadPublicAssets();
      toast(tr('បានធ្វើបច្ចុប្បន្នភាពរូបភាព', 'Image updated'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyCode('');
    }
  };

  const handleReset = async (asset) => {
    const ok = await confirm({
      title: tr('ត្រឡប់ទៅរូបភាពលំនាំដើម?', 'Reset to default image?'),
      message: tr(
        `រូបភាព "${asset.name_kh || asset.name}" នឹងត្រឡប់ទៅប្រើរូបភាពលំនាំដើមរបស់ប្រព័ន្ធ។`,
        `"${asset.name}" will revert to the built-in default image.`,
      ),
      confirmLabel: tr('ត្រឡប់ដើម', 'Reset'),
    });
    if (!ok) return;
    setBusyCode(asset.code);
    try {
      const updated = await systemAssetSettings.reset(asset.code);
      setAssets((prev) => prev.map((a) => (a.code === asset.code ? updated : a)));
      await loadPublicAssets();
      toast(tr('បានត្រឡប់ទៅរូបភាពលំនាំដើម', 'Reverted to default image'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyCode('');
    }
  };

  const branding = assets.filter((a) => a.category === 'BRANDING');
  const guide = assets.filter((a) => a.category === 'GUIDE');
  const visible = group === 'GUIDE' ? guide : branding;

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {tr('រូបភាពប្រព័ន្ធ និងមគ្គុទ្ទេសក៍ (Cloudflare R2)', 'System Branding & Guide Assets')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                'រក្សាទុករូបភាពលំនាំដើមជាស្រេច ហើយអាចប្តូរ ឬត្រឡប់ទៅលំនាំដើមបានគ្រប់ពេលតាមរយៈ Cloudflare R2។',
                'Keeps built-in default images as fallback. Upload replacements to Cloudflare R2 or reset to default anytime.',
              )}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          {[
            { id: 'BRANDING', label: tr(`ឡូហ្គោ និងលំនាំដើម (${branding.length})`, `Branding & Defaults (${branding.length})`) },
            { id: 'GUIDE', label: tr(`រូបភាពមគ្គុទ្ទេសក៍ (${guide.length})`, `Guide Screenshots (${guide.length})`) },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setGroup(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                group === t.id ? 'bg-[#1D2971] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <CardGridSkeleton count={3} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((asset) => (
            <AssetCard
              key={asset.code}
              asset={asset}
              editable={editable}
              busy={busyCode === asset.code}
              onUpload={handleUpload}
              onReset={handleReset}
            />
          ))}
        </div>
      )}
    </div>
  );
}
