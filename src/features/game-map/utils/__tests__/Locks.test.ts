/**
 * Locked doors, locked chests, and the tool on the belt.
 *
 * The design is one sentence — **a lock is a circuit** — and these tests exist to hold it to
 * that, because the moment it stops being true the feature grows a second mechanism and all
 * the things that came free stop being free: the pathing that routes round a barred cell,
 * the persistence in `workedCircuits`, and `force_way`, which is the Athletics contest that
 * makes a lock a toll in time rather than a wall.
 *
 * That last one is the charter property and the one worth stating plainly: a party with no
 * thief in it must never meet a door it cannot get through.
 */

import {
    isBarred, isLocked, lockOf, lockCircuit, workedCircuits, workCircuit
} from '../Mechanisms';
import { SKILL_USES, cellUnder } from '../SkillUses';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';
import {
    TOOL_KINDS, isTool, toolKindOf, toolBonusFor, describeTool
} from '../../../items/utils/Tools';
import { getValidSlotsForItem } from '../../../character-builder/utils/EquipmentManager';
import { circumstancesFor, circumstanceBonus } from '../../../character-builder/utils/Circumstance';

const LOCK = lockCircuit('test');

const shut = (placement: 'locked_door' | 'treasure_chest'): RoomCell => ({
    type: placement === 'locked_door' ? 'door' : 'floor',
    walkable: true,
    placementType: placement,
    properties: { circuit: LOCK, lock: 14 }
});

const room = (cells: RoomCell[][]): Room => ({
    id: 'r', name: 'A room', description: '',
    dimensions: { width: cells[0].length, height: cells.length },
    cells, createdAt: new Date(), updatedAt: new Date()
});

const floor = (): RoomCell => ({ type: 'floor', walkable: true });

const instance = (opened: string[] = []): MapInstance => ({
    id: 'm', locationId: 'loc', name: 'Somewhere', level: 2, seed: 1,
    rooms: [{
        instanceId: 'r1', roomTemplateId: 'r', origin: { x: 0, y: 0 },
        exploredCells: [], consumedPlacements: []
    }],
    connections: [], entities: [], workedCircuits: opened
});

describe('a lock is a circuit', () => {
    it('reads as shut until its circuit is worked', () => {
        expect(isLocked(shut('treasure_chest'), new Set())).toBe(true);
        expect(isLocked(shut('treasure_chest'), new Set([LOCK]))).toBe(false);
    });

    /**
     * The inheritance the whole design rests on. A locked door is barred by exactly the
     * function that bars a portcullis, so the pathing, the renderer and the Athletics
     * contest all knew about it before it existed.
     */
    it('bars a door the same way a portcullis is barred', () => {
        expect(isBarred(shut('locked_door'), new Set())).toBe(true);
        expect(isBarred(shut('locked_door'), new Set([LOCK]))).toBe(false);
    });

    /** A chest is locked, never *barred* — you can stand on it, you just cannot open it. */
    it('does not make the ground under a chest impassable', () => {
        expect(isBarred(shut('treasure_chest'), new Set())).toBe(false);
        expect(isLocked(shut('treasure_chest'), new Set())).toBe(true);
    });

    it('has nothing to say about anything unlocked', () => {
        expect(isLocked(floor(), new Set())).toBe(false);
        expect(lockOf(floor())).toBeUndefined();
    });

    /**
     * The charter decides which way a missing circuit fails, and it is the same decision the
     * gate machinery already made: a door nobody in the world can open is worse than a door
     * that was meant to be locked and is not.
     */
    it('reads as open when it names no circuit', () => {
        const orphan: RoomCell = {
            type: 'door', walkable: true, placementType: 'locked_door',
            properties: { lock: 14 }
        };

        expect(isLocked(orphan, new Set())).toBe(false);
        expect(isBarred(orphan, new Set())).toBe(false);
    });

    it('keeps two locks apart', () => {
        expect(lockCircuit('a')).not.toBe(lockCircuit('b'));
    });

    it('is worked out of the instance the party is standing in', () => {
        expect(workedCircuits(instance())).toEqual(new Set());
        expect(workedCircuits(instance([LOCK])).has(LOCK)).toBe(true);
    });
});

