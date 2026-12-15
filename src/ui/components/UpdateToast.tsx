/**
 * Service worker : signale une nouvelle version (« Mise à jour disponible,
 * recharger ») et le passage en mode hors ligne.
 */
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Vérifie s'il y a une nouvelle version toutes les heures (et à chaque ouverture).
      if (reg) setInterval(() => void reg.update(), 60 * 60 * 1000);
    },
  });
  const [hideReady, setHideReady] = useState(false);

  useEffect(() => {
    if (!offlineReady) return;
    const t = window.setTimeout(() => {
      setHideReady(true);
      setOfflineReady(false);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  if (needRefresh) {
    return (
      <div className="toast" role="alert">
        <span>Mise à jour disponible.</span>
        <button className="btn primary small" onClick={() => void updateServiceWorker(true)}>
          Recharger
        </button>
        <button className="btn ghost small" onClick={() => setNeedRefresh(false)}>
          Plus tard
        </button>
      </div>
    );
  }
  if (offlineReady && !hideReady) {
    return (
      <div className="toast" role="status">
        <span>✓ L’app fonctionne maintenant hors ligne.</span>
      </div>
    );
  }
  return null;
}
