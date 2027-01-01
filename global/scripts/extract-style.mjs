#!/usr/bin/env node
// Deterministic design facts from a live URL (no LLM). Usage: node extract-style.mjs <url> [outdir]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const url = process.argv[2];
const outDir = process.argv[3] || '.';
if (!url) { console.error('Usage: node extract-style.mjs <url> [outdir]'); process.exit(1); }
let pw = null;
for (const base of [import.meta.url, path.join(process.cwd(), 'package.json')]) {
  try { pw = createRequire(base)('playwright'); break; } catch {}
}
if (!pw) { console.error('playwright not found. Run once: cd ~/.claude/pipeline-scripts && npm init -y && npm i playwright && npx playwright install chromium'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const browser = await pw.chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url, { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(900);
  const facts = await page.evaluate(() => {
    const hex = (c) => {
      const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return null;
      return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    };
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} (${v})`);
    const colors = {}, fonts = {};
    let italicEls = 0;
    for (const el of [...document.querySelectorAll('body *')].slice(0, 3000)) {
      const cs = getComputedStyle(el);
      if (!el.offsetParent && cs.position !== 'fixed') continue;
      for (const c of [hex(cs.backgroundColor), hex(cs.color)]) if (c) colors[c] = (colors[c] || 0) + 1;
      const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      fonts[f] = (fonts[f] || 0) + 1;
      if (cs.fontStyle === 'italic' && el.textContent.trim()) italicEls++;
    }
    const h1 = document.querySelector('h1');
    const hero = h1 ? {
      text: h1.innerText.replace(/\s+/g, ' ').slice(0, 120),
      h1Weight: getComputedStyle(h1).fontWeight,
      h1Family: getComputedStyle(h1).fontFamily.split(',')[0].replace(/["']/g, ''),
      parts: [...h1.querySelectorAll('*')].slice(0, 6).map((e) => {
        const cs = getComputedStyle(e);
        return { tag: e.tagName.toLowerCase(), text: e.innerText.slice(0, 40), weight: cs.fontWeight, style: cs.fontStyle, family: cs.fontFamily.split(',')[0].replace(/["']/g, '') };
      }),
    } : null;
    let numbered = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (/^\s*0[1-9]\s*[./)]?\s*$/.test(w.currentNode.nodeValue)) numbered++;
    return {
      title: document.title,
      bodyBackground: hex(getComputedStyle(document.body).backgroundColor),
      topColors: top(colors, 8), topFonts: top(fonts, 4),
      italicElements: italicEls, numberedMarkers: numbered,
      sections: document.querySelectorAll('section').length, hero,
    };
  });
  await page.screenshot({ path: path.join(outDir, 'hero.jpg'), type: 'jpeg', quality: 55 });
  await page.screenshot({ path: path.join(outDir, 'full.jpg'), type: 'jpeg', quality: 45, fullPage: true });
  console.log(JSON.stringify({ url, ...facts }, null, 2));
} finally { await browser.close(); }
