# Gym Tracker

A personal log of strength workouts: what was planned, what was lifted, and how it is trending. All weights are in pounds.

## Planning

**Split**:
A named training plan made up of an ordered rotation of split days (e.g. PPL). One split is active at a time.
_Avoid_: Program, routine, plan

**Split day**:
One entry in a split's rotation, listing the exercises to do with target sets and reps. A template, never a record of what happened.
_Avoid_: Day, template, session

**Next split day**:
The split day after the most recently finished workout's split day in the active split's rotation, wrapping around.
_Avoid_: Today's workout, scheduled day

## Exercises

**Exercise**:
A movement that can be logged, such as Bench Press. Either built-in (shared, read-only) or custom (owned by one user).
_Avoid_: Lift, movement

**Compound exercise**:
An exercise that works several joints (squat, bench, deadlift, overhead press, rows). Every other exercise is an isolation exercise.
_Avoid_: Big lift, main lift

**Archived exercise**:
A custom exercise the user deleted. It no longer appears in search, but its history is kept.

## Logging

**Workout**:
One gym visit's record of exercises and sets. When it starts from a split day, it gets a copy of that day's exercises, and later edits to the split don't change it. A workout is in progress until finished; a user has at most one in progress.
_Avoid_: Session, training

**Set**:
One logged effort on an exercise: weight and reps, optionally RPE. A set exists only once it is logged; there are no planned or unchecked sets.
_Avoid_: Rep set, entry

**Working set**:
A set that is not a warm-up. Only working sets count toward PRs, top set and progress.

**Warm-up set**:
A set flagged as preparation. It shows in history and last time, but is ignored by every metric.

**Added load**:
For bodyweight exercises, the weight added on top of the lifter's body (0 = body weight only). For dumbbell exercises, the logged weight is per dumbbell.

**Last time**:
The sets for an exercise from the most recent finished workout before this one that included it, with that workout's date.

**Heaviest ever**:
The heaviest working set ever logged for an exercise, shown with its reps and date.
_Avoid_: Max, best

**Top set**:
A workout's heaviest working set for an exercise. Ties go to the set with more reps.

**Import**:
One upload of a CSV file (or pasted CSV text) that created finished workouts from an old log. An import is undone as a unit: undoing it deletes every workout it created, including later edits to them.
_Avoid_: Upload, sync, migration

**Imported workout**:
A finished workout created by an import, one per date in the file. It has no split day and no timer totals, and otherwise counts like any other workout.

## Timing

**Phase**:
The workout timer's current state: Active (working) or Rest. A new workout's timer is not started (idle) until the first tap, which starts Active; each later toggle flips the phase.
_Avoid_: Mode, interval

## Metrics

**Single**:
A working set of exactly 1 rep.

**PR**:
A working set that beat every earlier working set on the same exercise in one of three ways: **heaviest weight** (most weight on any set), **most reps** at that exact weight, or **1RM** (heaviest single, compared only with earlier singles). The first working set ever on an exercise is a heaviest PR and the first single ever is a 1RM PR; a most-reps PR needs at least one earlier working set at that exact weight. Ties never count: the earlier set keeps the PR.
_Avoid_: Record, personal best, PB, max

**1RM**:
A single heavier than every earlier single on that exercise. A real lift, never an estimate.
_Avoid_: e1RM, estimated max (not used in this project)

**Body weight**:
The user's own measured weight on a date. Separate from any lifted weight.
_Avoid_: Weight (on its own; always say body weight or lifted weight)
