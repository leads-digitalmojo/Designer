import { cn } from '../../utils/cn';

/** Scope as buttons side by side (Social Media | Ads) instead of a dropdown. */
export const ScopeToggle = ({ value, onChange, options, compact = false }: { value: string; onChange: (v: string) => void; options: string[]; compact?: boolean }) => {
    const uniqueOptions = [...new Map(options
        .filter(name => name.trim())
        .map(name => [name.trim().toLocaleLowerCase(), name.trim()])).values()];

    return (
        <div role="radiogroup" aria-label="Scope" className="grid grid-cols-2 gap-2">
        {uniqueOptions.map(name => {
            const on = value === name;
            return (
                <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={(e) => { e.stopPropagation(); onChange(name); }}
                    className={cn(
                        'rounded-lg border font-bold transition-colors',
                        compact ? 'px-2 py-1.5 text-[11px]' : 'px-4 py-3 text-sm',
                        on
                            ? 'bg-primary border-primary text-slate-900 shadow-sm'
                            : 'bg-gray-50 dark:bg-slate-800/50 border-border-light dark:border-border-dark text-text-muted dark:text-text-muted-dark hover:border-primary/60'
                    )}
                >
                    {name}
                </button>
            );
        })}
        </div>
    );
};
