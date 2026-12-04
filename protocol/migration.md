# Factory protocol: Migration

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when routing into
`/factory-migrate`. A section named below without a file is a section of
`PROTOCOL.md`.

## Migration

Migration carries a repo from an old `stampVersion` — including the legacy v1 stamp
detected by the stamp check in `PROTOCOL.md`'s "Prerequisites: a stamped Project
repo" — to the plugin's current one.

**What ships today.** The plugin computes a migration. It detects the stamp, builds the
step chain, diffs the adapter document against its template, and renders the new
`config.json`. `/factory-migrate` is the entry point: it applies that result on a repo
whose stamp is legacy v1 or older than the plugin's current version. A repo with no stamp at all is not
`/factory-migrate`'s job. Run `/factory-adopt` there instead. It is safe to re-run and it
uses the same section rules.

**Steps.** Migration runs as a chain of versioned steps: v1 to v2, v2 to v3, and so on. The
plugin computes one combined diff for all pending steps, shows it to the maintainer once,
and takes one approval — never one diff per step, even when several steps must run to
reach the current version.

**Idempotent by design.** Each step is idempotent: a repeat run finds nothing left to do.
A step interrupted partway repairs itself on the next run, because of the
order it writes in: the adapter document first, `config.json` last. That order is
load-bearing. `config.json` carries the stamp, so writing it last makes it the single
commit point. A crash before it leaves the repo at its old stamp, and the whole step runs
again. The reverse order leaves a repo stamped at the new version with a document nothing
retrofitted, and the next run reports nothing pending. This is what makes migration safe to
interrupt — a maintainer can stop a run at any point and re-run it later without auditing
what already landed.

**Section rules.** Migration reuses the adopt skill's section rules for template files; see
`skills/factory-adopt/SKILL.md`.

**The v1 to v2 step asks only what a v1 repo cannot answer.** It detects the tracker choice
from the legacy adapter document, `docs/agents/issue-tracker.md`, and offers it for
one-tap confirmation. It reads the tracker name from the H1 line only, case-insensitively,
and never guesses it from the rest of the document. A document that carries front matter or
a preamble before its H1 therefore falls through to asking for the tracker cold. A v1 repo
has no record of merge policy or attack surface, so the step asks both fresh, with no
silent default (see "Asking the maintainer"). Applying the step then writes `config.json`,
retrofits the missing sections, and sets the stamp version.

**The v2 to v3 step renames the glossary.** Upstream skills (`domain-modeling`, `triage`,
`tdd`, and others) now read `GLOSSARY.md`, not `CONTEXT.md`. The step does three things, and
asks nothing:

- It renames `CONTEXT.md` to `GLOSSARY.md` with `git mv`. When neither exists, there is
  nothing to rename: the glossary is created lazily.
- In `AGENTS.md`, `docs/agents/domain.md`, and `docs/agents/triage-labels.md`, it replaces
  the token `CONTEXT.md` with `GLOSSARY.md`, and `CONTEXT-MAP.md` with `GLOSSARY-MAP.md`.
  That substitution is the whole v3 change to those files. It is not a template retrofit,
  so it never raises the adopt section rules' keep-mine choice: a file that kept the old
  name would point at a glossary the same run renamed away.
- It bumps `stampVersion`. Every other `config.json` field stays as it is.

Renames and substitutions land with the documents, before `config.json`. Two cases block
the step instead. The plan reports them, the run writes nothing, and the stamp stays at its
old version until a re-run finds them resolved:

- **Both `CONTEXT.md` and `GLOSSARY.md` exist.** The step renames neither and overwrites
  neither. The maintainer merges the two by hand.
- **`CONTEXT-MAP.md` exists** (a multi-context repo). The map and the per-context
  glossaries it lists, and the links between them, are the maintainer's to rename by hand.
  The step does not automate them.

**The v3 to v3.1 step updates the adapter document.** The GitHub adapter template gained
a one-call Queue listing that orders the candidates and marks the blocked ones, native
issue dependencies as a third kind of blocker, and an **Answered Parks** call. The step
asks nothing when the repo's `docs/agents/issue-tracker.md` is byte-identical to the
3.0.0 template rendered for it (kept in `${CLAUDE_PLUGIN_ROOT}/templates/previous/3.0.0/`):
the maintainer never edited it, so it is replaced with the current template inside the
one diff. An edited document gets the section rules and their three choices. The step then
bumps `stampVersion`, like v2 to v3.

A v1 repo takes every step in one plan.

**A stale stamp blocks autonomous execution only.** Preflight reports it as a failure that
stops execution and not planning. Planning skills stay available, because they read the
prose docs, not the stamp. A headless run reports the pending migration and stops, because
preflight's stale-stamp failure blocks execution until the repo is migrated. An interactive
run migrates now: `/factory` routes into `/factory-migrate` in the same session (see
"Invocation"), and begins Session start only after a green re-check. The maintainer still
approves the migration's one diff, and declining it stops the run. Migration ends
with a full preflight check that validates the config against the adapter document and the
live tracker, and runs the non-interactive push check. Only a green preflight at the current
version unblocks execution.

**A stamp newer than the installed plugin also blocks execution**, with the message
"update the Factory plugin." The plugin never downgrades files.
