import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Phone, Send, Image as ImageIcon, ImageOff, User as UserIcon } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import {
  getConversationHistory,
  sendTextMessage,
  sendImageMessage,
  markMessagesRead,
  ApiError,
  type MessageResponse,
  type CounterpartySummary,
} from '@/lib/api';

const POLL_MS = 4000;

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// Messaging has no WebSocket available on this deployment (the upgrade is
// blocked at the infra level — verified directly), so new messages arrive via
// short REST polling instead of a push.
export function ConversationThread() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAuth();
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [counterparty, setCounterparty] = useState<CounterpartySummary | null>(null);
  const [isWritable, setIsWritable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  // The backend's /storage media URLs are known to 404 intermittently (same
  // issue as profile photos elsewhere) — track which image messages failed
  // so they render a clear placeholder instead of a broken-image icon.
  const [brokenImages, setBrokenImages] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestMessageId = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    let cancelled = false;

    function load(markRead: boolean) {
      getConversationHistory(bookingId!, 1, 50, accessToken!)
        .then((res) => {
          if (cancelled) return;
          setMessages(res.items);
          setCounterparty(res.counterparty ?? res.participants[0] ?? null);
          setIsWritable(res.is_writable);
          latestMessageId.current = res.items.at(-1)?.id ?? null;
          if (markRead && res.items.length > 0) markMessagesRead(bookingId!, accessToken!).catch(() => {});
        })
        .catch((err) => {
          if (cancelled) return;
          // A booking that isn't this user's own conversation (wrong id, or
          // someone else's booking) should read as not-found, never silently
          // show a different conversation's messages.
          if (err instanceof ApiError && (err.status === 404 || err.status === 403)) setNotFound(true);
          else setError(err instanceof ApiError ? err.message : 'Could not load this conversation.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    load(true);
    const interval = setInterval(() => load(false), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [accessToken, bookingId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !accessToken || !bookingId || sending) return;
    setSending(true);
    try {
      const message = await sendTextMessage(bookingId, draft.trim(), accessToken);
      setMessages((m) => [...m, message]);
      setDraft('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your message.');
    } finally {
      setSending(false);
    }
  }

  async function sendImage(file: File) {
    if (!accessToken || !bookingId) return;
    setSending(true);
    try {
      const message = await sendImageMessage(bookingId, file, null, accessToken);
      setMessages((m) => [...m, message]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send that photo.');
    } finally {
      setSending(false);
    }
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-center px-5">
        <p className="text-ink-soft text-sm">This conversation isn't available.</p>
        <button onClick={() => navigate(-1)} className="text-brand font-semibold text-sm">
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface md:flex md:items-center md:justify-center md:py-10">
      <div className="bg-panel w-full md:max-w-2xl md:h-[720px] md:max-h-[85vh] md:rounded-card-lg md:shadow-lg2 md:border md:border-line flex flex-col">
        <header className="flex items-center gap-3 px-5 md:px-6 pt-4 md:pt-5 pb-3 border-b border-line shrink-0">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          {counterparty?.profile_photo_url ? (
            <img src={counterparty.profile_photo_url} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
          ) : (
            <span className="w-10 h-10 rounded-full bg-panel-2 flex items-center justify-center text-ink-faint shrink-0">
              <UserIcon className="w-4 h-4" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-ink text-base truncate">{counterparty?.full_name ?? 'Conversation'}</div>
            <div className="text-ink-faint text-xs">{counterparty?.masked_phone ?? ''}</div>
          </div>
          {counterparty?.call_enabled && (
            <button aria-label="Call" className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-brand shrink-0">
              <Phone className="w-[18px] h-[18px]" />
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-5 md:px-6 py-4 flex flex-col gap-3">
          {loading && (
            <div className="flex justify-center py-10">
              <Spinner className="w-6 h-6 text-ink-faint" />
            </div>
          )}
          {!loading && messages.length === 0 && (
            <p className="text-ink-soft text-sm text-center mt-10">No messages yet — say hello.</p>
          )}
          {messages.map((m) => {
            const mine = counterparty ? m.sender_id !== counterparty.id : false;
            return (
              <div key={m.id} className={`max-w-[78%] ${mine ? 'self-end items-end' : 'self-start items-start'} flex flex-col`}>
                <div className={`rounded-2xl px-4 py-2.5 text-sm ${mine ? 'bg-brand text-white rounded-br-md' : 'bg-panel-2 text-ink rounded-bl-md'}`}>
                  {m.message_type === 'image' && m.media_url && !brokenImages.has(m.id) ? (
                    <img
                      src={m.media_url}
                      alt="Shared photo"
                      className="rounded-xl max-w-[220px]"
                      onError={() => setBrokenImages((prev) => new Set(prev).add(m.id))}
                    />
                  ) : m.message_type === 'image' ? (
                    <span className={`flex items-center gap-2 text-sm ${mine ? 'text-white/80' : 'text-ink-faint'}`}>
                      <ImageOff className="w-4 h-4 shrink-0" /> Photo unavailable
                    </span>
                  ) : (
                    m.content
                  )}
                </div>
                <span className="text-ink-faint text-xs mt-1 px-1">{formatTime(m.created_at)}</span>
              </div>
            );
          })}
        </div>

        {error && <p className="text-red-600 text-xs px-5 md:px-6 pb-2">{error}</p>}

        {isWritable ? (
          <form onSubmit={send} className="flex items-center gap-2 px-5 md:px-6 py-3 border-t border-line shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) sendImage(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              aria-label="Attach photo"
              onClick={() => fileInputRef.current?.click()}
              className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink-soft shrink-0"
            >
              <ImageIcon className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${counterparty?.full_name.split(' ')[0] ?? ''}…`}
              className="flex-1 min-w-0 bg-panel-2 rounded-pill px-4 h-11 outline-none text-ink placeholder:text-ink-faint text-sm"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="Send"
              className="w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              {sending ? <Spinner className="w-4 h-4" /> : <Send className="w-[18px] h-[18px]" />}
            </button>
          </form>
        ) : (
          <div className="px-5 md:px-6 py-4 border-t border-line text-center text-ink-faint text-xs shrink-0">
            This conversation is now read-only.
          </div>
        )}
      </div>
    </div>
  );
}
