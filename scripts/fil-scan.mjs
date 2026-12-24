// Finds visible English in the Filipino interface: lists text nodes containing common English function words. User-entered names are expected to remain.
import { chromium } from '@playwright/test';
const base = process.env.BASE || 'http://127.0.0.1:3201';
const EN = /\b(the|and|with|your|you|for|is|are|this|that|not|from|has|have|will|what|when|can|need|needs|about|more|show|hide|add|edit|remove|open|close|room|door|bed|table|route|wheelchair|doorway|home|family|review|activity|nobody|someone|confirmed|available|unavailable|request|measure|model|only)\b/i;
const SCREENS = [['/start', 'reyes'], ['/', 'reyes'], ['/profile', 'reyes'], ['/home', 'santos', 'room'], ['/rehearse', 'reyes', 'run'], ['/rehearse', 'santos', 'run'], ['/plan', 'santos'], ['/day', 'delacruz'], ['/care', 'delacruz'], ['/review', 'reyes'], ['/rehearse', 'reyes', 'lite'], ['/settings', 'reyes']];
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [path, hh, mode] of SCREENS) {
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await c.addInitScript(([hh, mode]) => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('habitara:v1:prefs', JSON.stringify({ introSeen: true, quality: 'high', lang: 'fil', lite: mode === 'lite' })); localStorage.setItem('habitara:v1:index', JSON.stringify({ ids: ['reyes', 'santos', 'delacruz'], active: hh, entered: true })); } }, [hh, mode]);
  const p = await c.newPage(); await p.goto(base + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  if (mode === 'run') { const bt = p.getByTestId('run-route'); if (await bt.count()) { await bt.click(); await p.waitForTimeout(15000); } }
  if (mode === 'room') { const r = p.locator('.hm-chip').first(); if (await r.count()) await r.click(); await p.waitForTimeout(1200); }
  // 3D labels are DOM too; include everything visible and aria-labels/titles
  const found = await p.evaluate((src) => {
    const re = new RegExp(src, 'i'); const out = new Set();
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const el = n.parentElement; if (!el || /SCRIPT|STYLE|OPTION/.test(el.tagName) || el.closest('nextjs-portal,[data-nextjs-toast]') || !vis(el)) continue; const t = n.textContent.trim(); if (t.length > 2 && re.test(t)) out.add('T: ' + t.slice(0, 90)); }
    document.querySelectorAll('[aria-label],[title]').forEach((el) => { for (const a of ['aria-label', 'title']) { const t = el.getAttribute(a); if (t && t.length > 2 && re.test(t) && !el.closest('nextjs-portal')) out.add('A: ' + t.slice(0, 90)); } });
    return [...out];
  }, EN.source);
  console.log(`== ${path} ${hh} ${mode || ''}\n` + found.slice(0, 40).join('\n'));
  await c.close();
}
await b.close();
