# Factory protocol: Pause note

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when Session start finds a
Pause note, or before refreshing one. A section named below without a file is
a section of `PROTOCOL.md`.

## Pause note

How a Loop Session survives an interruption that lands mid-issue — a usage
cutoff, a killed session — where the Context Budget's own issue-boundary
discipline does not apply, because the interruption is external and arrives
whenever it likes, not when the session chooses to check.

- **Distinct from a Handoff, deliberately weaker.** A Handoff is trustworthy
  by construction: written only at issue boundaries, so it never carries
  half-done work. A Pause note is the opposite on purpose — written
  mid-issue, and never trusted without verification. Keeping the two
  separate is what protects the Handoff guarantee; folding a "maybe
  mid-issue" flag into one shared artifact would force every reader to check
  it, and the guarantee decays. The "Handoffs at issue boundaries only" rule
  is not relaxed by this section.
- **Location**: `.scratch/pause-note.md` — a single file, not a directory
  with an archive like `.scratch/handoffs/`. At most one issue is ever in
  flight, and a Pause note is never a history: it is overwritten in place on
  refresh and removed entirely once the issue it describes reaches a
  boundary. Nothing about it is ever read twice, so nothing about it needs
  archiving.
- **Written on pickup** — as part of, or immediately after, State mirroring
  (loop step 2): which issue, which branch, and what has been decided so far
  (nothing, at first pickup).
- **Refreshed** only on:
  - a maintainer decision (e.g., a Ping answered, an approval batch or a
    scope approved), or
  - an irreversible external action (e.g., a PR merged, a branch pushed, a
    remote or repo created, an approval batch actually applied).
  An approval batch is the maintainer-approved set of changes from a
  `/factory-adopt` re-triage sweep — not a Queue scope; the two are unrelated
  and must not be conflated.
  Nothing else triggers a rewrite — not an intermediate code state, which
  `git log`/`git diff` on the branch already shows. The bar stays this
  narrow so two agents working the same interruption refresh at the same
  moments; a vaguer trigger becomes either constant rewriting or a judgment
  call agents get wrong.
- **Deleted** when the issue lands (Landing gate) or is Parked (Ping and
  Park, step 3, after the re-label). Its existence must mean exactly one
  thing — there is half-done work in progress — and nothing else may cause a
  write outside pickup and the two refresh triggers above, or a delete
  outside landing and Park.
- **Consumed at Session start** (step 1), where it turns a dirty tree from
  an unconditional block into an informative one: if present, the session
  reads it and verifies its claims against `git status`/`git log` on the
  named branch and the issue's actual state in the tracker.
  - **Verified** → check out that branch and resume Implementation for it
    directly — skipping Queue selection and State mirroring, both already
    done.
  - **Not verified** (the branch is missing, the tracker's state doesn't match,
    or a claimed decision can't be confirmed) → the note is not trustworthy
    and must not be acted on. Do not guess or partially resume: fall back
    to the same stop-and-ask path a dirty tree with no Pause note takes,
    reporting which specific claim failed, and let the maintainer decide.
  It is read before the Handoff and answers a different question: the
  Pause note says what to resume right now, if anything; the Handoff says
  what to do once that issue reaches its own boundary.
