# Factory protocol: PRs waiting on the maintainer

Part of the Factory protocol, split out of `${CLAUDE_PLUGIN_ROOT}/PROTOCOL.md`
so a Loop Session reads it only when it needs it: at Queue selection, under
merge policy `human`. A section named below without a file is a section of
`PROTOCOL.md`.

## Closing out PRs waiting on the maintainer

Under merge policy `human` (see Landing gate), Queue selection starts here.
For each open issue in a started state whose branch has a PR from the loop,
look at the newest such PR:

- **Approved, with green required checks** → merge it with the resolved
  method, delete the branch, and mirror completion in the tracker.
- **Merged by the maintainer** → mirror completion in the tracker.
- **Changes requested, or a red required check, newer than the branch's
  last push** → the issue goes back to the Queue: move it to an unstarted
  state with `ready-for-agent` kept, and comment the review or failure
  (with the AI disclaimer). Whoever picks it up reuses its branch and PR
  (Implementation), and the review comments are part of its brief. A
  review or failure older than the last push is already answered: leave
  the PR for the maintainer. Sent back once already (the loop's earlier
  comment says so) → Park it instead, by the other trigger (Ping and Park).
- **Closed without merging** → the maintainer declined it: move it to an
  unstarted state, swap `ready-for-agent` for `needs-triage`, and comment
  the PR link (with the AI disclaimer). The next full Triage pass asks
  what to do with it.
- **Still open, no review** → leave it. It stays out of the Queue, because
  the issue is started.

The tracker calls are the adapter's. Completion is State: completed. The
move back to unstarted is the adapter's Park call with one change: put the
state label named above where Park puts `needs-info`, or, where
`ready-for-agent` is kept, leave the labels as they are.
