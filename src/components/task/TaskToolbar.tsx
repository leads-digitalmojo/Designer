
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../../firebase';
import { useTaskContext } from '../../context/TaskContext';
import { TaskFilterPanel } from './TaskFilterPanel';
import { useNavigate } from 'react-router-dom';
import { format, startOfWeek, parseISO, addDays } from 'date-fns';
import { usePointEntries } from '../../utils/counts';
import { countPoints, r2, DAILY_TARGET } from '../../utils/points';
import { getUpcomingDays } from '../../services/mockData';

export const TaskToolbar = () => {
    const { scrollByAmount, filters, setFilters, viewMode, setViewMode, activeDesignerId, addTask, leaveOn, designers, creativeTypes, typeChoices, brands, scopes } = useTaskContext();
    const counts = usePointEntries();
    const navigate = useNavigate();
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [isBulkOpen, setIsBulkOpen] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    // Creates a pre-filled Google Sheet in the user's own Drive (drive.file scope = only files this app creates).
    // Needs the Google Sheets API enabled on the Firebase project's Google Cloud project.
    const downloadTemplate = async () => {
        const win = window.open('', '_blank'); // opened now so the popup blocker allows it after the awaits below
        try {
            const provider = new GoogleAuthProvider();
            provider.addScope('https://www.googleapis.com/auth/drive.file');
            const token = GoogleAuthProvider.credentialFromResult(await signInWithPopup(auth, provider))?.accessToken;
            const row = (vals: (string | number)[], bold = false) => ({ values: vals.map(v => ({ userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v }, ...(bold && { userEnteredFormat: { textFormat: { bold: true } } }) })) });
            const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    properties: { title: 'Bulk task import' },
                    sheets: [{ properties: { gridProperties: { frozenRowCount: 1 } }, data: [{ rowData: [
                        row(['Designer', 'Task', 'Brand', 'Type', 'Scope', 'Date (YYYY-MM-DD)'], true),
                        row([designers[0]?.name ?? '', 'Sample task', brands[0]?.name ?? '', typeChoices()[0]?.name ?? '', scopes[0]?.name ?? '', Math.floor(Date.now() / 864e5) + 25569]),
                    ] }] }],
                }),
            });
            const json = await res.json();
            if (!json.spreadsheetUrl) throw new Error(json.error?.message || 'Could not create the sheet');
            // dropdowns on rows 2-1000 for Designer, Brand, Type, Scope (columns A, C, D, E)
            const dd = (col: number, names: string[]) => ({ setDataValidation: {
                range: { sheetId: json.sheets[0].properties.sheetId, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: col, endColumnIndex: col + 1 },
                rule: { condition: { type: 'ONE_OF_LIST', values: names.map(userEnteredValue => ({ userEnteredValue })) }, showCustomUi: true, strict: true },
            } });
            const dateRange = { sheetId: json.sheets[0].properties.sheetId, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 5, endColumnIndex: 6 };
            const dateCol = [
                { setDataValidation: { range: dateRange, rule: { condition: { type: 'DATE_IS_VALID' }, showCustomUi: true, strict: true } } }, // calendar picker
                { repeatCell: { range: dateRange, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'yyyy-mm-dd' } } }, fields: 'userEnteredFormat.numberFormat' } },
            ];
            await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${json.spreadsheetId}:batchUpdate`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ requests: [dd(0, designers.map(d => d.name)), dd(2, brands.map(b => b.name)), dd(3, typeChoices().map(t => t.name)), dd(4, scopes.map(x => x.name)), ...dateCol] }),
            });
            if (win) win.location.href = json.spreadsheetUrl; else window.open(json.spreadsheetUrl, '_blank');
        } catch (e) {
            win?.close();
            toast.error((e as Error).message);
        }
    };

    // ponytail: minimal CSV parser (quoted fields, "" escapes); no multi-line cells in unquoted rows. Swap for papaparse if needed.
    const parseCsv = (text: string) => {
        const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
            else if (c === '"') q = true;
            else if (c === ',') { row.push(cell); cell = ''; }
            else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
            else cell += c;
        }
        if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
        return rows;
    };

    const importFile = async (file?: File) => {
        if (!file) return;
        const [head, ...body] = parseCsv(await file.text());
        const cols = (head || []).map(h => h.trim().toLowerCase().replace(/\s*\(.*\)/, ''));
        if (!cols.includes('task')) return void toast.error('Sheet needs a "Task" column. Download the template.');
        const find = <T extends { name: string }>(list: T[], v: string) => list.find(x => x.name.toLowerCase() === v.toLowerCase());
        let n = 0, onLeave = 0; const bad: string[] = [];
        for (const r of body) {
            const o: Record<string, string> = {};
            cols.forEach((c, i) => (o[c] = (r[i] || '').trim()));
            if (!o.task) continue;
            const d = o.designer ? find(designers, o.designer) : designers.find(x => x.id === activeDesignerId);
            if (!d) { bad.push(o.designer); continue; }
            const day = /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : format(new Date(), 'yyyy-MM-dd');
            if (leaveOn(d.id, day)) { onLeave++; continue; }
            await addTask({
                id: '', title: o.task, description: '', link: '', status: 'Pending',
                date: /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : format(new Date(), 'yyyy-MM-dd'),
                designerId: d.id, creativeType: find(creativeTypes, o.type)?.name,
                brand: find(brands, o.brand)?.name,
                scope: (find(scopes, o.scope) ?? find(scopes, 'Social Media') ?? scopes[0])?.name,
            });
            n++;
        }
        if (onLeave) toast.error(`Skipped ${onLeave} row(s): designer on leave that day`);
        if (bad.length) toast.error(`Skipped ${bad.length} row(s), unknown designer: ${[...new Set(bad)].join(', ')}`);
        toast.success(`Imported ${n} task${n === 1 ? '' : 's'}`);
        if (fileRef.current) fileRef.current.value = '';
    };

    const activeFilterCount = filters.status.length + (filters.dateRange.start ? 1 : 0);

    // The board starts at today. The arrows move the shown days forward or back by one screen (6 days) on request.
    const handleWeekChange = (direction: 'prev' | 'next') => {
        const currentStart = parseISO(filters.dateRange.start || format(new Date(), 'yyyy-MM-dd'));
        const newStart = addDays(currentStart, direction === 'next' ? 6 : -6);
        const newEnd = addDays(newStart, 5);

        setFilters({
            ...filters,
            dateRange: {
                start: format(newStart, 'yyyy-MM-dd'),
                end: format(newEnd, 'yyyy-MM-dd')
            }
        });
    };

    // the days the board is showing (today onwards unless the arrows or the filter moved it)
    const shownDays = filters.dateRange.start && filters.dateRange.end ? [filters.dateRange.start, filters.dateRange.end] : getUpcomingDays();
    // the Mon-Fri week being shown, and what the active designer has logged in it
    const weekStart = parseISO(filters.dateRange.start || format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'));
    const weekStartStr = format(weekStart, 'yyyy-MM-dd'), weekEndStr = format(addDays(weekStart, 6), 'yyyy-MM-dd');
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const weekPoints = r2(counts.filter(c => c.designerId === activeDesignerId && c.date >= weekStartStr && c.date <= weekEndStr).reduce((a, c) => a + countPoints(c), 0));
    const weekTarget = r2(Array.from({ length: 5 }, (_, i) => format(addDays(weekStart, i), 'yyyy-MM-dd')).filter(d => d <= todayStr).length * DAILY_TARGET);

    return (
        <div className="flex-none flex justify-between items-center px-6 py-4 bg-background-light dark:bg-background-dark border-b border-border-light dark:border-border-dark relative transition-colors">
            <div className="flex items-center gap-3">
                <div className="relative">
                    <button
                        onClick={() => setIsFilterOpen(!isFilterOpen)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all duration-300 ${isFilterOpen ? 'bg-primary border-primary text-slate-900 shadow-md shadow-primary/20 hover:opacity-90' : activeFilterCount > 0 ? 'bg-primary/10 border-primary text-primary-dark hover:bg-slate-100 dark:hover:bg-slate-800' : 'bg-surface-light dark:bg-surface-dark border-border-light dark:border-border-dark hover:bg-gray-100 dark:hover:bg-slate-800 text-slate-950 dark:text-white'}`}
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">filter_list</span>
                        <span className="text-xs font-bold uppercase tracking-widest">Filter</span>
                        {activeFilterCount > 0 && (
                            <span className="bg-primary text-slate-900 text-[10px] font-bold px-1.5 rounded-full min-w-[1.25em] h-[1.25em] flex items-center justify-center">
                                {activeFilterCount}
                            </span>
                        )}
                    </button>
                    {isFilterOpen && (
                        <>
                            <div className="fixed inset-0 z-40" onClick={() => setIsFilterOpen(false)}></div>
                            <TaskFilterPanel />
                        </>
                    )}
                </div>

                <div className="relative group flex items-center">
                    <span className="material-symbols-outlined absolute left-3 text-[18px] text-slate-400 dark:text-slate-500 transition-colors group-focus-within:text-primary">search</span>
                    <input
                        type="text"
                        placeholder="SEARCH TASKS..."
                        value={filters.searchQuery}
                        onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
                        className="h-10 pl-10 pr-4 w-48 lg:w-64 bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-xl text-[11px] font-bold uppercase tracking-widest placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm text-slate-950 dark:text-white"
                    />
                    {filters.searchQuery && (
                        <button
                            onClick={() => setFilters({ ...filters, searchQuery: '' })}
                            className="absolute right-3 text-slate-400 hover:text-slate-950 transition-colors"
                        >
                            <span className="material-symbols-outlined text-[16px] font-bold">close</span>
                        </button>
                    )}
                </div>

                <div className="h-8 w-px bg-border-light dark:bg-border-dark mx-1"></div>

                {/* Week Navigation */}
                <div className="flex bg-surface-light dark:bg-surface-dark rounded-lg p-1 border border-border-light dark:border-border-dark transition-colors">
                    <button
                        onClick={() => handleWeekChange('prev')}
                        className="p-1 rounded transition-colors text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800"
                        title="Previous days"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">chevron_left</span>
                    </button>
                    <div className="px-3 flex items-center justify-center border-l border-r border-border-light dark:border-border-dark mx-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-200 whitespace-nowrap">{format(parseISO(shownDays[0]), 'MMM d')} – {format(parseISO(shownDays[shownDays.length - 1]), 'MMM d')}</span>
                    </div>
                    <button
                        onClick={() => handleWeekChange('next')}
                        className="p-1 rounded transition-colors text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800"
                        title="Next days"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">chevron_right</span>
                    </button>
                </div>

                <div className="h-8 w-px bg-border-light dark:bg-border-dark mx-1"></div>

                <div className="flex bg-surface-light dark:bg-surface-dark rounded-lg p-1 border border-border-light dark:border-border-dark transition-colors">
                    <button
                        onClick={() => setViewMode('comfortable')}
                        className={`p-1 rounded transition-all duration-300 ${viewMode === 'comfortable' ? 'bg-white dark:bg-slate-800 shadow-sm text-primary-dark dark:text-primary' : 'text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'}`}
                        title="Comfortable View"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">grid_view</span>
                    </button>
                    <button
                        onClick={() => setViewMode('compact')}
                        className={`p-1 rounded transition-all duration-300 ${viewMode === 'compact' ? 'bg-white dark:bg-slate-800 shadow-sm text-primary-dark dark:text-primary' : 'text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'}`}
                        title="Compact View"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">view_list</span>
                    </button>
                </div>

                <div className="relative">
                    <button
                        onClick={() => setIsBulkOpen(!isBulkOpen)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-surface-light dark:bg-surface-dark border-border-light dark:border-border-dark hover:bg-gray-100 dark:hover:bg-slate-800 text-slate-950 dark:text-white transition-colors"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">upload_file</span>
                        <span className="text-xs font-bold uppercase tracking-widest">Bulk Import</span>
                        <span className="material-symbols-outlined text-[18px]">expand_more</span>
                    </button>
                    {isBulkOpen && (
                        <>
                            <div className="fixed inset-0 z-40" onClick={() => setIsBulkOpen(false)}></div>
                            <div className="absolute left-0 top-full mt-2 z-50 w-48 py-1 rounded-lg border bg-surface-light dark:bg-surface-dark border-border-light dark:border-border-dark shadow-lg">
                                <button onClick={() => { downloadTemplate(); setIsBulkOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-widest text-left text-slate-950 dark:text-white hover:bg-gray-100 dark:hover:bg-slate-800">
                                    <span className="material-symbols-outlined text-[18px]">download</span>Download template
                                </button>
                                <button onClick={() => { fileRef.current?.click(); setIsBulkOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-widest text-left text-slate-950 dark:text-white hover:bg-gray-100 dark:hover:bg-slate-800">
                                    <span className="material-symbols-outlined text-[18px]">upload</span>Import file
                                </button>
                            </div>
                        </>
                    )}
                    <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => importFile(e.target.files?.[0])} />
                </div>
            </div>
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => scrollByAmount(-320)}
                        className="p-1.5 rounded-lg text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                        title="Scroll Left"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">chevron_left</span>
                    </button>
                    <button
                        onClick={() => scrollByAmount(320)}
                        className="p-1.5 rounded-lg text-slate-900 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                        title="Scroll Right"
                    >
                        <span className="material-symbols-outlined text-[20px] font-bold">chevron_right</span>
                    </button>
                </div>
                <button
                    onClick={() => navigate('/log')}
                    title="Open the Daily Log"
                    className="hidden lg:flex items-center gap-2 bg-slate-900 text-white rounded-xl px-4 py-2 text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                    <span className="text-slate-300 font-medium">Logged this week</span>
                    <span className="text-primary text-base font-bold">{weekPoints}</span>
                    <span className="text-slate-300 font-medium">/ {weekTarget} hrs</span>
                </button>
            </div>
        </div >
    );
};
