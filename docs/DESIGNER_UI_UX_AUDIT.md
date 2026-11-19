# Designer: UI/UX Audit

Commit `a1f1946`, audited 2026-11-19. **Method: static review of source, Tailwind config, CSS and markup. The app was not rendered in a browser and not tested on devices or with a screen reader.** Items marked [Inferred] follow from the code and should be confirmed visually.

## 1. Design system

**Tokens (tailwind.config.js:9-23):** `primary #FFF02E` (comment says "Amber/Gold", the value is a bright yellow), `primary-hover #f59e0b` (amber, so hover shifts hue), light/dark background, surface, border, text and muted text tokens. Fonts: League Spartan (primary) with Inter fallback (tailwind.config.js:25-28; index.html:7-14). Border radii overridden (`xl` = 0.75rem).

**Observations**
- Tokens exist but are **not used consistently**: many files use raw `slate-*`, `gray-*`, `bg-[#f8fafc]` (ScopeDashboard.tsx:7-8), `text-slate-950`, `bg-yellow-300` (DailyLog.tsx:86). Two parallel colour systems are in play.
- Global rule forces `font-display text-slate-900 dark:text-slate-100` on `body, h1-h6, p, span, button, input, select, textarea, label` (index.css:61-72), overriding inheritance and making coloured parents need explicit child classes.
- Several near-identical class strings are redefined per file (`card`, `field`, `input` constants in Login.tsx, Team.tsx, Dashboard.tsx, ScopeTrackingTab.tsx) instead of shared components.
- Shared primitives are few: `Modal`, `BrandSelect`, `ScopeToggle`, `DesignerTabs`. No Button, Input, Select, Card, Badge components.
- Status colours are defined in three places (TaskCard.tsx:31-60, TaskDrawer.tsx:268-277, Dashboard.tsx:16-23).
- Icons: lucide-react is a dependency, but all icons are the Material Symbols web font (`<span className="material-symbols-outlined">` in 11 files). One of the two is unnecessary.

## 2. Layout and navigation
- Header has a primary nav: Dashboard, Board, Daily Log, Team (admins), "Onboarding" (which opens `/categories`: label and route name differ; page titles say "Configuration Management" or "System Categories").
- **No mobile navigation:** the nav, user menu, sign-out and theme toggle are all inside `hidden md:flex` (Header.tsx:55). [Inferred] On a phone the header is only a logo.
- Page shells are duplicated: `Layout` for some pages, hand-built wrappers for Categories/Team/DailyLog (different padding, `h-screen` + `overflow-hidden`).
- Page `<title>` is "Design Tracker" (index.html:16) while UI says "Designer Task Tracker"; favicon is the default Vite logo; no meta description or theme-color.

## 3. Usability

**Strengths**
- Clear, plain-language copy in many places (Login error mapping, Team confirm text, Daily Log helper text).
- Status colours with text labels (not colour alone) on cards.
- Auto-built task title ("Brand - Type") reduces typing; carry-forward of unfinished work; compact view.
- Optimistic UX: changes appear instantly.

**Problems**
1. **Rescheduling only by mouse drag**; the edit form has no date field (TaskDrawer.tsx:30-43). Touch and keyboard users cannot move a task.
2. **Native `confirm()` dialogs** for destructive and cancel actions (11 call sites), including "Cancel creating this task?" three times; interrupts flow and is not styled/dark-mode aware.
3. **Hover-only controls** on Categories delete buttons (`opacity-0 group-hover:opacity-100`, Categories.tsx:140, 204, 267): invisible on touch; no `aria-label` on delete.
4. **Success feedback precedes success** (toast before the write completes); failures appear as raw `Firestore: <message>` text (TaskContext.tsx:135, 320, etc.).
5. **No loading state for data**: board looks empty until snapshots arrive (`isLoading` is a constant false, TaskContext.tsx:269).
6. Raw identifiers leak: "By Designer #d_xyz" (Header.tsx:98).
7. Role is a one-time self-pick with a "Switch role" link always visible (Header.tsx:180): confusing and, for managers, a trust issue.
8. Dense, small type: many `text-[9px]`/`text-[10px]`/`text-[11px]` labels with uppercase tracking (e.g. TaskCard.tsx, Dashboard.tsx:278): legibility and readability risk.
9. Bulk import flow is multi-step (open Sheets, fill, download CSV, upload) with no preview or error report beyond toasts.
10. Terminology drift: "In review" vs `Pending Approval`; "Onboarding" vs Categories; "Account manager" vs "Manager".

## 4. Accessibility [Inferred from code; no assistive-tech testing]
- Only ~22 `aria-*` attributes across the whole codebase; Login and RoleSelect are the best-annotated (radiogroup, role="alert", labels).
- Icon-only buttons rely on `title` (theme toggle, bell) or nothing (Categories delete).
- Drag-and-drop has no keyboard equivalent.
- The bell dropdown, task drawer and modals: focus trapping / Esc-to-close / focus return were **not confirmed**; the drawer is a `motion.div` overlay (TaskDrawer.tsx:93-107) with no dialog role seen.
- Colour contrast: yellow primary with slate text is fine; muted grey text (`#6b7280` on `#f6f7f8`) at 10-11 px is borderline [not measured]. Pink/orange/teal chips at 11 px should be measured.
- Tables (Daily Log) use real `<table>`/`<th>` but headers lack `scope`; cells are inputs without labels (only `title` when auto-filled).
- Dark mode exists, but defaults to light and ignores `prefers-color-scheme` (ThemeContext.tsx:13-16); `localStorage` access is unguarded there (lines 14, 25), unlike TaskContext.

## 5. Responsive design
- Only ~10 responsive-prefix class usages across all source (grep `sm:|md:|lg:`), so most pages are desktop layouts with horizontal scroll.
- Dashboard uses `px-8`, 6-column KPI grid collapsing to 2, wide tables with scroll; Categories collapses to one column; Daily Log is a wide scrolling table (acceptable).
- Notification dropdown is a fixed `w-80` (Header.tsx:75).
- README claims "Fully responsive": **not supported by the code**.

## 6. Inconsistencies to standardise (recommendations)
Button/Input/Select/Card/Badge primitives; single status-colour map; one page shell; one confirm/dialog component; one icon set; one colour system based on tokens; a mobile nav (drawer/bottom bar); a date field in the task edit form.

## 7. End-user perspective summary
A designer on a desktop will find the board quick and understandable. An account manager gets what they need (assign, review, dashboard). Anyone on a phone is largely blocked (no nav, no reschedule). The app feels like an internal power tool built quickly for desktop: functional and fairly polished visually, but not yet production-grade for accessibility, mobile, or error handling.
