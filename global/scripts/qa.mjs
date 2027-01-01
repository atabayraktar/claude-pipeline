#!/usr/bin/env node
// Deterministic QA. Flags: --url <base> | --paths /a,/b | --changed | --no-shots | --baseline (record pre-existing failures)
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const out = path.join(root, '.pipeline');
const shotsDir = path.join(out, 'shots');
fs.mkdirSync(out, { recursive: true });

const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
const urlArg = arg('--url');
const noShots = argv.includes('--no-shots');
const changed = argv.includes('--changed');
const recordBaseline = argv.includes('--baseline');
// Git Bash (Windows) turns /about into C:/Program Files/Git/about: undo that, and accept routes without leading slash
const paths = (arg('--paths') || '/').split(',').map((p) => p.trim().replace(/^[A-Za-z]:\/.*?\/Git(?=\/)/i, '')).filter(Boolean).map((p) => (p.startsWith('/') ? p : '/' + p));
let pkg = {};
try { pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')); } catch {}
const scripts = pkg.scripts || {};
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const baselineFile = path.join(out, 'qa-baseline.json');
let known = [];
try { known = JSON.parse(fs.readFileSync(baselineFile, 'utf8')).failed || []; } catch {}

const summary = [], report = [], failedNames = [];
let failed = false;

function step(name, cmd) {
  const r = spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
  const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const ok = r.status === 0;
  const preexisting = !ok && !recordBaseline && known.includes(name);
  if (!ok) failedNames.push(name);
  if (!ok && !preexisting) failed = true;
  const label = ok ? 'PASS' : preexisting ? 'KNOWN-FAIL (pre-existing, ignored)' : 'FAIL';
  summary.push(`${name}: ${label}`);
  report.push(`## ${name}: ${label}`);
  if ((!ok && !preexisting) || name === 'design-lint') report.push('```\n' + text.split('\n').slice(-30).join('\n') + '\n```');
  return ok;
}
function skip(name, why) { summary.push(`${name}: SKIPPED (${why})`); }

const hasPkg = fs.existsSync('package.json');
const isTheme = fs.existsSync('sections') && fs.existsSync('layout');
let built = false;
if (hasPkg && !fs.existsSync('node_modules')) {
  failed = true;
  summary.push('deps: FAIL (node_modules missing, run npm ci or npm install first)');
  report.push('## deps: FAIL\nnode_modules missing.');
} else {
  if (scripts.lint) step('lint', 'npm run lint');
  if (fs.existsSync('tsconfig.json')) step('typecheck', 'npx --no-install tsc --noEmit');
  if (scripts.build) built = step('build', 'npm run build') || (!recordBaseline && known.includes('build') ? false : false);
  else if (isTheme) {
    const has = spawnSync('shopify', ['version'], { shell: true, encoding: 'utf8' }).status === 0;
    if (has) step('theme-check', 'shopify theme check'); else skip('theme-check', 'shopify CLI not installed');
  }
}
if (recordBaseline) {
  step('design-lint', `node "${path.join(here, 'design-lint.mjs')}" --save-baseline`);
} else {
  step('design-lint', `node "${path.join(here, 'design-lint.mjs')}"${changed ? ' --changed' : ''}`);
}

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

async function shots() {
  let chromium;
  for (const base of [path.join(root, 'package.json'), import.meta.url]) {
    try { chromium = createRequire(base)('playwright').chromium; break; } catch {}
  }
  if (!chromium) { skip('shots', 'run once: cd ~/.claude/pipeline-scripts && npm init -y && npm i playwright && npx playwright install chromium'); return; }
  let server = null, url = urlArg;
  if (!url) {
    if (!built || !deps.next) { skip('shots', 'no --url and no successful next build; Shopify needs --url of the theme preview'); return; }
    const port = await freePort();
    server = spawn(`npx --no-install next start -p ${port}`, { cwd: root, shell: true, stdio: 'ignore', detached: process.platform !== 'win32' });
    url = `http://localhost:${port}`;
  }
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) {
      try { const r = await fetch(url); up = r.ok || r.status < 500; } catch {}
      if (!up) await new Promise((r) => setTimeout(r, 750));
    }
    if (!up) { failed = true; summary.push(`shots: FAIL (${url} did not respond)`); return; }
    fs.mkdirSync(shotsDir, { recursive: true });
    for (const f of fs.readdirSync(shotsDir)) fs.rmSync(path.join(shotsDir, f), { force: true });
    const browser = await chromium.launch();
    const made = [];
    for (const p of paths) {
      const slug = p.replace(/^\/+|\/+$/g, '').replace(/[^\w-]+/g, '-') || 'home';
      const target = new URL(p, url).toString();
      for (const [vp, vw, vh] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
        const page = await browser.newPage({ viewport: { width: vw, height: vh } });
        await page.goto(target, { waitUntil: 'load', timeout: 45000 });
        await page.waitForTimeout(900);
        const total = await page.evaluate(() => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight));
        const n = Math.max(1, Math.min(3, Math.ceil(total / vh)));
        for (let i = 0; i < n; i++) {
          const y = n === 1 ? 0 : Math.round(i * Math.max(0, total - vh) / (n - 1));
          await page.screenshot({ path: path.join(shotsDir, `${slug}-${vp}-${i + 1}.jpg`), type: 'jpeg', quality: 60, fullPage: true, clip: { x: 0, y, width: vw, height: Math.min(vh, total) } });
        }
        await page.close();
      }
      made.push(slug);
    }
    await browser.close();
    if (fs.existsSync(path.join(out, 'source', 'keep-map.json'))) step('content-check', `node "${path.join(here, 'content-check.mjs')}" --url "${url}" --map "${path.join(out, 'source', 'keep-map.json')}"`);
    summary.push(`shots: OK (.pipeline/shots/<slug>-desktop-1..3.jpg and <slug>-mobile-1..3.jpg, 1 = top/hero; pages: ${made.join(', ')})`);
  } catch (e) {
    failed = true; summary.push(`shots: FAIL (${String(e.message).split('\n')[0]})`);
  } finally {
    if (server) {
      if (process.platform === 'win32') spawnSync(`taskkill /pid ${server.pid} /T /F`, { shell: true });
      else { try { process.kill(-server.pid); } catch {} }
    }
  }
}

if (!noShots && !recordBaseline) await shots();
if (recordBaseline) {
  fs.writeFileSync(baselineFile, JSON.stringify({ failed: failedNames.filter((n) => n !== 'design-lint'), date: new Date().toISOString().slice(0, 10) }, null, 1));
  console.log(`QA baseline saved. Pre-existing failing steps: ${failedNames.filter((n) => n !== 'design-lint').join(', ') || 'none'}`);
  process.exit(0);
}
fs.writeFileSync(path.join(out, 'qa-report.md'), `# QA report\n${summary.map((s) => '- ' + s).join('\n')}\n\n${report.join('\n')}\n`);
console.log(`QA: ${failed ? 'FAIL' : 'PASS'}\n${summary.join('\n')}`);
process.exit(failed ? 1 : 0);
