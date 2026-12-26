#!/usr/bin/env node
// Yerel proje klasorunu statik tarar (LLM yok). Kullanim: taste-scan.mjs <rootDir> [--exclude a,b] [--out dir]
import fs from 'node:fs'; import path from 'node:path';
const args = process.argv.slice(2);
const root = args.find(a => !a.startsWith('--'));
const opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
if (!root || !fs.existsSync(root)) { console.error('Kullanim: taste-scan.mjs <rootDir> [--exclude a,b] [--out dir]'); process.exit(1); }
const exclude = (opt('exclude') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const out = opt('out');
const SKIP = new Set(['node_modules', '.next', '.git', 'dist', 'build', '.vercel', '.turbo', 'coverage', 'out']);
const EXT = /\.(tsx?|jsx?|css|scss|html|liquid|vue|svelte)$/;
function walk(dir, acc = [], depth = 0) {
  if (depth > 8 || acc.length > 1500) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc, depth + 1); else if (EXT.test(e.name)) { try { if (fs.statSync(p).size < 400000) acc.push(p); } catch {} }
  }
  return acc;
}
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const bump = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
function scan(dir) {
  const files = walk(dir);
  const colors = new Map(), fonts = new Map(), libs = new Set();
  let italic = 0, numbered = 0, sections = 0, hero = null; const heroClasses = [];
  let pkg = {}; try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch {}
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const stack = [deps.next && 'next', deps.react && !deps.next && 'react', deps.vue && 'vue', deps.svelte && 'svelte', deps.astro && 'astro', deps.tailwindcss && 'tailwind',
    fs.existsSync(path.join(dir, 'sections')) && fs.existsSync(path.join(dir, 'templates')) && 'shopify'].filter(Boolean);
  for (const l of ['framer-motion', 'motion', 'gsap', 'lenis', '@studio-freight/lenis', 'three', '@react-three/fiber', 'lottie-react', 'swiper']) if (deps[l]) libs.add(l);
  for (const f of files) {
    let s; try { s = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of s.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) bump(colors, '#' + m[1].toLowerCase());
    for (const m of s.matchAll(/font-family\s*:\s*([^;}\n]+)/g)) bump(fonts, m[1].trim().split(',')[0].replace(/['"]/g, '').trim());
    for (const m of s.matchAll(/\b([A-Z][A-Za-z_]+)\s*\(\s*\{/g)) if (/next\/font/.test(s)) bump(fonts, m[1].replace(/_/g, ' '));
    for (const m of s.matchAll(/family=([A-Za-z+]+)/g)) bump(fonts, m[1].replace(/\+/g, ' '));
    italic += (s.match(/\bitalic\b|font-style\s*:\s*italic|<(em|i)[\s>]/g) || []).length;
    numbered += (s.match(/["'>]\s*0[1-9]\s*["'<]/g) || []).length;
    sections += (s.match(/<section\b/g) || []).length;
    if (!hero && /(page|index|hero)\.(tsx|jsx|html|liquid|vue|svelte)$/i.test(f)) {
      const m = s.match(/<h1([^>]*)>([\s\S]{0,400}?)<\/h1>/);
      if (m) { hero = m[2].replace(/<[^>]+>/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140); const c = m[1].match(/className=["'{`]+([^"'`}]+)/); if (c) heroClasses.push(c[1].slice(0, 120)); }
    }
  }
  const vars = new Set(); for (const f of files.filter(x => /\.css$/.test(x)).slice(0, 8)) { try { for (const m of fs.readFileSync(f, 'utf8').matchAll(/--([a-z0-9-]+)\s*:/gi)) vars.add(m[1]); } catch {} }
  return { stack, colors: top(colors, 6).map(x => x[0]), fonts: top(fonts, 4).map(x => x[0]), italicHits: italic, numberedMarkers: numbered, sections, heroH1: hero, heroClasses, motionLibs: [...libs], cssVars: [...vars].slice(0, 12), files: files.length };
}
const projects = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && !exclude.includes(e.name.toLowerCase())).map(e => e.name).sort();
const result = {};
for (const n of projects) { try { result[n] = scan(path.join(root, n)); } catch (e) { result[n] = { error: String(e.message || e) }; } }
if (out) { fs.mkdirSync(out, { recursive: true }); for (const [n, r] of Object.entries(result)) fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(r, null, 1)); }
console.log('proje | stack | renkler | fontlar | italic | 01/02 | section | h1');
for (const [n, r] of Object.entries(result)) console.log(r.error ? `${n} | HATA ${r.error}` : `${n} | ${r.stack.join('+') || '?'} | ${r.colors.slice(0, 4).join(' ')} | ${r.fonts.slice(0, 3).join(', ')} | ${r.italicHits} | ${r.numberedMarkers} | ${r.sections} | ${r.heroH1 || '-'}`);
console.log(`\n${projects.length} proje, haric: ${exclude.join(',') || '-'}`);
