#!/usr/bin/env node
// Zero-LLM taste lint. Flags: --changed (git-changed files only, palette rules skipped), --save-baseline (record current hits as pre-existing).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const taste = process.env.TASTE_DIR || path.join(process.env.CLAUDE_HOME || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'taste');
const SKIP = new Set(['node_modules', '.next', '.git', '.pipeline', 'dist', 'build', 'out', '.vercel', 'coverage', '.turbo']);
const EXT = new Set(['.tsx', '.jsx', '.ts', '.js', '.mjs', '.css', '.scss', '.sass', '.liquid', '.html', '.mdx', '.vue', '.svelte']);
const changedMode = process.argv.includes('--changed');
const saveBaseline = process.argv.includes('--save-baseline');
const baselineFile = path.join(root, '.pipeline', 'lint-baseline.json');

let changedSet = null;
let note = '';
if (changedMode) {
  const git = (a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  const inRepo = git(['rev-parse', '--is-inside-work-tree']);
  if (inRepo.status === 0) {
    const a = git(['diff', '--name-only', '--relative', 'HEAD']);
    const b = git(['ls-files', '-o', '--exclude-standard']);
    changedSet = new Set([...(a.stdout || '').split('\n'), ...(b.stdout || '').split('\n')].filter(Boolean).map((f) => path.resolve(root, f)));
    note = ', changed files only';
  } else {
    note = ', NO GIT: scanned everything';
  }
}

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (EXT.has(path.extname(e.name)) && !e.name.includes('.min.') && (!changedSet || changedSet.has(path.resolve(p)))) files.push(p);
  }
})(root);

const rules = [
  ['ITALIC', /(?<![\w-])italic(?![\w-])|<(?:em|i)[\s>]/i],
  ['NUMBERED-MARKER', />\s*0[1-9]\s*[<.\/)]|["'`]0[1-9]["'`]|padStart\(\s*2\s*,\s*["']0["']\s*\)/],
];
const hexRe = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const norm = (h) => { h = h.toLowerCase(); return h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h; };
const hsl = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s, l };
};

let baseline = new Set();
try { baseline = new Set(JSON.parse(fs.readFileSync(baselineFile, 'utf8'))); } catch {}

const hits = [], keys = [], warns = [], palette = new Set();
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  for (const m of text.matchAll(hexRe)) palette.add(norm(m[0]));
  text.split('\n').forEach((ln, i) => {
    if (ln.length > 1000) return;
    for (const [id, re] of rules) {
      if (!re.test(ln)) continue;
      const rel = path.relative(root, f).replaceAll('\\', '/');
      const key = `${id}|${rel}|${ln.trim().slice(0, 120)}`;
      keys.push(key);
      if (baseline.has(key)) continue;
      hits.push(`${id} ${rel}:${i + 1}  ${ln.trim().slice(0, 80)}`);
    }
  });
}

if (saveBaseline) {
  fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
  fs.writeFileSync(baselineFile, JSON.stringify([...new Set(keys)], null, 1));
  console.log(`design-lint: baseline saved (${new Set(keys).size} pre-existing hits, ${files.length} files)`);
  process.exit(0);
}

const colors = [...palette].map((hex) => ({ hex, ...hsl(hex) }));
if (!changedMode) {
  const dark = colors.filter((c) => c.l < 0.12);
  const red = colors.filter((c) => (c.h <= 12 || c.h >= 348) && c.s >= 0.6 && c.l >= 0.25 && c.l <= 0.62);
  if (dark.length && red.length) warns.push(`BLACK-RED palette? ${[...dark, ...red].map((c) => c.hex).slice(0, 6).join(' ')} (WARN only: red may be an error state, the critic decides)`);
  const usedFile = path.join(taste, 'used-directions.md');
  if (fs.existsSync(usedFile)) {
    const me = path.basename(root).toLowerCase();
    const used = new Set();
    for (const sec of fs.readFileSync(usedFile, 'utf8').split(/^## /m).slice(1)) {
      if (sec.split('\n')[0].trim().toLowerCase().replace(/^\(onceki isler\)\s*/, '') === me) continue;
      for (const m of sec.matchAll(hexRe)) { const h = norm(m[0]); if (hsl(h).s >= 0.1) used.add(h); }
    }
    const shared = colors.filter((c) => c.s >= 0.1 && used.has(c.hex)).map((c) => c.hex);
    if (shared.length >= 4) warns.push(`PALETTE-SIMILAR ${shared.slice(0, 6).join(' ')} also in an earlier project (WARN only: similar vibe is fine, the critic fails it only if layout and copy are cloned too)`);
  }
}

const MAX = 25;
const out = [];
if (hits.length) out.push(`design-lint: FAIL (${hits.length})`, ...hits.slice(0, MAX), hits.length > MAX ? `... +${hits.length - MAX} more` : '');
else out.push(`design-lint: PASS (${files.length} files scanned${note}${baseline.size ? `, ${baseline.size} pre-existing hits ignored` : ''})`);
out.push(...warns.map((w) => `WARN ${w}`));
console.log(out.filter(Boolean).join('\n'));
process.exit(hits.length ? 1 : 0);
