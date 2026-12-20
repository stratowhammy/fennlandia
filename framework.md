# Ledger to Launch Suite — Platform Framework & New App Integration Guide

Use this document as the reference specification when designing a new application to plug into the **Ledger to Launch Suite**. Following these conventions ensures any new app integrates cleanly with authentication, role permissions, class/student app toggles, server-side progress tracking, Platform Points, the Classroom Store, and Teacher Progress Analytics.

---

## 1. Core Tech Stack & Runtime

| Layer | Tooling / Standard |
| --- | --- |
| **Frontend** | React 19 + TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) + Vite 6 + Tailwind CSS v4 (`@tailwindcss/vite`) |
| **UI & Charts** | `lucide-react` (icons), `recharts` (charts), `decimal.js` (required for exact monetary/financial calculations) |
| **Backend** | Express 5 (`express`) on TypeScript via `tsx` (`PORT=3001`). Vite (`PORT=5173`) proxies `/api/*` in development; Express serves `dist/` statically in production. |
| **Database** | Built-in Node SQLite (`node:sqlite` `DatabaseSync`, loaded via `createRequire(import.meta.url)` for Vitest compatibility) at `data/platform.sqlite` (WAL mode, foreign keys ON). |
| **Testing** | Vitest 2 (`npx vitest run`) + `@testing-library/react` + `jsdom`. Server API tests use `// @vitest-environment node` with `:memory:` SQLite. |
| **Build & Check** | `npx tsc --noEmit && npx vitest run && npm run build` |

### Platform-Wide Design Invariants
- **Viewport & Layout:** Design for `1366×768` classroom Chromebooks with zero horizontal scroll (`overflow-x-hidden`) and `tabular-nums` on numerical data/tables.
- **Plain Classroom English:** All UI copy (for students, teachers, and admins) must avoid developer/technical jargon (e.g., never display terms like "Zero-PII", "SHA-256", "localStorage", "backend", "checksum", "Webapp", or "Applet" in user-facing text).
- **No Personal Information:** Never prompt for, collect, or store real student names, emails, passwords tied to emails, or school IDs. All data links exclusively to an immutable numeric `accountNumber` (`^\d{4,12}$`).
- **Safe Input Evaluation:** Never use `eval()` or `new Function()`. Use typed math functions or safe recursive-descent parsers.

---

## 2. Existing Integrated Apps (Reference Implementations)

Currently the platform houses 3 apps under `ALL_APP_IDS`:

| App ID (`AppId`) | Display Name | Location | Reference Files |
| --- | --- | --- | --- |
| `financial-algebra` | Financial Algebra Simulator | `src/math/`, `src/curriculum/`, `src/components/` | `src/state/store.ts`, `src/components/PracticeArena.tsx` |
| `algebra2-practice` | Algebra 2 Practice | `src/apps/algebra2/` | `generators.ts`, `Algebra2App.tsx` |
| `game-24` | 24 Game | `src/apps/game24/` | `deck.ts`, `Game24App.tsx` |

### Required Folder Layout for a New App
```text
src/apps/<app-slug>/
  engine.ts          # Pure TypeScript logic, problem generators, evaluators, state interfaces (zero React imports)
  <NewApp>App.tsx    # Self-contained React UI component
tests/apps/<app-slug>.test.ts
```

---

## 3. Standard React Component Contract

Every embedded app receives two props from `src/App.tsx` and renders its own top header containing a **Hub** back button:

```ts
export interface EmbeddedAppProps {
  onBack: () => void;                            // Returns student to StudentHub
  onPointsUpdated: (newPoints: number) => void;  // Updates the Platform Points balance immediately
}
```

