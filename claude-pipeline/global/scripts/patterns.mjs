#!/usr/bin/env node
// Tekrar eden isleri sayar. 3. tekrarda READY basar; /skillify skill'e cevirir.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const file = process.env.PATTERNS_FILE || path.join(process.env.CLAUDE_HOME || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'pipeline-patterns.json');
const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { tags: {} }; } };
const save = d => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(d, null, 1)); };
const [cmd, tag, ...rest] = process.argv.slice(2);
const d = load();
const THRESHOLD = 3;
if (cmd === 'add' && tag) {
  const t = d.tags[tag] ||= { entries: [], skill: null };
  t.entries.push({ date: new Date().toISOString().slice(0, 10), cwd: process.cwd(), note: rest.join(' ') });
  save(d);
  console.log(`${tag}: ${t.entries.length}` + (!t.skill && t.entries.length >= THRESHOLD ? ' READY' : ''));
} else if (cmd === 'list') {
  const rows = Object.entries(d.tags);
  if (!rows.length) console.log('(bos)');
  for (const [k, t] of rows) console.log(`${k}\t${t.entries.length}\t${t.skill ? 'skill:' + t.skill : (t.entries.length >= THRESHOLD ? 'READY' : '-')}`);
} else if (cmd === 'ready') {
  for (const [k, t] of Object.entries(d.tags)) if (!t.skill && t.entries.length >= THRESHOLD) console.log(k);
} else if (cmd === 'show' && tag) {
  console.log(JSON.stringify(d.tags[tag] || null, null, 1));
} else if (cmd === 'done' && tag && rest[0]) {
  (d.tags[tag] ||= { entries: [] }).skill = rest[0]; save(d); console.log('ok');
} else {
  console.log('Kullanim: patterns.mjs add <tag> [not] | list | ready | show <tag> | done <tag> <skill>'); process.exit(1);
}
