/**
 * Construction: building a tile on a base's ground from a tile recipe, and taking one down.
 *
 * ## Where the materials come from
 *
 * A tile recipe consumes catalogue materials directly, and at a base it draws on everything the
 * party could lay hands on: the **base's store first**, then each member's pack in marching
 * order. The store comes first so a party that has brought its goods home does not have to
 * unpack to build with them. Equipment is never touched.
 *
 * ## Where it can go
 *
 * On **cleared** ground with nothing built on it — not on uncleared or hidden ground, not on a
 * built or broken tile, not on the camp's fire, chest, bedroll or way out, and not where
 * somebody is standing. A tile that needs a **foundation** goes only over one of the floors it
 * names, and is built over it (`MaterialChoice.foundation`). Any other goes over a **laid floor**
 * or road as well, which stays under it — all but what is dug into the earth
 * (`TileRecipes.standsOnFloor`).
 *
 * A floor or a road goes over another kind of either, and replaces it: what the old one gives back
 * goes into the store, as when it is taken down. It goes under furniture that stands there already,
 * too, so that a room can be floored without being emptied first (`layingRefusal`).
 *
 * ## Work, and skill without a roll
 *
 * A tile takes its recipe's work (`Work.ts`), put in an action at a time by the party standing
 * beside it, as clearing is. The member best at the material's skill sets the pace — one work an
 * action, and one more for every ten levels — and there is no roll: skill changes the speed
 * only. Progress is kept on the tile, so walking away pauses the job. The materials are checked
 * when the job starts and used up when it is finished.
 *
 * ## Taking it down
 *
 * Taking a tile down gives back half of what it used, rounded down — all of it for decor — into
 * the base's store, and the floor it stood on comes back. The camp cannot be taken down.
 *
 * Pure: the base and every member changed come back as new copies, for the caller to save.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { Position, CELL_TYPES } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { removeFromInventory } from '../../character-builder/utils/EquipmentManager';
import { Base, BaseTile } from '../types/Base';
import { MaterialChoice, TileCategory, TileRecipe, isLaid, standsOnFloor, tileRecipe, materialChoice } from '../data/TileRecipes';
import { isCleared, layerOf, parseKey, setTile, startingLayout, storedTile, tileKey } from './BaseTiles';
import { hasPurpose, SMITHY_WORK } from './Buildings';
import { masterSpeed, MASTER_TIER, MASTER_LEVEL } from './Stations';
import { stationShortfall } from './Stations';
import { heldDenAt } from './Dens';
import { generatedTileAt } from '../data/BaseMap';
import { toolShortfall } from '../data/Tools';
import { digTier, layerName, openLayerBelow, isWayBetween } from './Layers';
import { goodsOf, storeItems, takeItems } from './Goods';
import { WORK, WORK_PER_ACTION, putWork, workedBy } from './Work';
import { SKILL_LEVELS_PER_WORK } from './Clearing';
import { portSite } from './Shipping';
import { sowingRefusal } from './Farming';
import { leveled, levelRefusal } from './Levels';
import { BASE_LEVELS, OUTPOST, levelOf } from './Prestige';
import { costOf } from './Specializations';
import { decorDef, BANNER_STANDING } from '../data/Decor';

/** The share of its materials a tile gives back when taken down. Decor gives back all of it. */
export const REFUND_SHARE = 0.5;

export interface MaterialSource {
    base: Base;
    members: Character[];
    items: Item[];
}

/** How many of a material, by name, the store and the packs hold between them. */
export const materialOnHand = (name: string, source: MaterialSource): number => {
    const ids = new Set(source.items.filter(item => item.name === name).map(item => item.id));
    const stored = Object.entries(goodsOf(source.base).items)
        .filter(([id]) => ids.has(id)).reduce((sum, [, count]) => sum + count, 0);
    const carried = source.members.reduce((sum, member) => sum + (member.inventory?.items ?? [])
        .filter(entry => ids.has(entry.itemId)).reduce((one, entry) => one + Math.max(0, entry.quantity), 0), 0);
    return stored + carried;
};

/** What is still missing for this choice, as lines like *2 more Timber*. Empty when all is to hand. */
export const materialShortfall = (choice: MaterialChoice, source: MaterialSource): string[] =>
    /* What it costs here: a Forge town takes less metal (`Specializations.costOf`). */
    costOf(source.base, choice).flatMap(({ item, count }) => {
        const short = count - materialOnHand(item, source);
        return short > 0 ? [`${short} more ${item}`] : [];
    });

