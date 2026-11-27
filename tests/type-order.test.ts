import { describe, it, expect } from 'vitest';
import { TYPE_ORDER, ROW_ORDER, TASK_TYPES } from '../src/utils/points';

describe('task type order', () => {
    it('is the team list, exactly', () => expect(TYPE_ORDER).toEqual([
        'Static: SM Creative', 'Static: SM Carousel', 'Static: Banner Design', 'Static: Lollipop Design', 'Static: YT Thumbnails', 'Static: Logo Design', 'Static: Creative Changes', 'Static: Packaging Design',
        'Video: SM Reel 15 Sec', 'Video: AD Reel', 'Video: SM Reel 1 Min', 'Video: Full Podcast Reel', 'Video: YouTube 10 Min Video', 'Video: Sound Design', 'Video: Render',
        'Resize: AD Creative Adapts', 'Resize: AD Reel Adapts', 'Resize: AD Reel Changes', 'Resize: SM Reel Changes',
        'Print: Brochure Design', 'Print: Hoardings', 'Print: Standee Design',
        'Podcast: Trailer', 'Podcast: Teaser',
    ]));
    it('every name is on the rate card, and the Daily Log lists them first in that order', () => {
        expect(TYPE_ORDER.every(n => TASK_TYPES.some(t => t.name === n))).toBe(true);
        expect(ROW_ORDER.slice(0, 24).map(i => TASK_TYPES[i].name)).toEqual(TYPE_ORDER);
    });
});
