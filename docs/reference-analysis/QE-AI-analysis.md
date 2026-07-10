# QE-AI Reference Repo — Detailed Analysis

> Source: `/tmp/qe-ai-ref` (GitHub: `huyphan13189/QE-AI`). Analysis produced to drive
> content creation for the new gamified QE-learning web app (6 planets / 18 levels / ~90 modules).
> All quoted content is verbatim from the repo (mostly Vietnamese, kept as-is where load-bearing).

---

## 1. Overview

### What the repo is

QE-AI is **two things in one repo**, tightly coupled:

1. **A shared skill library for Quality Engineering (QE)** — 9 "skills" (reusable process references) that work across every AI coding assistant (Claude Code, OpenAI Codex, Gemini CLI, Cursor, Windsurf, GitHub Copilot).
2. **A self-paced training curriculum ("Lộ trình học & ứng dụng AI cho Tester")** that teaches testers to use those skills, organized into 3 competency levels (Foundation → Practitioner → Builder) with hands-on exercises on a shared sample app (Toolshop).

The README's opening line: *"Bộ **skill Quality Engineering (QE)** dùng chung cho mọi AI coding assistant: Claude Code, OpenAI Codex, Gemini CLI, Cursor, và các tool khác."*

### Core architectural idea: one source of truth + thin adapters

Every skill has **exactly one canonical file** at `.claude/skills/<name>/SKILL.md`. Every other tool config (`AGENTS.md` for Codex, `GEMINI.md` for Gemini, `.cursor/rules/*.mdc`, `.windsurf/rules/*.md`, `.github/copilot-instructions.md`) is a **thin adapter** that points back to the canonical file rather than copying it. Edit the skill once, all tools get the update. This "source + adapter" model is itself taught as content (M3.2).

### Repo structure

```
.
├── .claude/skills/<name>/SKILL.md    # CANONICAL skill (source of truth) — 9 skills
├── AGENTS.md                         # Adapter for Codex (+ generic AGENTS.md standard)
├── GEMINI.md                         # Adapter for Gemini CLI
├── .cursor/rules/*.mdc               # Adapters for Cursor (9 files)
├── .windsurf/rules/*.md              # Adapters for Windsurf (9 files)
├── .github/copilot-instructions.md   # Adapter for GitHub Copilot
├── curriculum/                       # The training roadmap
│   ├── README.md                     # Level map / roadmap table
│   ├── HUONG-DAN-HOC.md              # How to actually learn (study guide)
│   ├── MODULE-TEMPLATE.md            # 6-section module template
│   ├── level-1-foundation/           # M1.1–M1.4 + LEVEL-CHECKLIST.md
│   ├── level-2-practitioner/         # M2.1–M2.6 + LEVEL-CHECKLIST.md
│   ├── level-3-builder/              # M3.1–M3.4 + LEVEL-CHECKLIST.md
│   ├── sample-project/               # Toolshop README + BUGS.md
│   └── tham-khao/skill-packs-cong-dong.md  # Community skill-pack reference
├── docs/superpowers/{plans,specs}/   # Design spec + phase-1 plan for the roadmap
└── README.md
```

### Pedagogy / philosophy

The teaching philosophy is remarkably consistent and is the most reusable intellectual asset in the repo. Recurring principles:

- **AI output is a HYPOTHESIS, not truth.** Every skill and module repeats: an LLM is a next-token predictor, not a fact database; it is confidently wrong; you must verify against the real app/spec before trusting. (`M1.1`, `M1.4`, all skills.)
- **The trap-first structure.** Every skill opens with a bold one-line core principle, then "The trap this skill exists to prevent" describing exactly how a naive attempt fails, then a numbered Process, one reference table, red flags, and common mistakes.
- **Speed is the trap.** AI produces plausible, tidy output in seconds — that speed is precisely what makes it dangerous (happy-path bias, invented behavior, always-green tests).
- **Judge by risk covered, not by count.** "30 happy-path cases cover less than 8 that hit boundaries and errors."
- **Learn by hand, not by reading.** *"Mấu chốt: học bằng tay, không chỉ đọc."* Theory sections are deliberately short; most time is hands-on + real-project capstone.
- **Data safety is non-negotiable.** Never paste real PII/credentials/production data into any AI tool; always use synthetic/anonymized data.
- **Human-in-the-loop is mandatory** for any decision that affects a release.

The design/spec docs (`docs/superpowers/specs/2026-07-03-lo-trinh-ai-cho-tester-design.md` and the phase-1 plan) confirm this was a deliberately designed program, not an ad-hoc collection.

**Important scope note:** This repo is exclusively about **AI-assisted QE**. It does NOT teach classical/foundational test design (equivalence partitioning, boundary value analysis as formal techniques, decision tables, state transition, SDLC/STLC, test levels, non-functional testing theory). Those are assumed background. See Gaps (§7).

---

## 2. The Skills — Detailed Breakdown

There are **9 skills** in `.claude/skills/` (the task lists 8 content skills + `writing-qe-skills` is the 9th, meta-skill). Every skill shares the same skeleton: YAML frontmatter (`name`, `description`), `## Overview` (bold core principle), `## The trap this skill exists to prevent`, `## Process` (numbered), one reference table, `## Red flags`, `## Common mistakes`.

