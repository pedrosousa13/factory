# PROTOCOL.md — the Factory loop

Source of truth for what a Loop Session does. The `/factory` skill executes this
protocol and must not duplicate it; when the skill and this document disagree,
this document wins.

Vocabulary (Loop Session, Queue, Handoff, Context Budget, Park…) is defined in
`${CLAUDE_PLUGIN_ROOT}/GLOSSARY.md`. `${CLAUDE_PLUGIN_ROOT}/docs/adr/0001-interactive-loop-session.md` explains why the loop
is an interactive session, not a daemon.

## Preflight: prerequisites, not the stamp

Before `/factory`, `/factory-new`, or `/factory-adopt` do anything else, they
run this Preflight. It checks the Factory installation and the maintainer's
environment — not a specific repo's stamp. A repo's stamp (whether
`docs/agents/issue-tracker.md` exists, below) is a separate, later check;
Preflight is what has to be true before that check is even meaningful.

**Run every check below regardless of whether an earlier one already
failed.** Collect every failure, then report all of them together and stop —
never stop at the first. A maintainer who fixes one prerequisite only to
discover the next one on the following run is the exact failure this exists
to prevent. When every check passes, say nothing: Preflight adds no visible
ceremony to a fully-provisioned repo.

Each failure names what's missing, why the Factory needs it, and the exact
fix — never a bare "preflight failed." Shape:

> `/code-review` not found. The Landing gate cannot run without it. Install with
> `npx skills@latest add mattpocock/skills -g`.

- **Issue tracker reachable.** Read `docs/agents/issue-tracker.md` and run
  the reachability check *that file documents* — never hardcode a tracker
  here, so this check keeps working for whichever tracker a repo declares.
  Reachable means the tracker's tooling resolves and the place that file
  says issues live in actually exists; the file names the calls that
  confirm both. If the file doesn't exist, this check does not apply — an
  unstamped repo has no declared tracker yet, and its absence is the
  calling skill's problem, not Preflight's: the stamp check below catches
  it for `/factory`; `/factory-new` and `/factory-adopt` are what create
  the file in the first place, so its absence going in is expected.
- **`gh` authenticated.** Run `gh auth status`. Failure: `gh auth login`.
- **Dependent skills present**: `/code-review`, `/handoff`, `/triage`,
  `/domain-modeling`, `/tdd`, each of which must exist at `~/.claude/skills/<name>/`
  — that path, not the skill's source location, is what makes a skill
  invocable in a session. `npx skills@latest add mattpocock/skills -g`
  installs all five as symlinks there, pointing at
  `~/.agents/skills/<name>/`; check the
  `~/.claude/skills/` path itself; a missing or broken symlink there leaves
  the skill unavailable even if the `~/.agents/skills/` source exists.
  Failure, per missing skill: name it, name what it's for (`/code-review`
  gates Landing, `/handoff` bridges a Context Budget stop, `/triage` runs
  Adoption's re-triage sweep and the loop's Triage pass, `/domain-modeling`
  maintains `GLOSSARY.md`, `/tdd` drives Implementation — a missing `/tdd`
  stops autonomous execution but not planning), fix with `npx skills@latest add
  mattpocock/skills -g` (update an old install with `npx skills@latest
  update -g`). `/setup-matt-pocock-skills` is per-repo configuration, not
  this install.
- **No stale `factory*` symlinks**: `~/.claude/skills/factory`,
  `factory-new`, `factory-adopt` must not exist. The Factory ships as a
  plugin now; a leftover symlink from before that change means two things
  claim the name `factory`, and the wrong one can win. Failure: name which
  symlink(s) were found, fix by deleting them.

## Prerequisites: a stamped Project repo

`/factory` runs from the root of a Project repo that carries the Factory stamp:

- **Issue tracker**: one that satisfies the tracker contract below,
  documented in `docs/agents/issue-tracker.md`. That file names the exact
  tracker and the exact place this Project's issues live — never guess
  either.
