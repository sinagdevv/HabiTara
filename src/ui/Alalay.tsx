'use client';
import Link from 'next/link';
import { ALALAY_CATEGORIES } from '@/domain/alalay';
import { useT } from '@/i18n';

// Alalay: contextual assistance information for Ayos, Katuwang and Review. Generic categories, plus examples that are
// clearly labelled fictional. Nothing here is a real organisation, number, programme, eligibility rule, schedule or fund,
// and nothing is sent anywhere.
export type AlalayContext = 'ayos' | 'katuwang' | 'review';

export function AlalayPanel({ context, concern }: { context: AlalayContext; concern?: string }) {
  const t = useT();
  return (
    <div className="al-panel" data-context={context} data-testid="alalay">
      <p className="small muted measure">{t('alalay.intro')}</p>
      <p className="callout info small"><strong>{t('alalay.notReal')}</strong></p>
      <ul className="list al-cats">
        {ALALAY_CATEGORIES.map((c) => (
          <li key={c}>
            <h3 className="h3">{t(`alalay.cat.${c}.name`)}</h3>
            <p className="small">{t(`alalay.cat.${c}.about`)}</p>
            <p className="small faint"><span className="tag">{t('alalay.fictional')}</span> {t(`alalay.cat.${c}.example`)}</p>
          </li>
        ))}
      </ul>
      <Link className="btn" href={concern ? `/plan/assistance?concern=${encodeURIComponent(concern)}` : '/plan/assistance'}>{t('alalay.prepare')}</Link>
    </div>
  );
}
