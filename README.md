# Gym Tracker

[![Test](https://github.com/mdaoud1/gym-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/mdaoud1/gym-tracker/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/Live%20demo-Vercel-000?logo=vercel)](https://gym-tracker-ruddy-tau.vercel.app/demo)

A phone-first workout logger, installable to the iPhone home screen as a PWA. It replaces the Notes app and spreadsheets I used to log lifts. The one requirement that drives everything: **logging a set takes 1–2 taps**.

React + TypeScript + Supabase (Postgres, Auth, Row Level Security). Built solo in about 10 days with [Claude Code](https://claude.com/claude-code) and [Matt Pocock's agent skills](https://github.com/mattpocock/skills). See [How it was built](#how-it-was-built).

## Try it

Open **[gym-tracker-ruddy-tau.vercel.app/demo](https://gym-tracker-ruddy-tau.vercel.app/demo)** on your phone: it signs you straight into a shared demo account. You can also tap **Try the demo** on the sign-in screen, or sign in with `demo@example.com` / `gym-demo-2026`.

It comes with 9 weeks of push/pull/legs history, so PRs, charts and "Last time" all have data. It's a shared account, so please don't change the password; I reset it now and then with [`scripts/seed-demo/seed.ts`](scripts/seed-demo/seed.ts). On iPhone, tap Share → **Add to Home Screen** to run it full screen like a native app. Public sign-up is off.

## What it does

- **Workout logger:** start from a split day or empty, log weight × reps × RPE per set, prefill from the previous set, −/+ 5 lb buttons, inline edit and delete. An in-progress workout resumes after the app is killed.
- **Last time / Heaviest ever:** every exercise shows what you did last session and your heaviest working set.
- **Rest / Active timer:** one button toggles phases; totals are saved to the workout.
- **Automatic PRs:** heaviest weight, most reps at a weight, and 1RM, flagged as you log. Each exercise has a PR list, plus a dated 1RM history for compound lifts.
- **Split planner:** PPL, Arnold, bro split, anything. "Today" suggests the next day in rotation.
- **Exercise library:** 800+ built-in exercises with images, search and muscle filter; add your own or duplicate a built-in.
- **Progress charts:** top set over time per exercise, and a body-weight trend line.
- **Accounts:** email sign-in, change / forgot password, JSON export of all your data.

## Engineering highlights

- **Layered for a native port.** `src/domain` is pure TypeScript (no React, no Supabase) with plain types, so a planned SwiftUI app can reimplement it 1:1. The UI never talks to Supabase directly; it goes through repository interfaces in `src/data`.
- **Database is the contract.** The schema lives only in SQL migrations, with Row Level Security on every table, so every user sees only their own data. Future clients (SwiftUI, a Garmin watch app) reuse the same backend.
- **Timer survives the phone.** Phase and phase start are stored on the workout and elapsed time is computed from timestamps, not `setInterval` counts, so it is correct after the app is backgrounded, locked or killed.
- **Bad gym signal.** Sets appear immediately and retry saving in the background, with a "not saved" marker if it keeps failing.
- **Tested.** 400+ unit tests on domain logic and repositories, plus database contract tests that run against Supabase with two test users to prove RLS isolation.
- **Decisions written down.** [`GLOSSARY.md`](GLOSSARY.md) and ADRs in [`docs/adr/`](docs/adr) (e.g. [pounds only](docs/adr/0001-pounds-only.md)).

## How it was built

I acted as product owner and architect; Claude Code wrote the code. The point was to see how far a disciplined, spec-first agent workflow can go on a real app I use every day, not just a demo.

- **One brief, one contract.** [`CLAUDE.md`](CLAUDE.md) is the project brief: the stack, the data model, the layering rules for the Swift port, and a build order of seven phases. [`GLOSSARY.md`](GLOSSARY.md) and [ADRs](docs/adr) pin down the domain language (what counts as a "working set", a "PR", a "split day") so the agent and I mean the same thing.
- **Spec → tickets → implement, with Matt Pocock's skills.** Each phase ran in a fresh context: `to-spec` turned the phase into a written spec I reviewed, `to-tickets` broke it into small vertical-slice tickets with acceptance criteria, and `implement-spec` built them on an integration branch, often in parallel worktrees. Every spec and ticket is kept in [`.scratch/`](.scratch), with its status and comments, so you can trace any feature from requirement to commit.
- **Tests as the safety net.** Every ticket's domain logic (PR detection, timer math, rotation, progress) ships with unit tests, and database contract tests prove RLS keeps two users' data apart.
- **Review before merge.** Every phase ended with a `code-review` pass against the spec and the repo's standards, a round of review-fix commits, and then my own check on a real iPhone before I merged to `main`.
- **Guardrails.** Hosted database migrations need my explicit approval; secrets stay in `.env.local`; the agent works on one phase at a time and asks before starting the next. Notes that later phases need live in [`.scratch/carry-forward.md`](.scratch/carry-forward.md).

## Layout

```text
gym-tracker/
  src/domain/            Pure TS: PR detection, timer math, last time, rotation, progress
  src/data/              Repository interfaces + Supabase implementation
  src/ui/                React screens and components (no business logic)
  supabase/migrations/   Schema, RLS policies and RPCs
  scripts/seed-exercises Seeds the library from free-exercise-db into Postgres + Storage
  scripts/seed-demo      Creates or resets the demo account
  .scratch/              Specs and tickets for each build phase
  CLAUDE.md              Project brief for Claude Code
```

## Run locally

Needs Node 22 and a Supabase project.

```bash
cp .env.example .env.local    # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
supabase db push              # apply migrations
npm run dev                   # add -- --host to open it on your phone over Wi-Fi
```

Checks:

```bash
npm run typecheck
npm test -- --project unit       # domain + repository unit tests
npm test -- --project contract   # database contract tests (needs TEST_USER_* in .env.local)
```

GitHub Actions runs the typecheck and unit tests on every push and pull request to `main`.

## Stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS, Recharts |
| App shell | PWA (vite-plugin-pwa), iOS Safari first |
| Backend | Supabase: Postgres, Auth, Storage, Row Level Security |
| Testing | Vitest |
| Hosting | Vercel |

## Roadmap

- Native SwiftUI iOS app on the same Supabase backend
- Garmin Connect IQ watch companion: today's split day, set logging and the timer

## Credits

Built-in exercises and images come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense).

## License

MIT. See [LICENSE](LICENSE).
