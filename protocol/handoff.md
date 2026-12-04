# Factory protocol: Handoff

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when writing a Handoff, or
consuming one. A section named below without a file is a section of
`PROTOCOL.md`.

## Handoff

How a Loop Session bridges to the next one when its Context Budget is spent:

- **Issue boundaries only.** A Handoff is written after an issue lands or is
  Parked, or when the loop runs out with no issue in flight, never
  mid-issue. The boundary guarantees no issue is half-done, so a Handoff
  never carries half-done work.
- **Follow the `/handoff` skill** (machine-level, at
  `~/.claude/skills/handoff` — it is human-invoke-only, so the session
  reads its SKILL.md and applies the instructions directly), with two
  Factory overrides:
  - **Destination**: `.scratch/handoffs/` in the Project repo, not the OS
    temp dir the skill defaults to.
  - **Name**: `<timestamp>.md` — a full date-time prefix, `YYYY-MM-DD-HHMM`,
    optionally a short slug after it, e.g. `2026-07-28-0912-resume-queue.md`.
    The fixed-width prefix is what makes "newest" — last in lexicographic
    order, as Session start reads it — correct.
- **Contents**: where the Queue stood, decisions made, and facts not
  recoverable from the artifacts (issues, commits, PRs, docs). A Handoff
  written at run-out also says so, whether a retrospective is pending, and
  which sessions it should cover (see Queue selection, "Empty Queue"). Reference,
  don't duplicate, what the artifacts already hold — the skill's own rule.
- **Then stop.** Send the maintainer a push notification (in Claude Code, the
  `PushNotification` tool; one line: Handoff written, fresh session needed)
  and stop cleanly. Resuming is just running `/factory` in a fresh session —
  its Session start consumes the Handoff and archives it to
  `.scratch/handoffs/archive/` (consume-once).
