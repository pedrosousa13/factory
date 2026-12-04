# Factory protocol: Project conventions

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when planning, adopting,
stamping, or deciding a milestone, wayfinder or security-sweep question. A
section named below without a file is a section of `PROTOCOL.md`.

## Milestones

Every open issue carries exactly one milestone — a third invariant axis
alongside the category label and the state label (see "The stamp" table).
Per-axis, exactly as the other two: assigning a milestone must not disturb
either label, and a Project's own domain labels stay untouched. A milestone
is a tracker field or its equivalent, never a triage label; how to list a
Project's milestones and set one on an issue is the tracker's business
(`docs/agents/issue-tracker.md`).

Three places enforce it:

- **Issue creation, in a Planning Session.** A new issue is filed with a
  milestone already set, the same as it is filed with a category label.
- **`/factory-adopt`'s re-triage sweep.** Proposes a milestone for every
  open issue alongside its category and state, in the same
  maintainer-approved batches (`skills/factory-adopt/SKILL.md`, "Phase 2"),
  and backfills issues a prior sweep left unassigned.
- **The stamp docs.** The convention is written in
  `docs/agents/triage-labels.md` for every stamped Project — the same file
  that carries the category and state conventions.

**No milestones defined.** The invariant cannot hold until the Project has
milestones to assign. Finding none (the Project's milestone list is empty) —
surface that to the maintainer and stop there for this axis, rather than
skipping it silently or inventing milestone names: naming milestones is a
maintainer decision, made once, outside any sweep or issue-creation step.
Category and state labeling proceeds regardless. This mirrors Queue scope's
own "no milestones" case (`PROTOCOL.md`, Queue selection), and doesn't contradict it: the invariant is
the goal state a Project grows into, not a precondition Queue scoping
already requires — Queue scoping already works with milestones only
partially applied.

**Declining a milestone.** The maintainer may decline one for a specific
issue — an explicit decision, not an oversight, and it must read as one.
Record it as a tracker comment on the issue, opening with the AI disclaimer
used elsewhere for agent-written tracker comments (see Ping and Park), then
this exact marker line beneath it:

**Milestone: declined by the maintainer.**

Human-readable context belongs beneath the marker — which milestone was
proposed, and why it was declined if the maintainer said — but detection
depends only on the marker, not on that prose.

A decline is recognised **only** by a comment containing that exact line.
Nothing else counts: not a comment that merely discusses milestones, not a
maintainer remark in passing. Before proposing a milestone to an
unassigned issue, check its comments for the marker: an issue that already
carries one is left alone, not re-proposed every sweep.

**Ambiguous or absent record** — no comment contains the marker, or
whether one does is unclear — the issue is treated as *not declined*, and
the sweep proposes a milestone again. Re-asking costs the maintainer one
approval; wrongly inferring a decline from vague prose silently strips an
issue out of the invariant forever. Fail toward asking.

## Wayfinder maps

A Planning Session may chart an effort too large or too foggy for one
session with the `/wayfinder` skill (`~/.claude/skills/wayfinder`): a map
issue plus decision tickets on the Project's tracker, each carrying a
`wayfinder:*` label. The finished map's destination — typically a spec —
feeds the normal slicing flow that produces `ready-for-agent` issues; the
map itself never does.

Wayfinder issues are planning artifacts, not work items, and every
invariant and sweep in this document skips them: no category label, no
state label, no milestone, no priority label. They never carry
`ready-for-agent`, so they can never enter a Queue — the loop and a map
share a tracker without either seeing the other. How a tracker expresses
the map, its child tickets, blocking, and the frontier is the adapter's
business: a "Wayfinding operations" section in
`docs/agents/issue-tracker.md`. The section is optional — a repo stamped
before it existed still satisfies the loop's stamp check — but a repo
without it leaves `/wayfinder` with no per-tracker instructions: the skill
falls back to local markdown only when no tracker is provided at all, so on
a stamped repo it would be improvising against the live tracker. Add the
section before charting a map here — re-running `/factory-adopt` retrofits
it from the current template.

The reserved planning namespace is every label that starts with
`wayfinder:` or `planning:`. Today that is `wayfinder:map`,
`wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`,
`wayfinder:task`, and `planning:prd`. The match is on the prefix, so a new
artifact kind inherits the exclusion by naming itself in the namespace.
Triage (`~/.claude/skills/triage`) skips every issue in this namespace: it
assigns no category, no state, no priority, and no milestone to one.

## Security sweeps

Security work must be planned work, or it never exists: the loop never
invents work, and a Planning Session grilling a feature into issues has no
reason to file an injection check on its own. So it is a convention,
enforced at the same points as the milestone invariant.

**The attack-surface test.** A Project needs security sweeps when its
software accepts untrusted input, serves HTTP, authenticates anyone, stores
user data, or calls third-party services. A Project that does none of
these — a local-only tool, a conventions repo like the Factory's own — does
not. An agent proposes the test's outcome; the maintainer decides it, and
the decision holds until the Project's shape changes.

**One sweep issue per milestone that touches the surface.** Every milestone
containing issues that touch the attack surface also carries one
security-sweep issue: a full OWASP Top 10 pass over the Project's code as
it stands, filed, triaged, and milestoned like any other issue (category
`Improvement` — an audit of existing behavior, not a new capability or a
known defect), and blocked by the milestone's attack-surface issues so it
runs after they land. Its brief asks for findings filed as new issues
labeled `needs-triage` — the sweep reports; it does not fix, and nothing it
files enters a Queue until the maintainer triages it: executing a planned
sweep's brief is not the loop inventing work, any more than landing any
other brief is. The maintainer may consolidate several milestones' sweeps
into fewer — an explicit decision, not a default.

A sweep skips every issue in the reserved planning namespace, the same as
every other invariant in this document: a wayfinder map or a PRD never
touches the attack surface, so a sweep never treats one as though it did.
Findings a sweep files are ordinary issues labeled `needs-triage`, never
planning artifacts — a sweep never mints a `wayfinder:` or `planning:`
label.

**Intertwined criteria, as a complement.** A Planning Session slicing an
issue that touches the attack surface writes security acceptance criteria
into that issue's brief. This is discipline for briefs, not a substitute
for the sweep issue — the sweep is the artifact a session can check for.

**Declining.** The maintainer may rule that the Project fails the
attack-surface test, or decline sweeps outright. Record it in the Project's
`GLOSSARY.md` (creating the file if the Project has none yet — a standing
decision is exactly what it exists to hold; a multi-context repo records it
in `GLOSSARY-MAP.md` instead) with this exact marker line:

**Security sweeps: declined by the maintainer.**

Human-readable context belongs beneath the marker, but detection depends
only on the marker — the same rule as declining a milestone. An ambiguous
or absent record means *not declined*, and the sweep is proposed again.
Fail toward asking.

Three places enforce it — the same three as the milestone invariant:

- **Planning Sessions**, `/factory-new`'s first included. Filing a
  milestone's issues includes filing its security-sweep issue when any of
  them touch the attack surface, wired blocked-by.
- **`/factory-adopt`'s re-triage sweep.** For each milestone with
  attack-surface issues but no security-sweep issue — open or completed —
  and no recorded decline, propose one in the same maintainer-approved
  batches. This is also how a Project adopted before this convention
  existed picks it up.
- **The stamp docs.** The convention is written in
  `docs/agents/triage-labels.md` for every stamped Project — the same file
  that carries the milestone convention.

## The stamp

What `/factory-new` installs and `/factory-adopt` retrofits — the conventions
the loop relies on. The file half of the stamp lives in
`${CLAUDE_PLUGIN_ROOT}/templates/stamp/`, parameterised; those templates are its only source, and a
stamping skill fills their placeholders rather than hand-writing conventions.

| Piece | Convention |
| --- | --- |
| Repo | `~/apps/<name>`, private GitHub remote over SSH |
| Issue tracker | One tracker per repo, satisfying the tracker contract (`protocol/tracker-contract.md`), documented in `docs/agents/issue-tracker.md` |
| Labels | Tracker-dependent: 5 triage states + 3 categories, plus started-state and priority where fields are missing |
| Milestones | Every open issue carries exactly one, a third axis alongside category and state — see "## Milestones" |
| Agent docs | `AGENTS.md` + `docs/agents/` (issue-tracker, triage-labels, domain) |
| Domain docs | `GLOSSARY.md` + `docs/adr/`, created lazily |
| Scratch | `.scratch/` gitignored; Handoffs in `.scratch/handoffs/`, Pause note at `.scratch/pause-note.md` |
| Git | Branch per issue → PR → merge on green; no direct commits to the default branch |
| Config | `.factory/config.json`, committed; `stampVersion` current means stamped and current — see "## Prerequisites: a stamped Project repo" |
