# Designer: Architecture Audit

Commit `a1f1946`, audited 2026-11-19. See [overview](DESIGNER_PROJECT_OVERVIEW.md) for labels and scope.

## 1. Architecture diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (React 19 SPA, Vite build)"]
    direction TB
    Main[main.tsx] --> App[App.tsx]
    App --> TP[ThemeProvider]
    TP --> TCP["TaskProvider (TaskContext.tsx ~570 lines)\nauth + admin + all data + UI state"]
    TCP --> AG["AuthGate (Login / RoleSelect)"]
    AG --> Routes
    subgraph Routes
      Board["/ DesignerBoard"]
      Dash["/dashboard Dashboard"]
      Scope["/scope ScopeDashboard (no nav link)"]
      Log["/log DailyLog"]
      Cat["/categories Categories"]
      Team["/team Team (admin)"]
    end
    Utils["utils/points.ts rate card\nutils/counts.ts (own listener)\nutils/taskType.ts"]
    Routes --> TCP
    Routes --> Utils
  end
  subgraph Firebase["Firebase project 'designer-sheet'"]
    Auth["Firebase Auth\nGoogle + email/password"]
    FS[("Firestore\ntasks, counts, brands, quotas,\ndesigners, admins, users,\nscopes, creativeTypes, settings")]
    Rules["firestore.rules\n(only server-side authorization)"]
  end
  Sheets["Google Sheets API v4\n(bulk-import template, drive.file)"]
  Fonts["Google Fonts\n(Inter, League Spartan, Material Symbols)"]
  TCP <-- "onSnapshot (whole collections)\nsetDoc/updateDoc/deleteDoc/batch" --> FS
  Utils <-- "onSnapshot(counts)" --> FS
  TCP --> Auth
  FS --- Rules
  Board -. "TaskToolbar: OAuth popup + fetch" .-> Sheets
  Browser -. CSS/fonts .-> Fonts
