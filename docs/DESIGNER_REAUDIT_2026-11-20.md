# Designer: Full Re-Audit (2026-11-20)

**Scope:** the whole project at commit `d29325b` (`main`, in sync with `origin/main`), after the fixes made since the first audit at `a1f1946`. Audit only: no application code was changed while writing this document. Labels as before: **Verified** (read in source or produced by a command I ran), **Inferred** (reasoned, not executed), **Not verified** (needs the live Firebase console, a device, or assistive technology).

**Coverage:** every tracked file was read or searched. This pass also read the files I only skimmed last time (Modal, AddDesignerModal, BrandSelect, ScopeToggle, TaskFilterPanel, the lower parts of Dashboard, TaskDrawer, TaskToolbar, TaskColumn). Large JSX regions were scanned for behaviour (permissions, handlers, validation, accessibility), not read for every style class.

---

## 1. Result in one paragraph

The app is more solid than at the first audit: the build is green, there is a rules-tested access gate, the duplicate-task bug is fixed, and the live site matches the repo. But the biggest security weakness was **reopened by the Gmail decision**: any confirmed Gmail account in the world can now read and write all data, and roles are still enforced only in the browser. It remains a pilot-grade internal tool, not production-grade.

## 2. Verified state today

| Check | Result |
|---|---|
| Typecheck (`tsc -b`) | Pass |
| Lint (`eslint .`) | Pass (0 problems) |
| Build (`npm run build`) | Pass: 789 modules, JS 1,134.76 kB (339.03 kB gzip), CSS 52.08 kB; unchanged size class |
| Tests (`npm test`) | Pass: 7 board tests + 14 Firestore rules tests (emulator, needs Java) |
| Git | Clean; local `main` = `origin/main`; no `.env` tracked (only `.env.example`) |
| Live site | Serves `index-DmJtImeT.js`, identical to the local build of `d29325b` |
| Live cache headers | `/`, `/index.html`, `/dashboard`: `no-cache`; `/assets/*`: 1-year immutable |
| Live security headers | Only HSTS (host default). **No CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy** |
| Signed-out database read | 403 |
| `npm audit` (all) | 36: 18 high, 17 moderate, 1 low, 0 critical (rises from 24 because of dev tools `firebase-tools`, `vitest`, `@firebase/rules-unit-testing`) |
| `npm audit --omit=dev` (what ships) | 6, all high, all in `firebase`/`@firebase/firestore`/`@grpc/grpc-js` and `react-router`/`react-router-dom` |

## 3. What changed since the first audit

| First-audit finding | Status now |
|---|---|
| F-01 build failing (unused import) | **Fixed** (`45bf740`) |
| SEC-01 open sign-up + collection-wide access | **Partly fixed, then reopened.** Gated to verified `@digitalmojo.in` (`45bf740`), then widened to all verified `@gmail.com` (`c201577`). See N-1 |
| SEC-02 role self-asserted, UI-only | **Not fixed** |
| SEC-03 no data validation | **Not fixed** |
| SEC-04 users/admins readable | **Not fixed**, and worse (N-1) |
| SEC-05 config + `.env` in git history | Unchanged (history not rewritten; key is a public Firebase identifier) |
| SEC-06 dependency vulnerabilities | **Not fixed** (see §6) |
| SEC-09 no security headers | **Not fixed** (only cache headers added) |
| Duplicate/pending tasks on old days (user-reported) | **Fixed** (`b3024b9`, `d29325b`), tested |
| 0 tests, no CI | Tests added (21); **still no CI** |
| Deployment: stale `index.html` caching | **Fixed** (`firebase.json` headers; verified live) |
| F-02 no mobile navigation | **Not fixed** |
| F-03 no non-drag reschedule | **Not fixed** |
| F-04..F-10, A1..A12, Q1..Q12 | Not touched, still apply |
| P0-3 backups / live rules | Rules deployed (CLI reported "released rules"); **backups still unverified** |

## 4. New and re-assessed findings

