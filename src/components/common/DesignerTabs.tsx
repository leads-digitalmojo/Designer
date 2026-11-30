
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useTaskContext } from '../../context/TaskContext';
import { cn } from '../../utils/cn';

export const DesignerTabs = () => {
    const { designers, activeDesignerId, setActiveDesignerId, setAddDesignerOpen, isAdmin, leaves } = useTaskContext();
    const [notice, setNotice] = useState<string | null>(null); // designer whose leave notice is showing
    const today = format(new Date(), 'yyyy-MM-dd');
    const noticeLeaves = notice ? leaves.filter(l => l.designerId === notice && l.to >= today) : [];
    const fmt = (d: string) => format(parseISO(d), 'EEE, MMM d');

    return (
        <div className="flex-none bg-background-light dark:bg-background-dark pt-4 px-6 border-b border-border-light dark:border-border-dark transition-colors">
            <div className="flex gap-8 overflow-x-auto no-scrollbar">
                {designers.map((designer) => {
                    const isActive = designer.id === activeDesignerId;
                    return (
                        <button
                            key={designer.id}
                            onClick={() => { setActiveDesignerId(designer.id); setNotice(leaves.some(l => l.designerId === designer.id && l.to >= today) ? designer.id : null); }}
                            className={cn(
                                "group flex flex-col items-center justify-center border-b-[3px] pb-3 min-w-[80px] cursor-pointer transition-colors",
                                isActive ? "border-primary" : "border-transparent hover:border-border-light dark:hover:border-border-dark"
                            )}
                        >
                            <p className={cn(
                                "text-sm font-bold tracking-widest uppercase transition-colors",
                                isActive ? "text-text-main dark:text-text-main-dark" : "text-text-muted dark:text-text-muted-dark group-hover:text-text-main dark:group-hover:text-text-main-dark"
                            )}>
                                {designer.name}
                            </p>
                        </button>
                    );
                })}

                {isAdmin && (
                <button
                    onClick={() => setAddDesignerOpen(true)}
                    className="group flex flex-col items-center justify-center border-b-[3px] border-transparent hover:border-border-light dark:hover:border-border-dark pb-3 min-w-[120px] cursor-pointer transition-colors"
                >
                    <div className="flex items-center gap-1 text-text-muted dark:text-text-muted-dark group-hover:text-text-main dark:group-hover:text-text-main-dark transition-colors">
                        <span className="material-symbols-outlined text-[18px] font-bold">add</span>
                        <span className="text-sm font-bold uppercase tracking-widest">Add Member</span>
                    </div>
                </button>
                )}
            </div>
            {noticeLeaves.length > 0 && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40" onClick={() => setNotice(null)}>
                    <div role="alertdialog" onClick={e => e.stopPropagation()} className="bg-surface-light dark:bg-surface-dark border-2 border-amber-400 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
                        <h3 className="text-lg font-bold text-text-main dark:text-text-main-dark">{designers.find(d => d.id === notice)?.name} is on leave</h3>
                        <ul className="mt-3 space-y-1 text-sm font-semibold text-text-main dark:text-text-main-dark">
                            {noticeLeaves.map(l => <li key={l.id}>{l.from === l.to ? fmt(l.from) : `${fmt(l.from)} → ${fmt(l.to)}`}{l.reason && <span className="text-text-muted font-normal"> · {l.reason}</span>}</li>)}
                        </ul>
                        <p className="mt-3 text-xs text-text-muted dark:text-text-muted-dark">Tasks can't be added on these dates.</p>
                        <button onClick={() => setNotice(null)} className="mt-4 w-full bg-primary hover:bg-primary-hover text-slate-900 font-bold text-sm py-2.5 rounded-xl">OK</button>
                    </div>
                </div>
            )}
        </div>
    );
};
