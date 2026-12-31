/**
 * Finding and clearing a base's dens — see `bases/data/Dens.ts` for where they are.
 *
 * ## Found by clearing
 *
 * A den is hidden until clearing reaches it: the moment a tile is cleared beside any of its
 * tiles (eight ways), the den opens (`openDens`). All of its ground is cleared at once — a den is
 * a small pre-cleared place — and what lives there is put on it, on the far side from the party.
 * Only the party clears, so only the party ever opens a den.
 *
 * ## Fought, then the base's
 *
 * Its creatures are ordinary hostiles on the base's map, fought with the ordinary combat. While
 * any of them stands, the den is **held**: its ground is drawn as theirs and nothing can be built
 * on it (`heldDenAt`). Once none does — dead, or fled for good — it is **cleared** (`settleDens`):
 * its ground is the base's, and what it held goes into the store.
 *
 * Breaking away from a den fight leaves whatever is still standing where it is, on the base's
 * map, which is kept between visits like any other map's monsters. Nothing new ever comes: what
 * is in the den is all there is.
 *
 * ## Events
 *
 * An event den has nobody to fight. A **cache** goes straight into the store; a **traveller**
 * caught in the brush is freed, leaves a token of thanks, and offers to join the party.
 *
 * Pure apart from the monsters' and the traveller's ids: the caller saves the base, the
 * creatures and the map.
 */

import { withArticle } from '../../../shared/utils/Words';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { createRng, Rng } from '../../../shared/utils/Rng';
import { createMonster, createCompanion } from '../../game-map/utils/Spawning';
import { rollChestContents, rollFloorItem } from '../../game-map/utils/Loot';
import { racesOfKindForBiome } from '../../world/utils/EncounterTables';
import { Base, BaseDen } from '../types/Base';
import { DenSite, DEN_TYPES, GUARDIAN_HEALTH } from '../data/Dens';
import { tileKind } from '../data/TileKinds';
import { baseDenSite } from '../data/BaseMap';
import { chunkOf, setTile, tileKey, parseKey } from './BaseTiles';
import { fartherOut } from './BaseDanger';
import { storeItems } from './Goods';
import { absorbAt } from './Overland';

/** The rare materials a guardian can be guarding. */
export const GUARDIAN_MATERIALS = ['Silver Ingot', 'Rough Gems'];

/** The den of a found or hidden site covering a tile, if any. */
export const denSiteAt = (base: Base, depth: number, position: Position): DenSite | null => {
    const { cx, cy } = chunkOf(position);
    const site = baseDenSite(base, depth, cx, cy);
    return site && site.tiles.some(at => at.x === position.x && at.y === position.y) ? site : null;
};

/** A den whose creatures still hold this tile. Nothing is built there until it is cleared. */
export const heldDenAt = (base: Base, depth: number, position: Position): { site: DenSite; den: BaseDen } | null => {
    if (!base.dens) return null;
    const site = denSiteAt(base, depth, position);
    const den = site ? base.dens[site.id] : undefined;
    return site && den?.state === 'held' ? { site, den } : null;
};

/** Hidden dens that a tile just cleared reaches: any with a tile at it or one step round it. */
export const densReachedFrom = (base: Base, depth: number, position: Position): DenSite[] => {
    const chunks = new Set<string>();
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            const { cx, cy } = chunkOf({ x: position.x + dx, y: position.y + dy });
            chunks.add(`${cx},${cy}`);
        }
    }
    return [...chunks].map(parseKey)
        .map(({ x: cx, y: cy }) => baseDenSite(base, depth, cx, cy))
        .filter((site): site is DenSite => site !== null && !base.dens?.[site.id])
        .filter(site => site.tiles.some(at => Math.max(Math.abs(at.x - position.x), Math.abs(at.y - position.y)) <= 1));
};