### N-1: Gmail allow-list makes the access gate nearly meaningless (High, introduced 2026-11-20, accepted by the owner)
- **Where:** `firestore.rules:10` (`.*@(digitalmojo[.]in|gmail[.]com)`), `src/constants/admin.ts` (`COMPANY_DOMAINS`).
- **Evidence:** any person can create a Gmail account and sign in with Google (always `email_verified`). The rules then grant read/write on tasks, counts, brands, scopes, creativeTypes, settings and read on users/admins/designers/quotas (firestore.rules:20-39).
- **Impact:** same as first-audit SEC-01 for anyone with a Gmail address: read all client/task/comment data, edit or delete everything, impersonate designers, harvest staff emails from `users`. Test coverage (`tests/firestore.rules.test.ts`) proves Gmail is *accepted*, i.e. the exposure is by design.
- **Exploitability:** trivial; no special knowledge beyond the public site. Not attempted.
- **Recommended fix:** allow `@digitalmojo.in` freely, and Gmail only for emails listed in an admin-managed allow-list (`members/{email}` docs checked in the rules). Alternative: give Gmail users Google Workspace accounts.

### N-2: Roles remain client-side only (High, carried over from SEC-02)
Still true at `TaskDrawer.tsx` (status buttons gated by `role`, not ownership), `Categories.tsx:14`, `TaskColumn.tsx:58`, and the self-selected role at `Login.tsx:123-176`. Combined with N-1, an outsider can approve work, delete tasks, or rewrite another designer's counts. **New detail:** a Designer can reassign their own task to any other designer from the drawer (`TaskDrawer.tsx:344-352` enabled when the task is theirs), with no manager approval and no server rule.

### N-3: Runtime dependency advisories (Medium; assessed, mostly not reachable)
Six high findings ship in the bundle. My assessment from the advisory text (**Inferred**, not tested):
- **react-router / react-router-dom 7.10.1** (installed; ~14 advisories): the large majority concern server rendering, React Server Components, framework-mode manifest/single-fetch endpoints, or `turbo-stream`. This app uses declarative `BrowserRouter` only (App.tsx:17), no SSR, so those paths are not present. The open-redirect advisories (`<Link>`/`useNavigate`) are the ones that could apply, but all navigation targets in the code are hardcoded (`navigate('/')`, `navigate('/dashboard', {state})`), so exploitability looks low. Still, 7.10.1 is in the affected range; upgrading to a fixed 7.18+ is cheap.
- **@grpc/grpc-js 1.9.16 / @firebase/firestore / firebase:** the two grpc advisories are about the gRPC *server* (auth-context and error-message leakage); the browser SDK does not run a gRPC server. Likely not reachable. Earlier "downgrade to firebase@9.14.0" suggestion from npm is wrong for this project; update within v13 when a fixed release exists.
- Dev-tool advisories (vite dev server, rollup, postcss, firebase-tools, etc.) affect development machines, not users.

### N-4: Only HSTS among security headers on the live site (Low→Medium)
Verified on the live response. Missing CSP, `X-Frame-Options`/`frame-ancestors` (clickjacking of the approval UI), `X-Content-Type-Options`, `Referrer-Policy`. Add them in `firebase.json` (now that a `headers` block exists, it is a few lines).

### N-5: Domain list is duplicated in two places (Informational)
`COMPANY_DOMAINS` (app) and the regex in `firestore.rules` must be kept in step by hand. The test suite guards the rules, not the sync.

### N-6: Dead code after the lockdown (Informational)
The "Confirm your email for admin access" banner (`Header.tsx:166-172`) and `adminNeedsConfirm` can no longer be reached for unverified accounts because `AccessBlocked` intercepts them first.

### N-7: Debug text shown to all users (Low)
`TaskDrawer.tsx:463` renders "Task ID: … | Mode: …" in the drawer footer.

