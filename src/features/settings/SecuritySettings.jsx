import { Clock, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errMsg } from '@/lib/api';
import { appSettings } from '@/lib/backend';
import { DetailSkeleton, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import { useToast } from '@/app/ToastContext';

const PRESETS = [
  { value: 2, km: '2 នាទី', en: '2 min' },
  { value: 5, km: '5 នាទី', en: '5 min' },
  { value: 10, km: '10 នាទី', en: '10 min' },
  { value: 15, km: '15 នាទី', en: '15 min' },
  { value: 30, km: '30 នាទី', en: '30 min' },
  { value: 60, km: '60 នាទី', en: '60 min' },
  { value: 0, km: 'បិទ', en: 'Disabled' },
];

export default function SecuritySettings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const toast = useToast();
  const [minutes, setMinutes] = useState(2);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const editable = can('reportSettings', 'update') || can('users', 'update');

  useEffect(() => {
    setLoading(true);
    appSettings
      .get()
      .then((res) => {
        const m = Number(res?.idle_timeout_minutes);
        setMinutes(Number.isFinite(m) && m >= 0 ? m : 2);
      })
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [toast]);

  const save = async (e) => {
    e.preventDefault();
    const val = Math.max(0, Math.min(1440, Math.round(Number(minutes) || 0)));
    setSaving(true);
    try {
      await appSettings.update({ idle_timeout_minutes: val });
      setMinutes(val);
      toast(tr('បានរក្សាទុកការកំណត់សុវត្ថិភាព', 'Security settings saved'));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DetailSkeleton rows={3} />;

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card max-w-2xl space-y-5 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1D2971]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{tr('ចាកចេញស្វ័យប្រវត្តិពេលគ្មានសកម្មភាព', 'Inactivity auto-logout')}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tr(
                'ប្រព័ន្ធនឹងចាកចេញពីគណនីដោយស្វ័យប្រវត្តិសម្រាប់អ្នកប្រើទាំងអស់ បើគ្មានសកម្មភាពតាមរយៈពេលដែលបានកំណត់។ កំណត់ 0 ដើម្បីបិទ។',
                'Automatically sign out all users after no activity for the configured duration. Set to 0 to disable.',
              )}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => {
              const active = Number(minutes) === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  disabled={!editable}
                  onClick={() => setMinutes(p.value)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-[#1D2971] bg-[#1D2971] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  } disabled:opacity-50`}
                >
                  {tr(p.km, p.en)}
                </button>
              );
            })}
          </div>

          <Field
            label={tr('រយៈពេលគ្មានសកម្មភាព (នាទី)', 'Inactivity timeout (minutes)')}
            hint={
              Number(minutes) === 0
                ? tr('កំពុងបិទការចាកចេញស្វ័យប្រវត្តិ', 'Auto-logout is currently disabled')
                : tr(`អ្នកប្រើនឹងត្រូវចាកចេញស្វ័យប្រវត្តិបន្ទាប់ពីគ្មានសកម្មភាព ${minutes} នាទី`, `Users will be signed out automatically after ${minutes} minute(s) of inactivity`)
            }
          >
            <div className="relative max-w-xs">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="number"
                min="0"
                max="1440"
                step="1"
                disabled={!editable}
                className="input pl-9 tabular-nums"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </div>
          </Field>
        </div>

        {editable && (
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save className="h-4 w-4" /> {tr('រក្សាទុក', 'Save')}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
