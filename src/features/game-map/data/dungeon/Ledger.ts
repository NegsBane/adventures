/**
 * The occupation ledger: what happened here, in order.
 *
 * Step 4 of `docs/Dungeon-Generation-Plan.md` and §7 of the framework. This is to dungeons what
 * the plot stream is to towns, and it is the heart of the refactor.
 *
 * From the seed alone, generate an ordered list of occupation events — *(era, resident, action,
 * target)* — and replay it. A slot's final state is whatever the last event that touched it left
 * behind. One mechanism delivers the palimpsest, the lifecycle, reuse, and the ability to go
 * *backward*, with no iteration loop, nothing persisted between visits, and no notion of what
 * year it is.
 *
 * ## The history is the order, not a simulation (§7.2)
 *
 * An event's effect depends only on the events before it. The ancient temple is deep because it
 * was cut in era one and everything since has been built around it. Nothing is simulated over
 * time; **the ledger is the time.**
 *
 * ## Monotonicity, and how it differs from the town's (§7.3)
 *
 * The town guarantee is that a larger settlement *contains* the smaller one unchanged. That rule
 * is **false for dungeons and must be**, or a collapse could never destroy a wing and a flood
 * could never drown a corridor — which would forbid the most interesting thing in the framework.
 *
 * So the guarantee moves up a level:
 *
 * > `ledger(seed, age₁)` is a prefix of `ledger(seed, age₂)`, and the map is a pure function of
 * > the ledger.
 *
 * The **events** are monotonic even though the **map** is not. An older dungeon genuinely
 * contains the younger one's history; it simply may have knocked some of it down since.
 *
 * The property holds here by construction rather than by care: `eventsFor` builds era *n* from a
 * stream derived from the era number alone, and reads only the state left by eras before it. It
 * cannot see how many eras there will be. Appending a seventh era therefore cannot disturb the
 * six in front of it — which is the same discipline that keeps the town's plot stream a prefix
 * of itself, arrived at from the other direction.
 *
 * ## Abstract first, geometry last (§7.4)
 *
 * Nothing in this file knows what a cell is. The ledger runs over **slots** — numbered places a
 * room might go — and **holdings**, which are numbered territories. Geometry is applied once, at
 * the end, by `DungeonGeneration`. Evaluating reuse against real geometry would make the ledger
 * depend on the map and the map on the ledger, which is slow, untestable, and impossible to
 * reason about.
 */

import { DungeonNeed, Resident, RESIDENTS_BY_ID, DUNGEON_RESIDENTS, pickResident } from './Residents';
import { EnvironmentVector } from './Environment';
import { Origin } from './Origin';
import { ConstructionLevel, asLevel } from '../elements/Materials';
import { createRng, deriveSeed } from '../../../../shared/utils/Rng';

/** §7.1's verbs. What somebody did to a place. */
export type LedgerAction =
    /** Moved in. Claims a holding; touches no slot. */
    | 'ARRIVE'
    /** Cut something new out of the rock. */
    | 'EXCAVATE'
    /** Made something of a slot that was already there. */
    | 'BUILD'
    /** Turned a slot to defence, keeping its shape. */
    | 'FORTIFY'
    /** Took a slot as it stood. Nothing changes but the occupant. */
    | 'REUSE'
    /** Useful, but not like that: the kind changes, the shape and the stonework do not. */
    | 'MODIFY'
    /** Walked away from a slot. It stays, empty. */
    | 'ABANDON'
    /** The roof came in. */
    | 'COLLAPSE'
    /** The water came in. */
    | 'FLOOD'
    /** Shut, deliberately, by somebody who meant it. */
    | 'SEAL'
    /** Whatever was put here got up again. */
    | 'AWAKEN'
    /** Left the dungeon entirely. Releases a holding. */
    | 'DEPART';

export interface LedgerEvent {
    era: number;
    /** Resident id. `nobody` for the things that are not anybody's doing. */
    resident: string;
    action: LedgerAction;
    /** Slot index, or -1 for the events that act on a holding rather than a place. */
    target: number;
    /** Holding index the event concerns. */
    holding: number;
}

/** What the replay leaves behind for one numbered place. */
export interface Slot {
    id: number;
    holding: number;
    /** The era that last shaped it. Not the era that last *touched* it — see `REUSE`. */
    era: number;
    /** Who holds it now. Null for a slot nothing has ever claimed. */
    resident: Resident | null;
    /** The need the room answers now. What decides which part gets built here. */
    need?: DungeonNeed;
    /** §10's material. A slot reused rather than modified keeps the *older* level. */
    construction: ConstructionLevel;
    /** The roof came in. */
    ruined: boolean;
    /** Standing water. */
    flooded: boolean;
    /** Nobody has been here in a long time. */
    abandoned: boolean;
    /** Something in it is still moving. */
    awake: boolean;
}

