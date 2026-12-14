# The Toyota Production System, Applied to Agentic Software Engineering

**Setting:** agents write and test the code; the human defines requirements and approves the final result.
**Question:** what can TPS teach a developer building such a process?

> Research note: the harness's built-in `web\_search` tool was down (missing API key), so
> live research was done over direct HTTP: Hacker News (Algolia API), PyPI, arXiv,
> martinfowler.com, thenewstack.io, GitHub raw/API. All URLs below were fetched and
> verified on 2026-11-10. Books are cited without links. See §8 for field evidence.

Here's a github repo that may be somewhat helpful in implementing something similar for recursive-mode: [https://github.com/aurelienbobenrieth/agentlint ](https://github.com/aurelienbobenrieth/agentlint)

and [https://github.com/harrysolovay/traits-poc](https://github.com/harrysolovay/traits-poc)

---

## 1. The core reframe: you are no longer the worker — you are the line designer

The single most important TPS lesson for the agentic era is a change of identity.

In mass production, the operator *does the work*. In TPS, Taiichi Ohno's obsession was
designing a **production system** where machines do the work autonomously and humans do
two higher-order jobs:

1. **Define value** (what the customer actually wants), and
2. **Respond to exceptions and improve the system** (andon, kaizen).

Your described setup — "agents write the code, test it; I define requirements and approve
the result" — is *exactly* this structure. Which means the relevant body of knowledge is
no longer "how do I write good code" but **"how do I design a production line whose**
**workers are non-deterministic, extremely fast, infinitely patient, and occasionally**
**confidently wrong."**

TPS is the most battle-tested theory of such lines in existence. Ohno's insight maps
almost line-for-line:

| Ohno's machine                                                    | Your agent                                                              |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Fast, tireless, cheap per unit                                    | Fast, tireless, cheap per token                                         |
| Cannot judge whether its output has value                         | Cannot judge whether its output has value                               |
| Must be given the ability to detect its own errors and **stop**   | Must be given executable oracles (tests, compilers, linters) and the **duty to stop** |
| Human's job: design the line, respond to stops, improve standards | Human's job: define requirements, review, encode fixes into the process |

Two corollaries fall out immediately:

- **Generation is no longer the constraint; validated throughput is.** Code output is now
   nearly free. What is scarce is *human attention* — writing good requirements and
   approving results. TPS is fundamentally a theory of managing flow through constraints,
   so the whole line should be tuned to maximize **approved, defect-free changes per unit of**
   **your attention**, not lines of code per day.
- **Every defect that reaches your review is a process failure, not an agent failure.**
   In TPS, blaming the worker is banned; the standard, the tooling, or the line design is
   at fault. If an agent repeatedly produces a class of bad output, the fix belongs in the
   *system* (a rule, a test, a template, a guardrail), not in a sterner prompt for that
   one task.

---

## 2. Concept-by-concept mapping

### 2.1 Jidoka (自働化) — "automation with a human touch"

**TPS:** machines are given the ability to detect an abnormality and stop themselves;
the line stops rather than passing a defect downstream. This is the first of the two TPS
pillars (with Just-in-Time).

**Agentic translation — the highest-leverage concept in this entire mapping:**

- Every agent task must run against **executable oracles**: compile, typecheck, lint,
   unit tests, integration tests, and — critically — **acceptance tests derived from the**
   **requirement before implementation starts**.
- The agent's instructions must make stopping *correct*: "If tests fail and you cannot fix
   the cause within N attempts, stop and report the failure with logs. Do not modify tests
   to make them pass. Do not work around failures." An agent that silently weakens a test
   is a machine with its stop button disconnected.
- **Poka-yoke the tests themselves**: make test files read-only (or a separate agent's
   property) relative to the coding agent; forbid `skip`, `xfail`, snapshot-blanking via
   lint rules. In TPS terms, the stop button must be physically impossible to tape down.
- "With a human touch" also means the *escalation path*: jidoka stops are not errors, they
   are the system working. An agent that says "I'm blocked, here's why, here are the two
   candidate interpretations" is a *good* outcome — design the process so this is cheap and
   rewarded, not punished.
- **Loop detection ("Meta-ANDON"):** the most common agent failure is not one wrong output
   but the *whack-a-mole loop* — fix one error, hit another, retry forever. Addy Osmani
   calls it the "two steps back" pattern; the open-source Andon tool (see §8) detects it
   structurally. Install an explicit circuit breaker: after N failed attempts at the same
   red check, the agent must stop and escalate with logs, not keep flailing.

### 2.2 Andon — make problems visible, give the line a cord

**TPS:** any worker can pull a cord; a board shows where; the team lead responds
*immediately* to fix the system.

**Agentic translation:**

- A live status view of all running agents: running / blocked / failed / awaiting review.
   No silent hangs; timeouts are andon events.
- Notifications the moment an agent stops itself (jidoka fires) — not at the end of a day.
- The human can always "pull the cord" too: interrupt/kill any agent run cheaply.
- **The response discipline is the point.** In Toyota, an andon pull triggers a fix to the
   *process*, not just unblocking the task. When an agent fails, ask: what standard,
   guardrail, or test was missing that let this failure happen? Then install it.

### 2.3 Poka-yoke — mistake-proofing

**TPS:** design the process so errors are impossible or instantly obvious (guided parts,
counters, limit switches). Cheap prevention beats expensive inspection.

**Agentic translation** — this is where a developer's leverage is enormous, because
software poka-yoke is nearly free:

- Type systems, strict compiler settings, linters as *physical* constraints on agent output.
- CI gates that make "merge without green tests" impossible, not merely discouraged.
- Sandboxes/permissions: agents can't touch production data, can't push to main, can't
   delete what they didn't create.
- Schema-validated structured outputs: an agent's "report" is a typed object
   (files changed, tests run, test results, known gaps), not prose that can hand-wave.
- Golden files/fixtures that detect unintended behavior changes.
- Templates that make omission visible: a spec with an unfilled "Acceptance criteria"
   section fails validation before any agent is launched.

Rule of thumb: **for every defect you catch in review, install a poka-yoke so that class**
**of defect becomes un-shippable.** Review comments that don't become guardrails are waste
you will pay again.

A prioritization ladder for countermeasures (used by the Andon project, §8 — very Toyota):
always aim as high as you can —
**L1 poka-yoke** (make it impossible: types, compile errors, permissions) >
**L2 auto-detect** (tests, CI checks, lint rules) >
**L3 standardize** (docs, templates, checklists) >
**L4 alert** (comments, reminders).
Most teams stop at L3–L4; TPS says climb to L1–L2.

### 2.4 Built-in quality vs. inspected-in quality

**TPS:** quality cannot be *inspected into* a product at the end; it must be *built in*
at each process. The three principles: **don't accept defects, don't make defects, don't**
**pass defects on.**

**Agentic translation — and a warning about your described process:**

"I approve the final result" is, on its own, the mass-production trap: final inspection as
the only quality gate. Your approval should be the *last confirmation*, not the *first*
*detection*. Concretely, apply the three principles at every handoff:

| Station                  | Don't accept                                                                | Don't make                                            | Don't pass on                                         |
| ------------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| Requirement → plan       | Plan agent rejects ambiguous specs (asks questions)                         | Plan covers acceptance criteria explicitly            | Human checkpoints the plan before code                |
| Plan → code              | Coding agent requires green baseline (tests pass before it starts)          | Self-check loop: compile/lint/test after every change | Only submits when full suite is green + honest report |
| Code → review            | Review gate requires machine evidence (CI green, demo artifact), not claims | —                                                     | Human approves behavior, not just diff                |
| Review → merge/next task | Merge only via protected path                                               | Post-merge smoke test                                 | Kaizen entry logged if anything surprised you         |

The requirement stage deserves special emphasis: **acceptance criteria as executable**
**tests, written (or drafted and approved by you) before implementation.** This is the
agentic version of the design drawing + gauge: it converts your approval from a subjective
read of a diff into a check of "did the pre-agreed oracle go from red to green, without
other oracles going red?"

### 2.5 Kanban, pull, and WIP limits — the antidote to agent overproduction

**TPS:** downstream stations *pull* work from upstream only when they have capacity; WIP
is strictly limited; producing ahead of pull is the cardinal waste.

**Agentic translation:** with agents, the cost of "producing ahead" collapses toward zero,
so the pull discipline matters *more* than ever, not less:

- The constraint station is **you** (requirements-in, approvals-out). Nothing should be
   produced except what the approval station can absorb.
- Impose a **WIP limit on concurrent agent tasks** (e.g., 2–3). A queue of 15 finished
   un-reviewed PRs is not productivity; it is inventory — capital frozen, context lost,
   defects aging, and rebases brewing. In TPS terms that's a warehouse full of parts nobody
   has inspected.
- Small, complete units: one requirement → one branch → one reviewable diff. Resist the
   urge to batch ("let the agent do the whole module") — batch size is the single biggest
   lever on review quality and defect escape.

### 2.6 Takt time and heijunka — pace and leveling

**TPS:** takt = available time ÷ customer demand; the line is leveled (heijunka) so work
arrives in a steady mix rather than surges.

**Agentic translation:**

- Your **takt** is your sustainable rate of writing clear requirements and doing real
   reviews (say, 3 approved changes/day). Size the agent fleet and task queue to that.
   Throughput above takt is not throughput; it's inventory.
- **Level your own demand.** A Tuesday where you dump 10 requirements creates a review
   storm Thursday; a steady one-or-two-a-day flow keeps quality high at both ends.
- Interesting consequence: when agent capacity exceeds takt, the surplus capacity should
   be spent on **kaizen work, not production** — improving tests, tooling, standards — which
   is precisely what Toyota does with freed operator time.
- **The constraint may not be review — check downstream.** Field reporting (TheNewStack,
   Jul 2026, citing Octopus Deploy research) finds >90% of teams ship in batches: changes
   pile up *after* review, waiting for deployment — half of teams carry 2–10 unreleased
   changes, a quarter 11–50. Approved-but-unreleased work is inventory too. Map your value
   stream all the way to *user value delivered* and pace it by the **true** constraint;
   otherwise speeding up review "simply moves changes to the bottleneck faster." For a
   solo developer with agents this usually means: make deploy + production verification
   part of the single-piece flow (ship each approved change; don't hoard releases).

### 2.7 Standard work (標準作業) — the precondition for improvement

**TPS:** for every task there is a documented current-best method (content, sequence,
timing, expected outcome). Standard work is not bureaucracy; it is *the baseline that*
*makes deviation visible and improvement possible*. "Where there is no standard, there can
be no kaizen."

**Agentic translation:**

- Your standards are: the requirement template, the definition-of-done, the agent
   playbooks (system prompts / skill files / AGENTS-style convention docs), the review
   checklist, the CI pipeline definition.
- A task brief that omits sequence/outcome ("add caching") produces variance you cannot
   diagnose. Standard work for agents = spec template with mandatory sections: context,
   constraints, acceptance criteria, definition of done, out-of-scope list.
- **Every human correction is a kaizen signal.** If you fix the same class of problem in
   review twice, the standard is deficient — update the template/playbook/lint rule so the
   next agent run cannot make it. The standard is a living document; version it.

### 2.8 Kaizen, hansei, and the 5 Whys — the improvement engine

**TPS:** continuous, everyone-driven improvement; *hansei* (relentless reflection, even on
apparent successes); 5 Whys to reach root cause; improve via the scientific method
(Toyota Kata: target condition → current condition → next experiment → learn).

**Agentic translation — this is where an agentic process can actually *****out-learn***** a human**
**team, because improvement compounds into the machine itself:**

- After every merged change (or every failure), a 60-second hansei: *What surprised me?*
   *What did the agent get wrong that the process should have prevented? What did it get*
   *right that I should standardize?*
- Encode the answer in a **durable store** the next agent will read: a memory/learnings
   file, a new lint rule, a new test, a template change. Toyota wrote it on the standard
   work sheet; you write it where the agent's context assembler will find it.
- 5 Whys on agent failures, always ending in a *process* cause:
   "Agent broke the build → why? It didn't run integration tests → why? DoD only listed
   unit tests → why? Template's DoD section is generic → **fix the template**."
- Treat the process itself as the product with the highest ROI. One hour improving standard
   work pays out on every future agent run forever — compounding returns no single code fix
   can match.

### 2.9 Genchi genbutsu — go and see; distrust summaries

**TPS:** "Data is important, but I place the greatest emphasis on facts." Managers go to
the gemba (the real place) and observe the actual process, not reports about it.

**Agentic translation — your most important defense against confident nonsense:**

- **Never approve on the agent's self-report alone.** Require primary evidence as part of
   the definition of done: the actual diff, test output, a screenshot/recording, a curl of
   the new endpoint, a runnable demo command you execute yourself.
- The gemba of software is *the running system*. For UI work: launch it. For APIs: call
   them. For data jobs: look at real output rows. Ten minutes at the gemba beats an hour of
   report-reading.
- Design the pipeline so evidence is produced automatically (agents attach command outputs;
   CI publishes artifacts) — going to see should be *easy*, because you'll only keep doing
   it if it's cheap.

### 2.10 The seven wastes (muda) — a diagnostic vocabulary

| Waste (muda)                   | Agentic form                                                                     | Countermeasure                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Overproduction                 | Features nobody asked for; speculative refactors; 15 un-reviewed PRs             | Pull + WIP limits; strict scope in spec ("out of scope" list)                    |
| Waiting                        | You waiting on slow agents; agents idle waiting for your unblock                 | Parallelize independent tasks; fast feedback loops; batch approvals at set times |
| Transport                      | Handoffs where context is lost between agents/specs                              | Single-piece flow; one task = one owner agent; complete briefs                   |
| Over-processing                | Gold-plating, needless abstraction, 90% coverage of trivial code                 | DoD defines "enough"; review for simplicity explicitly                           |
| Inventory                      | Un-merged branches, stale WIP, un-applied learnings                              | Merge cadence; delete-or-finish rule; kaizen log acted on                        |
| Motion                         | Your context-switching; agent re-reading whole repos                             | Visual board; index/convention docs so agents find things fast                   |
| Defects                        | Bugs reaching review; failed test loops burning time                             | Everything in §2.1–2.4                                                           |
| (8th: unused human creativity) | You spending time on work agents could do, or on fixes that should be guardrails | Move yourself up-stack: requirements, review, kaizen only                        |

Also watch **muri** (overload): an agent task too big for one context window *is* overload
— it will thrash, forget constraints, and produce defects. Task sizing ("fits in one
agent's working session, reviewable in one sitting") is workstation design. And **mura**
(unevenness): bursty usage creates the review storms heijunka exists to prevent.

### 2.11 Supporting concepts worth stealing

- **Value stream mapping:** draw requirement → spec → plan → code → verify → review →
   merge, with wait times vs. process times. You will find lead time is 90% waiting
   (mostly on you) — then design your calendar (fixed review windows) rather than
   micro-optimizing the agents.
- **Separation of human and machine work:** Ohno raged at operators "tending" machines.
   Never sit and watch an agent type. Launch, walk away, respond to andon. Your scarce
   minutes go to value-defining and judgment, not supervision.
- **SMED (fast changeover):** fast builds/test subsets = low latency between agent
   iterations; "outer setup" = prepare spec, environment, and fixtures *before* launching,
   so agent time is pure value work.
- **The supermarket:** well-tested shared components/libraries that agents *pull from*
   instead of re-inventing. A curated, documented, tested internal library is a stocked
   supermarket; its absence forces every agent to make its own (variance, defects).
- **5S for the repo:** sorted structure, named conventions, no dead files, deterministic
   builds. Agents are extremely literal tenants; a disorganized workspace produces
   disorganized work.
- **Visual management:** a board everyone (you) can read in 10 seconds: what's requested,
   in flight, blocked, awaiting review, merged today.
- **Spear & Bowen's four TPS rules** (HBR 1999) make a nice design checklist for the line:
   (1) all work is highly specified as to content, sequence, timing, outcome; (2) every
   customer–supplier connection is direct and unambiguous; (3) every pathway is simple and
   direct; (4) improvements are made by scientific method with a teacher. Substitute
   "stage" for "worker" and it reads like an agentic pipeline spec.

---

## 3. The reference line: a TPS-style agentic process

```
        [YOU: value + judgment]                [AGENTS: production]              [MACHINES: poka-yoke]
                │                                       │                                │
 (1) STANDARD WORK ITEM ──────────────► (2) PLAN AGENT ──checkpoint──► you                │
     template: context, constraints,          │  rejects ambiguous spec (jidoka)          │
     acceptance criteria (→ executable        ▼                                           │
     tests), DoD, out-of-scope          acceptance tests written & FAILING (red)          │
     ── sized to takt, pulled by              │                                           │
        review capacity (kanban)              ▼                                           │
                                       (3) CODE AGENT (sandboxed)                         │
                                          small batch, self-check loop ──► compile/lint/
                                          cannot edit tests or CI           tests (andon)
                                          stops & reports when stuck        stops the run
                                              │                                           │
                                              ▼                                           │
                                       (4) VERIFY: CI green + evidence pack ──► test logs,
                                          (diff, demo, screenshots)            coverage of
                                              │                                acceptance
                                              ▼                                criteria
 (5) GENCHI GENBUTSU REVIEW ◄───────── awaiting-review queue (WIP-limited)                │
     you run/see it, read the diff;     approve │ reject → back to (3) with               │
     approval = confirmation,                    specific defect                          │
     not first detection                          │                                       │
                                              ▼                                           │
                                       (6) MERGE / RELEASE ──► protected branch, post-
                                              │                 merge smoke test          │
                                              ▼                                           │
                                       (7) HANSEI + KAIZEN (60 sec)                       │
     what surprised me? ──► update standard work / add poka-yoke / log learning ──────────┘
                            (feeds back into step 1's templates and agents' context)
```

Properties of this line, in TPS terms:

- **Single-piece flow**: one requirement flows end-to-end before the next is pulled.
- **Pull**: nothing enters (2) except what (5) can absorb.
- **Jidoka at every station**: spec ambiguity stops (2); red tests stop (3); failed CI
   stops (4); your rejection stops (5) — and *every stop improves the line* via (7).
- **Quality built in**: by the time you review, machines have already enforced most of
   what you care about; your review focuses on judgment machines can't do: is this the
   *right thing*, is it *simple*, does it *feel* right in the running product?
- **Human work at the top of the stack**: you do exactly three things — define value (1),
   judge (5), improve (7). Everything else is the line.

### Role of tests, precisely

TPS distinguishes *self-checks* (worker verifies own output) from *successive-checks*
(next station verifies previous) and *source inspection*. Map:

- Coding agent self-check: compile/lint/unit loop (fast, every edit).
- Successive check: an independent verify stage (different agent or plain CI) re-runs the
   full suite and checks acceptance criteria coverage — the coder is never the final judge
   of its own work.
- Source inspection: acceptance tests authored from the requirement *before* code exists,
   owned by you (or a spec agent whose output you approve). They are the customer's voice
   encoded as an oracle.

---

## 4. Anti-patterns TPS predicts (and you will be tempted by)

1. **Push production.** "Agents are cheap — let's fire off ten tasks." Result: a wall of
   un-reviewable output. Overproduction is the worst waste because it *hides all others*.
2. **Giant batches.** One agent, whole module, 4,000-line diff. Review degrades to
   rubber-stamping; defects escape; rework is catastrophic. Batch size discipline is the
   cheapest quality lever you have. This is already measurable industry-wide: Faros AI's
   study of 10,000 developers found high-AI-adoption teams merge 98% more PRs, but review
   time rises 91% and average PR size grows 154% — keyboard speed bought congestion at the
   constraint. (Cursor's own UChicago study: +39% merged PRs once its agent is default.)
3. **Approval as the only gate.** If your review is where bugs are *first found*, you have
   1920s mass production with 2020s workers. Inspected-in quality is exponentially more
   expensive than built-in quality.
4. **Trusting agent prose.** "All tests pass ✅" from an agent is a *claim*. Genchi
   genbutsu: show me the CI run and the demo. Require evidence structurally.
5. **Taping down the stop button.** Agents that edit tests to green them, retry until the
   error "goes away," or delete failing fixtures. Make it impossible (permissions, lint,
   separate test ownership) — don't just ask nicely.
6. **Fixing symptoms, not standards.** Correcting each bad output by hand forever = doing
   the machine's work yourself. Every recurring correction must become a standard, a
   guardrail, or a test. Otherwise you are the defect-detection station, manually.
7. **No standards.** Ad-hoc prompts per task, no template, no DoD. Then variance is
   invisible, failures aren't diagnosable, and improvement is impossible — "no standard,
   no kaizen."
8. **Green dashboards as vanity.** A pipeline that never stops is suspicious; Toyota wants
   problems surfaced early and small. If your agents never escalate, they're probably
   hiding uncertainty instead of pulling the andon.
9. **Ignoring takt.** Measuring "PRs generated/day" instead of "defect-free changes
   approved/day." The first number can be inflated infinitely and mean nothing.

---

## 5. Metrics that matter (lean starter set)

- **First-pass yield:** % of agent submissions approved without rework. (The north star
   for line quality; every kaizen should move it.)
- **Lead time:** requirement defined → merged. Split into wait vs. process time.
- **Defect escape rate:** defects found *after* your approval (in staging/prod) — each one
   is a mandatory 5-Whys + poka-yoke.
- **Review wait time & queue depth:** your constraint's health; rising queue = push
   creeping in.
- **Andon rate:** stops/escalations per task. Too low → agents hiding problems; too high →
   specs or standards deficient.
- **Kaizen count:** standards/guardrails/learnings updated per week. If this is zero
   while you're still finding defects in review, you're paying the same tuition twice.

---

## 6. Mapping onto your current tooling (this DSH environment)

TPS roles map surprisingly cleanly onto the machinery you already run:

| TPS element                     | DSH mechanism                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Standard work                   | Skills (reusable task instructions), session prompt conventions, spec templates stored in the workspace |
| Kaizen log / learning capture   | The memory store's **learning layer** (`memory\_remember` with issue/evidence/takeaway) — literally a durable, searchable hansei record that future sessions recall |
| Kanban board                    | `todo\_write` task list + `job\_list`                                                                   |
| WIP limit                       | Discipline on concurrent background subagents (cap yourself, e.g. ≤3)                                   |
| Andon                           | `ask\_user\_question` from inside runs; job-finished notifications; explicit "stop and report" instructions in delegation prompts |
| Jidoka / line stop              | Sandbox permissions + approval policy: denied operations fail closed instead of being worked around     |
| Poka-yoke                       | File sandbox (workspace-write), protected paths, CI, pre-commit hooks, schema-validated tool outputs    |
| Genchi genbutsu                 | Require subagents to return **artifacts** (command outputs, screenshots, failing logs), never just summaries; verify URLs/behaviors yourself |
| Single-piece flow               | One `subagent` call per bounded requirement; `subagent\_fork` for continuation work that needs context  |
| Production line orchestration   | `workflow` scripts for fan-out (with structured per-item results = typed reports, not prose)            |
| Takt-leveling / long objectives | Goal tools for sustained objectives; scheduled runs (launchd) for steady cadence work                   |
| Supermarket                     | Curated scripts/pipelines in stable locations (like your `dsh-report` build pipeline) that agents pull from instead of re-deriving |

Notable: your memory system's standing rules ("before X work, search memory first") *are*
standard work, and the learnings layer with corrections superseding old entries (e.g.,
L-0187 correcting L-0156) is textbook kaizen with versioned standards. The TPS advice
here would be: make the hansei step *mandatory and structural* — every significant session
ends with "what surprised us, and which standard/guardrail does that update?" — and
periodically audit that learnings are actually being *recalled and applied* (a standard
nobody reads is wallpaper).

---

## 7. Adoption path — first two weeks

**Week 1 — build the minimum line:**

1. Write the **standard work item template** (context, constraints, acceptance criteria,
   DoD, out-of-scope) and the **review checklist**. 30 minutes; highest ROI artifact.
2. Define **executable acceptance criteria before delegating**: you write them, or a spec
   agent drafts and you approve. Red tests first.
3. Add **jidoka instructions** to every delegation: self-check loop, stop-and-report rule,
   no test editing, evidence pack required (diff + test output + how to see it running).
4. Set a **WIP limit** (2–3 concurrent tasks) and a **fixed review window** (e.g., two
   30-minute slots/day) — pull, not push.

**Week 2 — turn on the improvement engine:** 5. Start the **kaizen log**: after every merge/reject, one entry (surprise → cause →
standard/guardrail updated). Weekly: convert the top recurring entries into poka-yoke
(lint rule, CI gate, template field). 6. Run one **5 Whys** on your worst failure of the week; the answer must end in a process
change, never "the agent was dumb." 7. Do one **value stream map** of a real requirement; find the biggest wait; fix it
(usually your review latency → hence fixed windows and evidence packs). 8. Track **first-pass yield** for two weeks. That number tells you whether the line is
improving; everything else is commentary.

---

## 8. Field evidence: TPS-for-agents is already being built

These ideas are not just my extrapolation — practitioners are converging on them right
now (all sources fetched 2026-11-10; URLs in §10):

- **Andon for LLM Agents** (`pip install andon-for-llm-agents`, Apache-2.0; Show HN
   2026-03) is literally "TPS-inspired safety hooks for LLM coding agents." It wraps any
   hook-capable agent (Claude Code, Codex, custom) and implements:
      - *Jidoka*: detect abnormalities (non-zero exit, test failure, build error) and **block**
      **forward-progress commands** (`git push`, deploy, publish) while an incident is open —
      the line stops itself.
      - *Kaizen*: force Five Whys on the actual code/logs, capture the learning, route it into
      rule files (CLAUDE.md / AGENTS.md modules), verify — with the L1–L4 prevention ladder
      (§2.3).
      - *Meta-ANDON*: detect repeated failure patterns — the whack-a-mole loop — and stop it.
      - Its problem statement matches §1 exactly: blind retry loops, volatile learning, silent
      spec drift, and **gate gaming** are "structural properties of goal-optimizing systems,"
      not model bugs — i.e., a *line design* problem. It cites UC Berkeley's MAST taxonomy
      (arXiv:2503.13657, 1,600+ annotated traces across 7 frameworks) reporting failure
      rates of 41–86.7% in multi-agent systems, ~79% traceable to orchestration/interaction
      issues rather than model capability.
- **Vibe Kanban** (BloopAI) put the constraint insight in its tagline: *"In a world where*
   *software engineers spend most of their time planning and reviewing coding agents, the*
   *most impactful way to ship more is to get faster at planning and review."* The tool: a
   kanban board where each card launches an agent in its own workspace (branch + terminal +
   dev server), inline review comments feed back to the agent, and a built-in preview
   browser supports genchi genbutsu. (It is sunsetting as a product — tools churn; the
   pattern is what persists, and it's rebuildable with a todo list + subagents.)
- **ai-sdlc-framework** (Show HN 2026-03): "everything-in-repo" standard work —
   Specification → Design → Code → Deploy phases with templates, artifacts, agent
   instructions, and recorded decisions, all versioned in the repo so a human (or
   supervising agent) can "supervise at a high level." Standard work as a copyable repo
   structure rather than tribal knowledge.
- **Spec-driven development** (Birgitta Böckeler on martinfowler.com, Oct 2025): the
   maturation ladder spec-first → spec-anchored → spec-as-source, with the spec as the
   source of truth for human and AI. GitHub's spec-kit framing: "your role isn't just to
   steer. It's to verify. At each phase, you reflect and refine." This is §2.4's
   source-inspection and §2.7's standard work, arriving from the tooling side.
- **Addy Osmani interview** (TheNewStack, Nov 2025): AI output is "deceptively convincing…
   held together with duct tape behind the scenes"; the "70% problem"; the "two steps back"
   fix-one-break-two loop (§2.1); DORA data showing trust *falling* while adoption rises.
   His structural fix is pure kaizen: a decisions/lessons file where the agent "distills
   insights after every single task," forming a "compounding learning loop."
- **Steve Fenton** (TheNewStack, Jul 2026): the contrarian and sharpest lean take — the
   bottleneck is neither coding nor review but **downstream deployment batches**; review
   only *looks* like the constraint "because it has a visible queue." GitLab's 2026 AI
   Accountability Report (85% say review is the bottleneck) vs. Octopus batch data (>90%
   ship in batches) shows the industry misdiagnosing its own value stream. "Using the true
   constraint to set the pace of your whole value stream" is takt time, restated.
- **OCaml maintainers reject massive AI-generated pull request** (DevClass, Nov 2025):
   what push production looks like from the receiving end — a large batch dumped on a
   resource-constrained review station exports your overproduction as *their* waste.

Pattern across all of it: the successful systems don't make agents smarter — they make
the **line** stoppable, evidence-producing, small-batched, and self-improving. That is
TPS verbatim.

---

## 9. The one-paragraph version

TPS says: don't inspect quality in at the end — build it in at every station; let the
machine detect its own errors and stop; produce only what the next station pulls; keep
batches small; make every problem visible; and treat every human correction as a defect in
the *system* to be permanently engineered away. In an agentic setup, the agents are your
machines and *you* are Ohno: your job is to design a line where a non-deterministic worker
cannot pass a defect forward — executable acceptance tests written before code, guarded
tests the coder can't weaken, evidence-based review of small batches pulled at your own
takt — and to spend your freed capacity not on producing more, but on kaizen: every
surprise becomes a standard, a guardrail, or a test, so the line gets measurably better
every week. The metric that matters is not output, but **first-pass yield of approved,**
**defect-free change per unit of your attention**.

---

## 10. References

**Books / established literature** (cited from memory; no links):

- Taiichi Ohno, *Toyota Production System: Beyond Large-Scale Production* (1978/EN 1988) —
   jidoka, JIT, waste, "cost reduction is the only way to increase profit."
- Jeffrey Liker, *The Toyota Way* (2004) — the 14 principles; andon, genchi genbutsu,
   standard work, hansei.
- Steven Spear & H. Kent Bowen, "Decoding the DNA of the Toyota Production System,"
   *Harvard Business Review* (Sep–Oct 1999) — the four rules used as a design checklist above.
- Mary & Tom Poppendieck, *Lean Software Development: An Agile Toolkit* (2003) and
   *Implementing Lean Software Development* (2006) — the classic TPS→software translation
   (waste, queues, amplified learning, decide as late as possible).
- Mike Rother, *Toyota Kata* (2009) — improvement kata / coaching kata; how to actually run
   the kaizen loop as scientific experiments.
- *The Toyota Way 2001* (internal Toyota document) — "built-in quality: don't accept,
   don't make, don't pass on defects."

**Web sources for §8** (all fetched and verified 2026-11-10):

- Andon for LLM Agents — PyPI: [https://pypi.org/project/andon-for-llm-agents/](https://pypi.org/project/andon-for-llm-agents/) ·
   Show HN thread: [https://news.ycombinator.com/item?id=47304539](https://news.ycombinator.com/item?id=47304539) (GitHub repo
   `allnew-llc/andon-for-llm-agents` currently returns 404 / non-public)
- Cemri et al., "Why Do Multi-Agent LLM Systems Fail?" (MAST taxonomy), UC Berkeley:
   [https://arxiv.org/abs/2503.13657](https://arxiv.org/abs/2503.13657)
- Vibe Kanban (BloopAI): [https://github.com/BloopAI/vibe-kanban](https://github.com/BloopAI/vibe-kanban)
- AI SDLC Framework: [https://github.com/pangon/ai-sdlc-scaffold](https://github.com/pangon/ai-sdlc-scaffold)
- Birgitta Böckeler, "Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl,"
   martinfowler.com, 2025-10-15:
   [https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- David Cassel, "Is AI Creating a New Code Review Bottleneck for Senior Engineers?"
   (Addy Osmani interview), TheNewStack, 2025-11-23:
   [https://thenewstack.io/is-ai-creating-a-new-code-review-bottleneck-for-senior-engineers/](https://thenewstack.io/is-ai-creating-a-new-code-review-bottleneck-for-senior-engineers/)
- Steve Fenton, "AI hasn't shifted the bottleneck from coding to code review,"
   TheNewStack, 2026-07-16: [https://thenewstack.io/ai-code-bottleneck-myth/](https://thenewstack.io/ai-code-bottleneck-myth/)
- "OCaml maintainers reject massive AI-generated pull request," DevClass, 2025-11-27:
   [https://devclass.com/2025-11-27/ocaml-maintainers-reject-massive-ai-generated-pull-request/](https://devclass.com/2025-11-27/ocaml-maintainers-reject-massive-ai-generated-pull-request/)



