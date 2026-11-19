# Designer: Improvement Roadmap

Commit `a1f1946`, audited 2026-11-19. **Recommendations only; nothing here has been implemented and each item needs approval first.**

**Complexity** is a relative size, not a schedule: **S** = a small, local change (roughly an hour to a day), **M** = a few days, **L** = one to several weeks. These are **approximate guesses based on code size, not measured or committed estimates**; they assume one developer familiar with the codebase.

Finding IDs refer to the other audit documents (SEC = Security, F = Functional, A = Architecture, Q = Code quality).

---

## P0: Critical, do immediately

### P0-1: Fix the failing build
- **Problem:** `npm run build` exits 2 because of an unused import (TaskToolbar.tsx:11, F-01).
- **Business impact:** the current commit cannot be deployed through the standard pipeline.
- **Technical impact:** typecheck and lint are red.
- **Solution:** remove the unused import; re-run typecheck, lint, build.
- **Complexity:** S. **Dependencies:** none.
- **Acceptance:** `tsc -b`, `eslint .` and `npm run build` all exit 0 on a clean checkout.

### P0-2: Close the open-door access model
- **Problem:** anyone can register and then read/write all operational data (SEC-01).
- **Business impact:** confidential client/brand work and staff performance data exposed or alterable by outsiders.
- **Technical impact:** rules grant collection-wide access to any signed-in account.
- **Solution:** (a) in the Firebase console turn off self-service sign-up or restrict to the company domain (blocking function or allow-list); (b) require `email_verified`; (c) tighten rules to members only (domain check or `members/{uid}` doc); (d) restrict the API key and enable App Check. First confirm what is currently enabled in the console [Not verified].
- **Complexity:** M. **Dependencies:** access to the Firebase project; decision on who may use the app.
- **Acceptance:** an account from an outside email cannot read any document; a company account can; verified by emulator tests and a manual check.

### P0-3: Verify backups and the live rules
- **Problem:** backups are documented but unconfirmed; deployed rules may differ from the repo (Deployment §2, §7).
- **Business impact:** any accidental or malicious delete may be unrecoverable.
- **Solution:** enable scheduled exports, do a test restore into a scratch project, compare deployed rules to `firestore.rules`.
- **Complexity:** S to M. **Dependencies:** Blaze plan, GCP access.
- **Acceptance:** a dated export exists; a restore drill succeeded and is documented.

---

## P1: High-priority security, stability, functionality

### P1-1: Server-side roles and ownership rules (SEC-02, SEC-03)
- **Problem:** role is self-chosen; UI-only gating; no validation.
- **Business impact:** approvals and the productivity dashboard can be forged.
- **Solution:** store roles in a server-owned place (custom claims or a rules-protected `members` doc, set by admins). Rules: designers may only change their own tasks and only along Pending → In review; only managers/admins approve, send back, or delete; `counts` writable only for own designer; validate field types/lengths; derive comment author from `request.auth`.
- **Complexity:** L. **Dependencies:** P0-2; Firebase emulator test setup (P1-3); UI changes to read the new role source.
- **Acceptance:** rules tests prove each forbidden action is denied for the wrong role and allowed for the right one; "Switch role" no longer changes permissions.

### P1-2: Mobile navigation and touch-friendly rescheduling (F-02, F-03)
- **Problem:** no nav below 768 px; reschedule only by mouse drag.
- **Solution:** responsive nav (menu button or bottom bar) containing all header items including sign-out; add a date field to the task edit form.
- **Complexity:** M. **Dependencies:** none.
- **Acceptance:** on a 375 px viewport every route, sign-out and theme toggle are reachable; a task's date can be changed without drag-and-drop (verified on a real phone).

### P1-3: Test foundation and CI
- **Problem:** 0 tests, no CI (Code Quality §3; Deployment §2).
- **Solution:** GitHub Actions (typecheck, lint, test, build); Vitest for `points.ts`, `counts.ts`, `taskType.ts`; emulator tests for rules.
- **Complexity:** M. **Dependencies:** P0-1.
- **Acceptance:** CI blocks merges when any step fails; coverage includes the hours maths and every rules path from P1-1.

### P1-4: Triage and update vulnerable dependencies (SEC-06)
- **Solution:** review each of 24 `npm audit` findings (especially `react-router`, `vite`, `rollup`, `postcss`, the `firebase` ones flagged oddly), update in a branch, run CI.
- **Complexity:** S to M. **Dependencies:** P1-3 for safety. **Acceptance:** `npm audit` shows no high findings that affect runtime, or each remaining one is documented with justification.

