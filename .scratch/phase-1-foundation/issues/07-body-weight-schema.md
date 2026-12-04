# 07: Body weight schema

**What to build:** The database can hold my body weight, one entry per date, in pounds. Logging again on the same date replaces that day's entry. Proven by contract tests.

**Blocked by:** 04 (Sign in / sign out)

**Status:** ready-for-agent

- [ ] Migration adds `body_weights` (user_id, measured_on date, weight_lb numeric(6,2) > 0) with unique (user_id, measured_on)
- [ ] RLS: rows only for their owner
- [ ] Data layer exposes a body weight repository whose save upserts on (user, date)
- [ ] Types regenerated
- [ ] Contract tests: B can't read or modify A's body weight; saving twice on the same date leaves one row with the second value; zero or negative weight rejected
- [ ] `tsc --noEmit` and `vitest run` pass
