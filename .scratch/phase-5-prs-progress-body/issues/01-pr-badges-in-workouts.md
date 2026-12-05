# 01: PR badges in workouts

**What to build:** While logging (and when viewing a finished workout from History), every working set that currently holds a PR shows one badge as soon as it is logged, even while it is still saving or marked "not saved". The badge is chosen by priority 1RM > Heaviest > Reps, and each type has its own label and colour. Tapping the badge opens a small in-app sheet listing every PR the set holds (Most reps labelled with its weight). A compound 1RM that a later heavier single beat keeps its badge, but the sheet shows it as a past 1RM. Badges recompute immediately when sets are edited, deleted or flagged as warm-ups. Domain: `SetPrs` gains `current` (held types the set is still the current record for; differs from `held` only for beaten compound 1RMs). Badges come from `setPrs` over `historyWithViewedWorkout` of the history the card already loads, so no extra fetch. See spec: PR badges while logging.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Domain tests through the entry point: `current` equals `held` except for a compound 1RM beaten by a later single; isolation 1RMs drop out of `held` when beaten; results change when the history passed in has a set edited, flagged as a warm-up or removed
- [ ] Existing test that `prList` agrees with the badges still passes
- [ ] Badge shown on working sets only, at most one per set, by priority, in both in-progress and finished workouts
- [ ] Pending and "not saved" sets get badges
- [ ] Tapping a badge lists all held PRs and marks past compound 1RMs; it doesn't interfere with the row's inline-edit tap
- [ ] Editing, deleting or warm-up flagging a set moves badges immediately
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone (including logging a PR in airplane mode)
