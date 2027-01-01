#!/usr/bin/env node
// Deterministic SEO/GEO check on a running site. Usage: node seo-check.mjs --url http://localhost:3000 --paths /,/blog
// Generic by default. Project-specific needs go in <cwd>/.pipeline/seo.json (all optional):
//   { "locales": ["tr","en","de"],            // required hreflang set (default: whatever the page declares; only x-default + reciprocity enforced)
//     "homeTypes": ["WebSite"],               // JSON-LD @types required on the home page (default ["WebSite"])
//     "innerTypes": ["BreadcrumbList"],       // required on inner pages (default ["BreadcrumbList"])
//     "innerAnyOf": ["BlogPosting","MedicalProcedure"], // inner pages need at least one of these (default none)
//     "exempt": ["/blog","/hizmetler"] }      // inner paths (without locale prefix) exempt from inner type checks
import fs from 'node:fs';
import nodePath from 'node:path';
const cfgFile = nodePath.join(process.cwd(), '.pipeline', 'seo.json');
const cfg = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {};
const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const base = (arg('--url') || 'http://localhost:3000').replace(/\/$/, '');
const paths = (arg('--paths') || '/').split(',').map((p) => p.trim().replace(/^[A-Za-z]:\/.*?\/Git(?=\/)/i, '')).filter(Boolean).map((p) => (p.startsWith('/') ? p : '/' + p));
const fails = [];
const fail = (where, msg) => fails.push(`${where}: ${msg}`);
const get = async (p) => { const r = await fetch(new URL(p, base)); return { status: r.status, text: await r.text() }; };
const attr = (tag, n) => tag.match(new RegExp(`${n}\\s*=\\s*"([^"]*)"`, 'i'))?.[1];
const metas = (html) => [...html.matchAll(/<meta\s[^>]*>/gi)].map((m) => m[0]);
const metaVal = (html, key) => { const m = metas(html).find((t) => attr(t, 'name') === key || attr(t, 'property') === key); return m ? attr(m, 'content') : undefined; };
const links = (html) => [...html.matchAll(/<link\s[^>]*>/gi)].map((m) => m[0]);
const path = (u) => { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } };
const types = (v) => (Array.isArray(v['@type']) ? v['@type'] : [v['@type']]);

async function page(p) {
  const { status, text: html } = await get(p);
  if (status !== 200) return fail(p, `status ${status}`);
  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || '';
  if (title.length < 20 || title.length > 70) fail(p, `title length ${title.length} (20-70): "${title}"`);
  const desc = metaVal(html, 'description') || '';
  if (desc.length < 70 || desc.length > 175) fail(p, `description length ${desc.length} (70-175)`);
  if (/noindex/i.test(metaVal(html, 'robots') || '')) fail(p, 'noindex');
  if (!/<html[^>]*\slang="[a-z]{2}/i.test(html)) fail(p, 'html lang missing');
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  if (h1 !== 1) fail(p, `${h1} h1 elements`);
  const lk = links(html);
  const canon = lk.find((t) => attr(t, 'rel') === 'canonical');
  if (!canon) fail(p, 'canonical missing'); else if (path(attr(canon, 'href')) !== p.split('?')[0] && p !== '/') fail(p, `canonical ${attr(canon, 'href')} != self`);
  const alts = lk.filter((t) => attr(t, 'rel') === 'alternate' && attr(t, 'hreflang'));
  const langs = alts.map((t) => attr(t, 'hreflang'));
  if (alts.length || cfg.locales) for (const l of [...(cfg.locales || []), 'x-default']) if (!langs.includes(l)) fail(p, `hreflang ${l} missing`);
  for (const a of alts) { // reciprocity: every alternate must list the current page back
    const target = path(attr(a, 'href'));
    const back = (await get(target)).text;
    const ok = links(back).some((t) => attr(t, 'rel') === 'alternate' && attr(t, 'hreflang') && path(attr(t, 'href')) === (canon ? path(attr(canon, 'href')) : p));
    if (!ok) fail(p, `hreflang ${attr(a, 'hreflang')} -> ${target} does not link back`);
  }
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card']) if (!metaVal(html, k)) fail(p, `${k} missing`);
  for (const m of html.matchAll(/<img\s[^>]*>/gi)) if (attr(m[0], 'alt') === undefined) fail(p, `img without alt: ${(attr(m[0], 'src') || '').slice(0, 60)}`);
  for (const m of html.matchAll(/<a\s[^>]*>([\s\S]*?)<\/a>/gi)) {
    const txt = m[1].replace(/<[^>]*>/g, '').trim();
    if (/^(click here|here|more|read more|tıklayın|buraya)$/i.test(txt)) fail(p, `non-descriptive link text "${txt}"`);
  }
  const ld = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1]); ld.push(...(Array.isArray(j) ? j : [j])); } catch (e) { fail(p, `JSON-LD does not parse: ${e.message}`); }
  }
  const have = new Set(ld.flatMap(types));
  const rel = p.replace(/^\/[a-z]{2}(-[A-Za-z]{2})?(?=\/|$)/, '') || '/';
  const exempt = rel !== '/' && (cfg.exempt || []).includes(rel);
  const need = rel === '/' ? (cfg.homeTypes || ['WebSite']) : exempt ? [] : (cfg.innerTypes || ['BreadcrumbList']);
  for (const t of need) if (!have.has(t)) fail(p, `JSON-LD ${t} missing`);
  const anyOf = cfg.innerAnyOf || [];
  if (rel !== '/' && !exempt && anyOf.length && !anyOf.some((t) => have.has(t))) fail(p, `JSON-LD ${anyOf.join('/')} missing`);
}

for (const p of paths) await page(p);
for (const f of ['/sitemap.xml', '/robots.txt', '/llms.txt']) {
  const r = await get(f).catch(() => ({ status: 0, text: '' }));
  if (r.status !== 200 || r.text.length < 30) fail(f, `unreachable or empty (status ${r.status})`);
  if (f === '/robots.txt' && !/GPTBot/.test(r.text)) fail(f, 'AI crawlers (GPTBot) not allowed explicitly');
  if (f === '/robots.txt' && !/sitemap:/i.test(r.text)) fail(f, 'sitemap line missing');
  if (f === '/sitemap.xml' && !/hreflang/.test(r.text)) fail(f, 'no hreflang alternates');
}
console.log(fails.length ? `SEO: FAIL (${fails.length})\n- ${fails.slice(0, 25).join('\n- ')}` : `SEO: PASS (${paths.length} page(s) + sitemap/robots/llms.txt)`);
process.exit(fails.length ? 1 : 0);
