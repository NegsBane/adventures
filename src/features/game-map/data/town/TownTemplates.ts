/**
 * Town designs by the part they build, and how big each part can be.
 *
 * Measured off the shipped designs in `public/assets/rooms.json` (`BuiltInElements.ts`) rather
 * than asserted beside them: a part's footprint is the range of sizes its designs come in, so a
 * design drawn bigger in the editor makes room for itself. These were ASCII sketches until
 * 2026-09-29; the measuring is unchanged, and so are the numbers it gives.
 */

import { Room } from '../../../room-editor/types/Room';
import { SizeClass, sliceForClass } from './Families';
import { BUILT_IN_ELEMENTS } from './BuiltInElements';

/** Every shipped town design. */
export const TOWN_TEMPLATES: Room[] = BUILT_IN_ELEMENTS;

const partOf = (room: Room): string | undefined => room.element?.partId;

export const TEMPLATES_BY_PART: Map<string, Room[]> = TOWN_TEMPLATES.reduce(
    (index, room) => {
        const part = partOf(room);
        if (!part) return index;
        const existing = index.get(part);
        if (existing) existing.push(room);
        else index.set(part, [room]);
        return index;
    },
    new Map<string, Room[]>()
);

export interface TemplateSize {
    width: number;
    height: number;
}

export const sizeOf = (room: Room): TemplateSize => ({
    width: room.dimensions.width,
    height: room.dimensions.height
});

export interface PartFootprint {
    minWidth: number;
    maxWidth: number;
    minHeight: number;
    maxHeight: number;
}

/**
 * The smallest and largest a part's designs come in.
 *
 * `kin` pools the designs of related parts — a family — and `sizeClass` takes the small, middle
 * or large third of that pool, smallest first and ties broken by id so the answer never moves.
 * A part with no measurable footprint is a part the generator never offers a plot to.
 */
export const footprintOf = (
    partId: string,
    query: { kin?: string[]; sizeClass?: SizeClass } = {}
): PartFootprint | null => {
    const own = TEMPLATES_BY_PART.get(partId) ?? [];

    const pooled = [...new Set((query.kin ?? []).flatMap(id => TEMPLATES_BY_PART.get(id) ?? []))]
        .sort((x, y) => {
            const a2 = sizeOf(x), b2 = sizeOf(y);
            return (a2.width * a2.height) - (b2.width * b2.height) || x.id.localeCompare(y.id);
        });

    const designs = [...new Set([...own, ...sliceForClass(pooled, query.sizeClass)])];
    if (designs.length === 0) return null;

    const sizes = designs.map(sizeOf);
    return {
        minWidth: Math.min(...sizes.map(size => size.width)),
        maxWidth: Math.max(...sizes.map(size => size.width)),
        minHeight: Math.min(...sizes.map(size => size.height)),
        maxHeight: Math.max(...sizes.map(size => size.height))
    };
};

/** The largest design anywhere, which is what the biggest plot has to accommodate. */
export const templateBounds = {
    maxWidth: TOWN_TEMPLATES.reduce((widest, room) => Math.max(widest, room.dimensions.width), 0),
    maxHeight: TOWN_TEMPLATES.reduce((tallest, room) => Math.max(tallest, room.dimensions.height), 0)
};

/** The designs of a part that fit a plot this size. */
export const templatesFitting = (partId: string, width: number, height: number): Room[] =>
    (TEMPLATES_BY_PART.get(partId) ?? []).filter(room =>
        room.dimensions.width <= width && room.dimensions.height <= height);
