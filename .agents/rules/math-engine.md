---
trigger: glob
globs: "src/math/**/*.ts, src/curriculum/**/*.ts, tests/math/**/*.ts"
description: Financial algebra precision standards, 2026 statutory tax/FICA/SBA constants, and two-band intermediate rounding evaluation rules.
---

# Financial Math Engine Rules

1. **Arbitrary-Precision Arithmetic Only**: Import `Decimal` from `decimal.js` with `Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP })`. Never round intermediate factors such as `r / 12` or `(1 + r / n)` before exponentiation or logarithms; round only at final comparison or display.
2. **Two-Band Diagnostic Grading Engine**: Every numerical grading function must return one of three statuses:
   - `EXACT_MATCH`: Within `±$0.02` (or `±0.05%` for balances > `$10,000`) of the unrounded `Decimal` answer.
   - `ROUNDING_DRIFT`: Outside `EXACT_MATCH`, but matches a shadow calculation where the periodic rate (`r/n`) or growth factor was truncated/rounded to 3, 4, or 5 decimal places. Return targeted feedback coaching the student to keep full precision in calculator memory without penalizing attempts.
   - `CONCEPTUAL_ERROR`: Check common algebraic traps (e.g., forgetting `/12`, using gross income instead of taxable income, inverting `b/a` in stock splits) and return a specific conceptual hint without leaking the answer.
3. **2026 Statutory Constants (Single Source of Truth in `src/math/constants2026.ts`)**:
   - **IRS 2026 Standard Deduction (Rev. Proc. 2025-32)**: Single `$16,100`, MFJ `$32,200`, HoH `$24,150`.
   - **IRS 2026 Single Tax Brackets**: 10% up to `$12,400`; 12% `$12,400–$50,400` (base `$1,240`); 22% `$50,400–$105,700` (base `$5,800`); 24% `$105,700–$201,775` (base `$17,966`); 32% `$201,775–$256,225` (base `$41,024`); 35% `$256,225–$640,600` (base `$58,448`); 37% over `$640,600` (base `$192,979.25`).
   - **SSA 2026 FICA**: OASDI 6.2% employee / 12.4% self-employed capped at `$184,500` wage base (max `$11,439` employee / `$22,878` SE); Medicare 1.45% employee / 2.9% SE uncapped, plus 0.9% Additional Medicare above `$200,000` single.
   - **2026 Retirement Limits**: 401(k) `$24,500`; IRA `$7,500`.
   - **SBA 7(a) Minimum DSCR (Oct 2026 SOP)**: `1.25x` for initial acquisitions/buyouts; `1.15x` for existing business expansions.
4. **Mandatory Unit Tests**: Every formula added to `src/math/` must have a corresponding Vitest file in `tests/math/` verifying: (a) exact textbook benchmark values, (b) boundary/cusp values (e.g., `$12,400` and `$184,500`), and (c) `ROUNDING_DRIFT` detection.
