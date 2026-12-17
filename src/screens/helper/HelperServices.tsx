import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, Shirt, Wrench, Zap, Fuel, Tag } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { getCategories, getHelperMe, updateHelperMe, ApiError, type Category } from '@/lib/api';

const ICONS: { match: RegExp; icon: typeof Sparkles }[] = [
  { match: /clean/i, icon: Sparkles },
  { match: /laundry|wash/i, icon: Shirt },
  { match: /plumb/i, icon: Wrench },
  { match: /electric/i, icon: Zap },
  { match: /generator|fuel/i, icon: Fuel },
];

function iconFor(category: Category) {
  const found = ICONS.find((i) => i.match.test(category.name) || i.match.test(category.slug));
  return found?.icon ?? Tag;
}

export function HelperServices() {
  const navigate = useNavigate();
  const { categories: selected, toggleCategory } = useHelperJob();
  const { accessToken, profile } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A profile with an address already on it means this is an edit of an
  // existing helper account (reached via Profile > Services), not first-time
  // onboarding — same signal HelperAreaHours.tsx uses for the same reason.
  const [isEditingExisting] = useState(() => Boolean(profile?.address));

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCategories(), isEditingExisting && accessToken ? getHelperMe(accessToken) : null])
      .then(([cats, helper]) => {
        if (cancelled) return;
        const activeCats = cats.filter((c) => c.is_active);
        setCategories(activeCats);
        // HelperJobContext is onboarding-wizard state, kept only in memory —
        // a returning helper who reloaded or logged in fresh has none of it,
        // so this screen would otherwise show nothing picked instead of what
        // they actually offer today.
        if (helper) {
          const savedIds = new Set(helper.categories.map((c) => c.id));
          activeCats.forEach((c) => {
            if (savedIds.has(c.id) && !selected.some((s) => s.id === c.id)) toggleCategory(c);
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load services. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Intentionally only runs once on mount to seed from the backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function continueToNext() {
    if (!accessToken) return;
    setError(null);
    setSaving(true);
    try {
      await updateHelperMe({ category_ids: selected.map((c) => c.id) }, accessToken);
      if (isEditingExisting) navigate(-1);
      else navigate('/helper/area-hours');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your services. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <FlowScreenShell>
      <FlowHeader
        title="Your services"
        step={isEditingExisting ? undefined : 1}
        totalSteps={isEditingExisting ? undefined : 5}
        hideForward={isEditingExisting}
      />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">What do you offer?</h2>
        <p className="text-ink-soft text-sm mt-1">Pick as many as you like — you can change this anytime.</p>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Spinner className="w-5 h-5 text-brand" />
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
            {categories.map((c) => {
              const active = selected.some((s) => s.id === c.id);
              const Icon = iconFor(c);
              return (
                <button key={c.id} type="button" onClick={() => toggleCategory(c)} className="flex items-center gap-3 py-3.5 text-left">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${active ? 'bg-brand text-white' : 'bg-panel-2 text-ink-soft'}`}>
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className="flex-1 text-ink text-base font-medium">{c.name}</span>
                  <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${active ? 'border-brand bg-brand' : 'border-line'}`}>
                    {active && <Check className="w-3.5 h-3.5 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8">
          <button
            onClick={continueToNext}
            disabled={selected.length === 0 || saving || loading}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {saving ? (
              <>
                <Spinner className="w-4 h-4" /> Saving…
              </>
            ) : isEditingExisting ? (
              'Save'
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
