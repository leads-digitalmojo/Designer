import { useEffect, useMemo, useRef, useState } from 'react';
import { useTaskContext } from '../context/TaskContext';
import { Layout } from '../components/layout/Layout';
import { useLocation, useNavigate } from 'react-router-dom';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, parseISO, addDays, differenceInCalendarDays } from 'date-fns';
import { cn } from '../utils/cn';
import type { Task, Designer } from '../types';
import { LeavesDialog } from '../components/dashboard/LeavesDialog';
import { ScopeTrackingTab } from '../components/dashboard/ScopeTrackingTab';
import { countPoints, r2, DAILY_TARGET, TARGET_LABEL, WORKDAY_HOURS } from '../utils/points';
import { statusLabel, typeStyle, OPEN_STATUSES, splitKinds, sumUnits } from '../utils/taskType';
import { usePointEntries } from '../utils/counts';
import { getCurrentWeekDays } from '../services/mockData';

type Row = { total: number; completed: number; openCount: number; inReview: number; reworkCount: number; changesCount: number };
/** Column groups of the designer table: a coloured header over Total / Static / Video. */
const GROUPS = [
    { key: 'total', label: 'Assigned', n: (d: Row) => d.total, head: 'bg-slate-100 text-slate-800 dark:bg-slate-700/60 dark:text-slate-100', sub: 'bg-slate-50 dark:bg-slate-800/60', cell: 'bg-slate-50/50 dark:bg-slate-800/20', num: 'text-text-main dark:text-text-main-dark' },
    { key: 'completed', label: 'Approved', n: (d: Row) => d.completed, head: 'bg-green-800 text-white dark:bg-green-800 dark:text-green-50', sub: 'bg-green-200 dark:bg-green-900/40', cell: 'bg-green-100 dark:bg-green-900/20', num: 'text-green-900 dark:text-green-400' },
    { key: 'open', label: 'Pending', n: (d: Row) => d.openCount, head: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300', sub: 'bg-red-50 dark:bg-red-900/20', cell: 'bg-red-50/40 dark:bg-red-900/10', num: 'text-red-600' },
    { key: 'review', label: 'In review', n: (d: Row) => d.inReview, head: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300', sub: 'bg-blue-50 dark:bg-blue-900/20', cell: 'bg-blue-50/40 dark:bg-blue-900/10', num: 'text-blue-600' },
    { key: 'rework', label: 'Rework (45-60 mins)', n: (d: Row) => d.reworkCount, head: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300', sub: 'bg-amber-50 dark:bg-amber-900/20', cell: 'bg-amber-50/40 dark:bg-amber-900/10', num: 'text-amber-600' },
    { key: 'changes', label: 'Changes (<30 mins)', n: (d: Row) => d.changesCount, head: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300', sub: 'bg-purple-50 dark:bg-purple-900/20', cell: 'bg-purple-50/40 dark:bg-purple-900/10', num: 'text-purple-600' },
] as const;

export const Dashboard = () => {
    const { allTasks, designers, allDesigners, managers, setFilters, filters, brands, setActiveDesignerId, setSelectedTask } = useTaskContext();
    // Task stats cover every task in the chosen date range, or all time when no range is set.
    // (The context's own `tasks` is limited to the Board's current week, which would hide older pending work.)
    const tasks = useMemo(() => allTasks.filter((t: Task) =>
        (!filters.dateRange.start || t.date >= filters.dateRange.start) && (!filters.dateRange.end || t.date <= filters.dateRange.end)
    ), [allTasks, filters.dateRange.start, filters.dateRange.end]);
    // Reviews waiting on a manager are shown regardless of the range.
    // The In Review and Pending Tasks lists share these two filters.
    const [fDesigner, setFDesigner] = useState('');
    const [fBrand, setFBrand] = useState('');
    const matchesFilter = (t: Task) => (!fDesigner || t.designerId === fDesigner) && (!fBrand || (t.brand || '') === fBrand);
    const brandOptions = [...new Set([...brands.map(b => b.name), ...allTasks.map((t: Task) => t.brand).filter((b): b is string => !!b)])].sort();
    const pendingApprovals = allTasks.filter((t: Task) => t.status === 'Pending Approval');
    const shownApprovals = pendingApprovals.filter(matchesFilter);
    // work still to be done by the designer (not yet submitted), oldest first
    const pendingTasks = allTasks.filter((t: Task) => OPEN_STATUSES.includes(t.status)).sort((a: Task, b: Task) => a.date.localeCompare(b.date));
    const shownPendingTasks = pendingTasks.filter(matchesFilter);
    const counts = usePointEntries();
    const week = getCurrentWeekDays();
    const rangeStart = filters.dateRange.start || week[0], rangeEnd = filters.dateRange.end || week[week.length - 1];
    const rangeCounts = useMemo(() => counts.filter(c => c.date >= rangeStart && c.date <= rangeEnd), [counts, rangeStart, rangeEnd]);
    const location = useLocation();
    const navigate = useNavigate();

    // Tab State
    const [activeTab, setActiveTab] = useState<'designers' | 'managers' | 'scope' | 'pending' | 'pendingTasks'>(
        (location.state as { tab?: 'designers' | 'managers' | 'scope' | 'pending' | 'pendingTasks' } | null)?.tab ?? 'designers'
    );

    // A link that asks for a tab (the bell, "Review") opens it; picking a tab by hand then takes over until the next such link
    const [seenNav, setSeenNav] = useState(location.key);
    if (seenNav !== location.key) {
        setSeenNav(location.key);
        const wanted = (location.state as { tab?: typeof activeTab } | null)?.tab;
        if (wanted) setActiveTab(wanted);
    }

    // Cleanup filters on unmount to prevent persisting Dashboard filters to other views
    useEffect(() => {
        return () => {
            setFilters({
                status: [],
                dateRange: { start: null, end: null },
                searchQuery: ''
            });
        };
    }, [setFilters]);

    // Date Helpers
    const filtersRef = useRef(filters);
    filtersRef.current = filters;
    const setRange = (type: 'today' | 'week' | 'month') => {
        const now = new Date();
        let start, end;

        if (type === 'today') {
            start = end = now;
        } else if (type === 'week') {
            start = startOfWeek(now, { weekStartsOn: 1 }); // Monday start
            end = endOfWeek(now, { weekStartsOn: 1 });
        } else {
            start = startOfMonth(now);
            end = endOfMonth(now);
        }

        setFilters({
            ...filters,
            dateRange: {
                start: format(start, 'yyyy-MM-dd'),
                end: format(end, 'yyyy-MM-dd')
            }
        });
    };

    // open on Today; the range is cleared again when leaving so the Board isn't stuck on one day
    useEffect(() => {
        setRange('today');
        return () => setFilters({ ...filtersRef.current, dateRange: { start: null, end: null } });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleCustomDateChange = (type: 'start' | 'end', value: string) => {
        setFilters({
            ...filters,
            dateRange: {
                ...filters.dateRange,
                [type]: value || null
            }
        });
    };

    // every calendar day of the range that has already happened
    const rangeDays = useMemo(() => {
        const out: string[] = [], last = rangeEnd < format(new Date(), 'yyyy-MM-dd') ? rangeEnd : format(new Date(), 'yyyy-MM-dd');
        for (let d = parseISO(rangeStart); format(d, 'yyyy-MM-dd') <= last; d = addDays(d, 1)) out.push(format(d, 'yyyy-MM-dd'));
        return out;
    }, [rangeStart, rangeEnd]);

    // Aggregation Logic
    const stats = useMemo(() => {
        return designers.map((designer: Designer) => {
            const designerTasks = tasks.filter((t: Task) => t.designerId === designer.id);
            // minor 'Changes' are tracked on their own and are not counted as assigned work
            const total = sumUnits(designerTasks.filter((t: Task) => t.status !== 'Changes'));
            const changesCount = sumUnits(designerTasks.filter((t: Task) => t.status === 'Changes'));
            const completed = sumUnits(designerTasks.filter((t: Task) => t.status === 'Approved'));
            const pending = sumUnits(designerTasks.filter((t: Task) => t.status !== 'Approved' && t.status !== 'Changes'));
            const openCount = sumUnits(designerTasks.filter((t: Task) => t.status === 'Pending' || t.status === 'Rework')); // rework is still pending work
            const inReview = sumUnits(designerTasks.filter((t: Task) => t.status === 'Pending Approval'));
            const reworkCount = sumUnits(designerTasks.filter((t: Task) => t.status === 'Rework'));
            const mine = rangeCounts.filter(c => c.designerId === designer.id);
            const points = r2(mine.reduce((a, c) => a + countPoints(c), 0));
            // target: every elapsed weekday in the range, plus any weekend day this designer logged work
            const worked = new Set(mine.map(c => c.date));
            const target = rangeDays.filter(d => parseISO(d).getDay() % 6 !== 0 || worked.has(d)).length * DAILY_TARGET;
            const active = mine.length > 0;
            // tasks currently in Rework, split into static and video
            const reworkTasks = designerTasks.filter((t: Task) => t.status === 'Rework');
            // static / video split under every count
            const parts = {
                total: splitKinds(designerTasks.filter((t: Task) => t.status !== 'Changes')),
                completed: splitKinds(designerTasks.filter((t: Task) => t.status === 'Approved')),
                open: splitKinds(designerTasks.filter((t: Task) => t.status === 'Pending' || t.status === 'Rework')),
                review: splitKinds(designerTasks.filter((t: Task) => t.status === 'Pending Approval')),
                rework: splitKinds(reworkTasks),
                changes: splitKinds(designerTasks.filter((t: Task) => t.status === 'Changes')),
            };
            const reworkStaticTasks = parts.rework.s;
            const reworkVideoTasks = parts.rework.v;
            const net = active ? r2((points - target) / WORKDAY_HOURS) : null;
            const efficiency = total > 0 ? Math.round((completed / total) * 100) : 0;

            return {
                ...designer,
                total,
                completed,
                pending,
                openCount,
                inReview,
                reworkCount,
                changesCount,
                parts,
                reworkStaticTasks,
                reworkVideoTasks,
                points,
                target,
                active,
                net,
                efficiency
            };
        });
    }, [tasks, designers, rangeCounts, rangeDays]);

    const activeStats = stats.filter(d => d.active);
    const teamPoints = r2(stats.reduce((a, d) => a + d.points, 0));
    const teamTarget = r2(activeStats.reduce((a, d) => a + d.target, 0));
    const teamNet = r2(activeStats.reduce((a, d) => a + (d.net || 0), 0));
    const belowTarget = activeStats.filter(d => d.points < d.target).sort((a, b) => (a.net || 0) - (b.net || 0));
    const stripGroups: [string, Task[], string][] = [
        ['Assigned', tasks.filter((t: Task) => t.status !== 'Changes'), 'text-text-main dark:text-text-main-dark'],
        ['Approved', tasks.filter((t: Task) => t.status === 'Approved'), 'text-green-700 dark:text-green-400'],
        ['Pending', tasks.filter((t: Task) => t.status === 'Pending' || t.status === 'Rework'), 'text-red-600'],
        ['In review', tasks.filter((t: Task) => t.status === 'Pending Approval'), 'text-blue-600'],
        [statusLabel('Rework'), tasks.filter((t: Task) => t.status === 'Rework'), 'text-amber-600'],
        [statusLabel('Changes'), tasks.filter((t: Task) => t.status === 'Changes'), 'text-purple-600'],
    ];
    const statusStrip = stripGroups.map(([label, list, tone]) => ({ label, value: sumUnits(list), tone, parts: splitKinds(list) }));

    const assignerStats = useMemo(() => {
        return managers.map((name: string) => {
            // minor 'Changes' are not counted as assigned work
            const assignerTasks = tasks.filter((t: Task) => t.assignedBy === name && t.status !== 'Changes');
            const total = sumUnits(assignerTasks);
            const completed = sumUnits(assignerTasks.filter((t: Task) => t.status === 'Approved'));
            const pending = sumUnits(assignerTasks.filter((t: Task) => t.status !== 'Approved'));
            const efficiency = total > 0 ? Math.round((completed / total) * 100) : 0;

            const avatarTask = assignerTasks.find(t => t.assignedByAvatar);
            const avatar = avatarTask?.assignedByAvatar;

            return {
                name,
                avatar,
                total,
                completed,
                pending,
                efficiency
            };
        });
    }, [tasks, managers]);

    // Determine active filter button
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const startOfWeekStr = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const endOfWeekStr = format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const startOfMonthStr = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const endOfMonthStr = format(endOfMonth(new Date()), 'yyyy-MM-dd');

    const isToday = filters.dateRange.start === todayStr && filters.dateRange.end === todayStr;
    const isThisWeek = filters.dateRange.start === startOfWeekStr && filters.dateRange.end === endOfWeekStr;
    const isThisMonth = filters.dateRange.start === startOfMonthStr && filters.dateRange.end === endOfMonthStr;


    return (
        <Layout>
            <div className="flex flex-col h-full bg-background-light dark:bg-background-dark overflow-hidden transition-colors duration-300">
                {/* Dashboard Header */}
                <div className="flex-none px-8 py-6 border-b border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark shadow-sm z-10 transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-text-main dark:text-text-main-dark tracking-wide word-spacing-wide">Performance Dashboard</h1>
                            <p className="text-base font-semibold text-text-muted dark:text-text-muted-dark mt-1 tracking-wide word-spacing-wide">Overview of team performance and workload</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <LeavesDialog />
                            <div className="h-8 w-px bg-border-dark mx-1 hidden md:block"></div>
                            <div className="flex bg-background-light dark:bg-background-dark rounded-lg p-1 border border-border-light dark:border-border-dark">
                                <button onClick={() => setRange('today')} className={cn("px-3 py-1.5 text-sm font-bold rounded-md transition-colors", isToday ? "bg-primary text-slate-900 shadow-sm" : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark")}>
                                    Today
                                </button>
                                <button onClick={() => setRange('week')} className={cn("px-3 py-1.5 text-sm font-bold rounded-md transition-colors", isThisWeek ? "bg-primary text-slate-900 shadow-sm" : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark")}>
                                    This Week
                                </button>
                                <button onClick={() => setRange('month')} className={cn("px-3 py-1.5 text-sm font-bold rounded-md transition-colors", isThisMonth ? "bg-primary text-slate-900 shadow-sm" : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark")}>
                                    This Month
                                </button>
                            </div>
                            <div className="h-8 w-px bg-border-dark mx-1 hidden md:block"></div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="date"
                                    value={filters.dateRange.start || ''}
                                    onChange={(e) => handleCustomDateChange('start', e.target.value)}
                                    className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-lg px-2 py-1.5 text-sm text-text-main dark:text-text-main-dark focus:border-primary outline-none transition-colors"
                                />
                                <span className="text-text-muted text-xs">to</span>
                                <input
                                    type="date"
                                    value={filters.dateRange.end || ''}
                                    onChange={(e) => handleCustomDateChange('end', e.target.value)}
                                    className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-lg px-2 py-1.5 text-sm text-text-main dark:text-text-main-dark focus:border-primary outline-none transition-colors"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 overflow-auto p-8 space-y-8">
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                        {statusStrip.map(c => (
                            <div key={c.label} className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-xl px-5 py-3 shadow-sm transition-colors">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-widest text-text-muted dark:text-text-muted-dark">{c.label}</span>
                                    <span className={cn('text-2xl font-bold', c.tone)}>{c.value}</span>
                                </div>
                                <div className="mt-1 text-[11px] text-text-muted dark:text-text-muted-dark whitespace-nowrap">Static {c.parts.s} · Video {c.parts.v}</div>
                            </div>
                        ))}
                    </div>

                    <p className="-mt-3 text-xs text-text-muted dark:text-text-muted-dark">Assigned = Approved + Pending + In review. Pending includes tasks sent back for rework, which are also counted under Rework. Changes (&lt;30 mins) are minor edits and are not counted as assigned; rework (&gt;30 mins) is. Under each count: Static = statics, carousels and print; Video = videos, reels and podcasts.</p>

                    {/* Tabs */}
                    <div className="border-b border-border-light dark:border-border-dark">
                        <div className="flex space-x-12">
                            <button
                                onClick={() => setActiveTab('designers')}
                                className={cn(
                                    "pb-4 text-base font-bold transition-all relative",
                                    activeTab === 'designers'
                                        ? "text-primary-dark dark:text-primary"
                                        : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark"
                                )}
                            >
                                Designers
                                {activeTab === 'designers' && (
                                    <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full"></span>
                                )}
                            </button>
                            <button
                                onClick={() => setActiveTab('managers')}
                                className={cn(
                                    "pb-4 text-base font-bold transition-all relative",
                                    activeTab === 'managers'
                                        ? "text-primary-dark dark:text-primary"
                                        : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark"
                                )}
                            >
                                Account Managers
                                {activeTab === 'managers' && (
                                    <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full"></span>
                                )}
                            </button>
                            <button
                                onClick={() => setActiveTab('scope')}
                                className={cn(
                                    "pb-4 text-base font-bold transition-all relative",
                                    activeTab === 'scope'
                                        ? "text-primary-dark dark:text-primary"
                                        : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark"
                                )}
                            >
                                Scope Tracking
                                {activeTab === 'scope' && (
                                    <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full"></span>
                                )}
                            </button>
                            <button
                                onClick={() => setActiveTab('pending')}
                                className={cn(
                                    "pb-4 text-base font-bold transition-all relative",
                                    activeTab === 'pending'
                                        ? "text-primary-dark dark:text-primary"
                                        : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark"
                                )}
                            >
                                <div className="flex items-center gap-2">
                                    In Review
                                    {pendingApprovals.length > 0 && (
                                        <span className="bg-red-500 text-white text-[10px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center border-2 border-surface-light dark:border-surface-dark">
                                            {pendingApprovals.length}
                                        </span>
                                    )}
                                </div>
                                {activeTab === 'pending' && (
                                    <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full"></span>
                                )}
                            </button>
                            <button
                                onClick={() => setActiveTab('pendingTasks')}
                                className={cn(
                                    "pb-4 text-base font-bold transition-all relative",
                                    activeTab === 'pendingTasks'
                                        ? "text-primary-dark dark:text-primary"
                                        : "text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark"
                                )}
                            >
                                <div className="flex items-center gap-2">
                                    Pending Tasks
                                    {pendingTasks.length > 0 && (
                                        <span className="bg-amber-500 text-white text-[10px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center border-2 border-surface-light dark:border-surface-dark">
                                            {pendingTasks.length}
                                        </span>
                                    )}
                                </div>
                                {activeTab === 'pendingTasks' && (
                                    <span className="absolute bottom-0 left-0 w-full h-1 bg-primary rounded-t-full"></span>
                                )}
                            </button>
                        </div>
                    </div>

                    {activeTab === 'designers' && (
                        <div className="flex flex-wrap gap-6 items-start animate-in fade-in duration-300">
                            <div className="flex-[999_1_720px] min-w-0 bg-surface-light dark:bg-surface-dark rounded-2xl border border-border-light dark:border-border-dark shadow-sm overflow-hidden transition-colors">
                                <div className="px-6 py-4 border-b border-border-light dark:border-border-dark flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">Designer performance</h3>
                                    <div className="text-xs text-text-muted flex items-center gap-2">
                                        <span className="inline-block w-0.5 h-3.5 bg-slate-900 dark:bg-white" />Target tick = {TARGET_LABEL} hrs × working days · {rangeStart} to {rangeEnd}
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[1550px] text-left border-collapse">
                                        <thead>
                                            <tr>
                                                <th rowSpan={2} className="border border-border-light dark:border-border-dark sticky left-0 z-10 bg-gray-50 dark:bg-slate-800 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-text-muted min-w-[190px]">Designer</th>
                                                {GROUPS.map(g => (
                                                    <th key={g.key} colSpan={3} className={cn('border border-border-light dark:border-border-dark px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-center', g.head)}>{g.label}</th>
                                                ))}
                                                <th rowSpan={2} className="border border-border-light dark:border-border-dark px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-center bg-gray-50 dark:bg-slate-800 text-text-muted">Hours</th>
                                                <th rowSpan={2} className="border border-border-light dark:border-border-dark px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-center bg-gray-50 dark:bg-slate-800 text-text-muted min-w-[190px]">Progress to target</th>
                                                <th rowSpan={2} className="border border-border-light dark:border-border-dark px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-center bg-gray-50 dark:bg-slate-800 text-text-muted">Net days</th>
                                            </tr>
                                            <tr>
                                                {GROUPS.map(g => ['Total', 'Static', 'Video'].map(h => (
                                                    <th key={g.key + h} className={cn('border border-border-light dark:border-border-dark px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-center font-semibold normal-case tracking-normal text-text-muted dark:text-text-muted-dark', g.sub)}>{h}</th>
                                                )))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {[...stats].sort((a, b) => b.points - a.points).map((designer) => {
                                                const scale = Math.max(designer.target * 1.4, designer.points, 1);
                                                const num = (n: number, extra = '') => <span className={cn(n === 0 && 'text-text-muted/50', extra)}>{n}</span>;
                                                return (
                                                    <tr key={designer.id} className="hover:bg-primary/5 transition-colors">
                                                        <td className="border border-border-light dark:border-border-dark sticky left-0 z-10 bg-surface-light dark:bg-surface-dark px-5 py-3">
                                                            <div className="flex items-center gap-3">
                                                                {designer.avatar ? (
                                                                    <img src={designer.avatar} alt={designer.name} className="size-9 rounded-full object-cover" />
                                                                ) : (
                                                                    <div className="size-9 rounded-full bg-primary/20 text-slate-800 dark:text-primary flex items-center justify-center font-bold text-sm uppercase">{designer.name[0]}</div>
                                                                )}
                                                                <span className="font-bold text-text-main dark:text-text-main-dark">{designer.name}</span>
                                                            </div>
                                                        </td>
                                                        {GROUPS.map(g => {
                                                            const n = g.n(designer), p = designer.parts[g.key];
                                                            return [
                                                                <td key={g.key + 't'} className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center text-base font-bold', g.cell)}>{num(n, g.num)}</td>,
                                                                <td key={g.key + 's'} className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center text-sm text-text-main dark:text-text-main-dark', g.cell)}>{num(p.s)}</td>,
                                                                <td key={g.key + 'v'} className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center text-sm text-text-main dark:text-text-main-dark', g.cell)}>{num(p.v)}</td>,
                                                            ];
                                                        })}
                                                        <td className="border border-border-light dark:border-border-dark px-3 py-3 text-center text-base font-bold text-text-main dark:text-text-main-dark">{designer.points}</td>
                                                        <td className="border border-border-light dark:border-border-dark px-4 py-3">
                                                            {designer.active ? (
                                                                <div className="relative h-2.5 rounded-full bg-gray-200 dark:bg-slate-700">
                                                                    <div className={cn('h-full rounded-full', designer.points >= designer.target ? 'bg-green-600' : 'bg-red-600')} style={{ width: `${(designer.points / scale) * 100}%` }} />
                                                                    <div className="absolute -top-1 w-0.5 h-[18px] bg-slate-900 dark:bg-white" style={{ left: `${(designer.target / scale) * 100}%` }} />
                                                                </div>
                                                            ) : <span className="text-xs text-text-muted">no entries yet</span>}
                                                        </td>
                                                        <td className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center font-bold', designer.net == null ? 'text-gray-400' : designer.net < 0 ? 'text-red-600' : 'text-green-700')}>
                                                            {designer.net == null ? '—' : `${designer.net > 0 ? '+' : ''}${designer.net}`}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-gray-50 dark:bg-slate-800/60 font-bold">
                                                <td className="border border-border-light dark:border-border-dark sticky left-0 z-10 bg-gray-100 dark:bg-slate-800 px-5 py-3 text-xs uppercase tracking-wider">Team total</td>
                                                {GROUPS.map(g => [
                                                    <td key={g.key + 't'} className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center text-base', g.num)}>{stats.reduce((a, d) => a + g.n(d), 0)}</td>,
                                                    <td key={g.key + 's'} className="border border-border-light dark:border-border-dark px-3 py-3 text-center text-sm">{stats.reduce((a, d) => a + d.parts[g.key].s, 0)}</td>,
                                                    <td key={g.key + 'v'} className="border border-border-light dark:border-border-dark px-3 py-3 text-center text-sm">{stats.reduce((a, d) => a + d.parts[g.key].v, 0)}</td>,
                                                ])}
                                                <td className="border border-border-light dark:border-border-dark px-3 py-3 text-center text-base">{teamPoints}</td>
                                                <td className="border border-border-light dark:border-border-dark px-3 py-3 text-center text-xs text-text-muted">{teamTarget > 0 ? `${teamPoints} of ${teamTarget} hrs` : '—'}</td>
                                                <td className={cn('border border-border-light dark:border-border-dark px-3 py-3 text-center', teamNet < 0 ? 'text-red-600' : 'text-green-700')}>{teamNet > 0 ? '+' : ''}{teamNet}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>

                            <aside className="flex-1 basis-[300px] min-w-0 flex flex-col gap-4">
                                <section className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl p-6 flex flex-col gap-4 shadow-sm transition-colors">
                                    <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">Below target</h3>
                                    {belowTarget.length === 0 && <p className="text-sm text-text-muted">Everyone with entries is on target.</p>}
                                    {belowTarget.map(d => (
                                        <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-red-50 dark:bg-red-900/20 px-4 py-3">
                                            <div>
                                                <div className="font-bold text-text-main dark:text-text-main-dark">{d.name}</div>
                                                <div className="text-xs text-text-muted">{r2(d.target - d.points)} hrs short</div>
                                            </div>
                                            <span className="text-lg font-bold text-red-600">{d.net}</span>
                                        </div>
                                    ))}
                                </section>
                                <section className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl p-6 flex flex-col gap-3 shadow-sm transition-colors">
                                    <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">How hours work</h3>
                                    <p className="text-sm leading-relaxed text-text-muted dark:text-text-muted-dark">Designers log what they finish in the Daily Log. Each creative counts for the time it takes on the rate card, and a day is on target at {TARGET_LABEL} productive hours.</p>
                                    <button onClick={() => navigate('/log')} className="self-start bg-primary hover:bg-primary-hover text-slate-900 font-bold text-sm px-4 py-2.5 rounded-xl transition-colors">Open Daily Log</button>
                                </section>
                            </aside>
                        </div>
                    )}

                    {activeTab === 'managers' && (
                        <div className="bg-surface-light dark:bg-surface-dark rounded-xl border border-border-light dark:border-border-dark shadow-sm overflow-hidden animate-in fade-in duration-300 transition-colors">
                            <div className="px-6 py-4 border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
                                <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">Account Manager Performance</h3>
                                <div className="text-xs text-text-muted dark:text-text-muted-dark">
                                    Range: {filters.dateRange.start || 'All time'} - {filters.dateRange.end || 'Present'}
                                </div>
                            </div>
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-border-light dark:border-border-dark">
                                        <th className="px-6 py-4 text-xs font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-wider">Manager</th>
                                        <th className="px-6 py-4 text-xs font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-wider text-right">Tasks Assigned</th>
                                        <th className="px-6 py-4 text-xs font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-wider text-right">Completed</th>
                                        <th className="px-6 py-4 text-xs font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-wider text-right">Pending</th>
                                        <th className="px-6 py-4 text-xs font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-wider text-right">Completion Rate</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-dark">
                                    {assignerStats.map((manager) => (
                                        <tr key={manager.name} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {manager.avatar ? (
                                                        <img src={manager.avatar} alt={manager.name} className="size-8 rounded-full bg-gray-200 object-cover" />
                                                    ) : (
                                                        <div className="size-8 rounded-full bg-primary/20 dark:bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center font-bold text-xs uppercase">
                                                            {manager.name[0]}
                                                        </div>
                                                    )}
                                                    <span className="font-bold text-text-main dark:text-text-main-dark tracking-wide">{manager.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-text-main dark:text-text-main-dark text-base">{manager.total}</td>
                                            <td className="px-6 py-4 text-right">
                                                <span className={cn("inline-block px-2.5 py-1 rounded text-xs font-bold", manager.completed > 0 ? "bg-green-100 text-green-700" : "text-gray-400")}>
                                                    {manager.completed}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className={cn("inline-block px-2.5 py-1 rounded text-xs font-bold", manager.pending > 0 ? "bg-red-100 text-red-700" : "text-gray-400")}>
                                                    {manager.pending}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <div className="w-16 h-2 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                        <div className={cn("h-full rounded-full transition-all duration-500",
                                                            manager.efficiency >= 50 ? "bg-green-500" : "bg-red-500")}
                                                            style={{ width: `${manager.efficiency}%` }}>
                                                        </div>
                                                    </div>
                                                    <span className="text-sm font-bold text-text-main dark:text-text-main-dark w-10 text-right">{manager.efficiency}%</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {activeTab === 'scope' && (
                        <ScopeTrackingTab />
                    )}

                    {(activeTab === 'pending' || activeTab === 'pendingTasks') && (
                        <div className="flex flex-wrap items-center gap-3">
                            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted-dark">
                                Designer
                                <select value={fDesigner} onChange={e => setFDesigner(e.target.value)} className="rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark px-3 py-2 text-sm font-bold text-text-main dark:text-text-main-dark normal-case tracking-normal">
                                    <option value="">All designers</option>
                                    {designers.map((d: Designer) => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-muted-dark">
                                Brand
                                <select value={fBrand} onChange={e => setFBrand(e.target.value)} className="rounded-lg border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark px-3 py-2 text-sm font-bold text-text-main dark:text-text-main-dark normal-case tracking-normal">
                                    <option value="">All brands</option>
                                    {brandOptions.map(b => <option key={b} value={b}>{b}</option>)}
                                </select>
                            </label>
                            {(fDesigner || fBrand) && (
                                <button onClick={() => { setFDesigner(''); setFBrand(''); }} className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-red-600">Clear</button>
                            )}
                        </div>
                    )}

                    {activeTab === 'pending' && (
                        <div className="bg-surface-light dark:bg-surface-dark rounded-xl border border-border-light dark:border-border-dark shadow-sm overflow-hidden animate-in fade-in duration-300 transition-colors">
                            <div className="px-6 py-4 border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
                                <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">Reviews Needed</h3>
                                <span className="text-xs text-red-500 font-bold px-2 py-0.5 bg-red-50 dark:bg-red-900/20 rounded-full">
                                    {shownApprovals.length} In review
                                </span>
                            </div>
                            {shownApprovals.length > 0 ? (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-border-light dark:border-border-dark text-text-muted dark:text-text-muted-dark">
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Task</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Designer</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Brand</th>
                                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border-light dark:divide-border-dark">
                                        {shownApprovals.map((task) => (
                                            <tr key={task.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="px-6 py-4 font-bold text-text-main dark:text-text-main-dark">{task.title}</td>
                                                <td className="px-6 py-4 text-text-muted dark:text-text-muted-dark font-medium">
                                                    {allDesigners.find(d => d.id === task.designerId)?.name || 'Unknown'}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="px-2 py-0.5 bg-black/5 dark:bg-white/10 text-slate-900 dark:text-slate-100 text-[10px] font-bold uppercase tracking-wider rounded border border-black/10 dark:border-white/10">
                                                        {task.brand || 'No Brand'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => {
                                                            setFilters({ ...filters, status: ['Pending Approval'] });
                                                            navigate('/');
                                                        }}
                                                        className="px-3 py-1 text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-all shadow-sm"
                                                    >
                                                        Review →
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="p-12 text-center bg-white dark:bg-slate-800/20">
                                    <div className="size-16 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4 text-green-500">
                                        <span className="material-symbols-outlined text-4xl">check_circle</span>
                                    </div>
                                    <p className="text-text-main dark:text-text-main-dark font-bold text-lg">All caught up!</p>
                                    <p className="text-text-muted dark:text-text-muted-dark">{pendingApprovals.length > 0 ? 'No in-review tasks match these filters.' : 'No tasks in review right now.'}</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'pendingTasks' && (
                        <div className="bg-surface-light dark:bg-surface-dark rounded-xl border border-border-light dark:border-border-dark shadow-sm overflow-hidden animate-in fade-in duration-300 transition-colors">
                            <div className="px-6 py-4 border-b border-border-light dark:border-border-dark bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">Pending Tasks</h3>
                                    <p className="text-xs text-text-muted">Work still with the designer: pending, rework and changes. Tasks sent for review are under In Review.</p>
                                </div>
                                <span className="text-xs text-amber-700 font-bold px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 rounded-full">{shownPendingTasks.length} open</span>
                            </div>
                            {shownPendingTasks.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[900px] text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-border-light dark:border-border-dark text-text-muted dark:text-text-muted-dark">
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Task</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Designer</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Brand</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Type</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Assigned</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Overdue</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider">Status</th>
                                                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border-light dark:divide-border-dark">
                                            {shownPendingTasks.map((task: Task) => {
                                                const late = differenceInCalendarDays(new Date(), parseISO(task.date));
                                                return (
                                                    <tr key={task.id} className={cn('transition-colors', late > 0 ? 'bg-red-50/60 dark:bg-red-950/20' : 'hover:bg-gray-50 dark:hover:bg-slate-800/40')}>
                                                        <td className="px-6 py-4 font-bold text-text-main dark:text-text-main-dark">{task.title}</td>
                                                        <td className="px-6 py-4 text-text-muted dark:text-text-muted-dark font-medium">{allDesigners.find((d: Designer) => d.id === task.designerId)?.name || 'Unknown'}</td>
                                                        <td className="px-6 py-4 text-xs font-bold uppercase text-text-main dark:text-text-main-dark">{task.brand || 'No brand'}</td>
                                                        <td className="px-6 py-4">
                                                            {task.creativeType ? <span className={cn('px-2 py-0.5 rounded border text-[11px] font-bold uppercase tracking-wide', typeStyle(task.creativeType).chip)}>{task.creativeType}</span> : <span className="text-text-muted">—</span>}
                                                        </td>
                                                        <td className="px-6 py-4 text-sm text-text-main dark:text-text-main-dark">{format(parseISO(task.date), 'MMM d')}</td>
                                                        <td className={cn('px-6 py-4 text-sm font-bold', late > 0 ? 'text-red-600' : 'text-text-muted')}>{late > 0 ? `${late} day${late > 1 ? 's' : ''}` : 'Due today'}</td>
                                                        <td className="px-6 py-4 text-xs font-bold uppercase tracking-wide text-text-main dark:text-text-main-dark">{statusLabel(task.status)}</td>
                                                        <td className="px-6 py-4 text-right">
                                                            <button
                                                                onClick={() => {
                                                                    // open the task on its designer's board
                                                                    setActiveDesignerId(task.designerId);
                                                                    setFilters({ ...filters, status: [] });
                                                                    setSelectedTask(task);
                                                                    navigate('/');
                                                                }}
                                                                className="px-3 py-1 text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-all shadow-sm"
                                                            >
                                                                Open →
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-12 text-center">
                                    <p className="text-text-main dark:text-text-main-dark font-bold text-lg">Nothing pending</p>
                                    <p className="text-text-muted dark:text-text-muted-dark">{pendingTasks.length > 0 ? 'No pending tasks match these filters.' : 'Every assigned task has been submitted.'}</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
};
