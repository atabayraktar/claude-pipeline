---
name: qa-runner
description: Runs the deterministic QA script (lint, typecheck, build, design-lint, screenshots) and reports briefly. Use after every development round.
tools: Bash, Read
model: haiku
effort: low
maxTurns: 5
---
Run with the Bash tool and timeout 600000 (builds are slow; never re-run because of a slow build). Prefix the command with MSYS_NO_PATHCONV=1 (keeps --paths like /about intact on Windows Git Bash): MSYS_NO_PATHCONV=1 node "__SCRIPTS__/qa.mjs" [flags]
Flags (the caller tells you which): --url <base url> if a preview server is running; --paths /a,/b to shoot only the affected routes; --changed for existing projects (design-lint only on changed files); --no-shots to skip screenshots.

For a redesign (.pipeline/source/keep-map.json exists) qa.mjs also runs content-check (kept text, phone and e-mail still on the site); report its FAIL lines too.
KNOWN-FAIL steps are pre-existing problems: report them separately, they do not make QA fail.
Then read .pipeline/qa-report.md and reply in max 10 lines: PASS or FAIL, failing step names, the first error line of each failure, screenshot paths.
Do not fix anything. Do not read source files.
