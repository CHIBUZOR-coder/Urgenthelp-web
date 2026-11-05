import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';

const BANKS = ['GTBank', 'Access Bank', 'Zenith Bank', 'UBA', 'First Bank'];

export function HelperPayout() {
  const navigate = useNavigate();
  const { displayName, payoutBank, payoutAccount, setDisplayName, setPayout } = useHelperJob();
  const [name, setName] = useState(displayName);
  const [bank, setBank] = useState(payoutBank || BANKS[0]);
  const [account, setAccount] = useState(payoutAccount);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setDisplayName(name);
    setPayout(bank, account);
    navigate('/helper/under-review');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Payout account" step={4} totalSteps={5} />
      <form onSubmit={submit} className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center">
          <Landmark className="w-7 h-7 text-brand" />
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
          Where should we send your money?
        </h1>
        <p className="text-ink-soft text-base mt-2">You're paid out the moment a job is confirmed done.</p>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-ink">Account holder name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
          />
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Bank</span>
          <select
            value={bank}
            onChange={(e) => setBank(e.target.value)}
            className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink focus:border-brand focus:border-2"
          >
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-semibold text-ink">Account number</span>
          <input
            type="text"
            required
            inputMode="numeric"
            value={account}
            onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))}
            placeholder="0123456789"
            className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
          />
        </label>

        <div className="mt-auto pb-8 pt-8">
          <button type="submit" disabled={!name.trim() || account.length < 10} className="btn btn-primary w-full disabled:opacity-40">
            Save and continue
          </button>
        </div>
      </form>
    </FlowScreenShell>
  );
}
