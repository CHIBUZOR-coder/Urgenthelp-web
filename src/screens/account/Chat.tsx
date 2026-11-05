import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Phone, Send, Image as ImageIcon } from 'lucide-react';
import { findHelperProfile } from '@/mocks/helperProfile';
import { CHAT_MESSAGES } from '@/mocks/chat';

export function Chat() {
  const navigate = useNavigate();
  const { helperId } = useParams();
  const helper = (helperId && findHelperProfile(helperId)) || null;
  const name = helper?.display_name ?? 'Adaeze Okafor';
  const avatar = helper?.avatar_url ?? '/figma/helper-adaeze-square.png';
  const [messages, setMessages] = useState(CHAT_MESSAGES);
  const [draft, setDraft] = useState('');

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setMessages((m) => [...m, { id: `c-${m.length + 1}`, from: 'me', text: draft.trim(), time: 'Now' }]);
    setDraft('');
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
          <img src={avatar} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-ink text-base truncate">{name}</div>
            <div className="text-emerald-700 text-xs font-medium">Active now</div>
          </div>
          <button aria-label="Call" className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-brand shrink-0">
            <Phone className="w-[18px] h-[18px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 md:px-6 py-4 flex flex-col gap-3">
          {messages.map((m) => (
            <div key={m.id} className={`max-w-[78%] ${m.from === 'me' ? 'self-end items-end' : 'self-start items-start'} flex flex-col`}>
              <div
                className={`rounded-2xl px-4 py-2.5 text-sm ${
                  m.from === 'me' ? 'bg-brand text-white rounded-br-md' : 'bg-panel-2 text-ink rounded-bl-md'
                }`}
              >
                {m.text}
              </div>
              <span className="text-ink-faint text-xs mt-1 px-1">{m.time}</span>
            </div>
          ))}
        </div>

        <form onSubmit={send} className="flex items-center gap-2 px-5 md:px-6 py-3 border-t border-line shrink-0">
          <button
            type="button"
            aria-label="Attach photo"
            className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink-soft shrink-0"
          >
            <ImageIcon className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${name.split(' ')[0]}…`}
            className="flex-1 min-w-0 bg-panel-2 rounded-pill px-4 h-11 outline-none text-ink placeholder:text-ink-faint text-sm"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send"
            className="w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center shrink-0 disabled:opacity-40"
          >
            <Send className="w-[18px] h-[18px]" />
          </button>
        </form>
      </div>
    </div>
  );
}
