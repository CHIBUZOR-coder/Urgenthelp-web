import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Download, Share, SquarePlus, CheckCircle2 } from 'lucide-react';
import { useInstallPrompt } from '@/context/InstallPromptContext';

export function InstallApp() {
  const navigate = useNavigate();
  const { canInstall, isIOS, isStandalone, install } = useInstallPrompt();

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink">Install app</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        <div className="flex flex-col items-center text-center pt-4">
          <span className="w-16 h-16 rounded-2xl bg-brand flex items-center justify-center text-white font-black font-display text-xl">
            UH
          </span>
          <h2 className="font-display font-semibold text-xl text-ink mt-4">Urgent Help</h2>
          <p className="text-ink-soft text-sm mt-1">Faster access, a real app icon, and it still works offline-ish.</p>
        </div>

        {isStandalone ? (
          <div className="flex items-center gap-3 bg-panel border border-line rounded-card-lg p-4 mt-6">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">Already installed</div>
              <div className="text-ink-soft text-sm mt-0.5">You're using the installed app right now.</div>
            </div>
          </div>
        ) : canInstall ? (
          <button type="button" onClick={() => void install()} className="btn btn-primary w-full mt-6 gap-2">
            <Download className="w-[18px] h-[18px]" />
            Install Urgent Help
          </button>
        ) : isIOS ? (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
            <div className="font-semibold text-ink text-sm mb-3">On iPhone/iPad, install from Safari:</div>
            <div className="flex items-start gap-3 py-2">
              <span className="w-7 h-7 rounded-full bg-[#EDF2FC] text-brand font-bold text-sm flex items-center justify-center shrink-0">1</span>
              <p className="text-ink text-sm flex items-center gap-1.5 flex-wrap">
                Tap the Share button <Share className="w-4 h-4 inline shrink-0" /> in Safari's toolbar.
              </p>
            </div>
            <div className="flex items-start gap-3 py-2">
              <span className="w-7 h-7 rounded-full bg-[#EDF2FC] text-brand font-bold text-sm flex items-center justify-center shrink-0">2</span>
              <p className="text-ink text-sm flex items-center gap-1.5 flex-wrap">
                Scroll down and tap <SquarePlus className="w-4 h-4 inline shrink-0" /> "Add to Home Screen".
              </p>
            </div>
            <div className="flex items-start gap-3 py-2">
              <span className="w-7 h-7 rounded-full bg-[#EDF2FC] text-brand font-bold text-sm flex items-center justify-center shrink-0">3</span>
              <p className="text-ink text-sm">Tap "Add" — Urgent Help now has its own icon on your home screen.</p>
            </div>
          </div>
        ) : (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
            <p className="text-ink-soft text-sm">
              Open this page in your phone's browser (Safari on iPhone, Chrome on Android) to install it — this
              option isn't available in your current browser.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