/** A numbered territory, as the ledger sees it. Geometry gives it a shape later. */
export interface Holding {
    id: number;
    resident: Resident | null;
    construction: ConstructionLevel;
    /** The era it was last claimed in. */
    era: number;
}

export interface LedgerResult {
    events: LedgerEvent[];
    slots: Slot[];
    holdings: Holding[];
}

/**
 * How many eras a dungeon has seen.
 *
 * Age is drawn properly in Step 5; until then it comes from how far out and how deep the place
 * is, which is the same thing the rest of the generator already uses to mean "older and worse".
 */
export const eraCount = (seed: number, difficulty: number, depth: number): number => {
    const reach = Math.floor(difficulty / 4) + Math.floor((depth - 1) / 2);
    const wobble = createRng(deriveSeed(seed, 'eras')).int(0, 1);
    return Math.max(1, Math.min(6, 1 + reach + wobble));
};

/** The needs a resident actually wants, strongest first. What it digs when it digs. */
const wantsOf = (resident: Resident): DungeonNeed[] =>
    (Object.entries(resident.needs) as Array<[DungeonNeed, number]>)
        .filter(([, strength]) => strength > 1)
        .sort((a, b) => b[1] - a[1])
        .map(([need]) => need);

const originWants = (origin: Origin): DungeonNeed[] =>
    (Object.entries(origin.cut) as Array<[DungeonNeed, number]>)
        .filter(([, strength]) => strength > 1)
        .sort((a, b) => b[1] - a[1])
        .map(([need]) => need);

/**
 * What happened in one era, given only what the eras before it left.
 *
 * The signature is the guarantee. Nothing here is told how many eras there will be, so era four
 * is the same whether the dungeon has four eras or six — which is exactly what §7.3 asks for.
 */
