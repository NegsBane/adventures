/**
 * Things that act on other things.
 *
 * §11 asks for object interactions as well as hidden ones, and until this the two secret
 * kinds — a door and a cache — were both *found* rather than *worked out*. Every placement
 * in the game was self-contained: a chest holds what a chest holds, a trap fires on whoever
 * steps on it, an NPC speaks. None of them had any way to name **something else**.
 *
 * That is the whole of what a lever needed, and it is one field: a `circuit` on the marker's
 * properties. Anything carrying the same circuit answers when the lever is worked, and what
 * *answering* means for a given marker is read out of the table below rather than decided by
 * a `switch` — the same arrangement the quest steps use to name a role, and for the same
 * reason. A vocabulary can be authored as data; a `switch` cannot.
 *
 * ## One way, deliberately
 *
 * A lever works once and stays worked. A toggle is the more charming object and it is also a
 * way to shut a portcullis with the party on the far side of it, which is the hard-fail state
 * the charter has no room for. Nothing here can make the floor worse than it was.
 */

import { MapInstance } from '../../world/types/World';
import { Room, RoomCell, PlacementType } from '../../room-editor/types/Room';
import { recordFound, foundSecrets } from './Secrets';
import { findPlacements, markPlacementsConsumed, hasBeenResolved } from './Spawning';

/** What working a circuit does to one kind of marker sharing it. */
export interface Mechanism {
    /** The marker kind this entry is about. */
    on: PlacementType;
    /**
     * What happens to it.
     *
     * `opens` is a fact about the circuit and lifts every gate on it at once; the other two
     * are facts about a marker and are recorded per marker, on the same runtime state the
     * rest of the game already keeps for found and spent things.
     */
    does: 'opens' | 'reveals' | 'disarms';
    /** What the party hears from wherever on the floor it happened. */
    answers: string;
}

/**
 * Everything a circuit can mean.
 *
 * Three, because three is what the floor already holds: a gate the generator lays across a
 * corridor, and whatever authored markers happen to lie behind it. A fourth is an entry
 * here, not a branch anywhere.
 */
export const MECHANISMS: Mechanism[] = [
    {
        on: 'portcullis',
        does: 'opens',
        answers: 'Iron grinds upward somewhere on this floor, and stays up.'
    },
    {
        /*
         * A lock opens the way a gate does, and it has to be **said here**.
         *
         * `isBarred` learned about `locked_door` when locks were added and this list did
         * not, which is the whole of the bug: `workCircuit` walks `MECHANISMS` and acts
         * only on the placements it finds named, so a circuit whose only member was a
         * locked door matched nothing and was never recorded as worked.
         *
         * The player picked the lock, the log said *three pins, and the fourth goes over*,
         * and the door stayed shut. Measured at **0 of 23 locked doors opening** — which is
         * exactly how it was reported: *picking locks is either broken or incredibly
         * difficult; after much trying I never successfully picked a lock.* Not difficult.
         * Impossible, and quietly.
         *
         * The lesson worth keeping is the shape: two lists that both have to know about a
         * placement kind, and only one of them was updated. A test walks them together now.
         */
        on: 'locked_door',
        does: 'opens',
        answers: 'Something heavy turns over, and the door gives.'
    },
    {
        on: 'hidden_cache',
        does: 'reveals',
        answers: 'A panel swings back on something that was not there a moment ago.'
    },
    {
        on: 'trap',
        does: 'disarms',
        answers: 'Tension goes out of the floor in a run of small clicks.'
    }
];

/** Which mechanism, if any, a marker kind takes part in. */
export const mechanismFor = (placement: PlacementType): Mechanism | undefined =>
    MECHANISMS.find(one => one.on === placement);

/** The circuit a cell or marker belongs to, if it names one. */
export const circuitOf = (
    subject: { properties?: Record<string, unknown> } | null | undefined
): string | undefined =>
    typeof subject?.properties?.circuit === 'string' ? subject.properties.circuit : undefined;

/** Circuits this party has worked. Runtime state, like found doors and spent chests. */
export const workedCircuits = (instance: MapInstance): Set<string> =>
    new Set(instance.workedCircuits ?? []);

