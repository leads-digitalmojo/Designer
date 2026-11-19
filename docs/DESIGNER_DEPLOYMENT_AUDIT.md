# Designer: Deployment & DevOps Audit

Commit `a1f1946`, audited 2026-11-19. Repo files only. No deployment, console or GitHub setting was accessed or changed. Anything about the live environment is **[Not verified]**.

## 1. Hosting configuration found
| File | Purpose | Notes |
|---|---|---|
| `firebase.json` | Firebase Hosting (`public: dist`, SPA rewrite `** → /index.html`) and Firestore rules | No `headers` block (no CSP/HSTS/etc.), no cache-control rules |
| `.firebaserc` | default project `designer-sheet` | One project only: no dev/staging/prod separation |
| `vercel.json` | SPA rewrite for Vercel | Suggests Vercel hosting was used or tried (commit `6990475` "vercel.json") |
| `public/.htaccess` | Apache rewrite to index.html | Third host target (shared hosting) |

**Gap:** three hosting configs and no documentation saying which is production. Divergence risk (different headers/caching) and confusion during incidents.

## 2. CI/CD
- **None.** No `.github/` directory, no workflows, no pre-commit hooks, no `husky`, no deploy scripts in package.json.
- Consequence: nothing prevents a red build reaching `main`. This has already happened: `npm run build` fails at `a1f1946` (TS6133, TaskToolbar.tsx:11).
- Firestore rules deployment is manual (`firebase deploy --only firestore:rules`) and not scripted or checked, so **repo rules and deployed rules can drift** [Not verified which are live].

## 3. Build and environment configuration
- Build: `tsc -b && vite build` → `dist/` (git-ignored). **Currently failing**; see Code Quality audit.
- Required env vars (all `VITE_*`, embedded into the public bundle): `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` (.env.example). These are not secret, but missing values fail silently at runtime (src/firebase.ts has no validation).
- `.env*` ignored except `.env.example` (.gitignore:26-29). Historic `.env` is in git history (Security SEC-05).
- No Node version pin (`engines`, `.nvmrc`); Vite 7 and ESLint 9 need a modern Node. Browserslist data is 11 months old (build warning).
- No `firestore.indexes.json`, no `storage.rules` (storage is not used).

## 4. Required console-side configuration (cannot be verified from the repo)
Firebase Auth providers enabled (Google, Email/Password) and **authorised domains** list; Google Sheets API enabled on the GCP project for the template feature; API key restrictions; App Check; Blaze plan if backups are used; billing alerts on Firestore reads.

## 5. Domain, SSL
Handled by the host (Firebase Hosting/Vercel provide managed TLS). No custom domain configuration in the repo. HSTS and other headers are not configured **(add at host level)**.

## 6. Logging and monitoring
None: no error tracking (Sentry/Crashlytics), no analytics, no uptime check, no Firestore usage alerting, no `console` logging. Render errors would blank the page with nothing reported (no error boundary). Failures to reach Firestore appear only as toasts to the user.

## 7. Backup and recovery
- Documented in `scripts/BACKUPS.md` and `scripts/backup-firestore.sh`: manual `gcloud firestore export` to a bucket; a Cloud Scheduler recipe for daily 02:00 IST exports with 30-day lifecycle. The doc is a to-do list ("Do this once"), so whether it is in place is **[Not verified]**.
- Restore path documented (`gcloud firestore import`), but never rehearsed in the repo; import **replaces** data.
- Firebase Auth user data is not covered by Firestore exports.
- No RPO/RTO stated.

## 8. Rollback
- Frontend: rely on host features (Vercel instant rollback / Firebase Hosting release history). Not documented.
- Rules: no versioning besides git; no staged rollout.
- Data: only via the backup restore described above.

## 9. Deployment procedure
Not documented. README has no deploy section; PRESENTATION.md is a case study. Implicit procedure: `npm run build` then `firebase deploy` or push to a Vercel-connected repo.

## 10. Risks and operational gaps (ranked)
1. Build is red; no CI to notice. (High)
2. Single Firebase project for all environments: any testing hits production data. (High)
3. Rules deployment is manual and unverified. (High, because rules are the security boundary)
4. Backups unverified; hard deletes are allowed to any user. (High)
5. No monitoring or alerting. (Medium)
6. Three hosting configs; no headers. (Medium)
7. No Node/tooling pin; known dependency vulnerabilities not tracked. (Medium)
8. No documented runbook (deploy, rollback, restore, adding admins in an emergency). (Medium)

## 11. Recommendations (not implemented)
GitHub Actions: install → `tsc -b` → lint → tests → build → (on main) deploy to Firebase Hosting with a service-account secret; separate `staging` and `prod` Firebase projects via `.firebaserc` aliases; deploy rules in the same pipeline after emulator tests; add headers in `firebase.json`; enable scheduled backups and rehearse a restore; add Sentry; write `docs/RUNBOOK.md`; pin Node via `.nvmrc`/`engines`; enable Dependabot.
