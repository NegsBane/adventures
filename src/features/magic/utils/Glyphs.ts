/**
 * What a spell looks like on the map.
 *
 * A ranged attack is the one event in a fight with **nothing to look at**: damage arrives and
 * the thing that caused it is nine tiles away in the dark. `Reach.ts` answered that for arrows
 * with a tracer; a spell needs the same and more of it, because it can also cover ground.
 *
 * ## One glyph per element, chosen once
 *
 * Read by the map *and* by the spell card, so a player who learns that `*` is fire learns it
 * once. A second table for the card would drift from this one, which is the same argument
 * `Describe.ts` makes about prose.
 *
 * The glyphs are drawn from the ASCII the rest of the map already speaks — `-`, `|`, `/`, `\`
 * are the arrow tracer, so nothing here reuses them.
 */

import { Position } from '../../room-editor/types/Room';
import { Element, Shape, ShapeKind } from '../types/Spell';
import { coverageOrigin } from './Areas';

export const ELEMENT_GLYPHS: Record<Element, string> = {
    fire: '*',
    frost: '#',
    lightning: '≈',
    acid: '~',
    poison: '§',
    force: '◆',
    radiant: '+',
    shadow: '▒',
    arcane: '✦'
};

/**
 * One cell of a spell, as the renderer wants it.
 *
 * `ring` is the distance from wherever the effect started, and it exists so a burst can bloom
 * outward rather than appearing all at once. That is the one place a spell differs from an
 * arrow: an arrow is instant and a lit path reads as a streak, but an explosion that arrives
 * everywhere simultaneously reads as a flat rectangle of colour.
 */
export interface SpellMark {
    glyph: string;
    element: Element;
    /** Cells from the origin of the effect. Drives the stagger. */
    ring: number;
    /** Which family of animation to use. */
    shape: ShapeKind;
}

const stride = (a: Position, b: Position): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * The marks for one cast, keyed by `"x,y"`.
 *
 * Built from the cells the cast actually resolved against, not recomputed — passed in by the
 * caller for the same reason the preview is: two ways of working out the same thing eventually
 * disagree, and an animation that disagrees with the resolver is a lie about what happened.
 */
export const marksFor = (
    covered: Position[],
    shape: Shape,
    from: Position,
    at: Position,
    element: Element
): Record<string, SpellMark> => {
    const origin = coverageOrigin(shape, from, at);
    const glyph = ELEMENT_GLYPHS[element];
    const marks: Record<string, SpellMark> = {};

    covered.forEach(cell => {
        marks[`${cell.x},${cell.y}`] = {
            glyph,
            element,
            ring: stride(origin, cell),
            shape: shape.kind
        };
    });

    return marks;
};

/**
 * Which element a spell is *about*.
 *
 * A spell may carry several payloads and only some of them have an element — `Thunderclap` is
 * force and a shove, `Web` is a condition and nothing else. The first element found wins, and
 * a spell with none at all is drawn as `arcane`, which is what raw shaped intent looks like.
 */
export const elementOf = (payloads: Array<{ kind: string; element?: Element }>): Element => {
    const found = payloads.find(payload => payload.element !== undefined);
    return found?.element ?? 'arcane';
};
