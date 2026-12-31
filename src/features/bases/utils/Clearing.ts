/**
 * Clearing a base's ground, one action at a time.
 *
 * ## What can be cleared
 *
 * An **uncleared** tile the party can see, orthogonally next to cleared ground, so a base grows
 * as one piece. Hidden ground cannot be: it is not in view. Cleared, built and broken ground
 * has nothing left to clear. (`clearableAt`)
 *
 * A tile out past the edge, with open ground between it and the cleared, is cleared by clearing
 * that open ground first (`clearingRoute`).
 *
 * ## Work, then a roll
 *
 * Each action puts work into the tile (`Work.ts`): one, and more for a party member good at
 * the tile's skill — the best of them sets the pace, as they would. Progress is kept on the
 * tile, so walking away pauses a clear and coming back picks it up. When the work is done,
 * whoever has the best chance rolls the tile's skill, the same check a node harvest uses:
 *
 * - a **success** gives the tile's yield, and a roll well clear of the difficulty gives extra;
 * - a **failure** gives a reduced yield, never nothing;
 * - the tile is cleared either way, and the skill may rise.
 *
 * ## Tools
 *
 * A tile that asks for a tool (`TileKind.tool`, `tier`) is refused until the party has one of
 * at least that tier in a pack, a hand or the base's store (`data/Tools.ts`). The tool is used,
 * never used up, but for a crude one carried in a pack, which wears with each tile it clears
 * (`items/utils/Wear.ts`).
 *
 * ## Dens
 *
 * A tile's den chance (`TileKind.den`) weighs whether a den is generated near it
 * (`data/Dens.ts`). Clearing here never opens one; the caller asks `Dens.openDens` once a tile
 * is cleared.
 *
 * Pure: the base and the worker come back as new copies, for the caller to save.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { performDifficultyCheck, describeRoll } from '../../character-builder/utils/SkillCheckSystem';
import { addToInventory } from '../../character-builder/utils/EquipmentManager';
import { NodeKind } from '../../gathering/data/Nodes';
import { bestGatherer, gatherChance, gatheringParticipant, drawYield, DOUBLE_MARGIN } from '../../gathering/utils/Harvest';
import { Base } from '../types/Base';
import { TileKind, tileKind } from '../data/TileKinds';
import { generatedTileAt, seenTiles } from '../data/BaseMap';
import { isCleared, layerOf, setTile, storedTile, tileKey, visibleTiles } from './BaseTiles';
import { WORK, WORK_PER_ACTION, putWork, workedBy } from './Work';
import { toolShortfall, crudeToolFor, makeshiftHint } from '../data/Tools';
import { wearOne } from '../../items/utils/Wear';
import { absorbAt, overlandKey, overlandTileAt } from './Overland';
import { biomeAt } from './Farming';
import { CROPS, CROP_IDS } from '../data/Crops';
import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';

/** The chance a wild plant, cleared well, gives up a crop's seed. */
export const SEED_CHANCE = 0.12;

/**
 * The seed a wild plant cleared well at this tile gives up, if any: one of a crop that grows in
 * the land there, now and then (`SEED_CHANCE`), drawn from the tile's own place so the same tile
 * always gives the same. Only plants: what is gathered, or brush felled without a tool.
 */
export const seedFoundAt = (base: Base, depth: number, position: Position, kind: TileKind): string | null => {
    if (kind.skill !== 'gathering' && !(kind.skill === 'woodcutting' && !kind.tool)) return null;
    const biome = biomeAt(base, depth, position);
    const crops = CROP_IDS.map(id => CROPS[id]).filter(crop => crop.biomes.includes(biome));
    const draw = hashLattice(position.x, position.y, deriveSeed(base.seed, `seed:${depth}`));
    if (crops.length === 0 || draw >= SEED_CHANCE) return null;
    return crops[Math.floor((draw / SEED_CHANCE) * crops.length) % crops.length].seed;
};

