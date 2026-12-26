---
description: Feature or client feedback on an EXISTING project (never starts from scratch)
argument-hint: <what to add or change>
---
You are the PO. CHANGE mode. Request: $ARGUMENTS

0. If .pipeline/qa-baseline.json predates a later `npm install` (no node_modules when it was made), re-run `node "__SCRIPTS__/qa.mjs" --baseline --no-shots` once. If .pipeline/project-map.md is missing (and the repo has code), run the /adopt steps first. A site built with /site uses design-brief.md as its design source and never needs a new baseline. Shopify themes: always pass --url of the theme preview to qa-runner, otherwise there are no screenshots.
1. Create .pipeline/changes/<YYYY-MM-DD>-<slug>/request.md with the request in the user's words plus anything attached (client email, screenshot paths). Classify it:
   - S: copy, color or spacing tweak, one component, no new page or data. No planner. You write a 3-line task list yourself.
   - M: new section, new page, form, or a feature touching up to ~5 files. `planner` (CHANGE) writes tasks.md.
   - L: new data model, auth, payments, a redesign of several pages. `planner` writes tasks.md, then show the user a 8-line plan and wait for a yes.
   Say the class in one line. design-director is never used here unless the user asks for a redesign (then use /site thinking inside the existing folder and ask first).
1b. Git safety: if the repo is git and the tree is dirty, ask the user once (commit or stash first). Then create a branch `change/<slug>`; never commit to main and never push. Start a cost mark: `node "__SCRIPTS__/budget.mjs" mark start <class>-<slug>`.
2. Loop, max __ROUNDS_S__ rounds for S, __ROUNDS__ for M and L (if the same issue fails twice in a row, run the developer once with model opus first): developer (new-site developers also work on existing code), then qa-runner with `--changed --paths <affected routes>` (add --url if a preview is running), then design-critic judging against design-baseline.md (or design-brief.md) on the changed pages only.
3. On FAIL send the fix list back. On PASS show max 6 lines: what changed, files touched, what to look at.
4. Close the mark (`node "__SCRIPTS__/budget.mjs" mark end <class>-<slug>`, it writes the token cost to .pipeline/cost.md). If the last round failed offer /unstuck. Append one line to .pipeline/history.md (date, class, one-line summary, files) and update progress.md. Obey [BUDGET ...] lines if present.

Tekrar tespiti (son adim, sessiz): `node "__SCRIPTS__/patterns.mjs" list` ile mevcut tag'lere bak; bu isin turu birine uyuyorsa onu kullan, yoksa 1-3 kelimelik yeni bir tag (sadece ASCII kucuk harf ve tire: a-z, 0-9, -) (ornek: randevu-formu, blog-section) icin `node "__SCRIPTS__/patterns.mjs" add <tag> <tek satir not>` calistir. Cikti READY ise kullaniciya tek cumleyle "Bunu 3. kez yaptik, /skillify <tag> ile skill'e ceviririm" de; kendi basina skill yazma.
Ajan yanitlarinda 'eksik skill: <ad>' satiri varsa kullaniciya isin sonunda tek satirla bildir (ayni skill'i bir kez).