describe('the two roads through a shut door', () => {
    const context = (opened: string[] = []) => ({
        map: instance(opened),
        templates: new Map([['r', room([[floor(), shut('locked_door'), floor()]])]]),
        actor: makeCharacter({ name: 'Wren' }),
        from: { x: 0, y: 0 }
    });

    const use = (id: string) => SKILL_USES.find(one => one.id === id)!;
    const at = { kind: 'ground' as const, at: { x: 1, y: 0 } };

    it('offers the pins', () => {
        expect(use('pick_lock').applies(at, context())).toBe(true);
    });

    /**
     * And the shoulders, which is the charter property: Athletics is a skill every character
     * has, so a party with no thief is **slowed** by a lock rather than stopped by one.
     */
    it('offers the shoulders as well, to anybody at all', () => {
        expect(use('force_way').applies(at, context())).toBe(true);
        expect(use('force_way').skills).toContain('athletics');
    });

    it('offers neither once it is open', () => {
        expect(use('pick_lock').applies(at, context([LOCK]))).toBe(false);
        expect(use('force_way').applies(at, context([LOCK]))).toBe(false);
    });

    /** Both work the circuit, so either road leaves the door in the same state. */
    it('ends in the same place whichever is taken', () => {
        expect(use('pick_lock').outcome).toEqual({ kind: 'work' });
        expect(use('force_way').outcome).toEqual({ kind: 'work' });
    });

    it('asks the lock how hard it is, rather than guessing from the depth', () => {
        expect(use('pick_lock').difficulty(at, context())).toBe(14);
    });

    /**
     * Failing to pick a lock costs the attempt and nothing else — unlike a trap, which
     * bites. A lock that punished trying would make *never pick anything* the correct play,
     * and then there would be no point having two roads at all.
     */
    it('never bites the hand that tries it', () => {
        expect(use('pick_lock').risky).toBeFalsy();
    });

    it('is offered against a locked chest too, because a lock is a lock', () => {
        const chest = {
            map: instance(),
            templates: new Map([['r', room([[floor()]])]]),
            actor: makeCharacter({ name: 'Wren' }),
            from: { x: 0, y: 0 }
        };

        const marker = {
            kind: 'marker' as const,
            at: { x: 0, y: 0 },
            marker: {
                id: 'chest_1', placement: 'treasure_chest' as const,
                position: { x: 0, y: 0 }, roomInstanceId: 'r1',
                properties: { circuit: LOCK, lock: 14 }
            }
        };

        expect(use('pick_lock').applies(marker, chest)).toBe(true);
    });
});

/**
 * The belt.
 *
 * A tool is worn like a quiver: one at a time, never spent, and useless until the right
 * problem turns up. What it must never be is *required* — see the note in `Tools.ts`.
 */
describe('the tool on the belt', () => {
    const tool = (name: string): Item =>
        ({ id: name, name, weight: 1, category: 'Intrusion Tools' });

    it('knows a tool from an ordinary thing', () => {
        expect(isTool(tool('Lockpicks'))).toBe(true);
        expect(isTool(tool('Trail Bread'))).toBe(false);
    });

    it('sends one to the belt rather than to a hand', () => {
        expect(getValidSlotsForItem(tool('Lockpicks'))).toEqual(['utility']);
    });

    /**
     * The crowbar is filed twice in this catalogue — once as `Exploration Tools` and once as
     * a genuinely swingable club in `Weapons`. It has to stay a club *and* become a tool, or
     * one of the two entries quietly stops working.
     */
    it('lets a tool that is also a weapon be both', () => {
        const club: Item = { id: 'cb', name: 'Crowbar', weight: 5, category: 'Weapon' };
        const slots = getValidSlotsForItem(club);

        expect(slots).toContain('main_hand');
        expect(slots).toContain('utility');
    });

    it('helps the effort it is for, and no other', () => {
        expect(toolBonusFor(tool('Lockpicks'), 'sleight_of_hand')).toBeGreaterThan(0);
        expect(toolBonusFor(tool('Lockpicks'), 'medicine')).toBe(0);
        expect(toolBonusFor(tool('Lockpicks'), 'athletics')).toBe(0);
    });

    /**
     * The two roads through a door want **different** tools, which is what stops the belt
     * from having one strictly-best occupant: a crowbar is no use whatever to somebody
     * picking a lock.
     */
    it('arms the pins and the shoulders differently', () => {
        expect(toolBonusFor(tool('Pry bar'), 'athletics')).toBeGreaterThan(0);
        expect(toolBonusFor(tool('Pry bar'), 'sleight_of_hand')).toBe(0);
    });

    it('is worth nothing at all when there is nothing on the belt', () => {
        expect(toolBonusFor(undefined, 'sleight_of_hand')).toBe(0);
        expect(toolBonusFor(null, 'athletics')).toBe(0);
    });

    it('says what it is for, so the slot is not a guess', () => {
        expect(describeTool(tool('Lockpicks'))).toMatch(/sleight_of_hand/);
        expect(describeTool(tool('Lockpicks'))).toMatch(/\+\d/);
    });

    it('keeps every kind small enough to be a nudge', () => {
        TOOL_KINDS.forEach(kind => {
            expect(kind.by).toBeGreaterThan(0);
            expect(kind.by).toBeLessThanOrEqual(3);
            expect(kind.helps.length).toBeGreaterThan(0);
        });
    });

    it('matches on what a thing is rather than on the drawer it was filed in', () => {
        /* Same object, filed as three different categories — still lockpicks. */
        (['Intrusion Tools', 'General Gear', 'Trade Goods'] as const).forEach(category => {
            expect(toolKindOf({ id: 'p', name: 'Lockpicks', weight: 1, category }))
                .toBeDefined();
        });
    });
});

/**
 * And the bonus has to arrive at the roll with a sentence attached, which is this project's
 * firmest rule about modifiers: one the player cannot read is indistinguishable from the
 * dice being unkind.
 */
