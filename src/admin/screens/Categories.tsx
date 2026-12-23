import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import {
  adminListCategories,
  adminCreateCategory,
  adminUpdateCategory,
  adminDeleteCategory,
  ApiError,
  type Category,
  type CreateCategoryPayload,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const EMPTY_FORM: CreateCategoryPayload = { name: '', slug: '', description: '', base_price_ngn: 0, is_active: true };

export function AdminCategories() {
  const { accessToken } = useAdminAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CreateCategoryPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  function load() {
    if (!accessToken) return;
    setLoading(true);
    adminListCategories(accessToken)
      .then(setCategories)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load categories.'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [accessToken]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setEditing(null);
    setCreating(true);
  }

  function openEdit(c: Category) {
    setForm({ name: c.name, slug: c.slug, description: c.description ?? '', base_price_ngn: c.base_price_ngn, is_active: c.is_active });
    setEditing(c);
    setCreating(true);
  }

  async function save() {
    if (!accessToken) return;
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await adminUpdateCategory(editing.id, form, accessToken);
      } else {
        await adminCreateCategory({ ...form, slug: form.slug || null }, accessToken);
      }
      setCreating(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this category.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(c: Category) {
    if (!accessToken || !window.confirm(`Delete "${c.name}"?`)) return;
    try {
      await adminDeleteCategory(c.id, accessToken);
      setCategories((current) => current.filter((x) => x.id !== c.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete this category.');
    }
  }

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="font-display font-semibold text-xl text-ink">Categories</h1>
        <button onClick={openCreate} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-brand text-white text-sm font-semibold">
          <Plus className="w-4 h-4" /> New category
        </button>
      </div>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner className="w-6 h-6 text-ink-faint" />
        </div>
      )}

      <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
        {categories.map((c) => (
          <div key={c.id} className="flex items-center gap-3 py-3.5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-ink text-sm">{c.name}</span>
                {!c.is_active && <span className="text-xs text-ink-faint">(inactive)</span>}
              </div>
              <div className="text-ink-soft text-xs">{formatNgn(c.base_price_ngn)} · {c.slug}</div>
            </div>
            <button onClick={() => openEdit(c)} aria-label="Edit" className="w-9 h-9 rounded-full bg-panel-2 flex items-center justify-center text-ink-soft">
              <Pencil className="w-4 h-4" />
            </button>
            <button onClick={() => remove(c)} aria-label="Delete" className="w-9 h-9 rounded-full bg-panel-2 flex items-center justify-center text-red-600">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {creating && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-5 z-50">
          <div className="bg-panel rounded-card-lg p-5 w-full max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-ink text-base">{editing ? 'Edit category' : 'New category'}</h2>
              <button onClick={() => setCreating(false)} aria-label="Close">
                <X className="w-5 h-5 text-ink-faint" />
              </button>
            </div>

            <label className="block mb-3">
              <span className="text-xs font-semibold text-ink-soft">Name</span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="mt-1 w-full bg-white border border-line rounded-xl px-3 h-10 text-sm outline-none focus:border-brand focus:border-2"
              />
            </label>

            <label className="block mb-3">
              <span className="text-xs font-semibold text-ink-soft">Slug (optional)</span>
              <input
                type="text"
                value={form.slug ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                className="mt-1 w-full bg-white border border-line rounded-xl px-3 h-10 text-sm outline-none focus:border-brand focus:border-2"
              />
            </label>

            <label className="block mb-3">
              <span className="text-xs font-semibold text-ink-soft">Description</span>
              <textarea
                value={form.description ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="mt-1 w-full bg-white border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-brand focus:border-2"
                rows={2}
              />
            </label>

            <label className="block mb-3">
              <span className="text-xs font-semibold text-ink-soft">Base price (NGN)</span>
              <input
                type="number"
                min={1}
                value={form.base_price_ngn}
                onChange={(e) => setForm((f) => ({ ...f, base_price_ngn: Number(e.target.value) }))}
                className="mt-1 w-full bg-white border border-line rounded-xl px-3 h-10 text-sm outline-none focus:border-brand focus:border-2"
              />
            </label>

            <label className="flex items-center gap-2 mb-4">
              <input
                type="checkbox"
                checked={form.is_active ?? true}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              <span className="text-sm text-ink">Active</span>
            </label>

            <button
              onClick={save}
              disabled={saving || !form.name.trim() || form.base_price_ngn <= 0}
              className="btn btn-primary w-full disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
