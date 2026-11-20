import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { Task } from '../src/types';

const t = (id: string, title: string, date: string, status: Task['status'], extra: Partial<Task> = {}): Task =>
    ({ id, title, description: '', link: '', status, date, designerId: 'd1', ...extra });

// Today is Thursday 2026-11-19 (board week Mon 16 - Sat 21)
const all: Task[] = [
    t('a', 'PENDING-YESTERDAY', '2026-11-18', 'Pending'),
    t('b', 'PENDING-TODAY', '2026-11-19', 'Pending'),
    t('c', 'REWORK-TUESDAY', '2026-11-17', 'Rework'),
    t('d', 'APPROVED-YESTERDAY', '2026-11-18', 'Approved', { doneAt: '2026-11-18T10:00:00' }),
    // assigned Tue 17, sent for review Wed 18: a "done late" task
    t('f', 'DONE-LATE-IN-REVIEW', '2026-11-17', 'Pending Approval', { doneAt: '2026-11-18T10:00:00' }),
    t('g', 'DONE-LATE-APPROVED', '2026-11-17', 'Approved', { doneAt: '2026-11-19T09:00:00' }),
    t('e', 'PENDING-OTHER-DESIGNER', '2026-11-18', 'Pending', { designerId: 'd2' }),
];

vi.mock('../src/utils/counts', () => ({ usePointEntries: () => [] }));
vi.mock('../src/context/TaskContext', () => ({
    useTaskContext: () => ({
        tasks: all, allTasks: all, activeDesignerId: 'd1', registerScrollContainer: () => {},
        filters: { status: [], dateRange: { start: null, end: null }, searchQuery: '' },
        lastAddedTaskId: null, isLoading: false, isSyncing: false, role: 'Manager', updateTask: () => {}, addTask: () => {},
        creativeTypes: [], scopes: [], brands: [], user: { name: 'M', kind: 'manager' }, managers: [], viewMode: 'comfortable',
        setSelectedTask: () => {}, designers: [{ id: 'd1', name: 'D1' }],
    }),
}));

beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-19T12:00:00')); });
afterAll(() => vi.useRealTimers());

const count = (html: string, s: string) => html.split(s).length - 1;

describe('board: unfinished work from earlier days', async () => {
    const { TaskGrid } = await import('../src/components/task/TaskGrid');
    const html = renderToStaticMarkup(<MemoryRouter><TaskGrid /></MemoryRouter>);

    it('shows a pending task from yesterday exactly once (not on both days)', () => {
        expect(count(html, 'PENDING-YESTERDAY')).toBe(1);
    });
    it('shows a rework task from earlier in the week exactly once', () => {
        expect(count(html, 'REWORK-TUESDAY')).toBe(1);
    });
    it('shows it on today with an overdue label', () => {
        expect(html).toMatch(/Overdue by 1 day/i);
        expect(html).toMatch(/Overdue by 2 days/i);
    });
    it("still shows today's own pending task once", () => {
        expect(count(html, 'PENDING-TODAY')).toBe(1);
    });
    it('still shows a task approved on its own day on that day', () => {
        expect(count(html, 'APPROVED-YESTERDAY')).toBe(1);
    });
    it('shows a task finished late once, on the day it was finished, not again on its assigned day', () => {
        expect(count(html, 'DONE-LATE-IN-REVIEW')).toBe(1);
        expect(count(html, 'DONE-LATE-APPROVED')).toBe(1);
        expect(html).toMatch(/Done 1 day late/i);
    });
    it("does not show another designer's task", () => {
        expect(count(html, 'PENDING-OTHER-DESIGNER')).toBe(0);
    });
});