- **Triage labels**: the five canonical state labels (`needs-triage`,
  `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), mapped in
  `docs/agents/triage-labels.md`, plus the category labels
  (`Feature`/`Improvement`/`Bug`) as team labels.
- **Agent docs**: `AGENTS.md` pointing at `docs/agents/`; domain docs
  (`GLOSSARY.md`, `docs/adr/`) created lazily per `docs/agents/domain.md`.
- **Git**: a GitHub remote (SSH), `gh` authenticated, `.scratch/` gitignored.
- **Config**: `.factory/config.json`, present, parsing, and carrying the
  current `stampVersion` — see the stamp check below.

**The stamp check.** `.factory/config.json` existing, parsing, and carrying
a `stampVersion` at the plugin's current stamp version — `STAMP_VERSION` in
`${CLAUDE_PLUGIN_ROOT}/runtime/src/version.ts`, the single source of truth
for this value — means the repo is stamped and current. The check below —
`docs/agents/issue-tracker.md` present with a `Factory loop operations`
section — is the legacy v1 detection: it finds a stamp predating
`config.json`.

If `docs/agents/issue-tracker.md` is missing, or exists but carries no
`Factory loop operations` section, the repo is not stamped for the loop. It
needs `/factory-adopt` (safe to re-run — it diffs the existing adapter
against the template rather than overwriting). What `/factory` does about
that is the Invocation section's business, below.

## Invocation: what `/factory` does next

`/factory` takes one optional argument, a Queue scope: a milestone name,
`everything`, or `no-milestone`. A bare `/factory` means **Everything**. A
name that matches no milestone is a question, not an error: ask with the
Session start menu (step 3). In a Project with no milestones, say that the
argument was ignored, and run the whole Queue. The argument only sets the scope. It never
decides what the session does.

The session finds the next step itself. It walks the routes below in order,
and the first that matches wins. Asking "what should I do?" is the one
question `/factory` never asks.

| Repo state | Next step |
| --- | --- |
| A Preflight failure (tooling, auth, a missing skill) | Report every failure with its fix, and stop. The session cannot install tools or log in for the maintainer. |
| Unstamped (the stamp check above) | Run `/factory-adopt` in this session (`skills/factory-adopt/SKILL.md`), then re-run the checks. |
| Stamp older than the plugin (legacy v1, or any `stampVersion` below `STAMP_VERSION`) | Run `/factory-migrate` in this session (`skills/factory-migrate/SKILL.md`), then re-run the checks. |
| Stamp newer than the plugin | Stop: "update the Factory plugin." |
| Stamped and current | Session start, then the loop. |

Route into adopt or migrate at most once per session. If the re-check
after it is still not green — a migration blocked, a diff declined — report
the route's result and stop. Routing into adopt or migrate does not skip
their approval gates. Each
still shows its plan and waits for the maintainer's approval: an adopt
batch, a migrate diff. A headless run never routes into adopt or migrate.
It reports the route it would have taken, and stops.

The loop then runs until it **runs out**: the Queue is empty after a Triage
pass (below). In an interactive session, running out is not the end. The
next step is planning, so the session opens a Planning Session itself (see
Queue selection, "Empty Queue"). The loop still invents no work: a Planning
Session is where the maintainer creates it.

## Asking the maintainer

Every question a Factory session puts to the maintainer takes one shape,
in every skill: the loop, `/factory-new`, `/factory-adopt`,
`/factory-migrate`, and a Planning Session.

- **Through `ask-structured`.** In Claude Code, call the Skill tool with
  `factory:ask-structured` before asking (except a mid-loop Ping, below);
  it carries this shape, and the plugin's SessionStart hook says so in
  every session. It also wins over a
  dependent skill's own question format (`grilling`, `triage`, `to-spec`,
  `tdd`, …): that skill decides what to ask, this section decides how.
- **Structured.** Ask through the harness's structured-question tool. In
  Claude Code, that is `AskUserQuestion`. Batch the questions that do not
  depend on each other, up to four per call; more than four take several
  calls in a row. A question that depends on an open answer waits for a
  later call.
- **Researched recommendation first.** Before asking, find the facts
  yourself: the repo, the tracker, `GLOSSARY.md`, the ADRs, the upstream
  docs. Never ask the maintainer for a fact you can look up. Put the option
  you recommend first, label it `(Recommended)`, and give the reason in its
  description. Name the evidence: a file, an issue, a doc.
- **Mutually exclusive options**, each with what it means and what it
  costs. Offer "Other" only through the tool's own free-text escape.
- **The maintainer decides.** A recommendation is never applied before the
  maintainer answers. Where a skill says to take "no default" (merge
  policy, attack surface), that means no *silent* default. The question
  still carries a recommendation, and the answer is still the
  maintainer's explicit pick.

**Without a structured tool** (Codex, Pi, or any harness that lacks one),
use the `grilling` skill's text format: number each question, follow it
with `➡️` and the recommendation, and word it so that "yes" accepts the
recommendation.

**The one exception is a mid-loop Ping** (see Ping and Park). A structured
question blocks the turn with no timeout, and that would stall the loop.
That is the cost Park exists to remove (ADR-0001). A Ping stays a push
notification plus a deadline timer. Its text, and the Parked comment if
the timer fires, still carry the options and the recommendation, in the
text format above.

## Triage pass

The loop triages when it needs to. It does not triage on a schedule.

**When.** At exactly three points:

1. **The Queue runs out.** Queue selection finds no issue. Before it
   reports an empty Queue, run a full Triage pass, then run Queue selection
   again. Run at most one pass per run-out: if the Queue is still empty
   after it, go straight to the report.
2. **An issue just landed that filed new reports.** For example, a security
   sweep files its findings as `needs-triage`. At that Issue boundary, run
   a **quiet** pass, before the Context Budget check. A quiet pass applies
   only what it may apply without asking, and asks nothing. A structured
   question blocks the turn with no timeout, and mid-loop that would stall
   the loop (see "Asking the maintainer"). The items that need an answer
   stay at `needs-triage`. The next run-out pass asks about them.
3. **A Parked issue was answered.** At every Issue boundary, check each
   open `needs-info` issue for a maintainer comment newer than its Parked
   question. A maintainer comment is one that does not open with the AI
   disclaimer, which every agent-written comment carries (see Ping and
   Park). Use the adapter's **Answered Parks** call, which checks every
   `needs-info` issue at once; only an adapter without one reads each
   issue in full. If one has, run a quiet pass, so the answered issue
   re-enters the Queue in the same session rather than at run-out.

Nothing else starts a pass. A pass with nothing to do costs one listing:
when no open issue carries `needs-triage`, no open issue outside the
reserved planning namespace lacks a state label, and no `needs-info` issue
has a maintainer comment newer than its Parked question (point 3), skip it
and say nothing.

**How.** A fresh subagent runs the pass, so the issue bodies, comments,
`GLOSSARY.md` and ADRs it reads never enter the Loop Session's context.
The `/triage` skill (`~/.claude/skills/triage`) is human-invoke-only, so
the subagent reads its SKILL.md and applies the instructions directly, the
same as for `/handoff`. It uses this Project's
`docs/agents/triage-labels.md` and Tracker adapter. Wayfinder issues are
skipped, as by every sweep (see "Wayfinder maps"). The pass does not run
the skill's interactive grilling step. An issue that needs grilling goes
into the ask batch instead, with the open question as its recommendation's
context.

The subagent applies what it may apply without asking (below) and asks
the maintainer nothing: it has no channel to. It returns a short report,
one line per issue: what it applied, and for each call that needs the
maintainer, the issue, the recommended answer, and its evidence. On a full
pass, the session asks those questions in the shape of "Asking the
maintainer" and applies the answers (an agent brief, when a promotion
needs one, is written by a fresh subagent from the issue and the answer).
On a quiet pass, the session asks nothing, and those issues stay at
`needs-triage`.

What the pass applies without asking, and what it asks, is in
`${CLAUDE_PLUGIN_ROOT}/protocol/triage.md`. The subagent reads it; so does the
session before it asks a full pass's questions.

## The tracker contract

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/tracker-contract.md`, under this same
heading: what a tracker must provide; read it when writing or checking a
Tracker adapter.

## Session start

1. **Check the journal, the working tree, and for a Pause note.**

   **Journal first.** If `.factory/journal.json` carries `step: "park"` and
   a non-null `openQuestion`, a Park crashed halfway: finish it before
   anything else. Go through the Park steps (Ping and Park) in order. For
   each, check origin and the tracker for whether it already landed (the
   comment may already be posted), and run the ones that did not, using
   the journaled text (a question, or a gate failure's reason) as the
   comment's text. The journal is a hint,
   not truth: what origin and the tracker show wins. The Park's re-label
   step deletes its Pause note, so the check below finds none for that
   issue. Any other journal content needs nothing here.

   **Then the tree.** Clean tree, no Pause note (`.scratch/pause-note.md`)
   → proceed to step 2 normally. Otherwise the previous session was
   interrupted mid-issue:
   - **Pause note present** → read it, verify it, and resume the issue it
     names directly — mechanics in the Pause note section below. Do this
     before step 2: the Pause note decides what to resume right now; the
     Handoff (if also present) decides what follows once that issue reaches
     its own boundary. Step 2 is deferred, not skipped — it runs when the
     resumed issue reaches its own boundary (Issue boundary below), before
     Queue selection picks anything new.
   - **Dirty tree, no Pause note** → the interruption predates this
     mechanism or the note was lost: stop and ask the maintainer rather
     than guessing.
2. **Consume the newest Handoff, if any.** If `.scratch/handoffs/` contains
   files, read the newest one and follow it — it carries state from the
   previous Loop Session (an in-flight issue, decisions, facts not in the
   artifacts). After absorbing it, move it to `.scratch/handoffs/archive/`
   (consume-once: the next session must not act on stale state). Writing
   Handoffs is specified in the Handoff section below.
3. **Settle the Queue scope.** The invocation usually settles it already:
   a bare `/factory` means **Everything**, and an argument names the scope
   (see "Invocation"). Ask only when an argument named no milestone that
   exists. List the Project's milestones.
   - **No milestones** → skip the question entirely; run the whole Queue
     unscoped. Required: the Factory's own Project has none, and `/factory`
     must keep working here.
   - **The argument matched nothing, and the Project has milestones** →
     ask the maintainer, before touching the Queue, in the shape of
     "Asking the maintainer". Recommend the milestone with the most
     unblocked `ready-for-agent` issues. Menu, in order:
     1. Every milestone in the Project, in the tracker's own milestone
        order.
     2. **Everything** — no scope, run the whole Queue.
     3. **(No milestone)** — offered only if the Project has at least one
        issue with no milestone.
     List every milestone regardless of whether it currently has
     agent-ready work — a menu whose shape is stable beats one that shifts
     between runs, even though it means a milestone with nothing ready can
     be picked and the loop stops immediately.
   - Record the answer as this session's **Queue scope** (used by Queue
     selection below).
4. Enter the loop below.

## The loop

Repeat until a stop condition (empty Queue, spent Context Budget, or the
maintainer interrupts):

At every step boundary below, overwrite `.factory/journal.json` with the
current `{ticket, branch, step, openQuestion, workers}`. PRD #39 §5 item 8
states it plainly: "Each step overwrites it. … The journal is a hint, not
truth."

`step` carries one of two vocabularies. The five loop boundaries below are
one: `queue-selection`, `state-mirroring`, `implementation`, `landing-gate`,
and `issue-boundary`. Events inside a boundary are the other, and recovery
is what reads them: `claim` when a session takes a ticket, `ask` when it
pings the maintainer, and `park` while a Park is in flight. Write both
vocabularies. A session that writes only the five leaves recovery blind:
`park` is what tells a later run whether a Park crashed halfway, and no
other value carries that.

A claim always writes `openQuestion: null` — a question never survives a new
claim. Only the ping and a Park without one set it (see "Ping and Park").

### 1. Queue selection

Overwrite the journal: `step: "queue-selection"`.

**First, under merge policy `human`, close out PRs waiting on the
maintainer:** read `${CLAUDE_PLUGIN_ROOT}/protocol/human-merge.md` and follow
it. Under an auto policy there is nothing to close out.

The Queue is the set of this Project's issues that are:

- labeled `ready-for-agent`, and
- in an unstarted state, and
- in scope (see "Queue scope" below), and
- outside the reserved planning namespace ("Wayfinder maps" below) — a
  `wayfinder:` or `planning:` labeled issue never enters the Queue, even
  one that also carries `ready-for-agent`, and
- **unblocked**: nothing that blocks them is still unfinished.

**Queue scope**, chosen once at Session start, narrows which issues count:

- **Everything**, or a Project with no milestones → no filter; every
  candidate is in scope.
- **A specific milestone** → in scope if the issue's milestone is that
  milestone, or the issue carries no milestone at all — fail-open, so
  unassigned work is never stranded by a scoped run.
- **(No milestone)** → in scope only if the issue carries no milestone.

Selection order: highest priority first, ties broken by the oldest issue.
Concretely: list the `ready-for-agent` candidates, narrow them to scope,
then walk them in that order, checking each for an unfinished blocker and
skipping any that has one. First unblocked candidate wins. The tracker's
priority vocabulary, and the calls behind the listing and the blocker
check, are in `docs/agents/issue-tracker.md`. Where the adapter's listing
already orders the candidates and marks the blocked ones, use it as given,
and confirm only the candidate about to be picked, as the adapter says;
do not re-read every candidate.

**Empty Queue** → run a Triage pass first (see "Triage pass"), then run Queue
selection again. If the pass moved an issue into the Queue, carry on with that
issue. If the Queue is still empty, the session has run out. Stop the loop
cleanly, then read `${CLAUDE_PLUGIN_ROOT}/protocol/run-out.md` and follow it:
what to report for each scope, then the retrospective and the Planning Session
an interactive session runs next. The loop never invents work, scoped or not.

### 2. State mirroring (pickup)

Overwrite the journal: `step: "state-mirroring"`.

Atomically with pickup, in the tracker:

- assign the issue to the maintainer,
- move it to a **started** state,
- comment the branch name being used.

Labels stay as they are — the tracker's state, not the label, tracks progress.
The one exception is Park, which swaps the state label.

Also write the Pause note (mechanics below): which issue, which branch, and
nothing decided yet.

### 3. Implementation

Overwrite the journal: `step: "implementation"`.

- **Branch per issue**, created from the freshly pulled default branch. Use
  the tracker's per-issue branch name (`docs/agents/issue-tracker.md`). If
  that branch already exists on origin (a Parked issue re-entering, or a PR
  sent back for changes), check it out and merge the freshly pulled default
  branch into it instead. A PR already open for it stays the PR.
- The issue brief is the spec. Read the issue and its comments in full before
  writing anything.
- **The Loop Session orchestrates; subagents implement.** The session keeps
  its own context lean by dispatching the code work. Start every subagent
  with a fresh context window, never a fork of the session: a fork carries
  the session's whole context into the child, and a child's long output
  comes back into the session's.
  - **One implementer per issue**, on the issue branch, in the session's
    working tree. Never two at once on one branch.
  - **The prompt carries pointers, not copies**: the issue reference, the
    branch, the seams to test, and the Project's check commands (`AGENTS.md`
    `## Checks`, established first if missing; see Landing gate).
  - **The session pre-agrees the seams.** `/tdd` writes no test at a seam
    the user has not confirmed, and a subagent has no user to ask. The
    session confirms them instead: it derives the seams from the brief (its
    key interfaces and acceptance criteria) and states them in the prompt
    as agreed. A seam the brief cannot settle is a Ping, not a guess.
  - **The implementer** calls the Skill tool with `tdd`, runs the checks,
    commits to the branch with each message referencing the issue (so
    `/code-review` finds its spec), and returns a short report: what
    changed, and the test and typecheck result (the pass/fail summary and
    any failure, not the whole log). It never pushes, merges, or touches the
    tracker, and it asks the maintainer nothing. A question goes back to
    the session in its report.
  - **The session reviews the report and the diff stat**, not the whole
    diff; the Landing gate's `/code-review` reads the code. A report with
    failing checks or a missed acceptance criterion gets one re-dispatch,
    with the failure named. A second failure Parks the issue, by the
    other trigger (Ping and Park).
