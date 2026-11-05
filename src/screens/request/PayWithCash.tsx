import { useNavigate } from 'react-router-dom';
import { Banknote, CircleCheck, TriangleAlert, ShieldOff, Gift } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useBookingRequest } from '@/context/BookingRequestContext';

const CHANGES = [
  { icon: CircleCheck, text: "You'll pay Adaeze directly, in cash, once the job is done.", tone: 'good' as const },
  { icon: CircleCheck, text: "You'll confirm the cash payment in the app so your booking history stays accurate.", tone: 'good' as const },
  { icon: ShieldOff, text: "No card protection on this booking — we can't automatically refund a cash payment.", tone: 'warn' as const },
  { icon: Gift, text: 'Tipping is still optional and happens in cash too.', tone: 'good' as const },
];

export function PayWithCash() {
  const navigate = useNavigate();
  const { selectedHelper, setPaymentMethod } = useBookingRequest();
  const helperName = selectedHelper?.display_name ?? 'Adaeze';

  function confirmCash() {
    setPaymentMethod('cash');
    navigate('/request/confirmed');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Paying cash" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center">
          <Banknote className="w-7 h-7 text-brand" />
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
          Paying cash? Here's what changes
        </h1>
        <p className="text-ink-soft text-base mt-2">
          You can still book {helperName.split(' ')[0]} and pay her directly when the job is done.
        </p>

        <div className="flex flex-col gap-3 mt-6">
          {CHANGES.map((c, i) => (
            <div key={i} className="flex items-start gap-3 bg-panel border border-line rounded-card-lg p-4">
              <c.icon className={`w-5 h-5 mt-0.5 shrink-0 ${c.tone === 'warn' ? 'text-amber-500' : 'text-brand'}`} />
              <p className="text-ink text-sm">{c.text}</p>
            </div>
          ))}
        </div>

        <div className="bg-amber-50 rounded-card-lg p-3.5 flex items-center gap-3 mt-4">
          <TriangleAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-amber-800 text-sm">Have exactly ₦{(selectedHelper?.price_quote ?? 21500).toLocaleString()} ready — helpers can't always make change.</p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={confirmCash} className="btn btn-primary w-full">
            Continue with cash
          </button>
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full">
            Go back
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
