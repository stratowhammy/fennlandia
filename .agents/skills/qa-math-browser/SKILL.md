---
name: qa-math-browser
description: Verifies the Financial Algebra simulator UI, paper-input grading bands, interactive charts, Chromebook 1366x768 layout, and localStorage JSON save/restore inside a live Chrome browser via /browser. Do not use for pure unit-test runs (use Vitest directly).
---

# Live Browser QA Protocol

1. Start the local Vite dev server and launch `/browser` against the local URL at viewport `1366x768`.
2. Initialize a test session using anonymous student code `QA-TEST-01` (verify no PII fields exist anywhere on screen).
3. Exercise all three grading bands on the active tier's math module:
   - Submit an intentional conceptual error → verify diagnostic hint appears without revealing the answer.
   - Submit a 4-decimal truncated intermediate-rounding answer → verify the `ROUNDING_DRIFT` coaching banner triggers with zero penalty.
   - Submit the exact `decimal.js` answer → verify `masteryPoints` increment and ledger updates.
4. Export the session JSON, clear `localStorage`, re-import the JSON, and confirm exact state restoration and valid SHA-256 hash in `/teacher`.
5. Capture screenshots of the Practice Arena, Live Chart, and Print Preview Dossier for teacher review.