const eventsFor = (options: {
    seed: number;
    era: number;
    origin: Origin;
    slots: Slot[];
    holdings: Holding[];
    environment: EnvironmentVector;
    depth: number;
}): LedgerEvent[] => {
    const { seed, era, origin, slots, holdings, environment, depth } = options;
    const rng = createRng(deriveSeed(seed, `era:${era}`));
    const events: LedgerEvent[] = [];

    /* ---- Era one is the origin, always --------------------------------- */

    if (era === 1) {
        const wants = originWants(origin);

        holdings.forEach(holding => {
            events.push({ era, resident: 'nobody', action: 'ARRIVE', target: -1, holding: holding.id });
        });

        slots.forEach(slot => {
            events.push({
                era,
                resident: 'nobody',
                action: 'EXCAVATE',
                target: slot.id,
                holding: slot.holding
            });
            void wants;
        });

        return events;
    }

    /* ---- Every era after is somebody arriving ---------------------------- */

    /*
     * One newcomer per era, taking one holding.
     *
     * Not all of them: a dungeon where every era repaints the whole place has no layers in it,
     * and layers are the point. Taking one holding at a time is what leaves an era-two warren
     * still standing beside an era-five sanctum.
     */
    const claimed = rng.int(0, Math.max(0, holdings.length - 1));
    const newcomer = pickResident(rng.derive('who'), environment, depth);
    const wants = wantsOf(newcomer);

    events.push({ era, resident: newcomer.id, action: 'ARRIVE', target: -1, holding: claimed });

    /*
     * §5.4: every existing room gets a verdict.
     *
     * Reuse keeps everything but the occupant. Modify keeps the shape *and the stonework* and
     * changes what the room is for. Abandon leaves it standing and empty. Weighted towards
     * reuse, because moving in is cheaper than digging and a dungeon where every tenant
     * rebuilt from nothing would have no history in it.
     *
     * ## The fourth verdict, and why it had to exist
     *
     * Written with §5.4’s three alone, the palimpsest never formed: era one cut every slot at
     * the origin’s level, and not one of reuse, modify or abandon touches construction — so a
     * dungeon of five eras came out uniformly one material, which is the single thing this step
     * exists to prevent. Twenty-five old floors showed two levels of workmanship exactly zero
     * times.
     *
     * `BUILD` is the missing case: somebody who builds *better* than what they found rebuilds
     * it. Its weight is the **gap** between what the newcomers build in and what is already
     * there, so delvers moving into a cave dress the stone and goblins moving into a temple
     * leave the masonry exactly where it is. That asymmetry is what layers a floor: the good
     * work survives its builders and the rough work does not survive better builders.
     */
    slots.filter(slot => slot.holding === claimed).forEach(slot => {
        const gap = newcomer.construction - slot.construction;

        const verdict = rng.derive(`verdict:${slot.id}`).pickWeighted([
            { value: 'REUSE' as const, weight: 5 },
            { value: 'MODIFY' as const, weight: 4 },
            { value: 'ABANDON' as const, weight: 2 },
            { value: 'BUILD' as const, weight: Math.max(0, gap) * 2.5 }
        ]);

        events.push({ era, resident: newcomer.id, action: verdict, target: slot.id, holding: claimed });
    });

    /*
     * And they dig, if they are the sort that does.
     *
     * A slot nobody has claimed yet is somewhere the newcomers cut for themselves. There are
     * only ever as many slots as the floor can hold, so this runs out — which is correct: a
     * dungeon is not infinitely extensible and the later eras inherit rather than expand.
     */
    const empty = slots.filter(slot => slot.resident === null);
    const digs = Math.min(empty.length, rng.int(0, Math.max(1, Math.ceil(empty.length / 2))));

    empty.slice(0, digs).forEach((slot, at) => {
        const heavy = newcomer.construction >= 4;
        events.push({
            era,
            resident: newcomer.id,
            action: heavy ? 'BUILD' : 'EXCAVATE',
            target: slot.id,
            holding: claimed
        });
        void at;
        void wants;
    });

    /*
     * ---- And then something goes wrong (§7.5) ----------------------------
     *
     * The part of the framework that makes a dungeon unlike a town. Complexity does not only
     * increase: a collapse destroys sophisticated work, a flood makes lakes of corridors, and a
     * floor reads as rough → constructed → ruined → natural → elaborate rather than as a tidy
     * climb to a boss room.
     *
     * Deliberately common. At one era in three it was a curiosity; at three in five it is the
     * texture of the place.
     */
    const misfortune = rng.derive('misfortune');

    if (misfortune.bool(0.6) && slots.length > 0) {
        const what = misfortune.pickWeighted([
            { value: 'COLLAPSE' as const, weight: 4 },
            { value: 'FLOOD' as const, weight: 3 },
            { value: 'SEAL' as const, weight: 2 },
            { value: 'AWAKEN' as const, weight: 3 }
        ]);

        /*
         * It falls on the *old* work, not the new.
         *
         * Which is both truer and more useful: the wing that has been standing longest is the
         * one that comes down, so what the party finds ruined is what somebody built carefully
         * four eras ago — and the newcomers' rough tunnels are intact around it.
         */
        const oldest = [...slots]
            .filter(slot => slot.era < era && !slot.ruined)
            .sort((a, b) => a.era - b.era);

        const victims = oldest.slice(0, Math.max(1, Math.ceil(oldest.length / 3)));

        victims.forEach(slot => events.push({
            era,
            resident: what === 'AWAKEN' ? 'undead' : 'nobody',
            action: what,
            target: slot.id,
            holding: slot.holding
        }));
    }

    /*
     * Somebody may leave, which is what makes a dungeon empty rather than crowded.
     *
     * A holding whose tenants depart keeps its rooms and loses its occupant — and `nobody` is a
     * resident like any other, with its own needs and its own vermin.
     */
    if (rng.derive('departure').bool(0.25)) {
        const leaving = holdings.filter(holding =>
            holding.resident !== null && holding.id !== claimed);

        if (leaving.length > 0) {
            const who = rng.derive('leaver').pick(leaving);
            events.push({
                era,
                resident: who.resident?.id ?? 'nobody',
                action: 'DEPART',
                target: -1,
                holding: who.id
            });
        }
    }

    return events;
};

/**
 * Apply one event. The whole of the replay is this function, in order.
 *
 * Small on purpose: §7.2 says the effect of an event depends only on the events before it, and
 * the cleanest way to be sure of that is for each one to be a single local edit.
 */
