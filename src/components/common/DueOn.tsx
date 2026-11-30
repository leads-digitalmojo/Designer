import { cn } from '../../utils/cn';

const box = 'bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-3 py-2 text-sm text-slate-950 dark:text-white font-bold focus:outline-none focus:border-primary transition-all [color-scheme:light] dark:[color-scheme:dark]';

/** "A specific day" or "From – to" due date. With `lockStart` the first day is fixed (shown as text), only the end can change. */
export const DueOn = ({ date, endDate, onChange, lockStart = false }: {
    date: string; endDate?: string; onChange: (date: string, endDate?: string) => void; lockStart?: boolean;
}) => {
    const range = endDate !== undefined;
    const Radio = ({ on, label, onPick }: { on: boolean; label: string; onPick: () => void }) => (
        <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <span className={cn('size-5 rounded-full border-2 flex items-center justify-center', on ? 'border-primary' : 'border-slate-400')}>{on && <span className="size-2.5 rounded-full bg-primary" />}</span>
            {label}
        </button>
    );
    return (
        <div role="radiogroup" aria-label="Due on" className="flex flex-col gap-2">
            <div className="flex items-center gap-3 flex-wrap">
                <Radio on={!range} label="A specific day" onPick={() => onChange(date, undefined)} />
                {!range && (lockStart ? <span className="text-sm font-bold">{date}</span>
                    : <input type="date" value={date} required onChange={e => onChange(e.target.value, undefined)} className={box} />)}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
                <Radio on={range} label="From" onPick={() => onChange(date, endDate ?? date)} />
                {range && <>
                    {lockStart ? <span className="text-sm font-bold">{date}</span>
                        : <input type="date" value={date} required onChange={e => onChange(e.target.value, endDate! < e.target.value ? e.target.value : endDate)} className={box} />}
                    <span className="text-sm font-bold">to</span>
                    <input type="date" value={endDate} min={date} required onChange={e => onChange(date, e.target.value || date)} className={box} />
                </>}
            </div>
        </div>
    );
};
