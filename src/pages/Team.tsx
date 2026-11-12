import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { useTaskContext } from '../context/TaskContext';
import { SUPER_ADMIN_EMAIL } from '../constants/admin';

const card = 'bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl p-6 shadow-sm flex flex-col gap-4';
const input = 'flex-1 min-w-0 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-2.5 text-sm font-bold text-text-main dark:text-text-main-dark outline-none focus:border-primary';
const add = 'bg-primary hover:bg-primary-hover disabled:opacity-50 text-slate-900 font-bold text-sm px-5 py-2.5 rounded-xl transition-colors';
const row = 'flex items-center justify-between gap-3 bg-gray-50 dark:bg-slate-800/30 border border-border-light/60 dark:border-border-dark/60 rounded-xl px-4 py-3';

/** Admin-only page: who the admins are, and who is on the design team. */
export const Team = () => {
    const { isAdmin, admins, allDesigners, addAdmin, removeAdmin, addDesigner, setDesignerActive, user } = useTaskContext();
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    if (!isAdmin) return <Navigate to="/" replace />;

    const active = allDesigners.filter(d => d.active !== false);
    const removed = allDesigners.filter(d => d.active === false);
    const me = user?.email?.toLowerCase();

    return (
        <div className="flex flex-col h-screen bg-background-light dark:bg-background-dark text-text-main dark:text-text-main-dark font-display overflow-hidden">
            <Header />
            <main className="flex-1 overflow-y-auto p-6 md:p-8">
                <div className="max-w-5xl mx-auto flex flex-col gap-8">
                    <div>
                        <h1 className="text-3xl font-bold tracking-wide">Team & Admins</h1>
                        <p className="text-sm text-text-muted dark:text-text-muted-dark mt-1">Admins can do everything an account manager can, plus manage this page.</p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2 items-start">
                        <section className={card}>
                            <h2 className="text-xl font-bold">Admins</h2>
                            <form onSubmit={e => { e.preventDefault(); addAdmin(email); setEmail(''); }} className="flex gap-2">
                                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Add admin by email…" aria-label="Admin email" className={input} />
                                <button type="submit" disabled={!email.trim()} className={add}>Add</button>
                            </form>
                            <div className="flex flex-col gap-2">
                                <div className={row}>
                                    <div><div className="font-bold text-sm">{SUPER_ADMIN_EMAIL}</div><div className="text-xs text-text-muted">Main admin · cannot be removed</div></div>
                                </div>
                                {admins.filter(a => a.email.toLowerCase() !== SUPER_ADMIN_EMAIL).map(a => (
                                    <div key={a.email} className={row}>
                                        <div className="min-w-0">
                                            <div className="font-bold text-sm truncate">{a.email}</div>
                                            {a.addedBy && <div className="text-xs text-text-muted truncate">added by {a.addedBy}</div>}
                                        </div>
                                        <button
                                            onClick={() => { if (confirm(a.email.toLowerCase() === me ? 'Remove YOUR OWN admin access?' : `Remove ${a.email} as an admin?`)) removeAdmin(a.email); }}
                                            className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-red-600 transition-colors"
                                        >Remove</button>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className={card}>
                            <h2 className="text-xl font-bold">Designers</h2>
                            <form onSubmit={e => { e.preventDefault(); addDesigner(name); setName(''); }} className="flex gap-2">
                                <input value={name} onChange={e => setName(e.target.value)} placeholder="Add designer by name…" aria-label="Designer name" className={input} />
                                <button type="submit" disabled={!name.trim()} className={add}>Add</button>
                            </form>
                            <div className="flex flex-col gap-2">
                                {active.map(d => (
                                    <div key={d.id} className={row}>
                                        <span className="font-bold text-sm">{d.name}</span>
                                        <button
                                            onClick={() => { if (confirm(`Remove ${d.name} from the team?\n\nTheir past tasks and hours are kept, but they disappear from the board, dashboard and Daily Log. You can restore them later.`)) setDesignerActive(d.id, false); }}
                                            className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-red-600 transition-colors"
                                        >Remove</button>
                                    </div>
                                ))}
                            </div>
                            {removed.length > 0 && (
                                <div className="flex flex-col gap-2 pt-2 border-t border-border-light dark:border-border-dark">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">Removed</h3>
                                    {removed.map(d => (
                                        <div key={d.id} className={row + ' opacity-70'}>
                                            <span className="font-bold text-sm line-through">{d.name}</span>
                                            <button onClick={() => setDesignerActive(d.id, true)} className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-text-main transition-colors">Restore</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </main>
        </div>
    );
};
