// Keep installed copies up to date (v1.53.1). A phone app resumed from the background never reloads, so it could run an
// old version for days. Each time the app comes back, ask the service worker to check for a new version; once a new one
// has taken over, reload quietly the next time the app is hidden (never mid-duel), so the player returns to the new one.
export function keepUpdated() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller; // first install: nothing to replace
  let pending = false;
  const busy = () => !!document.querySelector('.tcmd-b, .cam-rail'); // in a duel or the camera
  const reloadIfQuiet = () => { if (pending && document.visibilityState === 'hidden' && !busy()) location.reload(); };
  sw.addEventListener('controllerchange', () => { if (!hadController) return; pending = true; reloadIfQuiet(); });
  const check = () => { sw.getRegistration().then((r) => r?.update()).catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); else reloadIfQuiet(); });
  setInterval(check, 30 * 60 * 1000);
}
