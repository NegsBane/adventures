/**
 * Specializations — the plan's *Base specialization bonuses*.
 *
 * A base earns a specialization from what it has built, not from a menu (`earned`). As it is
 * caught up each day (`CatchUp.ts`), the specializations it still earns are kept, in the order it
 * earned them, and any new one it earns joins them while it has room: one at an Outpost, two at
 * a Keep (`specializationRoom`, `Prestige.ts`). One it no longer earns, its buildings gone, it
 * loses (`updateSpecializations`).
 *
 * | Specialization | Earned by | Bonus | Best biomes |
 * | --- | --- | --- | --- |
 * | Mining outpost | 2 mines or quarries, a smelter | +25% from quarries, mines and clay pits; finer finds | Hills, Mountains |
 * | Lumber camp | 2 lumber yards, a sawmill | +25% Timber; regrowing a third faster | Forest |
 * | Farmstead | 6 fields (a greenhouse counts 2 more), a pen or coop, a granary | +25% crops and animal goods | Grassland |
 * | Forge town | A forge, a smelter, 2 Artisans | A quarter less metal in tile recipes | Any |
 * | Fortress | The camp walled in, a watchtower, a barracks | One raider fewer; Militia better armoured | Any |
 * | Trading post | A storehouse, a road from it to the way out, and the overland road | Traders and prices, with *Visitors* and *Trade* | Grassland, Coast |
 *
 * In its best biomes a specialization's share is bigger (`FIT_BONUS`). Numbers are placeholders.
 *
 * Pure.
 */

import { Biome } from '../../world/types/Biome';
import { Base } from '../types/Base';
import { MaterialChoice } from '../data/TileRecipes';
import { materialTier } from '../data/Materials';
import { layersOf, startingLayout } from './BaseTiles';
import { detectBuildings, detectPens, buildingAt, servingBuildings } from './Buildings';
import { detectGreenhouses } from './Greenhouses';
import { haulNetwork } from './Haulage';
import { onTheRoad } from './Overland';
import { KEEP, OUTPOST, levelOf } from './Prestige';
import { producersOf } from './Production';

export type SpecializationId = 'mining' | 'lumber' | 'farmstead' | 'forge' | 'fortress' | 'trading';

export interface Specialization {
    id: SpecializationId;
    name: string;
    /** What earns it, in a few words, for the overview. */
    earnedBy: string;
    /** What it gives, in a few words. */
    gives: string;
    /** Where it does best; empty for anywhere alike. */
    best: Biome[];
}

export const SPECIALIZATIONS: Record<SpecializationId, Specialization> = {
    mining: { id: 'mining', name: 'Mining outpost', earnedBy: '2 mines or quarries and a smelter', gives: 'more from quarries, mines and clay pits, and finer finds', best: [Biome.Hills, Biome.Mountains] },
    lumber: { id: 'lumber', name: 'Lumber camp', earnedBy: '2 lumber yards and a sawmill', gives: 'more Timber, regrowing faster', best: [Biome.Forest] },
    farmstead: { id: 'farmstead', name: 'Farmstead', earnedBy: '6 fields (a greenhouse counts 2 more), a pen or a coop, and a granary', gives: 'more crops and animal goods', best: [Biome.Grassland] },
    forge: { id: 'forge', name: 'Forge town', earnedBy: 'a forge, a smelter and 2 Artisans', gives: 'a quarter less metal in tile recipes', best: [] },
    fortress: { id: 'fortress', name: 'Fortress', earnedBy: 'the camp walled in, a watchtower and a barracks', gives: 'one raider fewer, and Militia better armoured', best: [] },
    trading: { id: 'trading', name: 'Trading post', earnedBy: 'a storehouse, a road from the store to the way out, and the overland road', gives: 'traders and better prices, when traders come', best: [Biome.Grassland, Biome.Coast] }
};

export const SPECIALIZATION_IDS = Object.keys(SPECIALIZATIONS) as SpecializationId[];

/** A specialization's share more. */
export const SPECIAL_SHARE = 0.25;
/** And more again in its best biomes. */
export const FIT_BONUS = 0.1;
/** The finer-find chance a Mining outpost adds. */
export const MINING_FINDS = 0.1;
/** How much faster a Lumber camp's yards build up to gather. */
export const LUMBER_REGROW = 4 / 3;
/** What a Forge town saves on metal. */
export const FORGE_SAVING = 0.25;

const MINING_TILES = new Set(['quarry', 'mine', 'clay_pit']);

/** Whole tiles of a recipe, on every layer. */
const countBuilt = (base: Base, recipe: string): number =>
    layersOf(base).reduce((sum, layer) => sum + Object.values(layer.chunks).reduce((inner, chunk) =>
        inner + Object.values(chunk.tiles ?? {}).filter(tile => tile.state === 'built' && tile.recipe === recipe).length, 0), 0);

