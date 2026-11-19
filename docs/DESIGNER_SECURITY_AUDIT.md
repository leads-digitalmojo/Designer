# Designer: Security Audit

Commit `a1f1946`, audited 2026-11-19. Static review plus `npm audit` and a git-history scan. **No live system was probed or exploited.** The deployed Firebase project (rules actually published, enabled sign-in providers, authorised domains, API-key restrictions, App Check) was not accessible, so anything depending on it is **[Not verified]**. The firestore.rules in the repo are assumed to equal what is deployed; this is unconfirmed.

Secret values are deliberately truncated in this report.

## 1. Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | (SEC-01 becomes Critical if the app holds sensitive data and is publicly reachable; see note) |
| High | 3 | SEC-01, SEC-02, SEC-03 |
| Medium | 5 | SEC-04 to SEC-08 |
| Low | 4 | SEC-09 to SEC-12 |
| Informational | 4 | SEC-13 to SEC-16 |

The root cause of the High findings is a single design decision: **there is no server-side authorization beyond "is signed in"**, and sign-up is open.

## 2. Authentication [Verified]
- Providers: Google popup and email/password (TaskContext.tsx:201-208). Session handling, token refresh, password hashing and reset are delegated to Firebase Auth (appropriate).
- Open self-registration: anyone with the Firebase web config (which ships in the public JS bundle by design) can create an account via the SDK/REST API regardless of the UI. The commented-out company-domain restriction (firestore.rules:16-17) is not active.
- Email verification is *not* required for ordinary access, only for admin powers (TaskContext.tsx:141; firestore.rules:10-15). That admin check is sound: it uses `email_verified`.
- Password policy: min 8 characters enforced only in the UI (Login.tsx:75); Firebase's server-side policy **[Not verified]**.
- Login errors are generic for wrong-password/unknown-user (Login.tsx:34-36) and the reset message does not confirm account existence (line 84). Good.
- Session expiry/logout: `signOut` on logout (TaskContext.tsx:255-259). No idle timeout (Firebase default persistent session).

## 3. Authorization [Verified]
Rules (firestore.rules):
- `admins`, `designers`, `quotas`: read = any signed-in user; write = admin only (lines 20-23). Correct.
- `users/{uid}`: read = any signed-in user; create/update = own uid only (26-29).
- `tasks`, `counts`, `brands`, `scopes`, `creativeTypes`: **read/write = any signed-in user** (32-34).
- `settings/*`: read/write = any signed-in user (37-39).

## 4. Findings

### SEC-01: Open sign-up + "any signed-in user may read and write everything" (High)
- **Where:** firestore.rules:32-34, 37-39; Login.tsx:53,73-77; TaskContext.tsx:204-208.
- **Evidence:** the rule `allow read, write: if signedIn() && coll in ['tasks','counts','brands','scopes','creativeTypes']` has no role, ownership, domain or field condition. Account creation is open.
- **Impact:** any internet user who registers an account can read every task, comment, brand name, and user record, and can modify or delete all tasks, counts and configuration. Data integrity, confidentiality (client/brand work) and availability are at risk.
- **Exploitability:** low effort. Create an account through Firebase Auth with the public config, then call Firestore from the SDK. **Not attempted.** Severity rises to Critical if the data includes confidential client material and the site is publicly reachable **[Not verified: whether Email/Password sign-up is enabled in the Firebase console]**.
- **Fix:** restrict sign-up (disable email/password sign-up, or use an allow-list/blocking function), require `email_verified`, and gate rules on membership in an allow-listed domain or `members/{uid}` doc. Enable App Check.

### SEC-02: Role (Designer vs Manager) is self-asserted and enforced only in the UI (High)
- **Where:** Login.tsx:123-176 (role picker); TaskContext.tsx:163-175, 220-225; Header.tsx:180; TaskDrawer.tsx:70-82, 253-262; Categories.tsx:14; TaskColumn.tsx:58; firestore.rules:26-34.
- **Evidence:** the role comes from `users/{uid}`, which the user writes themselves; no rule distinguishes managers from designers. Button disabling is cosmetic.
- **Impact:** any signed-in user can approve their own work, send work back, delete tasks, rewrite another designer's Daily Log counts, edit brands/types/scopes, or pose as any designer. The performance dashboard (used to assess people) is therefore tamperable.
- **Exploitability:** trivial (click "Switch role", or call Firestore directly). **Fix:** server-owned role data (custom claims or a rules-protected `members` doc), status-transition rules (`designerId == owner`, allowed transitions), deny client writes to `counts` for other designers, move approvals to a trusted function.

