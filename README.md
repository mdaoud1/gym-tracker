# Gym Tracker

[![Test](https://github.com/mdaoud1/gym-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/mdaoud1/gym-tracker/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/Live%20demo-Vercel-000?logo=vercel)](https://gym-tracker-ruddy-tau.vercel.app/demo)

**A workout logger for your iPhone where logging a set takes one or two taps.**

![Gym Tracker on iPhone: today's split day, a workout in progress with the rest timer and a PR badge, and a bench press progress chart](docs/screenshots/hero.jpg)

No more Notes app or spreadsheets between sets. Pick today's split day, tap to log, and see what you lifted last time right next to it.

- Log weight × reps × RPE in one or two taps, prefilled from your previous set
- See **Last time** and **Heaviest ever** on every exercise
- PRs flagged automatically as you log
- One-button rest / active timer that keeps running when your phone is locked
- Progress charts per exercise, plus a body-weight trend
- 800+ built-in exercises with pictures, or add your own
- Import your old spreadsheet or Notes log

## Try it

Open **[gym-tracker-ruddy-tau.vercel.app/demo](https://gym-tracker-ruddy-tau.vercel.app/demo)** on your phone. It signs you straight into a demo account with 9 weeks of push/pull/legs history, so PRs, charts and "Last time" all have data.

You can also tap **Try the demo** on the sign-in screen, or sign in with `demo@example.com` / `gym-demo-2026`. It's a shared account, so please don't change the password.

## Install

There's no App Store download. It installs straight from Safari:

1. Open the app in Safari on your iPhone.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the home screen. It runs full screen, like a native app.

Works on iPhone (iOS Safari) and any modern desktop or Android browser. Public sign-up is off; accounts are by invitation.

## How it works

### Plan your split
Build any split (PPL, Arnold, bro split, your own) with days, exercises and target sets × reps. Mark one as active, and the big **+** in the middle of the tab bar suggests the next day in your rotation: whatever comes after your last finished workout, not a fixed weekday.

<img src="docs/screenshots/today.jpg" alt="Today: the next day of a push/pull/legs split" width="260">

### Log a workout
Start from today's split day or an empty workout. Each set is weight × reps, with optional RPE and a warm-up toggle. New sets prefill from the one before, −/+ buttons step 5 lb, and any set can be edited or deleted inline. Your split-day targets show as a hint. Add a note to an exercise ("pause the first rep") and it shows up under Last time next session. Press and hold an exercise to drag it to a new place.

Close the app mid-workout and it picks up where you left off. Bad signal at the gym? Sets show up right away and keep retrying in the background, with a "not saved" marker if they still fail. While a workout is going, the **+** turns into a stopwatch that takes you straight back to it.

<img src="docs/screenshots/workout.jpg" alt="A workout in progress: rest timer, last time and heaviest ever, a note, and sets with a PR badge" width="260">

### Last time / Heaviest ever
Every exercise shows two lines while you log: the sets from your most recent workout with it (warm-ups greyed out), and your heaviest working set ever with its date.

### Rest / Active timer
One button switches between **REST** and **ACTIVE**. You see how long the current phase has been running and the totals for the workout. Lock your phone or close the app and the times are still right when you come back. Totals are saved with the workout.

### Automatic PRs
Working sets are checked as you log for three records: heaviest weight, most reps at a weight, and heaviest single (1RM). The set gets a badge; tap it to see every record it holds. Each exercise has a PR list, and compound lifts keep a dated history of their 1RMs.

<img src="docs/screenshots/history.jpg" alt="A finished leg workout with warm-ups greyed out and 1RM and Heaviest PR badges" width="260">

### Progress
Each exercise has a chart of your top set per workout over time; tap a point to see weight × reps and the date. Log your body weight any day and watch its trend line. Warm-ups never count toward any of it.

<img src="docs/screenshots/progress.jpg" alt="Bench press PR list and top-set progress chart" width="260"> <img src="docs/screenshots/body-weight.jpg" alt="Body weight log with a trend chart" width="260">

### Exercise library
800+ built-in exercises with pictures and instructions, searchable and filterable by muscle. Add your own, or duplicate a built-in to tweak it.

<img src="docs/screenshots/exercise.jpg" alt="Exercise detail page for the barbell bench press" width="260">

### Import your old log
Got years of workouts in a spreadsheet or the Notes app? **Copy AI prompt** gives ChatGPT, Claude or Gemini instructions to turn any old log into one simple CSV. The app checks every row, matches each exercise name to the library (you confirm or pick another), converts kg files to pounds, and warns about dates you already logged. Imported workouts count toward Last time, PRs and charts, and a whole import can be undone. Find it under the account icon on the **+** screen.

<img src="docs/screenshots/import.jpg" alt="Import workouts screen with Copy AI prompt, Download example CSV and a paste box" width="260">

### Your data
Everything is in pounds. Sign in with email, change or reset your password, and export all your data as JSON at any time. Each account only ever sees its own data.

## Roadmap

- Native SwiftUI iPhone app on the same backend
- Garmin watch companion: today's split day, set logging and the timer

## For developers

React + TypeScript + Supabase, built solo with [Claude Code](https://claude.com/claude-code). Architecture, how it was built, project layout and how to run it locally: **[docs/development.md](docs/development.md)**.

## Credits

Built-in exercises and images come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense).

## License

MIT. See [LICENSE](LICENSE).
