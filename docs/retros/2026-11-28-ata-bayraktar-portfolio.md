# Retro: ata-bayraktar-portfolio-website (/site NEW, 2026-11-27 → 11-28)

Scope delivered: brief → spec (45 tasks) → design direction → gate → T01–T18 + background character rain. Critic PASS only after 5 dev rounds + unstuck + a manual PO fix. T19–T45 (projects, ads.exe, mobile dock, 3D, games, terminal, easter eggs, deploy) NOT started.

## Timeline and cost (from task notifications + budget.mjs; tokens = subagent context tokens at end of the run, cumulative for resumed agents)
| step | wall time | tokens | result |
|---|---|---|---|
| planner | 1m54s | 27k | OK, 45 tasks |
| design-director | 3m00s | 87k | OK, amber picked |
| gate (user) | — | — | approved + 5 changes (rain core, less OS-literal, URLs, photos, CV) |
| dev R1 (T01–T18 + rain) | ~31m, 2× 25-turn limit hit | 167k | build OK, QA FAIL (mobile LCP, seo) |
| QA R1 / critic R1 | 2m21s / 2m26s | 19k / 71k | FAIL: plaster wallpaper, rain invisible, hero = stock mockup |
| dev R2 | ~9.6m | 194k | 13/13 fixes; mobile perf 79–88 → 92–100 |
| critic R2 | 2m20s | 61k | FAIL: hard ban (numbered gutter in About), rain over text, window layouts |
| dev R3 + QA R3 | ~11m + 6m | 216k / 14k | fixes in; QA ran on stale file (design-lint `<I`) |
| critic R3 | 2m49s | 67k | FAIL: 8 items (cue on non-scrolling windows, labels, contact, perf) |
| dev R4 / critic R4 | ~17m / 3m23s | 233k / 78k | 7/8 landed; desktop label REGRESSION |
| dev R5 / critic R5 | ~8.5m / 1m55s | 242k / 54k | email card REGRESSION, cue unchanged, lone "/" |
| unstuck (Fable) | 0 | 0 | failed: usage credits not enabled |
| unstuck (Opus) | ~2h wall, mostly idle | 89k | 3 visual fixes written; stalled on `next start`, 15-turn limit twice; 1 new flow fail |
| PO manual fix + flows + QA | ~10m | — | flows 22/22, perf 90–100 |
| critic final | 57s | 47k | PASS |
Plan usage: site mark (R1–R3) 5h +38%, week +5%, 1h01m. Whole job ≈ 5h window to ~83%, week 45% → 50%. Wall clock ≈ 6h incl. ~1.5h dead idle.

## Where it went wrong (root causes)
1. **Background server stall (worst, ~1.5h lost):** unstuck started `next start` in background, then waited for "background work" to finish → never woke. Same pattern caused smaller waits in dev rounds ("waiting on own background work" several times).
2. **PO didn't verify silence:** PO reported "still waiting" twice without checking file mtimes / processes. User had to ask "noluyo".
3. **Turn limits:** developer-next hit 25 turns on R1 (scope T01–T18 too big for one call); unstuck hit 15 three times, first run spent all 15 on investigation, zero edits.
4. **Generic checker false positives every round:** seo-check demands `hreflang de` + BlogPosting/MedicalProcedure (dentilion leftovers); visual-checks h1 line counter (counts 2-line h1 as 4); design-lint reads `<I` component as italic. Each cost PO/critic attention and kept QA "FAIL" forever.
5. **QA race / overwrite:** QA ran while dev still editing (stale design-lint hit); a second QA run (home only) overwrote qa-report and shots → critic R1 judged home only, no window shots.
6. **Critic evidence gaps:** 8-image budget + no shell → missed widths each round; regressions at desktop (labels) and contact slipped through until next round.
7. **Regressions from fixes:** fixes for mobile broke desktop (labels) and contact twice — no flow covered those widths/states until added late. Flows should be written for every critic complaint at the moment it's raised.
8. **Lighthouse mobile = 100 rule vs noise:** identical code measured 92→100 (about) and 100→98 (/tr). Chasing single-run 100 cost ~3 rounds. Need median-of-3 and a realistic threshold.
9. **First-impression miss in R1:** dev chose stock "plaster" photo + 40%-opacity rain; design-brief didn't forbid photo wallpapers or set min rain visibility → critic had to redirect the whole hero.
10. **Fable unstuck:** skill doesn't check usage-credit availability; user approved, run died instantly.
11. **Budget hook vs brief:** economy rules (haiku devs, fewer shots) conflicted with brief "all Opus"; PO kept Opus but critic economy shots reduced coverage.
12. **Language drift:** PO answered in English after English subagent reports; user annoyed. (memory: reply-in-turkish)
13. **Env:** no Python on machine (Store alias) → PDF redaction done via mupdf npm in scratchpad.

