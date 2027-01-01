#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const claude = process.env.CLAUDE_HOME || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const fwd = (p) => p.replaceAll('\\', '/');
const g = (...p) => path.join(here, 'global', ...p);
const profileMarker = path.join(claude, 'pipeline-profile.json');

const args = process.argv.slice(2);
const pi = args.indexOf('--profile');
const profileArg = pi >= 0 ? args[pi + 1] : null;
if (pi >= 0) args.splice(pi, 2);
let [mode, targetArg] = args;
const profileFromPositional = mode === 'profile' && targetArg ? targetArg : null;

function loadProfile(name) {
  let n = name;
  if (!n) { try { n = JSON.parse(fs.readFileSync(profileMarker, 'utf8')).name; } catch {} }
  n = n || 'pro';
  const f = path.join(here, 'profiles', `${n}.json`);
  if (!fs.existsSync(f)) { console.error(`Profil bulunamadi: ${n} (pro | max)`); process.exit(1); }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
const profile = loadProfile(profileArg || profileFromPositional);

const subst = (s) => {
  let o = s.replaceAll('__CLAUDE__', fwd(claude)).replaceAll('__TASTE__', fwd(path.join(claude, 'taste'))).replaceAll('__SCRIPTS__', fwd(path.join(claude, 'pipeline-scripts')));
  for (const [k, v] of Object.entries(profile.text || {})) o = o.replaceAll(`__${k}__`, v);
  return o;
};
function applyAgentProfile(name, text) {
  const a = profile.agents[name];
  if (!a) return text;
  text = text.replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) { console.log(`  UYARI: ${name} icinde frontmatter bulunamadi, profil uygulanmadi`); return text; }
  let fm = m[1];
  const set = (k, v) => { fm = new RegExp(`^${k}:.*$`, 'm').test(fm) ? fm.replace(new RegExp(`^${k}:.*$`, 'm'), `${k}: ${v}`) : fm + `\n${k}: ${v}`; };
  set('model', a.model); set('effort', a.effort); set('maxTurns', a.maxTurns);
  return text.replace(m[1], fm);
}

function writeFile(d, buf, overwrite) {
  if (fs.existsSync(d)) {
    if (!overwrite) { console.log('  korundu (zaten var):', d); return; }
    if (!fs.readFileSync(d).equals(buf)) { fs.copyFileSync(d, d + '.bak'); console.log('  yedeklendi:', d + '.bak'); }
  }
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.writeFileSync(d, buf);
}
function copyTree(src, dst, { overwrite = true, transform = false, agents = false } = {}) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { copyTree(s, d, { overwrite, transform, agents }); continue; }
    let buf = fs.readFileSync(s);
    if (transform) {
      let t = subst(buf.toString('utf8'));
      if (agents) t = applyAgentProfile(e.name.replace(/\.md$/, ''), t);
      buf = Buffer.from(t);
    }
    writeFile(d, buf, overwrite);
  }
}

