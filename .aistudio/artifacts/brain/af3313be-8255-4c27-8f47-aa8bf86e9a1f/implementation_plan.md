# Siddhanta — Vedic Astrology (Jyotish) & Vastu Research Workbench

Siddhanta is a transparent, empirically grounded Vedic astrology and Vastu analysis workbench backed by the Swiss Ephemeris, deterministic classical rule engines, and a timestamped prediction journal. It prioritizes astronomical precision, birth-time sensitivity awareness, explicit citation of traditional sources, encrypted privacy, and strict honesty—marking unbuilt modules as **Not implemented** rather than ever showing simulated results.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Please review the confirmed choices below, the **Disputed Astrological Rules** register in Section 3, and the **Phased Roadmap** in Section 4. No application code will be written until you approve this plan.

- **Confirmed — Chart Style**: Switchable **South Indian** (fixed signs) and **North Indian** (fixed houses, diamond layout) chart renderers, toggleable side by side or in-place across natal and divisional views.
- **Confirmed — Storage & Privacy**: **Firebase Cloud Sync (Firestore + Google Sign-In)** combined with **client-side AES-256-GCM encryption** for sensitive birth data (names, birth timestamps, exact coordinates, notes) before records leave the browser.
- **Confirmed — Phase 1 Calculation Defaults**: **Lahiri (Chitrapaksha) Ayanamsa**, **Whole Sign Rashi + Bhava Chalit (Sripati/Equal cusp overlay)**, and **True Nodes (Rahu/Ketu)**—all user-selectable per chart or globally.
- **Confirmed — Visual Aesthetic**: **Warm Ivory Almanac** with deep indigo primary ink and vermilion highlights, combining museum-grade editorial clarity with scientific tabular precision.
- **Open Choice — Encryption Key Recovery**: Client-side encryption uses a user-chosen vault passphrase (derived via PBKDF2-SHA256) so raw birth details stay private even from cloud storage; losing the passphrase means encrypted chart payloads cannot be decrypted without a saved recovery key. Confirm if you want a downloadable one-time recovery key prompt on first setup *(Recommended: Yes)*.
- **Open Choice — Reference Test Charts for Phase 1 Verification**: Phase 1 unit tests will validate planetary longitudes, ayanamsa, ascendant, navamsha (D-9), and Vimshottari Dasha against standard Swiss Ephemeris / Jagannatha Hora reference vectors (e.g., J2000 epoch, 1947-08-15 00:00 IST New Delhi Independence chart, and a pre-1970 historical DST chart such as 1955-06-15 New York). Let us know if you have personal or preferred historical reference charts to add to the verification suite.

---

## 1. Overview & Core Concept

- **What It Does**: Provides a deterministic Jyotish calculation workbench and empirical research notebook. Users enter birth details with automatic coordinate-to-timezone and historical daylight-saving resolution, inspect South/North Indian charts, examine how a $\pm 1\text{–}10\text{ minute}$ birth-time uncertainty changes lagnas, vargas, and dashas, and log timestamped pre-event predictions to measure technique accuracy against chance. Subsequent phases layer in divisional charts up to D-150, multi-system dashas, Ashtakavarga, Shadbala, Jaimini, KP, Nadi/Bhrigu, Tajika, interactive Chakras (9×9 Sarvatobhadra, Sudarshana, Kota, etc.), Vastu floor-plan analysis, Birth Time Rectification, synthesis, remedies, and multilingual voice (English, Telugu, Hindi, Tamil).
- **Target Audience / Persona**: Serious students, researchers, and practicing Vedic astrologers who demand auditable math, exact source citations, multi-tradition comparisons, and empirical validation rather than opaque horoscope generators.
- **Key Value**: Separates **pure astronomical calculation** (Swiss Ephemeris) and **explicit cited classical rules** from any language model, making every chart factor, rule conflict, and time-sensitivity boundary inspectable and testable.

---

## 2. User Experience & Visual Design

### Visual Identity & Theme

