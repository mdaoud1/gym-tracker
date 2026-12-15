# Pounds only, stored as entered

All weights (lifted load and body weight) are stored, computed and displayed in pounds, in `weight_lb numeric(6,2)` columns. There is no kg support and no unit preference. We rejected the usual "store kg, convert at the UI" approach: the owner only ever lifts in pounds, and storing lb means a logged 225 is stored as exactly 225, with no rounding drift in PR comparisons. Adding kg later means a migration plus conversion at every client's edge (web, Swift, Garmin), so treat this as a schema-contract decision.

## Amendment (2026-12-13): kg at the import boundary only

Workout import (CSV) may read a file whose weights are in kilograms, when the user says so with the "This file is in kg" switch. Each weight is converted once while the file is read (× 2.20462262, rounded to 0.01 lb), before any check or storage, so the maximum-weight check and everything after it see pounds. Nothing stores or displays kg; there is still no unit preference, and no other client needs to convert. Undoing such an import removes the converted rows; nothing records the original kg values.