The `description` field is deliberately written as "**Use when …**" (triggers/symptoms only, never a process summary) with a "**Not for …**" clause pointing at the nearest neighbor skill — this is what makes the skill auto-activate at the right moment and not double-fire with a sibling.

### 2.1 `prompting-for-qe`
`.claude/skills/prompting-for-qe/SKILL.md` — Foundation-level, maps to **M1.2**.

- **Purpose:** Compose/refine a prompt for any QE task, especially when output comes back generic/rambling/invented/unusable; standardize a working prompt into a reusable template.
- **Core principle (quote):** *"Output quality on any QE task is upper-bounded by the quality of the prompt and context you supply — a vague prompt returns something that reads plausible but is unusable."*
- **The 5-part prompt anatomy** (the central reusable artifact):

  | Element | What to give | Why |
  |---|---|---|
  | Role | Who the model should act as (persona, seniority, focus) | Narrows tone/judgment before content |
  | Context | The real requirement/log/spec + constraints, anonymized | Prevents invented behavior |
  | Task | One clearly scoped instruction | Multiple tasks dilute all of them |
  | Format | Exact output shape (table, Gherkin, JSON schema) | Removes reformatting + ambiguity |
  | Constraints | Count, scope, exclusions, length limits | Bounds an unpredictable response |
  | Examples | 1–2 worked input→output pairs (few-shot) | Locks in shape + consistency |

- **Workflow (5 steps):** state role+task → supply real anonymized context → specify format+constraints → use few-shot when shape must be consistent → iterate before trusting, then save as template.
- **Concrete example provided:** Weak `Write test cases for the login feature.` vs a Strong prompt pasting a real login spec (locks after 5 attempts, password rules, remember-me) and demanding a Markdown table with explicit coverage + "mark anything you infer as 'assumption — confirm'".
- **Learner practices:** turning a one-line ask into a structured 5-part prompt; few-shot; iterating a prompt (not editing output by hand); recognizing what NOT to paste.

### 2.2 `generating-test-cases`
`.claude/skills/generating-test-cases/SKILL.md` — Practitioner, maps to **M2.1**.

- **Purpose:** Turn a requirement/user story/ticket/API-UI spec into test cases; expand coverage; review an AI-produced list. Not for auditing an existing suite.
- **Core principle:** *"AI produces a plausible, tidy list of test cases in seconds — and that speed is the trap."* Default skews happy-path, invents behavior, misses boundary/negative/state cases. *"Judge cases by the risk they cover, not by how many the model produced."*
- **Workflow (5 steps):** ground before generating (ask for **ambiguities/questions first**, not cases; stop if spec too thin) → force coverage dimensions → cut invention+duplication (mark inferred as "assumption — confirm") → verify against real app/API → risk-rank and format (traceable to a requirement line).
- **The 7 coverage dimensions to demand** (key reusable table): Equivalence classes; Boundaries (min, max, zero, empty, just-over/under, off-by-one); Negative/invalid; Error & recovery; State & sequence; Roles & permissions; Data variation (unicode, long, special chars, locale).
- **Learner practices:** getting AI to surface clarifying questions before cases; classifying positive/negative/boundary; deleting invented cases; risk-ranking.

### 2.3 `generating-test-data`
`.claude/skills/generating-test-data/SKILL.md` — Practitioner, maps to **M2.4**.

- **Purpose:** Generate synthetic test data (users/records, seed data, fixtures, bulk/load datasets).
- **Core principle:** *"'looks realistic' is not the same as 'is usable.'"* Three bars: covers boundary+invalid (not just pretty values); every record satisfies the schema; 100% synthetic (zero PII).
- **Workflow (5 steps):** state schema+volume+output format up front → demand every coverage group → verify against schema before trusting → keep synthetic always → save the generation prompt.
- **The 6 coverage groups to demand:** Valid; Boundary (min/max, zero, empty string/array, just-over/under); Invalid (wrong type, missing required, out-of-range, malformed); Unicode & special chars (non-Latin, emoji, quotes/backslashes, whitespace-only); Bulk volume (real N); Relational integrity (valid + dangling FKs, duplicate vs unique).
- **Learner practices:** writing a data-gen prompt with schema+count+format; validating a sample against a real schema/loader; never using prod data.

### 2.4 `designing-test-strategy`
`.claude/skills/designing-test-strategy/SKILL.md` — Practitioner, maps to **M2.2**.

