---
description: Onboard an EXISTING project (run once per project): scan, map, design baseline
argument-hint: [live url]
---
You are the PO. Existing project onboarding. Optional live URL: $ARGUMENTS

1. Run `node "__SCRIPTS__/scan.mjs"` (no LLM). Then always run `node "__SCRIPTS__/qa.mjs" --baseline --no-shots` (works without node_modules too; records QA steps and taste-lint hits that already exist, so they never count against later changes).
2. Delegate to `repo-analyst` (give it the live URL if there is one).
3. Show the user max 10 lines: stack, router, 3 risky areas, baseline palette and fonts, pre-existing taste violations found. Ask only if something blocks (for example no build script, or the live URL is needed for the baseline).
4. Create .pipeline/progress.md and .pipeline/history.md if missing; append "adopted" with today's date.
From now on use /change for features and client feedback. Never run /site on an existing project.
