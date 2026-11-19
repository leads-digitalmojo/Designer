# Designer: Project Overview

> Audit-only document. No application code was changed.
> **Audited:** local checkout `/Users/emr/Designer`, branch `main`, commit `a1f1946` ("Add Firebase backend, daily log, team page and bulk task import", 2026-11-12). Working tree was clean before the audit.
> **Audit date:** 2026-11-19.
> **Note on repository identity:** the audit prompt names `github.com/leads-digitalmojo/Designer`, but the checkout's `origin` is `https://github.com/mota-abiram/Designer`. I audited the local checkout only and did not access GitHub. Please confirm which repository is canonical.

Labels used throughout: **[Verified]** = read in source or produced by a command I ran. **[Inferred]** = reasoned from code, not executed. **[Not verified]** = could not be checked (needs the live Firebase project, a browser, or a device).

---

## 1. What Designer is

**"Designer Task Tracker"** is a single-page web app that replaces a Google Sheet used by a creative/design team (README.md:1-20, PRESENTATION.md). It is an internal tool for DigitalMojo's design team. Evidence: hardcoded super-admin `abiram@digitalmojo.in` (src/constants/admin.ts:2), a hardcoded roster of nine designers (src/services/mockData.ts:5-15), and agency-style brand/scope/"Social Media | Ads" concepts.

Core problem: account managers assign creative tasks to designers; designers submit them; managers review/approve; the system measures each designer's output in "productive hours" against a 7 h/day target, and tracks per-brand monthly delivery targets.

### Users and roles [Verified in code]
| Role | How it is determined | Capabilities (as enforced in the UI) |
|---|---|---|
| Designer | Self-selected on first login ("Who are you?"), stored in `users/{uid}` | See boards, add tasks, set own Pending tasks to In review |
| Account manager ("Manager") | Self-selected on first login | Assign, edit, delete tasks; set any status incl. Approved/Rework; manage brands/types/scopes |
| Admin | Email equals hardcoded super admin, or is a doc in `admins/{email}`; requires verified email | Everything a manager can, plus Team page, scope targets |

**Important:** the Designer/Manager distinction is chosen by the user and enforced only in the browser (see Security Audit SEC-02).

