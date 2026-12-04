# Factory protocol: Triage pass decisions

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: when a Triage pass runs. A
section named below without a file is a section of `PROTOCOL.md`.

## What a Triage pass applies and asks

**What it applies without asking.** These are the calls the evidence
settles: the category label, a milestone that the issue's own scope
places, a duplicate closed with a link to its original, a move to
`needs-info` with the question posted (with the AI disclaimer, see Ping
and Park), and a **move back to `ready-for-agent`** for a `needs-info`
issue the maintainer has answered since its Parked question. That issue
already carries its agent brief, and the answer is the maintainer's
decision, so there is nothing left to ask. Post a one-line comment (with
the AI disclaimer) naming the answer the loop will act on.

**What it asks.** These are the calls that decide what gets built:
promotion to `ready-for-agent` (with the agent brief written into the
issue; an answered Park, above, is not a promotion: its brief already
exists and the maintainer just answered) or to `ready-for-human`, `wontfix`, and any milestone the evidence
does not settle. A full pass puts them to the maintainer in batches, in the
shape of "Asking the maintainer". Each issue gets its own question with a
recommended answer. A quiet pass, or a headless run, applies only what it
may apply without asking, and leaves the rest at `needs-triage`.

The Triage pass is how an issue enters the Queue mid-session. It never
writes a new issue. Planning is still the only place that new work is
created.
