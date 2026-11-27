import { describe, it, expect } from 'vitest';
import { splitKinds, sumUnits, unitsOf } from '../src/utils/taskType';

describe('sub-task counting', () => {
    it('a task without the field counts once', () => expect(unitsOf({})).toBe(1));
    it('a task counts as its sub-tasks', () => expect(sumUnits([{ subtasks: 3 }, {}, { subtasks: 2 }])).toBe(6));
    it('splits static / video by sub-tasks', () =>
        expect(splitKinds([{ creativeType: 'Static', subtasks: 3 }, { creativeType: 'Video', subtasks: 2 }, { creativeType: 'Video' }])).toEqual({ s: 3, v: 3 }));
});
