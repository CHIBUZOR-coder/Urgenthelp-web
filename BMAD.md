# BMAD-METHOD

[BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) ("Breakthrough Method of Agile AI-Driven Development") is installed in this repo. It's a framework of AI agents and guided workflows that cover the software lifecycle — research, planning (PRD/brief/architecture/UX), breaking work into stories, implementation, code review, and retrospectives — each as a Claude Code **skill** you invoke by name.

It's a toolset sitting alongside the app code, not a dependency of it. Nothing in `src/` depends on it, and the Vite build is unaffected.

## What was installed

- **Version:** BMAD-METHOD v6.12.4 (stable), module `bmm` ("BMad Method" — the core planning/build module)
- **Target tool:** Claude Code — skills installed to `.claude/skills/` (29 skills)
- **Engine files:** `_bmad/` — templates, config, and scripts the skills read from. Don't hand-edit files under here; use `bmad-customize` instead (see below).
- **Config:** `_bmad/core/config.yaml` and `_bmad/bmm/config.yaml` — project name `Urgenthelp-web`, user name `HomePC`, language `English`.
- **Output folder:** `_bmad-output/` (not created yet — appears the first time an agent writes a document). Planning docs land in `_bmad-output/planning-artifacts`, implementation docs (stories, sprint status, reviews) in `_bmad-output/implementation-artifacts`.

A **v7 preview (alpha)** also exists upstream with a different skills-based install (`npx skills add bmad-code-org/BMAD-METHOD`), but it has breaking changes expected and was **not** installed here — v6.12.4 stable is what's in this repo.

## How to use a skill

Skills live in `.claude/skills/<name>/SKILL.md`. In Claude Code you can either:
- Type `/<skill-name>` (e.g. `/bmad-help`), or
- Just describe what you want in plain language — Claude Code matches your request against each skill's trigger description and invokes the right one automatically.

If you don't know where to start, run **`/bmad-help`** — it reads your current project state and tells you what to do next.

## The 5 agent personas

These put Claude "in character" as a specific role with that role's judgment and menu of actions. Talk to them by name or by what you need.

| Skill | Persona | Role |
|---|---|---|
| `bmad-agent-analyst` | **Mary** | Market/domain research, competitive analysis, requirements discovery |
| `bmad-agent-pm` | **John** | Product manager — PRD creation and requirements discovery |
| `bmad-agent-architect` | **Winston** | System architect — technical design and architecture decisions |
| `bmad-agent-ux-designer` | **Sally** | UX designer — design system and UI specification |
| `bmad-agent-dev` | **Amelia** | Senior engineer — implements stories and code changes |

Example: *"talk to Winston about the API client architecture"* invokes the architect persona instead of a generic response.

## All installed skills, by what they're for

**Planning documents** (research → spec → requirements)
| Skill | Function |
|---|---|
| `bmad-product-brief` | Create, update, or validate a product brief |
| `bmad-prfaq` | Amazon-style "Working Backwards": write the press release first, then an FAQ, to pressure-test a product concept |
| `bmad-prd` | Create, update, or validate a PRD |
| `bmad-spec` | Condense an idea/brief/PRD/transcript into a short SPEC.md other skills build from |
| `bmad-architecture` | Record the architecture decisions that keep separately-built parts of the system consistent |
| `bmad-ux` | Capture UX vision as `DESIGN.md` (how it looks) and `EXPERIENCE.md` (how it behaves) |
| `bmad-deep-recon` | Research a topic three ways: draft a prompt for an external tool, summarize an existing report, or run parallel web searches here |

**Breaking work down & tracking**
| Skill | Function |
|---|---|
| `bmad-create-epics-and-stories` | Break requirements into epics and user stories |
| `bmad-sprint-planning` | Check planning is implementation-ready, generate/validate/repair the sprint status file |
| `bmad-correct-course` | Assess a significant mid-sprint change against the PRD/epics/architecture/UX and produce a change proposal |

**Building & reviewing code**
| Skill | Function |
|---|---|
| `bmad-build` | Turn a story/issue/feature request into working, reviewed, verified code |
| `bmad-build-auto` | One iteration of an unattended development loop |
| `bmad-code-review` | Run several independent reviewers in parallel over a diff, then triage findings |
| `bmad-review` | Run specific review lenses (adversarial, edge-case, verification-gap, structure, prose) over code or docs — only when explicitly asked to "review" |
| `bmad-walkthrough` | Walk a human through reviewing a commit/PR/file: what it's for, what to check, how to test it |
| `bmad-qa-generate-e2e-tests` | Generate automated API and end-to-end tests for an implemented feature |
| `bmad-retrospective` | Review a completed epic against its evidence (spec, stories, diffs, commits) and decide accept/reject with action items |

**Ideation & critique**
| Skill | Function |
|---|---|
| `bmad-brainstorming` | Facilitate a brainstorm using creative-thinking techniques |
| `bmad-forge-idea` | Pressure-test a half-formed idea via a questioning conversation with different personas |
| `bmad-advanced-elicitation` | Push a draft through deeper critique methods (Socratic, first-principles, pre-mortem, red-team, etc.) |
| `bmad-party-mode` | Put multiple installed agents (or custom personas) in one conversation together, in character |

**Setup & meta**
| Skill | Function |
|---|---|
| `bmad-help` | Reads current state, answers BMAD questions, recommends what to do next |
| `bmad-project-context` | Set up/refresh/audit this repo's agent instructions (`AGENTS.md`); also records agent mistakes as pitfalls |
| `bmad-customize` | Write/update customization overrides for an installed skill's behavior, without hand-editing its files |

## Things worth knowing

- **Nothing is committed yet.** `.claude/skills/` and `_bmad/` are currently untracked in git. Decide as a team whether to commit them (so everyone gets the same agents/skills via `git pull`) or add them to `.gitignore` (treat BMAD as personal local tooling). I haven't made that call for you.
- **`bmad-review` and `bmad-code-review` won't run unprompted.** Per their own trigger rules, they only activate when you explicitly ask for a review — they won't fire just because code changed.
- **Config is per-project**, not per-user: `_bmad/core/config.yaml` / `_bmad/bmm/config.yaml` control the project name, output language, and where planning/implementation docs get written. Edit these directly if you want to change them, or re-run the installer with `--set bmm.<key>=<value>`.
- **To update later:** `npx bmad-method install --action update` (or just `npx bmad-method install` again — it detects the existing install).
- **Full docs:** https://bmadcode.com/ · Discord: https://discord.gg/gk8jAdXWmj
