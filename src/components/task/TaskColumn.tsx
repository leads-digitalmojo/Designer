import { ScopeToggle } from '../common/ScopeToggle';
import { BrandSelect } from '../common/BrandSelect';
import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTaskContext } from '../../context/TaskContext';
import { TaskCard } from './TaskCard';
import { DueOn } from '../common/DueOn';
import { cn } from '../../utils/cn';
import { canChangeTaskDates } from '../../constants/admin';
import { parseISO, differenceInCalendarDays } from 'date-fns';
import type { Task } from '../../types';
import { titleFor, isSynced, syncedDay, dueDate } from '../../utils/taskType';

interface TaskColumnProps {
    dateStr: string;
    today: Date;
    selectedDateStr: string;
    setSelectedDateStr: (d: string) => void;
    tasksForDate: Task[];
    isAddingTo: string | null;
    setIsAddingTo: (d: string | null) => void;
}

export const TaskColumn = ({
    dateStr,
    selectedDateStr,
    setSelectedDateStr,
    tasksForDate,
    isAddingTo,
    setIsAddingTo,
}: TaskColumnProps) => {
    const { tasks, updateTask, addTask, activeDesignerId, typeChoices, scopes, user, leaveOn } = useTaskContext();
    // account managers who signed in with a name outside the fixed list are added to the dropdown
    // whoever is signed in is the one assigning the task
    const assignedByName = user?.name || '';
    const [inlineDesc, setInlineDesc] = useState('');
    const [inlineBrand, setInlineBrand] = useState('');
    const [inlineCreativeType, setInlineCreativeType] = useState('');
    const defaultScope = scopes.find(s => s.name === 'Social Media')?.name ?? scopes[0]?.name ?? '';
    const [inlineScope, setInlineScope] = useState(defaultScope);
    const [inlinePriority, setInlinePriority] = useState(false);
    const [inlineSubtasks, setInlineSubtasks] = useState(1);
    const [inlineEnd, setInlineEnd] = useState<string | undefined>();
    const titleValue = titleFor(inlineBrand, inlineCreativeType);

    // The add-task form floats beside the Add Task button (right side; left if no room).
    const FORM_W = 420, FORM_H = 640;
    const wrapRef = useRef<HTMLDivElement>(null);
    const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
    // the spot is measured when the button is clicked
    const openForm = () => {
        if (wrapRef.current) {
            const r = wrapRef.current.getBoundingClientRect();
            const left = r.right + 12 + FORM_W <= window.innerWidth ? r.right + 12 : Math.max(8, r.left - FORM_W - 12);
            setPos({ top: Math.max(16, Math.min(r.top, window.innerHeight - FORM_H - 16)), left });
        }
        setIsAddingTo(dateStr);
    };

    const leave = leaveOn(activeDesignerId, dateStr);
    const canAdd = true; // managers and designers can add on any day
    const isSelected = dateStr === selectedDateStr;

    const handleDragStart = (e: React.DragEvent, taskId: string) => {
        e.dataTransfer.setData('taskId', taskId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = async (e: React.DragEvent, targetDate: string) => {
        e.preventDefault();
        const taskId = e.dataTransfer.getData('taskId');
        const task = tasks.find(t => t.id === taskId);

        if (task && task.date !== targetDate && canChangeTaskDates(user?.kind, user?.name)) {
            updateTask({
                id: taskId,
                date: targetDate
            });
        }
    };

    const handleInlineSubmit = () => {
        if (!titleValue.trim()) return;

        const newTask: Task = {
            id: '', // the real id is assigned when the task is saved
            title: titleValue.trim(),
            description: inlineDesc.trim(),
            link: '',
            status: 'Pending',
            date: dateStr,
            ...(inlineEnd && inlineEnd > dateStr && { endDate: inlineEnd }),
            designerId: activeDesignerId,
            brand: inlineBrand,
            creativeType: inlineCreativeType,
            scope: inlineScope,
            subtasks: inlineSubtasks,
            ...(inlinePriority && { priority: true }),
            assignedBy: assignedByName,
            assignedByAvatar: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        addTask(newTask);
        resetInlineForm();
    };

    const resetInlineForm = () => {
        setIsAddingTo(null);
        setInlineDesc('');
        setInlineBrand('');
        setInlineCreativeType('');
        setInlineScope(defaultScope);
        setInlinePriority(false);
        setInlineSubtasks(1);
        setInlineEnd(undefined);
    };

    const confirmCancelInline = () => {
        if (window.confirm('Cancel creating this task? Your changes will be discarded.')) {
            resetInlineForm();
        }
    };

    const onDescKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleInlineSubmit();
        } else if (e.key === 'Escape') {
            confirmCancelInline();
        }
    };

    return (
        <div
            onClick={() => setSelectedDateStr(dateStr)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, dateStr)}
            className={cn(
                "min-h-[500px] transition-colors",
                leave ? "bg-red-100 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/40" : isSelected ? "bg-surface-dark/5 dark:bg-surface-light/5" : "hover:bg-surface-dark/5 dark:hover:bg-surface-light/5"
            )}
        >
            <div className="p-2 space-y-3">
                {tasksForDate.length > 0 ? (
                    tasksForDate.map(task => (
                        <div
                            id={`task-${task.id}`}
                            key={task.id}
                            draggable={canChangeTaskDates(user?.kind, user?.name)}
                            onDragStart={(e) => handleDragStart(e, task.id)}
                            className="cursor-grab active:cursor-grabbing"
                        >
                            <TaskCard
                                task={task}
                                carried={dueDate(task) < dateStr && !isSynced(task)}
                                rolling={task.date < dateStr && dueDate(task) >= dateStr && !isSynced(task)}
                                lateDays={dueDate(task) < dateStr && isSynced(task) ? differenceInCalendarDays(parseISO(dateStr), parseISO(dueDate(task))) : 0}
                                ghost={task.date === dateStr && isSynced(task) && syncedDay(task) > dueDate(task)}
                            />
                        </div>
                    ))
                ) : (
                    <div className="flex flex-col items-center justify-center p-8 text-center opacity-30 pointer-events-none">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">No tasks</span>
                    </div>
                )}
                {canAdd && leave && (
                    <div className="mt-2 py-3 rounded-xl border-2 border-dashed border-red-400 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-[11px] font-bold uppercase tracking-widest text-center" title={leave.reason}>
                        On leave
                    </div>
                )}
                {canAdd && !leave && (
                    <div className="mt-2 group/add" ref={wrapRef}>

                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    openForm();
                                }}
                                className="w-full py-3 border-2 border-dashed border-border-light dark:border-border-dark/30 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:border-primary hover:bg-primary/10 focus-visible:text-slate-950 dark:focus-visible:text-white transition-all text-[11px] font-bold uppercase tracking-widest flex items-center justify-center gap-2 group/btn"
                            >
                                <span className="text-xl transition-transform group-hover/btn:scale-125">+</span>
                                Add Task
                            </button>
                        {isAddingTo === dateStr && pos && createPortal(
                            <>
                            <div className="fixed inset-0 z-40 bg-slate-900/40" aria-hidden="true" />
                            <div style={{ position: 'fixed', top: pos.top, width: Math.min(FORM_W, window.innerWidth - 16), left: Math.max(8, Math.min(pos.left, window.innerWidth - Math.min(FORM_W, window.innerWidth - 16) - 8)), maxHeight: window.innerHeight - pos.top - 16 }} className="z-50 overflow-y-auto rounded-xl shadow-[0_24px_60px_rgba(15,23,42,0.45)]">

                            <div className="bg-surface-light dark:bg-surface-dark border-2 border-primary rounded-xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200 transition-colors">
                                <div className="space-y-5">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-tight">Brand</label>
                                            <BrandSelect value={inlineBrand} onChange={setInlineBrand} className="w-full text-sm font-bold text-slate-950 dark:text-white bg-gray-50 dark:bg-slate-800 border border-border-light dark:border-border-dark rounded-md px-3 py-2.5 outline-none focus:border-primary cursor-pointer transition-colors" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-tight">Type</label>
                                            <select
                                                value={inlineCreativeType}
                                                onChange={(e) => setInlineCreativeType(e.target.value)}
                                                className="w-full text-sm font-bold text-slate-950 dark:text-white bg-gray-50 dark:bg-slate-800 border border-border-light dark:border-border-dark rounded-md px-3 py-2.5 outline-none focus:border-primary cursor-pointer transition-colors"
                                            >
                                                <option value="">None</option>
                                                {typeChoices().map(t => (
                                                    <option key={t.id} value={t.name}>{t.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-tight">Scope</label>
                                        <ScopeToggle compact value={inlineScope} onChange={setInlineScope} options={scopes.map(s => s.name)} />
                                    </div>
                                    <div className="flex items-center justify-between gap-3 rounded-lg bg-primary/20 border-2 border-primary px-3 py-2">
                                        <label htmlFor={`inline-subtasks-${dateStr}`} className="text-xs font-black text-slate-950 dark:text-white uppercase tracking-tight">Sub-tasks done</label>
                                        <select
                                            id={`inline-subtasks-${dateStr}`}
                                            value={inlineSubtasks}
                                            onChange={e => setInlineSubtasks(Number(e.target.value))}
                                            className="bg-primary border-2 border-slate-900 rounded-md px-3 py-1 text-base font-black text-slate-950 cursor-pointer shadow-sm"
                                        >
                                            {Array.from({ length: 20 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-tight">Due on</label>
                                        <DueOn lockStart date={dateStr} endDate={inlineEnd} onChange={(_, e) => setInlineEnd(e)} />
                                    </div>
                                    <label className="flex items-center gap-2 text-xs font-black uppercase tracking-tight text-red-600 cursor-pointer">
                                        <input type="checkbox" checked={inlinePriority} onChange={e => setInlinePriority(e.target.checked)} className="size-4 accent-red-600" />
                                        Priority (turns the task red)
                                    </label>
                                </div>
                                <div className="text-lg font-bold text-slate-950 dark:text-white">
                                    {titleValue || <span className="text-gray-400 dark:text-gray-500">Select a brand and type</span>}
                                </div>
                                <textarea
                                    rows={5}
                                    placeholder="Add description..."
                                    className="w-full text-sm text-slate-950 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 outline-none resize-none bg-gray-50 dark:bg-slate-800/50 rounded-lg p-3.5 transition-colors"
                                    id={`inline-desc-${dateStr}`}
                                    value={inlineDesc}
                                    onChange={(e) => setInlineDesc(e.target.value)}
                                    onKeyDown={onDescKeyDown}
                                ></textarea>

                                <div className="space-y-5 pt-4 border-t border-border-light dark:border-border-dark">
                                    <div className="flex items-center gap-3">
                                        <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-tight w-20">Assigner</label>
                                        <div className="flex-1 text-[11px] font-bold text-slate-950 dark:text-white bg-gray-50 dark:bg-slate-800 border border-border-light dark:border-border-dark rounded-md px-2 py-1.5 truncate">{assignedByName}</div>
                                    </div>

                                </div>

                                <div className="sticky bottom-0 -mx-6 -mb-6 px-6 py-4 mt-2 flex gap-3 bg-surface-light dark:bg-surface-dark border-t border-border-light dark:border-border-dark">
                                    <button
                                        onClick={handleInlineSubmit}
                                        className="flex-1 bg-primary hover:bg-primary-hover text-slate-950 text-sm font-black uppercase tracking-widest py-3.5 rounded-lg transition-all shadow-lg active:scale-95"
                                    >
                                        Create Task
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            confirmCancelInline();
                                        }}
                                        className="px-5 text-slate-500 hover:text-red-500 text-xs font-bold uppercase tracking-widest transition-colors"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>

                            </div>
                            </>,
                            document.body
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
