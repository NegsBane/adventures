/**
 * One drawing, nine materials.
 *
 * Step 2 of `docs/Dungeon-Generation-Plan.md`, implementing §10 of the framework. A room is
 * drawn **once** and rendered at any construction level by rewriting its cell types after it has
 * been stamped: rough rock and silt at level 0, dressed stone at level 5, geometry that is wrong
 * at level 8.
 *
 * The arithmetic is the same one that forced shape families on the town side. Nine levels across
 * a hundred and twelve designs is a thousand floor plans, and nobody is drawing a thousand floor
 * plans — so either the levels do not exist or the drawing stops carrying the material.
 *
 * ## The one property this must never break
 *
 * **A material pass must not change which cells can be walked on.**
 *
 * Everything about a dungeon's connectivity is decided before this runs: the spanning tree, the
 * dug corridors, the flood-and-seal backstop. A rewrite that turned a floor into something
 * impassable would sever a corridor *after* the check that says it is not severed, and the seal
 * pass would then quietly wall off half a floor — which is exactly the failure four bad element
 * sketches caused, and it took a day to find because nothing throws.
 *
 * So the guarantee is structural rather than tested-for. Every rewrite is a pair of cell types
 * with the *same* walkability — rock and masonry both block, silt and mosaic both do not — and
 * `materialsAreSafe` checks that over the table itself. Nine levels times five entries is
 * forty-five comparisons, which is a cheaper and stronger check than flooding every design at
 * every level and hoping the seeds covered it.
 *
 * ## Why it lives in `elements/` and not in `dungeon/`
 *
 * The plans say so, and they are right: a town's buildings want the same treatment — a cottage
 * in wattle, in timber and in stone is one drawing and three materials. Nothing here knows what
 * a dungeon is.
 */

import { CellType, CELL_TYPES, Room, RoomCell } from '../../../room-editor/types/Room';

/** §10's nine levels. 0 is a cave nobody touched; 8 is something that should not stand up. */
export const CONSTRUCTION_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
export type ConstructionLevel = (typeof CONSTRUCTION_LEVELS)[number];

/**
 * How each level reads to somebody standing in it — a sentence for the floor description.
 *
 * `CONSTRUCTION_NAMES` below were used for this, as *"The work is naturally occupied."*,
 * which is the scale's own vocabulary read out loud. These say what the scale **means**.
 */
export const CONSTRUCTION_PROSE: Record<ConstructionLevel, string> = {
    0: 'Nobody made this; it is rock as the water left it.',
    1: 'Something has lived here long enough to wear paths into the stone.',
    2: 'Somebody has squared off a corner here and there, and no more.',
    3: 'The walls went up in a hurry, and it shows.',
    4: 'It was built on purpose, by people who meant it to stand.',
    5: 'Good work: the joints are tight and the arches true.',
    6: 'Every surface has been worked — carved, fitted, finished.',
    7: 'Masterwork, and old enough that nobody could do it now.',
    8: 'Nothing about how this was made ought to be possible.'
};

/** What each level is called, for reading a diff and the editor. */
export const CONSTRUCTION_NAMES: Record<ConstructionLevel, string> = {
    0: 'completely natural',
    1: 'naturally occupied',
    2: 'slightly modified',
    3: 'roughly built',
    4: 'deliberately constructed',
    5: 'skilfully built',
    6: 'elaborate',
    7: 'masterwork, and old',
    8: 'impossible'
};

/**
 * How each level rewrites the structural cells.
 *
 * Only `wall` and `floor` are listed, and that restraint is deliberate. A door is a door at
 * every level, a stairway is a stairway, and water is water — rewriting those would be a
 * generator with opinions about things the author already decided. The two entries here are the
 * two the *material* owns.
 *
 * The levels move on two axes rather than one, so that adjacent levels are still told apart:
 * walls go rock → hewn → dressed → wrong, floors go silt → rubble → flagged → figured. Six and
 * seven share a wall and differ in the floor; seven and eight share a floor and differ in the
 * wall. Nine distinguishable results from five materials.
 */
export type MaterialMap = Partial<Record<CellType, CellType>>;

export const MATERIALS: Record<ConstructionLevel, MaterialMap> = {
    0: { wall: 'rock', floor: 'silt' },
    1: { wall: 'rock', floor: 'silt' },
    2: { wall: 'rock', floor: 'rubble' },
    3: { wall: 'wall', floor: 'rubble' },
    4: { wall: 'wall', floor: 'floor' },
    5: { wall: 'masonry', floor: 'floor' },
    6: { wall: 'masonry', floor: 'path' },
    7: { wall: 'masonry', floor: 'mosaic' },
    8: { wall: 'warped', floor: 'mosaic' }
};

/** Level 1 and level 0 differ only in who is living there, so one is the default. */
export const DEFAULT_CONSTRUCTION: ConstructionLevel = 4;

export const asLevel = (value: number | undefined): ConstructionLevel => {
    const clamped = Math.max(0, Math.min(8, Math.round(value ?? DEFAULT_CONSTRUCTION)));
    return clamped as ConstructionLevel;
};

/**
 * Every rewrite preserves walkability.
 *
 * Exported rather than kept private because it is the claim the whole pass rests on, and a claim
 * worth asserting is worth being able to assert from outside. Returns the offenders rather than
 * a boolean, so a failure names the pair that broke it.
 */
export const materialsAreSafe = (): string[] => {
    const broken: string[] = [];

    CONSTRUCTION_LEVELS.forEach(level => {
        Object.entries(MATERIALS[level]).forEach(([from, to]) => {
            const before = CELL_TYPES[from as CellType];
            const after = CELL_TYPES[to as CellType];

            if (before.walkable !== after.walkable) {
                broken.push(`level ${level}: ${from} (${before.walkable}) → ${to} (${after.walkable})`);
            }
        });
    });

    return broken;
};

/** One cell, at a construction level. Anything the level says nothing about is left alone. */
export const materialFor = (type: CellType, level: ConstructionLevel): CellType =>
    MATERIALS[level][type] ?? type;

/**
 * A room rendered in the material of a construction level.
 *
 * Returns a new room; the template is never touched (ADR-004 — an authored `Room` is read-only,
 * and the same design is about to be stamped somewhere else at a different level).
 *
 * `placementType` rides along untouched. A chest is a chest whether the wall behind it is cave
 * rock or dressed stone.
 */
export const inMaterial = (room: Room, level: ConstructionLevel): Room => ({
    ...room,
    cells: room.cells.map(row => row.map((cell): RoomCell => {
        const type = materialFor(cell.type, level);
        if (type === cell.type) return cell;

        return { ...cell, type, walkable: CELL_TYPES[type].walkable };
    }))
});
