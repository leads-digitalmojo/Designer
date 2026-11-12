import { useState } from 'react';
import { useTaskContext } from '../../context/TaskContext';
import { cn } from '../../utils/cn';

/** Brand dropdown with a search box: shows every brand, typing narrows the list. */
export const BrandSelect = ({ value, onChange, empty = 'None', className }: { value: string; onChange: (v: string) => void; empty?: string; className?: string }) => {
    const { brands } = useTaskContext();
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const shown = brands.filter(b => b.name.toLowerCase().includes(q.trim().toLowerCase()));
    const pick = (v: string) => { onChange(v); setOpen(false); setQ(''); };
    const close = () => { setOpen(false); setQ(''); };

    return (
        <div className="relative" onKeyDown={e => e.key === 'Escape' && (e.stopPropagation(), close())}>
            <button type="button" onClick={() => setOpen(o => !o)} className={cn(className, 'flex items-center justify-between gap-2 text-left')}>
                <span className="truncate">{value || empty}</span>
                <span className="material-symbols-outlined text-sm shrink-0">expand_more</span>
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-[60]" onClick={close} />
                    <div className="absolute left-0 right-0 top-full mt-1 z-[70] rounded-xl border border-border-light dark:border-border-dark bg-white dark:bg-slate-900 shadow-xl p-2">
                        <input
                            autoFocus
                            value={q}
                            onChange={e => setQ(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (shown[0]) pick(shown[0].name); } }}
                            placeholder="Search brands..."
                            className="w-full mb-2 px-3 py-2 text-sm font-semibold rounded-lg bg-gray-50 dark:bg-slate-800 border border-border-light dark:border-border-dark text-slate-950 dark:text-white outline-none focus:border-primary"
                        />
                        <div className="max-h-56 overflow-y-auto custom-scrollbar">
                            <button type="button" onClick={() => pick('')} className="w-full text-left px-3 py-1.5 text-sm text-text-muted hover:bg-gray-100 dark:hover:bg-slate-800 rounded-md">{empty}</button>
                            {shown.map(b => (
                                <button type="button" key={b.id} onClick={() => pick(b.name)}
                                    className={cn('w-full text-left px-3 py-1.5 text-sm font-bold text-slate-950 dark:text-white hover:bg-primary/30 rounded-md', b.name === value && 'bg-primary/20')}>
                                    {b.name}
                                </button>
                            ))}
                            {shown.length === 0 && <div className="px-3 py-2 text-sm text-text-muted">No brand found</div>}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