/**
 * Take what a choice consumes: from the store first, then from packs in marching order.
 * Assumes it is all to hand (`materialShortfall`). Returns the base and every member changed.
 */
export const takeMaterials = (choice: MaterialChoice, source: MaterialSource): { base: Base; changed: Character[] } => {
    let base = source.base;
    const working = new Map(source.members.map(member => [member.id, member]));
    const touched = new Set<string>();

    costOf(source.base, choice).forEach(({ item: name, count }) => {
        let left = count;
        const ids = source.items.filter(item => item.name === name).map(item => item.id);

        for (const id of ids) {
            if (left <= 0) break;
            const out = takeItems(base, id, left);
            base = out.base;
            left -= out.taken;
        }
        for (const member of source.members) {
            if (left <= 0) break;
            for (const id of ids) {
                if (left <= 0) break;
                const holder = working.get(member.id)!;
                const has = holder.inventory.items.filter(entry => entry.itemId === id)
                    .reduce((sum, entry) => sum + entry.quantity, 0);
                const from = Math.min(left, has);
                if (from <= 0) continue;
                working.set(member.id, removeFromInventory(holder, id, from));
                touched.add(member.id);
                left -= from;
            }
        }
    });

    return { base, changed: [...touched].map(id => working.get(id)!) };
};

/** The camp's own cells, which nothing is built over and nothing takes down. */
const CAMP = (() => {
    const layout = startingLayout();
    return new Set([layout.campfire, layout.chest, layout.bedroll, layout.exit].map(tileKey));
})();

/** The foundation floors a choice needs, said as a sentence: *a gravel, flagstone or cobbled floor*. */
const footingWords = (choice: MaterialChoice): string => {
    const names = (choice.foundation ?? []).map(cell => CELL_TYPES[cell]?.name.toLowerCase() ?? cell);
    return names.length <= 1 ? names[0] ?? 'a floor' : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
};

/** The tiles a recipe covers when placed here: east from where it is placed. */
export const footprintOf = (recipe: TileRecipe | undefined, position: Position): Position[] =>
    Array.from({ length: Math.max(1, recipe?.width ?? 1) }, (_, i) => ({ x: position.x + i, y: position.y }));

/** Not floored under while they stand: a floor laid along a room would run on under its walls, and cost for it. */
const KEEPS_ITS_GROUND: TileCategory[] = ['walls', 'doors', 'fences'];

/**
 * Why a floor or a road cannot be laid over what is built on a tile, or `null`: it takes the place
 * of another kind of floor, and goes under furniture and the like, but not under what is dug into
 * the ground, a wall, or what needs the foundation it has.
 */
const layingRefusal = (stored: BaseTile, recipe: TileRecipe, choice: MaterialChoice | undefined): string | null => {
    const there = tileRecipe(stored.recipe ?? '');
    const has = there ? materialChoice(there, stored.variant ?? '') : undefined;
    const floor = isLaid(there) ? stored : stored.under;
    if (choice && floor?.recipe === recipe.id && floor.variant === choice.id) return `There is ${aChoice(choice.name)} there already.`;
    if (isLaid(there)) return null;
    if (!there || !has || !standsOnFloor(there) || there.digs || KEEPS_ITS_GROUND.includes(there.category)) return 'Something is built there already.';
    if (stored.state === 'broken') return 'What stands there is broken. Mend it first.';
    if (has.foundation) return `The ${has.name.toLowerCase()} needs the ground it stands on as it is.`;
    return null;
};