describe('what the tool is worth at the check', () => {
    it('says why, in words, alongside every other reason', () => {
        const reasons = circumstancesFor('sleight_of_hand', {
            tool: { name: 'Lockpicks', by: 3 }
        });

        expect(reasons).toContainEqual({ because: 'with Lockpicks to hand', by: 3 });
    });

    it('counts toward the roll', () => {
        const without = circumstanceBonus('sleight_of_hand', {});
        const with_ = circumstanceBonus('sleight_of_hand', { tool: { name: 'Picks', by: 3 } });

        expect(with_).toBe(without + 3);
    });

    /** Bounded with everything else, so a full belt cannot outweigh knowing how. */
    it('is held under the same ceiling as every other circumstance', () => {
        const piled = circumstanceBonus('stealth', {
            dark: true, covered: true, helpers: 4, tool: { name: 'Black cloth', by: 3 }
        });

        expect(Math.abs(piled)).toBeLessThanOrEqual(6);
    });

    it('is absent rather than zero when nothing on the belt helps', () => {
        expect(circumstancesFor('medicine', { tool: { name: 'Pry bar', by: 0 } }))
            .not.toContainEqual(expect.objectContaining({ because: expect.stringMatching(/Pry/) }));
    });
});

/**
 * And the round trip, which is the half that was missing.
 *
 * Everything above tests `isLocked` and `isBarred` *given* a set of worked circuits, and all
 * of it passed while picking a lock did nothing at all. The question nothing asked was
 * whether the thing the game does on a success — `workCircuit` — actually produces that set.
 *
 * It did not, twice over, for two different reasons:
 *
 * * `workCircuit` walks `MECHANISMS` and acts only on placement kinds named there.
 *   `locked_door` was added to `isBarred` and not to that list, so **0 of 23 locked doors
 *   opened**.
 * * And naming it there fixed the doors and not the chests — **0 of 178** — because a locked
 *   chest is an ordinary `treasure_chest` carrying a lock, and no row could name it without
 *   making every chest in the game something a lever could fire.
 *
 * So the test is the round trip rather than either end of it: shut, work it, open.
 */
describe('picking it actually opens it', () => {
    const mapWith = (cells: RoomCell[][]): { map: MapInstance; templates: Map<string, Room> } => ({
        map: instance(),
        templates: new Map([['r', room(cells)]])
    });

    it('opens a locked door', () => {
        const { map, templates } = mapWith([[floor(), shut('locked_door'), floor()]]);
        const at = { x: 1, y: 0 };

        expect(isBarred(cellUnder(map, templates, at), workedCircuits(map))).toBe(true);

        const after = workCircuit(map, templates, LOCK).instance;

        expect(isBarred(cellUnder(after, templates, at), workedCircuits(after))).toBe(false);
    });

    it('opens a locked chest', () => {
        const { map, templates } = mapWith([[floor(), shut('treasure_chest'), floor()]]);
        const at = { x: 1, y: 0 };

        expect(isLocked(cellUnder(map, templates, at), workedCircuits(map))).toBe(true);

        const after = workCircuit(map, templates, LOCK).instance;

        expect(isLocked(cellUnder(after, templates, at), workedCircuits(after))).toBe(false);
    });

    it('says something happened, so the log is not silent about it', () => {
        const { map, templates } = mapWith([[floor(), shut('treasure_chest'), floor()]]);
        expect(workCircuit(map, templates, LOCK).lines.length).toBeGreaterThan(0);
    });

    /** Twice is once: a circuit already worked is not worked again. */
    it('settles, rather than reporting the same lock opening for ever', () => {
        const { map, templates } = mapWith([[floor(), shut('locked_door'), floor()]]);

        const once = workCircuit(map, templates, LOCK).instance;
        const twice = workCircuit(once, templates, LOCK);

        expect(twice.lines).toEqual([]);
        expect(workedCircuits(twice.instance).size).toBe(1);
    });

    it('has nothing to say about a circuit nothing on this floor answers to', () => {
        const { map, templates } = mapWith([[floor(), shut('locked_door'), floor()]]);
        const other = workCircuit(map, templates, lockCircuit('elsewhere'));

        expect(other.lines).toEqual([]);
        expect(workedCircuits(other.instance).size).toBe(0);
    });

    /**
     * Every placement kind that can be shut has to be openable, which is the general form of
     * the bug: two lists both had to know about `locked_door` and only one was updated.
     */
    it('leaves no kind of shut thing that nothing can open', () => {
        (['locked_door', 'treasure_chest'] as const).forEach(placement => {
            const { map, templates } = mapWith([[floor(), shut(placement), floor()]]);
            const after = workCircuit(map, templates, LOCK).instance;

            expect(workedCircuits(after).has(LOCK)).toBe(true);
        });
    });
});

describe('a chest whose lock nobody can pick', () => {
    const force = SKILL_USES.find(one => one.id === 'break_lock')!;

    it('can be forced by all of them together, and is a little harder that way', () => {
        expect(force.together).toBe(true);
        expect(force.skills).toEqual(['athletics']);
        expect(force.outcome).toEqual({ kind: 'work' });
    });
});