/** Its creatures, built at the ground's danger from what lives in its biome, each with its room. */
const creaturesOf = (base: Base, site: DenSite, rng: Rng, hour?: 'day' | 'night'): Array<{ monster: Character; room: number }> => {
    const type = DEN_TYPES[site.type];
    /* On the surface, the hour's creatures: the night's after dark (`Race.nocturnal`). Underground keeps no hour. */
    /* Of the den's kind, among the land's own creatures (`EncounterTables.racesOfKindForBiome`). */
    const roster = racesOfKindForBiome(site.biome, type.tags, undefined, hour);
    const [least, most] = type.creatures;
    const out: Array<{ monster: Character; room: number }> = [];
    site.rooms.forEach((_, room) => {
        const count = rng.derive(`count:${room}`).int(least, most);
        for (let i = 0; i < count; i++) {
            const first = room === 0 && i === 0;
            const monster = createMonster(rng.derive(`creature:${room}:${i}`), site.danger + fartherOut(base) + (first ? type.leaderLevels : 0), roster);
            if (site.type === 'guardian') {
                monster.maxHealth = Math.max(1, Math.round(monster.maxHealth * GUARDIAN_HEALTH));
                monster.currentHealth = monster.maxHealth;
            }
            out.push({ monster, room });
        }
    });
    return out;
};

/** Where they stand: in their own room, the tiles furthest from where the party came in first. */
const placesFor = (site: DenSite, creatures: Array<{ room: number }>, from: Position): Position[] => {
    const far = (at: Position) => Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y));
    const byRoom = site.rooms.map(room => [...room].sort((a, b) => far(b) - far(a) || a.y - b.y || a.x - b.x));
    const used = site.rooms.map(() => 0);
    return creatures.map(({ room }) => byRoom[room][used[room]++ % byRoom[room].length]);
};

/** Weighted draws from a tile kind's yields, by catalogue name. */
const drawYields = (kindId: string, draws: number, rng: Rng): string[] => {
    const yields = tileKind(kindId)?.yields ?? [];
    const total = yields.reduce((sum, one) => sum + one.weight, 0);
    const out: string[] = [];
    for (let i = 0; i < draws && total > 0; i++) {
        let left = rng.next() * total;
        const pick = yields.find(one => (left -= one.weight) < 0) ?? yields[yields.length - 1];
        out.push(pick.item);
    }
    return out;
};

/** What a cleared den gives the store, by catalogue item. */
/** The chance a den holds a small cache besides its materials. */
export const DEN_CACHE_CHANCE = 0.4;

export const denReward = (site: DenSite, items: Item[], rng: Rng): Item[] => {
    const named = (names: string[]) => names
        .map(name => items.find(item => item.name === name))
        .filter((item): item is Item => item !== undefined);
    const chest = (label: string) => rollChestContents({ rng: rng.derive(label), catalog: items, difficulty: site.danger });

    switch (site.type) {
        /*
         * Worth the fight: a den gave two of its ground's yield and a hide, less than clearing a
         * boulder (the Phase 1 playtest). Its creatures' own loot comes besides.
         */
        case 'den':
            return [...named([...drawYields(site.kind, 4, rng.derive('yields')), ...Array(rng.int(2, 3)).fill('Raw Hide')]),
                ...(rng.bool(DEN_CACHE_CHANCE) ? chest('cache') : [])];
        case 'lair':
            return [...named(drawYields(site.kind, 5, rng.derive('yields'))), ...chest('cache')];
        case 'guardian':
            return [...named(drawYields(site.kind, 3, rng.derive('yields'))),
                ...named(Array(rng.int(2, 3)).fill(rng.pick(GUARDIAN_MATERIALS)))];
        case 'mini_dungeon':
            return [...chest('hoard:0'), ...chest('hoard:1')];
        case 'event':
            if (site.event === 'traveller') {
                const token = rollFloorItem({ rng: rng.derive('thanks'), catalog: items, difficulty: site.danger });
                return token ? [token] : [];
            }
            return chest('cache');
    }
};

/** Items into the store, and counted for the log. */
const stow = (base: Base, found: Item[]): { base: Base; counted: Array<{ item: Item; quantity: number }> } => {
    const counted = new Map<string, { item: Item; quantity: number }>();
    found.forEach(item => {
        const had = counted.get(item.id);
        counted.set(item.id, { item, quantity: (had?.quantity ?? 0) + 1 });
    });
    let out = base;
    counted.forEach(one => { out = storeItems(out, one.item.id, one.quantity); });
    return { base: out, counted: [...counted.values()] };
};

export interface DenOpening {
    site: DenSite;
    /** Its creatures, and where each is put. Empty for an event. */
    creatures: Array<{ monster: Character; at: Position }>;
    /** What went straight into the store: an event's. */
    found: Array<{ item: Item; quantity: number }>;
    /** Somebody freed, who would join the party. */
    traveller: Character | null;
}

