/**
 * Passive production — the plan's *Passive production*.
 *
 * A base's production tiles (`data/Producers.ts`) turn days into goods, into the base's store,
 * worked out with the rest of its workers whenever the calendar moves on (`CatchUp.ts`).
 *
 * ## Output
 *
 * A day's output is the tile's rate × its crew's strength × the specialization bonus × the
 * season × its haul to a store by road or rail (`Haulage.haulOf`), and half outside the biomes
 * it suits (`UNFIT_RATE`). Specializations come with *Base
 * specialization bonuses*; until then their bonus is 1. Fractions carry over to the next day, so
 * a rate of 0.4 makes a unit every two or three days.
 *
 * - **Crews.** Each production tile is worked by the role that works it (`data/Roles.ts`), two to
 *   a tile (`Roles.PRODUCER_SLOTS`), filled in the order the tiles were built and the members
 *   were given the role. A tile with nobody working it makes **nothing**.
 * - **Over capacity**, everything runs at half (`Goods.OVER_CAPACITY_RATE`): slowed, never stopped.
 * - **Quality.** Now and then a crew turns up something finer than the tile's usual — a gem in
 *   the quarry, silver in the mine, a healing herb in the garden — and a workshop sometimes makes
 *   one more than it took the stuff for. The chance grows with the crew's strength past an
 *   ordinary worker's (`FINE_PER_POINT`, up to `MAX_FINE`).
 *
 * ## Mines
 *
 * A mine is sunk where an ore vein was cleared. Its vein holds `deposit.size` and gives one back
 * every `deposit.refillDays` days: worked hard it runs dry and slows to that trickle, so a mining
 * base keeps opening new veins.
 *
 * ## Workshops
 *
 * The smelter, the tannery and the glassworks work through the Crafting tab's own refining
 * recipes (`crafting/data/Smithy.ts`), in their order, taking the inputs from the store. They
 * leave alone whatever the player has said to keep at least so much of (`Base.keep`), and say
 * what they are waiting for when they run out.
 *
 * ## Light underground
 *
 * Nobody works in the dark. A production tile on an underground layer is worked only where a
 * fixed light reaches it (`fixedLightAt`): a wall torch, a lantern post, a brazier, a glowing
 * crystal. Unlit, it gets no crew, and its workers go to the next tile of theirs that is lit.
 *
 * ## Gathering by hand
 *
 * Every production tile but a workshop is also a renewable node: left alone, staffed or not, it
 * builds up a little — one every `regrowDays`, up to `STOCK_CAP` — for the party to gather by
 * hand from beside it, into the store (`gatherAt`).
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { createRng, Rng } from '../../../shared/utils/Rng';
import { seasonForDay } from '../../world/types/Weather';
import { REFINING } from '../../crafting/data/Smithy';
import { Base } from '../types/Base';
import { PRODUCERS, ProducerDef, ProducerRole, isProducerId, BREWING } from '../data/Producers';
import { BASE_CHUNK_SIZE, layersOf, layerOf, parseKey, storedTile, isCleared } from './BaseTiles';
import { generatedTileAt } from '../data/BaseMap';
import { BURNING, LAMP_REACH } from '../../game-map/utils/Light';
import { PRODUCER_SLOTS, memberScore, moraleAt, stacked, staffOf } from './Roles';
import { moraleFactor } from './Morale';
import { OVER_CAPACITY_RATE, capacityOf, goodsOf, storeItems, storeLoads, takeItems } from './Goods';
import { haulNetwork, haulOf } from './Haulage';
import { biomeAt, growField, isWatered } from './Farming';
import { findsBonus, regrowFactor, specialRate } from './Specializations';
import { Greenhouse, detectGreenhouses, greenhouseAt, mayGrow } from './Greenhouses';
import { CROPS } from '../data/Crops';

/** Outside the biomes a producer suits, it makes this share. */
export const UNFIT_RATE = 0.5;

/** The rate before a base's specializations (`Specializations.specialRate`), which multiply it. */
export const SPECIALIZATION_RATE = 1;

/** The chance of a finer find, per unit, for each point of crew strength past 1. */
export const FINE_PER_POINT = 0.05;
export const MAX_FINE = 0.25;

/** How much a production tile builds up for the party to gather by hand. */
export const STOCK_CAP = 3;