- **Aesthetic Direction**: *Scholarly Archival Almanac meets Precision Ephemeris Instrument*—drawing from traditional Indian Panchanga typography, museum catalog legibility, and laboratory calibration tables. Calm, high-density without clutter, zero generic SaaS cards-within-cards.
- **Color Palette & 60-30-10 Distribution**:
  - **60% Dominant Warm Ivory Canvas**: `--background` Alabaster Paper (`#FAF7F0`), `--surface-subtle` Soft Parchment (`#F3EFE6`).
  - **30% Structural Surfaces & Typography**: `--surface` Crisp Warm White (`#FFFEFA`), `--border` Hairline Stone (`#E2DCCF`), `--foreground` Deep Indigo Ink (`#182038`), `--muted-foreground` Slate Sepia (`#5A6072`).
  - **10% Curatorial Accents**: `--primary` Deep Almanac Indigo (`#1E3264`) for primary actions and active chart selections; `--accent` Classical Vermilion (`#B83A28`) sparingly for lagna markers, retrograde flags, critical sensitivity flips, and active tab underlines.
  - **Semantic Status Colors (Always paired with explicit text labels—never hue alone)**: Hit / Stable (`#1D6A4A`), Mixed / Sensitive (`#A66315`), Miss / Boundary Flip (`#A82C2C`).
- **Typography & Hierarchy (2+1 Font Rule)**:
  - **Display & Section Headings**: `Cormorant Garamond` (SemiBold 600, `text-wrap: balance`) for refined almanac authority.
  - **Body & Controls**: `Plus Jakarta Sans` (Regular 400 & SemiBold 600, 14px–15px body with `1.6` line-height) for crisp UI controls, forms, and Indic-friendly clean pairing (with native Noto Sans fallbacks for Telugu, Devanagari/Hindi, and Tamil in later multilingual phases).
  - **Astronomical Data & Tables**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` strictly for longitudes (`23° 41' 18"`), ayanamsa offsets, Julian Day, dasha dates, and accuracy statistics so decimal columns align cleanly.
- **Layout, Top Bar Contract & Anti-Clutter Discipline**:
  - **One-Row Top Bar (3 Zones)**: Left single-line wordmark (`Siddhanta`), center 5 concise single-line workspace links (`Charts`, `Dashas`, `Sensitivity`, `Journal`, `Roadmap`), right single primary CTA (`New Chart` / account sign-in trigger).
  - **Asymmetric Split Workbench**: Fixed left chart-profile & parameter rail (`300px–340px` on desktop, collapsible drawer on mobile) paired with a wide main viewport displaying South/North Indian SVG charts alongside tabular graha/bhava longitudes and a bottom synchronized timeline tray.
  - **Zero-Pill Metadata**: Dates, ayanamsas, consent flags, lineage citations, and sensitivity verdicts render as clean inline typography separated by middots (`Lahiri · True Nodes · Whole Sign`) rather than rounded badge clusters.
  - **Honest Module Status**: Modules scheduled for Phases 2–8 appear cleanly in a dedicated Module Roadmap drawer/view labeled explicitly **"Not implemented"** with planned scope—never stubbed with fabricated astrological data.
- **Interactive Feedback & Motion**:
  - Crisp `150ms` transitions (`cubic-bezier(0.16, 1, 0.3, 1)`) using only `transform` and `opacity` when toggling South/North chart layouts, hovering a planet to cross-highlight its sign, nakshatra, aspects, and dasha lord, or scrubbing the birth-time sensitivity offset.
  - Complete loading skeletons, empty states with direct action buttons (e.g., `"Create First Chart"`, `"Log First Prediction"`), explicit validation messages, and accessible `focus-visible` states on every control.

### Key Phase 1 User Flows

1. **Vault Unlock & Encrypted Profile Creation**: User signs in with Google (or works locally before syncing), sets/unlocks their client-side encryption passphrase, enters birth date, time, and city/coordinates. The backend automatically resolves the IANA timezone and historical DST offset (displaying the exact UTC conversion and DST rule applied). For charts of other people, a mandatory consent checkbox + consent note must be confirmed before saving.
2. **Natal Chart & Parashari Workbench**: Renders switchable South Indian / North Indian SVG charts for D-1 (Rashi), D-9 (Navamsha), and Bhava Chalit side by side, plus the planetary longitude table (sign, degree-minute-second, nakshatra/pada, retrograde/combust status, dignity, house lordships, planetary friendships, and Parashari Graha Drishti aspects) and a drill-down **Vimshottari Dasha** (Maha / Antar / Pratyantar) timeline.
3. **Birth-Time Sensitivity Probe**: User inspects automatic perturbations ($\pm 1\text{m}, \pm 2\text{m}, \pm 5\text{m}, \pm 10\text{m}$) around the recorded birth time. The interface flags exactly which outputs flip (e.g., Ascendant sign, Navamsha lagna, Moon nakshatra pada, Bhava cusp changes, or Dasha balance boundary) with exact threshold timestamps to the second.
4. **Prediction Journal & Chance Calibration**: User logs a dated prediction linked to a chart, technique tag, cited classical rule, target window, and estimated prior probability before the event occurs. Creation timestamps are locked on save. Once the target window passes, the user marks the outcome (`Hit`, `Miss`, `Unclear`) with notes; the analytics view compares observed hit rate against the chance/base-rate expectation.

