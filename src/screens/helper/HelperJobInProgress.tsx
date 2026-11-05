import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Circle, MessageCircle } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

const TASKS = ['Arrived and started', 'Removing dust and clutter', 'Mopping and vacuuming floors', 'Kitchen and bathroom surfaces', 'Final walkthrough'];

export function HelperJobInProgress() {
  const navigate = useNavigate();
  const [elapsed, setElapsed] = useState(6490);
  const [done, setDone] = useState<Record<string, boolean>>({ [TASKS[0]]: true, [TASKS[1]]: true });
  const allDone = TASKS.every((t) => done[t]);

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  function toggleTask(task: string) {
    setDone((d) => ({ ...d, [task]: !d[task] }));
  }

  const h = String(Math.floor(elapsed / 3600)).padStart(1, '0');
  const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <span className="w-11 h-11" />
        <span className="font-bold text-ink text-base">Job in progress</span>
        <button
          onClick={() => navigate('/helper/chat/tolu-adeyemi')}
          aria-label="Message"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <MessageCircle className="w-5 h-5" />
        </button>
      </header>

      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-2">
          <span className="font-display font-semibold text-[48px] leading-none tracking-[-0.02em] text-ink">
            {h}:{m}:{s}
          </span>
          <p className="text-ink-soft text-sm mt-2">{CURRENT_JOB.serviceName}</p>
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Checklist</h2>
        <div className="bg-panel border border-line rounded-card-lg p-4 mt-3">
          {TASKS.map((t) => {
            const isDone = !!done[t];
            return (
              <button key={t} type="button" onClick={() => toggleTask(t)} className="flex items-center gap-2.5 py-1.5 w-full text-left">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    isDone ? 'bg-brand text-white' : 'bg-panel-2 text-ink-faint'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-2.5 h-2.5 fill-current" />}
                </span>
                <span className={`text-sm ${isDone ? 'text-ink' : 'text-ink-soft'}`}>{t}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/job-done')} disabled={!allDone} className="btn btn-primary w-full disabled:opacity-40">
            Mark job as done
          </button>
          {!allDone && <p className="text-center text-ink-soft text-xs mt-2">Check off every task to finish</p>}
        </div>
      </div>
    </FlowScreenShell>
  );
}