### N-8: Board behaviour trade-off from the duplicate fix (Informational, by design)
Unfinished tasks now show only on today; tasks finished late show only on the day finished (`TaskGrid.tsx`, tested with sample data, **not** against production data). Consequence: when browsing a past week, an unfinished task from that week does not appear on its assigned day; it appears only on today's column (and in the Dashboard pending list). If the visible range does not include today, such tasks appear nowhere on the board. This is what was requested but is worth knowing for audits of "what was assigned on Tuesday".

### N-9: Accessibility re-confirmed by code search (Medium)
`Modal.tsx` and the task drawer have no `role="dialog"`/`aria-modal`, no focus trap, and the Modal has no Escape handler and an unlabeled close button (Modal.tsx:32-37); `grep` finds no `aria-modal`/`role="dialog"` anywhere. `ScopeToggle` and Login's role picker do use radio semantics. Only 22 `aria-*` uses and 10 responsive-prefix classes in the whole source. Not tested with a screen reader.

### N-10: Other small items (Low)
`AddDesignerModal` shows an error toast for non-admins but the modal opens only for admins (fine). `BrandSelect` has Escape and Enter handling but no `aria-expanded`/listbox roles. Task title/description/comments have no length limits (client or rules). CSV import has no size cap.

## 5. Still-open items from the first audit (unchanged; see the earlier documents for evidence)
Architecture: god-context, memo defeated, duplicate `counts` listeners, whole-collection reads, name-based references, positional `counts.k`. Functional: mobile nav, drag-only rescheduling, new types earn 0 hours, rework hours on last date, success toasts before writes succeed, orphan `/scope`, raw designer id in bell list, README stale. Data: no validation, hard deletes, seeding race, backups unverified. DevOps: no CI, single Firebase project for all environments, no monitoring, three hosting configs, no runbook. Performance: single 1.13 MB bundle, font payloads.

## 6. Production-readiness (qualitative; no scores)

| Dimension | First audit | Now |
|---|---|---|
| Build and release hygiene | Not ready | Better: green build, tests exist; **no CI**, manual deploys, one environment |
| Security | Not ready | **Not ready**: gate widened to all Gmail; roles/validation unchanged |
| Data integrity and recovery | Not ready | Not ready (unchanged; backups unverified) |
| Testing | Not ready | Partial: rules + board logic tested; hours maths, dashboard and UI untested |
| Core feature correctness | Good | Good; duplicate-task bug fixed |
| Accessibility and mobile | Not ready | Not ready (unchanged) |
| Performance at current scale | Probably OK | Probably OK (not measured) |
| Deployment of cache behaviour | Weak | Fixed and verified |

**Overall:** still a pilot for a small trusted team. It should not be treated as production for confidential client data while N-1 and N-2 stand.

## 7. Recommended next steps (priority order)
1. **Replace the open Gmail rule with an allow-list** (N-1): `@digitalmojo.in` open, named Gmail addresses only; add rules tests. (M)
2. **Server-enforced roles and ownership** (N-2, SEC-02/03): custom claims or a rules-protected `members` doc; status-transition and ownership rules; designers may not reassign tasks; validate fields. (L)
3. **Security headers** (N-4) and upgrade `react-router-dom` / patch-level dependencies (N-3). (S)
4. **CI**: GitHub Actions running `tsc -b`, `eslint`, `npm test`, build. (S to M)
5. **Verify backups**, rehearse a restore, and add a staging Firebase project. (S to M)
6. **Mobile navigation + date field in the edit form** (F-02/F-03). (M)
7. Accessibility pass on dialogs/drawer/Modal (N-9), remove debug footer and dead banner (N-6/N-7). (S to M)
8. Then the architecture items (context split, bounded queries, id-based references, rate card in data).

Complexity sizes (S/M/L) are rough guesses, not committed estimates.

## 8. What I could not check
Live Firebase console (is email/password sign-up still enabled, authorised domains, API-key restrictions, App Check, the exact published rules text, backup schedule), real-device and screen-reader behaviour, the board fix against your full production dataset, Lighthouse/profiler numbers, GitHub repository visibility, and whether any dependency advisory is exploitable in practice.
