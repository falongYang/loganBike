import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:5179', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4500);
const res = await page.evaluate(() => {
  const pick = (sel) => [...document.querySelectorAll(sel)].slice(0, 4).map((el) => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { sel, w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), cssW: cs.width, minW: cs.minWidth, box: cs.boxSizing, overflowX: cs.overflowX };
  });
  const bodyKids = [...document.body.children].map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), id: el.id, cls: String(el.className).slice(0, 30), w: Math.round(r.width), right: Math.round(r.right), sw: el.scrollWidth }; });
  return {
    bodyKids,
    picks: [
      ...pick('.page'), ...pick('uni-page-body > uni-view'), ...pick('.stage'), ...pick('.stage canvas'), ...pick('canvas'),
      ...pick('.panel'), ...pick('uni-scroll-view'), ...pick('.uni-scroll-view'), ...pick('.uni-scroll-view-content'),
      ...pick('.summary-card'), ...pick('.attr-row'), ...pick('.option-grid'), ...pick('.geo-table')
    ]
  };
});
for (const k of res.bodyKids) console.log('BODY', JSON.stringify(k));
for (const p of res.picks) console.log(JSON.stringify(p));
await browser.close();