### Main user journey [Verified]
1. Sign in with Google or email+password (src/pages/Login.tsx).
2. First time only: pick Account manager or Designer (+ which designer) (Login.tsx `RoleSelect`).
3. Board (`/`): weekly day columns per designer; add task, drag to another day, open the drawer to change status, comment, edit.
4. Designer sets task to *In review*; managers see a bell badge, then set *Approved* or *Rework*/*Changes*.
5. Dashboard (`/dashboard`): per-designer and per-manager stats, scope tracking, review queue.
6. Daily Log (`/log`): monthly grid of hours by task type, auto-filled from tasks in review/approved plus typed counts.
7. Onboarding (`/categories`): manage brands, creative types, scopes. Team (`/team`, admin only): manage admins and designers.

## 2. Technology stack [Verified from package.json, lockfile, config]

| Layer | Technology |
|---|---|
| Language | TypeScript 5.9 (strict), ES2022 |
| Frontend | React 19.2, React Router 7.10, Vite 7.3 (installed), Tailwind CSS 3.4, Framer Motion 12, lucide-react (listed; icons are actually Material Symbols from Google Fonts), react-hot-toast, date-fns 4, clsx + tailwind-merge |
| Backend | **None of its own.** Firebase (v13.1.0): Firestore (client SDK, real-time listeners) and Firebase Auth (Google + email/password). Security is Firestore rules only (firestore.rules). |
| 3rd-party APIs | Google Sheets API v4 (bulk-import template, drive.file scope, TaskToolbar.tsx:22-64); Google Fonts |
| Package manager | npm (package-lock.json, 5,280 lines) |
| Hosting config present | `firebase.json` (Hosting + Firestore rules), `vercel.json`, `public/.htaccess` (Apache). Which is production is **[Not verified]**. |
| CI/CD | None (no `.github/`) |
| Tests | None |
| Database schema/migrations | None (schemaless Firestore) |

Source size: about 4,700 lines of TS/TSX under `src/`. Largest files: Dashboard.tsx (700), TaskContext.tsx (569), TaskDrawer.tsx (471).

## 3. Project structure

```
.env.example            template for VITE_FIREBASE_* (6 vars)
firebase.json / .firebaserc   Hosting (dist, SPA rewrite) + rules; project "designer-sheet"
firestore.rules         the only server-side authorization
vercel.json, public/.htaccess  SPA rewrites for two other hosts
scripts/                backup-firestore.sh + BACKUPS.md (manual gcloud export, scheduler recipe)
_reference/             code.html + screen.png design reference (not part of build)
src/
  App.tsx               providers + routes
  firebase.ts           SDK init from import.meta.env
  context/TaskContext.tsx   ~70-field "god context": auth, admin, all data, UI state
  context/ThemeContext.tsx  light/dark
  pages/                Login(+RoleSelect+AuthGate), DesignerBoard, Dashboard, ScopeDashboard(orphan route),
                        DailyLog, Categories, Team
  components/           common/, dashboard/, layout/, task/
  utils/                points.ts (rate card), counts.ts (Firestore `counts`), taskType.ts, cn.ts
  services/mockData.ts  misnamed: live fallback designers, default types/scopes, week helper
  types/index.ts
```

## 4. Application architecture (summary)
Browser SPA talks directly to Firestore; every collection is subscribed in full with `onSnapshot`, all business logic runs in the client, and Firestore rules are the only gate. Full diagram and analysis: [DESIGNER_ARCHITECTURE_AUDIT.md](DESIGNER_ARCHITECTURE_AUDIT.md).

## 5. Feature summary
Detailed per-feature status with evidence is in [DESIGNER_FUNCTIONAL_AUDIT.md](DESIGNER_FUNCTIONAL_AUDIT.md). In short: the board, approval workflow, comments, dashboard stats, daily log, brand/type/scope config, team admin, and CSV bulk import all exist and are wired to Firestore. Major gaps: no real notifications, no mobile navigation, no touch/keyboard way to reschedule, no automated tests, and role enforcement is client-side only.

## 6. Document index
1. [Overview](DESIGNER_PROJECT_OVERVIEW.md) (this file)
2. [Architecture](DESIGNER_ARCHITECTURE_AUDIT.md)
3. [Functional](DESIGNER_FUNCTIONAL_AUDIT.md)
4. [UI/UX](DESIGNER_UI_UX_AUDIT.md)
5. [Security](DESIGNER_SECURITY_AUDIT.md)
6. [Database](DESIGNER_DATABASE_AUDIT.md)
7. [Performance](DESIGNER_PERFORMANCE_AUDIT.md)
8. [Code quality](DESIGNER_CODE_QUALITY_AUDIT.md)
9. [Deployment](DESIGNER_DEPLOYMENT_AUDIT.md)
10. [Roadmap](DESIGNER_IMPROVEMENT_ROADMAP.md)
11. [Master report](DESIGNER_MASTER_AUDIT_REPORT.md)

## 7. Scope and limits of this audit
- **Inspected:** every file tracked by git except `package-lock.json` (checked via `npm audit` only), `_reference/` (listed, not analysed), and the visual details of some large JSX blocks in `Dashboard.tsx` lines ~330-700, `TaskToolbar.tsx` lines ~140-273, `TaskColumn.tsx` lines ~130-263, `TaskDrawer.tsx` lines ~285-471, `TaskFilterPanel.tsx`, `AddDesignerModal.tsx`, `BrandSelect.tsx`, `ScopeToggle.tsx`, `Modal.tsx` (skimmed or searched, not read line by line).
- **Commands run:** `git` inspection; in a throwaway copy under the session scratchpad: `npm ci --ignore-scripts`, `tsc -b`, `eslint .`, `vite build`, `npm run build`, `npm audit`. Nothing was installed or built inside the repo.
- **Not possible:** the live Firebase project (actual rules deployed, Auth providers, authorised domains, API-key restrictions, backups), the deployed site, real-browser/mobile testing, Lighthouse, and GitHub settings. Findings that depend on those are marked **[Not verified]**.
