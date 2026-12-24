'use client';
import type { ReactNode } from 'react';
import { useT, useLang } from '@/i18n';
import { trMsg } from '@/i18n/names';
import type { ItemLabel } from '@/domain/findings';

export function LabelTag({ label }: { label: ItemLabel | 'Calculating…' }) {
  const cls = label === 'No obstruction found in this model' ? 'ok' : label === 'Modeled obstruction' || label === 'Unresolved' ? 'bad' : label === 'Calculating…' ? '' : 'warn';
  const lang = useLang();
  return <span className={`tag ${cls}`}>{trMsg(label, lang)}</span>;
}
export function Sect({ title, children, id }: { title?: string; children: ReactNode; id?: string }) {
  return <section className="sect" id={id}>{title && <h3 className="h3">{title}</h3>}{children}</section>;
}
export function Disclaimer({ children }: { children?: ReactNode }) {
  const t = useT();
  return <p className="disclaimer">{children ?? t('v4.disclaimer')}</p>;
}
export const cmFmt = (v: number, u: 'cm' | 'in' = 'cm') => (u === 'in' ? `${Math.round((v / 2.54) * 10) / 10} in` : `${Math.round(v * 10) / 10} cm`);
