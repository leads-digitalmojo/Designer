# Designer: Performance Audit

Commit `a1f1946`, audited 2026-11-19. **Only the build output below was measured.** No Lighthouse, profiler, network or Firestore-usage measurements were taken, so everything else is a code-based risk assessment and is labelled [Inferred]. No benchmark numbers are invented.

## 1. Measured: production build
Command run in a throwaway copy (clean `npm ci --ignore-scripts`): `vite build` (Vite 7.3.0).

| Asset | Size | Gzip |
|---|---|---|
| `index-*.js` (single chunk) | **1,132.56 kB** | **338.33 kB** |
| `index-*.css` | 52.08 kB | 9.04 kB |
| `index.html` | 0.92 kB | 0.49 kB |
| Modules transformed | 789 | n/a |
| Build time (this machine) | 2.04 s | n/a |

Vite itself warns that the chunk exceeds 500 kB and suggests code-splitting. There is exactly one JS bundle; every route, the whole Firebase SDK (auth + firestore) and Framer Motion load on first paint. Which dependencies dominate the bundle was **not** analysed (no bundle visualiser was run).

Also measured: `npm run build` **fails** (exit 2) at the `tsc -b` step because of an unused import (TaskToolbar.tsx:11), so the standard build script does not currently produce `dist/`. See Code Quality audit.

## 2. Network and assets [Verified in markup; sizes not measured]
- Google Fonts: Inter (4 weights) + League Spartan (variable 100-900) + Material Symbols Outlined variable font with all axes (index.html:7-14). Three external stylesheet requests and font files from two origins; blocking CSS; `Material Symbols` is a large font loaded to render ~25 icons. `lucide-react` is also a dependency but unused.
- Images: none beyond the Vite favicon and optional Google avatar URLs. No image optimisation concerns.
- No service worker, no HTTP cache headers configured in firebase.json/vercel.json (hosts' defaults apply) **[Not verified]**.

## 3. Data layer performance [Verified pattern; impact Inferred]
1. **Whole-collection listeners** on tasks and counts with no limits (TaskContext.tsx:320; counts.ts:16). Download size, memory, and Firestore read billing grow with total history. A single initial load reads every task ever created.
2. **Duplicate `counts` listeners:** `usePointEntries()` is called in TaskToolbar.tsx:16 and TaskGrid.tsx:15 (both mounted on the Board), plus Dashboard.tsx:43; DailyLog.tsx:13 uses `useCounts()`. Each call opens another listener to the same collection and rebuilds its own derived array.
3. **Sequential bulk import:** one `setDoc` per CSV row in a loop (TaskToolbar.tsx:88-102); no batching. For large imports this creates many round trips and many snapshot-driven re-renders.
4. **Brand rename** loops over all tasks and writes in batches of 400 sequentially (TaskContext.tsx:408-414); fine for hundreds, slower for thousands.

## 4. Rendering performance [Inferred]
- **Monolithic context:** `contextValue` is rebuilt whenever any of ~60 dependencies changes (TaskContext.tsx:477-555). Every consumer re-renders on every snapshot, filter keystroke, drawer toggle or view-mode change.
- **`memo(TaskCard)` is ineffective** because the component calls `useTaskContext()` (TaskCard.tsx:14), so it re-renders whenever the context value changes anyway.
- **Filtering on every render:** `filteredTasks`, board grouping, `carriedForward`, `doneLate`, Dashboard stats (a dozen `.filter` passes per designer, Dashboard.tsx:125-177) are `useMemo`'d but depend on whole-array identity, which changes with every snapshot. At today's scale (nine designers, likely hundreds to low thousands of tasks) this is probably unnoticeable; I did not measure.
- **Search is un-debounced** and lowercases title+description for each task per keystroke (TaskContext.tsx:470-472).
- **Daily Log:** builds the per-day arrays inline in render (DailyLog.tsx:18-41) and renders 19 rows × ~31 days of uncontrolled inputs with `key={v}` forcing remount when a value changes (line 108). Fine for one month.
- **Animations:** Framer Motion `layout` on list items in Categories (Categories.tsx:106, 193, 256) and drawer springs; light.

## 5. Memory
Whole collections are held in React state on every client for the life of the tab; snapshots replace arrays rather than patching (`setTasks(snap.docs.map(...))`), producing a new full array per change.

## 6. Bottlenecks ranked (recommendations)
| Rank | Issue | Recommendation | Expected effect |
|---|---|---|---|
| 1 | Single 1.1 MB (338 kB gz) bundle | Route-level `lazy()` + `manualChunks` for firebase and framer-motion; drop unused lucide-react | Smaller first load (measure after) |
| 2 | Unbounded task/count listeners | Query by date window + open statuses; archive old; one shared counts subscription | Bounded reads/memory |
| 3 | God-context re-renders | Split contexts; selector-based store; make TaskCard take props | Fewer renders |
| 4 | Font payloads | Subset/limit weights; use `font-display`; replace Material Symbols font with inline SVG icons | Faster first paint |
| 5 | Sequential imports | `writeBatch` in chunks of 500 | Faster, atomic-ish |

Before any optimisation, measure: Lighthouse on the deployed site, React Profiler on the Board with realistic data volume, Firestore usage dashboard for daily reads, and a bundle visualiser.
