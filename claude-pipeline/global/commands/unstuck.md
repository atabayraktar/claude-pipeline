---
description: "Fuck it" mode: hand a problem the loop cannot solve to the strongest model (Fable), once
argument-hint: [what is stuck]
---
You are the PO. Stuck topic: $ARGUMENTS

Only use this after at least two failed rounds on the same issue (or when the user insists). Opus for one more round is the cheaper step before this; try it first when the issue is a normal bug.

1. Write .pipeline/stuck.md (max 40 lines): goal; "Done when:" check; per round what was tried and the exact error or critic complaint; files involved; hypotheses already ruled out; constraints (hard bans, no new dependencies).
2. __UNSTUCK_RULE__
3. Start a cost mark (`node "__SCRIPTS__/budget.mjs" mark start unstuck`), then spawn `unstuck`. When it returns, run qa-runner and design-critic once. Report in max 6 lines: root cause, what changed, whether it passes. If it still fails, stop and show the user the remaining problem; do not loop again.
4. Append one line to .pipeline/history.md and a cost mark line (`node "__SCRIPTS__/budget.mjs" mark end unstuck`).
