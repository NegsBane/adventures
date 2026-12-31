/**
 * How the flat map hints at heights (`Relief.ts`): higher ground is lighter and lower ground darker,
 * a ledge throws its shadow on the ground below it, and stairs show their steps, the way they climb.
 *
 * Laid over the ground's own picture and under everything else in the cell, as one more background.
 */

import { CellType, Position } from '../../room-editor/types/Room';
import { FOUR_WAYS, HighGround, WALK_UP, wayOf } from './Relief';

const overlay = (body: string): string =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" preserveAspectRatio="none">${body}</svg>`)}")`;

/** How much one level lightens the ground, and the most that any height does. */
const LIGHTER = 0.028;
const MOST = 0.24;

/** What a level does to the ground's color: more than 0 lightens it. */
export const lightOf = (level: number): number => Math.max(-MOST, Math.min(MOST, level * LIGHTER));

/** A ledge along the northern side, seen from the lower ground: the wall, and its shadow. */
const LEDGE = `<rect x="0" y="0" width="30" height="3" fill="#6f675b"/><rect x="0" y="0" width="30" height="0.9" fill="#d8cfbd"/><rect x="0" y="3" width="30" height="4" fill="#000" opacity="0.28"/>`;
/** Steps that lead up to the north, each a little lighter than the one below it. */
const FLIGHT = `${[0, 1, 2, 3, 4].map(i => `<rect x="3" y="${24 - i * 6}" width="24" height="6" fill="#fff" opacity="${0.06 + i * 0.08}"/><rect x="3" y="${29 - i * 6}" width="24" height="1.2" fill="#000" opacity="0.45"/>`).join('')}
    <rect x="0" y="0" width="3" height="30" fill="#6f675b"/><rect x="27" y="0" width="3" height="30" fill="#6f675b"/>`;
const turned = (body: string, way: number): string => (way === 0 ? body : `<g transform="rotate(${way * 90} 15 15)">${body}</g>`);

const drawn = new Map<string, string>();

const ROCK: ReadonlySet<CellType> = new Set<CellType>(['wall', 'rock', 'masonry', 'warped']);
/**
 * The same ground below the earth, where walls go up to the ceiling: they are as high as each other, whatever
 * their cells say, and the floor of a dais does not end in a ledge at the wall behind it.
 */
export const underRoof = (ground: HighGround): HighGround => ({
    levelAt: ground.levelAt,
    cellAt: at => {
        const cell = ground.cellAt(at);
        return cell && ROCK.has(cell.type) ? null : cell;
    }
});

/** The picture over one cell of a map with heights, as a CSS `url()`, or `null` where there is nothing to hint at. */
export const reliefPictureAt = (ground: HighGround, at: Position): string | null => {
    const cell = ground.cellAt(at);
    if (!cell || cell.type === 'void') return null;
    const level = ground.levelAt(at);
    const way = wayOf(ground, at);
    const ledges = FOUR_WAYS.map((side, index) => {
        const next = { x: at.x + side.x, y: at.y + side.y };
        const beyond = ground.cellAt(next);
        /* (The top of a flight is no ledge, and neither is a wall that stands higher.) */
        return !!beyond && beyond.type !== 'void' && index !== way && ground.levelAt(next) - level > WALK_UP;
    });
    if (level === 0 && way < 0 && !ledges.includes(true)) return null;

    const key = `${level}:${way}:${ledges.map(Number).join('')}`;
    let picture = drawn.get(key);
    if (!picture) {
        const light = lightOf(level);
        picture = overlay(`${light !== 0 ? `<rect width="30" height="30" fill="${light > 0 ? '#fff' : '#000'}" opacity="${Math.abs(light).toFixed(3)}"/>` : ''}${
            way >= 0 ? turned(FLIGHT, way) : ''}${ledges.map((ledge, side) => (ledge ? turned(LEDGE, side) : '')).join('')}`);
        drawn.set(key, picture);
    }
    return picture;
};

/** A map's color for ground of some height, for the small maps: `rgb` from 0 to 255 each. */
export const atHeight = (rgb: [number, number, number], level: number): [number, number, number] => {
    const light = lightOf(level);
    if (light === 0) return rgb;
    const to = light > 0 ? 255 : 0;
    return rgb.map(one => Math.round(one + (to - one) * Math.abs(light))) as [number, number, number];
};