const ORTHOGONAL: Position[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

/** Skill levels that add one more work to each action. */
export const SKILL_LEVELS_PER_WORK = 10;

/** Shares of the yield drawn on a failure, a success, and a success well clear of the roll. */
export const YIELD_SHARES = { failure: 1, success: 2, wellClear: 3 } as const;

/**
 * A tile kind as the harvest roll reads one. The same check a node harvest uses — so the
 * same tools on the same belts count — against the tile's own difficulty and yields.
 */
export const asNodeKind = (kind: TileKind): NodeKind => ({
    id: `base_${kind.id}`,
    name: kind.name,
    skill: kind.skill,
    verb: 'Clear',
    biomes: [],
    commonness: 0,
    difficulty: kind.difficulty,
    yields: kind.yields
});

/** The share of clears that count toward the clearing skill. Each check elsewhere counts; clearing is many quick ones. */
export const CLEAR_PRACTICE = 1 / 3;

/** The kind of tile at a position that can be cleared now, or `null` if it cannot. */
export const clearableAt = (base: Base, depth: number, position: Position): TileKind | null => {
    const layer = layerOf(base, depth);
    if (!layer || isCleared(layer, position)) return null;
    if (!visibleTiles(layer).has(tileKey(position))) return null;
    if (!ORTHOGONAL.some(step => isCleared(layer, { x: position.x + step.x, y: position.y + step.y }))) return null;
    /* What a hazard filled it with, if it did: a cave-in's rubble, floodwater, fresh lava. */
    const refill = storedTile(layer, position)?.refill?.kind;
    return tileKind(refill ?? generatedTileAt(base, depth, position).kind) ?? null;
};

/**
 * The tiles to clear, in order, to clear a tile out past the base's edge, ending with the tile
 * itself: across the open ground (`TileKind.open`) between it and the cleared, which the party
 * walks on before it is cleared and sees past (`BaseMap.seenTiles`). Just the tile when it can be
 * cleared now; `null` when no open ground links it to the cleared, or it is open ground itself —
 * that is walked to, not cleared from afar.
 *
 * So the base still grows as one piece: a party standing on grass past the edge, beside a thicket,
 * clears the grass back to the base and then the thicket (found in play, 2026-12-03: a click on
 * the thicket did nothing at all, with the party right beside it).
 */
export const clearingRoute = (base: Base, depth: number, target: Position): { route: Position[]; kind: TileKind } | null => {
    const now = clearableAt(base, depth, target);
    if (now) return { route: [target], kind: now };
    const layer = layerOf(base, depth);
    if (!layer || isCleared(layer, target)) return null;
    const kindAt = (at: Position): TileKind | undefined =>
        tileKind(storedTile(layer, at)?.refill?.kind ?? generatedTileAt(base, depth, at).kind);
    const aim = kindAt(target);
    if (!aim || aim.open || aim.closed) return null;
    const seen = seenTiles(base, layer);
    if (!seen.has(tileKey(target))) return null;
    const besideCleared = (at: Position) => ORTHOGONAL.some(step => isCleared(layer, { x: at.x + step.x, y: at.y + step.y }));

    /* Outward from the tile, over seen open ground, to the nearest that can be cleared now. */
    const cameFrom = new Map<string, Position>();
    let frontier: Position[] = [target];
    while (frontier.length > 0) {
        const next: Position[] = [];
        for (const at of frontier) {
            for (const step of ORTHOGONAL) {
                const beside = { x: at.x + step.x, y: at.y + step.y };
                const key = tileKey(beside);
                if (cameFrom.has(key) || !seen.has(key) || isCleared(layer, beside)) continue;
                if (storedTile(layer, beside)?.refill) continue;
                const kind = kindAt(beside);
                if (!kind?.open || kind.closed) continue;
                cameFrom.set(key, at);
                if (besideCleared(beside)) {
                    const route: Position[] = [beside];
                    let back = at;
                    while (back.x !== target.x || back.y !== target.y) {
                        route.push(back);
                        back = cameFrom.get(tileKey(back))!;
                    }
                    return { route: [...route, target], kind: aim };
                }
                next.push(beside);
            }
        }
        frontier = next;
    }
    return null;
};

/** How much work one action by this member puts into this kind of tile. */
export const workPerAction = (who: Character, kind: TileKind): number => {
    const level = who.skills?.[kind.skill]?.level ?? 0;
    return WORK_PER_ACTION + level / SKILL_LEVELS_PER_WORK;
};

/** Whoever sets the pace, and rolls at the end: the member with the best chance at the tile. */
export const bestClearer = (party: Character[], kind: TileKind, items: Item[]): Character | null =>
    bestGatherer(party, asNodeKind(kind), items);

/** The chance a member's roll at the end of clearing goes well, 0 to 1. */
export const clearChance = (who: Character, kind: TileKind, items: Item[]): number =>
    gatherChance(who, asNodeKind(kind), items);

export type ClearingStep =
    | { status: 'refused'; reason: string }
    | { status: 'working'; base: Base; kind: TileKind; worker: Character; progress: number; needed: number }
    | {
        status: 'cleared';
        base: Base;
        kind: TileKind;
        /** The worker afterwards: their skill, and their pack. A copy. */
        worker: Character;
        succeeded: boolean;
        found: Array<{ item: Item; quantity: number }>;
        entry: string;
        progress: string[];
        /**
         * Somebody else whose crude tool did the work, worn by it (`items/utils/Wear.ts`): saved
         * as well as the worker. When the worker carried it, the wear is on `worker`.
         */
        toolHolder?: Character;
    };

/** One action of work on a tile, and the roll if that finishes it. */
export const clearStep = (options: {
    base: Base;
    depth: number;
    position: Position;
    members: Character[];
    items: Item[];
    roll?: () => number;
    /** Overland tiles other bases have, by key, with their names (`Overland.claimedByOthers`). */
    claimed?: Map<string, string>;
    /** Shares of yield more than the roll gives: a base's Mining team on a mining clear (`Roles.ts`). */
    extraShares?: number;
    /** Who is seen at the work, by name, where only one of the party is (`Work.workedBy`). */
    seen?: string;
}): ClearingStep => {
    const { base, depth, position, members, items, roll = Math.random } = options;
    const kind = clearableAt(base, depth, position);
    if (!kind) return { status: 'refused', reason: 'There is nothing here to clear.' };

    /* Ground that never clears says why: open water, a town's wall, a rock face. */
    if (kind.closed) return { status: 'refused', reason: kind.closed };

    /* And ground another base has reached first is that base's: bases stay separate. */
    const owner = depth === 0 ? options.claimed?.get(overlandKey(overlandTileAt(base, position))) : undefined;
    if (owner) return { status: 'refused', reason: `That ground is part of ${owner}.` };

    const worker = bestClearer(members, kind, items);
    if (!worker) return { status: 'refused', reason: 'Nobody is standing to do the work.' };

    /* The right tool, at least the tile's tier, from any pack, any hand or the base's store. */
    const short = toolShortfall(kind.tool, kind.tier, { members, items, stored: base.goods?.items });
    if (short) return { status: 'refused', reason: [`Clearing the ${kind.name.toLowerCase()} takes ${short}.`, makeshiftHint(kind.tool, kind.tier)].filter(Boolean).join(' ') };

    const layer = layerOf(base, depth)!;
    const needed = WORK[kind.work];
    const job = putWork(storedTile(layer, position)?.progress, workPerAction(worker, kind), needed);

    if (!job.done) {
        return {
            status: 'working',
            /* Keeping what a hazard filled it with, so the work goes into that. */
            base: setTile(base, depth, position, { ...(storedTile(layer, position)?.refill ? { refill: storedTile(layer, position)!.refill } : {}), progress: job.progress }),
            kind, worker, progress: job.progress, needed
        };
    }

    /* The roll, on a copy: the skill may rise. */
    const who: Character = {
        ...worker,
        skills: Object.fromEntries(Object.entries(worker.skills ?? {}).map(([id, skill]) => [id, { ...skill }]))
    };
    const node = asNodeKind(kind);
    const check = performDifficultyCheck({
        checker: gatheringParticipant(who, node, items),
        difficulty: kind.difficulty,
        description: `Clear the ${kind.name}`,
        /* Practice on a third of clears: every one counting climbed a skill 0 to 6 in 35 (the Phase 1 playtest). */
        character: Math.random() < CLEAR_PRACTICE ? who : undefined,
        rollFn: roll
    });

    const shares = (!check.success
        ? YIELD_SHARES.failure
        : check.rolled.margin >= DOUBLE_MARGIN ? YIELD_SHARES.wellClear : YIELD_SHARES.success)
        + Math.max(0, options.extraShares ?? 0);

    let carried = who;
    const counted = new Map<string, { item: Item; quantity: number }>();
    for (let i = 0; i < shares; i++) {
        const item = items.find(one => one.name === drawYield(node, roll));
        if (!item) continue;
        carried = addToInventory(carried, item.id, 1);
        const had = counted.get(item.id);
        counted.set(item.id, { item, quantity: (had?.quantity ?? 0) + 1 });
    }
    /*
     * Now and then a wild plant cleared gives up seed of a crop that grows there (`SEED_CHANCE`):
     * drawn from the tile's own place, so the same tile always gives the same.
     */
    const seed = check.success ? seedFoundAt(base, depth, position, kind) : null;
    const seedItem = seed ? items.find(one => one.name === seed) : undefined;
    if (seedItem) {
        carried = addToInventory(carried, seedItem.id, 1);
        const had = counted.get(seedItem.id);
        counted.set(seedItem.id, { item: seedItem, quantity: (had?.quantity ?? 0) + 1 });
    }
    const found = [...counted.values()];

    /* A crude tool that did the work wears, and may break (`items/utils/Wear.ts`). */
    const crude = crudeToolFor(kind.tool, kind.tier, { members, items, stored: base.goods?.items });
    let toolHolder: Character | undefined;
    let broke = '';
    if (crude) {
        const wearer = crude.holder.id === who.id ? carried : crude.holder;
        const worn = wearOne(wearer, crude.item);
        if (crude.holder.id === who.id) carried = worn.who;
        else toolHolder = worn.who;
        if (worn.broke) broke = ` The ${crude.item.name.toLowerCase()} breaks.`;
    }

    const listed = found.length > 0
        ? found.map(one => (one.quantity > 1 ? `${one.quantity} × ${one.item.name}` : one.item.name)).join(', ')
        : 'nothing worth keeping';
    const how = `${SKILLS[kind.skill].name}, ${describeRoll(check.rolled)}`;
    const by = workedBy(who.name, options.seen);

    return {
        status: 'cleared',
        /* Cleared into an overland tile the base has not reached before, and it is the base's. */
        base: absorbAt(setTile(base, depth, position, { state: 'cleared' }), depth, position),
        kind,
        worker: carried,
        succeeded: check.success,
        found,
        entry: (check.success
            ? `${by.name} clears the ${kind.name}${by.advice}: ${listed} (${how}).`
            : `${by.name} clears the ${kind.name}${by.advice}, but makes a poor job of it: ${listed} (${how}).`) + broke,
        ...(toolHolder ? { toolHolder } : {}),
        /* Only a level gained is worth a line, as with a harvest. */
        progress: check.skillProgression?.skillUsed?.leveledUp
            ? check.skillProgression.progressionMessages ?? []
            : []
    };
};
