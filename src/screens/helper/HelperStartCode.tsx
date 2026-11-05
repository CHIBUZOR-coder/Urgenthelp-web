import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

// Demo-only master code that always works, on top of the job's real code —
// lets anyone click through this screen without needing the customer app open.
const DEMO_MASTER_CODE = '1234';

export function HelperStartCode() {
  const navigate = useNavigate();
  const [digits, setDigits] = useState(['', '', '', '']);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const complete = digits.every((d) => d !== '');
  const correct = digits.join('') === CURRENT_JOB.startCode || digits.join('') === DEMO_MASTER_CODE;
  const wrong = complete && !correct;

  function setDigit(i: number, v: string) {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 3) inputs.current[i + 1]?.focus();
  }

  // Give the helper a moment to see the red "doesn't match" state, then
  // clear the boxes so retyping doesn't mean deleting 4 digits by hand.
  useEffect(() => {
    if (!wrong) return;
    const t = setTimeout(() => {
      setDigits(['', '', '', '']);
      inputs.current[0]?.focus();
    }, 900);
    return () => clearTimeout(t);
  }, [wrong]);

  return (
    <FlowScreenShell>
      <FlowHeader title="Enter start code" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
          Ask {CURRENT_JOB.customerName.split(' ')[0]} for their start code
        </h1>
        <p className="text-ink-soft text-base mt-2">This confirms you're at the right address, and starts the job timer.</p>

        <div className="flex gap-3 mt-6 justify-center">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              inputMode="numeric"
              maxLength={1}
              autoFocus={i === 0}
              className={`w-14 h-16 text-center text-2xl font-display font-semibold bg-white rounded-2xl text-ink outline-none border ${
                wrong ? 'border-2 border-danger' : 'border-line focus:border-2 focus:border-brand'
              }`}
            />
          ))}
        </div>
        {wrong && <p className="text-center text-danger text-sm mt-3">That code doesn't match — ask them to check again.</p>}

        <button
          type="button"
          onClick={() => setDigits(CURRENT_JOB.startCode.split(''))}
          className="text-ink-soft font-semibold text-sm text-center mt-4"
        >
          I don't know the code
        </button>

        <div className="mt-auto pb-8 pt-8">
          <button
            onClick={() => complete && correct && navigate('/helper/job-in-progress')}
            disabled={!complete || !correct}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            Start job
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
