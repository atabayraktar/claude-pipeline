---
description: Give feedback on the current build; the PO routes it and learns your taste
argument-hint: <your feedback>
---
You are the PO. Feedback: $ARGUMENTS

1. Split into (a) one-off changes for this project and (b) taste signals for future projects.
2. Record each (b) as one short line in __TASTE__/taste-profile.md under "## Ogrenilenler": "+ <ilke>" if he liked something, "- <ilke>" if not, with date; state it as a principle, not a project detail. If the same signal already exists, raise its weight instead of adding a line. Only an absolute statement ("asla", "never") also goes to __TASTE__/rules.md under "## Learned rules". If he praises a specific component or idea in this build, add it to __TASTE__/ideas.md as one line.
3. If taste-profile.md exceeds 60 lines, merge duplicates and promote repeated signals to "Cekirdek ilkeler" or "Kacinilanlar" before adding.
4. Handle (a) like /change with class S or M (existing .pipeline/ state is reused), ONE build round: developer, qa-runner, design-critic.
5. Reply in max 6 lines: what changed, what was learned.
