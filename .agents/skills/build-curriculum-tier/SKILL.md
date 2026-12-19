---
name: build-curriculum-tier
description: Implements a complete Cengage Financial Algebra curriculum tier (math formulas, seeded problem generators, Vitest verification, backward-faded Practice Arena sets, live simulator decision events, and printable checkpoint artifact dossier). Do not use for styling tweaks or bug fixes (use standard code edits instead).
---

# Build Curriculum Tier Protocol

Follow these steps strictly in order when adding a new tier (Tiers 1–6):

1. **Formula & Constant Audit**: Confirm all required Cengage equations and 2026 statutory constants exist in `src/math/`. Write pure TypeScript functions using `decimal.js` with JSDoc documenting exact variables and units.
2. **Write Deterministic Math Tests First**: Add unit tests in `tests/math/tier<N>.test.ts` covering exact hand-verified benchmarks, piecewise cusps/domain edges, and `ROUNDING_DRIFT` shadow tolerances. Run `npx vitest run` and confirm 100% pass before creating UI components.
3. **Create Seeded Problem Generators**: In `src/curriculum/tier<N>.ts`, define deterministic problem generators keyed by `(studentCode, moduleId, problemIndex)` with realistic high-school-accessible numbers, Algebra 1→2 bridges, numbered procedural steps, and explicit algebraic trap detectors.
4. **Author Backward-Faded Practice Sequence**: Create 3 progressive scaffold levels (Full Example Pair → Partial Backward Fade → Independent Paper Proof) including intermediate checkpoint fields.
5. **Wire Live Simulation Decision Event**: Connect the tier's math module to the dual-currency state reducer (`masteryPoints` and `cashCents`/`netWorthCents`) so correct paper work unlocks economic actions and errors route to a targeted 2-problem refresher.
6. **Build Checkpoint Artifact Dossier**: Add the tier's printable `@media print` dossier component containing the student's seeded ledger data, verification hash, and handwritten-proof checklist.
