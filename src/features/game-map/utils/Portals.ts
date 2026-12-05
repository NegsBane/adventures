import { MapInstance } from '../../world/types/World';
import { Position } from '../../room-editor/types/Room';

/**
 * Where a portal puts you, said out loud.
 *
 * A `Connection` whose two ends are on the same map is a portal (`DungeonGeneration.ts`,
 * §11), and the traversal half of that needed no new machinery. The half that did was
 * telling the player: the pair is drawn on the floor at both ends and stepping on either
 * carries the party to the other, so without this the only way to learn what a cell does is
 * to stand on it and find out. A ruin that swallows you and puts you somewhere unexpected is
 * good once and tiresome the fourth time.
 *
 * The map has known both ends since it was generated. Nothing here is a mechanism; it is the
 * map answering a question it could always answer.
 */

/** One end of a portal, and what is on the other side of it. */
export interface PortalEnd {
    /** The connection both ends share, so a pair can be recognised as a pair. */
    id: string;
    /** Where this end is, in map space. */
    at: Position;
    /** Where standing on it puts you. */
    to: Position;
    /** Whether the far end carries you back. Every generated portal does; a one-way may not. */
    returns: boolean;
}

/**
 * Both ends of every portal on a map, in map space.
 *
 * Read off the connections rather than stored, for the reason every derived thing in this
 * codebase is: a stored copy is a copy that can go stale.
 */
export const portalsOn = (instance: MapInstance): PortalEnd[] =>
    instance.connections
        .filter(connection => connection.kind === 'portal')
        .flatMap(connection => {
            const forward: PortalEnd = {
                id: connection.id,
                at: connection.fromCell,
                to: connection.toCell,
                returns: connection.oneWay !== true
            };

            // A one-way portal has one end worth marking: the far cell is ordinary ground
            // that happens to be where people arrive, and ringing it would promise a way back.
            return connection.oneWay === true
                ? [forward]
                : [forward, { ...forward, at: connection.toCell, to: connection.fromCell }];
        });

/**
 * Eight points of the compass, in the order `atan2` walks them with y counted downward.
 *
 * Eight rather than four because four makes a portal that goes up and across read as one
 * that goes straight up, and the whole value of saying it is that the player can look at the
 * right part of the map before deciding.
 */
const COMPASS = [
    'east', 'south-east', 'south', 'south-west',
    'west', 'north-west', 'north', 'north-east'
] as const;

/**
 * Which way and how far, in words.
 *
 * Paces are Chebyshev distance, because that is what a step costs on this grid: a diagonal
 * is one move, so counting a diagonal as one and a bit would be telling the player a number
 * they cannot use.
 */
/**
 * Which way, in one word, with no unit attached.
 *
 * Split out from `describeWay` so the overworld can borrow it. The distance *word* is the
 * only part that does not travel between the two scales — a pace is a step in a corridor
 * and a tile is a day in the open country, and saying "paces" on a world map would be
 * quoting a number the player cannot use, which is the exact fault the note below warns
 * about in the other direction.
 */
export const bearingFrom = (from: Position, to: Position): string | null => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (dx === 0 && dy === 0) return null;

    const eighths = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    return COMPASS[(eighths + 8) % 8];
};

export const describeWay = (from: Position, to: Position): string => {
    const paces = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    const bearing = bearingFrom(from, to);
    if (!bearing) return 'nowhere at all';

    return `${paces === 1 ? 'a pace' : `${paces} paces`} ${bearing}`;
};

/** A portal end in a sentence, for a tooltip or a line of log. */
export const describePortal = (end: PortalEnd): string =>
    `A portal — it puts you ${describeWay(end.at, end.to)}`
    + (end.returns ? ', and brings you back.' : ', and will not bring you back.');