---

## 3. Key Product Decisions, Assumptions & Disputed Astrological Rules

### Tech Stack & Trade-Offs

- **Calculation Backend — Node.js + Express + `swisseph-wasm` (Swiss Ephemeris WASM)**:
  - *Why*: Delivers authentic Swiss Ephemeris precision (`swe_calc_ut`, `swe_houses`, `swe_set_sid_mode`, `swe_get_ayanamsa`) in WebAssembly without brittle native C++ (`node-gyp`) compilation failures across Linux containers. All astronomical math runs deterministically on the server (or shared pure modules) and is unit-tested with `node:test`.
  - *Alternative Considered*: Pure-JS approximations (rejected—lacks Swiss Ephemeris accuracy and fails reference-chart precision standards) or native `swisseph` C bindings (rejected—fragile build toolchain).
- **Timezone & Historical DST — `tz-lookup` + `luxon` (IANA Time Zone DB via full ICU)**:
  - *Why*: Maps any latitude/longitude to its IANA zone automatically and resolves historical standard time vs. daylight-saving shifts (including wartime DST and pre-1970 rules) with zero external API keys.
  - *Caveat*: Near remote timezone borders, `tz-lookup` uses compressed polygons; the UI always shows the resolved IANA zone, UTC offset, and DST flag with a manual override escape hatch if a historical municipal anomaly occurred.
- **Persistence & Encryption — Firebase Auth (Google) + Firestore + Web Crypto API (AES-256-GCM)**:
  - *Why*: Matches the confirmed cloud-sync choice while ensuring birth PII (name, exact birth date/time, coordinates, personal event logs) is encrypted in the browser before upload. Unencrypted metadata stays minimal (chart ID, owner UID, consent boolean, schema version) so Firestore rules enforce strict per-owner access without exposing birth details.
- **Synthesis & Voice (Later Phases) — Strict Deterministic Separation + Server-Side `@google/genai`**:
  - *Why*: Calculations, yogas, dashas, transits, and rule matching come **100% from deterministic TypeScript engines**, never an LLM. In later phases, server-side Gemini (`gemini-4-hydrogen` for readable multilingual summaries of pre-computed rule traces, `gemini-3.5-transcribe` / `gemini-3.8-flash-lite-tts` alongside Web Speech API for English, Telugu, Hindi, and Tamil voice) acts purely as a presentation and voice layer bound strictly to engine-supplied citations.

### Key Assumptions

1. **Swiss Ephemeris License & Data**: Swiss Ephemeris is AGPL v3 / commercial dual-licensed; bundled Moshier/Swiss ephemeris files cover standard historical and modern epochs (1800–2400 CE) at arc-second precision.
2. **Place Search / Geocoding**: Phase 1 ships with a fast offline curated world cities & Indian towns dataset (with lat/lon) plus direct manual latitude/longitude entry, ensuring zero broken third-party geocoding dependencies.
3. **Encryption Scope**: Encryption protects user birth records at rest in Firestore. When the client requests a calculation from the local Express calculation endpoint (`/api/ephemeris/calculate`), coordinates and timestamps are sent over TLS for stateless computation and are **never logged or persisted on the server**.
4. **Statistical Honesty in Journal**: Comparing accuracy against chance requires explicit base rates (e.g., user-assigned prior probability or naive uniform baseline by outcome category) and clear sample-size warnings (e.g., binomial p-value / confidence intervals marked "insufficient sample" when $n < 20$).
5. **Vastu Safety Primacy**: In Phase 6, structural, electrical, fire-egress, and ventilation rules are modeled as hard non-overridable constraints evaluated *before* any Vastu scoring or remedy ranking.

