import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { Task } from '../src/types';

const t = (id: string, title: string, date: string, status: Task['status'], extra: Partial<Task> = {}): Task =>
    ({ id, title, description: '', link: '', status, date, designerId: 'd1', ...extra });

// Today is Thursday 2026-11-19; the board shows Thu 19 onwards (Sundays skipped)
const all: Task[] = [
    t('a', 'PENDING-YESTERDAY', '2026-11-18', 'Pending'),
    t('b', 'PENDING-TODAY', '2026-11-19', 'Pending'),
    t('c', 'REWORK-TUESDAY', '2026-11-17', 'Rework'),
    t('d', 'APPROVED-YESTERDAY', '2026-11-18', 'Approved', { doneAt: '2026-11-18T10:00:00' }),
    // assigned Tue 17, sent for review today (Thu 19): a "done late" task
    t('f', 'DONE-LATE-IN-REVIEW', '2026-11-17', 'Pending Approval', { doneAt: '2026-11-19T10:00:00' }),
    t('g', 'DONE-LATE-APPROVED', '2026-11-17', 'Approved', { doneAt: '2026-11-19T09:00:00' }),
    t('h', 'FUTURE-FRIDAY-21', '2026-11-21', 'Pending'),
    t('i', 'FUTURE-TUESDAY-24', '2026-11-24', 'Pending'),
    t('e', 'PENDING-OTHER-DESIGNER', '2026-11-18', 'Pending', { designerId: 'd2' }),
];

vi.mock('../src/utils/counts', () => ({ usePointEntries: () => [] }));
vi.mock('../src/context/TaskContext', () => ({
    useTaskContext: () => ({
        tasks: all, allTasks: all, activeDesignerId: 'd1', registerScrollContainer: () => {},
        filters: { status: [], dateRange: { start: null, end: null }, searchQuery: '' },
        lastAddedTaskId: null, isLoading: false, isSyncing: false, role: 'Manager', updateTask: () => {}, addTask: () => {}, leaveOn: () => undefined,
        creativeTypes: [], typeChoices: () => [], scopes: [], brands: [], user: { name: 'M', kind: 'manager' }, managers: [], viewMode: 'comfortable',
        setSelectedTask: () => {}, designers: [{ id: 'd1', name: 'D1' }],
    }),
}));

const count = (html: string, s: string) => html.split(s).length - 1;
let html = '';

// The clock is fixed BEFORE the board is rendered, so the test does not depend on the real date.
beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-19T12:00:00'));
    const { TaskGrid } = await import('../src/components/task/TaskGrid');
    html = renderToStaticMarkup(<MemoryRouter><TaskGrid /></MemoryRouter>);
});
afterAll(() => vi.useRealTimers());

describe('board: today onwards, unfinished work carried to today', () => {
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
    it('does not show earlier days at all', () => {
        for (const d of ['Nov 16', 'Nov 17', 'Nov 18']) expect(html).not.toContain('>' + d + '<');
        expect(count(html, 'APPROVED-YESTERDAY')).toBe(0);
    });
    it('starts at today and shows the next days, with new tasks on future days', () => {
        for (const d of ['Nov 19', 'Nov 20', 'Nov 21', 'Nov 23', 'Nov 24']) expect(html).toContain('>' + d + '<');
        expect(html).not.toContain('>Nov 22<'); // Sunday is skipped
        expect(count(html, 'FUTURE-FRIDAY-21')).toBe(1);
        expect(count(html, 'FUTURE-TUESDAY-24')).toBe(1);
    });
    it('shows a task finished late once, on the day it was finished, not again on its assigned day', () => {
        expect(count(html, 'DONE-LATE-IN-REVIEW')).toBe(1);
        expect(count(html, 'DONE-LATE-APPROVED')).toBe(1);
        expect(html).toMatch(/Done 2 days late/i);
    });
    it("does not show another designer's task", () => {
        expect(count(html, 'PENDING-OTHER-DESIGNER')).toBe(0);
    });
});
