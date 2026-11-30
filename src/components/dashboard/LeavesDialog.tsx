import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { format, parseISO } from 'date-fns';
import { useTaskContext } from '../../context/TaskContext';

const COLORS = ['bg-emerald-800', 'bg-teal-600', 'bg-blue-600', 'bg-red-500', 'bg-violet-700', 'bg-amber-600', 'bg-pink-600', 'bg-sky-700'];
const colorFor = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const MONTHS = Array.from({ length: 12 }, (_, i) => format(new Date(2000, i, 1), 'MMMM'));
const short = (d: string) => format(parseISO(d), 'dd MMM');

/** Button + dialog for everyone: leaves by month (or as a list) for a chosen year. */
export const LeavesDialog = () => {
    const { leaves, allDesigners } = useTaskContext();
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<'month' | 'list'>('month');
    const now = new Date(), today = format(now, 'yyyy-MM-dd');
    const [year, setYear] = useState(now.getFullYear());
    const currentRef = useRef<HTMLElement>(null);
    useEffect(() => { if (open && view === 'month') currentRef.current?.scrollIntoView({ block: 'start' }); }, [open, view, year]);
    const name = (id: string) => allDesigners.find(d => d.id === id)?.name ?? 'Unknown';
    const onLeaveToday = leaves.filter(l => l.from <= today && today <= l.to).length;

    // a leave that crosses a month shows in each month it touches, with its dates cut to that month
    const inYear = leaves.filter(l => l.from.slice(0, 4) <= String(year) && l.to.slice(0, 4) >= String(year));
    const byMonth = MONTHS.map((_, m) => {
        const key = `${year}-${String(m + 1).padStart(2, '0')}`;
        return inYear.filter(l => l.from.slice(0, 7) <= key && l.to.slice(0, 7) >= key).map(l => ({
            l, from: l.from.slice(0, 7) < key ? `${key}-01` : l.from, to: l.to.slice(0, 7) > key ? format(new Date(year, m + 1, 0), 'yyyy-MM-dd') : l.to,
        }));
    });

    const Entry = ({ l, from, to }: { l: typeof leaves[number]; from: string; to: string }) => (
        <li className="flex items-center gap-3 px-3 py-2" title={l.reason}>
            <span className={`size-9 shrink-0 rounded-full text-white font-bold flex items-center justify-center ${colorFor(name(l.designerId))}`}>{name(l.designerId).charAt(0).toUpperCase()}</span>
            <span className="min-w-0">
                <span className="block font-bold text-sm text-text-main dark:text-text-main-dark truncate">{name(l.designerId)}</span>
                <span className="block text-xs text-text-muted dark:text-text-muted-dark">{from === to ? short(from) : `${short(from)} – ${short(to)}`}{l.reason && ` · ${l.reason}`}</span>
            </span>
        </li>
    );

    return (
        <>
            <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border-light dark:border-border-dark bg-background-light dark:bg-background-dark text-sm font-bold text-text-main dark:text-text-main-dark hover:border-primary transition-colors">
                <span className="material-symbols-outlined text-[18px]">event_busy</span>
                Leaves
                {onLeaveToday > 0 && <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 rounded-full min-w-[1.25em] text-center">{onLeaveToday}</span>}
            </button>
            {open && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setOpen(false)}>
                    <div role="dialog" aria-label="On Leave" onClick={e => e.stopPropagation()} className="bg-surface-light dark:bg-surface-dark rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
                        <div className="relative flex items-center justify-center px-6 py-5 bg-gray-100 dark:bg-slate-800/60">
                            <h3 className="text-xl font-bold text-text-main dark:text-text-main-dark">On Leave</h3>
                            <button onClick={() => setOpen(false)} aria-label="Close" className="absolute right-5 text-text-main dark:text-text-main-dark"><span className="material-symbols-outlined">close</span></button>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                            <div className="flex items-center gap-4">
                                <button onClick={() => setYear(y => y - 1)} aria-label="Previous year" className="material-symbols-outlined">chevron_left</button>
                                <span className="text-3xl font-bold text-text-main dark:text-text-main-dark">{year}</span>
                                <button onClick={() => setYear(y => y + 1)} aria-label="Next year" className="material-symbols-outlined">chevron_right</button>
                                <span className="rounded-full bg-primary/20 text-text-main dark:text-text-main-dark text-sm font-bold px-3 py-1">{inYear.length} on leave in {year}</span>
                            </div>
                            <div className="flex rounded-lg bg-gray-100 dark:bg-slate-800 p-1 text-sm font-bold">
                                {(['month', 'list'] as const).map(v => (
                                    <button key={v} onClick={() => setView(v)} className={`px-4 py-1.5 rounded-md capitalize transition-colors ${view === v ? 'bg-white dark:bg-slate-700 shadow-sm text-text-main dark:text-text-main-dark' : 'text-text-muted'}`}>{v}</button>
                                ))}
                            </div>
                        </div>
                        <div className="overflow-y-auto px-6 pb-6">
                            {view === 'month' ? (
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    {MONTHS.map((m, i) => {
                                        const current = year === now.getFullYear() && i === now.getMonth();
                                        return (
                                            <section key={m} ref={current ? currentRef : undefined} className={`rounded-xl border overflow-hidden flex flex-col max-h-[360px] ${byMonth[i].length ? 'min-h-[200px]' : 'min-h-[120px]'} ${current ? 'border-primary border-2' : 'border-border-light dark:border-border-dark'}`}>
                                                <header className={`flex items-center justify-between px-4 py-3 font-bold ${current ? 'bg-primary/20' : 'bg-gray-100 dark:bg-slate-800/60'} text-text-main dark:text-text-main-dark`}>
                                                    {m}
                                                    <span className="text-xs rounded-full bg-black/10 dark:bg-white/10 px-2 py-0.5">{byMonth[i].length}</span>
                                                </header>
                                                {byMonth[i].length ? <ul className="overflow-y-auto">{byMonth[i].map(e => <Entry key={e.l.id} {...e} />)}</ul>
                                                    : <p className="m-auto text-sm text-text-muted">No one on leave</p>}
                                            </section>
                                        );
                                    })}
                                </div>
                            ) : inYear.length ? (
                                <ul className="rounded-xl border border-border-light dark:border-border-dark divide-y divide-border-light dark:divide-border-dark">
                                    {inYear.map(l => <Entry key={l.id} l={l} from={l.from} to={l.to} />)}
                                </ul>
                            ) : <p className="text-center text-sm text-text-muted py-10">No one on leave in {year}</p>}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};
