description: Core architectural, pedagogical, and privacy invariants for Ledger to Launch, a Cengage Financial Algebra career-to-business-owner simulator.

# Ledger to Launch — Project Constitution

## Product Mission
Build a client-side high school Financial Algebra simulator aligned to Cengage *Financial Algebra* (Gerver & Sgroi, 2nd/3rd Ed.) and NGPF Financial Algebra where 11th-grade students progress across 6 tiers—from Entry-Level Hourly Wage Earner (personal finance algebra) to Scaling Business Owner (business finance algebra)—with explicit Algebra 1 → Algebra 2 scaffolding and procedural step-by-step solving playbooks.

## Non-Negotiable Invariants
1. **Zero PII / FERPA-Supportive Architecture**: Never collect, prompt for, transmit, or store real student names, emails, passwords, or school IDs. Identify sessions strictly via anonymous teacher-assigned codes (e.g., `FA26-P1-07`) persisted in `localStorage` with checksummed JSON export/import. No external backend or analytics trackers.
2. **Paper-First Learning Loop**: Every concept enforces a 3-stage cycle: (a) Guided Practice Arena with backward-faded worked examples, (b) Independent Paper Proof requiring intermediate checkpoint entries, and (c) Live Simulator Application. Never add a "Show Answer" button during active mastery attempts.
3. **Dual-Currency Separation**: Track `masteryPoints` (earned strictly from verified algebraic problem accuracy) separately from `cashCents` and `netWorthCents`. Career tier promotion requires meeting the tier's `masteryPoints` threshold AND confirming the Checkpoint Artifact export (where applicable).
4. **Financial Math Precision**: Never use native JS `Number` floats for monetary storage or compound/amortization/tax calculations. Store balances as integer cents (`number`) and perform all formulas in `decimal.js`.
5. **Deterministic Individualization**: All problem parameters must be generated via the seeded Mulberry32 PRNG keyed on `(studentCode, moduleId, problemIndex)` so the `/teacher` verification view can reproduce any student's exact problem and worked solution offline.

## Tech Stack
- Vite + React + TypeScript (strict mode) + Tailwind CSS
- `decimal.js` for all financial math
- `recharts` for interactive algebraic plots
- `vitest` + `@testing-library/react` for automated QA

## Architectural Structure
- `src/math/` — Pure TypeScript financial formulas, 2026 statutory constants, seeded PRNG, and two-band rounding evaluator (zero React imports).
- `src/curriculum/` — Declarative definitions for Tiers 1–6, Algebra 1→2 bridges, procedural step playbooks, faded worked examples, and checkpoint artifact schemas.
- `src/state/` — Reducer/store for dual-currency economy, `localStorage` persistence, and SHA-256 tamper-evident JSON export/import.
- `src/components/` — Practice Arena, Live Simulator Dashboard, Interactive Lab Charts, Formula Playbook, Printable Checkpoint Dossier (`@media print`), and `/teacher` Verification Console.
