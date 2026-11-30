import { useEffect, useState, useMemo } from 'react';
import { useTaskContext } from '../../context/TaskContext';
import { getUpcomingDays } from '../../services/mockData';
import { format, parseISO, isSameDay, isValid } from 'date-fns';
import { cn } from '../../utils/cn';
import { TaskColumn } from './TaskColumn';
import type { Task } from '../../types';
import { usePointEntries } from '../../utils/counts';
import { countPoints, r2, DAILY_TARGET, TARGET_LABEL } from '../../utils/points';
import { OPEN_STATUSES, isSynced, syncedDay, dueDate } from '../../utils/taskType';

export const TaskGrid = () => {
    const { tasks, allTasks, activeDesignerId, registerScrollContainer, filters, lastAddedTaskId, isLoading, isSyncing, leaveOn } = useTaskContext();

    const counts = usePointEntries();

    // Determine which dates to display based on filter
    const displayDates = useMemo(() => {
        if (filters.dateRange.start && filters.dateRange.end) {
            const startStr = filters.dateRange.start;
            const endStr = filters.dateRange.end;

            // Simple string comparison for standard YYYY-MM-DD format is often faster than parsing
            // Check if we need to fall back to week
            if (startStr && endStr) {
                // Return all dates in interval using simple day increment loop
                const dates: string[] = [];
                const curr = parseISO(startStr);
                const last = parseISO(endStr);

                if (isValid(curr) && isValid(last) && curr <= last) {
                    while (curr <= last) {
                        dates.push(format(curr, 'yyyy-MM-dd'));
                        curr.setDate(curr.getDate() + 1);
                    }
                    return dates;
                }
            }
        }
        return getUpcomingDays();
    }, [filters.dateRange]);

    // Default to today, or find today in displayed dates if possible
    const today = new Date();
    const [pickedDateStr, setSelectedDateStr] = useState<string>(
        displayDates.find(d => isSameDay(parseISO(d), today)) || displayDates[0]
    );
    // If the shown dates change (a filter), fall back to the first one
    const selectedDateStr = displayDates.includes(pickedDateStr) ? pickedDateStr : displayDates[0];


    const [isAddingTo, setIsAddingTo] = useState<string | null>(null);

    // Scroll to new task
    useEffect(() => {
        if (lastAddedTaskId) {
            const el = document.getElementById(`task-${lastAddedTaskId}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
            }
        }
    }, [lastAddedTaskId, tasks]);


    const groupedTasks = useMemo(() => {
        const result: Record<string, Task[]> = {};

        const todayStr = format(new Date(), 'yyyy-MM-dd');
        tasks.forEach(t => {
            // Designer Filter
            if (t.designerId !== activeDesignerId) return;

            // Unfinished work from an earlier day is shown only on today (see carriedForward), not again on its old day
            if (t.date < todayStr && OPEN_STATUSES.includes(t.status)) return;

            // A task finished after its assigned day is shown only on the day it was finished (see doneLate), not again as a red copy on its assigned day
            if (isSynced(t) && syncedDay(t) > t.date) return;

            // Status Filter
            if (filters.status.length > 0 && !filters.status.includes(t.status)) return;

            // Date Range Filter
            if (filters.dateRange.start && filters.dateRange.end) {
                const taskDate = t.date;
                if (taskDate < filters.dateRange.start || taskDate > filters.dateRange.end) return;
            }

            if (!result[t.date]) result[t.date] = [];
            result[t.date].push(t);
        });

        return result;
    }, [tasks, activeDesignerId, filters.status, filters.dateRange]);

    // Unfinished work from earlier days is repeated on today's column (oldest first) so nothing is forgotten.
    // It is not shown on its old day any more (see groupedTasks); its assigned date is kept, so "overdue by N days" stays true.
    const carriedForward = useMemo(() => {
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        return allTasks
            .filter(t => t.designerId === activeDesignerId && t.date < todayStr && OPEN_STATUSES.includes(t.status))
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [allTasks, activeDesignerId]);

    // Tasks finished after their assigned day are also shown on the day they were done (blue / green, "done N days late").
    // On their assigned day they stay red and pending.
    const doneLate = useMemo(() => {
        const result: Record<string, Task[]> = {};
        allTasks.forEach(t => {
            if (t.designerId !== activeDesignerId || !isSynced(t)) return;
            const d = syncedDay(t);
            if (d <= dueDate(t)) return;
            if (filters.status.length > 0 && !filters.status.includes(t.status)) return;
            if (filters.dateRange.start && filters.dateRange.end && (d < filters.dateRange.start || d > filters.dateRange.end)) return;
            (result[d] ??= []).push(t);
        });
        return result;
    }, [allTasks, activeDesignerId, filters.status, filters.dateRange]);

    const getTasksForDate = (dateStr: string) => {
        const own = [...(groupedTasks[dateStr] || []), ...(doneLate[dateStr] || [])];
        return dateStr === format(new Date(), 'yyyy-MM-dd') ? [...carriedForward, ...own] : own;
    };

    if (isLoading) {
        return (
            <div className="flex-1 flex items-center justify-center bg-background-light dark:bg-background-dark">
                <div className="flex flex-col items-center gap-4">
                    <div className="size-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-500 animate-pulse">Syncing Task Board...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 relative overflow-hidden bg-background-light dark:bg-background-dark transition-colors duration-300">
            {isSyncing && (
                <div className="absolute top-4 right-8 z-50 flex items-center gap-2 px-3 py-1.5 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-md rounded-full shadow-lg border border-border-light dark:border-border-dark animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="size-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">Syncing</span>
                </div>
            )}
            <div
                ref={registerScrollContainer}
                className="absolute inset-0 overflow-auto custom-scrollbar"
            >
                <div className="min-w-max p-6">
                    <table className="border-collapse w-full">
                        <thead>
                            <tr>
                                {displayDates.map((dateStr, index) => {
                                    const date = parseISO(dateStr);
                                    const isToday = isSameDay(date, today);
                                    const isSelected = dateStr === selectedDateStr;
                                    const onLeave = !!leaveOn(activeDesignerId, dateStr);
                                    // points the active designer logged that day (only for days that have happened)
                                    const dayCounts = counts.filter(c => c.designerId === activeDesignerId && c.date === dateStr);
                                    const dayPts = dateStr <= format(today, 'yyyy-MM-dd') && (date.getDay() % 6 !== 0 || dayCounts.length > 0)
                                        ? r2(dayCounts.reduce((a, c) => a + countPoints(c), 0)) : null;

                                    return (
                                        <th
                                            key={dateStr}
                                            scope="col"
                                            id={isToday ? 'column-today' : undefined}
                                            onClick={() => setSelectedDateStr(dateStr)}
                                            className="sticky top-0 z-20 text-left align-bottom p-0 w-[320px] cursor-pointer bg-background-light dark:bg-background-dark group/header transition-colors"
                                        >
                                            <div className={cn(
                                                "w-full h-full pb-4 transition-colors",
                                                index === 0 ? "pr-4 pl-0" : "px-4",
                                                isSelected ? "bg-background-light dark:bg-background-dark" : "bg-background-light dark:bg-background-dark"
                                            )}>
                                                <div className={cn(
                                                    "rounded-xl border px-4 py-3 flex items-center justify-between gap-2 shadow-sm transition-colors",
                                                    onLeave ? "bg-red-100 dark:bg-red-950/40 border-red-400" : "bg-surface-light dark:bg-surface-dark",
                                                    isToday ? "border-t-4 border-t-primary border-border-light dark:border-border-dark" : isSelected ? "border-primary/50" : "border-border-light dark:border-border-dark hover:border-primary/30"
                                                )}>
                                                    <div className="flex flex-col">
                                                        <span className="text-xs uppercase font-bold tracking-widest flex items-center gap-2 text-text-muted dark:text-text-muted-dark">
                                                            {format(date, 'EEEE')}
                                                            {onLeave && <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">ON LEAVE</span>}
                                                            {isToday && <span className="bg-primary text-slate-900 text-[10px] px-1.5 py-0.5 rounded font-bold">TODAY</span>}
                                                        </span>
                                                        <span className="text-xl font-bold text-text-main dark:text-text-main-dark">{format(date, 'MMM d')}</span>
                                                    </div>
                                                    {dayPts !== null && (
                                                        <div className="text-right">
                                                            <div className={cn('text-sm font-bold', dayPts >= DAILY_TARGET ? 'text-green-700 dark:text-green-400' : 'text-red-600')}>
                                                                {dayPts}<span className="font-medium text-text-muted"> / {TARGET_LABEL}</span>
                                                            </div>
                                                            <div className="text-[11px] text-text-muted">hrs logged</div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="group/row">
                                {displayDates.map((dateStr, index) => (
                                    <td
                                        key={dateStr}
                                        className={cn(
                                            "p-0 align-top transition-colors border-x border-b border-border-light/40 dark:border-border-dark/40",
                                            index === 0 ? "pr-4" : "px-4",
                                            dateStr === selectedDateStr ? "bg-surface-light/20 dark:bg-surface-dark/10" : "bg-transparent"
                                        )}
                                    >
                                        <TaskColumn
                                            dateStr={dateStr}
                                            today={today}
                                            selectedDateStr={selectedDateStr}
                                            setSelectedDateStr={setSelectedDateStr}
                                            tasksForDate={getTasksForDate(dateStr)}
                                            isAddingTo={isAddingTo}
                                            setIsAddingTo={setIsAddingTo}
                                        />
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-background-light dark:from-background-dark to-transparent z-20"></div>
        </div>
    );
};
