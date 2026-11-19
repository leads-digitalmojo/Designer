# Designer: Database Audit

Commit `a1f1946`, audited 2026-11-19. The database is **Cloud Firestore** (schemaless). There are no migration files, indexes file or emulator tests in the repo, so the schema below is **reconstructed from code** (`src/types/index.ts` and write sites in `TaskContext.tsx`, `counts.ts`). The live database was not inspected. Nothing was modified.

## 1. Collections

| Collection | Doc id | Key fields | Written by | Rules (firestore.rules) |
|---|---|---|---|---|
| `tasks` | random 9-char base36 (TaskContext.tsx:7,337) | title, description, link (unused, ""), status, date `YYYY-MM-DD`, designerId, brand, creativeType, scope (names), assignedBy (name), priority, reworkCount, reworkedAt, doneAt, comments[], createdAt, updatedAt | any signed-in user | read/write any signed-in |
| `counts` | `${designerId}_${date}_${k}` (counts.ts:23) | designerId, date, k (index in rate card), count | Daily Log, any user | read/write any signed-in |
| `brands` | random | id, name, createdAt, updatedAt | any signed-in | read/write any signed-in |
| `scopes` | random | id, name, createdAt | any signed-in | same |
| `creativeTypes` | random | id, name, createdAt | any signed-in | same |
| `quotas` | `${slug(brand)}_${slug(scope)}` (TaskContext.tsx:435) | id, brandId (**a brand name**), scopeId (**a scope name**), targets{Statics,Reels} | admin (client check + rules) | write admin only |
| `designers` | `n1`,`sh1`... seed ids or `d_<slug>_<4>` | id, name, active, order, createdAt | admin | write admin only |
| `admins` | lower-cased email | email, addedBy, addedAt | admin | write admin only |
| `users` | auth uid | name, email, kind, designerId, isAdmin, updatedAt | the user themselves | create/update own uid only |
| `settings/lists` | fixed | seededAt | any signed-in user | read/write any signed-in |

There are no subcollections and no triggers, functions or stored procedures.

## 2. Relationships (all application-level, none enforced)
- `tasks.designerId` → `designers.id` (by id; good).
- `tasks.brand`, `tasks.scope`, `tasks.creativeType`, `tasks.assignedBy` → by **display name string**.
- `quotas.brandId/scopeId` hold **names**, despite the field names (types/index.ts:34-35 comment admits it).
- `counts.designerId` → designers by id; `counts.k` → **array position** in a hardcoded rate card (points.ts:8-20).
- `users.designerId` → designers; nothing prevents two users claiming one designer.

## 3. Integrity assessment

| Concern | Finding | Evidence |
|---|---|---|
| Normalisation | Denormalised by design (NoSQL), but references by *name* rather than id are fragile | above |
| Rename cascade | Renaming a brand rewrites every matching task and re-keys quotas in batches of 400; batches are not atomic with each other, and the in-memory `tasks`/`quotas` used to build the list may be stale | TaskContext.tsx:390-418 |
| Delete cascade | Deleting a brand/type/scope leaves tasks/quotas pointing at a non-existent entity | TaskContext.tsx:388, 428-430 |
| Positional keys | `counts.k` ties history to array order; reordering/inserting in `TASK_TYPES` silently re-labels past data | points.ts:18, 33 |
| Constraints | No uniqueness besides client-side name checks (case-insensitive) which race under concurrency | TaskContext.tsx:243, 395, 423 |
| Validation | No type/enum/length validation in rules; documents read with unchecked casts (9× `data() as ...`) | firestore.rules; TaskContext.tsx |
| Concurrent edits | Good: field-level patch in `updateTask` (lines 353-361), `arrayUnion` for comments, `increment` for rework count | TaskContext.tsx |
| Id collisions | Non-cryptographic random ids with `setDoc` (overwrite) | TaskContext.tsx:7, 339 |
| Doc growth | Comments are an unbounded array inside the task doc (1 MiB doc limit); unlikely to be hit | TaskContext.tsx:444 |
| Soft delete | Fields `deleted?` exist in types but are never written; deletes are permanent | types/index.ts:7,14,21,43,85 |
| Seeding races | First-run seeding of scopes/types by any client; two simultaneous first users can create duplicates | TaskContext.tsx:283-292 |
| Time | Dates are local-time strings (`format(new Date(), 'yyyy-MM-dd')`); ISO timestamps for audit fields. Correct for one timezone; behaviour for users in another timezone is untested | many |

## 4. Query patterns and efficiency [Verified in code; not measured]
- Every collection is read **entirely** and listened to continuously (`onSnapshot(collection)`): tasks (TaskContext.tsx:320), counts (counts.ts:16), brands, quotas, users, admins, designers, scopes, types. No `where`, `orderBy`, `limit` or pagination anywhere.
- `counts` has multiple simultaneous listeners (see Architecture A3), each billed separately.
- Consequence: reads per session and memory scale with total history; each change to a task is pushed to every connected client (expected for real-time, but amplified by whole-collection listeners).
- No composite indexes are needed with the current access pattern; a move to date-windowed queries would need a `firestore.indexes.json` (none exists).

## 5. Security of data (see Security Audit)
Any signed-in account can read all collections including `users` emails (SEC-04) and write all operational data (SEC-01/02). `designers`, `admins`, `quotas` writes are admin-only (correct).

## 6. Migrations and backups
- No migrations; defaults are seeded at runtime by the client. Schema changes happen by convention in code (e.g. comment "added last so rows saved earlier keep their place").
- Backups: `scripts/backup-firestore.sh` + `scripts/BACKUPS.md` (manual Firestore export; scheduled export requires Blaze plan, bucket, IAM, Cloud Scheduler). **[Not verified]** that any of it is set up. The restore example is `gcloud firestore import`, which replaces data.
- No point-in-time recovery or Firestore delete protection mentioned **[Not verified]**.

## 7. Verdict
Adequate for a small internal tool where all users are trusted. Not reliable as a system of record under the current rules: integrity depends on every client behaving, references are name-based, history depends on array order, and recovery from accidental or malicious deletion relies on a backup process that is documented but unconfirmed.

## 8. Recommendations (not implemented)
1. Add rules validation (field types/enums/lengths) and ownership/transition rules.
2. Introduce stable ids for brand/scope/type and store ids on tasks; keep names for display.
3. Replace `counts.k` with a type id; version the rate card.
4. Soft-delete + `deletedBy/At`; append-only activity log.
5. Date-windowed task queries and an archive collection; add `firestore.indexes.json`.
6. Verify scheduled backups; test a restore into a scratch project.
7. Add rules unit tests with the Firebase emulator.
