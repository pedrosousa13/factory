# Factory protocol: running out

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when the Queue is still
empty after a Triage pass. A section named below without a file is a section
of `PROTOCOL.md`.

## Reporting a run-out

What to report depends on scope:

- **Waiting PRs.** Whatever the scope, the report also lists the PRs still
  waiting on the maintainer's review (merge policy `human`).
- **Unscoped** (Everything, or no milestones in the Project) → notify the
  maintainer with a push notification (one-line status; in Claude Code, the
  `PushNotification` tool), as before.
- **Scoped to a milestone** → an empty scoped Queue means agent-ready work is
  exhausted, not that the milestone is complete — those are different
  claims, and conflating them is exactly the failure scoping guards against.
  Re-fetch the milestone (don't reuse the Session-start snapshot — landed
  issues may have moved its progress since) and report its real progress
  plus a breakdown of its still-open issues: how many carry
  `ready-for-human`, how many carry `needs-info`, and how many
  `ready-for-agent` issues remain blocked by unfinished work.
  The breakdown covers **every still-open issue in the milestone**, not just
  the ones that reached the Queue — so it needs its own query, not a re-count
  of the `ready-for-agent` candidates already fetched. Counting within the
  Queue is the mistake to avoid: it can only ever find `ready-for-agent`
  issues, and would report zero for the two labels that matter most here.
  The blocked count is a fresh count at report time, not a tally accumulated
  as the loop skipped issues — a session-long tally counts the same issue
  once per iteration, so two runs over identical state would disagree.
  Deliver this the same way as the unscoped case: a push notification (in
  Claude Code, the `PushNotification` tool) with a one-line status, the
  detail in the session.
- **Scoped to (No milestone)** → the same breakdown (`ready-for-human`,
  `needs-info`, blocked counts) among no-milestone issues, delivered the same
  way, with no progress figure — there is no milestone entity to report it
  against.

The loop never invents work, scoped or not.

After the report, an interactive session goes on to the next step:
planning. If the Context Budget is spent, write a Handoff and stop as
usual. Note in it that the session ran out, and whether a retrospective is
pending. The next `/factory` resumes there. Otherwise, first run a
retrospective, if this session landed or Parked at least one issue since
its last retrospective, or the Handoff it consumed says one is pending. The `/retro` skill
(`~/.claude/skills/retro`) is human-invoke-only, so read its SKILL.md and
apply it directly to this session, and to the sessions the Handoff names.
If it is not installed, skip it and say so. Its findings are changes to the
agent's environment: checks, navigation pointers, coding standards. They
become candidates for planning. The retrospective files nothing itself.
Then open a Planning Session in this session. Start by asking what to plan, in the shape of
"Asking the maintainer". Base the recommendation on the report you just
made and on the tracker. Candidates are a scoped milestone's remaining
non-agent work, the frontier of an open wayfinder map, the next milestone
with no issues yet, and the retrospective's findings. The maintainer
creates the work there. The loop does not create it. When the Planning
Session ends, check the Context Budget. Over budget → write a Handoff and
stop. Under → return to Queue selection, with a fresh run-out allowance:
the issues the maintainer just made `ready-for-agent` are the Queue now. A
headless run stops after the report.
