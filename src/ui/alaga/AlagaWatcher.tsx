'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/store/app';
import { usePrefs } from '@/store/prefs';
import { read, write } from '@/store/storage';
import { alertId, dateKey, dueToAlert, type Occurrence } from '@/domain/alaga';
import { audio } from '@/audio/AudioManager';
import { useT } from '@/i18n';
import { useNow } from './clock';

/** In-app reminder alerts for the active household, on the real clock. Each occurrence (and each snooze of it) alerts once:
 *  alerted ids are stored, so a reload or a second tab does not repeat it. Browser notifications are optional, discreet
 *  (no medicine names), only while the tab is hidden, and never for demonstration households. Nothing runs when the app is closed. */
export function AlagaWatcher() {
  const t = useT();
  const now = useNow(20_000);
  const hh = useApp((s) => s.households[s.active]);
  const hydrated = useApp((s) => s.hydrated);
  const { alagaSound, alagaNotify, ready } = usePrefs();
  const [banner, setBanner] = useState<Occurrence | null>(null);
  useEffect(() => {
    if (!hydrated || !ready || !hh?.alaga || hh.meta.id === '__tutorial') return;
    const today = dateKey(new Date(now));
    const store = read<{ day: string; ids: string[] }>('alaga-alerted', { day: '', ids: [] });
    const ids = new Set(store.day === today ? store.ids : []);
    const due = dueToAlert(hh.alaga, now, ids);
    if (!due.length) return;
    due.forEach((o) => ids.add(alertId(o)));
    write('alaga-alerted', { day: today, ids: [...ids] });
    setBanner(due[0]);
    if (alagaSound) audio.sfx('confirm');
    if (alagaNotify && hh.meta.kind !== 'demo' && document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('HabiTara', { body: t('al.n.discreet'), tag: 'habitara-alaga', silent: !alagaSound }); } catch { /* some browsers allow notifications only from a service worker */ }
    }
  }, [now, hh?.alaga, hydrated, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!banner) return null;
  return (
    <div className="al-banner" role="status" data-testid="alaga-banner">
      <span>{t('al.banner', { title: banner.reminder.title })}</span>
      <Link className="btn sm" href="/alaga" onClick={() => setBanner(null)}>{t('al.open')}</Link>
      <button className="btn quiet sm" onClick={() => setBanner(null)}>{t('al.dismiss')}</button>
    </div>
  );
}
