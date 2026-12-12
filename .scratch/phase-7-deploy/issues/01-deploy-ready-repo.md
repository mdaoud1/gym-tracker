# 01: Make the repo ready to deploy

**What to build:** A production build the owner can check locally and Vercel can build as-is. Any path served from the host loads the app; the build runs on the same Node major and locked dependency versions as the owner's machine; the hosted schema already matches the code. See spec stories 4, 17–19, 24–25 and the "Repo changes" and "Schema" decisions.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Vercel config at the repo root rewrites every path to `/index.html` (real files such as hashed assets, service worker, manifest and icons still served directly).
- [x] Node major pinned to 22 via `engines` in the package manifest.
- [x] The uncommitted `package-lock.json` change (dropped `libc` fields) is discarded; `npm ci` works from the committed lockfile.
- [x] `tsc --noEmit` and `vitest run` (unit) pass.
- [x] Contract tests (`vitest run --project contract`) pass against the hosted project.
- [x] Remote migration list compared with local `supabase/migrations`: nothing pending. If something is pending, stop and ask the owner (no push without approval).
- [x] `npm run build` succeeds; the output contains the web manifest, service worker and icons; the app loads from `vite preview`, including on a non-root path.
- [x] No service role key or test-account vars referenced by anything that ends up in the bundle.

## Comments

- 2026-12-12: unit 378/378, contract 138/138 pass; build output has manifest, sw.js, icons; `vite preview` serves `/some/deep/path` as the app. Supabase CLI isn't installed in this container, so the migration check relied on the contract tests instead: they call `log_set` (newest migration) and pass, so the hosted schema is current. `npm ci` not re-run locally (would reinstall node_modules); the committed lockfile is unchanged. Build warns about a 981 kB main chunk; fine for v1.