/**
 * Open every hidden den that a tile just cleared reaches. Its ground is cleared and the base
 * grows into it; a den with creatures is held, and an event is settled on the spot.
 */
export const openDens = (options: {
    base: Base;
    depth: number;
    /** The tile just cleared. */
    position: Position;
    items: Item[];
    /** The party's level, for a traveller who joins. */
    level?: number;
    /** Day or night on the surface, for what wakes in a den opened then. */
    hour?: 'day' | 'night';
}): { base: Base; opened: DenOpening[] } => {
    const { depth, position, items, level = 1, hour } = options;
    let base = options.base;
    const opened: DenOpening[] = [];

    densReachedFrom(base, depth, position).forEach(site => {
        site.tiles.forEach(at => {
            base = absorbAt(setTile(base, depth, at, { state: 'cleared' }), depth, at);
        });
        const rng = createRng(base.seed).derive(`den:${site.id}`);

        if (site.type === 'event') {
            const stowed = stow(base, denReward(site, items, rng.derive('reward')));
            base = { ...stowed.base, dens: { ...(stowed.base.dens ?? {}), [site.id]: { type: site.type, state: 'cleared', monsters: [] } } };
            opened.push({
                site, creatures: [], found: stowed.counted,
                traveller: site.event === 'traveller' ? createCompanion(rng.derive('traveller'), Math.max(1, level)) : null
            });
            return;
        }

        const creatures = creaturesOf(base, site, rng.derive('creatures'), depth === 0 ? hour : undefined);
        const places = placesFor(site, creatures, position);
        base = { ...base, dens: { ...(base.dens ?? {}), [site.id]: { type: site.type, state: 'held', monsters: creatures.map(one => one.monster.id) } } };
        opened.push({ site, creatures: creatures.map(({ monster }, at) => ({ monster, at: places[at] })), found: [], traveller: null });
    });

    return { base, opened };
};

/**
 * Settle every held den on a layer whose creatures are all gone from it: it is cleared, its
 * ground is the base's, and what it held goes into the store. `standing` is the character ids
 * of every hostile still on its feet on that layer's map.
 */
export const settleDens = (options: {
    base: Base;
    depth: number;
    standing: Set<string>;
    items: Item[];
}): { base: Base; settled: Array<{ site: DenSite; found: Array<{ item: Item; quantity: number }> }> } => {
    const { depth, standing, items } = options;
    let base = options.base;
    const settled: Array<{ site: DenSite; found: Array<{ item: Item; quantity: number }> }> = [];

    Object.entries(base.dens ?? {}).forEach(([id, den]) => {
        if (den.state !== 'held' || !id.startsWith(`${depth}:`)) return;
        if (den.monsters.some(one => standing.has(one))) return;
        const { x: cx, y: cy } = parseKey(id.slice(id.indexOf(':') + 1));
        const site = baseDenSite(base, depth, cx, cy);
        const stowed = site ? stow(base, denReward(site, items, createRng(base.seed).derive(`den:${id}`).derive('reward'))) : { base, counted: [] };
        base = { ...stowed.base, dens: { ...(stowed.base.dens ?? {}), [id]: { ...den, state: 'cleared' } } };
        if (site) settled.push({ site, found: stowed.counted });
    });

    return { base, settled };
};

/** How a den is named in the log: *a wolf den*, *a goblin lair*. */
export const denName = (site: DenSite, creatures: Character[] = []): string => {
    const type = DEN_TYPES[site.type];
    const who = creatures[0]?.race?.name ?? creatures[0]?.name;
    if (site.type === 'event') return site.event === 'traveller' ? 'a traveler caught fast' : 'a hidden cache';
    if (site.type === 'guardian') return who ? `ground ${withArticle(who)} guards` : 'a guardian\'s ground';
    return who ? `${withArticle(who.toLowerCase())} ${type.name}` : `${withArticle(type.name)}`;
};

/** A list of goods for the log: *2 × Timber, Raw Hide*. */
export const listFound = (found: Array<{ item: Item; quantity: number }>): string =>
    found.map(one => (one.quantity > 1 ? `${one.quantity} × ${one.item.name}` : one.item.name)).join(', ');

/** The tiles of a den, by key, for a caller that wants to ask quickly. */
export const denTileKeys = (site: DenSite): Set<string> => new Set(site.tiles.map(tileKey));