## What worked
- gate-decisions.md as an override file: mid-run user updates (URLs, photos, CV, demo projects) landed cleanly without touching spec/design-brief.
- Combining QA + critic fix lists into one dev round saved a round.
- Flows (22) caught real issues and made fixes measurable (icon-labels-edge).
- CV phone redaction via mupdf.js with text-level verification + render check.

## Improvement proposals (to analyze together)
- lib-site / agents: **forbid waiting on a background server**; agents must use qa.mjs/flows.mjs (they start+stop their own server) or run checks foreground. Add to developer-next, unstuck, qa-runner prompts.
- PO: if no agent report within 15 min, check mtimes + `node` processes before telling the user anything.
- Planner: cap one dev call at ~6–8 tasks; split T01–T18 into 2–3 calls.
- unstuck: raise maxTurns to 30, require "edit within first 8 turns", and pre-check Fable credits (or default to Opus).
- seo-check: read locales from project (next-intl routing / messages/*) and only require schema types the project declares; visual-checks h1: count rendered line boxes (getClientRects) not words; design-lint: ignore JSX components (`<I ` capitalized).
- QA: lock file so a second run can't start while dev edits; never overwrite the full report with a partial run (write qa-report.<paths>.md).
- Critic: give it snapshot.mjs output + flows report so images go to the widths that matter; raise image budget to 12 on final round.
- Developer: for every critic complaint, add/extend a flow assertion in the same round (prevents regressions).
- Lighthouse: median of 3 runs; mobile threshold 95 (desktop 100) unless brief says otherwise.
- design-brief template: explicit "ground material" + "min visibility of signature layer" lines; ban stock photo wallpapers for concept sites.
- Budget hook: respect brief "cost optimization off" flag (pipeline-profile) instead of forcing economy.

## Done after retro (2026-11-28)
- seo-check.mjs made generic: no hardcoded de/Dentist/FAQPage/BlogPosting. Project needs go in `.pipeline/seo.json` (locales, homeTypes, innerTypes, innerAnyOf, exempt). dentilion got its own seo.json (old behaviour kept); ata portfolio seo.json = tr/en, WebSite+Person. Portfolio now SEO PASS (added WebSite JSON-LD on home).
- NOTE: claude-pipeline repo is behind ~/.claude/pipeline-scripts (no flows/snapshot/lighthouse/seo/visual-checks scripts in global/scripts). Live code = ~/.claude/pipeline-scripts. seo-check.mjs now copied to repo; the rest needs a sync.
- 2026-11-28 visual-checks img-lowres: responsive <img srcset> judged by its largest w-candidate (was naturalWidth at DPR1 → false WARN on every next/image; devs inflated `sizes` to 130-160vw to silence it, which made phones download bigger files). img-huge/pixelated still use naturalWidth.
- 2026-11-28 flows asserted only state attributes → Snake board 0px tall on desktop passed 54/54. Rule: flows must assert geometry/visibility (bbox size, element visible) for every interactive surface, and save in-game frames for the critic. Also games flow is timing-flaky (snake hits wall before blur check).
- 2026-11-28 3D/animated content never appears in static QA shots (mounts after mouse move): PO had to write a capture script (.pipeline/shots-3d/cap.mjs). Proposal: qa.mjs --interact flag (mouse move + wait) for hero shots.