/**
 * Whether a gate is still down.
 *
 * A `portcullis` sits on ordinary walkable ground and it is this that makes the ground
 * impassable — exactly the arrangement a `secret_door` uses in reverse, where the cell is a
 * door in the table and not being noticed is what makes it a wall.
 *
 * A gate that names no circuit reads as **open**. Nothing should ever write one, and if
 * something does, the charter decides which way to fail: a gate nobody can lift is a wall
 * across a corridor that the floor was laid out expecting to be passable.
 */
export const isBarred = (cell: RoomCell | null | undefined, worked: Set<string>): boolean => {
    if (cell?.placementType !== 'portcullis' && cell?.placementType !== 'locked_door') {
        return false;
    }
    const circuit = circuitOf(cell);
    return circuit !== undefined && !worked.has(circuit);
};

/**
 * ---- Locks ------------------------------------------------------------------
 *
 * **A lock is a circuit.** That one sentence is the whole of the design, and it is why
 * locked doors and locked chests arrived without a system behind them.
 *
 * A gate is down until its circuit is worked; a lever works it. A lock is down until its
 * circuit is worked; *picking it* works it. Underneath they are the same fact, so a locked
 * door inherits `isBarred` above, the pathing that already routes round barred cells, the
 * persistence in `workedCircuits`, and `force_way` — the Athletics contest that puts the
 * party's backs into a portcullis — with no new code in any of them.
 *
 * That last inheritance is the one that matters for the charter. A lock that could only be
 * *picked* would be a hard gate in front of any party without a thief, and the gaol's cell
 * door could never have been locked at all. Because forcing already exists and applies to
 * anything barred, a lock is a **toll in time** rather than a wall: lockpicks are the fast
 * way through and never the only one.
 *
 * Circuits are named rather than drawn from a pool, so a lock is readable in a save file and
 * two locks on one floor cannot collide.
 */
export const lockCircuit = (id: string): string => `lock:${id}`;

/** How hard this lock is to pick, if it is locked at all. */
export const lockOf = (
    subject: { properties?: Record<string, unknown> } | null | undefined
): number | undefined =>
    typeof subject?.properties?.lock === 'number' ? subject.properties.lock : undefined;

/**
 * Whether a marker or cell is still shut.
 *
 * A lock with no circuit reads as **open**, the same way a gate with no circuit does and for
 * the same charter reason: the failure a missing circuit causes should be *a door that was
 * meant to be locked is not*, never *a door nobody in the world can open*.
 */
export const isLocked = (
    subject: { properties?: Record<string, unknown> } | null | undefined,
    worked: Set<string>
): boolean => {
    if (lockOf(subject) === undefined) return false;

    const circuit = circuitOf(subject);
    return circuit !== undefined && !worked.has(circuit);
};

/** What a lever is wired to, in words, so the map can say before the party pulls. */
export const describeCircuit = (
    instance: MapInstance,
    templates: Map<string, Room>,
    circuit: string
): string => {
    const counts = new Map<Mechanism, number>();

    findPlacements(instance, templates).forEach(marker => {
        if (circuitOf(marker) !== circuit) return;
        const mechanism = mechanismFor(marker.placement);
        if (!mechanism) return;
        counts.set(mechanism, (counts.get(mechanism) ?? 0) + 1);
    });

    /*
     * Listed in table order rather than in the order the floor happens to be drawn.
     *
     * A sentence that reads "17 traps and a gate" one floor and "a gate and 17 traps"
     * the next is a sentence the player has to re-read, and the cause would be nothing
     * but which cell the scan reached first.
     */
    const parts = MECHANISMS
        .filter(mechanism => counts.has(mechanism))
        .map(mechanism => {
            const count = counts.get(mechanism) ?? 0;
            /*
             * A word per kind. The fallback is the trap here rather than a convenience:
             * a placement added to the table above and not to this chain is described as
             * *a hidden thing*, which for a locked door is not wrong so much as useless.
             */
            const noun = mechanism.on === 'portcullis' ? 'gate'
                : mechanism.on === 'trap' ? 'trap'
                    : mechanism.on === 'locked_door' ? 'locked door'
                        : 'hidden thing';
            return count === 1 ? `a ${noun}` : `${count} ${noun}s`;
        });

    if (parts.length === 0) return 'A lever. Nothing here answers to it.';

    const listed = parts.length === 1
        ? parts[0]
        : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

    return `A lever, wired to ${listed} elsewhere on this floor.`;
};

