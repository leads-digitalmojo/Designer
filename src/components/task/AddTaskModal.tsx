import { ScopeToggle } from '../common/ScopeToggle';
import toast from 'react-hot-toast';
import { useState } from 'react';
import { useTaskContext } from '../../context/TaskContext';
import { Modal } from '../common/Modal';
import type { Task } from '../../types';
import { format } from 'date-fns';
import { DueOn } from '../common/DueOn';
import { titleFor } from '../../utils/taskType';

/** The form itself. It only exists while the dialog is open, so every opening starts from a clean form. */
const AddTaskForm = ({ defaultDate }: { defaultDate: string }) => {
    const { setAddTaskOpen, addTask, activeDesignerId, brands, typeChoices, scopes, user, leaveOn } = useTaskContext();
    // whoever is signed in is the one assigning the task
    const assignedBy = user?.name || '';
    const [description, setDescription] = useState('');
    const [date, setDate] = useState(defaultDate);
    const [endDate, setEndDate] = useState<string | undefined>();
    const [brand, setBrand] = useState('');
    const [creativeType, setCreativeType] = useState('');
    const defaultScope = scopes.find(s => s.name === 'Social Media')?.name ?? scopes[0]?.name ?? '';
    const [scope, setScope] = useState(defaultScope);
    const [subtasks, setSubtasks] = useState(1);
    const titleValue = titleFor(brand, creativeType);

    const confirmCancel = () => {
        if (window.confirm('Cancel creating this task? Your changes will be discarded.')) {
            setAddTaskOpen(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (leaveOn(activeDesignerId, date)) { toast.error('This designer is on leave on that date'); return; }
        const newTask: Task = {
            id: '', // the real id is assigned when the task is saved
            title: titleValue.trim(),
            description,
            link: '', // Explicit empty string as we removed the field
            status: 'Pending',
            date,
            ...(endDate && endDate > date && { endDate }),
            designerId: activeDesignerId,
            brand,
            creativeType,
            scope,
            subtasks,
            assignedBy: assignedBy,
            assignedByAvatar: undefined,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        addTask(newTask);
        setAddTaskOpen(false);
    };

    return (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                    <label className="block text-[11px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider mb-2 px-1">Task Title</label>
                    <div className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-bold shadow-inner min-h-12">
                        {titleValue || <span className="text-gray-400 dark:text-gray-500">Select a brand and type</span>}
                    </div>
                </div>
                <div>
                    <label className="block text-[11px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider mb-2 px-1">Due On</label>
                    <DueOn date={date} endDate={endDate} onChange={(d, e) => { setDate(d); setEndDate(e); }} />
                </div>
                <div>
                    <label className="block text-[11px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider mb-2 px-1">Assigned By</label>
                    <div className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-bold">{assignedBy}</div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-[10px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-widest mb-2 px-1">Brand</label>
                        <div className="relative">
                            <select
                                value={brand}
                                onChange={(e) => setBrand(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 pr-10 text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all appearance-none cursor-pointer"
                            >
                                <option value="">Select Brand</option>
                                {brands.map((b) => (
                                    <option key={b.id} value={b.name}>{b.name}</option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-900 dark:text-slate-200">
                                <span className="material-symbols-outlined text-[20px] font-bold">expand_more</span>
                            </div>
                        </div>
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-widest mb-2 px-1">Type</label>
                        <div className="relative">
                            <select
                                value={creativeType}
                                onChange={(e) => setCreativeType(e.target.value)}
                                className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 pr-10 text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all appearance-none cursor-pointer"
                            >
                                <option value="">Select Type</option>
                                {typeChoices().map((t) => (
                                    <option key={t.id} value={t.name}>{t.name}</option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-900 dark:text-slate-200">
                                <span className="material-symbols-outlined text-[20px] font-bold">expand_more</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-[11px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider mb-2 px-1">Scope</label>
                    <ScopeToggle value={scope} onChange={setScope} options={scopes.map(s => s.name)} />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl bg-primary/20 border-2 border-primary px-4 py-3">
                    <label htmlFor="subtasks" className="text-xs font-black text-slate-950 dark:text-white uppercase tracking-wider">Sub-tasks done</label>
                    <select
                        id="subtasks"
                        value={subtasks}
                        onChange={(e) => setSubtasks(Number(e.target.value))}
                        className="bg-primary border-2 border-slate-900 rounded-xl px-4 py-2 text-base font-black text-slate-950 focus:outline-none cursor-pointer shadow-sm"
                    >
                        {Array.from({ length: 20 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                </div>

                <div>
                    <label className="block text-[11px] font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider mb-2 px-1">Description</label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Brief details..."
                        rows={3}
                        className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-slate-950 dark:text-white font-semibold placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-primary transition-all resize-none shadow-inner"
                    />
                </div>
                <div className="sticky bottom-0 -mx-5 sm:-mx-8 -mb-5 sm:-mb-8 px-5 sm:px-8 py-4 mt-6 flex justify-end gap-3 bg-background-light dark:bg-background-dark border-t border-border-light dark:border-border-dark">
                    <button
                        type="button"
                        onClick={confirmCancel}
                        className="px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!titleValue || !date}
                        className="px-8 py-2.5 text-xs font-bold uppercase tracking-widest bg-primary text-slate-900 rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20 transition-all active:scale-95"
                    >
                        Create Task
                    </button>
                </div>
            </form>
    );
};

export const AddTaskModal = () => {
    const { isAddTaskOpen, setAddTaskOpen, newTaskDefaults } = useTaskContext();
    const confirmCancel = () => {
        if (window.confirm('Cancel creating this task? Your changes will be discarded.')) {
            setAddTaskOpen(false);
        }
    };
    return (
        <Modal isOpen={isAddTaskOpen} onClose={confirmCancel} title="Create New Task">
            {isAddTaskOpen && <AddTaskForm defaultDate={newTaskDefaults?.date || format(new Date(), 'yyyy-MM-dd')} />}
        </Modal>
    );
};