/** Why this tile cannot be built here, or `null` if it can. */
export const buildRefusal = (options: {
    base: Base;
    depth: number;
    position: Position;
    /** What is to be built; without one, only the ground is asked about. */
    choice?: MaterialChoice;
    /** The recipe, for one wider than a tile: every tile it covers is asked about. */
    recipe?: TileRecipe;
    /** Cells somebody is standing on, by `"x,y"`. */
    occupied?: Set<string>;
}): string | null => {
    const tiles = footprintOf(options.recipe, options.position);
    if (tiles.length > 1) {
        for (const at of tiles) {
            const one = buildRefusal({ ...options, recipe: { ...options.recipe!, width: 1 }, position: at });
            if (one) return `${capital(withArticle(options.recipe!.name.toLowerCase()))} takes ${tiles.length} tiles side by side. ${one}`;
        }
        return null;
    }
    const { base, depth, position, choice, occupied } = options;
    const layer = layerOf(base, depth);
    /* A bridge goes out over a river's water, which is never cleared, and only there; a pier over the sea's. */
    if (options.recipe?.ground === 'river' || options.recipe?.ground === 'sea') {
        const over = options.recipe.ground === 'river' ? 'river_water' : 'open_water';
        if (!layer || isCleared(layer, position) || generatedTileAt(base, depth, position).kind !== over) {
            return `${capital(withArticle(options.recipe.name.toLowerCase()))} goes over ${over === 'river_water' ? "a river's" : "the sea's open"} water.`;
        }
        if (occupied?.has(tileKey(position))) return 'Somebody is standing there.';
        return null;
    }
    if (!layer || !isCleared(layer, position)) return 'Only cleared ground can be built on.';
    if (depth === 0 && CAMP.has(tileKey(position))) return 'The camp stands there.';
    if (occupied?.has(tileKey(position))) return 'Somebody is standing there.';
    /* A den's ground is the base's only once nothing in it still stands (`Dens.ts`). */
    if (heldDenAt(base, depth, position)) return 'Whatever lives in the den still holds this ground.';

    /* A master station wants a Stronghold (`Stations.ts`). */
    if ((options.choice?.stationTier ?? 0) >= MASTER_TIER && levelOf(base).level < MASTER_LEVEL) {
        const wants = BASE_LEVELS[MASTER_LEVEL - 1];
        return `${capital(withArticle(options.choice!.name.toLowerCase()))} wants ${withArticle(wants.name)} (level ${wants.level}, ${wants.at} prestige): ${base.name} is ${withArticle(levelOf(base).name)}.`;
    }
    /* A base waypoint wants an Outpost (`Prestige.ts`). */
    if (options.recipe?.id === 'base_waypoint' && levelOf(base).level < OUTPOST) {
        const next = BASE_LEVELS[OUTPOST - 1];
        return `A base waypoint wants an ${next.name} (level ${next.level}, ${next.at} prestige): ${base.name} is ${withArticle(levelOf(base).name)}.`;
    }
    /* A field goes only where its crop grows (`Farming.sowingRefusal`). */
    if (options.recipe) {
        const sowing = sowingRefusal(base, depth, position, options.recipe.id);
        if (sowing) return sowing;
    }
    /* A mine goes where an ore vein was; a fishing pier beside open water. */
    if (options.recipe?.ground === 'ore' && !isOreGround(base, depth, position)) {
        return `${capital(withArticle(options.recipe.name.toLowerCase()))} goes where an ore vein was cleared.`;
    }
    if (options.recipe?.ground === 'water' && !besideWater(base, depth, position)) {
        return `${capital(withArticle(options.recipe.name.toLowerCase()))} goes beside open water.`;
    }
    /* A building stands level, and stairs want something to climb (`Levels.ts`). */
    const uneven = levelRefusal(base, depth, position, options.recipe);
    if (uneven) return uneven;
    /* A dock is a port, and a port wants a coast or a river (`Shipping.portSite`). */
    if (options.recipe?.id === 'dock' && !portSite(base)) {
        return `A dock wants a coast or a river: ${base.name} stands by neither.`;
    }

    const stored = storedTile(layer, position);
    const footing = choice?.foundation;
    if (stored?.built) {
        const there = tileRecipe(stored.recipe ?? '');
        if (options.recipe && isLaid(options.recipe)) return layingRefusal(stored, options.recipe, choice);
        const over = footing && !stored.under && footing.includes(stored.built as never);
        if (over) return null;
        /* A floor is laid there, but not the one it has to stand on: which one it wants is said. */
        const laid = isLaid(there) && !stored.under;
        if (footing && choice && laid) return `${capital(withArticle(choice.name.toLowerCase()))} has to stand on ${footingWords(choice)}.`;
        /* Decor goes over any built floor or road, rails and bridges too, and keeps it under it (`data/Decor.ts`). */
        if (options.recipe?.decor && !stored.under && ['floors', 'roads'].includes(there?.category ?? '')) return null;
        if (!laid || !options.recipe) return 'Something is built there already.';
        if (!standsOnFloor(options.recipe)) {
            const floor = materialChoice(there!, stored.variant ?? '')?.name.toLowerCase() ?? 'floor';
            return options.recipe.category === 'roads' ? 'Something is built there already.'
                : `${sentenceCase(aChoice(options.recipe.name))} wants bare ground. Take the ${floor} up first.`;
        }
        return null;
    }
    if (footing && choice) return `${capital(withArticle(choice.name.toLowerCase()))} has to stand on ${footingWords(choice)}.`;
    return null;
};

