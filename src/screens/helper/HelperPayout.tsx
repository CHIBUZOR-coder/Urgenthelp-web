import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import {
  ApiError,
  getHelperBankAccount,
  getSupportedBanks,
  setHelperBankAccount,
  type HelperBankAccount,
  type SupportedBank,
} from '@/lib/api';

export function HelperPayout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuth();
  const bookingId = searchParams.get('bookingId');
  const [banks, setBanks] = useState<SupportedBank[]>([]);
  const [bankAccount, setBankAccount] = useState<HelperBankAccount | null>(null);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [editing, setEditing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getSupportedBanks(accessToken), getHelperBankAccount(accessToken)])
      .then(([availableBanks, currentAccount]) => {
        if (!active) return;
        setBanks(availableBanks);
        setBankAccount(currentAccount);
        setBankCode(
          currentAccount.bank_code && availableBanks.some((bank) => bank.code === currentAccount.bank_code)
            ? currentAccount.bank_code
            : availableBanks[0]?.code ?? ''
        );
        setEditing(!currentAccount.is_verified);
        if (availableBanks.length === 0) setError('No supported banks are available right now. Please try again later.');
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Could not load payout account details. Please try again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  function continueAfterSetup() {
    navigate(bookingId ? `/helper/job-request/${encodeURIComponent(bookingId)}` : '/helper/under-review');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const bank = banks.find((candidate) => candidate.code === bankCode);
    if (!accessToken || !bank || accountNumber.length !== 10 || saving) return;

    setError(null);
    setSaving(true);
    try {
      const verifiedAccount = await setHelperBankAccount(
        { bank_code: bank.code, bank_name: bank.name, account_number: accountNumber },
        accessToken
      );
      setBankAccount(verifiedAccount);
      setAccountNumber('');
      if (!verifiedAccount.is_verified) {
        setError('The bank account was not verified. Check the bank and 10-digit account number, then try again.');
        return;
      }
      continueAfterSetup();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save and verify the bank account. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Payout account" step={4} totalSteps={5} />
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Payout account" step={4} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center">
          <Landmark className="w-7 h-7 text-brand" />
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
          Where should we send your money?
        </h1>
        <p className="text-ink-soft text-base mt-2">
          Add and verify a Nigerian bank account before accepting bookings.
        </p>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        {bankAccount?.is_verified && !editing ? (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
            <div className="font-semibold text-success">Bank account verified</div>
            {bankAccount.account_name && <div className="text-ink text-sm mt-2">{bankAccount.account_name}</div>}
            <div className="text-ink-soft text-sm mt-1">
              {bankAccount.bank_name ?? 'Bank'}
              {bankAccount.account_number_last4 && ` · ending in ${bankAccount.account_number_last4}`}
            </div>
            <button type="button" onClick={() => setEditing(true)} className="text-brand font-semibold text-sm mt-4">
              Change bank account
            </button>
            <button type="button" onClick={continueAfterSetup} className="btn btn-primary w-full mt-5">
              {bookingId ? 'Return to job offer' : 'Continue'}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex-1 flex flex-col">
            <label className="mt-6 block">
              <span className="text-sm font-semibold text-ink">Bank</span>
              <select
                required
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink focus:border-brand focus:border-2"
              >
                {banks.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.name}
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
                autoComplete="off"
                maxLength={10}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit account number"
                className="mt-2 w-full bg-white border border-line rounded-2xl px-4 h-14 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2"
              />
            </label>

            <p className="text-ink-soft text-sm mt-3">
              We’ll verify the account name with your bank before saving it.
            </p>

            <div className="mt-auto pb-8 pt-8 flex flex-col gap-3">
              <button
                type="submit"
                disabled={!bankCode || accountNumber.length !== 10 || saving}
                className="btn btn-primary w-full disabled:opacity-40"
              >
                {saving ? (
                  <>
                    <Spinner className="w-4 h-4" /> Verifying…
                  </>
                ) : (
                  'Save and verify'
                )}
              </button>
              {bankAccount?.is_verified && (
                <button type="button" onClick={() => setEditing(false)} className="text-ink-soft font-semibold text-sm">
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </FlowScreenShell>
  );
}