/** Whether a road runs from beside the way out to beside a store (`Haulage.haulNetwork`). */
const roadToTheWayOut = (base: Base): boolean => {
    const network = haulNetwork(base);
    const exit = startingLayout().exit;
    const starts = [...network.nodes.values()]
        .filter(node => node.depth === 0 && node.kind !== 'lift' && Math.max(Math.abs(node.at.x - exit.x), Math.abs(node.at.y - exit.y)) <= 1)
        .map(node => node.key);
    const seen = new Set(starts);
    const queue = [...starts];
    while (queue.length > 0) {
        const key = queue.shift()!;
        if (network.atStore.has(key)) return true;
        (network.links.get(key) ?? []).forEach(next => { if (!seen.has(next)) { seen.add(next); queue.push(next); } });
    }
    return false;
};

/** Whether a base earns a specialization by what it has built (see the header). */
export const earned = (base: Base, id: SpecializationId): boolean => {
    const producers = producersOf(base);
    const count = (ids: string[]) => producers.filter(one => ids.includes(one.def.id)).length;
    switch (id) {
        case 'mining': return count(['mine', 'quarry']) >= 2 && count(['smelter']) >= 1;
        case 'lumber': return count(['lumber_yard']) >= 2 && countBuilt(base, 'sawmill') >= 1;
        case 'farmstead': {
            const fields = producers.filter(one => one.def.crop).length
                + 2 * layersOf(base).reduce((sum, layer) => sum + detectGreenhouses(base, layer.depth).length, 0);
            const homes = detectPens(base, 0).length + countBuilt(base, 'coop');
            return fields >= 6 && homes >= 1 && countBuilt(base, 'granary') >= 1;
        }
        case 'forge':
            return countBuilt(base, 'forge') >= 1 && count(['smelter']) >= 1
                && (base.stationed ?? []).filter(one => one.role === 'artisan').length >= 2;
        case 'fortress':
            return buildingAt(detectBuildings(base, 0), startingLayout().campfire) !== null
                && countBuilt(base, 'watchtower') >= 1
                && servingBuildings(base, 0).some(one => one.purpose === 'barracks');
        case 'trading':
            return servingBuildings(base, 0).some(one => one.purpose === 'storehouse') && roadToTheWayOut(base) && onTheRoad(base);
    }
};

/** How many specializations a base can hold: one at an Outpost, two at a Keep. */
export const specializationRoom = (base: Base): number => {
    const level = levelOf(base).level;
    return level >= KEEP ? 2 : level >= OUTPOST ? 1 : 0;
};

/** The base with its specializations brought up to date (see the header). */
export const updateSpecializations = (base: Base): Base => {
    const room = specializationRoom(base);
    const kept = (base.specializations ?? []).filter(id => SPECIALIZATIONS[id] && earned(base, id)).slice(0, room);
    SPECIALIZATION_IDS.forEach(id => {
        if (kept.length < room && !kept.includes(id) && earned(base, id)) kept.push(id);
    });
    const before = base.specializations ?? [];
    return kept.length === before.length && kept.every((id, i) => id === before[i]) ? base : { ...base, specializations: kept };
};

/** Whether a base holds a specialization. */
export const holds = (base: Base, id: SpecializationId): boolean => (base.specializations ?? []).includes(id);

/** A specialization's share at a base: more in its best biomes. */
const share = (base: Base, id: SpecializationId): number =>
    1 + SPECIAL_SHARE + (SPECIALIZATIONS[id].best.includes(base.biome) ? FIT_BONUS : 0);

/** What a production tile's output is multiplied by, for the base's specializations. */
export const specialRate = (base: Base, producerId: string): number => {
    if (MINING_TILES.has(producerId) && holds(base, 'mining')) return share(base, 'mining');
    if (producerId === 'lumber_yard' && holds(base, 'lumber')) return share(base, 'lumber');
    if (producerId.startsWith('field_') && holds(base, 'farmstead')) return share(base, 'farmstead');
    return 1;
};

/** The finer-find chance a tile gains. */
export const findsBonus = (base: Base, producerId: string): number =>
    MINING_TILES.has(producerId) && holds(base, 'mining') ? MINING_FINDS : 0;

/** How much faster a tile builds up to gather by hand. */
export const regrowFactor = (base: Base, producerId: string): number =>
    producerId === 'lumber_yard' && holds(base, 'lumber') ? LUMBER_REGROW : 1;

/** What animals' goods are multiplied by. */
export const animalRate = (base: Base): number => (holds(base, 'farmstead') ? share(base, 'farmstead') : 1);

/** Whether an item is a metal, for a Forge town: what is forged, and finer. */
const isMetal = (name: string): boolean => materialTier(name) >= 3 || /ingot/i.test(name);

/** What a choice costs at a base: a Forge town takes a quarter less metal, rounded down, at least one. */
export const costOf = (base: Base, choice: MaterialChoice): MaterialChoice['consumes'] =>
    holds(base, 'forge')
        ? choice.consumes.map(one => (isMetal(one.item) ? { ...one, count: Math.max(1, Math.floor(one.count * (1 - FORGE_SAVING))) } : one))
        : choice.consumes;

/** Raiders a Fortress turns away. */
export const raidRelief = (base: Base): number => (holds(base, 'fortress') ? 1 : 0);

/** Armour a Fortress's Militia gains. */
export const militiaBonus = (base: Base): number => (holds(base, 'fortress') ? 1 : 0);
