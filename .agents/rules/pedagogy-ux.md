---
trigger: model_decision
description: Apply when designing or modifying student-facing UI screens, Practice Arena worked examples, charts, or printable physical checkpoint dossiers.
---

# Classroom Pedagogy & Chromebook UX Standards

1. **Chromebook Viewport Budget**: Design for `1366x768` classroom screens with zero horizontal scrolling. Keep the student's current problem data card on the left and the Paper-Proof Answer Entry panel on the right.
2. **Algebra 1 → Algebra 2 Bridge & Procedural Steps**: Every module card displays an explicit bridge linking the student's solid Algebra 1 foundation to the new Algebra 2 skill, plus a numbered procedural playbook of steps to solve the problem on paper.
3. **Backward-Faded Worked Examples**: In Stage 1 (Practice Arena), render problems as side-by-side Example-Problem pairs:
   - Problem 1: Full worked example visible + Steps 1–2 pre-filled on student problem; student completes final step.
   - Problem 2: Worked example collapsible + Step 1 pre-filled; student completes algebraic isolation and final calculation.
   - Problem 3+: Unscaffolded independent paper proof; require 1 intermediate checkpoint input (e.g., `taxableIncome` or `monthlyRate`) plus final result.
4. **Paper Audit Log Tagging**: Display a prominent badge on every prompt (e.g., `Log Entry #T2-M3-P2`) so students label their physical notebook work consistently for teacher spot-checks.
5. **Print-Ready Artifact Dossiers**: Every checkpoint modal must render a clean `@media print` 1-page stylesheet (black-and-white ink friendly, zero nav chrome, clear student code, timestamp, SHA-256 verification hash, and individualized data summary) ready to staple to handwritten proofs.
