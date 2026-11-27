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
    ['Podcast', 360], ['Podcast: Trailer', 240], ['Podcast: Teaser', 240],
    ['Static: YT Thumbnails', 60], ['Static: Logo Design', 60], ['Resize: SM Reel Changes', 27], ['Static: Packaging Design', 60],
    // the category list from the Harmony task types, in order
    ['Static: SM Creative', 60],
    ['Static: SM Carousel', 60],
    ['Static: Banner Design', 60],
    ['Static: Lollipop Design', 60],
    ['Static: Creative Changes', 60],
    ['Video: SM Reel 15 Sec', 60],
    ['Video: AD Reel', 120],
    ['Video: SM Reel 1 Min', 120],
    ['Video: Full Podcast Reel', 240],
    ['Video: YouTube 10 Min Video', 300],
    ['Video: Sound Design', 27],
    ['Video: Render', 18],
    ['Resize: AD Creative Adapts', 60],
    ['Resize: AD Reel Adapts', 30],
    ['Resize: AD Reel Changes', 27],
    ['Print: Brochure Design', 60],
    ['Print: Hoardings', 60],
    ['Print: Standee Design', 60],
].map(([name, mins]) => ({ name: name as string, mins: mins as number, weight: (mins as number) / 60, minutes: (name as string).startsWith('Rework') }));

/** Earlier names of task types, now renamed to carry their category prefix. Saved tasks and types with the old name are moved to the new one. */
export const TYPE_RENAMES: Record<string, string> = {
    'YT Thumbnails': 'Static: YT Thumbnails', 'Logo Design': 'Static: Logo Design', 'Packaging Design': 'Static: Packaging Design',
    'SM Reel Changes': 'Resize: SM Reel Changes', 'Podcast Trailer': 'Podcast: Trailer', 'Podcast Teaser': 'Podcast: Teaser',
};
/** Every rate-card type that must exist in the saved list (the app adds any that are missing, once). */
export const ADDED_TYPES = TASK_TYPES.slice(16).map(t => t.name).filter(n => n !== 'Podcast: Trailer' && n !== 'Podcast: Teaser');
/** "1h 00m" / "0h 27m" */
export const hm = (mins: number) => `${Math.floor(mins / 60)}h ${String(Math.round(mins % 60)).padStart(2, '0')}m`;

/** Rows that are not counted as a finished creative: Misc and the two rework rows (minutes). */
export const NOT_COUNTED_ROWS = [13, 14, 15];
export const REWORK_STATIC_ROW = 14, REWORK_VIDEO_ROW = 15;
/** Order the rows are shown in the Daily Log: statics, then videos, resizes, print and podcasts. Misc and rework rows (13-15) are hidden: rework is counted from tasks sent back, 45 min per static, 60 min per video. */
/** The task list in the order the team set: statics, videos, resizes, print, podcasts. Shown first in the Type dropdown and the Daily Log. */
export const TYPE_ORDER = [
    'Static: SM Creative', 'Static: SM Carousel', 'Static: Banner Design', 'Static: Lollipop Design', 'Static: YT Thumbnails', 'Static: Logo Design', 'Static: Creative Changes', 'Static: Packaging Design',
    'Video: SM Reel 15 Sec', 'Video: AD Reel', 'Video: SM Reel 1 Min', 'Video: Full Podcast Reel', 'Video: YouTube 10 Min Video', 'Video: Sound Design', 'Video: Render',
    'Resize: AD Creative Adapts', 'Resize: AD Reel Adapts', 'Resize: AD Reel Changes', 'Resize: SM Reel Changes',
    'Print: Brochure Design', 'Print: Hoardings', 'Print: Standee Design',
    'Podcast: Trailer', 'Podcast: Teaser',
];
const ORDERED = TYPE_ORDER.map(n => TASK_TYPES.findIndex(t => t.name === n));
const OLD_ROWS = [0, 1, 4, 6, 9, 2, 3, 5, 7, 8, 11, 12, 10, 16]; // the earlier rate-card rows, kept after the list above
export const ROW_ORDER = [...ORDERED, ...OLD_ROWS];

/** Dropdown order for task types: statics / print, then videos, then podcasts, anything else last (stable). */
const typeRank = (n: string) => (/^(static|print)/i.test(n) ? 0 : /^video/i.test(n) ? 1 : /^resize/i.test(n) ? 2 : /^podcast/i.test(n) ? 3 : 4);
/** The team's list first, in its set order; any other (earlier) types follow, grouped by category. */
const listPos = (n: string) => { const i = TYPE_ORDER.indexOf(n.replace(/\s+/g, ' ').trim()); return i < 0 ? TYPE_ORDER.length : i; };
export const sortTypes = <T extends { name: string }>(a: T[]) => [...a].sort((x, y) => listPos(x.name) - listPos(y.name) || (listPos(x.name) < TYPE_ORDER.length ? 0 : typeRank(x.name) - typeRank(y.name)));

/** One typed number: how many of task type `k` a designer did on `date`. */
export interface Count { designerId: string; date: string; k: number; count: number }

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
/** Row of the rate card a task type belongs to, or -1 when the type isn't on the rate card. */
export const rateIndex = (type?: string) => {
    const n = type ? norm(TYPE_RENAMES[norm(type)] ?? type) : '';
    return n ? TASK_TYPES.findIndex(t => norm(t.name) === n) : -1;
};

export const countPoints = (c: Count) => (TASK_TYPES[c.k]?.weight ?? 0) * c.count;
export const r2 = (n: number) => Math.round(n * 100) / 100;
