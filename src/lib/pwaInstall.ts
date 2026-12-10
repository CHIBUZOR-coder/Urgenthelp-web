// Chrome/Edge/Android fire this before they'd otherwise show their own
// install UI — capturing it lets a custom banner trigger the same native
// prompt on tap instead of just linking out to browser menus.
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari's own flag for "already added to home screen" — there is
    // no (display-mode: standalone) match there.
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isMobileViewport() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}
