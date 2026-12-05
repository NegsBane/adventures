/**
 * Hand-authored town buildings, written as ASCII.
 *
 * ## Why templates rather than more rectangle code
 *
 * The generator drew every building as a hollow rectangle with a door in one side. Giving it
 * a catalogue of *parts* fixed what a building was called and an irregular wall fixed the
 * town's silhouette, but an inn was still a box, a smithy was still a box, and the only
 * difference between them was the label. Nothing inside a building said what it was.
 *
 * Procedural interiors would be the obvious answer and the wrong one. What makes an inn read
 * as an inn is that the common room is *bigger* than the bedrooms, the bar faces the door,
 * and the tables sit between the two — relationships a layout grammar can express only by
 * being told them one at a time, at which point it is a template with extra steps. So these
 * are drawn by hand, and the variety comes from having ten of each.
 *
 * ## The format
 *
 * A sketch is an array of equal-or-ragged strings, one character per cell:
 *
 * ```
 * const INN: string[] = [
 *     '#########',
 *     '#▭.▭.#..#',
 *     '#....#@.#',
 *     '####+#..#',
 *     '   #.....',
 * ];
 * ```
 *
 * **A space means "leave whatever was here".** That one rule is what lets a building be
 * L-shaped, cross-shaped, or have a yard cut out of its corner — the sketch is a stamp with
 * transparent pixels, not a rectangle that must be filled. It is also why a sketch's rows
 * may be ragged: anything past the end of a row is untouched.
 *
 * Glyphs are mnemonic where they can be (`~` water, `†` grave, `=` table) and arbitrary
 * where they cannot. The full legend is `GLYPHS` below, and `UNKNOWN GLYPH` is a loud test
 * failure rather than a silent floor tile, because a typo in a sketch is otherwise invisible.
 */

import {
    Room, RoomCell, CellType, Position, PlacementType, CELL_TYPES
} from '../../../room-editor/types/Room';

/** What each character in a sketch means. */
interface Glyph {
    type: CellType;
    placement?: PlacementType;
    /** Recorded on the cell, so an occupant can speak as what they are. */
    role?: boolean;
}

/**
 * The legend.
 *
 * Two characters are special and are not in here:
 *   - `' '` leaves the cell untouched, which is how a sketch takes a shape other than a box.
 *   - `'@'` is the occupant's post — an `npc_location` that also inherits the part's trade.
 */
export const GLYPHS: Record<string, Glyph> = {
    // Structure
    '#': { type: 'wall' },
    '.': { type: 'floor' },
    '+': { type: 'door' },

    // Ground
    ',': { type: 'grass' },
    ':': { type: 'path' },
    '~': { type: 'water' },
    '%': { type: 'rubble' },

    // Planting
    'T': { type: 'tree' },
    'h': { type: 'hedge' },
    '*': { type: 'flowers' },
    'f': { type: 'fence' },

    // Furnishing
    '=': { type: 'table' },
    'B': { type: 'counter' },
    'b': { type: 'bed' },
    'H': { type: 'hearth' },
    'M': { type: 'machine' },
    'A': { type: 'altar' },
    'p': { type: 'bench' },
    's': { type: 'shelf' },
    'c': { type: 'crate' },
    'o': { type: 'barrel' },
    'S': { type: 'statue' },
    'g': { type: 'grave' },
    'n': { type: 'sign' },

    // Contents. `$` is whatever the part is worth looting; `!` is a chest.
    '$': { type: 'floor', placement: 'random_item_spot' },
    '!': { type: 'floor', placement: 'treasure_chest' },
    '?': { type: 'floor', placement: 'lore_fragment' },

    /*
     * Underground only.
     *
     * A settlement is where the party regroups, so nothing in a town design uses these and a
     * test says so. Below ground they are the point: something waiting in the dark, and
     * ground both sides can be shoved onto (`Hazards.ts`) so a fight is winnable by position
     * as well as by damage.
     */
    'X': { type: 'floor', placement: 'spawn_point' },
    '^': { type: 'floor', placement: 'trap' },

    // The occupant.
    '@': { type: 'floor', placement: 'npc_location', role: true }
};

/** A cell a sketch does not touch. */
export const TRANSPARENT = ' ';

/**
 * One hand-drawn design, before it becomes a room.
 *
 * Used by both generators. It was named `TownTemplate` when towns were the only thing built
 * this way; the alias below keeps the older name working while the type says what it is.
 */
export interface ElementSketch {
    /** Which catalogue part this is a design for. */
    partId: string;
    /** Unique within the part, e.g. `inn_corner`. */
    id: string;
    /** What makes this one different, in a few words. Shown nowhere; read by whoever edits. */
    name: string;
    sketch: string[];
}

