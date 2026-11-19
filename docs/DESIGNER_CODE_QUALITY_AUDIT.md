# Designer: Code Quality Audit

Commit `a1f1946`, audited 2026-11-19.

## 1. Checks actually executed
Run in a throwaway copy of `HEAD` (`git archive`) under the session scratchpad, after `npm ci --ignore-scripts`. Nothing was installed or built in the repo, and install scripts were not run. Scripts in package.json were inspected first: `dev`, `build` (`tsc -b && vite build`), `lint` (`eslint .`), `preview`. There is **no test script**.

| Check | Command | Result |
|---|---|---|
| Typecheck | `tsc -b` | **FAIL, exit 2.** `src/components/task/TaskToolbar.tsx(11,1): error TS6133: 'Task' is declared but its value is never read.` (1 error) |
| Lint | `eslint .` | **FAIL.** 1 error: same file, `11:15 'Task' is defined but never used (@typescript-eslint/no-unused-vars)` |
| Build (standard) | `npm run build` | **FAIL, exit 2** (stops at `tsc -b`) |
| Build (bundler only) | `vite build` | Pass: 789 modules, JS 1,132.56 kB (338.33 kB gz) |
| Tests | none exist | **Not run (0 test files, no framework installed)** |
| Dependency audit | `npm audit` | 24 findings (18 high, 5 moderate, 1 low, 0 critical); see Security SEC-06 |

**Consequence:** commit `a1f1946` cannot be deployed through the standard `npm run build` pipeline (which `tsconfig.app.json` strictness `noUnusedLocals` guarantees will fail). A host that runs `npm run build` (Vercel default) would fail. The fix is a one-line deletion, but it is out of scope for an audit.

## 2. TypeScript and lint configuration [Verified]
- `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly` (tsconfig.app.json): a strict baseline, which is why the unused import breaks the build.
- ESLint 9 flat config with `typescript-eslint` recommended, react-hooks, react-refresh (eslint.config.js). Reasonable. Only 3 `eslint-disable` comments in src (2 for react-refresh, 1 for exhaustive-deps at Dashboard.tsx:104).
- No `any`, `@ts-ignore` or `console.*` in src (grep). Good.
- Weak spots: Firestore data is cast, not validated (`d.data() as Task`, 9 sites in TaskContext.tsx:135-136, 157, 181, 277-278, 320, 326, 331); `clean()` uses `JSON.parse(JSON.stringify(...))` (line 29).

## 3. Tests: none
- 0 unit, integration, E2E, API, or rules tests. No Vitest/Jest/Playwright/Cypress, no Firebase emulator config.
- The riskiest logic is entirely untested: the rate-card/points maths (points.ts, counts.ts, DailyLog.tsx), rework attribution, carry-forward/late-done logic (TaskGrid.tsx:88-110), dashboard aggregation (Dashboard.tsx:125-177), brand rename cascade (TaskContext.tsx:390-418), and the security rules.
- README has a "Testing Recommendations" section about browsers only.

## 4. Maintainability

**Strengths**
- Small codebase (~4,700 lines), consistent TypeScript, descriptive comments that explain *why* (e.g. TaskContext.tsx:353, points.ts:18).
- Clear folder layout; pure helpers in `utils/`.
- Field-level Firestore patching, server counters, and `arrayUnion` show care for concurrency.

**Weaknesses**
| ID | Finding | Evidence |
|---|---|---|
| Q1 | God context (~570 lines, ~70 members) mixing auth, data, admin and UI state | TaskContext.tsx |
| Q2 | Oversized files/components: Dashboard.tsx 700 lines, TaskDrawer.tsx 471, TaskToolbar.tsx 273 (embeds Sheets API client + CSV parser + UI) | wc -l |
| Q3 | Copy-paste: three Categories sections; inline task form vs modal; status colour maps in 3 places; repeated Tailwind class strings | Categories.tsx; TaskColumn.tsx vs AddTaskModal.tsx |
| Q4 | Long one-line expressions and very long `className` strings reduce readability (many lines > 200 chars) | DailyLog.tsx:39,116; Header.tsx |
| Q5 | Business rules hardcoded and duplicated (rate card vs creative types; "Statics"/"Reels"; "Social Media" default by name) | points.ts; ScopeTrackingTab.tsx; AddTaskModal.tsx:18 |
| Q6 | Misleading names: `services/mockData.ts` (live config), `tasks` (filtered) vs `allTasks`, `Role` vs `AppUser.kind`, `googleUser` for email/password users, `ScopeDashboard` page vs Dashboard tab | various |
| Q7 | Dead code: `isLoading`/`isSyncing` constants, unused `Task.link` field, `BrandQuota.delivered`/`assignedDesigner`, `deleted` flags, `reworkKind` alias, unused `lucide-react`, `_reference/` folder, orphan `/scope` route | grep |
| Q8 | Fire-and-forget async writes with optimistic success toasts; inconsistent promise handling (`await` on a function that doesn't await its write) | TaskContext.tsx:336-342, 376-381 |
| Q9 | Hand-rolled CSV parser with a "ponytail" TODO-style comment | TaskToolbar.tsx:66 |
| Q10 | README is stale/inaccurate: lists `AuthContext.tsx`, `services/adminList.ts`, `services/firebase.ts` (none exist), an old weaker rules sample (all signed-in write) without admin logic, "Firebase 12.6.0" (package is ^13.1.0), heatmap, "conflict resolution", "Fully responsive" | README.md:55, 80-100, 280-295 |
| Q11 | Inconsistent error handling: some `.catch(toast)`, some `.catch(() => {})` (TaskContext.tsx:186), none for render errors | grep |
| Q12 | Circular imports | **[Not verified]**: no cycle tool run; none seen |

## 5. Naming and conventions
Consistent camelCase/PascalCase; file names match exports; 4-space indentation consistent. Inconsistent: component prop typing styles, import ordering, and a mix of single/double quotes (e.g. App.tsx vs others). No Prettier/EditorConfig.

## 6. Technical debt register
| Debt | Interest (cost of leaving it) |
|---|---|
| No tests + intricate hours maths | Regressions in the numbers people are judged on |
| Client-only authorization | Security incidents and data tampering |
| God-context | Slows every future feature, causes re-render cost |
| Name-based references and positional counts | Data corruption on rename/reorder |
| Build currently red | No deploy via standard pipeline |
| Stale README | Misleads new developers and stakeholders |

## 7. Recommended quality baseline (not implemented)
CI running `tsc -b`, `eslint`, tests and `vite build` on every PR; Vitest for `points/counts/taskType` and reducers; Firebase emulator tests for rules; Prettier + EditorConfig; Dependabot or Renovate; CODEOWNERS.