/** Days worked out at a time. */
export const PRODUCTION_BATCH_DAYS = 30;

/** What a production tile remembers between days. */
export interface ProducerState {
    /** The part of a unit made and not yet whole. */
    carry?: number;
    /** The same for each trade load it makes. */
    loadCarry?: Record<string, number>;
    /** A mine: what is left in its vein. Absent, full. */
    deposit?: number;
    /** What has built up to gather by hand. */
    stock?: number;
    /** A field: days grown toward its next harvest (`Farming.ts`). The crop record, with the field's recipe. */
    growth?: number;
    /** Why it made nothing, or less, the last time it was worked out. */
    note?: string | null;
}

/** A production tile on a base's map. */
export interface Producer {
    /** `"depth:x,y"`. */
    key: string;
    depth: number;
    position: Position;
    def: ProducerDef;
}

/** Every production tile built at a base, top layer first, then top to bottom, left to right. */
export const producersOf = (base: Base): Producer[] =>
    layersOf(base).flatMap(layer => Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            if (tile.state !== 'built' || !isProducerId(tile.recipe)) return [];
            const local = parseKey(at);
            const position = { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y };
            return [{ key: `${layer.depth}:${position.x},${position.y}`, depth: layer.depth, position, def: PRODUCERS[tile.recipe] }];
        });
    })).sort((a, b) => a.depth - b.depth || a.position.y - b.position.y || a.position.x - b.position.x);

/** What stands on a tile, as drawn: what was built, nothing on cleared ground, or what grew there. */
const cellOnTile = (base: Base, depth: number, at: Position): string | null => {
    const layer = layerOf(base, depth);
    if (!layer) return null;
    const stored = storedTile(layer, at);
    if (stored?.built) return stored.built;
    if (isCleared(layer, at)) return null;
    return generatedTileAt(base, depth, at).cell;
};

/** The furthest any fixed light throws. */
const FURTHEST_LIGHT = Math.max(...Object.values(BURNING).map(kind => (kind ? LAMP_REACH[kind] : 0)));

/**
 * Whether a fixed light reaches a tile of a base: a wall torch, a lantern post, a brazier, a
 * hearth, the campfire, or a glowing crystal still in the rock (`Light.BURNING`).
 */
export const fixedLightAt = (base: Base, depth: number, position: Position): boolean => {
    for (let dy = -FURTHEST_LIGHT; dy <= FURTHEST_LIGHT; dy++) {
        for (let dx = -FURTHEST_LIGHT; dx <= FURTHEST_LIGHT; dx++) {
            const cell = cellOnTile(base, depth, { x: position.x + dx, y: position.y + dy });
            const kind = cell ? BURNING[cell] : undefined;
            if (kind && Math.max(Math.abs(dx), Math.abs(dy)) <= LAMP_REACH[kind]) return true;
        }
    }
    return false;
};

/** Whether a production tile can be worked for the light: anywhere on the surface, lit underground. */
export const workableForLight = (base: Base, producer: Producer): boolean =>
    producer.depth === 0 || fixedLightAt(base, producer.depth, producer.position);

/**
 * Who works each production tile: the role's working members, two to a tile, in order. A tile
 * too dark to work gets nobody, and its share goes to the next.
 */
export const crewsOf = (base: Base, people: Map<string, Character>): Map<string, Character[]> => {
    const crews = new Map<string, Character[]>();
    const producers = producersOf(base);
    (['miner', 'lumberjack', 'artisan', 'farmhand'] as ProducerRole[]).forEach(role => {
        const staff = staffOf(base, role, people);
        let next = 0;
        producers.filter(one => one.def.role === role).forEach(one => {
            if (!workableForLight(base, one)) {
                crews.set(one.key, []);
                return;
            }
            crews.set(one.key, staff.slice(next, next + PRODUCER_SLOTS));
            next += PRODUCER_SLOTS;
        });
    });
    return crews;
};

/**
 * A production tile's note from the last catch-up, unless things have changed since: a crew now
 * works a tile noted as unworked, or a light now reaches one noted as too dark. The note is
 * otherwise rewritten only at the next catch-up, so a role set a moment ago would still show it.
 */
