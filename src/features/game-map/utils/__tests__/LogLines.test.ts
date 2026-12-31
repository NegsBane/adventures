/** The log is written from several places, and read as one list. */

import { entry, PlayLogEntry } from '../../hooks/usePlaySession';
import { mergeLog, roadLine } from '../LogLines';

const day = (days: number, date: string): PlayLogEntry => ({ ...entry(roadLine(days, date)), road: { days, date } });

describe('the log as one list', () => {
    it('puts what happens on the road in its place among the rest, whoever wrote it', () => {
        const [first, blow, last] = [entry('You leave Yewdale.'), entry('A bandit strikes Wren.', 'combat'), entry('You come to Yewdale.')];
        expect(mergeLog([first, last], [blow])).toEqual([first, blow, last]);
    });

    it('says each line once, however many hand it over', () => {
        const line = entry('The road is clear.');
        expect(mergeLog([line], [line])).toEqual([line]);
    });

    it('joins days on the road with nothing between them, and counts on', () => {
        const [a, b, wolf, c] = [day(1, 'the 4th'), day(1, 'the 5th'), entry('A wolf!', 'danger'), day(2, 'the 7th')];
        const lines = mergeLog([a, b, wolf, c]);
        expect(lines.map(line => line.text)).toEqual([
            '2 days on the road. It is the 5th.', 'A wolf!', '2 days on the road. It is the 7th.'
        ]);
        /* Read back from a save, the joined line goes on counting. */
        expect(mergeLog(lines, [day(1, 'the 8th')]).slice(-1)[0].text).toBe('3 days on the road. It is the 8th.');
        const sailed = (days: number, date: string): PlayLogEntry => ({ ...entry(roadLine(days, date, true)), road: { days, date, atSea: true } });
        expect(mergeLog([day(1, 'the 8th'), sailed(1, 'the 9th'), sailed(2, 'the 11th')]).map(line => line.text))
            .toEqual(['A day on the road. It is the 8th.', '3 days at sea. It is the 11th.']);
    });
});
