/**
 * What is in the gap.
 *
 * The third rewrite in the floor sweep, and the one that was missing. A construction level owns
 * the **stone** (`Materials.ts`), a resident owns the **fittings** (`Residents.furnishing`), and
 * nothing owned the thing a room is drawn *around* — so every channel, pool and race in the
 * game was water, in a dungeon whose framework has seven pressures and only one of them wet.
 *
 * ## Why this is worth a pass rather than more drawings
 *
 * Because it is the same drawing. A river cavern and a lava tube are one silhouette: a band of
 * something nobody can cross, banks either side, and a crossing point that is the whole tactical
 * content of the room. What differs is the substance, and a substance is a cell type.
 *
 * Seven sketches in `dungeon/Flows.ts` therefore become a river, a lava tube, a frozen fall, a
 * seam of crystal, a root choke and a spore run — six of §11's named kinds, from drawings that
 * say nothing but `~`.
 *
 * ## The property this shares with the material pass
 *
 * **A fill must not change which cells can be walked on.**
 *
 * This runs after `sealUnreachable`, after the spanning tree and after the corridors, for the
 * same reason the material pass does — it needs the whole floor, including the rock between the
 * rooms. So it carries the same guarantee, kept the same way: every fill is a cell type with
 * water's own walkability, and `fillsAreSafe()` checks that over the list rather than trusting
 * whichever seeds a test happened to try.
 *
 * The check is trivial here and is kept anyway. It is trivial *because* the list is written to
 * make it trivial, and the moment somebody adds a walkable fill — shallows, ash, a frozen
 * surface you can cross — it stops being trivial and starts being the thing that catches it.
 * That one would be a real design: a fill that changes walkability has to run *before* the
 * spanning tree, not here.
 *
 * ## Why it lives in `elements/` and not in `dungeon/`
 *
 * The same reason `Materials.ts` does. Nothing here knows what a dungeon is, or what an
 * environment pressure is — it knows a set of interchangeable cell types and how to swap one
 * for another. **Which** fill a floor gets is `dungeon/Environment.ts`'s business, because that
 * is where the pressures live.
 */

import { CellType, CELL_TYPES, Room, RoomCell } from '../../../room-editor/types/Room';

/**
 * The cell type a drawing uses for "something you cannot cross".
 *
 * Water is the one the glyph legend has and the one every existing design is drawn in, so it is
 * the source of the swap rather than one option among six. A dungeon with no strong pressure
 * keeps it, which is also the right default: most holes in the ground have water in them.
 */
export const FILL_SOURCE: CellType = 'water';

/**
 * Every substance a drawn channel may turn out to hold.
 *
 * `water` is in the list so that "no change" is an ordinary member rather than a special case,
 * and so the safety check has something to compare the others against.
 *
 * `wall` is the odd one and the one worth explaining. No environment ever chooses it —
 * `Environment.fillFor` cannot return it — but a *part* may insist on it, and that is how a gate,
 * a portcullis and a barricade exist without a drawing of their own. A barrier across a room with
 * one way through it is the flow silhouette exactly; what differs is that the thing you cannot
 * cross was built rather than flowed. Which is a cell type, and this is where cell types are
 * swapped.
 *
 * It is also why the fill pass runs *before* the material pass. A `wall` that arrives afterwards
 * is a generic wall standing in a room of dressed stone; a `wall` that arrives first is rock in a
 * cave and masonry in a fortress, because the material pass gets to say what it is made of.
 */
export const FILLS: CellType[] = ['water', 'lava', 'ice', 'crystal', 'fungus', 'roots', 'wall'];

/**
 * Every fill has water's walkability.
 *
 * Returns the offenders rather than a boolean, so a failure names the type that broke it —
 * the same contract as `materialsAreSafe()`, and for the same reason: a pass that could sever a
 * corridor would do it silently, and the seal pass would then wall off half a floor.
 */
export const fillsAreSafe = (): string[] => {
    const source = CELL_TYPES[FILL_SOURCE];

    return FILLS
        .filter(fill => CELL_TYPES[fill].walkable !== source.walkable)
        .map(fill => `${fill} (${CELL_TYPES[fill].walkable}) is not ${FILL_SOURCE} (${source.walkable})`);
};

/** One cell, given what this place has in its channels. Everything else is left alone. */
export const filledWith = (type: CellType, fill: CellType): CellType =>
    (type === FILL_SOURCE ? fill : type);

/**
 * A room whose water is something else.
 *
 * Returns a new room; the template is never touched (ADR-004). Unused by the dungeon generator,
 * which sweeps the whole floor grid rather than each element — but the town side will want the
 * per-room form when a coastal quay in the far north freezes over, so it is written here rather
 * than in the one place that currently needs the other shape.
 */
export const inFill = (room: Room, fill: CellType): Room => ({
    ...room,
    cells: room.cells.map(row => row.map((cell): RoomCell => {
        const type = filledWith(cell.type, fill);
        if (type === cell.type) return cell;

        return { ...cell, type, walkable: CELL_TYPES[type].walkable };
    }))
});