/** What happened when somebody pulled. */
export interface Worked {
    instance: MapInstance;
    /** One line per kind of thing that answered, in table order. */
    lines: string[];
}

/**
 * Work everything on a circuit.
 *
 * Written as one function over the whole circuit rather than one per kind, because that is
 * what the player did: they pulled one lever. Which of the three things happened, and how
 * many times, is arithmetic over the table.
 */
export const workCircuit = (
    instance: MapInstance,
    templates: Map<string, Room>,
    circuit: string
): Worked => {
    const on = findPlacements(instance, templates)
        .filter(marker => circuitOf(marker) === circuit && marker.placement !== 'lever');

    let updated = instance;
    const lines: string[] = [];

    /*
     * A lock opens, whatever it is a lock *on*.
     *
     * Asked before the table below and separately from it, because the table is keyed on
     * **placement kind** and a lock is a property that any kind may carry. A locked door is
     * a `locked_door`; a locked chest is an ordinary `treasure_chest` with a lock on it, and
     * there is no row that could name it without making every chest in the game a mechanism
     * a lever could fire.
     *
     * Leaving it to the table is what made this the same bug twice. The first version added
     * `locked_door` to `MECHANISMS` and fixed the doors — **0 of 23 opening, then 23 of 23**
     * — and left the chests at **0 of 178**, because no row names a chest and none should.
     * Which is the actual lesson: the question is *is anything here locked*, and that is a
     * question about the markers rather than about the vocabulary.
     */
    if (on.some(marker => lockOf(marker) !== undefined)) {
        const already = workedCircuits(updated);
        if (!already.has(circuit)) {
            updated = { ...updated, workedCircuits: [...already, circuit] };
            lines.push('The lock gives.');
        }
    }

    MECHANISMS.forEach(mechanism => {
        const mine = on.filter(marker => marker.placement === mechanism.on);
        if (mine.length === 0) return;

        if (mechanism.does === 'opens') {
            const already = workedCircuits(updated);
            if (already.has(circuit)) return;
            updated = { ...updated, workedCircuits: [...already, circuit] };
        }

        /*
         * Each of the three only counts what has not answered already.
         *
         * Nothing in the game can pull a lever twice — it is consumed on the first
         * pull, deliberately, since a lever that goes back is a way to shut a gate
         * with the party behind it. That makes this unreachable and does not make it
         * optional: a pure function that reports a floor of traps stilled for the
         * second time is a function whose answer depends on how it has been called.
         */
        if (mechanism.does === 'reveals') {
            const already = foundSecrets(updated);
            const fresh = mine.filter(
                marker => !already.has(`${marker.position.x},${marker.position.y}`));
            if (fresh.length === 0) return;

            updated = recordFound(updated, templates, fresh.map(marker => marker.position));
        }

        if (mechanism.does === 'disarms') {
            const fresh = mine.filter(marker => !hasBeenResolved(updated, marker.id));
            if (fresh.length === 0) return;

            updated = markPlacementsConsumed(updated, fresh.map(marker => marker.id));
        }

        lines.push(mechanism.answers);
    });

    return { instance: updated, lines };
};

/** Every circuit named anywhere on a map. */
export const circuitsOn = (
    instance: MapInstance,
    templates: Map<string, Room>
): string[] => [...new Set(
    findPlacements(instance, templates)
        .map(marker => circuitOf(marker))
        .filter((one): one is string => one !== undefined)
)];

/**
 * The same map with every gate on it already lifted.
 *
 * For asking whether a floor *can* be walked, as opposed to whether it can be walked yet.
 * The generator's guarantee is that nothing is stranded once the gates are worked, which is
 * the same shape as the guarantee about secret doors — and the reachability checks already
 * open every one of those before they flood, for exactly this reason.
 */
export const withCircuitsWorked = (
    instance: MapInstance,
    templates: Map<string, Room>
): MapInstance => ({
    ...instance,
    workedCircuits: [...new Set([
        ...(instance.workedCircuits ?? []),
        ...circuitsOn(instance, templates)
    ])]
});
