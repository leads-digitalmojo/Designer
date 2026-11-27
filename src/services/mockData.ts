import type { Designer } from '../types';
import { addDays, format, startOfWeek } from 'date-fns';
import { TASK_TYPES } from '../utils/points';


export const designers: Designer[] = [
    { id: 'n1', name: 'Nagaraju' },
    { id: 'sh1', name: 'Sheshu' },
    { id: 'su1', name: 'Surya' },
    { id: 'd1', name: 'Dhruv' },
    { id: 'h1', name: 'Haneef' },
    { id: 'rt1', name: 'Ravi Teja' },
    { id: 'm1', name: 'Murali' },
    { id: 'st1', name: 'Sai Teja' },
    { id: 'sk1', name: 'Sai Kiran' },
];

// Generate dates for the current week starting Monday
export const getCurrentWeekDays = () => {
    const today = new Date();
    const startOfCurrentWeek = startOfWeek(today, { weekStartsOn: 1 });
    const days = [];
    for (let i = 0; i < 6; i++) {
        days.push(format(addDays(startOfCurrentWeek, i), 'yyyy-MM-dd'));
    }
    return days;
};

/** The days the board shows by default: today and the next days (Sundays skipped), never earlier days. */
export const getUpcomingDays = (count = 6) => {
    const days: string[] = [];
    for (let d = new Date(); days.length < count; d = addDays(d, 1)) {
        if (d.getDay() !== 0) days.push(format(d, 'yyyy-MM-dd'));
    }
    return days;
};

export const initialCreativeTypes = ['Static: Resize Social Media', 'Static: Basic Social Media', 'Video: Resize Mid (30 - 60Secs)', 'Video: Resize Short <30 Secs', 'Static: Conceptual Social Media', 'Video: Resize Long (1  - 3 min)', 'Static: Grid / Swipe post of  - 3', 'Video: Short <15 Secs', 'Video: Short <30 Secs', 'Static: Grid / Swipe post of  - 6', 'Print: Standee / Hoarding / Print', 'Video: Mid (30 - 60 Secs)', 'Video: Long (1  - 3 min)', 'Podcast', 'Podcast: Trailer', 'Podcast: Teaser', ...TASK_TYPES.slice(19).map(t => t.name), 'Misc /Rework etc'].map((name, i) => ({ id: `c${i}`, name }));
export const initialScopes = ['Social Media', 'Ads'].map((name, i) => ({ id: `s${i}`, name }));
