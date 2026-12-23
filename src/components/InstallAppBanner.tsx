import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { isMobileViewport } from '@/lib/pwaInstall';
import { useInstallPrompt } from '@/context/InstallPromptContext';

const DISMISSED_KEY = 'urgenthelp.installBannerDismissedAt';
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // re-offer after two weeks, not every single visit
const SHOW_DELAY_MS = 4000; // let the screen settle first instead of greeting with a banner

function recentlyDismissed() {
  const raw = localStorage.getItem(DISMISSED_KEY);
  if (!raw) return false;
  return Date.now() - Number(raw) < DISMISS_COOLDOWN_MS;
}

// Auto-appearing nudge for mobile users who haven't installed yet. The same
// install affordance also lives permanently in Account/Profile settings
// (src/screens/InstallApp.tsx) for anyone who dismisses this and wants it
// back later.
export function InstallAppBanner() {
  const { canInstall, isIOS, isStandalone, install } = useInstallPrompt();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isStandalone || !isMobileViewport() || recentlyDismissed()) return;
    const timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isStandalone]);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setVisible(false);
  }

  async function handleInstall() {
    const outcome = await install();
    if (outcome === 'accepted' || outcome === 'dismissed') setVisible(false);
  }

  if (!visible || (!canInstall && !isIOS)) return null;

  return (
    <div className="fixed left-4 right-4 bottom-[6.5rem] z-40 mx-auto max-w-md rounded-card-lg bg-white border border-line shadow-card p-4 flex items-start gap-3">
      <span className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center text-white font-black font-display text-sm shrink-0">
        UH
      </span>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-ink text-sm">Install Urgent Help</div>
        {canInstall ? (
          <p className="text-ink-soft text-sm mt-0.5">Add it to your home screen for faster access, even offline.</p>
        ) : (
          <p className="text-ink-soft text-sm mt-0.5 flex flex-wrap items-center gap-1">
            Tap <Share className="w-3.5 h-3.5 inline shrink-0" /> then "Add to Home Screen".
          </p>
        )}
        {canInstall && (
          <button
            type="button"
            onClick={handleInstall}
            className="mt-2.5 inline-flex items-center gap-1.5 btn btn-primary h-9 px-4 text-sm"
          >
            <Download className="w-4 h-4" />
            Install
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="w-7 h-7 rounded-full flex items-center justify-center text-ink-faint shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
