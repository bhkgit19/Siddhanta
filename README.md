# Siddhanta — Vedic Astrology & Vastu Workbench

A deterministic, Swiss Ephemeris-backed (`swisseph-wasm`) Vedic astrology (Jyotish) and Vastu workbench with encrypted Firebase vault sync and an empirical pre-event prediction journal.

> **No LLM / AI API key required.** All chart calculations, dashas, yogas, transits, synthesis verdicts, BTR scans, and backtests are computed deterministically on the local Express server using Swiss Ephemeris.

## Prerequisites

- **Node.js** 22+ (uses TypeScript execution via `tsx` for dev and native stripping for `start`)

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` and adjust `PORT` if you don't want the default `3000`.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Express + Vite dev middleware (`tsx server.ts`) |
| `npm run build` | Build production SPA & PWA service worker into `dist/` |
| `npm run start` | Serve built `dist/` + `/api/*` endpoints (`node server.ts`) |
| `npm run lint` | TypeScript typecheck (`tsc --noEmit`) |
| `npm run lint:rules` | Lint `firestore.rules` with Firebase security-rules ESLint plugin |
| `npm test` | Run crypto, engine, utility, and server hardening unit tests |
| `npm run test:rules` | Run Firestore security rules invariant tests |

> **Windows tip:** Avoid `&` in the project directory name; `cmd.exe` `.bin/*.cmd` shims fail on `&`. If your folder contains `&`, invoke tools directly via `node node_modules/...` or rename the folder (e.g., `siddhanta-vedic-astrology-vastu-workbench`).

## Key Architecture

- **`server.ts` + `src/server/hardening.ts`** — Express API server hosting Swiss Ephemeris endpoints, coordinate-to-IANA timezone lookup, cached/rate-limited Nominatim geocoding proxy, security headers, and JSON error handling.
- **`src/engine/`** — Deterministic calculation modules (Parashari, Shodashavarga, Ashtakavarga, Shadbala, 14 Multi-Dasha systems, Jaimini, KP, Tajika Varshaphala, Tithi Pravesha, Nadi/Bhrigu, Chakras, Vastu, BTR, and multi-chart Backtesting Lab).
- **`src/crypto/vault.ts` + `src/firebase/`** — Client-side AES-256-GCM encryption (PBKDF2 210k iterations) before writing charts and journal entries to Firestore. Pre-event prediction verdicts are locked to terminal states once graded.
- **`src/hooks/` & `src/utils/urlRouting.ts`** — Extracted navigation (hash deep-linking with Back/Forward support), live midnight clock, ephemeris calculation cache/abort handling, and local research stores.

## Adding TypeScript / React ESLint Rules

`eslint.config.js` currently runs `@firebase/eslint-plugin-security-rules` on `firestore.rules`. To extend ESLint to `src/`, install `typescript-eslint` and `eslint-plugin-react-hooks` as devDependencies and add them to `eslint.config.js`.