- **Purpose:** Plan testing for a feature/epic/release; write an exploratory test charter; decide what to test first and what to skip.
- **Core principle:** *"A good test strategy is a decision about what to test first and what to skip — not an inventory of everything that could be tested."* *"A strategy earns its name by cutting, not by covering."*
- **Workflow (5 steps):** frame the feature (what's scariest if it breaks) → brainstorm risks then build a likelihood×impact matrix → derive test types + charters from top risks → **cut** (state out-of-scope/deferred — the step AI can't do) → close as a short usable doc (≤1 page).
- **Components of a good test charter table:** Mission (one sentence), Scope in/out, Risks & rating (likelihood×impact), Test types, Test ideas (starting points not a case list), Oracle (how you know it's a bug).
- **Learner practices:** building a simple risk matrix; cutting Priority-3 risks; writing a charter (mission/scope/oracle), not a case list.

### 2.5 `auditing-test-quality`
`.claude/skills/auditing-test-quality/SKILL.md` — Practitioner, maps to **M2.6**.

- **Purpose:** Audit/assess/review coverage & quality of an existing suite; hunt fake tests + un-exercised risk. Not for writing new tests.
- **Core principle:** *"A green suite and high coverage % prove tests RUN, not that they TEST anything."* *"Judge what tests PROVE, not what they touch."*
- **Workflow (5 steps):** inventory + run once → deterministic gap map (shell loop, exclude genuinely-fine-untested, risk-rank the rest) → quality read via 7 lenses (the judgment step, cite `path:line`) → scale via fan-out by area → synthesize (honest verdict + per-lens findings + risk-ranked gap list + value/effort recommendations).
- **The 7 lenses table:** (1) business-logic vs framework; (2) integration/e2e coverage (is anything run against a real DB/network/app?); (3) test value (guards money/security/scoring?); (4) coverage gaps on high-risk code (mind covered-via-parent); (5) isolation/anti-patterns; (6) assertion quality; (7) structure.
- **Red flags of a fake test:** asserts a mock returned what you configured; asserts on i18n keys/test-ids/CSS instead of user-visible behavior; only `toBeDefined`/`not.toThrow`/"renders without crashing"/snapshot; would still pass if the feature were deleted.
- **Learner practices:** spotting tautological/false-safety tests; distinguishing "fake test present" from "risk gap missing"; not trusting coverage %.

### 2.6 `writing-automation-tests`
`.claude/skills/writing-automation-tests/SKILL.md` — Practitioner (advanced/optional), maps to **M2.3**.

- **Purpose:** Write/extend/maintain automated tests (API or UI) with AI; scaffold; convert manual cases to scripts.
- **Core principle:** *"AI writes automated tests fast, but by default it writes tests that pass FOREVER — not tests that fail when there's a bug."* A test only has value if it can go red at the right moment.
- **Workflow (5 steps):** state expected behavior first (input→expected) → generate then READ assertions line by line → **prove the test can fail (run both directions)** → harden for durability (stable selectors, wait-on-condition, isolate state) → maintain deliberately (real bug vs brittle test; never auto-accept AI's "just update the assertion").
- **Checklist for a test worth trusting:** asserts behavior not just status/type; has negative/edge case; stable selectors (`data-testid`/role); no hard-coded sleep; state isolated; you've watched it fail once.
- **Concrete code example** (Playwright + TypeScript): a "duplicate signup email is rejected" test that checks `form-error` text and that submit stays enabled ("didn't silently succeed").
- **Learner practices:** the fail-then-pass proof; replacing brittle selectors; recognizing always-green/tautological tests.

### 2.7 `analyzing-bugs-and-logs`
`.claude/skills/analyzing-bugs-and-logs/SKILL.md` — Practitioner, maps to **M2.5**.

- **Purpose:** Analyze an error log/stack trace/500 to localize root cause, triage severity, write a reproducible bug report; summarize long logs.
- **Core principle:** *"AI summarizes logs and guesses a root cause fast and with total confidence — even when it's wrong."* Output is a HYPOTHESIS to verify by reproduction. Sanitize logs (secrets/PII) before sending.
- **Workflow (5 steps):** sanitize log first (grep `Authorization:`, `password=`, `Bearer`, emails, connection strings) → ask for summary + MULTIPLE ranked hypotheses (not one verdict) → verify by reproduction → write bug report from the confirmed cause → triage by impact×frequency.
- **Bug report structure table:** Title, Environment, Preconditions, Repro steps (numbered/minimal/deterministic), Expected vs Actual (separate), Severity & priority (impact×frequency), Evidence/logs (redacted excerpt).
- **Worked example:** a `NullPointerException` on `order.customer.email` at checkout — the naive "add a null check" vs pushing for alternatives (async load, guest-checkout path, migration-null-record) and reproducing narrows to guest checkout.
- **Learner practices:** demanding 2–3 hypotheses; reproducing before writing; separating "AI hypothesis" wording from "confirmed" wording; redacting.

### 2.8 `building-test-tools-with-api`
`.claude/skills/building-test-tools-with-api/SKILL.md` — Builder, maps to **M3.3**.

- **Purpose:** Automate a repetitive QE task by calling the Claude API/SDK from a script/pipeline (read spec → generate checklist, triage logs in bulk).
- **Core principle:** *"three things quietly kill a 'real' tool: a leaked API key, a hard-coded model ID that goes stale, and uncontrolled cost or reliability."* *"Judge a tool by whether it survives a bad day … not by whether the demo run worked."*
- **Workflow (6 steps):** security first (key from ENV, `.env` in `.gitignore`, never log key) → choose model/params from current docs (store as config, not literal) → structure the request (system prompt + constrained JSON output) → handle errors + cost (try/catch, timeout, retry with backoff, read token usage, cap batch) → verify output like any AI output (parse defensively, validate schema) → package for reuse (CLI/script with params).
- **Concrete code example** (Python + `anthropic` SDK): `generate_checklist(spec_text)` reading `MODEL` from env, printing token usage, defensively `json.loads`-ing and validating the response is a list.
- **Checklist table** (key from ENV; model is config; output constrained; error handling+retry; token estimated+batch capped; output validated).
- **Learner practices:** ENV key handling; config-driven model; error handling; token/cost estimation; defensive parsing.

### 2.9 `writing-qe-skills` (meta-skill)
`.claude/skills/writing-qe-skills/SKILL.md` — Builder, maps to **M3.2**.

- **Purpose:** Package a repeated QE technique into a new shared skill for the repo (or edit/split an existing one; fix why a skill never fires).
- **Core principle:** *"A good skill is a reusable REFERENCE … not a story about the one time you solved a problem."* And the `description` decides activation — it must state WHEN, not summarize WHAT.
- **Workflow (6 steps):** decide it deserves to exist (repeated, non-obvious, broadly applicable — name the trap) → name it as an action (gerund, lower-case-hyphenated) → write description as "Use when …" + "Not for …" → write a dense body (bold principle, trap, numbered process, one table, red flags, mistakes) → generate every adapter → test on a real agent.
- **Touch points table:** the 7 files to touch when adding one skill (`SKILL.md`, `AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/*.mdc`, `.windsurf/rules/*.md`, `README.md` table).
- **Learner practices:** writing a valid SKILL.md; producing at least one adapter; getting an agent to auto-trigger it.

---

## 3. Curriculum Structure

### The 3 levels and their boundaries

Self-paced, competency-based. Everyone starts at Level 1; automation/SDET folks can **test-out** of Level 1 by completing its checklist. All hands-on runs on the Toolshop sample app.

| Level | Modules | "What you can do after" boundary |
|---|---|---|
| **1 · Foundation** (required, all testers incl. manual) | M1.1 AI mindset · M1.2 Prompting · M1.3 AI coding assistant · M1.4 Evaluating AI output | Use AI as a disciplined daily tool, but not yet produce a complete test artifact with AI |
| **2 · Practitioner** | M2.1 Requirement→test cases · M2.2 Test charter/strategy · M2.3 Automation (advanced/optional) · M2.4 Test data · M2.5 Bug/log/triage · M2.6 Audit test quality | Own the full daily test lifecycle with AI, but still a *user* of tools, not a *builder*. Manual testers finishing Level 2 is a complete milestone. |
| **3 · Builder** (advanced branch, needs coding) | M3.1 Dedicated AI test tools · M3.2 Write your own QE skill · M3.3 Call Claude API to build a tool · M3.4 QE pipeline/agent (grand capstone) | Move from *user* of AI to *builder* of QE tooling for the team |

Note the **1:1 mapping** between 8 of the modules and the 8 content skills (M1.2→prompting, M2.1→generating-test-cases, M2.2→designing-test-strategy, M2.3→writing-automation-tests, M2.4→generating-test-data, M2.5→analyzing-bugs-and-logs, M2.6→auditing-test-quality, M3.2→writing-qe-skills, M3.3→building-test-tools-with-api). Modules **without** a backing skill: M1.1, M1.3, M1.4, M3.1, M3.4.

### The MODULE-TEMPLATE (reproduced structure)

Every module follows this exact 6-section shape (`curriculum/MODULE-TEMPLATE.md`):

```
# [Module code] — [Module name]
> Level: [1/2/3] · Bắt buộc (Required): [yes / optional-advanced] · Skill liên quan: [`skill`]

## 1. Mục tiêu năng lực          (Competency objective — "After this, I can…" 2–4 measurable bullets)
## 2. Vì sao & khi nào dùng AI    (Why & when to use AI here — real benefits + traps + when NOT to)
## 3. Lý thuyết ngắn             (Short theory — 1–2 pages, with examples)
## 4. Hands-on trên sample project (Step-by-step on Toolshop: context/input · ≥1 copyable prompt · expected result)
## 5. Checklist năng lực          (Competency checklist — table with "Tự đánh giá"/Self + "Reviewer" columns)
## 6. Capstone — áp vào dự án thật (Capstone — apply the skill to your REAL project; what to submit to reviewer)
```

The learning loop (`HUONG-DAN-HOC.md`): read objective → understand when to use AI → practice on Toolshop (with the skill running in the background as a guardrail) → self-score checklist → apply to real project → reviewer ticks to level up.

### How checklists / assessments work

- **Two practice tracks, both required:** Toolshop (safe practice, shared ground, pre-written prompts, zero risk) and a **real-project capstone** (proves you *transferred* the skill; reviewer grades mainly here).
- **Per-module checklist** with two columns: `Tự đánh giá` (self) and `Reviewer`.
- **Level-up mechanism:** tick all required criteria in every module's checklist + do **one grand capstone** at end of level, then have a **QE senior/lead tick the Reviewer column** (the real gate).
- **Solo learners:** each `LEVEL-CHECKLIST.md` ships an **"AI pre-grading" prompt** — e.g. *"Đóng vai QE lead, chấm bài này theo từng tiêu chí trong checklist Level 1, chỉ ra chỗ chưa đạt và cần bổ sung gì. Đừng khen chung chung."* Order: self-assess → AI pre-grade → human reviewer.
- Each `LEVEL-CHECKLIST.md` opens with a **"What you can do after Level N"** block (target + boundary) and a level-up rollup table.

### The skill runs as a background guardrail while learning

A distinctive pedagogical move (`HUONG-DAN-HOC.md` §4): the skills are **not documents to read** — they are an "AI coach running in the background." When a learner does hands-on with an adapter-installed tool, the skill auto-activates via its `description` (e.g. typing "sinh test case cho story này" triggers `generating-test-cases`, which forces boundary/negative coverage instead of a happy-path list). *"Học và guardrail đi cùng nhau."*

---

## 4. Sample Project

### What it is

**Toolshop** = `practice-software-testing` by testsmith-io — an OSS practice app: Angular UI + Laravel REST API + Swagger. Run via:

```bash
git clone https://github.com/testsmith-io/practice-software-testing.git
cd practice-software-testing
docker compose up -d      # UI: http://localhost:4200 · API: http://localhost:8091
```

Swagger at `http://localhost:8091/api/documentation`. Chosen because it has UI + API + sample data (practice every QE stage), small enough to run locally, "real enough to not be a toy." **The repo never modifies Toolshop source** — exercises exploit existing behavior/weaknesses and "requirement scenarios."

### Seeded scenarios / bugs (`sample-project/BUGS.md`)

Six scenarios, each tied to a module. Note these are "requirement scenarios," not guaranteed live bugs — the doc warns Toolshop behavior changes by version, so learners re-confirm on their clone (and if fixed, treat it as a requirement-analysis exercise).

| # | Area | Scenario / weakness | Used in |
|---|---|---|---|
| **S1** | Checkout | "Apply discount code" user story omits expired-code / wrong-code cases → requirement analysis material | M2.1 |
| **S2** | Product search | Vague requirement on empty search / special chars → test charter design | M2.2 |
| **S3** | API `POST /products` | Missing validation for negative price / required fields → write automation to prove it | M2.3, M3.3, M3.4 |
| **S4** | User/brand data | Needs diverse test data (boundary, unicode, bulk) | M2.4 |
| **S5** | Order missing field | 500 error log / stacktrace → practice AI triage | M2.5 |
| **S6** | Bundled test suite | A few tautological / assertion-less tests → practice auditing | M2.6 |

### How it's used

Each module's Section 4 walks the learner step-by-step against the relevant scenario, providing a **copyable prompt** and a **reference answer** (with the caveat that real numbers depend on the clone). Example flows: M2.1 uses the S1 discount story to practice "clarifying questions first → classified cases → verify on real UI → keep/fix/discard table"; M2.3 writes a Playwright API test proving S3's negative-price hole; M2.6 has learners **create a deliberately-broken sample suite** (`sample-suite/checkout.spec.js` with 3 fake tests) then audit it.

---

## 5. Reusable Content Assets — Inventory

Legend: **Reuse** = usable near-verbatim (may need translation/reskin); **Adapt** = strong base, needs restructuring/expansion for the game; **New** = must be created fresh for the new app.

| Asset (path) | Type | Verdict | Notes for the webapp |
|---|---|---|---|
| 5-part prompt anatomy table (`prompting-for-qe`) | Reference table | **Reuse** | Core Planet-2 teaching artifact; great as an interactive "prompt builder" widget |
| Weak vs strong prompt example (`prompting-for-qe` / M1.2) | Worked example | **Reuse** | Perfect for a before/after game mechanic |
| 7 coverage dimensions table (`generating-test-cases`) | Reference table | **Reuse** | Doubles as a checklist mini-game; overlaps classical EP/BVA (bridge to Planet 1) |
| 6 test-data coverage groups (`generating-test-data`) | Reference table | **Reuse** | Data-gen exercise scaffolding |
| Test charter components table + risk matrix (`designing-test-strategy`/M2.2) | Reference table | **Reuse** | Risk matrix is a strong interactive drag-to-quadrant mechanic |
| 7 lenses + fake-test red flags (`auditing-test-quality`) | Reference table | **Reuse** | "Spot the fake test" is an ideal game level |
| Tautological test code example (M2.6, `calcTotal` mock) | Code snippet | **Reuse** | Verbatim quiz item |
| "Test worth trusting" checklist + Playwright example (`writing-automation-tests`) | Checklist + code | **Reuse** | Needs a runnable sandbox to be fully gamified |
| Bug report structure table (`analyzing-bugs-and-logs`/M2.5) | Template | **Reuse** | Bug-report template + fill-in exercise |
| NPE hypotheses example (`analyzing-bugs-and-logs`) | Worked example | **Reuse** | "Pick the right hypothesis" mechanic |
| Claude-API tool checklist + Python example (`building-test-tools-with-api`/M3.3) | Checklist + code | **Reuse** | Builder-planet content; keep model-id-from-config guidance |
| SKILL.md structure + touch-points table (`writing-qe-skills`/M3.2) | Meta template | **Adapt** | Repo-specific "source+adapter" model; adapt to teach skill-authoring generally |
| MODULE-TEMPLATE 6-section shape | Structural template | **Adapt** | Excellent module scaffold; map its 6 sections onto the game's module UI |
| Level checklists + AI-pre-grading prompts | Assessment | **Adapt** | Convert to XP/badge gates + auto-grader; the reviewer gate becomes optional social/mentor layer |
| Toolshop + BUGS.md S1–S6 scenarios | Practice fixtures | **Adapt** | Keep as the hands-on backbone; but the game likely needs its own embedded sandboxes so learners don't all need Docker |
| Community skill-packs reference + safe-adoption checklist | Reference doc | **Adapt** | Good Builder-planet reading; list will age, keep the checklist |
| All 12 Vietnamese module bodies (theory + traps) | Prose | **Adapt** | High-quality prose; chunk into micro-lessons; translate if app is bilingual |
| Classical test design theory (EP/BVA/decision tables/state transition) | — | **New** | Not present — see Gaps |
| SDLC/STLC, test levels, test types theory | — | **New** | Not present |
| Non-functional testing (performance/security/accessibility) depth | — | **New** | Only named, never taught |
| Domain-specific tracks (mobile, API design, CI/CD depth) | — | **New** | Not present |
| Gamification layer (XP, streaks, planets, boss levels, narrative) | — | **New** | Repo is linear docs, zero game mechanics |
| Runnable in-browser code sandboxes / auto-graders | — | **New** | Repo relies on local Docker + human reviewer |

---

## 6. Mapping Table — Repo content → New app structure

The new app plan: **6 planets / 18 levels / ~90 modules**, with **Planet 2 = "AI-Powered"** built on these 8 skills. Mapping the repo's assets to that structure:

### Planet 2 (AI-Powered) — direct home of the 8 skills

| New app (Planet 2) sub-area | Repo skill | Repo module (curriculum) | Reuse strength |
|---|---|---|---|
| AI mindset for testers | — (no skill) | M1.1 Tư duy AI cho tester | Adapt (intro lesson) |
| Prompting for QE | `prompting-for-qe` | M1.2 | Reuse (near-verbatim) |
| Using AI coding assistants safely | — (no skill) | M1.3 | Adapt |
| Evaluating/verifying AI output | — (no skill) | M1.4 (4 verification techniques table + 5-line checklist) | Reuse |
| Requirement → test cases with AI | `generating-test-cases` | M2.1 | Reuse |
| Test strategy / charter with AI | `designing-test-strategy` | M2.2 | Reuse |
| Automation with AI | `writing-automation-tests` | M2.3 | Reuse (needs sandbox) |
| Test data generation with AI | `generating-test-data` | M2.4 | Reuse |
| Bug/log analysis & triage with AI | `analyzing-bugs-and-logs` | M2.5 | Reuse |
| Auditing test quality | `auditing-test-quality` | M2.6 | Reuse |

### Other planets — where the Builder + support content lands

| New app planet (likely) | Repo content that maps here | Notes |
|---|---|---|
| Planet 1 — Foundations (classical QE) | Partial overlap only: coverage dimensions, boundary/EP vocabulary in `generating-test-cases`; charter/oracle concepts in `designing-test-strategy` | Most of Planet 1 is **New** (see Gaps) |
| Planet 2 — AI-Powered | All 8 skills + M1.1–M2.6 | Core reuse |
| Planet 3+ — Automation / Tooling / "Builder" | `building-test-tools-with-api` (M3.3), `writing-qe-skills` (M3.2), M3.1 dedicated AI tools, M3.4 pipeline/agent, community skill-packs doc | Advanced-track content; strong reuse for an "AI builder" planet |
| Cross-cutting — Assessment/meta | MODULE-TEMPLATE, LEVEL-CHECKLIST pattern, AI-pre-grading prompts, source+adapter model | Adapt into game's progression + grading engine |

**Recommendation:** the 8 skills + M1.x/M2.x give you roughly **10 module-equivalents of finished Planet-2 content**, plus 4 Builder modules. That is a substantial head-start on Planet 2 but only a thin slice of the other 5 planets / ~90 modules.

---

## 7. Gaps — What the new app needs that this repo does NOT provide

This repo is **AI-QE only**. For a 6-planet / 18-level / ~90-module curriculum, the following are entirely or largely missing:

1. **Classical test design techniques (as first-class theory):** Equivalence Partitioning and Boundary Value Analysis are *used as vocabulary* inside AI prompts but never *taught* as formal techniques with their own worked derivations. No **decision tables**, **state transition testing**, **pairwise/combinatorial**, **cause-effect graphing**, **error guessing** as structured lessons.
2. **SDLC / STLC and test process fundamentals:** No coverage of software/test life cycles, test levels (unit/integration/system/acceptance), test types taxonomy, entry/exit criteria, test planning documents (formal test plan vs charter), traceability matrices.
3. **Non-functional testing depth:** Performance, load, security, accessibility, usability, compatibility are *named in lists* (e.g. in `designing-test-strategy`) but never taught with technique/tooling depth.
4. **Manual/exploratory testing craft beyond charters:** Session-based test management, heuristics (SFDIPOT, CRUD, tours), bug advocacy beyond the report template.
5. **Test management & metrics:** Coverage models, defect metrics, risk-based prioritization theory (only a light 2×2 matrix), reporting/dashboards.
6. **Automation fundamentals (non-AI):** Framework design (POM), CI/CD pipelines, test-runner setup, flakiness management beyond the "stable selector / wait-on-condition" tips, API testing fundamentals independent of AI.
7. **Domain/tech breadth:** Mobile testing, database/SQL testing, microservices/contract testing, cloud, observability.
8. **Soft skills / role progression:** Communication, working with dev/PO, career ladders — none present.
9. **Gamification & delivery mechanics:** No XP, levels-as-game, streaks, planets, narrative, boss challenges, leaderboards, badges. The repo is linear Markdown.
10. **Runnable/auto-graded practice:** All hands-on assumes a local Docker Toolshop and a **human reviewer**. No in-browser sandbox, no auto-grader, no instant feedback loop — essential for a self-serve gamified web app.
11. **Language:** Content is Vietnamese (skills' SKILL.md bodies are English; curriculum is Vietnamese). If the app is English or bilingual, translation/localization is needed.

**Bottom line:** the repo fully furnishes **Planet 2 (AI-Powered)** and much of a Builder/AI-tooling track, contributes fragments to Planet 1, and provides **none** of the classical-QE foundations, non-functional depth, gamification layer, or auto-grading infrastructure the other ~4–5 planets require.

---

## 8. Key Quotable Content (high-quality, reusable verbatim)

### Q1 — The 5-part prompt anatomy (from `prompting-for-qe`)
> | Element | What to give | Why |
> |---|---|---|
> | Role | Who the model should act as | Narrows tone and judgment before any content |
> | Context | The real requirement/log/spec, plus constraints, anonymized | Prevents invented behavior filling the gaps |
> | Task | One clearly scoped instruction | Multiple tasks in one prompt dilute all of them |
> | Format | Exact output shape (table, Gherkin, JSON schema) | Removes reformatting work and ambiguity |
> | Constraints | Count, scope, exclusions, length limits | Bounds an otherwise unpredictable response |
> | Examples | 1–2 worked input → output pairs (few-shot) | Locks in shape and consistency across runs |

### Q2 — Weak vs Strong prompt, same task (from `prompting-for-qe`)
> **Weak:** `Write test cases for the login feature.`
>
> **Strong:**
> ```
> You are a senior QA analyst. Below is the actual login spec:
> [paste spec: email+password; locks for 15 min after 5 failed attempts;
> password min 8 chars, 1 upper, 1 digit; "remember me" keeps session 30 days].
>
> Produce test cases as a Markdown table: | ID | Type (pos/neg/boundary) | Steps | Expected |.
> Cover boundaries (attempt 4/5/6, password length 7/8), negatives (locked account,
> wrong password, malformed email) and the remember-me session. Do NOT assert any
> behavior not stated above; mark anything you infer as "assumption — confirm".
> ```

### Q3 — 7 coverage dimensions to demand (from `generating-test-cases`)
> | Dimension | Ask for |
> |-----------|---------|
> | Equivalence classes | One representative per class, not five near-duplicates |
> | Boundaries | min, max, zero, empty, just-over/just-under, off-by-one |
> | Negative / invalid | wrong type, missing required, malformed, out-of-range |
> | Error & recovery | what happens on failure, retry, timeout, partial success |
> | State & sequence | order-dependent flows, concurrent actions, transitions |
> | Roles & permissions | each role, unauthorized access, privilege boundaries |
> | Data variation | unicode, very long, special chars, locale, format edge cases |

### Q4 — Test-case table format (from M1.2, copyable few-shot)
> | ID | Tiền điều kiện | Bước thực hiện | Kết quả mong đợi |
> |----|-----------------|------------------|---------------------|
> | TC01 | Ở trang Register, chưa nhập gì | Bấm nút Register | Hiển thị lỗi "required" ở tất cả trường bắt buộc, không điều hướng trang |

### Q5 — Simple risk matrix (from M2.2 / `designing-test-strategy`)
> | | Ảnh hưởng thấp (Low impact) | Ảnh hưởng cao (High impact) |
> |---|---|---|
> | **Khả năng xảy ra cao (High likelihood)** | Ưu tiên 2 | **Ưu tiên 1 — test trước** |
> | **Khả năng xảy ra thấp (Low likelihood)** | Ưu tiên 3 — có thể bỏ qua | Ưu tiên 2 |

### Q6 — Tautological test to recognize (from M2.6 / `auditing-test-quality`)
> ```js
> // Test này PASS mãi mãi và không bảo vệ được gì
> it("tính tổng đơn hàng đúng", () => {
>   const calcTotal = jest.fn().mockReturnValue(100);
>   const result = calcTotal(cartItems);
>   expect(result).toBe(100); // ← chỉ assert lại giá trị vừa mock ra, không test logic tính tổng thật
> });
> ```
> Quick test: if the asserted value matches 1-to-1 the value you just set/mocked in *arrange*, with no transformation by real code — it's almost certainly tautological.

### Q7 — Bug report structure (from M2.5 / `analyzing-bugs-and-logs`)
> | Section | What it must contain |
> |---|---|
> | Title | One line: symptom + affected area, specific enough to search for later |
> | Environment | Version/build, OS/browser/device, env, relevant flags |
> | Preconditions | Account state, data setup, or config needed before the repro |
> | Repro steps | Numbered, minimal, deterministic — another person can follow them cold |
> | Expected vs. actual | What should happen vs. what actually happens, stated separately |
> | Severity & priority | Impact × frequency, not gut feeling; blocking vs. workaround |
> | Evidence / logs | Redacted excerpt, screenshot, or trace — enough to confirm |

### Q8 — Filled bug-report reference answer (from M2.5, verbatim skeleton)
> ```
> Tiêu đề: Đặt hàng thiếu `product_id` → API trả 500 thay vì lỗi validate 422
> Môi trường: Toolshop local (docker compose), API http://localhost:8091, Laravel backend
> Bước tái hiện:
>   1. POST http://localhost:8091/api/invoices
>   2. Body: { "quantity": 2 }  (thiếu field "product_id")
>   3. Header: Content-Type: application/json, Authorization: Bearer <token test>
> Kết quả mong đợi: HTTP 422 kèm message validate rõ ràng
> Kết quả thực tế: HTTP 500, response body "Server Error"
> Mức độ: High — chặn một request hợp lệ về mặt UX, lộ stacktrace, 5/5 lần thử
> Ghi chú nguyên nhân (đã xác nhận qua tái hiện, KHÔNG phải khẳng định của AI): ...
> ```

### Q9 — The 5-line AI-output verification checklist (from M1.4)
> ```
> ☐ Đã chạy thử / đối chiếu trên app thật (không suy luận suông)
> ☐ Mọi field, hành vi, thông báo lỗi AI nhắc tới đều tồn tại thật, đúng như mô tả
> ☐ Không còn case trùng lặp coverage với case khác trong cùng bộ
> ☐ Đã liệt kê boundary/negative quan trọng còn thiếu (rỗng, giá trị biên, ký tự đặc biệt, unicode)
> ☐ Đã hỏi lại AI ít nhất 1 lần để nó tự chỉ ra điểm yếu trong chính output của nó
> ```

### Q10 — API-tool trustworthiness checklist (from `building-test-tools-with-api`)
> | Check | Why it matters |
> |-------|-----------------|
> | Key read from ENV, never hard-coded | Prevents leaks on commit, sharing, or screen-share |
> | Model is config, not a hard-coded ID | Avoids silently running a stale/deprecated model |
> | Output format constrained (e.g., JSON) | Makes the response reliably parseable |
> | Error handling & retry with backoff | One transient failure doesn't kill a whole batch |
> | Token usage estimated & batch capped | No surprise bill from a bulk run |
> | Output validated before use | Stops a hallucinated response from corrupting QE data |

### Q11 — Playwright "prove it fails" example (from `writing-automation-tests`)
> ```ts
> test("duplicate signup email is rejected", async ({ page, request }) => {
>   await request.post("/api/signup", { data: { email: "dup@x.com", password: "x" } });
>   await page.getByTestId("email-input").fill("dup@x.com");
>   await page.getByTestId("password-input").fill("x");
>   await page.getByTestId("signup-submit").click();
>   await expect(page.getByTestId("form-error")).toHaveText(/already registered/i);
>   await expect(page.getByTestId("signup-submit")).toBeEnabled(); // didn't silently succeed
> });
> ```

---

## Appendix — File index (all absolute paths under `/tmp/qe-ai-ref`)

- Skills: `/tmp/qe-ai-ref/.claude/skills/{prompting-for-qe, generating-test-cases, generating-test-data, designing-test-strategy, auditing-test-quality, writing-automation-tests, analyzing-bugs-and-logs, building-test-tools-with-api, writing-qe-skills}/SKILL.md`
- Adapters: `AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/*.mdc` (9), `.windsurf/rules/*.md` (9)
- Curriculum root: `/tmp/qe-ai-ref/curriculum/{README.md, HUONG-DAN-HOC.md, MODULE-TEMPLATE.md}`
- Level 1: `/tmp/qe-ai-ref/curriculum/level-1-foundation/{M1.1-tu-duy-ai-cho-tester, M1.2-prompting-cho-qe, M1.3-dung-ai-coding-assistant, M1.4-danh-gia-output-ai}.md` + `LEVEL-CHECKLIST.md`
- Level 2: `/tmp/qe-ai-ref/curriculum/level-2-practitioner/{M2.1-phan-tich-requirement-sinh-test-case, M2.2-thiet-ke-test-charter, M2.3-automation-co-ai-ho-tro, M2.4-sinh-quan-ly-test-data, M2.5-phan-tich-bug-log-triage, M2.6-audit-chat-luong-test-suite}.md` + `LEVEL-CHECKLIST.md`
- Level 3: `/tmp/qe-ai-ref/curriculum/level-3-builder/{M3.1-dung-ai-test-tool-chuyen-dung, M3.2-viet-skill-qe-rieng, M3.3-goi-claude-api-build-cong-cu, M3.4-xay-agent-pipeline-qe}.md` + `LEVEL-CHECKLIST.md`
- Sample project: `/tmp/qe-ai-ref/curriculum/sample-project/{README.md, BUGS.md}`
- Reference: `/tmp/qe-ai-ref/curriculum/tham-khao/skill-packs-cong-dong.md`
- Design docs: `/tmp/qe-ai-ref/docs/superpowers/{specs/2026-07-03-lo-trinh-ai-cho-tester-design.md, plans/2026-07-03-lo-trinh-ai-cho-tester-giai-doan-1.md}`
