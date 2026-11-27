import { useMemo, useState } from 'react';
import { format, eachDayOfInterval, startOfMonth, endOfMonth } from 'date-fns';
import { Header } from '../components/layout/Header';
import { useTaskContext } from '../context/TaskContext';
import { useCounts, saveCount, reworkCounts } from '../utils/counts';
import { rateIndex } from '../utils/points';
import { isSynced, syncedDay, unitsOf } from '../utils/taskType';
import { TASK_TYPES, DAILY_TARGET, TARGET_LABEL, WORKDAY_HOURS, NOT_COUNTED_ROWS, ROW_ORDER, r2, hm } from '../utils/points';
import { cn } from '../utils/cn';

export const DailyLog = () => {
    const { designers, activeDesignerId, setActiveDesignerId, allTasks } = useTaskContext();
    const counts = useCounts();
    const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
    const days = useMemo(() => eachDayOfInterval({ start: startOfMonth(new Date(month + '-01')), end: endOfMonth(new Date(month + '-01')) }), [month]);
    const today = format(new Date(), 'yyyy-MM-dd');

    // cell[date][k] = typed count, for the chosen designer
    const mine = counts.filter(c => c.designerId === activeDesignerId && c.date.startsWith(month) && !NOT_COUNTED_ROWS.includes(c.k));
    const cell: Record<string, number[]> = {};
    for (const c of mine) (cell[c.date] ??= Array(TASK_TYPES.length).fill(0))[c.k] = c.count;

    // Tasks in review or approved fill the grid by themselves: one count in the task's rate-card row, on the day it was first submitted
    const autoCell: Record<string, number[]> = {};
    const unmapped: Record<string, number> = {}; // synced tasks whose type isn't on the rate card, so they can't be placed
    for (const t of allTasks) {
        if (t.designerId !== activeDesignerId || !isSynced(t)) continue;
        const d = syncedDay(t);
        if (!d.startsWith(month)) continue;
        const k = rateIndex(t.creativeType);
        if (k < 0) unmapped[d] = (unmapped[d] || 0) + unitsOf(t);
        else (autoCell[d] ??= Array(TASK_TYPES.length).fill(0))[k] += unitsOf(t);
    }
    for (const c of reworkCounts(allTasks)) if (c.designerId === activeDesignerId && c.date.startsWith(month)) (autoCell[c.date] ??= Array(TASK_TYPES.length).fill(0))[c.k] += c.count;
    const rowTotals = (d: string) => TASK_TYPES.map((_, k) => (cell[d]?.[k] || 0) + (autoCell[d]?.[k] || 0));
    const acc = (d: string) => rowTotals(d).reduce((s, v, k) => s + v * TASK_TYPES[k].weight, 0);
    const cnt = (d: string) => rowTotals(d).reduce((s, v, k) => s + (NOT_COUNTED_ROWS.includes(k) ? 0 : v), 0); // Misc and rework are not counted
    const wkday = (d: Date) => d.getDay() % 6 !== 0;
    const counted = (d: Date) => format(d, 'yyyy-MM-dd') <= today && (wkday(d) || !!cell[format(d, 'yyyy-MM-dd')] || !!autoCell[format(d, 'yyyy-MM-dd')]);
    const net = days.reduce((s, d) => s + (counted(d) ? acc(format(d, 'yyyy-MM-dd')) - DAILY_TARGET : 0), 0) / WORKDAY_HOURS;

    const ds = (d: Date) => format(d, 'yyyy-MM-dd');
    const total = days.reduce((t, d) => t + acc(ds(d)), 0);
    const line = 'border border-slate-200 dark:border-slate-700';
    const summary: [string, (k: string, d: Date) => number | string, boolean][] = [
        ['Productive time (hrs)', k => acc(k) ? r2(acc(k)) : '', false],
        ['Gained / Lost', (k, d) => counted(d) ? r2(acc(k) - DAILY_TARGET) : '', true],
        ['Rework (hrs, auto)', k => r2((autoCell[k]?.[14] || 0) * TASK_TYPES[14].weight + (autoCell[k]?.[15] || 0) * TASK_TYPES[15].weight) || '', false],
        ['Count', k => cnt(k) || '', false],
        ['Tasks without a type (set one)', k => unmapped[k] || '', false],
    ];
    const chip = (label: string, value: string | number, tone = '') => (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 shadow-sm">
            <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted">{label}</div>
            <div className={cn('text-xl font-bold', tone)}>{value}</div>
        </div>
    );

    return (
        <div className="flex flex-col h-screen bg-background-light dark:bg-background-dark text-text-main dark:text-text-main-dark font-display overflow-hidden">
            <Header />
            <main className="flex-1 min-h-0 flex flex-col p-6 gap-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold tracking-wide">Daily Log</h1>
                        <p className="text-sm text-text-muted dark:text-text-muted-dark">Tasks that are in review or approved fill in by themselves (blue cells), so there is nothing to type for them. Type only work that isn't on the board. Target {TARGET_LABEL} hrs/day.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <select value={activeDesignerId} onChange={e => setActiveDesignerId(e.target.value)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-bold shadow-sm">
                            {designers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm shadow-sm" />
                        {chip('Month hours', r2(total))}
                        {chip('Net days', r2(net), net < 0 ? 'text-red-600' : 'text-green-600')}
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-sm">
                    <table className="border-separate border-spacing-0 text-sm w-max min-w-full">
                        <thead>
                            <tr>
                                <th className={cn(line, 'sticky top-0 left-0 z-30 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-left text-xs font-bold uppercase tracking-wider min-w-[270px]')}>Task</th>
                                <th className={cn(line, 'sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 px-2 py-2 text-xs font-bold uppercase tracking-wider')}>Hrs</th>
                                {days.map(d => (
                                    <th key={+d} className={cn(line, 'sticky top-0 z-20 min-w-[56px] px-1 py-1.5 text-center text-[11px] font-bold leading-tight',
                                        ds(d) === today ? 'bg-yellow-300 text-slate-900' : wkday(d) ? 'bg-slate-100 dark:bg-slate-800' : 'bg-slate-200 dark:bg-slate-700 text-text-muted')}>
                                        <div className="uppercase tracking-wide">{format(d, 'EEE')}</div>
                                        <div className="text-sm">{format(d, 'd')}</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {ROW_ORDER.map((k, pos) => {
                                const t = TASK_TYPES[k];
                                const zebra = pos % 2 ? 'bg-slate-50 dark:bg-slate-800/50' : 'bg-white dark:bg-slate-900';
                                const misc = false, rework = false;
                                return (
                                    <tr key={k}>
                                        <td className={cn(line, zebra, 'sticky left-0 z-10 px-3 py-1 font-semibold whitespace-nowrap', misc && 'text-red-600', rework && 'text-amber-700 dark:text-amber-400')}>{t.name}</td>
                                        <td className={cn(line, zebra, 'px-2 text-center text-xs text-text-muted')}>{hm(t.mins)}</td>
                                        {days.map(d => {
                                            // shown value = approved tasks (automatic) + anything typed on top
                                            const key = ds(d), typed = cell[key]?.[k] || 0, fromTasks = autoCell[key]?.[k] || 0, v = typed + fromTasks;
                                            return (
                                                <td key={key} className={cn(line, 'p-0', fromTasks ? 'bg-sky-100 dark:bg-sky-900/30' : v ? 'bg-primary/15' : !wkday(d) ? 'bg-slate-100 dark:bg-slate-800' : zebra, key === today && !v && 'bg-yellow-50 dark:bg-yellow-900/10')}>
                                                    <input
                                                        key={v} type="number" min={0} step="any" defaultValue={v || ''}
                                                        title={fromTasks ? `${fromTasks} from tasks in review or approved${typed ? ` + ${typed} typed` : ''}` : undefined}
                                                        onBlur={e => {
                                                            // what is typed is the total for the cell; the approved-task part can't go below what the tasks already give
                                                            const n = Math.max(0, parseFloat(e.target.value) || 0), extra = Math.max(0, n - fromTasks);
                                                            if (extra !== typed) saveCount(activeDesignerId, key, k, extra); else e.target.value = v ? String(v) : '';
                                                        }}
                                                        onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                                                        className={cn('w-14 h-9 text-center bg-transparent outline-none focus:bg-yellow-100 dark:focus:bg-yellow-900/30 focus:ring-2 focus:ring-inset focus:ring-yellow-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', v && 'font-bold', misc && 'text-red-600', rework && 'text-amber-700 dark:text-amber-400')}
                                                    />
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                            {summary.map(([label, f, signed], r) => (
                                <tr key={label}>
                                    <td className={cn(line, 'sticky left-0 z-10 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 font-bold', r === 0 && 'border-t-2 border-t-slate-400 dark:border-t-slate-500')}>{label}</td>
                                    <td className={cn(line, 'bg-slate-100 dark:bg-slate-800', r === 0 && 'border-t-2 border-t-slate-400 dark:border-t-slate-500')} />
                                    {days.map(d => {
                                        const v = f(ds(d), d), neg = signed && v !== '' && Number(v) < 0, pos = signed && v !== '' && Number(v) >= 0;
                                        return (
                                            <td key={+d} className={cn(line, 'px-1 py-1.5 text-center text-xs font-bold', r === 0 && 'border-t-2 border-t-slate-400 dark:border-t-slate-500',
                                                neg ? 'bg-red-50 text-red-600 dark:bg-red-900/20' : pos ? 'bg-green-50 text-green-700 dark:bg-green-900/20' : 'bg-slate-100 dark:bg-slate-800')}>{v}</td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </main>
        </div>
    );
};
