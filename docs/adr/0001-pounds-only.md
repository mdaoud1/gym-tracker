# Pounds only, stored as entered

All weights (lifted load and body weight) are stored, computed and displayed in pounds, in `weight_lb numeric(6,2)` columns. There is no kg support and no unit preference. We rejected the usual "store kg, convert at the UI" approach: the owner only ever lifts in pounds, and storing lb means a logged 225 is stored as exactly 225, with no rounding drift in PR comparisons. Adding kg later means a migration plus conversion at every client's edge (web, Swift, Garmin), so treat this as a schema-contract decision.
