---
trigger: always_on
---

# Crossroads Financial Simulator Suite Rules

- **Pure Financial Math Engine**: All monetary, tax, overdraft, loan, insurance, credit score, and retirement calculations MUST live in `src/apps/crossroads-simulator/engine.ts` with zero React/DOM imports. Use `decimal.js` with `Decimal.ROUND_HALF_UP` and `round2()` at currency boundaries. Never use `eval()`, `new Function()`, or native JS floats for money.
- **Zero Personal Information**: Identify students strictly by immutable numeric `accountNumber`. Use only fictional persona presets (`Alex`, `Jordan`, `Maya`, `Sam`). Never prompt for real names, emails, passwords, or school IDs.
- **Plain Classroom English**: Avoid technical jargon in all student, teacher, and admin UI copy.
- **Editorial Design Language**: Use warm cream `#FAF8F5` canvas, `#0f172a` ink, crisp white cards with `#e2e8f0` hairlines, and semantic emerald/blue/amber/rose accents. Ensure `1366×768` layouts have zero horizontal scrolling.
- **External NGPF Links**: Only link URLs from `src/apps/crossroads-simulator/ngpfResources.ts`, always open in a new tab (`target="_blank" rel="noopener noreferrer"`), and display the plain-English guest-mode reminder.
- **Idempotent Rewards**: Guard every Omega (`ω`) point award with `state.awardedMilestones["ruleKey:scope"]` so replays or refreshes never double-award points.
