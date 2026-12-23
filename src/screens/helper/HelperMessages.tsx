import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User as UserIcon, MessageCircle } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { listConversations, ApiError, type ConversationSummary } from '@/lib/api';

function timeAgo(iso: string | null) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function HelperMessages() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    listConversations(1, 20, accessToken)
      .then((res) => {
        if (!cancelled) setConversations(res.items);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load your messages.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-2xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Messages</h1>

        {loading && (
          <div className="flex justify-center py-10">
            <Spinner className="w-6 h-6 text-ink-faint" />
          </div>
        )}

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

        {!loading && !error && conversations.length === 0 && (
          <div className="bg-panel border border-line rounded-card-lg p-5 mt-4">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand">
              <MessageCircle className="w-5 h-5" />
            </span>
            <h2 className="font-display font-semibold text-lg text-ink mt-4">No conversations yet</h2>
            <p className="text-ink-soft text-sm mt-2">
              Once you accept a job, you can message the customer here to coordinate.
            </p>
          </div>
        )}

        {conversations.length > 0 && (
          <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigate(`/helper/chat/${c.booking_id}`)}
                className="flex items-center gap-3 py-3.5 text-left"
              >
                {c.counterparty.profile_photo_url ? (
                  <img src={c.counterparty.profile_photo_url} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" />
                ) : (
                  <span className="w-12 h-12 rounded-full bg-panel-2 flex items-center justify-center text-ink-faint shrink-0">
                    <UserIcon className="w-5 h-5" />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-ink text-base truncate">{c.counterparty.full_name}</div>
                  <div className="text-ink-soft text-sm truncate">
                    {c.last_message?.content ?? (c.last_message?.message_type === 'image' ? 'Photo' : 'No messages yet')}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-ink-faint text-xs">{timeAgo(c.last_message_at)}</span>
                  {c.unread_count > 0 && <span className="w-2 h-2 rounded-full bg-brand" />}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