export const currentNote = (base: Base, producer: Producer, crew: Character[]): string | null => {
    const note = base.production?.[producer.key]?.note ?? null;
    if (!note) return null;
    if (note.startsWith('Nobody works it') && crew.length > 0) return null;
    if (note.startsWith('Too dark') && workableForLight(base, producer)) return null;
    return note;
};

/** How strong a crew is at its tile. */
export const crewStrength = (crew: Character[], def: ProducerDef, base?: Base): number =>
    stacked(crew.map(who => memberScore(who, def.role) * (base ? moraleFactor(moraleAt(base, who.id)) : 1)));

/** The share of its rate a producer makes in this season. */
export const seasonRate = (def: ProducerDef, day: number): number => def.seasons?.[seasonForDay(day)] ?? 1;

/** The share of its rate a producer makes in this base's biome. */
export const fitRate = (def: ProducerDef, base: Base): number => (!def.fits || def.fits.includes(base.biome) ? 1 : UNFIT_RATE);

/**
 * Units a day a producer makes with this crew: rate × crew × specialization × season × fit, and
 * half over capacity. Nothing with no crew.
 */
export const dailyRate = (options: { base: Base; def: ProducerDef; crew: Character[]; day: number; over: boolean; haul?: number }): number => {
    const { base, def, crew, day, over, haul = 1 } = options;
    if (crew.length === 0) return 0;
    return def.perDay * crewStrength(crew, def, base) * SPECIALIZATION_RATE * specialRate(base, def.id) * seasonRate(def, day) * fitRate(def, base)
        * haul * (over ? OVER_CAPACITY_RATE : 1);
};

/** The chance any one unit is a finer find, for a crew of this strength. */
export const fineChance = (strength: number): number => Math.min(MAX_FINE, FINE_PER_POINT * Math.max(0, strength - 1));

/** What a producer makes, one unit: usually its usual, sometimes something finer. */
const drawUnit = (def: ProducerDef, rng: Rng, fine: number): string | null => {
    const table = def.fine && rng.next() < fine ? def.fine : def.makes;
    if (!table || table.length === 0) return null;
    return rng.pickWeighted(table.map(([value, weight]) => ({ value, weight })));
};

/** A refining recipe a workshop works, by name. */
const recipeNamed = (name: string) => REFINING.find(one => one.name === name) ?? BREWING.find(one => one.name === name);

/** How many of an item, by name, are in the store. */
const inStore = (base: Base, name: string, items: Item[]): number => {
    const goods = goodsOf(base).items;
    return items.filter(item => item.name === name).reduce((sum, item) => sum + (goods[item.id] ?? 0), 0);
};

/** Take some of an item, by name, out of the store. Assumes there is enough. */
const takeNamed = (base: Base, name: string, count: number, items: Item[]): Base => {
    let left = count;
    let out = base;
    items.filter(item => item.name === name).forEach(item => {
        if (left <= 0) return;
        const taken = takeItems(out, item.id, left);
        out = taken.base;
        left -= taken.taken;
    });
    return out;
};

/** Put some of an item, by name, into the store. */
const storeNamed = (base: Base, name: string, count: number, items: Item[]): Base => {
    const item = items.find(one => one.name === name);
    return item ? storeItems(base, item.id, count) : base;
};

/** What a workshop can make next from the store, above what is to be kept; or what it lacks. */
export const nextRefining = (base: Base, def: ProducerDef, items: Item[]): { recipe: string; consumes: Array<{ item: string; count: number }> } | { lacks: string } => {
    const keep = base.keep ?? {};
    let lacks: string | null = null;
    for (const name of def.refines ?? []) {
        const recipe = recipeNamed(name);
        if (!recipe) continue;
        const short = recipe.consumes.filter(one => inStore(base, one.item, items) - (keep[one.item] ?? 0) < one.count);
        if (short.length === 0) return { recipe: recipe.name, consumes: recipe.consumes };
        lacks = lacks ?? short.map(one => one.item).join(' and ');
    }
    return { lacks: lacks ?? 'nothing it knows how to work' };
};

export interface Produced {
    base: Base;
    /** What was made, by name. */
    made: Map<string, number>;
    /** Trade loads made, by tag. */
    loads: Map<string, number>;
}

/**
 * The base's production tiles, from day `from` to day `to`: what they made into the store, what
 * built up to gather, and what each is waiting for. In batches, however many days.
 */
