import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/loganyang/teleagent/work/loganBike/node_modules/playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:5179', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4500);
const res = await page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const out = { vw, docScrollW: document.documentElement.scrollWidth, bodyScrollW: document.body.scrollWidth, clipped: [] };
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
      out.clipped.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), text: (el.textContent || '').trim().slice(0, 24), left: Math.round(r.left), right: Math.round(r.right) });
      if (out.clipped.length > 25) break;
    }
  }
  const rows = [...document.querySelectorAll('.attr-row')].map(r => ({ text: r.textContent.trim().slice(0, 40), w: Math.round(r.getBoundingClientRect().width), sw: r.scrollWidth, right: Math.round(r.getBoundingClientRect().right) }));
  const d = document.querySelector('.attr-delta');
  const dStyle = d ? getComputedStyle(d) : null;
  return { ...out, rows, delta: d ? { w: Math.round(d.getBoundingClientRect().width), right: Math.round(d.getBoundingClientRect().right), color: dStyle.color, overflow: dStyle.overflow } : null };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
