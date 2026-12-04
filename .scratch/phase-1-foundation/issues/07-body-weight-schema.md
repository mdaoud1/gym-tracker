# 07: Body weight schema

**What to build:** The database can hold my body weight, one entry per date, in pounds. Logging again on the same date replaces that day's entry. Proven by contract tests.

**Blocked by:** 04 (Sign in / sign out)

**Status:** done

Note: the data layer exposes `bodyWeightRepository` with `save(measuredOn, weightLb)` (upsert on user + date; returns `invalid-weight` / `not-signed-in` / `unknown` errors) and `list()` (oldest date first).

- [x] Migration adds `body_weights` (user_id, measured_on date, weight_lb numeric(6,2) > 0) with unique (user_id, measured_on)
- [x] RLS: rows only for their owner
- [x] Data layer exposes a body weight repository whose save upserts on (user, date)
- [x] Types regenerated
- [x] Contract tests: B can't read or modify A's body weight; saving twice on the same date leaves one row with the second value; zero or negative weight rejected
- [x] `tsc --noEmit` and `vitest run` pass
