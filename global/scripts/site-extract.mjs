#!/usr/bin/env node
// Mevcut bir canli siteyi (musterinin eski sitesi) cikarir: sayfalar, metinler, gorseller, iletisim, nav, marka. LLM yok.
// Kullanim: node site-extract.mjs <url> [--out .pipeline/source] [--max 15] [--assets] [--no-shots]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const argv = process.argv.slice(2);
const url0 = argv.find((a) => /^https?:\/\//i.test(a));
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
if (!url0) { console.error('Kullanim: node site-extract.mjs <url> [--out dir] [--max 15] [--assets] [--no-shots]'); process.exit(1); }
const out = opt('out', '.pipeline/source');
const MAX = Number(opt('max', 15));
const wantAssets = argv.includes('--assets');
const wantShots = !argv.includes('--no-shots');
let pw = null;
for (const base of [import.meta.url, path.join(process.cwd(), 'package.json')]) { try { pw = createRequire(base)('playwright'); break; } catch {} }
if (!pw) { console.error('playwright bulunamadi. Bir kez: cd ~/.claude/pipeline-scripts && npm init -y && npm i playwright && npx playwright install chromium'); process.exit(2); }

const origin = new URL(url0).origin;
const host = (h) => h.replace(/^www\./, '');
const sameSite = (u) => { try { return host(new URL(u).host) === host(new URL(origin).host); } catch { return false; } };
const SKIP = /\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|mp3|ico|css|js|xml|json)(\?|$)|\/(wp-admin|wp-json|feed|cart|checkout|login|my-account|tag|author)(\/|$)|\?(replytocom|add-to-cart)/i;
const norm = (u) => { try { const x = new URL(u, origin); x.hash = ''; if (!sameSite(x.href)) return null; let p = x.pathname.replace(/\/+$/, '') || '/'; if (SKIP.test(p + x.search)) return null; return origin + p + (/[?&](p|page_id|id)=/.test(x.search) ? x.search : ''); } catch { return null; } };
const slugOf = (u) => { const p = new URL(u).pathname.replace(/^\/+|\/+$/g, ''); return p ? p.replace(/[^\w-]+/g, '-') : 'home'; };
fs.mkdirSync(path.join(out, 'shots'), { recursive: true });
if (wantAssets) fs.mkdirSync(path.join(out, 'assets'), { recursive: true });

const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sitemapUrls() {
  const found = [];
  for (const p of ['/sitemap.xml', '/sitemap_index.xml', '/wp-sitemap.xml']) {
    try {
      const r = await ctx.request.get(origin + p, { timeout: 15000 });
      if (!r.ok()) continue;
      const xml = await r.text();
      const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
      for (const l of locs) {
        if (/\.xml(\?|$)/i.test(l)) {
          try { const r2 = await ctx.request.get(l, { timeout: 15000 }); if (r2.ok()) for (const m of (await r2.text()).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) found.push(m[1]); } catch {}
        } else found.push(l);
      }
      if (found.length) break;
    } catch {}
  }
  return found;
}

const EXTRACT = () => {
  const abs = (u) => { try { return new URL(u, location.href).href; } catch { return null; } };
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const inChrome = (el) => el.closest('header, footer, nav, script, style, noscript, [role=navigation], [role=banner], [role=contentinfo]');
  const headings = [...document.querySelectorAll('h1,h2,h3')].filter((h) => !h.closest('nav')).map((h) => ({ l: h.tagName.toLowerCase(), t: clean(h.innerText) })).filter((h) => h.t).slice(0, 40);
  const seen = new Set(); const text = [];
  for (const el of document.querySelectorAll('main p, main li, main h1, main h2, main h3, main h4, main blockquote, main td, article p, article li, body p, body li, body h2, body h3, body blockquote')) {
    if (inChrome(el) || !vis(el)) continue;
    const t = clean(el.innerText); if (t.length < 3 || seen.has(t)) continue;
    seen.add(t); text.push(t);
    if (text.join('').length > 9000) break;
  }
  const imgs = [];
  for (const im of document.querySelectorAll('img')) {
    const src = abs(im.currentSrc || im.src || im.getAttribute('data-src') || ''); if (!src || src.startsWith('data:')) continue;
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (w && w < 60 && h < 60) continue;
    const inHeader = !!im.closest('header, [role=banner]');
    imgs.push({ src, alt: clean(im.alt || ''), w, h, header: inHeader, logo: /logo/i.test(im.className + ' ' + im.alt + ' ' + src) || (inHeader && !!im.closest('a[href="/"], a[href$="' + location.origin + '/"]')) });
  }
  const forms = [...document.querySelectorAll('form')].filter((f) => !/search|arama/i.test(f.className + f.id + (f.getAttribute('role') || ''))).map((f) => ({
    action: f.getAttribute('action') || '', method: (f.method || 'get').toLowerCase(),
    fields: [...f.querySelectorAll('input,textarea,select')].filter((i) => !['hidden', 'submit', 'button'].includes(i.type)).map((i) => ({ name: i.name || i.id || '', type: i.type || i.tagName.toLowerCase(), label: clean((i.labels && i.labels[0] && i.labels[0].innerText) || i.placeholder || i.getAttribute('aria-label') || '') })).slice(0, 15),
  })).filter((f) => f.fields.length);
  const links = [...document.querySelectorAll('a[href]')].map((a) => ({ t: clean(a.innerText), h: abs(a.getAttribute('href')), nav: !!a.closest('nav, header'), foot: !!a.closest('footer') })).filter((l) => l.h);
  const jsonld = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { const j = JSON.parse(s.textContent); for (const o of [].concat(j['@graph'] || j)) if (o && o['@type']) jsonld.push({ type: o['@type'], name: o.name, telephone: o.telephone, email: o.email, address: o.address && (o.address.streetAddress ? [o.address.streetAddress, o.address.addressLocality].filter(Boolean).join(', ') : o.address), openingHours: o.openingHours || o.openingHoursSpecification }); } catch {} }
  const meta = (n) => (document.querySelector(`meta[name="${n}"], meta[property="${n}"]`) || {}).content || '';
  return { title: document.title, metaDescription: meta('description'), ogImage: meta('og:image'), canonical: (document.querySelector('link[rel=canonical]') || {}).href || '', lang: document.documentElement.lang || '', headings, text, images: imgs.slice(0, 60), forms, links, jsonld: jsonld.slice(0, 6) };
};

