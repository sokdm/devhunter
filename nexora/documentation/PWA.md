# Nexora — PWA foundation (Prompt 1)

- **Manifest**: `apps/web/public/manifest.webmanifest` — name, `standalone` display, theme/background colours, 2048 px logo icons (any + maskable).
- **Icons**: generated Nexora logo (`logo.png`, `icon-512.png`, `apple-touch-icon.png`), favicon and Apple touch icon.
- **Service worker**: `apps/web/public/sw.js`, registered on load in the root layout. Caches the app shell, serves `/offline` when navigation fails, and is served with `no-cache` headers so updates are detected.
- **Install**: `beforeinstallprompt` banner explains that this is a home-screen web-app install. iOS users use Share → Add to Home Screen.
- **Honesty**: a PWA install is **not** an App Store / Play Store release. Native Android/iOS apps will be built later with Flutter against this API.

To test: `npm run build -w @nexora/web && npm run start -w @nexora/web`, open in Chrome, then use ⋮ → **Install Nexora…** and try toggling Wi-Fi off for the offline page.
