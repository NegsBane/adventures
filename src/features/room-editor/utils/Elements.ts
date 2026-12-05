/**
 * The library of building blocks a generator draws from.
 *
 * ## Why this exists
 *
 * The town generator's designs began life as ASCII constants in the game-map feature. That
 * made them readable and it made them **unreachable**: a player could not open an inn, move
 * the bar, and see the change; and adding a new kind of building meant editing code.
 *
 * They are ordinary `Room`s now — the same objects the Room Editor draws, saves and lists —
 * marked with `Room.element`. The generator reads its whole library out of storage, so the
 * editor *is* the content pipeline. A design you draw this afternoon is in the next town you
 * walk into.
 *
 * ## What this costs, stated plainly
 *
 * Generation is seeded and reproducible (ADR-005), and it still is — but the seed alone no
 * longer determines a town. **The seed plus the library** does. Two players with different
 * libraries walking into "the same" settlement will see different buildings, and a player
 * who edits an element changes every town that uses it.
 *
 * That is the right trade for content that can be authored, and it is made as safe as it can
 * be: selection is ordered by element id rather than by whatever order storage returned, so
 * the *same* library always yields the same town.
 */

import { Room, ElementScope } from '../types/Room';

/** A room that is a building block, with the bits a generator needs to hand. */
export interface ElementDesign {
    room: Room;
    partId: string;
    /** The pool of shapes this design belongs to, if its author gave it one. */
    family?: string;
    scope: ElementScope;
    width: number;
    height: number;
    weight: number;
}

/** How large a design is *within its family*. See `game-map/data/town/Families.ts`. */
export type SizeClass = 'small' | 'medium' | 'large';

/**
 * Where a part may look for designs, beyond the ones drawn for it.
 *
 * `kin` is supplied by the *catalogue*, which lives in the game-map feature; the editor
 * must not depend on it, so the library is told rather than asked. `family` is the free-text
 * tag a player can put on a design of their own. Both are honoured, so a part finds its
 * shapes whether they were shipped or drawn this afternoon.
 */
export interface DesignQuery {
    kin?: string[];
    family?: string;
    sizeClass?: SizeClass;
}

export const isElement = (room: Room): boolean =>
    typeof room.element?.partId === 'string' && room.element.partId.length > 0;

const toDesign = (room: Room): ElementDesign => ({
    room,
    partId: room.element!.partId,
    family: room.element!.family,
    scope: room.element!.scope,
    // Rooms saved before an element had a weight, and rooms drawn by a player who did not
    // care, both mean "as likely as the others".
    weight: Math.max(0, room.element!.weight ?? 1),
    width: room.dimensions.width,
    height: room.dimensions.height
});

/** Whether an element may be placed by a generator working in this scope. */
export const inScope = (design: ElementDesign, scope: 'town' | 'dungeon'): boolean =>
    design.scope === 'both' || design.scope === scope;

export interface ElementLibrary {
    /** Every design for a part that fits a plot of this size, in a stable order. */
    designsFor(
        partId: string, width: number, height: number, query?: DesignQuery
    ): ElementDesign[];
    /** Every design for a part, whatever its size. */
    allFor(partId: string, query?: DesignQuery): ElementDesign[];
    /** Parts the library can build at all. */
    parts(): string[];
    size: number;
}

/**
 * The slice of an area-sorted pool a size class takes.
 *
 * Duplicated from `town/Families.ts` rather than imported, because the editor may not
 * depend on the game-map catalogue and this is four lines of arithmetic. The two are held
 * together by a test rather than by an import.
 */
const sliceForClass = (sorted: ElementDesign[], sizeClass?: SizeClass): ElementDesign[] => {
    if (sizeClass === undefined || sorted.length < 3) return sorted;
    const third = Math.floor(sorted.length / 3);
    if (sizeClass === 'small') return sorted.slice(0, third);
    if (sizeClass === 'large') return sorted.slice(sorted.length - third);
    return sorted.slice(third, sorted.length - third);
};

/**
 * Index a set of rooms as a library for one kind of generator.
 *
 * Sorted by room id, which is the whole of the determinism story: IndexedDB does not promise
 * an order, so without this the same seed and the same library could still lay out two
 * different towns depending on what order storage felt like returning things in.
 */
export const buildElementLibrary = (
    rooms: Room[],
    scope: 'town' | 'dungeon'
): ElementLibrary => {
    const designs = rooms
        .filter(isElement)
        .map(toDesign)
        .filter(design => inScope(design, scope) && design.weight > 0)
        .sort((a, b) => a.room.id.localeCompare(b.room.id));

    const byPart = new Map<string, ElementDesign[]>();
    designs.forEach(design => {
        const existing = byPart.get(design.partId);
        if (existing) existing.push(design);
        else byPart.set(design.partId, [design]);
    });

    const byFamily = new Map<string, ElementDesign[]>();
    designs.forEach(design => {
        if (!design.family) return;
        const existing = byFamily.get(design.family);
        if (existing) existing.push(design);
        else byFamily.set(design.family, [design]);
    });

    /**
     * Everything a part may draw on: its own designs, plus its family's, sliced by class.
     *
     * The two are pooled *before* the class is applied and the part's own designs are then
     * added back unconditionally. A part that has drawings of its own always keeps them —
     * declaring a size class must never take away a design somebody drew for this exact
     * building, only add ones drawn for its cousins.
     */
    const poolFor = (partId: string, query?: DesignQuery): ElementDesign[] => {
        const own = byPart.get(partId) ?? [];
        if (!query || (!query.family && !query.kin?.length)) return own;

        const kin = (query.kin ?? []).flatMap(id => byPart.get(id) ?? []);
        const tagged = query.family ? byFamily.get(query.family) ?? [] : [];

        const pooled = [...new Set([...kin, ...tagged])]
            .sort((a, b) => (a.width * a.height) - (b.width * b.height)
                || a.room.id.localeCompare(b.room.id));

        return [...new Set([...own, ...sliceForClass(pooled, query.sizeClass)])]
            .sort((a, b) => a.room.id.localeCompare(b.room.id));
    };

    return {
        designsFor: (partId, width, height, query) =>
            poolFor(partId, query).filter(
                design => design.width <= width && design.height <= height
            ),
        allFor: (partId, query) => poolFor(partId, query),
        parts: () => [...byPart.keys()].sort(),
        size: designs.length
    };
};

/** An empty library, for callers that genuinely have nothing. */
export const EMPTY_LIBRARY: ElementLibrary = buildElementLibrary([], 'town');
