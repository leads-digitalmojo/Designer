# Designer: Functional Audit

Commit `a1f1946`, audited 2026-11-19. Everything below is from reading source; **no feature was exercised in a browser against a live Firebase project**, so "Fully implemented" means "code is complete and wired to Firestore", not "tested working".

Status key: **Full** = complete and wired to Firestore · **Partial** · **Placeholder** · **Missing** · **Broken**.

## 1. Feature inventory

| # | Feature | Status | Evidence / notes |
|---|---|---|---|
| 1 | Email/password + Google sign-in, password reset, email verification | Full | Login.tsx:51-120; TaskContext.tsx:201-219. Password rule is client-only (min 8, Login.tsx:75) |
| 2 | Role selection after login | Full (but self-asserted) | Login.tsx:123-176; saved to `users/{uid}` (TaskContext.tsx:220-225) |
| 3 | Weekly board with day columns | Full | TaskGrid.tsx; week is Mon-**Sat** (6 days: mockData.ts:22) though README says Mon-Fri |
| 4 | Create task (modal + inline in column) | Full | AddTaskModal.tsx, TaskColumn.tsx:75-100; title is auto-built "Brand - Type"; no title/description length limit |
| 5 | Task drawer: view, edit, comment, delete | Full | TaskDrawer.tsx. Edit form has **no date field** (lines 30-43) |
| 6 | Approval workflow (Pending, In review, Rework, Changes, Approved) | Full (UI-gated only) | TaskDrawer.tsx:253-262 disables Rework/Changes/Approved for Designers; server does not enforce |
| 7 | Drag-and-drop reschedule | Partial | TaskColumn.tsx:149-152 `draggable` for everyone, no role/ownership/date check; HTML5 DnD; no keyboard or touch alternative (no date edit elsewhere) |
| 8 | Carry-forward of unfinished tasks to today | Full | TaskGrid.tsx:88-95 (display-only duplicate; the original stays on its date) |
| 9 | Rework tracking (count, last-sent-back date) | Partial | `reworkCount` uses server `increment` (TaskContext.tsx:368). Hours for *all* reworks are booked on the **last** rework date (counts.ts:29-32), so earlier reworks move to a later day |
| 10 | Comments on tasks | Full | `arrayUnion` (TaskContext.tsx:441-445). Author name is client-supplied (spoofable) |
| 11 | Filters (status, date range, search) | Full | TaskFilterPanel.tsx; TaskContext.tsx:463-475. Dashboard clears them on exit |
| 12 | Notifications | **Placeholder** | Only a bell badge counting *In review* tasks for Managers (Header.tsx:18-19, 56-127). No email/push; "assignment notifications" are a toast on the assigner's own screen |
| 13 | Performance dashboard (designers, managers, pending, review tabs) | Full | Dashboard.tsx. Stats derived client-side |
| 14 | Scope tracking (per-brand monthly targets vs approved) | Full | ScopeTrackingTab.tsx; only admins set targets (TaskContext.tsx:433, rules too). Targets hardcoded to two keys "Statics"/"Reels" (lines 31-35) |
| 15 | `/scope` Scope Dashboard page | **Broken/inaccessible** | Route exists (App.tsx:26) but no link anywhere; duplicates the Dashboard tab; hard-codes light colours (ScopeDashboard.tsx:7-8) |
| 16 | Daily Log (monthly hours grid) | Full | DailyLog.tsx; counts saved on blur to `counts` (counts.ts:22-26). Row set hardcoded to the rate card |
| 17 | Resource heatmap (README) | **Missing** | README advertises a "Monthly resource heatmap"; no heatmap component exists |
| 18 | Brands / creative types / scopes management | Full | Categories.tsx. Delete does not clean up tasks/quotas referencing the item. Rename only for brands |
| 19 | Types added in Categories earn hours | **Broken (logic gap)** | A new type not in `TASK_TYPES` is "unmapped": counts as 0 h and shows in "Tasks without a type" row (DailyLog.tsx:25-31, points.ts:37). Types starting with "misc" are hidden (TaskContext.tsx:294) |
| 20 | Team page: admins and designers | Full | Team.tsx; soft-removes designers (`active:false`) |
| 21 | Bulk task import (Sheets template + CSV) | Partial | TaskToolbar.tsx:24-106. CSV only (hand-rolled parser, comment "ponytail"), no row cap, no date/duplicate checks, imports toast "Imported N" before server confirms; template needs Sheets API enabled [Not verified] |
| 22 | Dark mode | Full | ThemeContext.tsx; ScopeDashboard and some panels are light-only |
| 23 | Compact/comfortable board view | Full | TaskContext.tsx:261-267 (localStorage, wrapped in try/catch) |
| 24 | Real-time sync | Full | `onSnapshot` on all collections. README claims "conflict resolution": only field-level patching, no conflict handling |
| 25 | Backups | Documented only | scripts/BACKUPS.md; manual setup, **[Not verified]** whether configured |
| 26 | Automated tests | **Missing** | 0 test files |
| 27 | Mobile navigation | **Broken** | Header nav is `hidden md:flex` (Header.tsx:55): below 768 px there is no way to reach Dashboard/Log/Categories/Team, sign out, change role or toggle theme (user/sign-out are inside the same hidden `<nav>`). [Inferred from classes; not tested on a device] |
| 28 | Audit trail / activity history | **Missing** | Only `updatedAt`, no who/what log; deletes are permanent (TaskContext.tsx:376) |
| 29 | Reporting/export | **Missing** | No CSV/PDF export of dashboard or Daily Log |

