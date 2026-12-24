import { useApp } from '@/store/app';
import { useUi } from '@/store/ui';

/** Navigate to a feature and pulse it, so Help can point instead of describe. */
export function showMe(push: (p: string) => void, path: string, selector?: string, before?: () => void) {
  before?.();
  push(path);
  if (!selector) return;
  let tries = 0;
  const find = () => {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('hl-pulse'); setTimeout(() => el.classList.remove('hl-pulse'), 3800); }
    else if (tries++ < 25) setTimeout(find, 200);
  };
  setTimeout(find, 350);
}
export const openStage = (mode: '3d' | '2d') => useApp.getState().setView(mode);
export const closeCompare = () => useUi.getState().setCompare(false);
