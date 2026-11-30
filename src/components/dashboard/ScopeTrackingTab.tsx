import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useTaskContext } from '../../context/TaskContext';
import { ScopeToggle } from '../common/ScopeToggle';
import { mediaKind, syncedDay } from '../../utils/taskType';
import { cn } from '../../utils/cn';

const cell = 'border border-border-light dark:border-border-dark';
const head = `${cell} px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-center`;
const input = 'bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark text-text-main dark:text-text-main-dark rounded-lg px-2 py-1.5 text-sm font-bold outline-none focus:border-primary';

/**
 * Targets and deliveries per brand for one scope (Social Media, Ads).
 * Every brand has a row, so the table grows with the number of brands. Only admins set targets.
 * "Delivered" is counted live from tasks that are Approved in the chosen month.
 */
export const ScopeTrackingTab = () => {
    const { allTasks, brands, scopes, quotas, updateQuota, isAdmin } = useTaskContext();
    const scopeNames = scopes.map(s => s.name);
    const [scope, setScope] = useState(scopeNames.includes('Social Media') ? 'Social Media' : scopeNames[0] ?? '');
    const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
    const [editing, setEditing] = useState<string | null>(null); // brand being edited
    const [form, setForm] = useState({ statics: 0, reels: 0 });

    const rows = useMemo(() => {
        const done = allTasks.filter(t => t.status === 'Approved' && t.scope === scope && syncedDay(t).startsWith(month));
        return [...brands].sort((a, b) => a.name.localeCompare(b.name)).map(b => {
            const q = quotas.find(x => x.brandId === b.name && x.scopeId === scope);
            const mine = done.filter(t => t.brand === b.name);
            const dStatics = mine.filter(t => mediaKind(t.creativeType) === 'static').length;
            const dReels = mine.length - dStatics;
            const tStatics = q?.targets?.Statics || 0, tReels = q?.targets?.Reels || 0;
            const target = tStatics + tReels, delivered = dStatics + dReels;
            return { brand: b.name, tStatics, tReels, dStatics, dReels, pct: target ? Math.round((delivered / target) * 100) : 0, target };
        });
    }, [allTasks, brands, quotas, scope, month]);

    const total = rows.reduce((t, r) => ({ ts: t.ts + r.tStatics, tr: t.tr + r.tReels, ds: t.ds + r.dStatics, dr: t.dr + r.dReels }), { ts: 0, tr: 0, ds: 0, dr: 0 });
    const isThisMonth = month === format(new Date(), 'yyyy-MM');

    const start = (r: typeof rows[number]) => { setEditing(r.brand); setForm({ statics: r.tStatics, reels: r.tReels }); };
    const save = async () => {
        if (!editing) return;
        try {
            await updateQuota({ brandId: editing, scopeId: scope, targets: { Statics: Math.max(0, form.statics), Reels: Math.max(0, form.reels) } });
            toast.success(`${editing}: ${scope} targets saved`);
            setEditing(null);
        } catch {
            toast.error('Could not save the targets');
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h3 className="text-2xl font-bold text-text-main dark:text-text-main-dark tracking-tight">{scope} Scope</h3>
                    <p className="text-sm font-semibold text-text-muted dark:text-text-muted-dark">
                        {total.ts + total.tr ? `${total.ds + total.dr} of ${total.ts + total.tr} delivered in ${format(new Date(month + '-01'), 'MMMM yyyy')}` : 'No targets set yet'}
                        {!isAdmin && ' · only admins can set targets'}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <div className="w-72"><ScopeToggle compact value={scope} onChange={s => { setScope(s); setEditing(null); }} options={scopeNames} /></div>
                    <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} aria-label="Month" className={cn(input, 'px-3 py-2')} />
                </div>
            </div>

            <div className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-2xl shadow-sm overflow-x-auto">
                <table className="w-full min-w-[700px] text-left border-collapse">
                    <thead>
                        <tr className="bg-gray-50 dark:bg-slate-800/50">
                            <th rowSpan={2} className={`${head} text-left`}>Brand</th>
                            <th colSpan={2} className={cn(head, 'bg-yellow-100 text-yellow-900 dark:bg-yellow-900/30 dark:text-yellow-200')}>Targets</th>
                            <th colSpan={2} className={cn(head, 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300')}>Delivered</th>
                            <th rowSpan={2} className={head}>Status</th>
                            {isAdmin && <th rowSpan={2} className={head}>Actions</th>}
                        </tr>
                        <tr className="bg-gray-50/70 dark:bg-slate-800/30">
                            {['Statics', 'Reels', 'Statics', 'Reels'].map((h, i) => (
                                <th key={i} className={cn(head, 'font-semibold text-text-muted dark:text-text-muted-dark', i < 2 ? 'bg-yellow-50 dark:bg-yellow-900/10' : 'bg-green-50 dark:bg-green-900/10')}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(r => (
                            <tr key={r.brand} className={cn('hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors', editing === r.brand && 'bg-primary/10')}>
                                <td className={`${cell} px-5 py-3 font-bold text-text-main dark:text-text-main-dark`}>
                                    {r.brand}
                                    {isThisMonth && new Date().getDate() > 15 && r.target > 0 && r.pct < 50 && (
                                        <span className="material-symbols-outlined text-red-500 text-[18px] align-middle ml-1.5" title="Behind schedule">warning</span>
                                    )}
                                </td>
                                {editing === r.brand ? (
                                    <>
                                        <td className={`${cell} px-3 py-2 text-center bg-yellow-50/50`}><input type="number" min={0} value={form.statics} onChange={e => setForm(f => ({ ...f, statics: parseInt(e.target.value) || 0 }))} aria-label="Statics target" className={cn(input, 'w-16 text-center')} /></td>
                                        <td className={`${cell} px-3 py-2 text-center bg-yellow-50/50`}><input type="number" min={0} value={form.reels} onChange={e => setForm(f => ({ ...f, reels: parseInt(e.target.value) || 0 }))} aria-label="Reels target" className={cn(input, 'w-16 text-center')} /></td>
                                    </>
                                ) : (
                                    <>
                                        <td className={`${cell} px-3 py-3 text-center font-bold bg-yellow-50/30 dark:bg-yellow-900/5`}>{r.tStatics || '-'}</td>
                                        <td className={`${cell} px-3 py-3 text-center font-bold bg-yellow-50/30 dark:bg-yellow-900/5`}>{r.tReels || '-'}</td>
                                    </>
                                )}
                                <td className={`${cell} px-3 py-3 text-center font-bold bg-green-50/30 dark:bg-green-900/5`}>{r.dStatics || '-'}</td>
                                <td className={`${cell} px-3 py-3 text-center font-bold bg-green-50/30 dark:bg-green-900/5`}>{r.dReels || '-'}</td>
                                <td className={`${cell} px-4 py-3`}>
                                    {r.target > 0 ? (
                                        <div className="flex flex-col items-center gap-1">
                                            <div className="w-16 h-1.5 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                <div className={cn('h-full', r.pct >= 50 ? 'bg-green-500' : 'bg-red-500')} style={{ width: `${Math.min(r.pct, 100)}%` }} />
                                            </div>
                                            <span className="text-[11px] font-bold text-text-muted dark:text-text-muted-dark">{r.pct}%</span>
                                        </div>
                                    ) : <span className="block text-center text-[11px] text-text-muted">no target</span>}
                                </td>
                                {isAdmin && (
                                    <td className={`${cell} px-3 py-2 text-center`}>
                                        {editing === r.brand ? (
                                            <div className="flex items-center justify-center gap-1">
                                                <button onClick={save} aria-label="Save targets" className="p-1.5 bg-green-500 text-white rounded hover:bg-green-600"><span className="material-symbols-outlined text-[16px]">check</span></button>
                                                <button onClick={() => setEditing(null)} aria-label="Cancel" className="p-1.5 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded"><span className="material-symbols-outlined text-[16px]">close</span></button>
                                            </div>
                                        ) : (
                                            <button onClick={() => start(r)} aria-label={`Set ${r.brand} targets`} className="px-3 py-1 text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg hover:opacity-90">{r.target ? 'Edit' : 'Add'}</button>
                                        )}
                                    </td>
                                )}
                            </tr>
                        ))}
                        {rows.length === 0 && (
                            <tr><td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-center text-sm font-medium text-text-muted">No brands yet. Add them on the Onboarding page.</td></tr>
                        )}
                    </tbody>
                    {rows.length > 0 && (
                        <tfoot>
                            <tr className="bg-gray-50 dark:bg-slate-800/60 font-bold">
                                <td className={`${cell} px-5 py-3 text-xs uppercase tracking-wider`}>All {rows.length} brands</td>
                                <td className={`${cell} px-3 py-3 text-center`}>{total.ts}</td>
                                <td className={`${cell} px-3 py-3 text-center`}>{total.tr}</td>
                                <td className={`${cell} px-3 py-3 text-center`}>{total.ds}</td>
                                <td className={`${cell} px-3 py-3 text-center`}>{total.dr}</td>
                                <td className={`${cell} px-3 py-3 text-center text-xs`}>{total.ts + total.tr ? Math.round(((total.ds + total.dr) / (total.ts + total.tr)) * 100) + '%' : '-'}</td>
                                {isAdmin && <td className={cell} />}
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
};
