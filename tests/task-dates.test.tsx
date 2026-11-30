import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { canChangeTaskDates } from '../src/constants/admin';
import type { Task } from '../src/types';

const task: Task = { id: 'a', title: 'T', description: '', link: '', status: 'Pending', date: '2026-11-24', designerId: 'd1' };
let who: { name: string; kind: string } = { name: 'M', kind: 'manager' };

vi.mock('../src/utils/counts', () => ({ usePointEntries: () => [] }));
vi.mock('../src/context/TaskContext', () => ({
    useTaskContext: () => ({
        tasks: [task], allTasks: [task], activeDesignerId: 'd1', registerScrollContainer: () => {},
        filters: { status: [], dateRange: { start: null, end: null }, searchQuery: '' },
        lastAddedTaskId: null, isLoading: false, isSyncing: false, role: who.kind === 'manager' ? 'Manager' : 'Designer',
        updateTask: () => {}, deleteTask: () => {}, addTask: () => {}, leaveOn: () => undefined, updateTaskStatus: () => {}, addComment: () => {},
        creativeTypes: [], typeChoices: () => [], scopes: [], brands: [], user: who, managers: [], viewMode: 'comfortable',
        selectedTask: task, isDrawerOpen: true, setSelectedTask: () => {}, setIsDrawerOpen: () => {},
        designers: [{ id: 'd1', name: 'D1' }],
    }),
}));

describe('who can change task dates', () => {
    it('allows account managers and Nagaraj, not other designers', () => {
        expect(canChangeTaskDates('manager', 'Anyone')).toBe(true);
        expect(canChangeTaskDates('designer', 'Nagaraju')).toBe(true);
        expect(canChangeTaskDates('designer', 'nagaraj')).toBe(true);
        expect(canChangeTaskDates('designer', 'Sheshu')).toBe(false);
        expect(canChangeTaskDates('designer', undefined)).toBe(false);
        expect(canChangeTaskDates(undefined, 'Nagaraju')).toBe(false);
    });
});

describe('screens', () => {
    const render = async (u: typeof who) => {
        who = u;
        const { TaskDrawer } = await import('../src/components/task/TaskDrawer');
        const { TaskGrid } = await import('../src/components/task/TaskGrid');
        return {
            drawer: renderToStaticMarkup(<TaskDrawer />),
            grid: renderToStaticMarkup(<MemoryRouter><TaskGrid /></MemoryRouter>),
        };
    };
    it('manager: date picker and draggable cards', async () => {
        const r = await render({ name: 'M', kind: 'manager' });
        expect(r.drawer).toContain('Change Task Date');
        expect(r.drawer).toContain('Due Date');
        expect(r.drawer).toContain('type="date"');
        expect(r.grid).toContain('draggable="true"');
    });
    it('Nagaraju: date picker and draggable cards', async () => {
        const r = await render({ name: 'Nagaraju', kind: 'designer' });
        expect(r.drawer).toContain('Change Task Date');
        expect(r.drawer).toContain('Due Date');
        expect(r.drawer).toContain('type="date"');
        expect(r.grid).toContain('draggable="true"');
    });
    it('other designer: no date picker, cards not draggable', async () => {
        const r = await render({ name: 'Sheshu', kind: 'designer' });
        expect(r.drawer).not.toContain('Change Task Date');
        expect(r.drawer).not.toContain('type="date"');
        expect(r.drawer).toContain('Due Date');
        expect(r.drawer).toContain('2026-11-24');
        expect(r.grid).not.toContain('draggable="true"');
    });
});
