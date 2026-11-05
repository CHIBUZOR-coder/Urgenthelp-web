import { useState } from 'react';
import { Calendar } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { JOB_HISTORY, type JobHistoryItem } from '@/mocks/helperJobs';

const TABS = ['Upcoming', 'History'] as const;

function statusBadge(status: JobHistoryItem['status']) {
  if (status === 'upcoming') return { text: 'Confirmed', className: 'bg-emerald-50 text-emerald-700' };
  if (status === 'completed') return { text: 'Completed', className: 'bg-panel-2 text-ink-soft' };
  return { text: 'Declined', className: 'bg-rose-50 text-rose-700' };
}

export function HelperJobs() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const items = JOB_HISTORY.filter((j) => (tab === 'Upcoming' ? j.status === 'upcoming' : j.status !== 'upcoming'));

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Jobs</h1>

        <div className="flex p-1 bg-panel-2 rounded-pill mt-4 max-w-xs">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${tab === t ? 'bg-panel text-ink' : 'text-ink-soft'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 mt-5">
          {items.length === 0 && <p className="text-ink-soft text-sm">No {tab.toLowerCase()} jobs yet.</p>}
          {items.map((j) => {
            const badge = statusBadge(j.status);
            return (
              <div key={j.id} className="bg-panel border border-line rounded-card-lg p-4">
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-medium ${badge.className}`}>{badge.text}</span>
                  <span className="text-ink-faint text-xs">{j.id}</span>
                </div>
                <div className="font-semibold text-ink text-base mt-3">{j.serviceName}</div>
                <div className="text-ink-soft text-sm">{j.customerName}</div>
                <div className="flex items-center gap-2 mt-2 text-ink-soft text-sm">
                  <Calendar className="w-4 h-4 shrink-0" />
                  {j.when}
                </div>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                  <span className="font-display font-semibold text-base text-ink">₦{j.price.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
