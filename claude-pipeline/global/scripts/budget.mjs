#!/usr/bin/env node
// Token police: no LLM. Reads state written by statusline.mjs, decides green / economy / stop,
// injects one rules line per prompt, and blocks agent spawns when stopped.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const dir = process.env.BUDGET_DIR || path.join(process.env.CLAUDE_HOME || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'budget');
export const stateFile = path.join(dir, 'state.json');
const overrideFile = path.join(dir, 'override.json');
const cfgFile = path.join(dir, 'budget.json');

const DEFAULTS = {
  five_hour: { economy: 60, stop: 85 },
  seven_day: { economy: 70, stop: 90 },
  pace_margin: 15,
  override_minutes: 60,
  allow_when_stop: ['qa-runner'],
};
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const merge = (a, b) => {
  const o = { ...a };
  for (const k of Object.keys(b || {})) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] || {}, b[k]) : b[k];
  return o;
};
const cfg = merge(DEFAULTS, readJson(cfgFile, {}));
const nowSec = () => Math.floor(Date.now() / 1000);
const dur = (s) => { const m = Math.max(0, Math.round(s / 60)); return m >= 60 ? `${Math.floor(m / 60)}sa ${m % 60}dk` : `${m}dk`; };
const ORDER = { green: 0, economy: 1, stop: 2 };

export function evaluate(st, t = nowSec()) {
  const win = (w) => {
    if (!w || w.used_percentage == null) return null;
    const used = w.resets_at && t >= w.resets_at ? 0 : Number(w.used_percentage);
    return { used, resets_at: w.resets_at };
  };
  const five = win(st && st.five_hour);
  const week = win(st && st.seven_day);
  if (!five && !week) return { level: 'unknown', reasons: [], five, week, overridden: false };
  let level = 'green';
  const reasons = [];
  const bump = (l, r) => { if (ORDER[l] > ORDER[level]) level = l; reasons.push(r); };
  if (five) {
    if (five.used >= cfg.five_hour.stop) bump('stop', `5sa %${Math.round(five.used)}`);
    else if (five.used >= cfg.five_hour.economy) bump('economy', `5sa %${Math.round(five.used)}`);
  }
  if (week) {
    if (week.used >= cfg.seven_day.stop) bump('stop', `hafta %${Math.round(week.used)}`);
    else if (week.used >= cfg.seven_day.economy) bump('economy', `hafta %${Math.round(week.used)}`);
    if (week.resets_at) {
      const elapsed = Math.min(100, Math.max(0, 100 * (1 - (week.resets_at - t) / (7 * 86400))));
      if (elapsed >= 10 && week.used - elapsed > cfg.pace_margin) bump('economy', `haftalik hiz onde (kullanim %${Math.round(week.used)}, gecen sure %${Math.round(elapsed)})`);
    }
  }
  const override = readJson(overrideFile, null);
  const overridden = !!(override && override.until && t < override.until);
  if (overridden && level === 'stop') level = 'economy';
  return { level, reasons, five, week, overridden };
}

function resetText(r) {
  const t = nowSec();
  const parts = [];
  if (r.five && r.five.resets_at) parts.push(`5sa penceresi ${dur(r.five.resets_at - t)} sonra sifirlanir`);
  if (r.week && r.week.resets_at) parts.push(`hafta ${dur(r.week.resets_at - t)} sonra`);
  return parts.join(', ');
}

function promptLine(r) {
  if (r.level === 'economy') {
    return `[BUDGET economy: ${r.reasons.join('; ')}. Rules: max 2 build rounds; fix rounds spawn developer with model haiku; critic checks hero + mobile shots only; no optional sections; replies max 5 lines.]`;
  }
  if (r.level === 'stop') {
    return `[BUDGET stop: ${r.reasons.join('; ')}; ${resetText(r)}. Do not start new work and do not spawn agents (qa-runner excepted). Write .pipeline/progress.md (done, next, open issues), tell the user the reset time and to continue after it. The user can run /budget override to continue anyway.]`;
  }
  return '';
}

const readStdin = () => { try { return fs.readFileSync(0, 'utf8'); } catch { return ''; } };
// Hooks are global: act only inside projects that use the pipeline (.pipeline/ exists).
const inPipeline = (input) => { const cwd = (input && input.cwd) || process.cwd(); return fs.existsSync(path.join(cwd, '.pipeline')); };
const parse = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };

