import { format } from 'date-fns';
import type { Status, Task } from '../types';

/** Status names as shown to people. Changes are quick edits (<30 mins); rework is 45 mins for a static, 60 mins for a video or podcast. */
export const statusLabel = (s: Status | string, type?: string) =>
    s === 'Pending Approval' ? 'In review'
        : s === 'Changes' ? 'Changes (<30 mins)'
        : s === 'Rework' ? `Rework (${type === undefined ? '45-60' : mediaKind(type) === 'video' ? 60 : 45} mins)` : s;

/** Statuses of work the designer still has to do. */
export const OPEN_STATUSES: Status[] = ['Pending', 'Rework', 'Changes'];

/** Colour coding of the creative type: reels/videos, statics, carousels, podcasts. */
export const typeStyle = (type?: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('carousel') || t.includes('swipe') || t.includes('grid'))
        return { key: 'Carousel', chip: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800' };
    if (t.includes('reel') || t.includes('video'))
        return { key: 'Reel', chip: 'bg-pink-100 text-pink-800 border-pink-300 dark:bg-pink-900/30 dark:text-pink-300 dark:border-pink-800' };
    if (t.includes('static'))
        return { key: 'Static', chip: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800' };
    if (t.includes('podcast'))
        return { key: 'Podcast', chip: 'bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800' };
    return { key: 'Other', chip: 'bg-gray-100 text-gray-700 border-gray-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600' };
};

/** Task title from the brand and type: "Acme - Static". All statics read as Static, all videos as Video. */
export const titleFor = (brand?: string, type?: string) =>
    [brand, type ? type.split(':')[0].trim() : ''].filter(Boolean).join(' - ');

/** Rework is tracked as two kinds: video (videos, reels, podcasts) or static (everything else). */
export const mediaKind = (type?: string): 'video' | 'static' =>
    /video|reel|podcast/i.test(type || '') ? 'video' : 'static';
export const reworkKind = mediaKind;

/** How many sub-tasks a task counts for (1 unless set). Every count in the Dashboard and Daily Log adds these up instead of counting tasks. */
export const unitsOf = (t: { subtasks?: number }) => Math.max(1, t.subtasks ?? 1);
export const sumUnits = (list: { subtasks?: number }[]) => list.reduce((n, t) => n + unitsOf(t), 0);

/** Static / video split of a list of tasks, counting each task as its sub-tasks. */
export const splitKinds = (list: { creativeType?: string; subtasks?: number }[]) => {
    const s = sumUnits(list.filter(t => mediaKind(t.creativeType) === 'static'));
    return { s, v: sumUnits(list) - s };
};

/** Tasks in review or approved count as done work: they feed the Daily Log and points. One task counts once, whichever of the two it is in. */
export const isSynced = (t: Pick<Task, 'status'>) => t.status === 'Pending Approval' || t.status === 'Approved';

/** The day a synced task counts on: when it first reached review (or approval). Older tasks fall back to last update, then due date. */
export const syncedDay = (t: Pick<Task, 'doneAt' | 'updatedAt' | 'date'>) => {
    const at = t.doneAt || t.updatedAt;
    return at ? format(new Date(at), 'yyyy-MM-dd') : t.date;
};

/** The day a task is due: the end of its range, or its single day. */
export const dueDate = (t: Pick<Task, 'date' | 'endDate'>) => t.endDate || t.date;
