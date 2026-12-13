# 04: kg switch

Spec: `../spec.md`

**What to build:** A user whose old log is in kilograms turns on **This file is in kg** before checking. Weights are converted to pounds once, rounded to 0.01, and the preview shows the pound values. A converted weight above the app's maximum is a bad row. Everything after the import is in pounds, as always.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The domain Read function takes a unit (`lb` | `kg`); kg weights × 2.20462262 rounded to 0.01 before validation, so the max-weight check uses pounds.
- [ ] The switch sits next to the CSV input; toggling it re-checks the input.
- [ ] Preview weights / summary reflect pounds.
- [ ] `docs/adr/0001-pounds-only.md` amended: kg → lb conversion allowed only at the import boundary, once, before storage; storage and display unchanged.
- [ ] Vitest: conversion and rounding (e.g. 100 kg → 220.46 lb, 0 stays 0, 2.5 kg), the max-weight check after conversion, lb unchanged.
- [ ] `tsc --noEmit` and `vitest run` pass.