export type TownTemplate = ElementSketch;

export const sketchWidth = (sketch: string[]): number =>
    sketch.reduce((widest, row) => Math.max(widest, row.length), 0);

export const sketchHeight = (sketch: string[]): number => sketch.length;

/** Every cell a sketch actually paints, in local coordinates. */
export const sketchCells = (sketch: string[]): Array<{ at: Position; glyph: string }> => {
    const cells: Array<{ at: Position; glyph: string }> = [];
    sketch.forEach((row, y) => {
        [...row].forEach((glyph, x) => {
            if (glyph === TRANSPARENT) return;
            cells.push({ at: { x, y }, glyph });
        });
    });
    return cells;
};

/**
 * The cell a glyph becomes, or null for an unknown one.
 *
 * Walkability is read from `CELL_TYPES` rather than restated here. Two lists of what blocks
 * movement is one list too many: a furnishing that was solid on the map and walkable in a
 * template would let the party stand inside a forge.
 */
export const cellFor = (glyph: string, role?: string): RoomCell | null => {
    const mapping = GLYPHS[glyph];
    if (!mapping) return null;

    return {
        type: mapping.type,
        walkable: CELL_TYPES[mapping.type].walkable,
        ...(mapping.placement ? { placementType: mapping.placement } : {}),
        ...(mapping.role && role ? { properties: { role } } : {})
    };
};

/** Whether a glyph can be walked on. Used by the template checks and by the generator. */
export const glyphWalkable = (glyph: string): boolean => {
    const mapping = GLYPHS[glyph];
    return mapping ? CELL_TYPES[mapping.type].walkable : false;
};

/**
 * Turn a sketch into an ordinary `Room` the editor can open.
 *
 * This is the bridge between how these are *written* and how they are *used*. ASCII is by
 * far the best way to author two hundred and sixty floor plans by hand — you can see the
 * building. It is a terrible way to let a player tweak one. So the sketches remain the source
 * the game ships, and this converts them into rooms that go into storage, appear in the Room
 * Editor's list, and can be edited, duplicated or deleted like anything else.
 *
 * A transparent cell becomes a `void` cell, which is the same idea made explicit: the editor
 * has a Nothing brush, and painting it carves the corner out of a building.
 */
export const roomFromSketch = (
    template: TownTemplate,
    options: { scope?: 'town' | 'dungeon' | 'both'; role?: string; family?: string } = {}
): Room => {
    const width = sketchWidth(template.sketch);
    const height = sketchHeight(template.sketch);
    const { scope = 'town', role, family } = options;

    const cells: RoomCell[][] = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x): RoomCell => {
            const glyph = template.sketch[y]?.[x] ?? TRANSPARENT;
            return cellFor(glyph, role) ?? { type: 'void', walkable: false };
        })
    );

    return {
        // Stable and derived, so re-seeding recognises what it has already written and a
        // player's edits are never duplicated into a second copy.
        id: `element_${template.id}`,
        name: `${template.partId}: ${template.name}`,
        description: `A ${template.name} design for a ${template.partId}.`,
        dimensions: { width, height },
        cells,
        createdAt: new Date('2026-09-12'),
        updatedAt: new Date('2026-09-12'),
        tags: ['element', scope, `part:${template.partId}`],
        element: {
            partId: template.partId,
            ...(family ? { family } : {}),
            scope,
            weight: 1,
            builtIn: true
        }
    };
};

/*
 * ---- And back again ----------------------------------------------------------------------
 *
 * The designs were authored as sketches until 2026-09-29 and are rooms in
 * `public/assets/rooms.json` now. Every glyph above maps to a distinct cell, and an unpainted
 * one to `void`, so the conversion runs backwards exactly — which is what lets the tests that
 * check a design by *looking* at it (closed walls, a door, a keeper inside) go on doing so.
 */

const GLYPH_OF = new Map(Object.entries(GLYPHS).map(([glyph, mapping]) =>
    [`${mapping.type}|${mapping.placement ?? ''}`, glyph] as const));

/** The glyph a cell would have been drawn with. */
export const glyphFor = (cell: RoomCell): string =>
    cell.type === 'void'
        ? TRANSPARENT
        : GLYPH_OF.get(`${cell.type}|${cell.placementType ?? ''}`) ?? '?';

/** A shipped design, as the sketch it was drawn from. */
export const sketchOf = (room: Room): ElementSketch => ({
    id: room.id.replace(/^element_/, ''),
    partId: room.element?.partId ?? '',
    name: room.name.replace(/^[^:]+: /, ''),
    sketch: room.cells.map(row => row.map(glyphFor).join('').replace(/\s+$/, ''))
});
