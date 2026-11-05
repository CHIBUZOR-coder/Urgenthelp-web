import { useNavigate } from 'react-router-dom';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { HELPER_CONVERSATIONS } from '@/mocks/helperMessages';

export function HelperMessages() {
  const navigate = useNavigate();

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-2xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Messages</h1>

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
          {HELPER_CONVERSATIONS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => navigate(`/helper/chat/${c.id}`)}
              className="flex items-center gap-3 py-3.5 text-left"
            >
              <img src={c.avatar} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-ink text-base truncate">{c.customerName}</div>
                <div className="text-ink-soft text-sm truncate">{c.lastMessage}</div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="text-ink-faint text-xs">{c.time}</span>
                {c.unread && <span className="w-2 h-2 rounded-full bg-brand" />}
              </div>
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