const apply = (event: LedgerEvent, state: { slots: Slot[]; holdings: Holding[]; origin: Origin }) => {
    const { slots, holdings, origin } = state;
    const holding = holdings[event.holding];
    const slot = event.target >= 0 ? slots[event.target] : null;
    const who = RESIDENTS_BY_ID.get(event.resident) ?? null;

    switch (event.action) {
        case 'ARRIVE':
            if (holding) {
                holding.resident = who;
                holding.construction = asLevel(who?.construction ?? origin.construction);
                holding.era = event.era;
            }
            return;

        case 'DEPART':
            if (holding) {
                holding.resident = RESIDENTS_BY_ID.get('nobody') ?? null;
                holding.era = event.era;
            }
            return;

        case 'EXCAVATE':
        case 'BUILD':
            if (!slot) return;
            slot.resident = who ?? holding?.resident ?? null;
            slot.era = event.era;
            slot.need = event.era === 1
                ? originWants(origin)[event.target % Math.max(1, originWants(origin).length)]
                : wantsOf(slot.resident ?? DUNGEON_RESIDENTS[0])[
                    event.target % Math.max(1, wantsOf(slot.resident ?? DUNGEON_RESIDENTS[0]).length)
                ];
            slot.construction = asLevel(
                event.era === 1 ? origin.construction : (who?.construction ?? origin.construction)
            );
            slot.abandoned = false;
            return;

        case 'REUSE':
            /*
             * The whole point of §5.4, in three lines.
             *
             * The occupant changes and **nothing else does** — not the kind, not the stonework.
             * That is what leaves a temple's hall standing in the middle of a goblin warren, with
             * era-six masonry and era-two tenants, and it is the single most legible thing the
             * ledger produces.
             */
            if (!slot) return;
            slot.resident = who;
            slot.abandoned = false;
            return;

        case 'MODIFY': {
            /* Useful, but not like that. The kind changes; the shape and the stonework do not. */
            if (!slot || !who) return;
            const wants = wantsOf(who);
            slot.resident = who;
            slot.need = wants[event.target % Math.max(1, wants.length)] ?? slot.need;
            slot.abandoned = false;
            return;
        }

        case 'FORTIFY':
            if (!slot) return;
            slot.resident = who ?? slot.resident;
            slot.need = 'defense';
            return;

        case 'ABANDON':
            if (!slot) return;
            slot.abandoned = true;
            return;

        case 'COLLAPSE':
            if (!slot) return;
            slot.ruined = true;
            slot.abandoned = true;
            return;

        case 'FLOOD':
            if (!slot) return;
            slot.flooded = true;
            return;

        case 'SEAL':
            if (!slot) return;
            slot.abandoned = true;
            return;

        case 'AWAKEN':
            if (!slot) return;
            slot.awake = true;
            slot.abandoned = false;
            slot.resident = who ?? slot.resident;
            return;
    }
};

/**
 * Run the history, and return what it left.
 *
 * `slotCount` and `holdingCount` come from the geometry that is about to happen — how much floor
 * there is to fill. Everything else is the seed.
 */
export const runLedger = (options: {
    seed: number;
    origin: Origin;
    eras: number;
    slotCount: number;
    holdingCount: number;
    environment: EnvironmentVector;
    depth: number;
}): LedgerResult => {
    const { seed, origin, eras, slotCount, holdingCount, environment, depth } = options;

    const holdings: Holding[] = Array.from({ length: Math.max(1, holdingCount) }, (_, id) => ({
        id,
        resident: null,
        construction: asLevel(origin.construction),
        era: 0
    }));

    const slots: Slot[] = Array.from({ length: Math.max(1, slotCount) }, (_, id) => ({
        id,
        holding: id % Math.max(1, holdingCount),
        era: 0,
        resident: null,
        construction: asLevel(origin.construction),
        ruined: false,
        flooded: false,
        abandoned: false,
        awake: false
    }));

    const events: LedgerEvent[] = [];

    for (let era = 1; era <= eras; era++) {
        const forThisEra = eventsFor({ seed, era, origin, slots, holdings, environment, depth });
        forThisEra.forEach(event => {
            events.push(event);
            apply(event, { slots, holdings, origin });
        });
    }

    /*
     * The origin is never fully erased (§4, §7.4).
     *
     * Guaranteed here rather than hoped for: if every slot has been rebuilt away from the
     * original construction level, the oldest one is put back. A mine is still a mine at the
     * bottom, whatever nested in it since.
     */
    const original = asLevel(origin.construction);
    if (slots.length > 0 && !slots.some(slot => slot.construction === original)) {
        const deepest = [...slots].sort((a, b) => a.era - b.era)[0];
        deepest.construction = original;
        deepest.need = originWants(origin)[0] ?? deepest.need;
    }

    return { events, slots, holdings };
};

/** Just the events, for the monotonicity check. Cheap: no replay, no geometry. */
export const ledgerFor = (options: {
    seed: number;
    origin: Origin;
    eras: number;
    slotCount: number;
    holdingCount: number;
    environment: EnvironmentVector;
    depth: number;
}): LedgerEvent[] => runLedger(options).events;

/** One clause about how long this has been going on. */
export const describeAge = (eras: number): string => {
    if (eras <= 1) return 'Nothing has happened here but the digging.';
    if (eras === 2) return 'Somebody came after the diggers, and is still here.';
    if (eras <= 4) return 'It has changed hands more than once.';
    return 'It has been fought over, abandoned and taken again more times than anyone counted.';
};