### P1-5: Separate environments and deployment pipeline
- **Solution:** staging and prod Firebase projects; deploy rules and hosting from CI; document rollback.
- **Complexity:** M. **Dependencies:** P1-3. **Acceptance:** a merge to `main` deploys to staging automatically; production deploy needs approval; rollback steps tested once.

### P1-6: Make writes honest
- **Problem:** success toasts fire before writes succeed (F-06).
- **Solution:** await writes, show success after resolution, surface failure clearly; add an error boundary.
- **Complexity:** S to M. **Acceptance:** with rules denying a write, no success toast appears and an actionable error does.

---

## P2: Important usability, architecture, performance

| ID | Item | Problem / evidence | Solution | Cx | Depends on | Acceptance |
|---|---|---|---|---|---|---|
| P2-1 | Split `TaskContext` (A1, A2) | God-context re-renders everything | Separate auth, data, UI contexts; selector store; props-driven `TaskCard` | L | P1-3 | Same behaviour, tests green; fewer renders measured in Profiler |
| P2-2 | Bound the data reads (A3, Perf §3) | Whole-collection listeners; duplicate `counts` listeners | Date-windowed task query + open statuses; shared counts subscription; archive | M | P2-1 helpful | Reads per session stay flat as history grows (measured in Firebase usage) |
| P2-3 | Move rate card and rules into data (A4-A6, F-04) | New types earn 0 h; positional `counts.k` | Store type id + minutes in Firestore (versioned); migrate `counts` | L | P1-1, backups | Adding a type in Onboarding immediately earns hours; historic totals unchanged (reconciled) |
| P2-4 | Reference by id, not name (A7, F-09) | Rename/delete anomalies | Add ids to tasks for brand/scope/type; keep names for display; migration script | L | P2-3, backups | Rename or delete needs no multi-doc cascade; no dangling refs |
| P2-5 | Soft delete + activity log (SEC-08) | Hard delete, no audit | `deleted/deletedBy/At`, append-only log | M | P1-1 | A deleted task can be restored; log shows who changed status |
| P2-6 | Design-system primitives + a11y pass | See UI/UX §3-6 | Button/Input/Dialog/Badge components; replace `confirm()`; labels, focus management, visible-on-touch actions; contrast check | M to L | none | axe/Lighthouse a11y clean on main routes; keyboard-only task flow works |
| P2-7 | Code splitting and font diet | 1.13 MB JS single chunk | Lazy routes, manual chunks, subset fonts, drop unused lucide-react | S to M | none | Main chunk reduced (record before/after) |
| P2-8 | Real notifications | Bell only (F row 12) | Email or push when work is submitted/sent back (Cloud Function) | M | P1-1 | Designer receives a message on Rework within a minute |
| P2-9 | Security headers, config validation | SEC-09; no env validation | Headers in host config; fail fast if env missing | S | P1-5 | `securityheaders.com`-style check passes; missing env shows clear error |
| P2-10 | Correct rework hours (F-05) | Hours booked on last date only | Store a per-rework event or counters by date | M | P2-5 | Daily Log reflects each rework on its own day |
| P2-11 | Monitoring | Deployment §6 | Sentry, Firestore usage alerts, uptime check | S | P1-5 | An injected error appears in Sentry |

## P3: Future enhancements and optimisation
- Reporting/export (CSV/PDF of dashboard and Daily Log); month-over-month trends.
- Multi-team/tenant support; per-brand permissions.
- Offline persistence (Firestore persistent cache) and a PWA install.
- Replace the CSV round trip with an in-app import with preview and validation; batched writes.
- Task attachments/links (the unused `link` field), review comments with annotation.
- README and onboarding docs rewrite; in-app onboarding tour; timezone handling for distributed teams.
- Remove dead code (`isLoading`, `reworkKind`, unused fields, orphan `/scope` page or surface it).
- Dark-mode default from `prefers-color-scheme`; guard `localStorage` in ThemeContext.

## Suggested order
P0-1 → P0-2 → P0-3 → P1-3 (so later work is safe) → P1-1 → P1-6 → P1-2 → P1-4 → P1-5 → P2 items as capacity allows.
