import { Check, Palette, Pencil, Plus, Trash2, Type } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/app/ConfirmContext';
import { useLang } from '@/app/LangContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useToast } from '@/app/ToastContext';
import { Badge, Empty, Field, Modal, TableSkeleton } from '@/components/ui';
import { errMsg } from '@/lib/api';
import { appSettings, uiPreferenceSettings } from '@/lib/backend';

const EMPTY_STYLE = {
  code: '',
  name_km: '',
  name_en: '',
  sidebar_bg: '#ffffff',
  light_sidebar: true,
  page_bg: '#f1f5f9',
  primary_color: '#1D2971',
  primary_hover: '#1e40af',
  accent_color: '#1D2971',
  tint_color: '#eff6ff',
  is_glass: false,
  record_order: 10,
  status_code: 'ACTIVE',
};

const EMPTY_FONT = {
  code: '',
  name: '',
  desc_km: '',
  desc_en: '',
  css_family: "'Noto Sans Khmer', sans-serif",
  is_recommended: false,
  record_order: 10,
  status_code: 'ACTIVE',
};

function ColorInput({ value, onChange, placeholder }) {
  const isHex = /^#[0-9a-fA-F]{6}$/.test(value || '');
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={isHex ? value : '#1D2971'}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
      />
      <input
        className="input font-mono text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export default function AppearanceSettings() {
  const { tr } = useLang();
  const toast = useToast();
  const confirm = useConfirm();
  const { style: activeStyleCode, fontFamily: activeFontCode, setStyle, setFontFamily, refreshUiConfig } = usePreferences();

  const [styles, setStyles] = useState([]);
  const [fonts, setFonts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [styleModal, setStyleModal] = useState(null); // null | { mode: 'create' | 'edit', id?, form }
  const [fontModal, setFontModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, f] = await Promise.all([uiPreferenceSettings.listStyles(), uiPreferenceSettings.listFonts()]);
      setStyles(Array.isArray(s) ? s : []);
      setFonts(Array.isArray(f) ? f : []);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const setDefaultStyle = async (code) => {
    try {
      setStyle(code);
      await appSettings.update({ default_style: code });
      await refreshUiConfig({ applyDefaults: false });
      toast.success(tr('បានកំណត់រចនាប័ទ្មលំនាំដើម', 'Default style updated'));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const setDefaultFont = async (code) => {
    try {
      setFontFamily(code);
      await appSettings.update({ default_font_family: code });
      await refreshUiConfig({ applyDefaults: false });
      toast.success(tr('បានកំណត់ពុម្ពអក្សរលំនាំដើម', 'Default font updated'));
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const saveStyle = async (e) => {
    e.preventDefault();
    if (!styleModal) return;
    setSaving(true);
    try {
      const f = styleModal.form;
      const body = {
        name_km: f.name_km,
        name_en: f.name_en,
        sidebar_bg: f.sidebar_bg,
        light_sidebar: Boolean(f.light_sidebar),
        page_bg: f.page_bg,
        primary_color: f.primary_color,
        primary_hover: f.primary_hover,
        accent_color: f.accent_color,
        tint_color: f.tint_color,
        is_glass: Boolean(f.is_glass),
        record_order: Number(f.record_order) || 0,
      };
      if (styleModal.mode === 'create') {
        await uiPreferenceSettings.createStyle({ ...body, code: f.code.trim().toLowerCase() });
        toast.success(tr('បានបង្កើតរចនាប័ទ្មថ្មី', 'Style created'));
      } else {
        await uiPreferenceSettings.updateStyle(styleModal.id, { ...body, status_code: f.status_code });
        toast.success(tr('បានកែប្រែរចនាប័ទ្ម', 'Style updated'));
      }
      setStyleModal(null);
      await load();
      await refreshUiConfig({ applyDefaults: false });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteStyle = async (item) => {
    if (!item.id) return;
    const ok = await confirm({
      title: tr('លុបរចនាប័ទ្ម', 'Delete style'),
      message: tr(`តើអ្នកចង់លុបរចនាប័ទ្ម "${item.name_km}" មែនទេ?`, `Delete style "${item.name_en}"?`),
      danger: true,
    });
    if (!ok) return;
    try {
      await uiPreferenceSettings.deleteStyle(item.id);
      toast.success(tr('បានលុបរចនាប័ទ្ម', 'Style deleted'));
      await load();
      await refreshUiConfig({ applyDefaults: false });
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const saveFont = async (e) => {
    e.preventDefault();
    if (!fontModal) return;
    setSaving(true);
    try {
      const f = fontModal.form;
      const body = {
        name: f.name,
        desc_km: f.desc_km,
        desc_en: f.desc_en,
        css_family: f.css_family,
        is_recommended: Boolean(f.is_recommended),
        record_order: Number(f.record_order) || 0,
      };
      if (fontModal.mode === 'create') {
        await uiPreferenceSettings.createFont({ ...body, code: f.code.trim().toLowerCase() });
        toast.success(tr('បានបន្ថែមពុម្ពអក្សរថ្មី', 'Font created'));
      } else {
        await uiPreferenceSettings.updateFont(fontModal.id, { ...body, status_code: f.status_code });
        toast.success(tr('បានកែប្រែពុម្ពអក្សរ', 'Font updated'));
      }
      setFontModal(null);
      await load();
      await refreshUiConfig({ applyDefaults: false });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteFont = async (item) => {
    if (!item.id) return;
    const ok = await confirm({
      title: tr('លុបពុម្ពអក្សរ', 'Delete font'),
      message: tr(`តើអ្នកចង់លុបពុម្ពអក្សរ "${item.name}" មែនទេ?`, `Delete font "${item.name}"?`),
      danger: true,
    });
    if (!ok) return;
    try {
      await uiPreferenceSettings.deleteFont(item.id);
      toast.success(tr('បានលុបពុម្ពអក្សរ', 'Font deleted'));
      await load();
      await refreshUiConfig({ applyDefaults: false });
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 1: UI Color Styles */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4.5 w-4.5 text-[var(--app-primary)]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-800">{tr('រចនាប័ទ្មពណ៌ (UI Styles)', 'UI Color Styles')}</h3>
              <p className="text-xs text-slate-500">
                {tr('គ្រប់គ្រងរចនាប័ទ្មពណ៌ និងម៉ឺនុយចំហៀងដែលផ្ទុកក្នុងមូលដ្ឋានទិន្នន័យ', 'Manage color themes and sidebar styles stored in the database')}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setStyleModal({ mode: 'create', form: { ...EMPTY_STYLE, record_order: styles.length + 1 } })}
          >
            <Plus className="h-4 w-4" /> {tr('បន្ថែមរចនាប័ទ្ម', 'Add style')}
          </button>
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={6} className="border-0 shadow-none" />
        ) : !styles.length ? (
          <Empty />
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-12">{tr('ល.រ', 'No.')}</th>
                  <th>{tr('ឈ្មោះ', 'Name')}</th>
                  <th>{tr('កូដ', 'Code')}</th>
                  <th>{tr('ពណ៌', 'Colors')}</th>
                  <th>{tr('ម៉ឺនុយចំហៀង', 'Sidebar')}</th>
                  <th>{tr('ស្ថានភាព', 'Status')}</th>
                  <th className="w-40 text-right">{tr('សកម្មភាព', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {styles.map((s, idx) => {
                  const isCurrent = s.code === activeStyleCode;
                  return (
                    <tr key={s.id || s.code}>
                      <td className="text-xs text-slate-500 tabular-nums">{s.record_order || idx + 1}</td>
                      <td>
                        <div className="text-sm font-medium text-slate-900">{s.name_km}</div>
                        <div className="text-xs text-slate-500">{s.name_en}</div>
                      </td>
                      <td className="font-mono text-xs text-slate-600">{s.code}</td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <span className="h-5 w-5 rounded-md border border-slate-300" style={{ background: s.sidebar_bg }} title={`Sidebar: ${s.sidebar_bg}`} />
                          <span className="h-5 w-5 rounded-md border border-slate-300" style={{ background: s.primary_color }} title={`Primary: ${s.primary_color}`} />
                          <span className="h-5 w-5 rounded-md border border-slate-300" style={{ background: s.accent_color }} title={`Accent: ${s.accent_color}`} />
                          <span className="h-5 w-5 rounded-md border border-slate-300" style={{ background: s.page_bg }} title={`Page BG: ${s.page_bg}`} />
                        </div>
                      </td>
                      <td className="text-xs text-slate-600">
                        {s.light_sidebar ? tr('ពណ៌ស (Light)', 'Light') : tr('ពណ៌ងងឹត (Dark)', 'Dark')}
                        {s.is_glass ? ` · ${tr('កញ្ចក់', 'Glass')}` : ''}
                      </td>
                      <td>
                        <Badge color={s.status_code === 'ACTIVE' ? 'green' : 'slate'}>
                          {s.status_code === 'ACTIVE' ? tr('សកម្ម', 'Active') : tr('អសកម្ម', 'Inactive')}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-emerald-700">
                              <Check className="h-3.5 w-3.5" /> {tr('លំនាំដើម', 'Default')}
                            </span>
                          ) : (
                            s.status_code === 'ACTIVE' && (
                              <button
                                type="button"
                                className="rounded-lg px-2 py-1 text-xs font-medium text-[#1D2971] hover:bg-slate-100"
                                onClick={() => setDefaultStyle(s.code)}
                              >
                                {tr('ប្រើជាលំនាំដើម', 'Set default')}
                              </button>
                            )
                          )}
                          {s.id && (
                            <>
                              <button
                                type="button"
                                className="btn-icon"
                                title={tr('កែប្រែ', 'Edit')}
                                onClick={() => setStyleModal({ mode: 'edit', id: s.id, form: { ...s } })}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                title={tr('លុប', 'Delete')}
                                onClick={() => deleteStyle(s)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: UI Fonts */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Type className="h-4.5 w-4.5 text-[var(--app-primary)]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-800">{tr('ពុម្ពអក្សរប្រព័ន្ធ (UI Fonts)', 'System UI Fonts')}</h3>
              <p className="text-xs text-slate-500">
                {tr('គ្រប់គ្រងពុម្ពអក្សរខ្មែរសម្រាប់ប្រព័ន្ធទាំងមូល', 'Manage Khmer/Latin fonts available across the application')}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setFontModal({ mode: 'create', form: { ...EMPTY_FONT, record_order: fonts.length + 1 } })}
          >
            <Plus className="h-4 w-4" /> {tr('បន្ថែមពុម្ពអក្សរ', 'Add font')}
          </button>
        </div>

        {loading ? (
          <TableSkeleton rows={4} cols={5} className="border-0 shadow-none" />
        ) : !fonts.length ? (
          <Empty />
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-12">{tr('ល.រ', 'No.')}</th>
                  <th>{tr('ពុម្ពអក្សរ', 'Font')}</th>
                  <th>{tr('គំរូអក្សរ', 'Preview')}</th>
                  <th>{tr('ស្ថានភាព', 'Status')}</th>
                  <th className="w-40 text-right">{tr('សកម្មភាព', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {fonts.map((f, idx) => {
                  const isCurrent = f.code === activeFontCode;
                  return (
                    <tr key={f.id || f.code}>
                      <td className="text-xs text-slate-500 tabular-nums">{f.record_order || idx + 1}</td>
                      <td>
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <span>{f.name}</span>
                          {f.is_recommended && <span className="text-[11px] font-semibold text-amber-700">{tr('ណែនាំ', 'Recommended')}</span>}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{f.code}</div>
                      </td>
                      <td>
                        <div className="text-sm text-slate-800" style={{ fontFamily: f.css_family }}>
                          សួស្តី! សូមស្វាគមន៍ — ប្រព័ន្ធគ្រប់គ្រងឱសថ
                        </div>
                        <div className="text-xs text-slate-500">{tr(f.desc_km, f.desc_en)}</div>
                      </td>
                      <td>
                        <Badge color={f.status_code === 'ACTIVE' ? 'green' : 'slate'}>
                          {f.status_code === 'ACTIVE' ? tr('សកម្ម', 'Active') : tr('អសកម្ម', 'Inactive')}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-emerald-700">
                              <Check className="h-3.5 w-3.5" /> {tr('លំនាំដើម', 'Default')}
                            </span>
                          ) : (
                            f.status_code === 'ACTIVE' && (
                              <button
                                type="button"
                                className="rounded-lg px-2 py-1 text-xs font-medium text-[#1D2971] hover:bg-slate-100"
                                onClick={() => setDefaultFont(f.code)}
                              >
                                {tr('ប្រើជាលំនាំដើម', 'Set default')}
                              </button>
                            )
                          )}
                          {f.id && (
                            <>
                              <button
                                type="button"
                                className="btn-icon"
                                title={tr('កែប្រែ', 'Edit')}
                                onClick={() => setFontModal({ mode: 'edit', id: f.id, form: { ...f } })}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                title={tr('លុប', 'Delete')}
                                onClick={() => deleteFont(f)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Style Create/Edit Modal */}
      <Modal
        open={Boolean(styleModal)}
        onClose={() => !saving && setStyleModal(null)}
        title={styleModal?.mode === 'create' ? tr('បន្ថែមរចនាប័ទ្មថ្មី', 'Add UI style') : tr('កែប្រែរចនាប័ទ្ម', 'Edit UI style')}
        size="lg"
      >
        {styleModal && (
          <form onSubmit={saveStyle} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label={tr('កូដ (slug)', 'Code (slug)')} required>
                <input
                  className="input font-mono"
                  required
                  disabled={styleModal.mode === 'edit'}
                  value={styleModal.form.code}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, code: e.target.value } }))}
                  placeholder="royal-white"
                />
              </Field>
              <Field label={tr('ឈ្មោះ (ខ្មែរ)', 'Name (Khmer)')} required>
                <input
                  className="input"
                  required
                  value={styleModal.form.name_km}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, name_km: e.target.value } }))}
                />
              </Field>
              <Field label={tr('ឈ្មោះ (អង់គ្លេស)', 'Name (English)')} required>
                <input
                  className="input"
                  required
                  value={styleModal.form.name_en}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, name_en: e.target.value } }))}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr('ផ្ទៃម៉ឺនុយចំហៀង (Sidebar BG)', 'Sidebar background')} required>
                <ColorInput
                  value={styleModal.form.sidebar_bg}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, sidebar_bg: v } }))}
                  placeholder="#ffffff or linear-gradient(...)"
                />
              </Field>
              <Field label={tr('ផ្ទៃទំព័រ (Page BG)', 'Page background')} required>
                <ColorInput
                  value={styleModal.form.page_bg}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, page_bg: v } }))}
                  placeholder="#f1f5f9 or radial-gradient(...)"
                />
              </Field>
              <Field label={tr('ពណ៌គោល (Primary)', 'Primary color')} required>
                <ColorInput
                  value={styleModal.form.primary_color}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, primary_color: v } }))}
                  placeholder="#1D2971"
                />
              </Field>
              <Field label={tr('ពណ៌ Hover (Primary Hover)', 'Primary hover')} required>
                <ColorInput
                  value={styleModal.form.primary_hover}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, primary_hover: v } }))}
                  placeholder="#1e40af"
                />
              </Field>
              <Field label={tr('ពណ៌បន្ទាប់ (Accent)', 'Accent color')} required>
                <ColorInput
                  value={styleModal.form.accent_color}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, accent_color: v } }))}
                  placeholder="#DDAD01"
                />
              </Field>
              <Field label={tr('ពណ៌ផ្ទៃស្រាល (Tint)', 'Tint color')} required>
                <ColorInput
                  value={styleModal.form.tint_color}
                  onChange={(v) => setStyleModal((m) => ({ ...m, form: { ...m.form, tint_color: v } }))}
                  placeholder="#eff6ff"
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(styleModal.form.light_sidebar)}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, light_sidebar: e.target.checked } }))}
                />
                {tr('ម៉ឺនុយចំហៀងពណ៌ស (អក្សរខ្មៅ)', 'Light sidebar (dark text)')}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(styleModal.form.is_glass)}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, is_glass: e.target.checked } }))}
                />
                {tr('បែបកញ្ចក់ (Glass blur)', 'Glass effect')}
              </label>
              <div className="ml-auto flex items-center gap-2">
                <span className="text-xs text-slate-500">{tr('លំដាប់', 'Order')}</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  className="input w-20 text-center"
                  value={styleModal.form.record_order}
                  onChange={(e) => setStyleModal((m) => ({ ...m, form: { ...m.form, record_order: e.target.value } }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" className="btn-secondary" onClick={() => setStyleModal(null)} disabled={saving}>
                {tr('បោះបង់', 'Cancel')}
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Font Create/Edit Modal */}
      <Modal
        open={Boolean(fontModal)}
        onClose={() => !saving && setFontModal(null)}
        title={fontModal?.mode === 'create' ? tr('បន្ថែមពុម្ពអក្សរថ្មី', 'Add UI font') : tr('កែប្រែពុម្ពអក្សរ', 'Edit UI font')}
      >
        {fontModal && (
          <form onSubmit={saveFont} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr('កូដ (slug)', 'Code (slug)')} required>
                <input
                  className="input font-mono"
                  required
                  disabled={fontModal.mode === 'edit'}
                  value={fontModal.form.code}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, code: e.target.value } }))}
                  placeholder="siemreap"
                />
              </Field>
              <Field label={tr('ឈ្មោះពុម្ពអក្សរ', 'Font name')} required>
                <input
                  className="input"
                  required
                  value={fontModal.form.name}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, name: e.target.value } }))}
                  placeholder="Siemreap"
                />
              </Field>
            </div>
            <Field label={tr('CSS font-family', 'CSS font-family')} required>
              <input
                className="input font-mono text-xs"
                required
                value={fontModal.form.css_family}
                onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, css_family: e.target.value } }))}
                placeholder="'Noto Sans Khmer', sans-serif"
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tr('ការពិពណ៌នា (ខ្មែរ)', 'Description (Khmer)')}>
                <input
                  className="input"
                  value={fontModal.form.desc_km}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, desc_km: e.target.value } }))}
                />
              </Field>
              <Field label={tr('ការពិពណ៌នា (អង់គ្លេស)', 'Description (English)')}>
                <input
                  className="input"
                  value={fontModal.form.desc_en}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, desc_en: e.target.value } }))}
                />
              </Field>
            </div>
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(fontModal.form.is_recommended)}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, is_recommended: e.target.checked } }))}
                />
                {tr('សម្គាល់ថាណែនាំ (Recommended)', 'Mark as recommended')}
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{tr('លំដាប់', 'Order')}</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  className="input w-20 text-center"
                  value={fontModal.form.record_order}
                  onChange={(e) => setFontModal((m) => ({ ...m, form: { ...m.form, record_order: e.target.value } }))}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" className="btn-secondary" onClick={() => setFontModal(null)} disabled={saving}>
                {tr('បោះបង់', 'Cancel')}
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? tr('កំពុងរក្សាទុក...', 'Saving...') : tr('រក្សាទុក', 'Save')}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
