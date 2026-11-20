# Designer: Master Audit Report

**Project:** Designer Task Tracker (DigitalMojo) · **Commit:** `a1f1946` on `main` · **Audit date:** 2026-11-19 · **Type:** audit only, no application code changed.

**Evidence standard:** **Verified** = read in source or output of a command I ran. **Inferred** = reasoned from code but not executed. **Not verified** = needs the live Firebase project, a browser or a device. **Recommendation** = my opinion. No scores are given because I did not measure anything that would justify a number.

> **Update 2026-11-20:** this report describes commit `a1f1946`. Several items have since changed (build fixed, tests added, access gate added then widened to Gmail, duplicate-task bug fixed, cache headers fixed). See [DESIGNER_REAUDIT_2026-11-20.md](DESIGNER_REAUDIT_2026-11-20.md) for the current state.

> Repository note: the prompt cites `github.com/leads-digitalmojo/Designer`; the local checkout's remote is `github.com/mota-abiram/Designer`. I audited the local checkout and did not access GitHub.

Detail documents: [Overview](DESIGNER_PROJECT_OVERVIEW.md) · [Architecture](DESIGNER_ARCHITECTURE_AUDIT.md) · [Functional](DESIGNER_FUNCTIONAL_AUDIT.md) · [UI/UX](DESIGNER_UI_UX_AUDIT.md) · [Security](DESIGNER_SECURITY_AUDIT.md) · [Database](DESIGNER_DATABASE_AUDIT.md) · [Performance](DESIGNER_PERFORMANCE_AUDIT.md) · [Code quality](DESIGNER_CODE_QUALITY_AUDIT.md) · [Deployment](DESIGNER_DEPLOYMENT_AUDIT.md) · [Roadmap](DESIGNER_IMPROVEMENT_ROADMAP.md)

---

## Executive summary

Designer is a compact (~4,700 lines), well-organised React + Firebase single-page app that replaces a design team's Google Sheet. It covers the full workflow (assign, do, submit, approve/rework), a performance dashboard, a monthly hours log driven by a rate card, per-brand scope targets, and admin/team management. The feature set is largely real and wired to Firestore.

Its weakness is the trust model. There is no backend, and the Firestore rules treat every signed-in account as fully trusted, while sign-up is open and the "Designer/Manager" role is chosen by the user. The current commit also does not pass `npm run build`, and there are no tests and no CI.

**Overall condition (my assessment):** a solid internal prototype/pilot, suitable for a small trusted team behind restricted sign-up. **Not ready for general production use** until the P0 and P1 items are addressed.

## Answers to the required questions

1. **What does Designer do?** Lets account managers assign creative tasks to designers by day, lets designers submit them for review, lets managers approve or send back, and measures each designer's output in "productive hours" against a 7 h/day target (rate-card based), plus monthly delivery targets per brand. *Verified (overview §1).*
2. **Technologies?** TypeScript, React 19, Vite 7, React Router 7, Tailwind 3, Framer Motion, date-fns, react-hot-toast; Firebase 13 (Firestore + Auth); Google Sheets API for an import template. *Verified.*
3. **Architecture?** Browser-only SPA talking directly to Firestore, all collections live-subscribed in full, one ~70-member React Context holding auth, data and UI state, Firestore rules as the only server-side logic. See the diagram in the Architecture audit. *Verified.*
4. **Fully functional features?** (Code complete and wired to Firestore; not exercised live.) Sign-in/out and reset; role pick; weekly board; task create/edit/comment/delete; status workflow; carry-forward; filters; dashboard; scope targets; daily log; brands/types/scopes; team admin; dark mode; compact view.
5. **Incomplete?** Notifications (badge only); bulk import (CSV only, no validation, needs Sheets API); drag reschedule (mouse only, no checks); rework-hours attribution; backups (documented only); README's heatmap (absent).
6. **Broken?** `npm run build` (typecheck error, TaskToolbar.tsx:11); mobile navigation (nav hidden below md, Header.tsx:55, *Inferred*); orphan `/scope` page; new creative types earn zero hours (points.ts:37); loading state never shows (`isLoading` constant).
7. **Security vulnerabilities?** Yes. Three High: open sign-up with collection-wide read/write for any signed-in user (SEC-01), self-asserted role enforced only in the UI (SEC-02), no data validation/author integrity (SEC-03). Five Medium (user/admin directory exposure, committed Firebase config in history, 24 npm audit findings, client-side seeding, hard deletes). No critical dependency findings; no injection or XSS sinks found. Severity depends on console settings I could not see.
8. **Is the database reliable?** Not as a system of record yet. Integrity depends on client behaviour: name-based references, positional `counts.k`, no validation, hard deletes, unverified backups. Concurrency handling in updates is good. See Database audit.
9. **Maintainable?** Moderately. Small, typed and readable, with useful comments, but a god-context, duplicated UI, hardcoded business rules, no tests, and a stale README.
10. **Scalable?** For one small team, yes. Beyond that, no: whole-collection listeners grow with history, no pagination, hardcoded roster/admin/rate card, single environment. *Inferred; not load-tested.*
11. **UI/UX production quality?** Good desktop polish and clear copy; below production standard for mobile (no nav), accessibility (few ARIA attributes, hover-only controls, mouse-only drag), error states (raw toasts, no boundary) and data loading. *Static review; not tested in a browser.*
12. **Ready for real users?** A small, trusted pilot: yes, after P0-1 to P0-3. Broader or untrusted use: no.
13. **Ten most important improvements:** (1) fix the build; (2) lock down sign-up and rules; (3) server-owned roles and ownership/validation rules; (4) verify backups and live rules; (5) CI with typecheck/lint/tests/build; (6) tests for the hours maths and rules; (7) mobile nav and a non-drag reschedule; (8) honest write feedback plus error boundary; (9) bound the data reads and split the context; (10) separate staging/prod and add monitoring.
14. **Fix first:** P0-1 (build, trivial), then P0-2 (access control) and P0-3 (backups).
15. **Production readiness:** see below.