/**
 * Why a decor tile cannot be set up here yet, or `null` (`data/Decor.ts`): the base level it
 * wants, a faction's banner the standing with that faction, a trophy a raid won or a guardian's
 * den cleared.
 */
export const decorRefusal = (base: Base, recipe: TileRecipe, standings: Record<string, number> = {}, known: string[] = []): string | null => {
    const def = decorDef(recipe.id);
    if (!def) return null;
    if (def.fromTrader && !known.includes(def.id)) return `${capital(withArticle(def.name.toLowerCase()))}'s making is bought from a specialist merchant, who comes to a Holdfast with a specialization.`;
    if (def.level && levelOf(base).level < def.level) {
        const wants = BASE_LEVELS[def.level - 1];
        return `${capital(withArticle(def.name.toLowerCase()))} wants ${/^[aeiou]/i.test(wants.name) ? 'an' : 'a'} ${wants.name} (level ${wants.level}, ${wants.at} prestige): ${base.name} is ${withArticle(levelOf(base).name)}.`;
    }
    if (def.faction && (standings[def.faction] ?? 0) < BANNER_STANDING) {
        return `The ${def.name} is for a party in good standing with the ${def.faction.charAt(0).toUpperCase()}${def.faction.slice(1)}.`;
    }
    if (def.trophy && !(base.raidsWon ?? 0) && !Object.values(base.dens ?? {}).some(one => one.type === 'guardian' && one.state === 'cleared')) {
        return 'A trophy is set up from a raid won here, or a guardian\'s den cleared.';
    }
    return null;
};

/**
 * Why a way down cannot be dug from this layer with what is to hand — a pickaxe as good as the
 * depth asks, from the store or a pack — or `null` if it can, or if this is no way down.
 */
export const digRefusal = (recipe: TileRecipe, depth: number, source: MaterialSource): string | null => {
    /* A tool the work takes, any tier: a hoe to till, a shovel to dig a channel (`TileRecipe.tool`). */
    if (recipe.tool) {
        const short = toolShortfall(recipe.tool, 1, { members: source.members, items: source.items, stored: source.base.goods?.items });
        if (short) return `${recipe.name} takes ${short}.`;
    }
    if (!recipe.digs) return null;
    /* A crude pickaxe clears ground but cannot dig a way down (`items/utils/Wear.ts`). */
    const short = toolShortfall('pickaxe', digTier(depth), { members: source.members, items: source.items, stored: source.base.goods?.items }, { crude: false });
    return short ? `Digging down to ${layerName(depth + 1)} takes ${short}.` : null;
};

/** The ground kinds a mine can be sunk in: where an ore vein, or exposed ore, was cleared. */
export const ORE_KINDS = ['ore_vein', 'exposed_ore'];

/** Whether a tile was ore before it was cleared. */
export const isOreGround = (base: Base, depth: number, position: Position): boolean =>
    ORE_KINDS.includes(generatedTileAt(base, depth, position).kind);

/** Whether a tile has open water beside it: water still there, never cleared, one step away. */
export const besideWater = (base: Base, depth: number, position: Position): boolean => {
    const layer = layerOf(base, depth);
    if (!layer) return false;
    return [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => {
        if (dx === 0 && dy === 0) return false;
        const at = { x: position.x + dx, y: position.y + dy };
        return !isCleared(layer, at) && generatedTileAt(base, depth, at).cell === 'water';
    }));
};

/** The member who sets the pace: the best at the material's skill, among those standing. */
export const bestBuilder = (members: Character[], choice: MaterialChoice): Character | null => {
    const standing = members.filter(one => one.currentHealth > 0);
    if (standing.length === 0) return null;
    return standing.reduce((best, one) =>
        (one.skills?.[choice.skill]?.level ?? 0) > (best.skills?.[choice.skill]?.level ?? 0) ? one : best);
};

/**
 * How much work one action by this member puts into a tile of this material. No roll. A base
 * with a smithy (`Buildings.ts`) puts more into iron work.
 */
export const buildWorkPerAction = (who: Character, choice: MaterialChoice, base?: Base): number =>
    (WORK_PER_ACTION + (who.skills?.[choice.skill]?.level ?? 0) / SKILL_LEVELS_PER_WORK
    + (base && choice.skill === 'smithing' && hasPurpose(base, 'smithy') ? SMITHY_WORK : 0))
    /* Faster at a kind of station the base has a master one of (`Stations.masterSpeed`). */
    * (base ? masterSpeed(base, choice) : 1);