## 2. Module-by-module report

### Auth & onboarding (Login.tsx, TaskContext.tsx:120-226)
- Good: friendly error mapping, generic wrong-password message, reset message does not reveal whether an account exists, loading spinner while session restores.
- Gaps: unverified password accounts can sign in and use the app fully (only admin powers need verification, line 203); any person can open self-sign-up; role is changeable at any time from the header (Header.tsx:180); nothing links a login to exactly one designer (two accounts can claim the same designer; lines 168-170).

### Board (TaskGrid / TaskColumn / TaskCard / TaskToolbar)
- Validations: only "title non-empty" (TaskColumn.tsx:78); due date required in modal.
- Loading: `isLoading` is a constant `false` (TaskContext.tsx:269), so the loading branch in TaskGrid.tsx:117 never runs; before the first snapshot the board looks empty.
- Permissions: *add* allows Designers only for non-past dates (TaskColumn.tsx:58). Drag has no check. A Designer can open any designer's tab (DesignerTabs.tsx:11-17) and change Pending/In review on tasks that are not theirs (TaskDrawer.tsx:253-262 gates by role, not owner).
- Empty states: present for columns ("No tasks", TaskColumn.tsx:163).
- Mobile: columns are a horizontal scroller with a date selector; touch drag unsupported by HTML5 DnD [Inferred].

### Dashboard
- Stats are computed per designer from full arrays; "efficiency" = approved/assigned. Reasonable.
- Duplicate filter-reset effects on unmount (Dashboard.tsx:63-72 and 100-105): the second one wins; harmless but confusing.
- Header bell shows `By Designer #<id>` (raw id, Header.tsx:98) instead of the name.
- Account-manager list comes from whoever picked "Manager" (TaskContext.tsx:188-200), so it is only as trustworthy as self-selection.

### Daily Log
- Auto-fills from tasks; typed cells saved on blur with `setDoc`/`deleteDoc` (no debounce needed). Weekend counted only if work logged. Logic is intricate and **untested**; see rework date issue (row 9).
- Any signed-in user can edit any designer's counts (rules allow).

### Categories / Team
- Categories: `isManager` hides controls for Designers (client-side only). Delete buttons are hover-only (`opacity-0 group-hover:opacity-100`, Categories.tsx:140, 204, 267) so they are invisible on touch and to keyboard users.
- Team: confirm dialogs (native `confirm`), soft-remove designers. Reasonable.

### Bulk import
- Each row awaits `addTask`, but `addTask` does not await the write (TaskContext.tsx:339), so progress and "Imported N" are not tied to server success. Rejected writes show a stream of error toasts.

## 3. Hardcoded / mocked / placeholder data
- Designer roster fallback (mockData.ts:5-15) used until `designers` has documents; first admin seeds it into Firestore.
- Default 17 creative types and 2 scopes seeded on first run (mockData.ts:28-29; TaskContext.tsx:283-292).
- Super admin email (constants/admin.ts:2, firestore.rules:12).
- Rate card and 7-hour day (points.ts:3-20).
- Rework durations 45/60 min (counts.ts:28 comment; points.ts:17).
- No mocked API responses remain; the older in-memory mode was removed in commit 6c2f64a→a1f1946.

## 4. Workflow assessment
The core loop (assign → do → submit → approve/rework) is coherent and matches the Sheets replacement goal. Weak points: no way to reassign date without drag; no notification reaching a designer when work is sent back (they only see the status next time they look); no managers-to-designers assignment ownership (anyone can create tasks for anyone); the productivity maths depends on hardcoded business rules that non-developers cannot change.

## 5. Verified defects list (functional)
| ID | Severity | Defect | Where |
|---|---|---|---|
| F-01 | **High (blocks deploy)** | `npm run build` exits 2: unused import `Task` (TS6133) | TaskToolbar.tsx:11 |
| F-02 | High | No navigation on screens < 768 px | Header.tsx:55 |
| F-03 | Medium | Cannot reschedule without mouse drag; HTML5 DnD not touch-friendly | TaskDrawer.tsx:30-43; TaskColumn.tsx:149 |
| F-04 | Medium | New creative types give zero hours until code is edited | points.ts:8-20, 37 |
| F-05 | Medium | Rework hours attributed to last rework date only | counts.ts:29-32 |
| F-06 | Medium | Success toasts shown before writes succeed | TaskContext.tsx:339-341, 376-381 |
| F-07 | Low | Orphan `/scope` page | App.tsx:26 |
| F-08 | Low | Raw designer id in notification list | Header.tsx:98 |
| F-09 | Low | Brand/type/scope delete leaves dangling references | TaskContext.tsx:388, 428-430 |
| F-10 | Low | README documents features/files that do not exist (heatmap, AuthContext.tsx, adminList.ts, services/firebase.ts) | README.md:~55, 280-295 |
