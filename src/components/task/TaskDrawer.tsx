import { BrandSelect } from '../common/BrandSelect';
import { ScopeToggle } from '../common/ScopeToggle';
import { statusLabel, titleFor } from '../../utils/taskType';
import { useState } from 'react';
import { useTaskContext } from '../../context/TaskContext';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../utils/cn';
import type { Status } from '../../types';
import { canChangeTaskDates } from '../../constants/admin';
import { format, parseISO } from 'date-fns';
import { DueOn } from '../common/DueOn';
import { iterations } from './TaskCard';

export const TaskDrawer = () => {
    const {
        selectedTask,
        setSelectedTask,
        isDrawerOpen,
        role,
        updateTaskStatus,
        designers,
        activeDesignerId,
        typeChoices,
        scopes,
        addComment
    } = useTaskContext();

    const handleClose = () => setSelectedTask(null);

    const defaultScope = scopes.find(s => s.name === 'Social Media')?.name ?? scopes[0]?.name ?? '';
    // Editing is remembered by task id, so opening a different task leaves edit mode by itself (no effect needed)
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ title: '', description: '', designerId: '', brand: '', creativeType: '', scope: '' });
    const [newComment, setNewComment] = useState('');
    const { updateTask, deleteTask, setSubtasks, user } = useTaskContext();
    const canChangeDate = canChangeTaskDates(user?.kind, user?.name);
    const isEditing = !!selectedTask && editingId === selectedTask.id;
    const startEditing = () => {
        if (!selectedTask) return;
        setEditForm({
            title: selectedTask.title,
            description: selectedTask.description,
            designerId: selectedTask.designerId,
            brand: selectedTask.brand || '',
            creativeType: selectedTask.creativeType || '',
            scope: selectedTask.scope || defaultScope
        });
        setEditingId(selectedTask.id);
    };

    const handleSave = () => {
        if (selectedTask) {
            updateTask({
                id: selectedTask.id,
                ...editForm
            });
            setEditingId(null);
        }
    };

    const handleDelete = () => {
        if (selectedTask && confirm('Are you sure you want to delete this task?')) {
            deleteTask(selectedTask.id);
        }
    };

    const handleAddComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim() || !selectedTask) return;
        await addComment(selectedTask.id, newComment);
        setNewComment('');
    };

    const canEdit = (): boolean => {
        if (!selectedTask) return false;
        if (role === 'Manager') return true;
        // designers can edit and delete any task on their own board, whatever its status or date
        return role === 'Designer' && selectedTask.designerId === activeDesignerId;
    };

    const formatDate = (isoString?: string) => {
        if (!isoString) return '';
        return format(parseISO(isoString), 'MMM d, h:mm a');
    };

    return (
        <AnimatePresence>
            {isDrawerOpen && selectedTask && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-background-light dark:bg-background-dark border-l border-border-light dark:border-border-dark shadow-2xl overflow-y-auto"
                    >
                        <div className="flex flex-col h-full bg-background-light dark:bg-background-dark">
                            <div className="flex items-center justify-between p-6 border-b border-border-light dark:border-border-dark bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur z-10 sticky top-0 transition-colors">
                                <h2 className="text-2xl font-bold text-slate-950 dark:text-white">
                                    {isEditing ? 'EDIT TASK' : 'TASK DETAILS'}
                                </h2>
                                <div className="flex items-center gap-2">
                                    {!isEditing && canEdit() && (
                                        <>
                                            <button
                                                onClick={startEditing}
                                                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white"
                                                title="Edit Task"
                                            >
                                                <span className="material-symbols-outlined font-bold">edit</span>
                                            </button>
                                            {(
                                                <button
                                                    onClick={handleDelete}
                                                    className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-900 dark:text-slate-200 hover:text-red-500"
                                                    title="Delete Task"
                                                >
                                                    <span className="material-symbols-outlined font-bold">delete</span>
                                                </button>
                                            )}
                                        </>
                                    )}
                                    <button
                                        onClick={handleClose}
                                        className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white"
                                    >
                                        <span className="material-symbols-outlined font-bold">close</span>
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 p-6 space-y-8">
                                <div className="space-y-4">
                                    {isEditing ? (
                                        <div className="space-y-4">
                                            <div>
                                                <label className="text-[11px] uppercase font-bold text-slate-900 dark:text-slate-200 tracking-wider mb-2 block">Title</label>
                                                <input
                                                    type="text"
                                                    value={editForm.title}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                                                    className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[11px] uppercase font-bold text-slate-900 dark:text-slate-200 tracking-wider mb-2 block">Description</label>
                                                <textarea
                                                    value={editForm.description}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                                                    rows={4}
                                                    className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-semibold focus:outline-none focus:border-primary transition-all resize-none"
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="text-[11px] uppercase font-bold text-slate-900 dark:text-slate-200 tracking-wider mb-2 block">Brand</label>
                                                    <BrandSelect empty="Select Brand" value={editForm.brand} onChange={(v) => setEditForm(prev => ({ ...prev, brand: v, title: titleFor(v, prev.creativeType) || prev.title }))} className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all appearance-none cursor-pointer" />
                                                </div>
                                                <div>
                                                    <label className="text-[11px] uppercase font-bold text-slate-900 dark:text-slate-200 tracking-wider mb-2 block">Type</label>
                                                    <select
                                                        value={editForm.creativeType}
                                                        onChange={(e) => setEditForm(prev => ({ ...prev, creativeType: e.target.value, title: titleFor(prev.brand, e.target.value) || prev.title }))}
                                                        className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all appearance-none cursor-pointer"
                                                    >
                                                        <option value="">Select Type</option>
                                                        {typeChoices(editForm.creativeType).map(t => (
                                                            <option key={t.id} value={t.name}>{t.name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="text-[11px] uppercase font-bold text-slate-900 dark:text-slate-200 tracking-wider mb-2 block">Scope</label>
                                                <ScopeToggle value={editForm.scope} onChange={(v) => setEditForm(prev => ({ ...prev, scope: v }))} options={scopes.map(s => s.name)} />
                                            </div>

                                            <div className="flex justify-end gap-3 pt-4 border-t border-border-light dark:border-border-dark">
                                                <button
                                                    onClick={() => setEditingId(null)}
                                                    className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    onClick={handleSave}
                                                    className="px-6 py-2 text-xs font-bold uppercase tracking-widest bg-primary text-slate-900 rounded-xl hover:opacity-90 shadow-lg shadow-primary/20 transition-all active:scale-95"
                                                >
                                                    Save Changes
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <h3 className="text-3xl font-bold text-slate-950 dark:text-white leading-tight">{selectedTask.title}</h3>
                                            <div className="text-lg font-semibold text-slate-900 dark:text-slate-200 leading-relaxed whitespace-pre-wrap opacity-90">
                                                {selectedTask.description.split(/(https?:\/\/[^\s]+)/g).map((part, i) => (
                                                    part.match(/(https?:\/\/[^\s]+)/g) ? (
                                                        <a
                                                            key={i}
                                                            href={part}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-slate-950 dark:text-white underline font-bold"
                                                        >
                                                            {part}
                                                        </a>
                                                    ) : part
                                                ))}
                                            </div>
                                            {(selectedTask.brand || selectedTask.creativeType || selectedTask.scope) && (
                                                <div className="flex flex-wrap gap-2 pt-4">
                                                    {selectedTask.brand && (
                                                        <span className="px-3 py-1.5 bg-primary/10 text-slate-950 dark:text-primary-dark border border-primary/20 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-colors">
                                                            {selectedTask.brand}
                                                        </span>
                                                    )}
                                                    {selectedTask.creativeType && (
                                                        <span className="px-3 py-1.5 bg-gray-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 border border-border-light dark:border-border-dark rounded-xl text-[10px] font-bold uppercase tracking-widest transition-colors">
                                                            {selectedTask.creativeType}
                                                        </span>
                                                    )}
                                                    {selectedTask.scope && (
                                                        <span className="px-3 py-1.5 bg-green-500/10 text-green-500 border border-green-500/20 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-colors">
                                                            {selectedTask.scope}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                <div className="space-y-4 pt-4">
                                    <div className="flex flex-wrap gap-2">
                                        {(['Pending', 'Pending Approval', 'Rework', 'Changes', 'Approved'] as Status[]).map((status) => {
                                            const isActive = selectedTask.status === status;

                                            // Determine if button should be disabled
                                            let isStatusDisabled = isEditing;

                                            // Permission Logic:
                                            // Designers can move to Pending or Pending Approval
                                            // Managers can do everything
                                            if (role === 'Designer') {
                                                if (status === 'Rework' || status === 'Changes' || status === 'Approved') isStatusDisabled = true;
                                            }

                                            return (
                                                <button
                                                    key={status}
                                                    onClick={() => updateTaskStatus(selectedTask.id, status)}
                                                    disabled={isStatusDisabled}
                                                    className={cn(
                                                        "flex-1 px-4 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all duration-300 flex items-center justify-center gap-2",
                                                        isActive
                                                            ? status === 'Pending'
                                                                ? "bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20"
                                                                : status === 'Pending Approval'
                                                                    ? "bg-blue-500 text-white border-blue-500 shadow-lg shadow-blue-500/20"
                                                                    : status === 'Approved'
                                                                        ? "bg-green-800 text-white border-green-800 shadow-lg shadow-green-800/30"
                                                                        : status === 'Changes'
                                                                            ? "bg-purple-500 text-white border-purple-500 shadow-lg shadow-purple-500/20"
                                                                            : "bg-amber-500 text-white border-amber-500 shadow-lg shadow-amber-500/20"
                                                            : "bg-gray-50 dark:bg-slate-800/50 border-border-light dark:border-border-dark text-slate-900 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors",
                                                        isStatusDisabled && "opacity-30 cursor-not-allowed"
                                                    )}
                                                >
                                                    {statusLabel(status, selectedTask.creativeType)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Comments Section */}
                                <div className="pt-8 border-t border-border-light dark:border-border-dark space-y-6">
                                    <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-900 dark:text-slate-200">Notes & Feedback</h4>

                                    <form onSubmit={handleAddComment} className="relative">
                                        <textarea
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            placeholder="Add a note or feedback..."
                                            className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-sm text-slate-950 dark:text-white font-medium focus:outline-none focus:border-primary transition-all resize-none min-h-[80px]"
                                        />
                                        <button
                                            type="submit"
                                            disabled={!newComment.trim()}
                                            className="absolute bottom-3 right-3 p-2 bg-primary text-slate-900 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-all active:scale-95"
                                        >
                                            <span className="material-symbols-outlined font-bold text-sm">send</span>
                                        </button>
                                    </form>

                                    <div className="space-y-4">
                                        {selectedTask.comments && selectedTask.comments.length > 0 ? (
                                            [...selectedTask.comments].reverse().map((comment) => (
                                                <div key={comment.id} className="bg-gray-50 dark:bg-slate-800/30 rounded-xl p-4 border border-border-light/50 dark:border-border-dark/30">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="flex items-center gap-2">
                                                            {comment.authorAvatar ? (
                                                                <img src={comment.authorAvatar} alt={comment.author} className="size-5 rounded-full object-cover" />
                                                            ) : (
                                                                <div className="size-5 rounded-full bg-primary/20 flex items-center justify-center text-[8px] font-bold text-slate-900 dark:text-primary">
                                                                    {comment.author[0]}
                                                                </div>
                                                            )}
                                                            <span className="text-xs font-bold text-slate-950 dark:text-white">{comment.author}</span>
                                                        </div>
                                                        <span className="text-[10px] text-slate-500 font-medium">
                                                            {format(parseISO(comment.timestamp), 'MMM d, h:mm a')}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                                                        {comment.text}
                                                    </p>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="text-center py-4 opacity-40">
                                                <p className="text-xs font-medium italic">No notes yet</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-6 pt-8 border-t border-border-light dark:border-border-dark">
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">Assigned to</label>
                                        <div className="mt-2 text-slate-950 dark:text-white transition-colors">
                                            <div className="relative">
                                                <select
                                                    value={selectedTask.designerId}
                                                    disabled={role === 'Designer' && selectedTask.designerId !== activeDesignerId}
                                                    onChange={(e) => {
                                                        const newDesignerId = e.target.value;
                                                        updateTask({ id: selectedTask.id, designerId: newDesignerId });
                                                        setEditForm(prev => ({ ...prev, designerId: newDesignerId }));
                                                    }}
                                                    className={cn(
                                                        "w-full pl-10 pr-8 py-2.5 bg-gray-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 border border-border-light dark:border-border-dark rounded-xl text-slate-950 dark:text-white text-sm font-bold focus:outline-none transition-all appearance-none cursor-pointer",
                                                        role === 'Designer' && selectedTask.designerId !== activeDesignerId && "opacity-50 cursor-not-allowed"
                                                    )}
                                                >
                                                    {designers.map(d => (
                                                        <option key={d.id} value={d.id}>{d.name}</option>
                                                    ))}
                                                </select>
                                                <div className="absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none">
                                                    {(() => {
                                                        const d = designers.find(des => des.id === selectedTask.designerId);
                                                        return d?.avatar ? (
                                                            <div className="size-5 rounded-full bg-cover bg-center" style={{ backgroundImage: `url("${d.avatar}")` }}></div>
                                                        ) : (
                                                            <div className="size-5 rounded-full bg-primary/20 flex items-center justify-center text-slate-950 dark:text-primary text-[10px] font-bold">
                                                                {d?.name?.[0] || 'D'}
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-900">
                                                    <span className="material-symbols-outlined text-sm">expand_more</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">Assigned By</label>
                                        <div className="mt-2">
                                            <div className="flex items-center gap-3 w-full px-3 py-2.5 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-lg">
                                                {selectedTask.assignedByAvatar ? (
                                                    <div className="size-5 rounded-full bg-cover bg-center" style={{ backgroundImage: `url("${selectedTask.assignedByAvatar}")` }}></div>
                                                ) : (
                                                    <div className="size-5 rounded-full bg-gray-200 dark:bg-slate-700 border border-border-light dark:border-border-dark flex items-center justify-center text-[10px] font-bold text-slate-900 dark:text-slate-200">
                                                        {selectedTask.assignedBy?.[0] || '?'}
                                                    </div>
                                                )}
                                                <span className="text-sm font-bold text-slate-950 dark:text-white truncate">{selectedTask.assignedBy || 'Unknown'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Brand</label>
                                        <div className="mt-1">
                                            <div className="relative">
                                                <BrandSelect value={selectedTask.brand || ''} onChange={(newBrand) => {
                                                    const title = titleFor(newBrand, selectedTask.creativeType) || selectedTask.title;
                                                    updateTask({ id: selectedTask.id, brand: newBrand, title });
                                                    setEditForm(prev => ({ ...prev, brand: newBrand, title }));
                                                }} className="w-full pl-3 pr-8 py-2.5 bg-gray-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 border border-border-light dark:border-border-dark rounded-xl text-slate-950 dark:text-white text-sm font-bold focus:outline-none transition-all appearance-none cursor-pointer" />
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Type</label>
                                        <div className="mt-1">
                                            <div className="relative">
                                                <select
                                                    value={selectedTask.creativeType || ''}
                                                    onChange={(e) => {
                                                        const newType = e.target.value;
                                                        const title = titleFor(selectedTask.brand, newType) || selectedTask.title;
                                                        updateTask({ id: selectedTask.id, creativeType: newType, title });
                                                        setEditForm(prev => ({ ...prev, creativeType: newType, title }));
                                                    }}
                                                    className="w-full pl-3 pr-8 py-2.5 bg-gray-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 border border-border-light dark:border-border-dark rounded-xl text-slate-950 dark:text-white text-sm font-bold focus:outline-none transition-all appearance-none cursor-pointer"
                                                >
                                                    <option value="">None</option>
                                                    {typeChoices(selectedTask.creativeType).map(t => (
                                                        <option key={t.id} value={t.name}>{t.name}</option>
                                                    ))}
                                                </select>
                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-900 dark:text-slate-200">
                                                    <span className="material-symbols-outlined text-sm">expand_more</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {role === 'Manager' && (
                                        <label className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-600 cursor-pointer">
                                            <input type="checkbox" checked={!!selectedTask.priority} onChange={e => updateTask({ id: selectedTask.id, priority: e.target.checked })} className="size-4 accent-red-600" />
                                            Priority (turns the task red)
                                        </label>
                                    )}
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Scope</label>
                                        <div className="mt-1">
                                            <ScopeToggle compact value={selectedTask.scope || defaultScope} onChange={(v) => { updateTask({ id: selectedTask.id, scope: v }); setEditForm(prev => ({ ...prev, scope: v })); }} options={scopes.map(s => s.name)} />
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/20 border-2 border-primary px-4 py-3">
                                        <label htmlFor="drawer-subtasks" className="text-xs font-black uppercase tracking-wider text-slate-950 dark:text-white">Sub-tasks done</label>
                                        <select
                                            id="drawer-subtasks"
                                            value={selectedTask.subtasks ?? 1}
                                            onChange={e => setSubtasks(selectedTask.id, Number(e.target.value))}
                                            className="bg-primary border-2 border-slate-900 rounded-xl px-4 py-2 text-base font-black text-slate-950 focus:outline-none cursor-pointer shadow-sm"
                                        >
                                            {Array.from({ length: Math.max(20, selectedTask.subtasks ?? 1) }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                                        </select>
                                    </div>
                                    {iterations(selectedTask) !== null && <div className="flex items-center justify-between gap-3 rounded-xl bg-violet-50 dark:bg-violet-900/20 border-2 border-violet-300 dark:border-violet-700 px-4 py-3">
                                        <span className="text-xs font-black uppercase tracking-wider text-slate-950 dark:text-white">Iterations</span>
                                        <span className="text-base font-black text-violet-700 dark:text-violet-300">{iterations(selectedTask)}</span>
                                    </div>}
                                    <div>
                                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Due On</label>
                                        <div className="mt-1">
                                            <DueOn date={selectedTask.date} endDate={selectedTask.endDate} onChange={(d, e) => updateTask({ id: selectedTask.id, date: d, endDate: e })} />
                                        </div>
                                    </div>
                                    {canChangeDate && (
                                        <div>
                                            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Change Task Date</label>
                                            <div className="mt-1 flex items-center gap-2 px-3 py-2.5 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl">
                                                <span className="material-symbols-outlined text-slate-900 dark:text-slate-200 text-sm">edit_calendar</span>
                                                <input
                                                    type="date"
                                                    value={selectedTask.date}
                                                    onChange={e => { if (e.target.value && e.target.value !== selectedTask.date) updateTask({ id: selectedTask.id, date: e.target.value }); }}
                                                    className="bg-transparent text-slate-950 dark:text-white text-sm font-bold tracking-widest outline-none"
                                                />
                                            </div>
                                        </div>
                                    )}
                                    {selectedTask.originalDate && selectedTask.originalDate !== selectedTask.date && (
                                        <div>
                                            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200 mb-1 block">Originally Assigned</label>
                                            <div className="mt-1 flex items-center gap-2 px-3 py-2.5 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl">
                                                <span className="material-symbols-outlined text-slate-900 dark:text-slate-200 text-sm">history</span>
                                                <span className="text-slate-950 dark:text-white text-sm font-bold uppercase tracking-widest">{selectedTask.originalDate}</span>
                                            </div>
                                        </div>
                                    )}
                                    {selectedTask.updatedAt && (
                                        <div className="col-span-2">
                                            <label className="text-xs text-slate-900">Last updated</label>
                                            <p className="text-xs text-slate-950 mt-0.5">{formatDate(selectedTask.updatedAt)}</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="p-4 border-t border-border-light dark:border-border-dark bg-gray-50/50 dark:bg-background-dark/50 text-center text-xs text-slate-900 dark:text-slate-200 opacity-60">
                                Task ID: {selectedTask.id} | Mode: {role}
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
