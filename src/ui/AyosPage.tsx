'use client';
import { useHousehold } from '@/store/app';
import { Constraints } from './ayos/Constraints';
import { Explore } from './ayos/Explore';
import { Disclaimer } from './kit';
import { useT } from '@/i18n';
import './ayos.css';

/** Ayos: a planning workspace. The household is drawn from the active plan; every result comes from the real route planner. */
export function AyosPage() {
  const t = useT(), id = useHousehold((h) => h.meta.id);
  return (
    <div className="wrap ayos" key={id}>
      <header>
        <h1 className="h1">{t('v4.ay.title')}</h1>
        <p className="lede ay-sub">{t('v4.ay.sub')}</p>
      </header>
      <Explore top={<Constraints />} />
      <Disclaimer>{t('v4.ay.disclaimer')}</Disclaimer>
    </div>
  );
}