async function fetchPage(u) {
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(u, { waitUntil: 'load', timeout: 35000 });
    await page.waitForTimeout(700);
    for (let i = 0; i < 4; i++) { await page.evaluate(() => window.scrollBy(0, window.innerHeight)); await page.waitForTimeout(150); }
    await page.evaluate(() => window.scrollTo(0, 0));
    const data = await page.evaluate(EXTRACT);
    data.status = resp ? resp.status() : 0;
    data.finalUrl = page.url();
    return { page, data };
  } catch (e) { await page.close(); return { error: String(e.message).split('\n')[0] }; }
}

const queue = []; const seenU = new Set(); const pages = []; const skipped = []; const allLinks = []; let home = null; let brand = {};
const push = (u) => { const n = norm(u); if (n && !seenU.has(n)) { seenU.add(n); queue.push(n); } };
push(origin + '/');
for (const u of await sitemapUrls()) if (queue.length < MAX * 3) push(u);

let shotCount = 0;
while (queue.length && pages.length < MAX) {
  const u = queue.shift();
  const r = await fetchPage(u);
  if (r.error) { skipped.push({ url: u, reason: r.error }); continue; }
  const { page, data } = r;
  if (data.status >= 400) { skipped.push({ url: u, reason: 'HTTP ' + data.status }); await page.close(); continue; }
  const slug = slugOf(u);
  const rec = { url: u, path: new URL(u).pathname || '/', slug, status: data.status, title: data.title, metaDescription: data.metaDescription, canonical: data.canonical, headings: data.headings, text: data.text, images: data.images, forms: data.forms, jsonld: data.jsonld };
  pages.push(rec);
  for (const l of data.links) { allLinks.push(l); }
  if (!home) {
    home = rec; brand.lang = data.lang; brand.ogImage = data.ogImage;
    brand.logo = (data.images.find((i) => i.logo) || data.images.find((i) => i.header) || {}).src || null;
    brand.style = await page.evaluate(() => {
      const hex = (c) => { const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/); if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return null; return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join(''); };
      const col = {}, fonts = {};
      for (const el of [...document.querySelectorAll('body *')].slice(0, 2500)) { const cs = getComputedStyle(el); if (!el.offsetParent && cs.position !== 'fixed') continue; for (const c of [hex(cs.backgroundColor), hex(cs.color)]) if (c) col[c] = (col[c] || 0) + 1; const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(); fonts[f] = (fonts[f] || 0) + 1; }
      const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
      return { colors: top(col, 8), fonts: top(fonts, 3) };
    });
  }
  if (wantShots && shotCount < 4) {
    try {
      await page.screenshot({ path: path.join(out, 'shots', `old-${slug}-desktop.jpg`), type: 'jpeg', quality: 50 });
      if (shotCount === 0) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, 'shots', 'old-home-mobile.jpg'), type: 'jpeg', quality: 50 }); }
      shotCount++;
    } catch {}
  }
  await page.close();
  if (queue.length < MAX * 3) { const navFirst = data.links.filter((l) => l.nav).concat(data.links.filter((l) => !l.nav)); for (const l of navFirst) push(l.h); }
  await sleep(250);
}
await browser.close();

