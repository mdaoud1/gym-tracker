# 06: Body weight trend chart

**What to build:** The Body tab shows a trend line chart of body weight over time, reusing the shared chart component from ticket 03, with a time-scaled x-axis and an lb y-axis. Tapping a point shows weight and date. One entry shows a single point; none shows an empty state. The chart updates in place after a save (and a delete, if ticket 05 has landed). Points come from a new domain `bodyWeightSeries(entries)`: `{ measuredOn, weightLb }`, oldest date first, one per date. See spec: Body weight.

**Blocked by:** 03 (Exercise progress chart), 04 (Body tab: log and list body weight)

**Status:** ready-for-agent

- [ ] Domain test through the entry point: unsorted input comes out oldest date first
- [ ] Chart uses the shared component and is fed only by `bodyWeightSeries`
- [ ] Tap-to-select readout; single-point and empty states
- [ ] Updates in place after save/delete
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone
