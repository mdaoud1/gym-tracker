# 03: Exercise progress chart

**What to build:** Below the PR list on the exercise detail screen, a line chart of the top set per finished workout (from `progressSeries`: warm-ups and the in-progress workout excluded, ties go to more reps). The x-axis is spaced by date and the y-axis is in lb, fitted to the data. Tapping a point shows weight × reps and the date in a fixed readout above the chart (no hover tooltips). One workout shows a single point; none shows an empty state. Adds the `recharts` dependency (in the stack brief; the owner approved it in the spec) and one shared chart component that takes points plus label formatters, so ticket 06 can reuse it. Sized for portrait iPhone. See spec: Progress chart.

**Blocked by:** 02 (Exercise PR list): it reuses that screen's history loading and states

**Status:** ready-for-agent

- [ ] `recharts` added; a shared, reusable line-chart component with tap-to-select readout
- [ ] Progress chart fed only by `progressSeries`
- [ ] Time-scaled x-axis, lb y-axis, works by touch on iPhone Safari
- [ ] Single-point and empty states
- [ ] `tsc --noEmit` and `vitest run` pass; owner hand-checks on iPhone
