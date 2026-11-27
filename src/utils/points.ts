// Rate card: every task type is worth the time it takes, in minutes. Totals are shown in hours.
/** Productive hours a designer should reach every day. */
export const WORKDAY_HOURS = 7;
/** Daily target in hours. */
export const DAILY_TARGET = WORKDAY_HOURS;
export const TARGET_LABEL = String(DAILY_TARGET);

export const TASK_TYPES = [
    ['Static: Resize Social Media', 25], ['Static: Basic Social Media', 30],
    ['Video: Resize Mid (30 - 60Secs)', 45], ['Video: Resize Short <30 Secs', 45],
    ['Static: Conceptual Social Media', 45], ['Video: Resize Long (1  - 3 min)', 45],
    ['Static: Grid / Swipe post of  - 3', 60], ['Video: Short <15 Secs', 60],
    ['Video: Short <30 Secs', 120], ['Static: Grid / Swipe post of  - 6', 90],
    ['Print: Standee / Hoarding / Print', 120], ['Video: Mid (30 - 60 Secs)', 120],
    ['Video: Long (1  - 3 min)', 180], ['Misc /Rework etc', 45],
    // rework rows are not shown or typed; each task sent back for rework adds one
    ['Rework: Static', 45], ['Rework: Video', 60],
    // added last so rows saved earlier keep their place
    ['Podcast', 360], ['Podcast Trailer', 240], ['Podcast Teaser', 240],
    ['YT Thumbnails', 60], ['Logo Design', 60], ['SM Reel Changes', 27], ['Packaging Design', 60],
].map(([name, mins]) => ({ name: name as string, mins: mins as number, weight: (mins as number) / 60, minutes: (name as string).startsWith('Rework') }));

/** Task types added after the first release; the app saves them to Firestore once for teams that were already set up. */
export const ADDED_TYPES = ['YT Thumbnails', 'Logo Design', 'SM Reel Changes', 'Packaging Design'];

/** Rows that are not counted as a finished creative: Misc and the two rework rows (minutes). */
export const NOT_COUNTED_ROWS = [13, 14, 15];
export const REWORK_STATIC_ROW = 14, REWORK_VIDEO_ROW = 15;
/** Order the rows are shown in the Daily Log: statics (and print), then videos, then podcasts. Misc and rework rows (13-15) are hidden: rework is counted from tasks sent back, 45 min per static, 60 min per video. */
export const ROW_ORDER = [0, 1, 4, 6, 9, 10, 2, 3, 5, 7, 8, 11, 12, 16, 17, 18, 19, 20, 21, 22];

/** Dropdown order for task types: statics / print, then videos, then podcasts, anything else last (stable). */
const typeRank = (n: string) => (/^(static|print)/i.test(n) ? 0 : /^video/i.test(n) ? 1 : /^podcast/i.test(n) ? 2 : 3);
export const sortTypes = <T extends { name: string }>(a: T[]) => [...a].sort((x, y) => typeRank(x.name) - typeRank(y.name));

/** One typed number: how many of task type `k` a designer did on `date`. */
export interface Count { designerId: string; date: string; k: number; count: number }

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
/** Row of the rate card a task type belongs to, or -1 when the type isn't on the rate card. */
export const rateIndex = (type?: string) => (type ? TASK_TYPES.findIndex(t => norm(t.name) === norm(type)) : -1);

export const countPoints = (c: Count) => (TASK_TYPES[c.k]?.weight ?? 0) * c.count;
export const r2 = (n: number) => Math.round(n * 100) / 100;
