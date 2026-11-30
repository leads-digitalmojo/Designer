import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import { Header } from '../components/layout/Header';
import { useTaskContext } from '../context/TaskContext';

const card = 'bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl p-6 shadow-sm flex flex-col gap-4';
const input = 'bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-2.5 text-sm font-bold text-text-main dark:text-text-main-dark outline-none focus:border-primary';
const fmt = (d: string) => format(parseISO(d), 'EEE, MMM d');

/** Only the two leave admins see this page: mark a designer on leave from one date to another. */
export const Leaves = () => {
    const { canManageLeaves, designers, allDesigners, leaves, addLeave, deleteLeave } = useTaskContext();
    const today = format(new Date(), 'yyyy-MM-dd');
    const [designerId, setDesignerId] = useState('');
    const [from, setFrom] = useState(today);
    const [to, setTo] = useState(today);
    const [reason, setReason] = useState('');
    if (!canManageLeaves) return <Navigate to="/" replace />;

    const name = (id: string) => allDesigners.find(d => d.id === id)?.name ?? 'Unknown';
    const upcoming = leaves.filter(l => l.to >= today);
    const past = leaves.filter(l => l.to < today).reverse();

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!designerId) return void toast.error('Pick a designer');
        if (to < from) return void toast.error('"To" date is before "From" date');
        await addLeave({ designerId, from, to, reason: reason.trim() || undefined });
        setReason('');
    };

    const Row = ({ l }: { l: typeof leaves[number] }) => (
        <div className="flex items-center justify-between gap-3 bg-gray-50 dark:bg-slate-800/30 border border-border-light/60 dark:border-border-dark/60 rounded-xl px-4 py-3">
            <div className="min-w-0">
                <div className="font-bold text-sm">{name(l.designerId)}</div>
                <div className="text-xs text-text-muted">{l.from === l.to ? fmt(l.from) : `${fmt(l.from)} → ${fmt(l.to)}`}{l.reason && ` · ${l.reason}`}</div>
            </div>
            <button onClick={() => window.confirm(`Remove ${name(l.designerId)}'s leave?`) && deleteLeave(l.id)} className="text-xs font-bold text-red-600 hover:underline">Remove</button>
        </div>
    );

    return (
        <div className="flex flex-col h-screen bg-background-light dark:bg-background-dark text-text-main dark:text-text-main-dark font-display overflow-hidden">
            <Header />
            <main className="flex-1 overflow-y-auto p-6 md:p-8">
                <div className="max-w-5xl mx-auto flex flex-col gap-8">
                    <div>
                        <h1 className="text-3xl font-bold tracking-wide">Leaves</h1>
                        <p className="text-sm text-text-muted dark:text-text-muted-dark mt-1">Marked leaves show a notice on the designer's board, and tasks can't be added on those dates.</p>
                    </div>
                    <div className="grid gap-6 md:grid-cols-2 items-start">
                        <form onSubmit={submit} className={card}>
                            <h2 className="text-xl font-bold">Mark a leave</h2>
                            <select value={designerId} onChange={e => setDesignerId(e.target.value)} aria-label="Designer" className={input}>
                                <option value="">Select designer…</option>
                                {designers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                            </select>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="text-xs font-bold uppercase tracking-widest text-text-muted flex flex-col gap-1">From<input type="date" value={from} onChange={e => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} className={input} /></label>
                                <label className="text-xs font-bold uppercase tracking-widest text-text-muted flex flex-col gap-1">To<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className={input} /></label>
                            </div>
                            <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason (optional)" aria-label="Reason" className={input} />
                            <button type="submit" className="bg-primary hover:bg-primary-hover text-slate-900 font-bold text-sm px-5 py-2.5 rounded-xl transition-colors">Approve leave</button>
                        </form>
                        <section className={card}>
                            <h2 className="text-xl font-bold">Current & upcoming</h2>
                            {upcoming.length ? upcoming.map(l => <Row key={l.id} l={l} />) : <p className="text-sm text-text-muted">No leaves marked.</p>}
                            {past.length > 0 && <><h3 className="text-sm font-bold uppercase tracking-widest text-text-muted mt-2">Past</h3>{past.map(l => <Row key={l.id} l={l} />)}</>}
                        </section>
                    </div>
                </div>
            </main>
        </div>
    );
};