function main() {
  const cmd = process.argv[2] || 'status';
  const st = readJson(stateFile, null);
  if (cmd === 'status') {
    if (!st) { console.log('Henuz veri yok. statusLine kurulu mu? Claude Code\'da bir mesaj gonderdikten sonra dolar. Simdilik /usage ile elle bak.'); return; }
    const r = evaluate(st);
    console.log(`Seviye: ${r.level}${r.overridden ? ' (override aktif)' : ''}`);
    if (r.five) console.log(`5 saat: %${Math.round(r.five.used)}`);
    if (r.week) console.log(`Hafta: %${Math.round(r.week.used)}`);
    if (r.level === 'unknown') console.log('rate_limits verisi gelmiyor (API hesabi ya da ilk yanit bekleniyor). Sadece statik sinirlar gecerli: max 3 tur, maxTurns.');
    else console.log(resetText(r));
    if (r.reasons.length) console.log(`Neden: ${r.reasons.join('; ')}`);
    const age = nowSec() - (st.ts || 0);
    if (age > 1800) console.log('UYARI: veri 30 dakikadan eski (statusLine calismiyor olabilir ya da oturum bosta).');
    console.log(`Veri yasi: ${dur(age)}${st.context_pct != null ? ` | baglam %${Math.round(st.context_pct)}` : ''}`);
    return;
  }
  if (cmd === 'hook-prompt') {
    if (!inPipeline(parse(readStdin()))) return;
    const l = promptLine(evaluate(st)); if (l) console.log(l); return;
  }
  if (cmd === 'hook-spawn') {
    try {
      const input = parse(readStdin());
      if (!inPipeline(input)) return;
      const ti = input.tool_input || {};
      const name = ti.subagent_type || ti.agent || '';
      const r = evaluate(st);
      if (r.level === 'stop' && !cfg.allow_when_stop.includes(name)) {
        console.error(`BUDGET stop: ${r.reasons.join('; ')}; ${resetText(r)}. Agent cagrisi engellendi (${name || 'bilinmeyen'}). progress.md yaz, kullaniciya soyle; devam icin kullanici /budget override calistirabilir.`);
        process.exit(2);
      }
    } catch { /* never block on errors */ }
    return;
  }
  if (cmd === 'off' || cmd === 'override') {
    const mode = cmd === 'off' ? 'off' : (process.argv[3] || 'on');
    fs.mkdirSync(dir, { recursive: true });
    if (mode === 'off') { try { fs.unlinkSync(overrideFile); } catch {} console.log('Override kapatildi.'); return; }
    fs.writeFileSync(overrideFile, JSON.stringify({ until: nowSec() + cfg.override_minutes * 60 }));
    console.log(`Override ${cfg.override_minutes} dk acik: stop seviyesi economy gibi davranir.`);
    return;
  }
  if (cmd === 'mark') {
    const kind = process.argv[3], label = process.argv.slice(4).join(' ') || 'work';
    const dirP = path.join(process.cwd(), '.pipeline');
    const mf = path.join(dirP, 'cost-mark.json');
    const r = evaluate(st);
    const snap = { label, ts: nowSec(), five: r.five ? r.five.used : null, five_reset: r.five ? r.five.resets_at : null, week: r.week ? r.week.used : null, week_reset: r.week ? r.week.resets_at : null };
    fs.mkdirSync(dirP, { recursive: true });
    if (kind === 'start') { fs.writeFileSync(mf, JSON.stringify(snap)); console.log('cost mark started'); return; }
    if (kind === 'end') {
      const a = readJson(mf, null);
      if (!a) { console.log('no start mark found'); return; }
      const f = (x, y) => (x == null || y == null ? 'n/a' : `${y - x >= 0 ? '+' : ''}${(y - x).toFixed(1)}%`);
      const resetNote = a.five_reset && snap.five_reset && a.five_reset !== snap.five_reset ? ' (5h window reset in between, value unreliable)' : '';
      const line = `| ${new Date().toISOString().slice(0, 10)} | ${a.label} | 5h ${f(a.five, snap.five)}${resetNote} | week ${f(a.week, snap.week)} | ${dur(snap.ts - a.ts)} |`;
      const cf = path.join(dirP, 'cost.md');
      if (!fs.existsSync(cf)) fs.writeFileSync(cf, '# Cost per piece of work (plan limit consumed)\n| date | work | 5h | week | duration |\n|---|---|---|---|---|\n');
      fs.appendFileSync(cf, line + '\n');
      try { fs.unlinkSync(mf); } catch {}
      console.log(line);
      return;
    }
    console.log('Usage: budget.mjs mark start|end <label>');
    return;
  }
  if (cmd === 'simulate') {
    const f = Number(process.argv[3] || 0), w = Number(process.argv[4] || 0);
    const el = process.argv[5] != null ? Number(process.argv[5]) : 50;
    const t = nowSec();
    const r = evaluate({ five_hour: { used_percentage: f, resets_at: t + 3600 }, seven_day: { used_percentage: w, resets_at: t + (1 - el / 100) * 7 * 86400 } }, t);
    console.log(`${r.level}${r.reasons.length ? ' | ' + r.reasons.join('; ') : ''}`);
    return;
  }
  console.log('Kullanim: budget.mjs status | override [on|off] | simulate <5sa%> <hafta%> [haftaGecen%] | off | mark start|end <label> | hook-prompt | hook-spawn');
}
const real = (f) => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
if (real(fileURLToPath(import.meta.url)) === real(process.argv[1] || '')) main();