```

## 2. Frontend architecture [Verified]

- **Routing:** `BrowserRouter` with 6 routes and a catch-all redirect (App.tsx:17-39). Routes are not individually protected; `AuthGate` wraps all of them. `/team` self-redirects if not admin (Team.tsx:17). `/scope` is routed but nothing links to it (grep finds only App.tsx:26): an orphan.
- **State management:** one React Context, `TaskContext`, exposes ~70 fields/functions (TaskContext.tsx:31-112). It mixes five concerns: (1) authentication and role profile, (2) admin/designer management, (3) Firestore data subscriptions and mutations, (4) derived data (filtering, managers list), (5) transient UI state (drawer, modals, scroll refs, filters, view mode).
- **Hooks outside the context:** `useCounts`/`usePointEntries` (utils/counts.ts) open their *own* Firestore listener on `counts` per caller.
- **Layout:** `Layout` + `Header` for Board/Dashboard/Scope; `Categories`, `Team`, `DailyLog` re-implement the same shell inline (`flex flex-col h-screen ... <Header/>`).
- **Styling:** Tailwind with a small token set (tailwind.config.js:9-23), heavily mixed with raw `slate-*`/`gray-*` classes.

## 3. Backend architecture [Verified]

There is **no backend code**. All logic (permission checks, rework counting, rename cascades, seeding defaults, points) runs in the browser. Firestore security rules (firestore.rules, 41 lines) are the only server-enforced layer, and they check only "signed in" for day-to-day data (see Security Audit).

## 4. Data flow

1. **Sign-in:** `onAuthStateChanged` sets `googleUser` (TaskContext.tsx:124-127). Once `googleUid` exists, the provider starts listeners on `admins`, `designers`, `users/{uid}`, `users`, `scopes`, `creativeTypes`, `settings/lists`, `tasks`, `brands`, `quotas` (lines 133-138, 155-159, 179-182, 275-281, 318-335).
2. **Role resolution:** `isAdmin` = email matches the super admin or an `admins` doc, and email is verified (lines 139-141). Otherwise the user's saved `users/{uid}` profile decides Designer vs Manager (lines 163-171).
3. **Read path:** every snapshot replaces a React state array holding the *entire* collection. Date/status/search filtering is done client-side (`filteredTasks`, lines 463-475).
4. **Write path:** `setDoc`/`updateDoc` are fired without awaiting; the success toast appears immediately and an error toast appears later if the rules reject (addTask 336-342, updateTask 345-362, deleteTask 373-382). `updateTask` diffs against the local copy and writes only changed fields (good for concurrent edits). Rework count uses server-side `increment(1)`; comments use `arrayUnion` (good).
5. **Derived metrics:** hours/"points" = typed counts (`counts` collection) + one count per task in *Pending Approval/Approved* (on the day it first reached review) + rework counts, multiplied by a hardcoded rate card (utils/points.ts:8-20). Dashboard, board toolbar and Daily Log each recompute this on the client.

## 5. Integrations [Verified]
- Firebase Auth/Firestore (core).
- Google Sheets API: creates a sheet in the user's Drive with dropdown validation, then the user exports CSV and re-imports (TaskToolbar.tsx:24-106). It re-authenticates with a popup that requests the `drive.file` scope (lines 27-29). Requires the Sheets API to be enabled on the GCP project (comment line 23): **[Not verified]**.
- Google Fonts CDN (index.html:7-14).

## 6. Error handling, logging, caching
- **Error handling:** Firestore errors are shown as raw `toast.error('Firestore: ' + message)`; there is **no React error boundary** (grep: 0 matches), so a render exception blanks the app.
- **Logging/monitoring:** none (no `console.*` calls found; no Sentry or analytics).
- **Caching:** Firestore SDK default in-memory cache only. No persistence enabled; no service worker.

## 7. Findings: coupling, duplication, dead code

| # | Finding | Evidence | Impact |
|---|---|---|---|
| A1 | God-context: any change re-renders every consumer; hard to test or split | TaskContext.tsx:477-555 (value memo with ~60 deps) | Scalability, maintainability |
| A2 | `memo(TaskCard)` is defeated because the card consumes the context | TaskCard.tsx:14 | Wasted renders on every snapshot |
| A3 | Duplicate Firestore listeners on `counts` (Toolbar + Grid on the Board; Dashboard; DailyLog) | utils/counts.ts:14-19; TaskGrid.tsx:15, TaskToolbar.tsx:16, Dashboard.tsx:43, DailyLog.tsx:13 | Extra read cost, extra memory |
| A4 | Business rules hardcoded in client: rate card, 7 h target, Statics/Reels quota keys | utils/points.ts:3-26; ScopeTrackingTab.tsx:31-35 | Changing rules needs a code deploy; types added in Categories have no weight (Daily Log shows "Tasks without a type") |
| A5 | Config lives in two places: creative types in Firestore (editable) vs rate-card names in code (must match by normalised string) | points.ts:35-37 | Silent mismatch |
| A6 | Positional indexes persisted in data: `counts.k` is an index into `TASK_TYPES` | points.ts:18, 33 (comment "added last so rows saved earlier keep their place") | Reordering the array corrupts history |
| A7 | Entities referenced by *name*, not id (brand, scope, creativeType, assignedBy) | types/index.ts:34-35; TaskContext.tsx:390-418 | Rename needs multi-doc cascade; delete leaves dangling refs |
| A8 | Copy-pasted UI: three category sections, inline add-task form vs `AddTaskModal`, three identical "Cancel creating this task?" confirms | Categories.tsx:67-277; TaskColumn.tsx vs AddTaskModal.tsx | Drift risk |
| A9 | `services/mockData.ts` is not mock data; it is live fallback config and the week helper | mockData.ts; imported by TaskContext.tsx:4, TaskGrid.tsx:3, Dashboard.tsx:12 | Misleading name |
| A10 | Dead/unused: `isLoading`/`isSyncing` constants (TaskContext.tsx:269-270), `Task.link`, `BrandQuota.delivered`/`assignedDesigner`, `deleted` flags on four types, `reworkKind` alias, `Comment.authorAvatar`, `_reference/` folder | grep | Noise |
| A11 | Circular dependencies | **[Not verified]**: no tooling run; none noticed by reading | n/a |
| A12 | Seeding logic in the client, run by *any* signed-in user for scopes/types, by admins for designers | TaskContext.tsx:148-154, 283-292 | First-run race can double-seed |

## 8. Scalability assessment
- **Reads:** each client downloads and live-subscribes to *all* tasks, ever (TaskContext.tsx:320) plus all `counts`. Cost and memory grow linearly with history and with the number of open tabs/users; there is no date-bounded query, pagination, or archival. At the current scale (9 designers; the code comment says counts are "small") this is probably fine **[Inferred]**; it degrades over months/years of tasks.
- **Writes:** per-document, low contention. Brand rename is a multi-batch cascade across all matching tasks (non-atomic across batches of 400, lines 408-414).
- **Compute:** dashboard stats are recomputed with many full-array filters per designer (Dashboard.tsx:125-177); fine at hundreds/low thousands of tasks, not measured.
- **Org scale:** hardcoded admin email, hardcoded rate card, single Firebase project for everything, no multi-team/tenant concept.

**Verdict:** adequate for one small internal team; not architected for multiple teams, larger history, or untrusted users.

## 9. Recommended target architecture (recommendation, not implemented)
1. Keep Firebase, but add a thin trusted layer (Cloud Functions or Firestore rules with role claims) for role assignment, approvals, and cascades.
2. Move roles to **custom claims or a server-owned `members/{uid}` doc** that users cannot write; rules read it.
3. Split `TaskContext` into AuthContext, DataContext(s) per collection, and a small UI-state store; share one `counts` subscription.
4. Query tasks by date window (e.g. current month ± open work); archive old tasks.
5. Reference entities by id; denormalise display names only.
6. Move the rate card to Firestore (versioned) and compute hours server-side or via a shared module with tests.