// iletisim ve nav
const uniq = (a) => [...new Set(a.filter(Boolean))];
const tel = uniq(allLinks.filter((l) => /^tel:/i.test(l.h)).map((l) => decodeURIComponent(l.h.replace(/^tel:/i, '')).trim()));
const mail = uniq(allLinks.filter((l) => /^mailto:/i.test(l.h)).map((l) => l.h.replace(/^mailto:/i, '').split('?')[0].trim()));
const social = uniq(allLinks.filter((l) => /(instagram|facebook|twitter|x\.com|linkedin|youtube|tiktok|wa\.me|whatsapp)/i.test(l.h)).map((l) => l.h));
const maps = uniq(allLinks.filter((l) => /(google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo\.gl|maps\.google)/i.test(l.h)).map((l) => l.h));
const ld = pages.flatMap((p) => p.jsonld);
const nav = []; const seenNav = new Set();
for (const l of allLinks.filter((x) => x.nav && x.t)) { const n = norm(l.h); if (n && !seenNav.has(n)) { seenNav.add(n); nav.push({ text: l.t, path: new URL(n).pathname }); } }
const footer = []; const seenF = new Set();
for (const l of allLinks.filter((x) => x.foot && x.t)) { const n = norm(l.h); if (n && !seenF.has(n)) { seenF.add(n); footer.push({ text: l.t, path: new URL(n).pathname }); } }
const contact = { phones: tel, emails: mail, addresses: uniq(ld.map((o) => typeof o.address === 'string' ? o.address : null)), hours: uniq(ld.map((o) => o.openingHours ? JSON.stringify(o.openingHours) : null)), socials: social, maps };

// gorseller
let assetCount = 0;
if (wantAssets) {
  const b2 = await pw.chromium.launch(); const c2 = await b2.newContext();
  const seenImg = new Set();
  for (const p of pages) for (const im of p.images) {
    if (assetCount >= 40 || seenImg.has(im.src)) { if (seenImg.has(im.src)) im.local = (pages.flatMap((x) => x.images).find((y) => y.src === im.src && y.local) || {}).local; continue; }
    seenImg.add(im.src);
    try {
      const r = await c2.request.get(im.src, { timeout: 20000 }); if (!r.ok()) continue;
      const body = await r.body(); if (body.length > 3 * 1024 * 1024 || body.length < 100) continue;
      const ext = (new URL(im.src).pathname.match(/\.(jpe?g|png|webp|gif|svg|avif)$/i) || [null, ((r.headers()['content-type'] || '').split('/')[1] || 'bin').split(';')[0]])[1].toLowerCase();
      const name = `${p.slug}-${String(++assetCount).padStart(2, '0')}.${ext}`.replace('--', '-');
      fs.writeFileSync(path.join(out, 'assets', name), body); im.local = 'assets/' + name;
    } catch {}
  }
  await b2.close();
}

const content = { source: origin, fetchedAt: new Date().toISOString(), brand, contact, nav, footer, pages, skipped };
fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify(content, null, 1));
fs.writeFileSync(path.join(out, 'sitemap.txt'), pages.map((p) => p.path).join('\n') + '\n');
const words = (p) => p.text.join(' ').split(/\s+/).filter(Boolean).length;
const md = [`# Eski site envanteri: ${origin}`, `Cekildi: ${content.fetchedAt.slice(0, 10)} | ${pages.length} sayfa | dil: ${brand.lang || '?'} | logo: ${brand.logo || 'bulunamadi'}`,
  `Renkler: ${(brand.style?.colors || []).join(' ')} | Fontlar: ${(brand.style?.fonts || []).join(', ')}`,
  `Iletisim: tel ${tel.join(', ') || '-'} | e-posta ${mail.join(', ') || '-'} | adres ${contact.addresses.join('; ') || '-'} | sosyal ${social.length} | harita ${maps.length}`,
  `Nav: ${nav.map((n) => n.text + ' ' + n.path).join(' | ')}`, ''];
for (const p of pages) md.push(`## ${p.path}  (${p.title})`, `meta: ${p.metaDescription || '-'}`, `basliklar: ${p.headings.slice(0, 8).map((h) => h.l + ':' + h.t).join(' | ')}`, `${words(p)} kelime, ${p.images.length} gorsel, ${p.forms.length} form`, `ozet: ${p.text.join(' ').slice(0, 350)}`, '');
if (skipped.length) md.push('## Atlananlar', ...skipped.map((s) => `- ${s.url}: ${s.reason}`));
fs.writeFileSync(path.join(out, 'content.md'), md.join('\n') + '\n');
// varsayilan keep-map: hepsi keep, anahtar cumleler zorunlu
const keep = { version: 1, source: origin, pages: pages.map((p) => ({ old: p.path, new: p.path, action: 'keep', title: p.title, mustContain: p.text.filter((t) => t.length >= 40).slice(0, 3).map((t) => t.slice(0, 60)) })), contact: { phones: tel, emails: mail }, locked: { logo: null, colors: null, urls: null } };
fs.writeFileSync(path.join(out, 'keep-map.json'), JSON.stringify(keep, null, 1));

console.log('yol | baslik | kelime | gorsel | form');
for (const p of pages) console.log(`${p.path} | ${p.title.slice(0, 50)} | ${words(p)} | ${p.images.length} | ${p.forms.length}`);
console.log(`\n${pages.length} sayfa, ${assetCount} gorsel indirildi, ${skipped.length} atlandi. Logo: ${brand.logo ? 'var' : 'yok'}. Tel: ${tel.length}, e-posta: ${mail.length}.`);
console.log(`Cikti: ${out}/content.json, content.md, keep-map.json, sitemap.txt, shots/` + (wantAssets ? ', assets/' : ''));
