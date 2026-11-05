import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Check, Sparkles, Receipt, Gift, TriangleAlert } from 'lucide-react';
import { NOTIFICATIONS, type AppNotification } from '@/mocks/notifications';

const ICONS: Record<AppNotification['iconKey'], typeof Check> = {
  check: Check,
  offer: Sparkles,
  receipt: Receipt,
  gift: Gift,
  alert: TriangleAlert,
};

export function Notifications() {
  const navigate = useNavigate();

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
        <h1 className="font-display font-semibold text-xl text-ink">Notifications</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10 flex flex-col divide-y divide-line">
        {NOTIFICATIONS.map((n) => {
          const Icon = ICONS[n.iconKey];
          return (
            <div key={n.id} className="flex items-start gap-3 py-4">
              <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand shrink-0">
                <Icon className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink text-sm">{n.title}</span>
                  {n.unread && <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" />}
                </div>
                <p className="text-ink-soft text-sm mt-0.5">{n.body}</p>
                <span className="text-ink-faint text-xs mt-1 block">{n.time}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
