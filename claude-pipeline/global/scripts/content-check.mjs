#!/usr/bin/env node
// Yenilenen sitede eski icerigin korundugunu kontrol eder (LLM yok).
// Kullanim: node content-check.mjs --url <base> [--map .pipeline/source/keep-map.json]
import fs from 'node:fs';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const base = opt('url'); const mapFile = opt('map', '.pipeline/source/keep-map.json');
if (!base || !fs.existsSync(mapFile)) { console.log('content-check: SKIP (url ya da keep-map yok)'); process.exit(0); }
const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
const dec = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const flat = (s) => dec(s).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '');
const strip = (h) => h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
const get = async (p, o = {}) => { try { return await fetch(new URL(p, base), { redirect: 'manual', ...o }); } catch (e) { return { status: 0, text: async () => '', headers: new Map() }; } };
const fails = []; let checked = 0; let allText = ''; let rawAll = '';
for (const p of map.pages || []) {
  if (p.action === 'drop') continue;
  const r = await get(p.new || p.old); checked++;
  if (r.status >= 400 || r.status === 0) { fails.push(`${p.new || p.old}: HTTP ${r.status || 'yok'} (sayfa acilmiyor)`); continue; }
  const html = r.status >= 300 ? '' : await r.text(); const f = flat(strip(html)); allText += f; rawAll += flat(html);
  if (p.action === 'keep' || p.action === 'merge') for (const m of p.mustContain || []) if (!f.includes(flat(m))) fails.push(`${p.new || p.old}: eksik metin "${m.slice(0, 40)}..."`);
  if (p.old !== p.new && map.locked && map.locked.urls === true) { const o = await get(p.old); if (!(o.status >= 300 && o.status < 400)) fails.push(`${p.old}: yeni adrese yonlendirme (301/308) yok, durum ${o.status}`); }
}
const digits = (s) => s.replace(/\D+/g, '');
const siteDigits = digits(rawAll);
for (const t of (map.contact && map.contact.phones) || []) { const d = digits(t).replace(/^(90|0)/, ''); if (d.length >= 7 && !siteDigits.includes(d)) fails.push(`telefon ${t} sitede yok`); }
for (const e of (map.contact && map.contact.emails) || []) if (!rawAll.includes(flat(e))) fails.push(`e-posta ${e} sitede yok`);
console.log(fails.length ? `content-check: FAIL (${fails.length}/${checked} sayfa)\n` + fails.slice(0, 15).join('\n') : `content-check: PASS (${checked} sayfa, korunan icerik bulundu)`);
process.exit(fails.length ? 1 : 0);
