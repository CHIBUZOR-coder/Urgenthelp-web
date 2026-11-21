import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';

export interface PersonalInfoRow {
  label: string;
  value: string;
  key?: string;
  editable?: boolean;
  inputType?: string;
}

export function PersonalInfoView({
  rows,
  onSave,
  error,
}: {
  rows: PersonalInfoRow[];
  onSave?: (values: Record<string, string>) => Promise<void>;
  error?: string | null;
}) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const canEdit = Boolean(onSave) && rows.some((r) => r.editable && r.key);

  function startEditing() {
    setValues(Object.fromEntries(rows.map((r) => [r.key ?? r.label, r.value])));
    setLocalError(null);
    setEditing(true);
  }

  async function save() {
    if (!onSave) return;
    setSaving(true);
    setLocalError(null);
    try {
      await onSave(values);
      setEditing(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink flex-1">Personal info</h1>
        {canEdit && !editing && (
          <button type="button" onClick={startEditing} className="text-brand font-semibold text-sm">
            Edit
          </button>
        )}
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg px-4">
          {rows.map((r) => {
            const editable = editing && r.editable && r.key;
            return (
              <div key={r.label} className="py-3.5">
                <div className="text-ink-faint text-xs font-semibold uppercase tracking-wide">{r.label}</div>
                {editable ? (
                  <input
                    type={r.inputType ?? 'text'}
                    value={values[r.key as string] ?? ''}
                    onChange={(e) => setValues((v) => ({ ...v, [r.key as string]: e.target.value }))}
                    className="w-full mt-1 bg-white border border-line rounded-xl px-3 h-11 text-ink outline-none focus:border-brand focus:border-2"
                  />
                ) : (
                  <div className="text-ink text-base mt-1">{r.value || 'Not set'}</div>
                )}
              </div>
            );
          })}
        </div>

        {(localError || error) && (
          <p aria-live="polite" className="text-red-600 text-sm mt-4">
            {localError || error}
          </p>
        )}

        {editing ? (
          <div className="flex gap-2 mt-4">
            <button type="button" onClick={() => setEditing(false)} disabled={saving} className="btn btn-ghost flex-1">
              Cancel
            </button>
            <button type="button" onClick={save} disabled={saving} className="btn btn-primary flex-1 disabled:opacity-40">
              {saving ? (
                <>
                  <Spinner className="w-4 h-4" /> Saving…
                </>
              ) : (
                'Save changes'
              )}
            </button>
          </div>
        ) : (
          !canEdit && (
            <p className="text-ink-soft text-sm mt-4">
              Editing personal info isn't available yet — check back soon.
            </p>
          )
        )}
      </div>
    </div>
  );
}
