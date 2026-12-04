# 01: Scaffold app runnable on iPhone

**What to build:** A React + TypeScript (strict) + Vite app with Tailwind and Vitest that I can open on my laptop and on my iPhone's Safari over home Wi-Fi. It shows a simple placeholder screen. The project is split into the `domain`, `data` and `ui` layers from CLAUDE.md, even though they're nearly empty.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Vite + React + TS app with `strict` on; Tailwind styles render; no dependencies beyond the CLAUDE.md stack
- [x] Layer folders exist for domain, data and ui, plus a home for Supabase migrations
- [x] Dev server runs with `--host`, and the placeholder screen loads on the iPhone over Wi-Fi (server verified on the LAN address; owner to confirm on the iPhone)
- [x] `.gitignore` covers `node_modules`, build output and `.env.local`; a committed env example lists the variable names with no values (Supabase URL, anon key, test account A/B email and password)
- [x] One trivial Vitest test exists so the runner is wired up
- [x] `tsc --noEmit` and `vitest run` pass
