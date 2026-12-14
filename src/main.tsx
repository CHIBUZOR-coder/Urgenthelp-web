import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// registerType: 'autoUpdate' (vite.config.ts) downloads and activates a new
// service worker in the background whenever one's deployed, but that alone
// never reloads an already-open tab onto it — the new SW just quietly takes
// over for "next time," which on an installed PWA that's rarely fully
// closed could mean never. Force the one reload every tab needs the moment
// a new SW actually takes control, so a Vercel deploy being "Ready" and the
// device actually showing it stop being two different things.
if ('serviceWorker' in navigator) {
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  // The browser already checks for an update on every navigation, but an
  // installed PWA left open for a long stretch without a full reload (the
  // exact "nothing changed" symptom this is fixing) might not navigate for
  // a while — poll for one too, only while the tab is actually visible.
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      window.setInterval(() => {
        if (document.visibilityState === 'visible') void reg.update();
      }, 60000);
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
