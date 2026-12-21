import { memo } from 'react';
import type { Task } from '../../types';
import { cn } from '../../utils/cn';
import { useTaskContext } from '../../context/TaskContext';

import { statusLabel, typeStyle } from '../../utils/taskType';
import { differenceInCalendarDays, parseISO, format } from 'date-fns';

/**
 * `carried`: an unfinished task from an earlier day, shown again on today's column.
 * `lateDays`: a task finished (in review / approved) that many days after its assigned day; shown on the day it was done.
 * `ghost`: the same task on its assigned day, which stays red and pending as it was that day.
 */
/** Iterations = comments on the task. Only counted for tasks created after this went live; older tasks get null (not shown). */
const ITERATIONS_FROM = '2026-12-08T12:57:00Z';
// eslint-disable-next-line react-refresh/only-export-components
export const iterations = (t: Task) => (t.createdAt ?? '') >= ITERATIONS_FROM ? t.comments?.length ?? 0 : null;

export const TaskCard = memo(({ task, carried = false, rolling = false, lateDays = 0, ghost = false }: { task: Task; carried?: boolean; rolling?: boolean; lateDays?: number; ghost?: boolean }) => {
    const status = ghost ? 'Pending' : task.status;
    const { setSelectedTask, viewMode, updateTask, managers } = useTaskContext();

    const statusColors = {
        Pending: {
            border: 'border-red-500',
            badge: 'bg-red-500/10 text-red-500 border-red-500/20',
            dot: 'bg-red-500',
            icon: null
        },
        'Pending Approval': {
            border: 'border-blue-500',
            badge: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
            dot: 'bg-blue-500',
            icon: 'hourglass_empty'
        },
        Approved: {
            border: 'border-green-800',
            badge: 'bg-green-800/15 text-green-800 dark:text-green-400 border-green-800/40',
            dot: 'bg-green-800',
            icon: 'check_circle'
        },
        Changes: {
            border: 'border-purple-500',
            badge: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
            dot: 'bg-purple-500',
            icon: null
        },
        Rework: {
            border: 'border-amber-500',
            badge: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
            dot: 'bg-amber-500',
            icon: 'refresh'
        }
    };

    const currentStyle = statusColors[status] || statusColors.Pending;
    const isCompact = viewMode === 'compact';
    const daysLate = carried ? differenceInCalendarDays(new Date(), parseISO(task.endDate || task.date)) : 0;
    const type = typeStyle(task.creativeType);

    const handleAssignByChange = (newValue: string) => {
        updateTask({
            id: task.id,
            assignedBy: newValue,
            assignedByAvatar: null // Clear avatar when manually changing name
        });
    };

    const statusChip = (
        <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold uppercase tracking-wide border whitespace-nowrap shrink-0", isCompact ? "text-[10px]" : "text-[11px]", currentStyle.badge)}>
            {currentStyle.dot && <span className={cn("size-1.5 rounded-full", currentStyle.dot)}></span>}
            {currentStyle.icon && !isCompact && <span className="material-symbols-outlined text-[14px]">{currentStyle.icon}</span>}
            {statusLabel(status, task.creativeType)}
        </span>
    );

    const assigner = task.assignedBy && (
        <div className="flex items-center gap-2 min-w-0">
            <div className={cn("relative rounded-full bg-cover bg-center border border-border-light dark:border-border-dark shrink-0", isCompact ? "size-4" : "size-6")}
                style={task.assignedByAvatar ? { backgroundImage: `url("${task.assignedByAvatar}")` } : { backgroundColor: '#e2e8f0' }}
                title={`Assigned by: ${task.assignedBy}`}
            >
                {!task.assignedByAvatar && <span className={cn("flex items-center justify-center w-full h-full font-bold text-slate-900", isCompact ? "text-[8px]" : "text-[10px]")}>{task.assignedBy[0]}</span>}
                <select
                    value={task.assignedBy || ''}
                    onChange={(e) => handleAssignByChange(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    title={`Assigned by: ${task.assignedBy || 'Unknown'} (Click to change)`}
                >
                    <option value="" disabled>Select</option>
                    {(managers.includes(task.assignedBy) || !task.assignedBy ? managers : [task.assignedBy, ...managers]).map(name => (
                        <option key={name} value={name}>{name}</option>
                    ))}
                </select>
            </div>
            {!isCompact && <span className="text-xs text-text-muted dark:text-text-muted-dark truncate">{task.assignedBy}</span>}
        </div>
    );

    return (
        <div
            onClick={() => setSelectedTask(task)}
            className={cn(
                "group relative flex flex-col min-w-0 rounded-xl border hover:shadow-lg transition-all cursor-pointer",
                status === 'Approved'
                    ? "bg-green-200 dark:bg-green-900/50 border-2 border-green-800"
                    : status === 'Pending Approval'
                    ? "bg-blue-50 dark:bg-blue-950/30 border-2 border-blue-500"
                    : carried || ghost || task.priority
                    ? "bg-red-50 dark:bg-red-950/30 border-2 border-red-500"
                    : "bg-surface-light dark:bg-surface-dark border-border-light dark:border-border-dark",
                isCompact ? "p-2 gap-1 mb-2" : "p-4 gap-2 mb-3"
            )}
        >
            {task.priority && status !== 'Approved' && status !== 'Pending Approval' && (
                <div className={cn("flex items-center gap-1 font-black uppercase tracking-wide text-red-700 dark:text-red-300", isCompact ? "text-[10px]" : "text-xs mb-1")}>
                    <span className="material-symbols-outlined text-[14px]">priority_high</span>Priority
                </div>
            )}
            {lateDays > 0 && (
                <div className={cn("flex flex-wrap items-center justify-between gap-x-2 font-bold", status === 'Approved' ? "text-green-900 dark:text-green-200" : "text-blue-700 dark:text-blue-300", isCompact ? "text-[10px]" : "text-xs mb-1")}>
                    <span>Assigned {format(parseISO(task.originalDate || task.date), 'MMM d')}</span>
                    <span className="uppercase tracking-wide">Done {lateDays} day{lateDays > 1 ? 's' : ''} late</span>
                </div>
            )}
            {rolling && (
                <div className={cn("flex flex-wrap items-center justify-between gap-x-2 font-bold text-slate-700 dark:text-slate-300", isCompact ? "text-[10px]" : "text-xs mb-1")}>
                    <span>Assigned {format(parseISO(task.date), 'MMM d')}</span>
                    <span className="uppercase tracking-wide">{task.endDate === format(new Date(), 'yyyy-MM-dd') ? 'Due today' : `Due ${format(parseISO(task.endDate!), 'MMM d')}`}</span>
                </div>
            )}
            {!carried && !rolling && !lateDays && task.endDate && task.endDate > task.date && (
                <div className={cn("font-bold text-slate-600 dark:text-slate-300", isCompact ? "text-[10px]" : "text-xs mb-1")}>
                    {format(parseISO(task.date), 'MMM d')} – {format(parseISO(task.endDate), 'MMM d')}
                </div>
            )}
            {carried && (
                <div className={cn("flex flex-wrap items-center justify-between gap-x-2 font-bold text-red-700 dark:text-red-300", isCompact ? "text-[10px]" : "text-xs mb-1")}>
                    <span>Assigned {format(parseISO(task.originalDate || task.date), 'MMM d')}</span>
                    <span className="uppercase tracking-wide">{daysLate > 0 ? `Overdue by ${daysLate} day${daysLate > 1 ? 's' : ''}` : 'Due today'}</span>
                </div>
            )}

            <div className="flex justify-between items-start gap-2">
                <h3 className={cn("min-w-0 flex-1 font-bold text-slate-950 dark:text-white leading-snug break-words", isCompact ? "text-xs" : "text-sm")}>{task.title}</h3>
                {task.creativeType && (
                    <span className={cn("shrink-0 max-w-[48%] px-2 py-0.5 rounded border font-bold uppercase tracking-wide text-center leading-tight break-words", isCompact ? "text-[9px]" : "text-[11px]", type.chip)} title={task.creativeType}>
                        {task.creativeType}
                    </span>
                )}
            </div>

            {!isCompact && (
                <p className="text-xs text-slate-900 dark:text-slate-200 leading-relaxed line-clamp-3">
                    {task.description.split(/(https?:\/\/[^\s]+)/g).map((part, i) => (
                        part.match(/(https?:\/\/[^\s]+)/g) ? (
                            <a key={i} href={part} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                                className="text-slate-950 dark:text-white underline relative z-10 font-bold">{part}</a>
                        ) : part
                    ))}
                </p>
            )}

            {!isCompact && (task.brand || task.scope || (task.reworkCount || 0) > 0 || iterations(task) !== null) && (
                <div className="flex flex-wrap gap-1">
                    {task.brand && (
                        <span className="px-2 py-0.5 bg-primary text-slate-900 border border-primary/20 rounded text-[11px] font-bold uppercase tracking-wide shadow-sm">{task.brand}</span>
                    )}
                    {task.scope && (
                        <span className="px-1.5 py-0.5 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border border-green-200 dark:border-green-800 rounded text-[11px] font-bold uppercase tracking-wide">{task.scope}</span>
                    )}
                    <span className="px-2 py-0.5 bg-slate-900 dark:bg-primary text-white dark:text-slate-950 border border-slate-900 dark:border-primary rounded text-[11px] font-black uppercase tracking-wide shadow-sm">Sub-tasks: {task.subtasks ?? 1}</span>
                    {iterations(task) !== null && (
                        <span className="px-1.5 py-0.5 bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 rounded text-[11px] font-bold uppercase tracking-wide">Iterations: {iterations(task)}</span>
                    )}
                    {(task.reworkCount || 0) > 0 && (
                        <span className="px-1.5 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded text-[11px] font-bold uppercase tracking-wide flex items-center gap-1">
                            <span className="material-symbols-outlined text-[11px]">refresh</span>
                            {task.reworkCount} Rework{task.reworkCount! > 1 ? 's' : ''}{task.reworkedAt ? ` · sent back ${format(parseISO(task.reworkedAt), 'MMM d')}` : ''}
                        </span>
                    )}
                </div>
            )}

            <div className={cn("flex items-center justify-between gap-2", !isCompact && "mt-1 pt-2 border-t border-border-light dark:border-border-dark")}>
                {assigner || <span />}
                {statusChip}
            </div>
        </div>
    );
});