/** Choices named in the plural: *some pennants*, not *a pennants* (the 2026-11-13 playtest). */
const PLURAL_CHOICES = new Set(['kegs', 'pennants', 'midwinter lights', 'timber stairs', 'stone stairs']);

/** A choice's name with its article, for the log: *a stone wall*, *an iron door*, *some pennants*. */
export const aChoice = (name: string): string => {
    const lower = name.toLowerCase();
    if (PLURAL_CHOICES.has(lower)) return `some ${lower}`;
    return `${/^[aeiou]/.test(lower) ? 'an' : 'a'} ${lower}`;
};

const sentenceCase = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export type BuildStep =
    | { status: 'refused'; reason: string }
    | { status: 'working'; base: Base; builder: Character; progress: number; needed: number }
    | { status: 'built'; base: Base; builder: Character; changed: Character[]; entry: string };

/** One action of work on a tile being built, and the tile itself if that finishes it. */
export const buildStep = (options: MaterialSource & {
    depth: number;
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
    occupied?: Set<string>;
    /** Who is seen at the work, by name, where only one of the party is (`Work.workedBy`). */
    seen?: string;
}): BuildStep => {
    const { recipe, choice, depth, position } = options;
    const refusal = buildRefusal({ ...options, recipe });
    if (refusal) return { status: 'refused', reason: refusal };

    const short = materialShortfall(choice, options);
    if (short.length > 0) {
        return { status: 'refused', reason: `${capital(withArticle(choice.name.toLowerCase()))} still needs ${short.join(', ')}.` };
    }

    /* At the station it needs, near enough or in the same building. */
    const away = stationShortfall(options.base, depth, position, choice);
    if (away) return { status: 'refused', reason: away };

    /* And a way down needs a pickaxe as good as the depth asks (`Layers.digTier`). */
    const dig = digRefusal(recipe, depth, options);
    if (dig) return { status: 'refused', reason: dig };

    const builder = bestBuilder(options.members, choice);
    if (!builder) return { status: 'refused', reason: 'Nobody is standing to do the work.' };

    const layer = layerOf(options.base, depth)!;
    const stored = storedTile(layer, position);
    const same = stored?.plan?.recipe === recipe.id && stored.plan.variant === choice.id;
    const needed = WORK[recipe.work];
    const job = putWork(same ? stored?.progress : 0, buildWorkPerAction(builder, choice, options.base), needed);

    if (!job.done) {
        const underway: BaseTile = {
            ...(stored ?? {}),
            state: stored?.state ?? 'cleared',
            /* The same plan keeps whatever is to go on top of it (`BaseTile.plan.next`). */
            plan: same && stored?.plan ? stored.plan : { recipe: recipe.id, variant: choice.id },
            progress: job.progress
        };
        return { status: 'working', base: setTile(options.base, depth, position, underway), builder, progress: job.progress, needed };
    }

    const finished = finishBuild({ ...options, recipe, choice, depth, position });
    const by = workedBy(builder.name, options.seen);
    return {
        status: 'built',
        base: finished.base,
        builder,
        changed: finished.changed,
        entry: `${by.name} finishes ${aChoice(choice.name)}${by.advice}.${backSaid(finished.back)}`
    };
};

/**
 * Finish a tile: its materials used up, from the store and then the packs, and every tile it
 * covers set built, over whatever floor it stood on. The party's last action and a Builder's
 * day (`CatchUp.ts`) both end a job here. Checks nothing: the caller has.
 *
 * A floor or a road laid over another takes its place, or goes under what stands there; `back` is
 * what the old one gave back, in the store already.
 */
