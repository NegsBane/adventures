/**
 * Map-space lookup across a MapInstance.
 *
 * A MapInstance places several authored Room templates at offsets in one coordinate space.
 * This resolves a map-space position to the room instance and the authored cell underneath
 * it, which every other system (movement, combat, rendering) needs.
 *
 * ADR-004: authored `Room` templates are read-only here. Nothing in this module mutates one.
 */

import { Position, Room, RoomCell } from '../../room-editor/types/Room';
import { isCellWalkable } from '../../room-editor/utils/cellAppearance';
import { MapInstance, MapInstanceRoom, MapEntity } from '../../world/types/World';
import { blockedCells } from '../../magic/utils/Ground';
import { foundSecrets } from './Secrets';
import { isBarred, workedCircuits } from './Mechanisms';
import { occupies, spanOf, squareAt } from './Footprint';
import { climbable, HighGround, levelIn } from './Relief';

export interface MapGrid {
    /** The room instance covering a map-space position, if any. */
    roomAt(position: Position): MapInstanceRoom | null;
    /** The authored cell under a map-space position, if any. */
    cellAt(position: Position): RoomCell | null;
    /** Terrain-only walkability; ignores occupancy. */
    isWalkable(position: Position): boolean;
    /** A living entity standing on this cell, if any. Downed entities do not block. */
    entityAt(position: Position): MapEntity | null;
    /** Walkable and unoccupied. */
    isEnterable(position: Position, ignoreEntityId?: string): boolean;
    /** Bounding box covering every placed room. */
    bounds(): { minX: number; minY: number; maxX: number; maxY: number };
    /**
     * What a step onto a cell costs from a movement budget: 1, or less along a base's road
     * (`MapInstance.stepCosts`). Optional so that a grid made by hand costs 1 everywhere.
     */
    stepCost?(position: Position): number;
    /** Whether any cell costs other than 1, so movement has to count costs rather than cells. */
    costed?: boolean;
    /** How high a cell lies, in steps of half a meter (`Room.heights`). 0 on a flat map. */
    levelAt?(position: Position): number;
    /**
     * Whether somebody walks from a cell to one beside it, as far as the heights go: up a slope, or
     * by stairs, but not over a ledge (`Relief.climbable`). Absent on a flat map, where nothing is
     * in the way.
     */
    climbs?(from: Position, to: Position): boolean;
}

const toLocal = (position: Position, room: MapInstanceRoom): Position => ({
    x: position.x - room.origin.x,
    y: position.y - room.origin.y
});

const withinRoom = (local: Position, template: Room): boolean =>
    local.x >= 0 &&
    local.y >= 0 &&
    local.y < template.cells.length &&
    local.x < (template.cells[local.y]?.length ?? 0);

/**
 * Ground a gargantuan creature will not stand on: the ways between places. A doorway is a gap one
 * cell wide, a stair or a way out is somewhere the map hands you on — none of them is somewhere a
 * thing four cells big fits, and letting it stand on one would let it follow the party off the
 * floor.
 */
const TOO_NARROW = new Set([
    'door', 'secret_door', 'reinforced_door', 'iron_door', 'gate', 'fence_gate',
    'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down',
    'elevator_up', 'elevator_down', 'pit_down', 'entrance', 'exit', 'tunnel'
]);