function mergeGlobalSettings() {
  const file = path.join(claude, 'settings.json');
  let cfg = {};
  if (fs.existsSync(file)) {
    try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { console.log('  UYARI: settings.json okunamadi (JSON hatali), dokunulmadi. Hook ve statusLine ekleri elle gerekli.'); return; }
    if (!fs.existsSync(file + '.bak')) fs.copyFileSync(file, file + '.bak');
  }
  const scripts = fwd(path.join(claude, 'pipeline-scripts'));
  const has = (arr) => JSON.stringify(arr || []).includes('budget.mjs');
  cfg.hooks = cfg.hooks || {};
  if (!has(cfg.hooks.UserPromptSubmit)) cfg.hooks.UserPromptSubmit = [...(cfg.hooks.UserPromptSubmit || []), { hooks: [{ type: 'command', command: `node "${scripts}/budget.mjs" hook-prompt` }] }];
  if (!has(cfg.hooks.PreToolUse)) cfg.hooks.PreToolUse = [...(cfg.hooks.PreToolUse || []), { matcher: 'Agent|Task', hooks: [{ type: 'command', command: `node "${scripts}/budget.mjs" hook-spawn` }] }];
  if (!cfg.statusLine) cfg.statusLine = { type: 'command', command: `node "${scripts}/statusline.mjs"`, refreshInterval: 60 };
  else if (!JSON.stringify(cfg.statusLine).includes('statusline.mjs')) {
    console.log('  NOT: zaten bir statusLine var, degistirilmedi. Token polisi limit verisini statusLine uzerinden aldigi icin onu su komutla degistir ya da kendi scriptinde state.json yaz:');
    console.log(`       node "${scripts}/statusline.mjs"`);
  }
  fs.mkdirSync(claude, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
  console.log('  settings.json guncellendi (hooks + statusLine), yedek: settings.json.bak');
}

function doctor() {
  const ok = (c, m) => console.log(`${c ? 'OK  ' : 'EKSIK'} ${m}`);
  let active = '?'; try { active = JSON.parse(fs.readFileSync(profileMarker, 'utf8')).name; } catch {}
  console.log(`Profil: ${active}`);
  ok(Number(process.versions.node.split('.')[0]) >= 18, `node ${process.versions.node}`);
  for (const f of ['agents/planner.md', 'agents/repo-analyst.md', 'agents/unstuck.md', 'commands/site.md', 'commands/change.md', 'commands/adopt.md', 'commands/unstuck.md', 'pipeline-scripts/budget.mjs', 'pipeline-scripts/qa.mjs', 'taste/rules.md', 'taste/skills.md', 'pipeline-scripts/patterns.mjs', 'pipeline-scripts/taste-scan.mjs', 'commands/skillify.md', 'commands/redesign.md', 'pipeline-scripts/site-extract.mjs', 'pipeline-scripts/content-check.mjs', 'commands/skills-wire.md', 'budget/budget.json']) ok(fs.existsSync(path.join(claude, f)), f);
  let s = {}; try { s = JSON.parse(fs.readFileSync(path.join(claude, 'settings.json'), 'utf8')); } catch {}
  ok(JSON.stringify(s.hooks || {}).includes('hook-prompt'), 'UserPromptSubmit hook (token polisi)');
  ok(JSON.stringify(s.hooks || {}).includes('hook-spawn'), 'PreToolUse hook (agent engeli)');
  ok(JSON.stringify(s.statusLine || {}).includes('statusline.mjs'), 'statusLine (limit verisi)');
  const sd = path.join(claude, 'pipeline-scripts');
  const pw = spawnSync('node', ['-e', "require('module').createRequire(process.argv[1])('playwright')", path.join(sd, 'x.js')], { encoding: 'utf8' });
  ok(pw.status === 0, 'playwright (ekran goruntusu icin: cd ' + fwd(sd) + ' && npm init -y && npm i playwright && npx playwright install chromium)');
  const rtk = spawnSync('rtk', ['--version'], { encoding: 'utf8', shell: true });
  ok(rtk.status === 0, 'rtk (kurulumu SETUP.md adim 4)');
  ok(fs.existsSync(path.join(claude, 'budget', 'state.json')), "budget/state.json (Claude Code'da ilk mesajdan sonra olusur)");
  const refs = path.join(claude, 'taste', 'references');
  const n = fs.existsSync(refs) ? fs.readdirSync(refs).filter((f) => f.endsWith('.md') && f !== 'README.md').length : 0;
  ok(n > 0, `taste/references (${n} not; /taste-init ile doldurulur)`);
}

function installGlobal() {
  copyTree(g('agents'), path.join(claude, 'agents'), { transform: true, agents: true });
  copyTree(g('skills'), path.join(claude, 'skills'), { transform: true });
  copyTree(g('commands'), path.join(claude, 'commands'), { transform: true });
  copyTree(g('scripts'), path.join(claude, 'pipeline-scripts'));
  copyTree(g('taste'), path.join(claude, 'taste'), { overwrite: false });
  copyTree(g('templates'), path.join(claude, 'templates'), { overwrite: false });
  writeFile(path.join(claude, 'budget', 'budget.json'), Buffer.from(JSON.stringify(profile.budget, null, 2) + '\n'), true);
  writeFile(profileMarker, Buffer.from(JSON.stringify({ name: profile.name }) + '\n'), true);
  mergeGlobalSettings();
  console.log(`\nGlobal kurulum tamam: ${claude}  (profil: ${profile.name})`);
}

if (mode === 'global' || mode === 'profile') {
  installGlobal();
} else if (mode === 'project') {
  const target = path.resolve(targetArg || '.');
  fs.mkdirSync(path.join(target, '.pipeline'), { recursive: true });
  const po = subst(fs.readFileSync(path.join(here, 'project', 'CLAUDE.md'), 'utf8'));
  const md = path.join(target, 'CLAUDE.md');
  if (!fs.existsSync(md)) fs.writeFileSync(md, po);
  else {
    const cur = fs.readFileSync(md, 'utf8');
    const i = cur.indexOf('<!-- PIPELINE-PO -->');
    const e = cur.indexOf('<!-- /PIPELINE-PO -->');
    if (i < 0) fs.appendFileSync(md, '\n\n' + po);
    else {
      if (!fs.existsSync(md + '.bak')) fs.copyFileSync(md, md + '.bak');
      const tail = e > i ? cur.slice(e + '<!-- /PIPELINE-PO -->'.length) : '';
      fs.writeFileSync(md, cur.slice(0, i) + po.trimEnd() + tail);
      console.log('  CLAUDE.md PO bolumu guncellendi (yedek .bak)');
    }
  }
  const st = path.join(target, '.claude', 'settings.json');
  const add = JSON.parse(fs.readFileSync(path.join(here, 'project', '.claude', 'settings.json'), 'utf8'));
  add.model = profile.project.model; add.effortLevel = profile.project.effortLevel; add.env = { ...add.env, CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: profile.project.autocompact };
  let cur = {};
  if (fs.existsSync(st)) {
    try { cur = JSON.parse(fs.readFileSync(st, 'utf8')); fs.copyFileSync(st, st + '.bak'); }
    catch { console.log('  UYARI: mevcut .claude/settings.json okunamadi; deny kurallarini elle ekle'); cur = null; }
  }
  if (cur) {
    cur.permissions = cur.permissions || {};
    cur.permissions.deny = [...new Set([...(cur.permissions.deny || []), ...add.permissions.deny])];
    cur.env = { ...(cur.env || {}), CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: add.env.CLAUDE_AUTOCOMPACT_PCT_OVERRIDE };
    cur.model = add.model; cur.effortLevel = add.effortLevel;
    fs.mkdirSync(path.dirname(st), { recursive: true });
    fs.writeFileSync(st, JSON.stringify(cur, null, 2) + '\n');
  }
  const gi = path.join(target, '.gitignore');
  const gcur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  if (!gcur.includes('.pipeline/')) fs.appendFileSync(gi, (gcur.endsWith('\n') || !gcur ? '' : '\n') + '.pipeline/\n');
  const hasCode = fs.existsSync(path.join(target, 'package.json')) || fs.existsSync(path.join(target, 'sections'));
  console.log(`\nProje kurulumu tamam: ${target} (profil: ${profile.name})\nSonraki: cd ${target} && claude  ->  ${hasCode ? '/adopt  (sonra /change <istek>)' : '/site <brief>'}`);
} else if (mode === 'doctor') {
  doctor();
} else {
  console.log('Kullanim:\n  node install.mjs global [--profile pro|max]\n  node install.mjs profile <pro|max>     (profili sonradan degistir)\n  node install.mjs project <klasor>      (aktif profili kullanir)\n  node install.mjs doctor');
  process.exit(1);
}
