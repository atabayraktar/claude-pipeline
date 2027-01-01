#!/usr/bin/env node
// Deterministic repo scan for an existing project. Writes .pipeline/scan.md (compact, no LLM).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const out = path.join(root, '.pipeline');
fs.mkdirSync(out, { recursive: true });
const SKIP = new Set(['node_modules', '.next', '.git', '.pipeline', 'dist', 'build', 'out', '.vercel', 'coverage', '.turbo', '.cache']);
const exists = (p) => fs.existsSync(path.join(root, p));
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else files.push(path.relative(root, p).replaceAll('\\', '/'));
  }
})(root);

let pkg = {};
try { pkg = JSON.parse(read('package.json') || '{}'); } catch {}
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const isShopify = exists('layout') && exists('sections') && exists('templates');
const stack = [];
if (deps.next) stack.push(`next ${deps.next}`);
if (deps.react) stack.push(`react ${deps.react}`);
if (deps.tailwindcss) stack.push(`tailwind ${deps.tailwindcss}`);
if (deps.typescript) stack.push('typescript');
for (const k of ['redux', '@reduxjs/toolkit', 'firebase', 'sass', 'framer-motion', 'gsap']) if (deps[k]) stack.push(k);
if (isShopify) stack.push('shopify-theme');
const router = exists('app') || exists('src/app') ? 'app-router' : exists('pages') || exists('src/pages') ? 'pages-router' : 'none';

const routes = files.filter((f) => /(^|\/)(app|pages)\/.*(page|index)\.(tsx|jsx|ts|js|mdx)$/.test(f)).slice(0, 60);
const loc = (f) => read(f).split('\n').length;
const comps = files.filter((f) => /\.(tsx|jsx|liquid|vue|svelte)$/.test(f) && !/(^|\/)(app|pages)\/.*(page|layout)\./.test(f)).map((f) => [f, loc(f)]).sort((a, b) => b[1] - a[1]);
const big = comps.filter((c) => c[1] > 250).slice(0, 8);

const tw = ['tailwind.config.ts', 'tailwind.config.js', 'tailwind.config.mjs'].find(exists);
const hexes = (s) => [...new Set((s.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).map((h) => h.toLowerCase()))];
const cssFiles = files.filter((f) => /\.(css|scss)$/.test(f) && !f.includes('.min.')).slice(0, 12);
const tokens = [];
for (const f of [tw, ...cssFiles].filter(Boolean)) {
  const t = read(f);
  const vars = [...t.matchAll(/--[\w-]+\s*:\s*[^;\n]+/g)].slice(0, 20).map((m) => m[0].trim());
  if (vars.length) tokens.push(`${f}: ${vars.join(' | ')}`);
}
const twColors = tw ? hexes(read(tw)).slice(0, 14) : [];
const fontHits = [...new Set(files.filter((f) => /(layout|_app|_document)\.(tsx|jsx|js)$/.test(f)).flatMap((f) => [...read(f).matchAll(/\b([A-Z][A-Za-z_]+)\(\s*\{/g)].map((m) => m[1]).filter((n) => /^[A-Z]/.test(n) && !['Component', 'Object'].includes(n))))].slice(0, 8);

const git = (a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' }).stdout || '';
const isGit = exists('.git');
const L = [];
L.push('# Scan (deterministic)');
L.push(`- stack: ${stack.join(', ') || 'unknown'} | router: ${router}`);
L.push(`- scripts: ${Object.keys(pkg.scripts || {}).join(', ') || 'none'}`);
L.push(`- files: ${files.length} | components: ${comps.length} | routes: ${routes.length}`);
L.push('', '## Routes', ...routes.map((r) => `- ${r}`));
L.push('', '## Largest components', ...big.map(([f, n]) => `- ${f} (${n} lines)`));
L.push('', '## Design tokens', `- tailwind colors: ${twColors.join(' ') || 'n/a'}`, `- next/font candidates: ${fontHits.join(', ') || 'n/a'}`, ...tokens.map((t) => `- ${t.slice(0, 300)}`));
const top = {};
for (const f of files) { const d = f.split('/').slice(0, 2).join('/'); top[d] = (top[d] || 0) + 1; }
L.push('', '## Folder weight', ...Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([d, n]) => `- ${d}: ${n}`));
if (isGit) {
  L.push('', '## Recent commits', ...git(['log', '--oneline', '-10']).trim().split('\n').map((l) => `- ${l}`));
  L.push('', `## Working tree`, git(['status', '--short']).trim().split('\n').slice(0, 15).join('\n') || 'clean');
}
fs.writeFileSync(path.join(out, 'scan.md'), L.join('\n') + '\n');
console.log(L.slice(0, 12).join('\n') + `\n... written to .pipeline/scan.md (${L.length} lines)`);