- If the app requires deterministic per-student problem generation (so teachers can reproduce a student's exact problem offline), optionally pass `accountNumber: string` and reuse the existing Mulberry32 PRNG in `src/math/prng.ts`.
- Keep the app self-contained: manage its own sub-views/navigation internally without mutating `window.location` paths that conflict with the host shell.

---

## 4. Backend Persistence & Platform Points API (Already Built)

New apps do **not** require custom database tables for progress or points. `server/app.ts` already provides generic per-user, per-app JSON state storage and server-authoritative point awards, exposed in `src/api/client.ts`:

### Endpoints & Typed Client Helpers

1. **Load Saved Progress**
   - Client: `apiGetAppState<MyAppState>('<app-id>')`
   - Server: `GET /api/apps/:appId/state`
   - Response: `{ state: MyAppState | null, updatedAt: string | null }`

2. **Save Progress**
   - Client: `apiSaveAppState('<app-id>', nextState)`
   - Server: `PUT /api/apps/:appId/state`
   - Body: `{ state: nextState }`
   - Automatically enforces role auth and app visibility (returns `403` if the app is turned off for the student via class toggle or per-student override).
   - Stored in SQLite table `app_progress (account_number, app_id, state_json, updated_at)`.

3. **Award Platform Points**
   - Client: `apiAwardPoints('<app-id>', '<rule_key>', 'Human-readable reason')`
   - Server: `POST /api/apps/:appId/award`
   - Body: `{ ruleKey, reason }`
   - Looks up current point value from the Admin-editable `point_rules` table, atomically increments `users.platform_points`, records a row in `point_transactions`, and returns `{ awarded: number, platformPoints: number }`.

### Existing SQLite Schema (for context)
- `users (account_number, role, password_hash, initial_password, class_id, platform_points, created_by, created_at, password_changed_at, last_login_at, login_count)`
- `sessions (token, account_number, created_at, expires_at)`
- `classes (id, name, teacher_account_number, enabled_apps_json, created_at)`
- `user_app_overrides (account_number, app_id, enabled)` — `enabled` is `0` or `1`; absence means inherit class setting
- `point_rules (rule_key, app_id, label, description, points)`
- `point_transactions (id, account_number, app_id, rule_key, delta_points, reason, created_at)`
- `app_progress (account_number, app_id, state_json, updated_at)`
- `store_items` & `store_redemptions`

### Recommended `state_json` Shape
To align smoothly with the Teacher **Student Progress** dashboard, structure each app's saved state like:

```ts
export interface MyAppState {
  totalSolved: number;
  totalAttempts: number;
  currentStreak: number;
  bestStreak: number;
  timeSpentSeconds?: number;
  skills: Record<SkillId, {
    attempts: number;
    correct: number;
    currentStreak: number;
    bestStreak: number;
    lastAttemptAt?: string;
    errorHistory?: Array<{
      timestamp: string;
      enteredValue: string;
      category: string;
      hint?: string;
    }>;
  }>;
}
```

---

## 5. Exact 6 Integration Touchpoints to Register a New App

Class-level app toggles, per-student overrides (`Class Default / Always On / Always Off`), CSV exports, the Classroom Store, and Admin point-rule editing all work automatically once the app is registered in these 6 files:

1. **`server/db.ts`**
   - Add `'<app-slug>'` to the `AppId` union type and `ALL_APP_IDS` array.
   - Add catalog metadata to `APP_CATALOG`: `{ id, name, shortName, description, badge }`.
   - Add point-earning milestones to `DEFAULT_POINT_RULES`: `{ rule_key, app_id, label, description, points }`.
2. **`server/app.ts`** *(optional)*
   - Add an `else if (p.app_id === '<app-slug>')` branch inside `GET /api/classes/:classId/accounts` to include quick roster summary metrics in `progressSummary`.
3. **`src/api/client.ts`**
   - Add `'<app-slug>'` to the frontend `AppId` union type.
4. **`src/components/StudentHub.tsx`**
   - Add a `lucide-react` icon to `APP_ICONS` and a Tailwind gradient string to `APP_COLORS`.
5. **`src/App.tsx`**
   - Add a `if (studentView === '<app-slug>')` branch rendering `<NewApp onBack={() => setStudentView('hub')} onPointsUpdated={handlePointsUpdated} />`.
6. **`src/components/StaffDashboard.tsx`**
   - Add a card/table inside the **Student Progress** (`analytics`) tab reading `analyticsData.apps['<app-slug>']?.state` to display the app's summary metrics and per-skill breakdown.

---

## 6. Role-Based Permissions Summary

| Role | Access |
| --- | --- |
| `admin` | Full access: create/export teacher accounts, configure point values for all apps, view platform overview, manage any class/student/store. |
| `teacher` | Scoped to own classes: create classes & student accounts, toggle apps per class or per student, download account CSVs (with blank offline student-name column), view Student Progress across all apps, manage own Classroom Store & redemptions, reset student passwords. |
| `student` | Signs in with numeric account number + alphanumeric password; can change password (account number is locked); sees only enabled apps; saves progress; earns Platform Points; redeems rewards in their teacher's Classroom Store. |

---

## 7. Checklist for External AI Agents Writing a New App Specification

When authoring a specification to drop straight into this platform, include:

1. **App Slug & Catalog Metadata:** `id` (kebab-case), `name`, `shortName`, plain-English `description`, and short `badge` text.
2. **Pure Logic Engine Spec (`src/apps/<slug>/engine.ts`):** All formulas, problem generators, safe input parsing (no `eval()`), grading tolerances, feedback hints (never spoil the answer), and optional Mulberry32 seeding if teacher reproducibility is needed.
3. **Pedagogical Flow & UI Layout:** Target audience language (11th-grade plain classroom English, no tech jargon), `1366×768` zero-horizontal-scroll layout, step-by-step scaffolding, and header with a **Hub** back button.
4. **State Schema (`state_json`):** Complete TypeScript interface for everything persisted via `PUT /api/apps/<slug>/state`.
5. **Point Rules (`DEFAULT_POINT_RULES`):** Exact `rule_key` identifiers, plain-English labels, descriptions, trigger conditions, and default point values.
6. **Teacher Progress Panel Spec:** Exact KPI summary values and per-skill table columns to render in `StaffDashboard.tsx`.
7. **Automated Verification Cases (`tests/apps/<slug>.test.ts`):** Exact benchmark answers, edge cases, invalid input handling, and solvability/correctness invariants.
