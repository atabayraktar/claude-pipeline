# personal-tools

Tools I build for my own workflow. Right now there is one, and it's the one I build client websites with.

| Tool | What it does |
|---|---|
| [`claude-pipeline`](claude-pipeline) | Turns Claude Code into a small web team: a product owner that delegates to 8 subagents, script-based QA, a token budget guard and a memory of my design taste |

## claude-pipeline

You talk to one agent, the PO (product owner). It plans, delegates, checks the results and only comes back to you for decisions. It works on Next.js and Shopify projects, both new sites and existing ones.

```
 brief ──► planner ──► design-director ──► your approval
                                               │
                  ┌────────────────────────────┘
                  ▼
             developer ──► qa-runner ──► design-critic ──► done
                  ▲            │               │
                  └── fix list ┴───────────────┘
```

The number of rounds is capped. If the same issue fails twice in a row, the developer gets one round on a stronger model. If the loop still can't solve it, `/unstuck` hands the problem to the strongest one.

### What's in it

- **Three ways in:** a new site from a brief, a redesign that carries the old site's content into a new UI, or changes to an existing project without touching its design language
- **QA without an LLM:** lint, type check, build, taste lint and screenshots run from one plain Node script, plus a content check for redesigns, so checking costs almost no tokens. A separate `seo-check.mjs` covers SEO on a running site
- **Token budget guard:** a status line script records Claude Code's 5-hour and weekly usage. Hooks then switch the PO to economy mode, or block new subagents, before the limit runs out
- **Taste memory:** hard bans, weighted preferences and an idea bank live in plain Markdown. The design agents read them, and `/feedback` keeps them up to date
- **Pro and Max profiles:** one flag sets each agent's model, effort and turn limit, plus the budget thresholds

### Quick start

You need Node.js 18+, Git and [Claude Code](https://claude.com/claude-code).

```bash
git clone https://github.com/atabayraktar/personal-tools.git
cd personal-tools/claude-pipeline

# 1. Install agents, commands, skills and hooks into ~/.claude
node install.mjs global --profile pro      # or: max

# 2. Playwright, for screenshots and site extraction
cd ~/.claude/pipeline-scripts
npm init -y && npm i playwright && npx playwright install chromium
cd -

# 3. Check the setup
node install.mjs doctor

# 4. Set up a project
node install.mjs project path/to/project
```

Then open `claude` in the project folder and run `/start`. It looks at the folder, asks a few questions and picks the right command.

The installer changes `~/.claude`. It backs up files it overwrites as `.bak`, leaves existing taste files and templates alone, and adds its hooks to `settings.json` next to yours. If you already have a status line it stays, and the installer prints the one to use for the budget guard. To try it without touching your setup, point `CLAUDE_HOME` at an empty folder.

For a guided install, give [`SETUP.md`](claude-pipeline/SETUP.md) to Claude Code and ask it to follow the steps. `/taste-init` and `SETUP.md` mention paths from my own machine, so pass your own projects folder instead.

### Commands

| Command | Use it to |
|---|---|
| `/start` | Get routed to the right command |
| `/site <brief or url>` | Build a new site, or renew an existing one |
| `/redesign <url>` | Go straight to renewing a live site |
| `/adopt [url]` | Scan and map an existing project, once |
| `/change <request>` | Add a feature or apply client feedback, on its own branch |
| `/feedback <text>` | Fix the current build and teach the pipeline your taste |
| `/unstuck` | Hand a stuck problem to the strongest model, once |
| `/status`, `/budget` | See the project state or token usage |
| `/handoff` | Save the state before `/clear` |
| `/taste-init` | Build the taste profile from past projects |
| `/skills-wire`, `/skillify` | Assign skills to agents, or turn repeated work into a skill |

### Agents

| Agent | Job |
|---|---|
| `planner` | Turns the brief or request into a spec and tasks |
| `design-director` | Sets the visual direction, for new sites and redesigns only |
| `developer-next`, `developer-shopify` | Write the code |
| `qa-runner` | Runs the QA scripts and reports |
| `design-critic` | Judges the result: PASS, or FAIL with a fix list |
| `repo-analyst` | Maps an existing project for `/adopt` |
| `unstuck` | Takes one focused shot at a stuck problem |

Models and limits per agent are in [`profiles/`](claude-pipeline/profiles).

### Layout

```
claude-pipeline/
├── install.mjs     installer: global, profile, project, doctor
├── global/         copied into ~/.claude
│   ├── agents/     the 8 subagents
│   ├── commands/   slash commands
│   ├── scripts/    QA, budget, scan and extraction scripts (no LLM)
│   ├── skills/     Next.js, Shopify and design taste conventions
│   ├── taste/      starter taste files
│   └── templates/  site brief template
├── project/        CLAUDE.md and settings added to each project
├── profiles/       pro.json and max.json
└── docs/           guide, retrospectives and technique notes
```

### More documentation

These are in Turkish, except the retrospectives and technique notes:

- [Pipeline reference](claude-pipeline/README.md): budget thresholds, profiles and how each part works
- [User guide (PDF)](claude-pipeline/docs/Kullanim-Kilavuzu.pdf): diagrams and a sample project
- [Hypercasual design notes (PDF)](claude-pipeline/docs/Hypercasual-Tasarim-Notlari.pdf): ideas for a similar pipeline for mobile games
- [Retrospectives](claude-pipeline/docs/retros) and [technique notes](claude-pipeline/docs/techniques)
