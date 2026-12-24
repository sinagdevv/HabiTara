'use client';
import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import { applyUpdate, onUpdateAvailable } from '@/offline/register';

/** Restrained indicator: "Offline" while offline, and a quiet update prompt when a new version waits. Nothing otherwise. */
export function OfflineBadge() {
  const t = useT();
  const [off, setOff] = useState(false), [upd, setUpd] = useState(false);
  useEffect(() => {
    const sync = () => setOff(!navigator.onLine);
    sync(); window.addEventListener('online', sync); window.addEventListener('offline', sync);
    const un = onUpdateAvailable(() => setUpd(true));
    return () => { window.removeEventListener('online', sync); window.removeEventListener('offline', sync); un(); };
  }, []);
  return (
    <>
      {off && <span className="offline-badge" role="status" title={t('common.offline')}>{t('offline.badge')}</span>}
      {upd && <button className="offline-badge" onClick={applyUpdate} title={t('offline.update')}>{t('offline.reload')}</button>}
    </>
  );
}
