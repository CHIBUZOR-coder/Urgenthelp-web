import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isStandalone, isIOS, type BeforeInstallPromptEvent } from '@/lib/pwaInstall';

interface InstallPromptContextValue {
  // True once Chrome/Edge/Android has handed us a real native prompt to
  // trigger. iOS Safari never fires this event — there is no programmatic
  // install API there at all, only the manual Share-sheet flow.
  canInstall: boolean;
  isIOS: boolean;
  isStandalone: boolean;
  install: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

const InstallPromptContext = createContext<InstallPromptContextValue | null>(null);

// Captured once at the app root so both the auto-popup banner and the
// Account/Profile "Install app" row trigger the exact same native prompt
// instance, instead of each registering its own beforeinstallprompt listener.
export function InstallPromptProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    function onBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  }, []);

  async function install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome;
  }

  const value: InstallPromptContextValue = {
    canInstall: deferredPrompt != null,
    isIOS: isIOS(),
    isStandalone: isStandalone(),
    install,
  };

  return <InstallPromptContext.Provider value={value}>{children}</InstallPromptContext.Provider>;
}

export function useInstallPrompt() {
  const ctx = useContext(InstallPromptContext);
  if (!ctx) throw new Error('useInstallPrompt must be used within InstallPromptProvider');
  return ctx;
}