export const buildMapGrid = (
    instance: MapInstance,
    templates: Map<string, Room>
): MapGrid => {
    // Resolve templates once; a missing template makes its room unreachable rather than
    // throwing, so one bad reference cannot make a whole level unplayable.
    const placed = instance.rooms
        .map(room => ({ room, template: templates.get(room.roomTemplateId) }))
        .filter((entry): entry is { room: MapInstanceRoom; template: Room } => entry.template !== undefined);

    const roomAt = (position: Position): MapInstanceRoom | null => {
        for (const { room, template } of placed) {
            if (withinRoom(toLocal(position, room), template)) return room;
        }
        return null;
    };

    const cellAt = (position: Position): RoomCell | null => {
        for (const { room, template } of placed) {
            const local = toLocal(position, room);
            if (withinRoom(local, template)) return template.cells[local.y][local.x];
        }
        return null;
    };

    /*
     * Ground that is shut.
     *
     * Computed once when the grid is built rather than per lookup, because
     * `isEnterable` is asked for every cell of every frame and a linear scan of the
     * patches inside it would be the one place this feature could be felt.
     *
     * A blocking patch stops the **party** exactly as it stops a monster. A wall that
     * only one side has to respect is worse than no wall — it would make a wall of ice
     * a free win rather than a decision about where to stand.
     */
    const shut = blockedCells(instance);

    /*
     * And the secret doors nobody has noticed yet.
     *
     * A `secret_door` cell is walkable in the table — it is a door — so what makes it a
     * secret is that it is **not yet one of these**. Computed once with `shut`, and for
     * the same reason: `isEnterable` is asked for every cell of every frame.
     */
    const noticed = foundSecrets(instance);

    const hidden = (position: Position): boolean =>
        cellAt(position)?.type === 'secret_door'
        && !noticed.has(`${position.x},${position.y}`);

    /*
     * And the gates nobody has lifted.
     *
     * The same shape as the line above, pointed the other way: a `portcullis` sits on
     * walkable ground and it is the marker that shuts it, where a `secret_door` is a
     * door in the table and it is not being noticed that walls it up. Both are read
     * once here rather than per lookup, because `isEnterable` is asked for every cell
     * of every frame.
     */
    const worked = workedCircuits(instance);

    const barred = (position: Position): boolean => isBarred(cellAt(position), worked);

    /*
     * And the walls raiders have broken through on a base's map (`bases/utils/Breaking.ts`):
     * open from the blow that broke them, before the map is drawn again as rubble.
     */
    const breached = new Set(instance.breached ?? []);
    const walkableCell = (position: Position): boolean =>
        isCellWalkable(cellAt(position)) || breached.has(`${position.x},${position.y}`);

    /* Whoever covers the cell — any of a gargantuan creature's four (`Footprint.occupies`). */
    const entityAt = (position: Position): MapEntity | null =>
        instance.entities.find(entity => !entity.incapacitated && occupies(entity, position)) ?? null;

    /** One cell open to somebody: walkable, not hidden, not barred, not shut, and not taken. */
    const openCell = (position: Position, ignoreEntityId?: string): boolean => {
        if (!walkableCell(position)) return false;
        if (hidden(position)) return false;
        if (barred(position)) return false;
        if (shut.has(`${position.x},${position.y}`)) return false;
        const occupant = entityAt(position);
        return occupant === null || occupant.id === ignoreEntityId;
    };

    /* The heights, on a map that has some. A flat one asks nothing of them. */
    const hilly = placed.some(({ template }) => template.heights !== undefined);
    const high: HighGround = {
        cellAt,
        levelAt: position => {
            for (const { room, template } of placed) {
                const local = toLocal(position, room);
                if (withinRoom(local, template)) return levelIn(template.heights, local.x, local.y);
            }
            return 0;
        }
    };

    const costs = instance.stepCosts ?? {};
    const costed = Object.keys(costs).length > 0;

    return {
        roomAt,
        cellAt,
        entityAt,
        costed,
        ...(hilly ? { levelAt: high.levelAt, climbs: (from: Position, to: Position) => climbable(high, from, to) } : {}),
        stepCost: position => costs[`${position.x},${position.y}`] ?? 1,
        isWalkable: position => walkableCell(position)
            && !hidden(position) && !barred(position),
        isEnterable: (position, ignoreEntityId) => {
            /*
             * Asked on behalf of somebody bigger than a cell, the question is the whole square:
             * every cell open, and none of them a doorway, a stair or a way out. A one-wide
             * corridor cannot hold it and a door will not let it through, so a gargantuan
             * creature stays in the lair it was put in. Everybody else is asked about one cell,
             * exactly as before. See `Footprint.ts`.
             */
            const mover = ignoreEntityId === undefined
                ? undefined
                : instance.entities.find(entity => entity.id === ignoreEntityId);
            const span = mover ? spanOf(mover) : 1;
            if (span === 1) return openCell(position, ignoreEntityId);

            return squareAt(position, span).every(cell =>
                openCell(cell, ignoreEntityId) && !TOO_NARROW.has(cellAt(cell)?.type ?? ''));
        },
        bounds: () => {
            if (placed.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const { room, template } of placed) {
                const height = template.cells.length;
                const width = template.cells[0]?.length ?? 0;
                minX = Math.min(minX, room.origin.x);
                minY = Math.min(minY, room.origin.y);
                maxX = Math.max(maxX, room.origin.x + width - 1);
                maxY = Math.max(maxY, room.origin.y + height - 1);
            }
            return { minX, minY, maxX, maxY };
        }
    };
};