- **Trivial-issue escape hatch** (a rule, not a judgment call): inline
  implementation without subagents is allowed only for a genuine one-liner —
  a single hunk in a single file whose whole behavior one line expresses
  (a typo, a config value, one doc line). Anything more goes to subagents.
- **Questions**: when blocked on a decision only the maintainer can make, ping
  and — if it goes unanswered — Park (mechanics in the Ping and Park section
  below).

### 4. Landing gate

Overwrite the journal: `step: "landing-gate"`.

An issue lands only when all of these pass:

1. **Tests** green, run with the test command in `AGENTS.md`'s `## Checks`.
2. **Typecheck** green, run with the typecheck command there.
3. **`/code-review`** (Standards + Spec), given both inputs so it asks
   nothing: the fixed point is the merge-base with the default branch, and
   the spec is the issue, named in the skill's arguments and referenced by
   the branch's commits. Every Spec finding and every hard Standards
   violation is fixed. A baseline smell is a judgement call and may be
   declined, with the reason in the PR body. The fixes go to a fresh
   implementer subagent, dispatched as under Implementation with the
   findings to fix named in its prompt; the session does not edit the code
   itself, except a genuine one-liner. After any fix, re-run 1 and 2. At
   most two review rounds: a finding still open after the second Parks
   the issue, by the other trigger (Ping and Park).

