import { Landmark } from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';

export function Wallet() {
  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Wallet</h1>
        <div className="bg-panel border border-line rounded-card-lg p-5 mt-4">
          <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand">
            <Landmark className="w-5 h-5" />
          </span>
          <h2 className="font-display font-semibold text-lg text-ink mt-4">Wallet unavailable</h2>
          <p className="text-ink-soft text-sm mt-2">
            The backend wallet endpoint is a placeholder. No balance, funding, or wallet transaction is available in this app.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
