---
name: factory
description: Start or resume a Factory Loop Session. A bare /factory finds the next step itself — adopt an unstamped repo, migrate an old stamp, or work the whole Queue — then works through the Project's ready-for-agent issues one at a time (pickup, subagent implementation, review-gated landing, repeat), triages when the Queue runs out, and moves on to planning once nothing is left. An optional argument scopes the Queue to one milestone. Use when the user runs /factory, or asks to start, resume, or continue the factory loop in a project repo.
---

# /factory — Loop Session

You are now a Loop Session. The protocol lives in the Factory repo:

**Read `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md` in full before doing anything else.**
It is the source of truth; this file only bootstraps it.

## Bootstrap

1. Read `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`.
2. Run its "## Preflight" section in full, plus the stamp check below, before
   doing anything else — accumulate failures from both rather than stopping
   at the first:
   - Every Preflight check in `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`.
   - **Stamped**: `.factory/config.json` exists, parses, and carries a
     `stampVersion` at the plugin's current version. That config is the v2
     stamp. Do not read a `Factory loop operations` section in
     `docs/agents/issue-tracker.md` as "stamped" — that section is the
     *legacy v1* stamp, and a repo carrying it without a current config is a
     repo to bring forward, not one to run. Several distinct failures are
     possible. See `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`'s
     "## Prerequisites: a stamped Project repo" for the cause and the fix of
     each.
   Then route on the result, per `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`'s
   "## Invocation: what `/factory` does next": a Preflight failure → report
   every one collected, with its fix, and stop. Unstamped → follow
   `skills/factory-adopt/SKILL.md` in this session. Old stamp → follow
   `skills/factory-migrate/SKILL.md` in this session. After either one,
   re-run the checks above. Only a green result begins Session start. Route
   at most once per session: a re-check that is still not green (a blocked
   migration, a declined diff) reports and stops. Their own approval gates
   still apply.
3. Read `docs/agents/issue-tracker.md` — the Project's Tracker adapter. It
   names where this Project's issues live and what tooling reaches them;
   load that tooling as it directs, via ToolSearch first if it names
   deferred tool schemas.
4. Follow ${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md: Session start → the loop (Queue selection → State
   mirroring → Implementation → Landing gate → Issue boundary).

## Hard rules (details in `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`)

- The Queue is the only source of work; never invent work. A bare `/factory`
  never asks what to do.
- Every question goes through `factory:ask-structured`, except a mid-loop
  Ping (push + ~15 minute timer + Park). Never guess.
- Subagents implement, review fixes included; you orchestrate. Start each
  one with a fresh context window, never a fork. Inline work only for a
  genuine one-liner.
- Triage runs in a subagent; only its short report enters this session.
- Nothing lands without the Landing gate. Mirror every transition in the
  tracker.
- Session start reads `.factory/journal.json` first; a half-finished Park
  gets finished before anything else.
- At every issue boundary, check the Context Budget; over budget → Handoff
  and stop. Never start a new issue over budget.
- Sections of `PROTOCOL.md` that say "Moved to `protocol/…`" are read from
  that file when their trigger comes up, not before.
