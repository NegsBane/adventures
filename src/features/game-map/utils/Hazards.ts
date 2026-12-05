/**
 * Terrain that hurts, and shoving things into it.
 *
 * The vision:
 *
 * > *"Environmental Interaction: Similar to Divinity: Original Sin, allow the terrain to
 * > matter. A 'dark medieval' world feels more immersive if you can kick an enemy into a
 * > spike trap or ignite a puddle of oil."*
 *
 * And the charter names environmental manipulation explicitly as one of the several
 * strategies every encounter must be winnable by:
 *
 * > *"Multiple Solutions. Every encounter should be winnable through several different
 * > 'creative' strategies — brute force, stealth, magic, or even environmental
 * > manipulation (like collapsing a ceiling)."*
 *
 * So a shove is not a damage option. It is the option that costs no damage at all and works
 * when damage is not working: reposition a thing onto something worse than you.
 *
 * ## Built on a marker that already existed
 *
 * `trap` has been a paintable `PlacementType` in the Room Editor since long before this, and
 * nothing read it. Hazards are those cells. That means every hand-authored map already
 * supports this, and the generators can opt in by painting one marker — no new map format,
 * no second source of truth about what a cell is.
 *
 * ## Charter constraints
 *
 * - **Never a hard-fail.** A shove that has nowhere to push simply does not happen, and says
 *   so. Nothing is consumed and no turn is lost to a silent no-op.
 * - **Symmetric.** Hostiles stand on the same hazards the party does. A trap the player can
 *   use is a trap the player can be pushed onto, which is what makes the terrain a real
 *   consideration rather than a free win.
 */

import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance, MapEntity } from '../../world/types/World';
import { MapGrid } from './MapGrid';

/** Damage a hazard deals to whatever ends up standing on it. */
export const HAZARD_DAMAGE = 6;

/** How far a shove moves its target. One cell — this is a kick, not a catapult. */
export const SHOVE_DISTANCE = 1;

/**
 * True when this cell is something you would not want to be standing on.
 *
 * A **sprung** trap is not one. The authored template is read-only (ADR-004), so a trap
 * cannot be taken off the floor plan — what changes is the instance, which records the
 * marker as consumed exactly as an emptied chest does. Without this a spike pit charged
 * the party every single time they crossed it, which turns one cell of the map into a
 * toll rather than a thing that happens to you once.
 *
 * The marker id is rebuilt from the position rather than looked up, because that is the
 * shape `findPlacements` writes and every caller here already has the position.
 *
 * `instance` is optional so that callers holding only a grid keep working; absent means
 * *nothing has been sprung*, which is the safe reading of a question you cannot answer.
 */
export const isHazard = (
    grid: MapGrid,
    position: Position,
    instance?: MapInstance
): boolean => {
    if (grid.cellAt(position)?.placementType !== 'trap') return false;
    if (!instance) return true;

    const key = `${position.x},${position.y}`;
    return !instance.rooms.some(room =>
        room.consumedPlacements.includes(`${room.instanceId}:${key}`));
};

/**
 * Every hazard on the map, for the UI to mark.
 *
 * A hazard the player cannot see is a gotcha, and the charter's clarity rule rules those
 * out — the terrain has to be readable before it can be used.
 */
export const hazardsOn = (
    instance: MapInstance,
    templates: Map<string, Room>
): Position[] =>
    instance.rooms.flatMap(room => {
        const template = templates.get(room.roomTemplateId);
        if (!template) return [];

        return template.cells.flatMap((row, y) =>
            row
                .map((cell, x) => ({ cell, position: { x: x + room.origin.x, y: y + room.origin.y } }))
                .filter(entry => entry.cell.placementType === 'trap')
                .map(entry => entry.position)
        );
    });

export interface ShoveOutcome {
    /** Where the target ends up. Unchanged when the shove had nowhere to go. */
    destination: Position;
    moved: boolean;
    /** True when they landed on a hazard. */
    ontoHazard: boolean;
    damage: number;
    description: string;
}

/**
 * Work out what shoving `target` away from `from` would do.
 *
 * Pure: it reports the outcome rather than applying it, so a caller can show the player what
 * a shove will achieve before they spend a turn on it.
 *
 * The target is pushed directly away along the line between the two. A shove into a wall or
 * into another combatant does not move them — bodies do not pass through each other, and
 * pretending otherwise would make position meaningless.
 */
export const resolveShove = (options: {
    grid: MapGrid;
    from: Position;
    target: MapEntity;
    targetName: string;
    /**
     * Whether the thing being shoved is above, below or indifferent to the floor.
     *
     * A boolean rather than the `Character`, so this stays a pure function over a grid
     * and a position — the caller reads `traitsOf` and passes the answer in.
     */
    ignoresTerrain?: boolean;
}): ShoveOutcome => {
    const { grid, from, target, targetName, ignoresTerrain = false } = options;

    // Direction away from the shover, normalised to a single step in each axis.
    const dx = Math.sign(target.position.x - from.x) * SHOVE_DISTANCE;
    const dy = Math.sign(target.position.y - from.y) * SHOVE_DISTANCE;

    const destination = { x: target.position.x + dx, y: target.position.y + dy };

    const blocked =
        (dx === 0 && dy === 0) ||
        !grid.isWalkable(destination) ||
        grid.entityAt(destination) !== null;

    if (blocked) {
        return {
            destination: target.position,
            moved: false,
            ontoHazard: false,
            damage: 0,
            description: `${targetName} has nowhere to be pushed.`
        };
    }

    /*
     * Spikes are a problem for things that stand on the floor.
     *
     * `Flight`, `Incorporeal`, `Burrow`, `Amphibious` — sixteen races fly and four pass
     * through walls, and shoving any of them onto a spike pit did the same four damage as
     * shoving a man-at-arms. Shoved they still are: being hard to hurt with terrain is
     * not the same as being immovable.
     */
    const ontoHazard = isHazard(grid, destination) && !ignoresTerrain;

    return {
        destination,
        moved: true,
        ontoHazard,
        damage: ontoHazard ? HAZARD_DAMAGE : 0,
        description: ontoHazard
            ? `${targetName} is shoved onto the spikes.`
            : `${targetName} is shoved back.`
    };
};

/**
 * Damage taken for ending a move on a hazard.
 *
 * Applies to anyone, party included — see the symmetry note above. Walking onto a trap you
 * could see is the player's decision to make.
 */
export const hazardDamageAt = (grid: MapGrid, position: Position): number =>
    isHazard(grid, position) ? HAZARD_DAMAGE : 0;