export const produce = (options: { base: Base; from: number; to: number; people: Map<string, Character>; items: Item[] }): Produced => {
    const { people, items } = options;
    let base = options.base;
    const made = new Map<string, number>();
    const loads = new Map<string, number>();
    const producers = producersOf(base);
    if (producers.length === 0 || options.to <= options.from) return { base, made, loads };
    const crews = crewsOf(base, people);
    /* How each tile's goods get to a store: worked out once, as nothing is built meanwhile. */
    const network = haulNetwork(base);
    /* The greenhouses on each layer, found once (`Greenhouses.ts`). */
    const greenhouses = new Map<number, Greenhouse[]>();
    const glassOf = (depth: number) => {
        if (!greenhouses.has(depth)) greenhouses.set(depth, detectGreenhouses(base, depth));
        return greenhouses.get(depth)!;
    };
    const hauls = new Map(producers.map(one => [one.key, haulOf(base, one, network).rate]));
    const states: Record<string, ProducerState> = { ...(base.production ?? {}) };
    const tally = (into: Map<string, number>, name: string, count: number) => into.set(name, (into.get(name) ?? 0) + count);

    for (let day = options.from; day < options.to; day += PRODUCTION_BATCH_DAYS) {
        const days = Math.min(PRODUCTION_BATCH_DAYS, options.to - day);
        const over = capacityOf(base, items, people).over;

        producers.forEach(producer => {
            const { def, key } = producer;
            const state: ProducerState = { ...(states[key] ?? {}) };
            const crew = crews.get(key) ?? [];
            const strength = crewStrength(crew, def, base);
            const rng = createRng(`${base.seed}:production:${key}:${day}`);

            /*
             * A field grows over the days into a harvest, which its Farmhands bring in, or which
             * waits in the field to be gathered by hand (`Farming.ts`).
             */
            if (def.crop) {
                const crop = CROPS[def.crop];
                const worked = crew.length > 0 && workableForLight(base, producer);
                const biome = biomeAt(base, producer.depth, producer.position);
                const greenhouse = greenhouseAt(glassOf(producer.depth), producer.position);
                const grown = growField({
                    crop, biome,
                    watered: isWatered(base, producer.depth, producer.position),
                    growth: state.growth ?? 0, from: day, days, waiting: (state.stock ?? 0) >= 1, worked,
                    shelter: greenhouse?.tier ?? null,
                    /* No sun underground: only a placed light grows anything there. */
                    dark: producer.depth > 0 && !fixedLightAt(base, producer.depth, producer.position),
                    away: !mayGrow({ base, depth: producer.depth, position: producer.position, crop, biome, greenhouse })
                });
                state.growth = grown.growth;
                state.note = grown.note;
                if (worked) {
                    const fine = fineChance(strength);
                    for (let harvest = 0; harvest < grown.harvests; harvest++) {
                        const brought = Math.max(1, Math.round(crop.harvest * strength * specialRate(base, def.id) * (hauls.get(key) ?? 1) * (over ? OVER_CAPACITY_RATE : 1)));
                        for (let i = 0; i < brought; i++) {
                            const name = drawUnit(def, rng, fine);
                            if (!name) continue;
                            base = storeNamed(base, name, 1, items);
                            tally(made, name, 1);
                        }
                    }
                } else if (grown.harvests > 0) {
                    state.stock = crop.harvest;
                }
                states[key] = state;
                return;
            }

            /* Left alone, it builds up a little to gather; a mine's vein fills back slowly. */
            if (def.regrowDays) state.stock = Math.min(STOCK_CAP, (state.stock ?? 0) + (days * seasonRate(def, day) * regrowFactor(base, def.id)) / def.regrowDays);
            if (def.deposit) state.deposit = Math.min(def.deposit.size, (state.deposit ?? def.deposit.size) + days / def.deposit.refillDays);

            const rate = dailyRate({ base, def, crew, day, over, haul: hauls.get(key) });
            if (rate <= 0) {
                state.note = !workableForLight(base, producer)
                    ? 'Too dark to work: put a light within reach of it.'
                    : crew.length === 0 ? 'Nobody works it, so it makes nothing.' : 'Out of season: nothing grows.';
                states[key] = state;
                return;
            }
            state.note = null;
            const amount = (state.carry ?? 0) + rate * days;
            let whole = Math.floor(amount);

            if (def.refines) {
                /* A workshop: one recipe's worth at a time, while the store has the inputs. */
                let done = 0;
                for (; done < whole; done++) {
                    const next = nextRefining(base, def, items);
                    if ('lacks' in next) {
                        state.note = `Waiting for ${next.lacks} in the store.`;
                        break;
                    }
                    next.consumes.forEach(one => { base = takeNamed(base, one.item, one.count, items); });
                    const extra = rng.next() < fineChance(strength) ? 1 : 0;
                    base = storeNamed(base, next.recipe, 1 + extra, items);
                    tally(made, next.recipe, 1 + extra);
                }
                state.carry = done < whole ? 0 : amount - whole;
                states[key] = state;
                return;
            }

            if (def.deposit) {
                const left = Math.floor(state.deposit ?? def.deposit.size);
                if (whole > left) {
                    whole = left;
                    state.note = `The vein is worked out for now: it gives back one every ${def.deposit.refillDays} days.`;
                }
                state.deposit = (state.deposit ?? def.deposit.size) - whole;
            }
            state.carry = state.note ? 0 : amount - whole;
            const fine = fineChance(strength) + findsBonus(base, def.id);
            for (let i = 0; i < whole; i++) {
                const name = drawUnit(def, rng, fine);
                if (!name) continue;
                base = storeNamed(base, name, 1, items);
                tally(made, name, 1);
            }

            (def.loads ?? []).forEach(([tag, perDay]) => {
                const carried = (state.loadCarry?.[tag] ?? 0) + (rate / def.perDay) * perDay * days;
                const loadsMade = Math.floor(carried);
                state.loadCarry = { ...(state.loadCarry ?? {}), [tag]: carried - loadsMade };
                if (loadsMade > 0) {
                    base = storeLoads(base, tag, loadsMade);
                    tally(loads, tag, loadsMade);
                }
            });
            states[key] = state;
        });
    }

    return { base: { ...base, production: states }, made, loads };
};

