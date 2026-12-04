# 04: Bad-signal retries and "not saved"

**What to build:** On bad signal everything still appears immediately. Failed writes retry in the background with backoff (about 1 s doubling to a 30 s cap) for as long as the app is open. After 3 failed attempts, the set, exercise, timer or notes item shows a "not saved" marker, and tapping it retries now. A banner shows while anything is unsaved. A write the server rejects as invalid (not a network failure) is rolled back with an error instead of retried. Nothing is persisted locally.

**Blocked by:** 02

**Status:** done

- [x] Retry with backoff and a cap; the queue stays in order (later writes wait behind a failing one).
- [x] "Not saved" after 3 failures, on the item the write belongs to. "Retry now" resets the backoff.
- [x] Server rejections roll the change back and surface an error.
- [x] The session exposes an "anything unsaved" flag, and the UI shows a banner from it.
- [x] Retried inserts never duplicate (relies on client ids from 02).
- [x] Session tests with fake timers and a failing fake repository cover backoff timing, the marker, retry now, rollback, the unsaved flag and recovery once the repository succeeds.
- [ ] Hand check: airplane mode while logging, then signal back. (Owner, on the iPhone.)
- [x] `tsc --noEmit` and `vitest run` pass.
