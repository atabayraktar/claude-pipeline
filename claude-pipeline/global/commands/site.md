---
description: NEW site from scratch, or REDESIGN of a client's existing live site (the PO asks which)
argument-hint: <brief | path to brief | URL of the existing site>
---
You are the PO. Input: $ARGUMENTS (text, a path to a brief file such as ~/.claude/templates/brief.md filled in, or the URL of a site to renew).

0. Decide the MODE.
   - REDESIGN: the input has the URL of a live site that is being renewed, or the brief's "Mevcut site URL" is filled, or the user says yenile / redesign / eski site.
   - NEW: a brief for a site that has no old one.
   - Unclear: ask first, in one short message: "Sifirdan yeni site mi, yoksa musterinin mevcut sitesini yenileme mi? (yenilemeyse URL)" and stop.
   - If this folder already has app code (package.json with app code, or .pipeline/project-map.md): say that /change (or /adopt first) is the right command and stop.

NEW SITE
1. Write the brief to .pipeline/brief.md. Intake: if audience, tone words, 2 reference sites, must-have pages, content language or stack (Next.js/Shopify) are missing, ask ONE message with max 5 short questions and offer "karar sen" as an answer. Then stop and wait.
2. Go to step 3 (planner mode NEW SITE).

REDESIGN (renewing an existing live site; content stays similar, the UI is rebuilt to our standard)
R1. Run `node "__SCRIPTS__/site-extract.mjs" <url> --out .pipeline/source --assets` (no LLM; needs playwright, if missing show the install line from the error). Show the printed page table (max 15 lines). Do not read content.json yourself.
R2. Read at most 3 images (.pipeline/source/shots/old-home-desktop.jpg, old-home-mobile.jpg and one inner page) and .pipeline/source/content.md. Write .pipeline/source/diagnosis.md (max 10 lines): what is weak in the old UI (hierarchy, mobile, visibility of the main action, trust signals, image quality, readability) and which content strengths must be kept.
R3. Ask ONE message, max 6 short questions, "karar sen" accepted, then stop:
   a) Pages: list them from content.md with a default action each (keep / rewrite / drop / merge); propose dropping thin or duplicate pages.
   b) Keep the old URL paths for SEO (301 redirects for changed ones)? Default yes.
   c) Logo and colors: keep the logo? Colors locked, evolve or free?
   d) Tone in 3 words, 1-2 reference sites, 1 site they hate.
   e) New pages or features to add (booking form, blog, WhatsApp button...).
   f) Photos: reuse the old ones (say which look weak), new ones coming, or placeholders.
R4. From the answers write .pipeline/brief.md (MODE REDESIGN: client, source URL, audience, tone, page actions, locked brand items, URL policy, new features, photo policy, language) and update .pipeline/source/keep-map.json: action and new path per page, locked.logo / colors / urls as true/false (colors: "locked" | "evolve" | "free"), keep mustContain only for keep pages. Rewrite pages: empty mustContain.
R5. Go to step 3 with mode REDESIGN (planner REDESIGN, design-director REDESIGN).

COMMON
3. Delegate to `planner` (mode NEW SITE or REDESIGN), then `design-director` (same mode; if the brief contains the word "opus", spawn design-director with model opus, once). Pass file paths, not contents.
4. Show a summary of max 12 lines: stack, pages (REDESIGN: old path to new path and keep / rewrite / drop), direction in 3 sentences, palette hex, and for REDESIGN what is different from the old site. Ask for approval and stop. This is the only mandatory gate.
5. After approval append the direction to __TASTE__/used-directions.md under "## <project folder name>" (date, palette hex, type families, one-line concept) and create .pipeline/progress.md. Also add one line to __TASTE__/taste-profile.md "## Ogrenilenler": "+ onaylandi: <direction as 1-2 principles>"; if the user changed or rejected something at the gate, add "- <reason as a principle>".
6. Start a cost mark: `node "__SCRIPTS__/budget.mjs" mark start site`. Build loop, max __ROUNDS__ rounds: developer-next or developer-shopify, then qa-runner (qa.mjs; for REDESIGN it also runs content-check), then design-critic if QA passed. On FAIL pass the fix list back. Obey [BUDGET ...] lines if present.
7. If the same issue fails twice in a row, run the developer once with model opus (per-call model) before the next round. Last round still failing: stop, show the remaining issues (max 8 lines) and offer /unstuck. Both pass: tell the user what to open (max 5 lines; REDESIGN: also list every "[musteriye sor]" placeholder from dev-notes). Close the mark: `node "__SCRIPTS__/budget.mjs" mark end site` (writes the token cost of this build to .pipeline/cost.md). Update progress.md and append one line to .pipeline/history.md.

Tekrar tespiti (son adim, sessiz): `node "__SCRIPTS__/patterns.mjs" list` ile mevcut tag'lere bak; bu isin turu birine uyuyorsa onu kullan, yoksa 1-3 kelimelik yeni bir tag (sadece ASCII kucuk harf ve tire: a-z, 0-9, -) (ornek: randevu-formu, blog-section, eski-site-yenileme) icin `node "__SCRIPTS__/patterns.mjs" add <tag> <tek satir not>` calistir. Cikti READY ise kullaniciya tek cumleyle "Bunu 3. kez yaptik, /skillify <tag> ile skill'e ceviririm" de; kendi basina skill yazma.
Ajan yanitlarinda 'eksik skill: <ad>' satiri varsa kullaniciya isin sonunda tek satirla bildir (ayni skill'i bir kez).
