/**
 * The log's lines, from everybody who writes them, as one list.
 *
 * Three write: the map (`usePlaySession`), the run (`useGameSession`), and whatever was kept with
 * the save. They share one counter (`entry`), and the number in a line's id is its place.
 */

import type { PlayLogEntry } from '../hooks/usePlaySession';

/** How many of the last lines are kept with the save: what a player reads back after a reload, and no more. */
export const LOG_KEPT = 40;


/** The number in the id, whatever stands before it. */
const placeOf = (line: PlayLogEntry): number => Number(/(\d+)/.exec(line.id)?.[1] ?? 0);

/** "3 days on the road. It is …": one line that counts on, for days with nothing in between. */
export const roadLine = (days: number, date: string, atSea = false): string =>
    `${days === 1 ? 'A day' : `${days} days`} ${atSea ? 'at sea' : 'on the road'}. It is ${date}.`;

/**
 * Everything in the order it was said, each line once, and one line for the days on the road that
 * nothing came between. The joined line keeps the last one's place and date.
 */
export const mergeLog = (...sources: PlayLogEntry[][]): PlayLogEntry[] => {
    const byId = new Map<string, PlayLogEntry>();
    sources.forEach(lines => lines.forEach(line => byId.set(line.id, line)));
    const inOrder = [...byId.values()].sort((a, b) => placeOf(a) - placeOf(b));

    return inOrder.reduce<PlayLogEntry[]>((said, line) => {
        const before = said[said.length - 1];
        if (line.road && before?.road && !line.road.atSea === !before.road.atSea) {
            const days = before.road.days + line.road.days;
            said[said.length - 1] = { ...line, road: { ...line.road, days }, text: roadLine(days, line.road.date, line.road.atSea) };
        } else said.push(line);
        return said;
    }, []);
};