export const finishBuild = (options: MaterialSource & {
    depth: number;
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
}): { base: Base; changed: Character[]; back: Refund } => {
    const { recipe, choice, depth, position } = options;
    const back: Refund = [];
    const layer = layerOf(options.base, depth)!;
    const taken = takeMaterials(choice, options);
    const tiles = footprintOf(recipe, position);
    let finishedBase = taken.base;
    tiles.forEach(at => {
        const under = storedTile(layer, at);
        if (under?.built && isLaid(recipe)) {
            const stands = !isLaid(tileRecipe(under.recipe ?? ''));
            const old = stands ? under.under : under;
            const was = tileRecipe(old?.recipe ?? '');
            const made = was && old?.variant ? materialChoice(was, old.variant) : undefined;
            if (was && made) {
                const given = refundFor(was, made);
                finishedBase = intoStore(finishedBase, given, options.items);
                back.push(...given);
            }
            const laid = { built: choice.cell, variant: choice.id, recipe: recipe.id };
            const { plan: _plan, progress: _progress, ...standing } = under;
            void _plan; void _progress;
            finishedBase = setTile(finishedBase, depth, at, stands ? { ...standing, under: laid } : { state: 'built', ...laid });
            return;
        }
        const finished: BaseTile = {
            state: 'built',
            built: choice.cell,
            variant: choice.id,
            recipe: recipe.id,
            ...(tiles.length > 1 ? { anchor: tileKey(position) } : {}),
            ...(under?.built ? { under: { built: under.built, variant: under.variant, recipe: under.recipe } } : {})
        };
        finishedBase = setTile(finishedBase, depth, at, finished);
    });
    /* A way down, finished: the layer below opens (`Layers.ts`). */
    if (recipe.digs) finishedBase = openLayerBelow(finishedBase, depth, position, recipe.digs);
    /*
     * And what was planned on top of it, a ghost now: a stamped stone wall, once its gravel is
     * down (`Blueprints.ts`).
     */
    const next = storedTile(layer, position)?.plan?.next;
    if (next) {
        const done = storedTile(layerOf(finishedBase, depth)!, position)!;
        finishedBase = setTile(finishedBase, depth, position, { ...done, plan: { ...next }, progress: 0 });
    }
    /* And the ground under it dug down or filled up to what it joins (`Levels.ts`). */
    return { base: leveled(finishedBase, depth, tiles, recipe), changed: taken.changed, back };
};

/** Materials that come back, by name. */
export type Refund = Array<{ item: string; count: number }>;

/** Put what came back into the base's store. */
const intoStore = (base: Base, refund: Refund, items: Item[]): Base => refund.reduce((after, one) => {
    const item = items.find(candidate => candidate.name === one.item);
    return item ? storeItems(after, item.id, one.count) : after;
}, base);

/** What came back, for the end of a log line. Nothing, when nothing did. */
const backSaid = (refund: Refund): string => (refund.length > 0
    ? ` ${refund.map(one => `${one.count} ${one.item}`).join(', ')} go${refund.length === 1 && refund[0].count === 1 ? 'es' : ''} back into the store.`
    : '');

/** What taking a tile down gives back: half of each material, rounded down — all of it for decor. */
export const refundFor = (recipe: TileRecipe, choice: MaterialChoice): Refund => {
    const share = recipe.decor ? 1 : REFUND_SHARE;
    return choice.consumes
        .map(one => ({ item: one.item, count: Math.floor(one.count * share) }))
        .filter(one => one.count > 0);
};

export type TakeDown =
    | { ok: true; base: Base; refunded: Refund; entry: string }
    | { ok: false; reason: string };

/** Take a built tile down: part of its materials back into the store, and its floor back. */
export const takeDownTile = (options: { base: Base; depth: number; position: Position; items: Item[] }): TakeDown => {
    const { base, depth, position, items } = options;
    const layer = layerOf(base, depth);
    const stored = layer ? storedTile(layer, position) : undefined;
    if (depth === 0 && CAMP.has(tileKey(position))) return { ok: false, reason: 'The camp stays where it is.' };
    const recipe = stored?.recipe ? tileRecipe(stored.recipe) : undefined;
    const choice = recipe && stored?.variant ? materialChoice(recipe, stored.variant) : undefined;
    if (isWayBetween(stored)) return { ok: false, reason: 'The way between the layers stays: it is the only way back.' };
    if (!stored?.built || !recipe || !choice) return { ok: false, reason: 'There is nothing built there to take down.' };

    const refunded = refundFor(recipe, choice);
    const after = intoStore(base, refunded, items);

    /* Every tile of it, for a station two tiles wide. */
    const parts = stored.anchor ? footprintOf(recipe, parseKey(stored.anchor)) : [position];
    const leftOf = (at: Position): BaseTile => {
        const under = storedTile(layer!, at)?.under;
        return under
            ? { state: 'built', built: under.built, variant: under.variant, recipe: under.recipe }
            : { state: 'cleared' };
    };
    return {
        ok: true,
        base: parts.reduce((built, at) => setTile(built, depth, at, leftOf(at)), after),
        refunded,
        entry: `The ${choice.name.toLowerCase()} is taken down.${backSaid(refunded)}`
    };
};
