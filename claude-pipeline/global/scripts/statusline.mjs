#!/usr/bin/env node
// Claude Code statusLine command: records rate-limit usage for the token police and prints a compact line.
import fs from 'node:fs';
import path from 'node:path';
import { evaluate, stateFile } from './budget.mjs';

let j = {};
try { j = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
let prev = {};
try { prev = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch {}
const rl = j.rate_limits || {};
const st = {
  ts: Math.floor(Date.now() / 1000),
  model: (j.model && j.model.display_name) || null,
  context_pct: j.context_window && j.context_window.used_percentage != null ? j.context_window.used_percentage : null,
  five_hour: rl.five_hour || prev.five_hour || null,
  seven_day: rl.seven_day || prev.seven_day || null,
};
try {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile + '.tmp', JSON.stringify(st));
  fs.renameSync(stateFile + '.tmp', stateFile);
} catch {}
const r = evaluate(st);
const parts = [];
if (st.model) parts.push(st.model);
if (st.context_pct != null) parts.push(`ctx ${Math.round(st.context_pct)}%`);
if (r.five) parts.push(`5h ${Math.round(r.five.used)}%`);
if (r.week) parts.push(`7d ${Math.round(r.week.used)}%`);
if (r.level === 'economy' || r.level === 'stop') parts.push(r.level.toUpperCase());
console.log(parts.join(' | '));