## Major findings (verified)

| # | Finding | Evidence |
|---|---|---|
| 1 | Any signed-in user can read/write tasks, counts, brands, scopes, types, settings | firestore.rules:32-39 |
| 2 | Self-registration is open; role is self-selected | Login.tsx:53,123-176; TaskContext.tsx:204,220 |
| 3 | UI-only permission checks | TaskDrawer.tsx:70-82, 253-262; Categories.tsx:14 |
| 4 | Build fails at HEAD | `tsc -b` exit 2; TaskToolbar.tsx:11 |
| 5 | No navigation on small screens | Header.tsx:55 |
| 6 | 0 tests, no CI | repo tree |
| 7 | 24 npm audit findings (18 high; mostly tooling/transitive; some need triage) | `npm audit` |
| 8 | Firebase config + `.env` in git history | commit `55b4273` and later |
| 9 | Whole-collection listeners, duplicate `counts` listeners | TaskContext.tsx:320; counts.ts:14-19 |
| 10 | 1.13 MB single JS bundle | `vite build` |
| 11 | Name-based refs and positional counts risk silent data drift | types/index.ts:34-35; points.ts:18 |
| 12 | README materially out of date | README.md |

## Critical risks
No finding is rated *Critical* on its own evidence. SEC-01 would become Critical if sign-up is publicly enabled in the Firebase console and the data is confidential: **please check that first**. The most likely real-world failure modes are (a) an outsider or colleague altering approvals/hours, (b) an accidental delete with no verified backup, (c) a deploy that fails because the build is red.

## Recommended architecture (recommendation)
Keep React + Firebase. Add server-owned membership/roles (custom claims or protected `members` docs), enforce status transitions and ownership in rules, move cascades and approvals into a small trusted function layer, reference entities by id, store the rate card in versioned data, bound reads by date window, split the context, and run everything through CI with emulator-based rules tests and separate staging/production projects. Details: Architecture §9, Roadmap.

## Production readiness assessment
| Dimension | Assessment (qualitative) |
|---|---|
| Feature completeness for stated purpose | Good |
| Security | **Not ready** |
| Data integrity and recovery | **Not ready** (unverified backups, no validation) |
| Build and release hygiene | **Not ready** (build red, no CI) |
| Testing | **Not ready** (none) |
| Performance at current scale | Probably acceptable [not measured] |
| Accessibility and mobile | **Not ready** |
| Maintainability | Acceptable, with debt |

**Overall: pilot-ready for a small trusted team, not production-ready for broader use.**

## What I could not check
Live Firebase configuration (providers, authorised domains, deployed rules, key restrictions, App Check), actual hosting and its headers, whether backups run, real-device and browser behaviour, accessibility with assistive tech, Lighthouse/profiler numbers, GitHub repository visibility and settings, and whether `npm audit` findings are exploitable in this app. A few large JSX regions were skimmed rather than read line by line (listed in the Overview §7).

## Next steps
1. Review this report and the [Roadmap](DESIGNER_IMPROVEMENT_ROADMAP.md).
2. Confirm in the Firebase console: is email/password sign-up enabled, which domains are authorised, are the deployed rules equal to the repo, are backups running?
3. Approve which items to implement, starting with P0. No fixes have been made.