### Disputed Astrological Rules Register

Every disputed convention below will be surfaced explicitly in the calculation settings panel and recorded on every calculation snapshot so results remain reproducible:

| Area | Phase 1 Default | Disputed / Alternative Traditions | Planned Handling |
| :--- | :--- | :--- | :--- |
| **Ayanamsa** | Lahiri (Chitrapaksha, `SE_SIDM_LAHIRI`) | True Chitrapaksha (Spica at $180^\circ$), KP (Krishnamurti), KP New, Raman, Yukteswar, Pushya Paksha, Suryasiddhanta | User-selectable per chart; exact ayanamsa angle shown to arc-seconds. |
| **House System** | Whole Sign (Rashi = Bhava) + Bhava Chalit overlay | Sripati (Porphyry midpoints), Equal House (from Ascendant degree), Placidus (KP standard), Campanus | User-selectable; Whole Sign and cusp-based Bhava Chalit shown together so shifts are obvious. |
| **Lunar Nodes (Rahu/Ketu)** | True Node (`SE_TRUE_NODE`) | Mean Node (`SE_MEAN_NODE`) — preferred by many traditional Parashari & Jaimini lineages | User-selectable toggle; sensitivity report flags when True vs. Mean changes sign or nakshatra. |
| **Vimshottari Year Length** | 365.2425 days (Tropical/Gregorian solar year) | 360-day Savana year, 360° Sun-progression (Soura), 360-tithi year | Configurable setting; Phase 1 defaults to 365.2425 solar calendar year with option for 360-day Savana. |
| **Chara Karakas (Jaimini, Phase 3)** | 7-Karaka scheme (BPHS standard, excluding Rahu) | 8-Karaka scheme (including Rahu — K.N. Rao vs. P.V.R. Narasimha Rao / Sanjay Rath debate) | User-selectable 7 vs. 8 karaka toggle; side-by-side comparison in Synthesis. |
| **Arudha Pada Exception (Phase 3)** | Standard BPHS exception (if 1st/7th from house, shift 10th from it) | Strict literal count without exception (select traditional lineages) | Configurable option with explicit source citation. |
| **Gulika & Mandi (Phase 2)** | Separate calculation (Gulika at Saturn's portion start vs. Mandi at portion end/middle per *Uttara Kalamrita* / *Phaladeepika*) | Treating Gulika and Mandi as identical | Clearly distinguished and selectable by classical text. |
| **Hora & Drekkana (Vargas, Phase 2)** | Parashara standard (BPHS) | Jagannatha / Parivritti / Somnath variants for D-2, D-3, D-10, D-150 | Labeled by calculation formula; BPHS default with alternate variants selectable. |
| **Planetary Combustion & Retrograde Strength** | Standard *Surya Siddhanta* / BPHS combustion orbs; retrograde increases Cheshta Bala | Variable orbs by motion; disputed benefic/malefic reversal of retrograde planets | Exact Sun-planet angular separation shown alongside BPHS orb threshold. |
| **Nadi & Bhrigu Rules (Phase 4)** | Explicit lineage attribution per rule | Multiple conflicting modern Bhrigu Nandi Nadi / BSP / Dhruva Nadi oral traditions | Every rule tagged with source/lineage and confidence; never blended silently. |
| **Ashtottari Dasha Applicability (Phase 2)** | Conditional (Krishna Paksha day birth / Shukla Paksha night birth, or Rahu in Kendra/Trikona from Lagna lord) | Always-on option for research comparison | Shows classical applicability check while allowing manual override on the unified timeline. |

---

## 4. Technical Architecture, Data Model & Phased Roadmap

### System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        Browser Client (React + Vite)                       │
│                                                                            │
│  ┌──────────────────────┐   ┌───────────────────────┐   ┌───────────────┐  │
│  │ Workbench Views      │   │ Client Crypto Vault   │   │ Sync & State  │  │
│  │ • South/North Charts │◄─►│ • Web Crypto API      │◄─►│ • Firebase    │  │
│  │ • Planetary Tables   │   │ • PBKDF2-SHA256 KDF   │   │   Auth/SDK    │  │
│  │ • Dasha Timeline     │   │ • AES-256-GCM Encrypt │   │ • Local Cache │  │
│  │ • Sensitivity Probe  │   │   & Decrypt in Memory │   │ • Consent Log │  │
│  │ • Prediction Journal │   └───────────────────────┘   └───────┬───────┘  │
│  │ • Module Roadmap     │                                       │          │
│  └──────────┬───────────┘                                       │          │
└─────────────┼───────────────────────────────────────────────────┼──────────┘
              │ Stateless JSON over HTTPS                         │ Encrypted
              │ (never logged or persisted)                       │ Ciphertext
              ▼                                                   ▼
┌───────────────────────────────────────────┐     ┌──────────────────────────┐
│     Express Calculation Server (Node)     │     │   Firebase (Firestore)   │
│                                           │     │                          │
│  ┌─────────────────────────────────────┐  │     │  • users/{uid}/charts    │
│  │ Ephemeris & Timezone Service        │  │     │    (AES-GCM ciphertext)  │
│  │ • swisseph-wasm (Sidereal, Houses)  │  │     │  • users/{uid}/journal   │
│  │ • tz-lookup + Luxon (Historical DST)│  │     │  • users/{uid}/rules     │
│  └──────────────────┬──────────────────┘  │     │  • users/{uid}/consents  │
│                     ▼                     │     │  • Strict Per-UID Rules  │
│  ┌─────────────────────────────────────┐  │     └──────────────────────────┘
│  │ Deterministic Jyotish Rule Engines  │  │
│  │ • Phase 1: Parashari Core, Vargas   │  │     ┌──────────────────────────┐
│  │   (D1/D9), Vimshottari, Sensitivity │  │     │ Optional Later-Phase AI  │
│  │ • Phase 2–7: Vargas→D150, Dashas,   │  │     │ (Server-Side Only)       │
│  │   Jaimini, KP, Nadi, Tajika, Vastu, │  │     │ • Multilingual Voice I/O │
│  │   Chakras, Rectification, Synthesis │  │     │   (EN / TE / HI / TA)    │
│  └─────────────────────────────────────┘  │     │ • Citation-Locked Text   │
└───────────────────────────────────────────┘     └──────────────────────────┘
```

### Security & Privacy Safeguards

- **Zero-Knowledge Birth Storage**: Birth names, timestamps, places, coordinates, and personal event dates are encrypted client-side with AES-256-GCM before writing to Firestore; encryption keys stay strictly in browser memory for the active session and are never transmitted to the server.
- **Explicit Consent Enforcement**: Adding a chart for someone other than oneself requires recording explicit subject consent (and a separate opt-in flag before any anonymized chart metrics can enter multi-chart research/backtesting pools).
- **Strict Access & Input Boundaries**: Firestore Security Rules enforce authenticated per-user document ownership and schema validation; server-side calculation endpoints strictly validate dates, coordinates, and enums, keep any future Gemini API keys exclusively in server-side `process.env`, and never log raw birth PII.

### Core Data Model

- **User Vault Metadata**: Stores salt, KDF iteration parameters, key verification token (encrypted known sentinel), user preferences (default ayanamsa, house system, node mode, chart style, language), and consent defaults.
- **Chart Profile (`charts`)**:
  - *Unencrypted metadata*: `id`, `ownerUid`, `isSelf`, `subjectConsentRecorded`, `researchConsentOptIn`, `createdAt`, `updatedAt`, `schemaVersion`.
  - *Encrypted payload*: `displayName`, `birthDate`, `birthTime`, `uncertaintyMinutes`, `placeName`, `latitude`, `longitude`, `ianaTimezone`, `dstOverride`, `calculationConfig` (ayanamsa, house system, node mode, dasha year length), `notes`.
- **Calculation Snapshot (Derived / Ephemeral or Cached Encrypted)**: Exact Julian Day (UT), applied UTC offset & DST flag, ayanamsa angle, sidereal longitudes & speeds of Sun–Pluto + True/Mean Rahu/Ketu, Ascendant/MC/house cusps, D-1/D-9 positions, Parashari dignities/aspects, Vimshottari Dasha tree, and Birth-Time Sensitivity report ($\pm 1, 2, 5, 10$ min deltas).
- **Prediction Journal Entry (`journalEntries`)**:
  - `id`, `ownerUid`, `chartId`, `loggedAt` (immutable pre-event creation timestamp), `targetStartDate`, `targetEndDate`, `category` (career, health, relocation, relationship, finance, etc.), `techniqueUsed` (e.g., Parashari Vimshottari, Transit, KP), `citedRuleId` / `sourceText`, `priorProbability` (for chance calibration), `encryptedStatement` (specific falsifiable prediction), `status` (`pending` | `hit` | `miss` | `unclear`), `resolvedAt`, `encryptedOutcomeNotes`.
- **Classical Rule Registry (`rules` — Phase 1 foundational schema, full editor in Phase 7)**: `id`, `system` (Parashari, Jaimini, KP, Bhrigu Nandi Nadi, etc.), `lineage`, `sourceCitation` (text, chapter, verse/author), `conditionSpec` (deterministic AST), `effectSummary`, `isDisputed`, `userCustom`.
- **Future Entities (Phases 5–7, schema-reserved)**: `rectificationRuns` (locked rule weights, 8–15 training events + 8–10 holdout events, top 3 windows, leave-one-out sensitivity flag), `vastuAudits` (calibrated floor-plan geometry, compass bearing, safety overrides, ranked non-structural remedies), `backtestStudies` (positive + negative control cohorts).

### Interactive Component & State Mapping (Phase 1)

- **Top Navigation & Workspace Router**: Switches cleanly between `Charts`, `Dashas`, `Sensitivity`, `Journal`, and `Roadmap` without reloading or losing the active chart context.
- **Chart Input & Consent Drawer**: Validates date/time/coordinates, calls `/api/ephemeris/timezone` to preview exact historical timezone/DST conversion, enforces third-party consent checkbox before saving, encrypts via Web Crypto, and writes to Firestore (or local encrypted vault if signed out).
- **Calculation Settings Toolbar**: Lets the user switch Ayanamsa, House System, True/Mean Nodes, Dasha Year Length, and South/North Indian chart style; immediately recalculates via `/api/ephemeris/calculate` and highlights deltas.
- **Interactive SVG Chart (South & North Indian)**: Clicking or hovering any planet or house highlights its sign, nakshatra, aspects (Graha Drishti), dispositor, and corresponding row in the planetary longitude table.
- **Birth-Time Sensitivity Panel**: Interactive offset selector ($\pm 1\text{m}, \pm 2\text{m}, \pm 5\text{m}, \pm 10\text{m}$ plus custom minutes) displaying exact boundary-crossing alerts for Lagna, Navamsha, Bhava cusps, Moon Nakshatra Pada, and Dasha balance.
- **Prediction Journal & Chance Calibration View**: Filterable list (`All`, `Pending`, `Hit`, `Miss`, `Unclear`) + New Prediction modal enforcing pre-event timestamping and source citation + Outcome resolution drawer + Technique Accuracy vs. Chance summary table.

---

### Phased Implementation Plan

Every phase enforces two strict gates before advancing: **(1) automated `node:test` verification against trusted reference charts**, and **(2) zero fake/placeholder outputs—unbuilt modules always display "Not implemented."**

- **Phase 1 (Initial Build — Foundation, Parashari Basics & Prediction Journal)**:
  - Express + `swisseph-wasm` calculation engine with `tz-lookup` + `luxon` historical DST conversion.
  - User-selectable Ayanamsa (Lahiri, True Chitrapaksha, Raman, KP, Fagan-Bradley), House System (Whole Sign, Equal, Sripati/Porphyry, Placidus), and True/Mean Nodes.
  - Birth-time sensitivity engine ($\pm 1\text{m}, \pm 2\text{m}, \pm 5\text{m}, \pm 10\text{m}$ boundary flip detection).
  - Parashari Basics: Switchable South & North Indian SVG charts for D-1 (Rashi), D-9 (Navamsha), and Bhava Chalit; planetary longitudes, nakshatra/pada, retrograde/combust flags, dignities (exalted, moolatrikona, own, friend, neutral, enemy, debilitated), Panchadha Maitri, Graha Drishti aspects, and Vimshottari Dasha (Maha / Antar / Pratyantar).
  - Client-side AES-256-GCM encrypted vault + Firebase Auth/Firestore sync + consent tracking.
  - Prediction Journal with immutable pre-event dates, `Hit / Miss / Unclear` grading, and observed-vs-chance accuracy stats by technique.
  - Honest **Module Roadmap** listing Phases 2–8 explicitly as **Not implemented**.
  - Automated reference-chart unit test suite (`node:test`) verifying Swiss Ephemeris longitudes, historical DST, Navamsha, Vimshottari Dasha, and sensitivity boundaries.

- **Phase 2 — Full Parashari Depth & Multi-Dasha Timeline**:
  - All Shodashavarga divisional charts + **D-150 (Nadiamsha)**, Ashtakavarga (Bhinna & Sarva with transit overlays), Shadbala & Vimshopaka Bala, Special Lagnas (Hora, Ghatika, Bhava, Indu, Varnada), Upagrahas (Gulika, Mandi, Dhuma–Upaketu), Planetary Avasthas (Baladi, Jagradadi, Deeptadi), Yoga detection with BPHS/Phaladeepika citations, Compatibility (Ashtakoota / Dashakoota), Daily Timing (Panchang, Hora, Chaughadia, Tara Bala, Chandra Bala), and synchronized multi-dasha timeline (Vimshottari, Yogini, Ashtottari, Kalachakra).

- **Phase 3 — Jaimini, KP & Tajika**:
  - Jaimini: 7/8 Chara Karakas, Arudha Padas, Argala/Virodhargala, Karakamsha, Chara & Narayana Dashas on the unified timeline.
  - KP: Placidus cuspal sub-lords, planetary significators (A–D), ruling planets, KP horary (1–249).
  - Tajika: Varshaphala solar return, Muntha, Sahams, Tajika yogas (Ithasala, Easarapha, Nakta, Yamaya, etc.), Mudda Dasha.

- **Phase 4 — Nadi/Bhrigu, Chakras & Classical Ancillary Systems**:
  - Lineage-labeled Bhrigu Nandi Nadi (directional trines, karakas, Jupiter progression), Bhrigu Saral Paddhati, Bhrigu Bindu, Dhruva Nadi, Chandra Kala Nadi.
  - Interactive **9×9 Sarvatobhadra Chakra** (transit vedha on nakshatras, signs, tithis, weekdays, name sounds), Sudarshana, Kota, Sanghatta, Kurma, and Kalanala Chakras.
  - Prashna, Muhurta, Lal Kitab, Ashtamangala Prashna, Swara Shastra, Nimitta, Pancha Pakshi, and optional Numerology / Western (profections, solar returns) / BaZi.

- **Phase 5 — Synthesis Engine & Ethical Remedies**:
  - Deterministic question-answering workbench scanning natal promise + active dashas + upcoming transits across enabled systems.
  - Side-by-side Agreement vs. Conflict matrix with verified rule citations and explicit **"Mixed"** or **"Cannot be judged"** verdicts.
  - Traditional Remedies (mantra, charity, fasting, gemstones) citing classical basis, strictly ordered free/low-cost first with zero fear-based selling.

- **Phase 6 — Vastu Floor-Plan Workbench**:
  - Floor-plan image upload with interactive compass calibration, 16-zone / 32-pada overlay, placement mapping (entrances, kitchen, bedrooms, water sources), hard ventilation/fire/structural safety override engine, and cost/effort-ranked non-structural-first remedy list.

- **Phase 7 — Birth Time Rectification & Research / Backtesting Lab**:
  - Coarse-to-fine BTR engine with locked pre-run weights, 8–15 training events + 8–10 holdout validation events, Dasha/Bhukti/Antara + Jupiter/Saturn transits + D9/D10/D7/D12 + KP sub-lords + Chara Dasha scoring, top-3 candidate windows, leave-one-out fragility warnings, "Inconclusive" threshold reporting, and preservation of original recorded time.
  - Rule Editor with lineage/source attribution and multi-chart Backtesting Engine supporting negative controls (non-event cohorts).

- **Phase 8 — Multilingual Interface & Voice I/O**:
  - Full UI localization and voice input/output in **English, Telugu, Hindi, and Tamil** (Web Speech API + optional server-side Gemini speech transcription/TTS endpoints).
