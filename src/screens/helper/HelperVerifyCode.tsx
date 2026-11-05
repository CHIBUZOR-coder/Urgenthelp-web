import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';

export function HelperVerifyCode() {
  const navigate = useNavigate();
  const { phone } = useHelperJob();
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const complete = digits.every((d) => d !== '');

  function setDigit(i: number, v: string) {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 5) inputs.current[i + 1]?.focus();
  }

  return (
    <FlowScreenShell>
      <FlowHeader />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink">
          Enter the 6-digit code
        </h1>
        <p className="text-ink-soft text-base mt-2">Sent to +234 {phone || '803 456 7890'}</p>

        <div className="flex gap-2 mt-6">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              inputMode="numeric"
              maxLength={1}
              autoFocus={i === 0}
              className={`flex-1 min-w-0 h-14 text-center text-xl font-display font-semibold bg-white rounded-2xl text-ink outline-none border ${
                i === digits.findIndex((x) => x === '') || (complete && i === 5) ? 'border-2 border-brand' : 'border-line'
              }`}
            />
          ))}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button
            onClick={() => complete && navigate('/helper/services')}
            disabled={!complete}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            Verify
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
