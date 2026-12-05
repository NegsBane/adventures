/**
 * New log lines go on top, even after the code is reloaded under a running game.
 *
 * Reported as entering a town and Perception rolls landing in the middle of the log. The log
 * is two lists merged by id (`GameMap`), and the id came from a counter that started again at
 * nought whenever the module was loaded afresh — which the dev server does on every edit —
 * while the game kept the lines it already had.
 */

import type { PlayLogEntry } from '../hooks/usePlaySession';

type Entry = (text: string) => PlayLogEntry;
const order = (line: PlayLogEntry) => Number(line.id.replace('log_', ''));

const freshEntry = (): Entry => {
    let made: Entry | undefined;
    jest.isolateModules(() => {
        made = (require('../hooks/usePlaySession') as { entry: Entry }).entry;
    });
    return made!;
};

describe('the order of log lines', () => {
    it('numbers each line after the one before', () => {
        const entry = freshEntry();
        const lines = ['one', 'two', 'three'].map(text => entry(text));
        expect(lines.map(order)).toEqual([...lines.map(order)].sort((a, b) => a - b));
        expect(new Set(lines.map(line => line.id)).size).toBe(3);
    });

    it('numbers a line after the old ones when the module is loaded again', () => {
        const before = freshEntry();
        const old = Array.from({ length: 40 }, (_, at) => before(`old ${at}`));

        const after = freshEntry();
        const arrived = after('You come to Millbrook.');

        const merged = [...old, arrived].sort((a, b) => order(a) - order(b));
        expect(merged[merged.length - 1]).toBe(arrived);
        expect(old.map(line => line.id)).not.toContain(arrived.id);
    });
});