**`## Checks`** in `AGENTS.md` names the Project's test and typecheck
commands, one line each, or `none` for either. The section is created
lazily, like `GLOSSARY.md`. When it is missing, find the commands (the CI
workflow, the package manifest, a Makefile, the README), run them once to
confirm they work, and add the section in this issue's PR. Do this at
Implementation, before dispatching, so the implementer gets the commands.
Run them on the freshly pulled default branch: a command that fails there
is broken before this issue touched anything, so Park the issue by the
other trigger (Ping and Park), with its output as the reason, rather than
record or land over it. If an open PR
from the loop already adds the section (merge policy `human` leaves PRs
waiting), take its commands and do not add it again. Found nothing →
write `none`, so the next session does not search again. A Project with
`none` for both lands on `/code-review` alone, and says so in the PR body.

The merge method follows `.factory/config.json`'s `merge` setting
(`config.ts`'s `effective()`, `agentwork.ts`'s `mergeDecision`, pinned by
`runtime/test/config.test.ts:623-701`). An explicit `merge.method` wins. An
absent method under an auto policy — `squash`, `merge`, or `rebase` — takes
the policy itself as the method. An absent method under the `human` policy
defaults to `squash`. Under `human`, approval also gates the merge: the
maintainer approves the PR, and the loop merges it at its next Queue
selection.

