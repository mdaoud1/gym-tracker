# 02: Installable PWA

**What to build:** I can add the app to my iPhone home screen from Safari, and it opens full screen like a native app, with its own name and icon and nothing hidden behind the notch or home indicator.

**Blocked by:** 01 (Scaffold app runnable on iPhone)

**Status:** done

- [x] vite-plugin-pwa configured: name "Gym Tracker", short name "Gym", `display: standalone`, portrait, dark theme colour
- [x] Placeholder icons at the sizes the manifest and iOS need, including an apple-touch-icon (to be replaced in phase 6)
- [x] iOS standalone web-app meta tags and status bar style set
- [x] Layout pads with the safe-area insets
- [ ] Manual check (owner to confirm): Add to Home Screen over `--host` shows the right name and icon and launches full screen. A service worker that doesn't register over LAN HTTP is expected, not a failure.
- [x] `tsc --noEmit` and `vitest run` pass