### SEC-03: No data validation or integrity checks in rules (High)
- **Where:** firestore.rules (no `request.resource.data` conditions anywhere); counts.ts:22-26; TaskContext.tsx:442.
- **Evidence:** documents are accepted with any shape/size. Comment `author` and `Task.assignedBy` are client strings, so authorship can be spoofed; `counts` docs can name any designer/date.
- **Impact:** corrupt or malicious data can break dashboards (casts such as `d.data() as Task` are unchecked, 9 sites in TaskContext.tsx), inflate points, or impersonate colleagues in comments. Combined with SEC-01 it allows undetectable tampering. No audit log exists to detect it.
- **Fix:** validate type/enum/length in rules; derive author from `request.auth`; add an append-only activity log.

### SEC-04: User directory and admin list readable by all signed-in users (Medium)
- **Where:** firestore.rules:20, 26-28; TaskContext.tsx:179-182, 186.
- **Evidence:** `users` holds name, email, kind, `isAdmin`; `admins` holds emails and who added them. Both are readable by any account (including a stranger's, per SEC-01).
- **Impact:** harvest of employee emails and admin identities. Also reveals the main admin's identity, hardcoded in the bundle (constants/admin.ts:2).
- **Fix:** restrict reads to members; store minimal public profile.

### SEC-05: Firebase config and an `.env` file committed in git history (Medium)
- **Where:** commit `55b4273` ("fire") added `.env`; the same Web API key (`AIzaSyBQ…E5XA`, truncated) appears in `.env` and hardcoded in `src/services/firebase.ts` across commits `77d8d64`, `c7fdafd`, `b7002d7`, `6c2f64a`; `.env` was later added to `.gitignore` (a1f1946) but history still has it.
- **Evidence:** `git log --all -S"AIza"`; `.env` is not tracked at HEAD, only in history.
- **Impact:** Firebase web API keys are public identifiers by design and not credentials, so this alone is not a breach. It does mean the project id/key are discoverable in the repo, and any other values placed in that `.env` historically (I saw only the six `VITE_FIREBASE_*` lines in the diff) are permanent in history. Danger is higher if the key is unrestricted.
- **Fix:** restrict the key (HTTP referrers, API scope) in Google Cloud; enable App Check; no history rewrite needed unless other secrets existed. Check whether the repo is public **[Not verified]**.

### SEC-06: Vulnerable dependencies (Medium)
`npm audit` (run on a clean install of the lockfile): **24 findings: 0 critical, 18 high, 5 moderate, 1 low.**
- Direct dependencies flagged: `vite` (installed 7.3.0, range 7.0.0-7.3.6: dev-server issues, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-fx2h-pf6j-xcff; affects the dev server, not the production bundle), `react-router-dom` (installed 7.10.1, advisory range up to 7.11.0), `postcss` (8.5.6, build-time), `firebase`.
- Transitive highs include `rollup` 4.53.3, `picomatch`, `minimatch`, `brace-expansion`, `nanoid`, `js-yaml`, `flatted`, `zod`, `@grpc/grpc-js` 1.9.16 (advisory range <=1.13.5).
- **Needs triage:** the `firebase` / `@firebase/firestore` advisories have odd version ranges and npm suggests "fix: firebase@9.14.0", which would be a downgrade from the installed 13.1.0 / firestore 4.19.0; treat as probable false positive until checked against the advisory text. I did not verify exploitability of any finding in this app's context.
- Most flagged packages are build/dev tooling; runtime-relevant are `react-router`, `@grpc/grpc-js` (used by Firebase in Node, browsers use fetch/WebChannel) and `firebase`. Run `npm audit fix` in an approved change, not now.
- No suspicious install scripts were run; I used `--ignore-scripts`. `package.json` has no `scripts` beyond dev/build/lint/preview. Unused dependency: `lucide-react` (no imports found; icons use Material Symbols).

### SEC-07: First-run seeding performed by any signed-in user (Medium)
- **Where:** TaskContext.tsx:283-292 (scopes/types, any user), 148-154 (designers, admins), firestore.rules:37-39.
- **Impact:** a user can write the `settings/lists` flag or pre-empt seeding; two first users can double-seed duplicate scopes/types (random ids). Integrity rather than confidentiality.
- **Fix:** seed with a script or admin-only action; use deterministic ids.

### SEC-08: Hard deletes with no recovery trail (Medium)
- **Where:** TaskContext.tsx:373-382, 388, 428-430; rules allow any signed-in delete. Backups are documentation only (scripts/BACKUPS.md; **[Not verified]** whether configured).
- **Fix:** soft delete (`deleted` fields already exist in types), restrict delete to managers/admins, verify backups.

### SEC-09: No security headers or CSP (Low)
- firebase.json and vercel.json define only SPA rewrites; no CSP, X-Frame-Options/frame-ancestors, Referrer-Policy, HSTS config. Clickjacking and weaker XSS containment. **Fix:** add headers on the chosen host.

### SEC-10: Weak client ID generation (Low)
- `Math.random().toString(36).slice(2, 11)` for task/comment/brand ids (TaskContext.tsx:7). Not cryptographic, and `setDoc` on a collision would overwrite an existing doc. Probability small at this scale. **Fix:** `crypto.randomUUID()` or Firestore auto-ids.

### SEC-11: Re-authentication popup requests Drive scope (Low)
- TaskToolbar.tsx:27-29 calls `signInWithPopup` again with `drive.file`. If the user picks a different Google account, the app session switches to it. The token is held in memory only. Acceptable but surprising; consider a separate flow.

### SEC-12: `updateQuota` guards admin client-side while `deleteQuota` has no guard (Low)
- TaskContext.tsx:433, 439. Rules do protect `quotas` (admin write), so impact is only the missing UI check.

### Informational
- **SEC-13: XSS.** No `dangerouslySetInnerHTML`, `innerHTML` or `eval` in source (grep). Task descriptions are linkified only for `https?://` substrings with `rel="noreferrer"` (TaskCard.tsx:141-143, TaskDrawer.tsx:213-218); `javascript:` URLs cannot be produced. Avatar `background-image` URLs come from fields currently always null.
- **SEC-14: SQL injection / CSRF / SSRF / file upload:** not applicable (no SQL, no server endpoints, no uploads). The only outbound fetches go to Google's Sheets API from the browser.
- **SEC-15: CORS:** not applicable (no own API).
- **SEC-16: IDOR:** equivalent exposure is covered by SEC-01/SEC-02 (document ids are guessable-irrelevant because rules grant collection-wide access).

## 5. Secrets summary
- Hardcoded credentials in current tree: **none found** (`.env.example` has empty values).
- Secrets in history: Firebase web config only, see SEC-05. No private keys, service accounts or tokens found by pattern search (`AIza`, `BEGIN PRIVATE`, `secret`).
- Secrets in the browser bundle: Firebase web config (expected for Firebase) and the super-admin email.

## 6. OWASP Top 10 (2021) mapping
A01 Broken Access Control: **fail** (SEC-01/02/04). A02 Cryptographic failures: n/a (delegated). A03 Injection: no findings. A04 Insecure design: **fail** (trust model). A05 Security misconfiguration: headers, open sign-up (SEC-01, 09). A06 Vulnerable components: SEC-06. A07 Identification & auth failures: open registration, unverified emails allowed. A08 Data integrity: SEC-03, 07. A09 Logging/monitoring: none. A10 SSRF: n/a.

## 7. Positive controls
Rules deny unauthenticated access to everything; admin management is correctly restricted and requires a verified email; admin writes to quotas are server-enforced; `.env` is now ignored; no unsafe HTML sinks; sensible auth error handling.