/**
 * Gather by hand what has built up at a production tile, into the store. Says why not, if there
 * is nothing yet.
 */
export const gatherAt = (options: { base: Base; position: Position; depth: number; items: Item[] }):
    { base: Base; found: Map<string, number> } | { refused: string } => {
    const { position, depth, items } = options;
    const producer = producersOf(options.base).find(one => one.depth === depth && one.position.x === position.x && one.position.y === position.y);
    if (!producer || !producer.def.regrowDays) return { refused: 'There is nothing here to gather.' };
    const state: ProducerState = { ...(options.base.production?.[producer.key] ?? {}) };
    let units = Math.floor(state.stock ?? 0);
    if (producer.def.deposit) units = Math.min(units, Math.floor(state.deposit ?? producer.def.deposit.size));
    if (units < 1) {
        return { refused: `Nothing to gather at the ${producer.def.name.toLowerCase()} yet: it builds up one every ${producer.def.regrowDays} day${producer.def.regrowDays === 1 ? '' : 's'}.` };
    }
    const rng = createRng(`${options.base.seed}:gather:${producer.key}:${state.stock}`);
    const found = new Map<string, number>();
    let base = options.base;
    for (let i = 0; i < units; i++) {
        const name = drawUnit(producer.def, rng, 0);
        if (!name) continue;
        base = storeNamed(base, name, 1, items);
        found.set(name, (found.get(name) ?? 0) + 1);
    }
    state.stock = (state.stock ?? 0) - units;
    if (producer.def.deposit) state.deposit = (state.deposit ?? producer.def.deposit.size) - units;
    return { base: { ...base, production: { ...(base.production ?? {}), [producer.key]: state } }, found };
};

/** The production tile at a place, if there is one. */
export const producerAt = (base: Base, depth: number, position: Position): Producer | null =>
    producersOf(base).find(one => one.depth === depth && one.position.x === position.x && one.position.y === position.y) ?? null;

/** Things counted by name, in words: *12 Stone, 3 Coal*. */
export const countsSaid = (counts: Map<string, number>, loads?: Map<string, number>): string => [
    ...[...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => `${count} ${name}`),
    ...[...(loads ?? new Map<string, number>())].map(([tag, count]) => `${count} load${count === 1 ? '' : 's'} of ${tag}`)
].join(', ');