Then land it:

- Push the branch; open a PR titled after the issue. Write the body with
  the `pr` skill (call the Skill tool with `pr`): a Summary visual, Evidence
  (the gate's test runs, before and after), and Merge Danger. Add a link to
  the issue. If `pr` is not installed, write a plain summary that links the
  issue. No AI attribution in the commits or the PR.
- **Under an auto policy**: if the repo has required checks, enable
  auto-merge and wait for green. If it has none, the Landing gate above
  *is* the green signal — merge immediately using the resolved method,
  delete the branch. Once merged, mirror completion in the tracker: comment
  with the PR link, move the issue to a **completed** state. A required
  check that goes red gets one fix attempt on the branch; still red → the
  Landing gate has failed, so Park the issue by the other trigger (Ping and
  Park). Its branch is already pushed.
- **Under `human`**: do not wait for approval, which would stall the loop.
  Comment the PR link on the issue, leave the issue in its started state,
  and go to the Issue boundary. For the loop, the open PR is this issue's
  landing. Queue selection merges it once it is approved, and completes
  the issue then.
- Delete the Pause note (`.scratch/pause-note.md`) — this is the issue
  boundary that closes it.

No half-done work ever reaches the default branch. If the gate fails and the
fix isn't forthcoming, the work stays on its branch and the issue is Parked.

### 5. Issue boundary

Overwrite the journal: `step: "issue-boundary"`.

After each issue lands or is Parked:

1. **Quiet triage, if this issue filed reports or a Park was answered.** If
   the issue that just landed filed new `needs-triage` issues, or an open
   `needs-info` issue has a maintainer comment newer than its Parked
   question, run a quiet Triage pass (see "Triage pass", points 2 and 3).
   It asks nothing.
2. **If this issue was resumed from a Pause note at Session start**, and
   Session start step 2 has not run yet this session, run it now: consume
   the newest Handoff, if any (mechanics in the Handoff section below).
   This is the one place that deferred step is picked back up. It runs
   before the Context Budget check: a session that stopped first would
   write a newer Handoff, and the next session reads only the newest, so
   this one's state would be lost.
3. **Context Budget check**: above ~40% of the context window → write a
   Handoff and stop (mechanics in the Handoff section below).
4. Return to Queue selection.

## Ping and Park

How a Loop Session handles a mid-issue question it must not answer itself:

- **When**: only for a decision the maintainer alone can make — a genuine fork
  in the brief, not something resolvable by reading the code, the issue, or the
  docs. Guessing is the failure this prevents; so is pinging for what you could
  have looked up.
- **Ping**: send the question in one line as a push notification — in Claude
  Code, with the built-in `PushNotification` tool (load it via ToolSearch if it
  is deferred) — then start a ~15 minute deadline timer: a backgrounded
  `sleep`, whose completion notification is the signal to Park. Keep working
  the turn while it runs; the maintainer's answer, if it comes, arrives
  mid-turn alongside a tool result. Do not end the turn to ask: that stalls
  the loop indefinitely, the exact cost Park exists to remove (ADR-0001). On
  other harnesses the push is weaker: Codex's `notify` fires only at turn end
  and Pi has no channel. Either way the timer and Park still apply, and the
  tracker comment remains the durable record.
- **Journal the ask** as the ping goes out: overwrite `.factory/journal.json`
  with `step: "ask"` and `openQuestion` set to `{text, askedAt}` — the
  question, and the ISO 8601 time it was posted. This write and the other
  trigger's Park (below) are the only ones that set `openQuestion`, and Park
  keeps it while it runs. Recovery reads the pair: a journal carrying
  `step: "park"` and a non-null `openQuestion` is a Park that crashed
  halfway, and the journaled text is the only copy of the reason its
  comment still needs.
- **Answered before the timer** → stop the timer, continue the issue with
  context intact. No Park, no state change. The answer is a maintainer
  decision: refresh the Pause note with it (mechanics below).
- **Unanswered** → Park. Overwrite the journal with `step: "park"`, keeping
  the `openQuestion` the ping wrote, then run these four steps in order:
  1. **Store the work**: commit what exists on the issue branch and push it.
     The working tree must be clean and the default branch untouched — Parked
     work lives only on its branch.
  2. **Post the question** as a tracker comment on the issue, opening with the
     AI disclaimer the `/triage` skill (`~/.claude/skills/triage`) requires on
     agent-written tracker comments:
     `> *This was generated by AI during triage.*` — followed by the question,
     and a note of the branch name and what state the shelved work is in.
  3. **Re-label**: swap `ready-for-agent` for `needs-info` (an issue carries
     exactly one state label), and move the tracker state back to an
     **unstarted** state. Both matter: Queue selection requires
     `ready-for-agent` *and* an unstarted state, so an issue left in a
     started state would never re-enter the Queue even after it is
     re-labeled. Only now delete the Pause note (`.scratch/pause-note.md`)
     — this is the issue boundary that closes it. Deleting any earlier
     would be a mistake: until the re-label lands, the Pause note is the
     only record that a Park is half-finished, and an issue left started
     with `ready-for-agent` still on it cannot re-enter the Queue on its
     own.
  4. **Continue**: a Park is an issue boundary like a landing, so return to it
     — run the Issue boundary steps, then the next Queue issue.
- **Re-entry**: the maintainer answers the tracker comment; the next Triage
  pass moves the issue from `needs-info` back to `ready-for-agent` (see
  "Triage pass"), and it re-enters the Queue like any other issue. The
  session that picks it up finds its work waiting on the branch
  (Implementation).
- **The other trigger**: a Park with no question behind it. A Landing gate
  that fails with no fix forthcoming is the main case; every rule elsewhere
  that Parks "by the other trigger" is another (a second failed dispatch, a
  broken check command, a red required check, the review cap, a PR sent
  back twice). It runs the same four steps, with the failure and what it
  would take to clear it posted in place of the question. There was no
  ping, so the Park journals the reason itself: overwrite the journal with
  `step: "park"` and `openQuestion` set to `{text, askedAt}`, where `text`
  is the comment's reason line (`Landing gate(s) failed: … To clear: …`)
  and `askedAt` is when the Park began. Without it, a crash mid-Park leaves
  recovery no reason to post, and the Park is reversed instead of
  finished.

## Pause note

A Pause note (`.scratch/pause-note.md`) records the one issue in flight so
an interruption mid-issue (a usage cutoff, a killed session) can be
resumed. It is written on pickup (State mirroring), refreshed only on a
maintainer decision or an irreversible external action, deleted when the
issue lands or is Parked, and never trusted without verification. The full
rules are in `${CLAUDE_PLUGIN_ROOT}/protocol/pause-note.md`: read it when
Session start finds a Pause note, and before refreshing one.

## Handoff

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/handoff.md`, under this same heading:
read it before writing a Handoff, and when Session start finds one to consume.

## Milestones

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/conventions.md`, under this same
heading: read it in a Planning Session, in `/factory-adopt`'s re-triage sweep,
or when a milestone question comes up.

## Wayfinder maps

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/conventions.md`, under this same
heading: read it before charting a map, or for which labels the reserved
planning namespace holds.

## Security sweeps

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/conventions.md`, under this same
heading: read it in a Planning Session, in `/factory-adopt`'s re-triage sweep,
or when deciding the attack-surface test.

## The stamp

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/conventions.md`, under this same
heading: read it when stamping or checking a stamp.

## Migration

Moved to `${CLAUDE_PLUGIN_ROOT}/protocol/migration.md`, under this same
heading: read it when routing into `/factory-migrate`.
