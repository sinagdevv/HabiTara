'use client';
import { TEMPLATES, templatePlan } from '@/domain/templates';
import { useT } from '@/i18n';
import { confirmApply } from './shared';

export function Templates() {
  const t = useT();
  return (
    <div>
      <p className="muted small measure">{t('home.tpl.intro')}</p>
      {TEMPLATES.map((x) => (
        <div key={x.id} className="hm-tpl">
          <h4>{x.name}</h4>
          <p className="small muted">{x.blurb} <span className="faint">({x.area})</span></p>
          <div><button className="btn quiet sm" onClick={() => confirmApply(templatePlan(x.id), 'custom', t)}>{t('home.tpl.use')}</button></div>
        </div>
      ))}
    </div>
  );
}
