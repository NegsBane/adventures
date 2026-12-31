/**
 * Worker catch-up — the plan's *How work advances*.
 *
 * ## Time is the calendar
 *
 * A base remembers the day its workers were last worked out to (`Base.workedDay`). Whenever the
 * calendar has moved on since, the days between are worked out here, all at once: on load, and
 * as days pass anywhere, so a base is always up to date by the time the party walks in. Nothing
 * moves on the map while the party is away: the workers are worked out from the calendar, never
 * played, and nothing on the base's map stirs until the party is back.
 *
 * ## Builders
 *
 * Builders finish the tiles the party has **started** or **planned** as ghosts (`Blueprints.ts`):
 * any tile with a plan on it and not yet built (`BaseTile.plan`), in the build queue's order. They never open new ground and never reveal a den: there is no work for them
 * but a tile the party has already planted on cleared ground.
 *
 * - **How much:** each puts in `BUILDER_ACTIONS_PER_DAY` actions of work a day, at the pace the
 *   party's own actions go for them (`Construction.buildWorkPerAction`), so the skill the tile
 *   uses speeds them up.
 * - **Together:** every Builder works the same tile, the best counting in full and each after
 *   less (`Roles.stacked`).
 * - **From the store only:** a Builder has no pack to draw on. A tile short of materials, or too
 *   far from its station, is passed over for the next.
 * - **Stopping:** when no started tile can go on, they stop, and the base says why (`workNote`).
 *
 * ## Repairs first
 *
 * Tiles raiders broke (`Breaking.ts`) are mended before anything is built: at the front of the
 * Builders' work, each a quarter of the tile's materials and work (`Breaking.repairChoice`).
 *
 * ## Healers
 *
 * A day with a Healer working, and everybody stationed here is whole (`Departure.tend`).
 *
 * ## Production
 *
 * The base's production tiles make their goods into the store over the same days
 * (`Production.produce`), after the Builders have had what they need of it.
 *
 * ## Raids
 *
 * Each day is rolled for a raid (`Raids.rollRaids`), and one that comes up is announced. While
 * raiders hold ground at the base (a raid under way or left over), the Builders and the
 * production tiles stop (`Raids.workPaused`); role bonuses carry on, so the Healers still tend.
 *
 * ## Couriers
 *
 * The base's Couriers make their trips along its routes over the same days (`Couriers.ts`). What
 * they carry leaves this store here, and is handed back by base (`CatchUpReport.deliveries`) for
 * the caller to put into the far bases' stores.
 *
 * ## No cap on absence
 *
 * The days are worked in batches of `CATCH_UP_BATCH_DAYS`, however many there are, and the work
 * stops early once there is nothing left to do, so a base left for years catches up as quickly
 * as one left for a week.
 *
 * Pure.
 */

import { withArticle } from '../../../shared/utils/Words';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Base } from '../types/Base';
import { MaterialChoice, TileRecipe, materialChoice, tileRecipe } from '../data/TileRecipes';
import { BASE_CHUNK_SIZE, layersOf, parseKey, setTile, storedTile } from './BaseTiles';
import { buildRefusal, buildWorkPerAction, finishBuild, materialShortfall, digRefusal, takeMaterials } from './Construction';
import { stationShortfall } from './Stations';
import { WORK } from './Work';
import { stacked, staffOf } from './Roles';
import { tend } from './Departure';
import { produce, countsSaid } from './Production';
import { settleRefills } from './Hazards';
import { brokenTiles, repairChoice, repairTile, repairWork } from './Breaking';
import { runCouriers, goodsSaid } from './Couriers';
import { runShipping } from './Shipping';
import { tendAnimals } from './Animals';
import { recordPrestige } from './Prestige';
import { moraleOf, mendByMorale } from './Morale';
import { seasonForDay } from '../../world/types/Weather';
import { updateSpecializations } from './Specializations';
import { PAUSED_NOTE, announcement, rollRaids, workPaused } from './Raids';
import { BaseRaid } from '../types/Base';
import { FactionId } from '../../factions/types/Faction';

/** Actions of work a Builder puts in a day. A placeholder for balancing. */
export const BUILDER_ACTIONS_PER_DAY = 8;

/** Days worked out at a time. */
export const CATCH_UP_BATCH_DAYS = 30;

/** Said when the Builders have nothing started to finish. */
export const NOTHING_TO_BUILD = 'The builders have nothing to finish. Start a tile and they will carry it on.';

/** A tile the party has started building and not finished. */
export interface StartedBuild {
    depth: number;
    position: Position;
    recipe: TileRecipe;
    choice: MaterialChoice;
    progress: number;
    needed: number;
    /** What is planned on top of it once it is built (`BaseTile.plan.next`). */
    next?: { recipe: string; variant: string };
    /** A broken tile to mend rather than a tile to build: `choice` is then the repair's materials. */
    repair?: boolean;
}

/** A planned tile's place in the build queue: `"depth:x,y"`. */
export const planKey = (depth: number, position: Position): string => `${depth}:${position.x},${position.y}`;

/**
 * Every tile planned or started and not finished, in the order the Builders work them: the build
 * queue's order (`Base.queue`, `Blueprints.ts`), then anything not in it, top layer first, top to
 * bottom, left to right.
 */
export const startedBuilds = (base: Base): StartedBuild[] => {
    /* Broken tiles first: mended before anything new (`Breaking.ts`). */
    const repairs: StartedBuild[] = brokenTiles(base).map(one => ({
        depth: one.depth, position: one.position, recipe: one.recipe, choice: repairChoice(one.choice),
        progress: one.progress, needed: repairWork(one.recipe), repair: true
    }));
    return [...repairs, ...plannedBuilds(base)];
};

/** Tiles planned or started, in the build queue's order. */
const plannedBuilds = (base: Base): StartedBuild[] => {
    const queue = new Map((base.queue ?? []).map((key, index) => [key, index]));
    const placeOf = (one: StartedBuild) => queue.get(planKey(one.depth, one.position)) ?? Infinity;
    return layersOf(base).flatMap(layer => Object.entries(layer.chunks).flatMap(([key, chunk]) => {
        const { x: cx, y: cy } = parseKey(key);
        return Object.entries(chunk.tiles ?? {}).flatMap(([at, tile]) => {
            /* A finished tile has no plan left on it (`Construction.finishBuild`). */
            if (!tile.plan) return [];
            const recipe = tileRecipe(tile.plan.recipe);
            const choice = recipe ? materialChoice(recipe, tile.plan.variant) : undefined;
            if (!recipe || !choice) return [];
            const local = parseKey(at);
            return [{
                depth: layer.depth,
                position: { x: cx * BASE_CHUNK_SIZE + local.x, y: cy * BASE_CHUNK_SIZE + local.y },
                recipe,
                choice,
                progress: tile.progress ?? 0,
                needed: WORK[recipe.work],
                ...(tile.plan.next ? { next: tile.plan.next } : {})
            }];
        });
    })).sort((a, b) => (placeOf(a) - placeOf(b) || 0) || a.depth - b.depth || a.position.y - b.position.y || a.position.x - b.position.x);
};

/** How much work a day the Builders put into a tile of this material, together. */
export const buildersPerDay = (builders: Character[], choice: MaterialChoice, base: Base): number =>
    stacked(builders.map(who => BUILDER_ACTIONS_PER_DAY * buildWorkPerAction(who, choice, base)));

/** Why the Builders cannot carry a started tile on, or `null` if they can. */
export const startedRefusal = (base: Base, job: StartedBuild, items: Item[], occupied?: Set<string>): string | null => {
    /* A repair asks only for its materials: the tile is already there. */
    if (job.repair) {
        const short = materialShortfall(job.choice, { base, members: [], items });
        return short.length > 0 ? `The builders are waiting for ${short.join(', ')} in the store, to mend ${withArticle(job.choice.name.toLowerCase())}.` : null;
    }
    const ground = buildRefusal({ base, depth: job.depth, position: job.position, choice: job.choice, recipe: job.recipe, occupied });
    if (ground) return ground;
    /* A way down: a pickaxe as good as the depth asks, in the store — a Builder has no pack. */
    const dig = digRefusal(job.recipe, job.depth, { base, members: [], items });
    if (dig) return `The builders cannot dig on: ${dig.charAt(0).toLowerCase()}${dig.slice(1)}`;
    const short = materialShortfall(job.choice, { base, members: [], items });
    if (short.length > 0) return `The builders are waiting for ${short.join(', ')} in the store, for ${withArticle(job.choice.name.toLowerCase())}.`;
    return stationShortfall(base, job.depth, job.position, job.choice);
};

export interface CatchUpReport {
    days: number;
    /** What the Builders finished, by name, in order. */
    built: string[];
    /** What the Builders mended, by name, in order (`Breaking.ts`). */
    repaired: string[];
    /** Why the Builders stopped, if they did. */
    stalled: string | null;
    /** Who the Healers tended. */
    tended: string[];
    /** What the production tiles made, by name, and the trade loads, by tag. */
    made: Map<string, number>;
    loads: Map<string, number>;
    /** Tiles where floodwater drained or lava cooled (`Hazards.settleRefills`). */
    settled: number;
    /** A raid announced over these days, if one was (`Raids.rollRaids`). */
    announced: BaseRaid | null;
    /** Whether a Watch keeps a watchtower here, and so what the warning can say (`Raids.announcement`). */
    watched: boolean;
    /** What the Couriers carried to each base, by base id: item ids and counts (`Couriers.ts`). */
    deliveries: Map<string, Record<string, number>>;
    /** What the ships carried, the same way (`Shipping.ts`). */
    shipped?: Map<string, Record<string, number>>;
    /** Whether the work stood still: raiders held ground at the base. */
    paused: boolean;
}

/**
 * The base's workers, from the day it was last worked out to `today`. Hands back the base, anybody
 * changed (the stationed, tended), and what happened — `null` if no day has passed.
 */
export const catchUp = (options: {
    base: Base;
    today: number;
    people: Map<string, Character>;
    items: Item[];
    /** Cells somebody is standing on, by `"x,y"`, when the party is at this base. */
    occupied?: Set<string>;
    /** The run's random encounters are off: no raid is rolled. */
    encountersOff?: boolean;
    /** The faction that would raid it, if the party is Hostile with the region's holder (`Raids.raidingFaction`). */
    raider?: FactionId | null;
    /** Every base the party has, for where its Couriers' routes go (`Couriers.ts`). */
    bases?: Base[];
}): { base: Base; changed: Character[]; report: CatchUpReport | null } => {
    const { people, items, occupied } = options;
    const from = Math.floor(options.base.workedDay ?? options.base.foundedDay);
    const to = Math.floor(options.today);
    const days = to - from;
    if (days <= 0) return { base: options.base, changed: [], report: null };

    let base = options.base;
    const built: string[] = [];
    const repaired: string[] = [];
    let stalled: string | null = null;

    /* Raiders on the base's ground stop the work; nothing else does. */
    const paused = workPaused(base);
    const builders = paused ? [] : staffOf(base, 'builder', people);
    if (builders.length > 0) {
        let left = days;
        batches: while (left > 0) {
            let budget = Math.min(CATCH_UP_BATCH_DAYS, left);
            left -= budget;
            while (budget > 1e-9) {
                let job: StartedBuild | null = null;
                let why: string | null = null;
                for (const one of startedBuilds(base)) {
                    const refused = startedRefusal(base, one, items, occupied);
                    if (!refused) { job = one; break; }
                    why = why ?? refused;
                }
                if (!job) {
                    stalled = why ?? NOTHING_TO_BUILD;
                    break batches;
                }
                const rate = buildersPerDay(builders, job.choice, base);
                const daysToFinish = (job.needed - job.progress) / rate;
                if (daysToFinish <= budget) {
                    if (job.repair) {
                        base = repairTile(takeMaterials(job.choice, { base, members: [], items }).base, job.depth, job.position);
                        repaired.push(job.choice.name);
                    } else {
                        base = finishBuild({ base, members: [], items, depth: job.depth, position: job.position, recipe: job.recipe, choice: job.choice }).base;
                        built.push(job.choice.name);
                    }
                    budget -= daysToFinish;
                } else {
                    const tile = storedTile(layersOf(base).find(layer => layer.depth === job!.depth)!, job.position)!;
                    base = setTile(base, job.depth, job.position, { ...tile, progress: job.progress + rate * budget });
                    budget = 0;
                }
            }
        }
        /* Still nothing to do at the end of the days: say so, so the base can show it. */
        if (!stalled) {
            const next = startedBuilds(base).map(one => startedRefusal(base, one, items, occupied));
            if (next.length === 0) stalled = NOTHING_TO_BUILD;
            else if (next.every(one => one !== null)) stalled = next[0];
        }
    }

    /*
     * Each member's morale, from what the base has for them (`Morale.ts`), and the hurt mending
     * a little by it. Worked out before the tending, so a Healer's work counts the day after.
     */
    const season = seasonForDay(to);
    const withMorale: Base = {
        ...base,
        stationed: (base.stationed ?? []).map(station => {
            const report = moraleOf({ base, station, who: people.get(station.characterId), people, items, season, day: to });
            return { ...station, morale: report.morale, moraleNotes: report.notes };
        })
    };
    base = withMorale;

    /* The Healers tend everybody stationed here, themselves too. */
    const tended = staffOf(base, 'healer', people).length > 0
        ? tend((base.stationed ?? []).map(one => people.get(one.characterId)).filter((who): who is Character => who !== undefined))
        : [];
    /* With no Healer working, the hurt mend a little by their morale (`Morale.ts`); with one, the Healers tend. */
    const hasHealer = staffOf(base, 'healer', people).length > 0;
    const mended: Character[] = [];
    withMorale.stationed?.forEach(station => {
        const who = people.get(station.characterId);
        if (!who || hasHealer || tended.some(one => one.id === who.id)) return;
        const better = mendByMorale(who, station.morale, days);
        if (better !== who) { people.set(who.id, better); mended.push(better); }
    });

    /* And the production tiles, over the same days. */
    const produced = paused
        ? { base, made: new Map<string, number>(), loads: new Map<string, number>() }
        : produce({ base, from, to, people, items });

    /* And the animals give what they give, tended by the Farmhands (`Animals.ts`). */
    const tended2 = paused
        ? { base: produced.base, made: new Map<string, number>(), note: null }
        : tendAnimals({ base: produced.base, from, to, people, items });
    tended2.made.forEach((count, name) => produced.made.set(name, (produced.made.get(name) ?? 0) + count));

    /* And the Couriers make their trips, unless raiders stopped the work. */
    const carried = paused
        ? { base: tended2.base, deliveries: new Map<string, Record<string, number>>(), trips: 0 }
        : runCouriers({ base: tended2.base, bases: options.bases ?? [], from, to, people, items });

    /* And the ships make their voyages (`Shipping.ts`). */
    const sailed = paused
        ? { base: carried.base, deliveries: new Map<string, Record<string, number>>(), voyages: 0 }
        : runShipping({ base: carried.base, bases: options.bases ?? [], from, to, items });

    /* And floodwater drains, and lava cools, in time (`Hazards.ts`). */
    const settled = settleRefills(sailed.base, to);

    /* And each day is rolled for a raid. */
    const rolled = rollRaids({ base: settled.base, from, to, encountersOff: options.encountersOff, faction: options.raider ?? null });

    return {
        /* And the best prestige it has reached kept, so its level never falls (`Prestige.ts`). */
        /* And what it has earned by building: its specializations (`Specializations.ts`). */
        base: updateSpecializations(recordPrestige({ ...rolled.base, workedDay: to, workNote: paused ? PAUSED_NOTE : builders.length > 0 ? stalled : null })),
        changed: [...mended.filter(one => !tended.some(other => other.id === one.id)), ...tended],
        report: {
            days, built, repaired, stalled: builders.length > 0 ? stalled : null, tended: tended.map(one => one.name),
            made: produced.made, loads: produced.loads, settled: settled.changed,
            announced: rolled.announced, paused,
            watched: staffOf(rolled.base, 'watch', people).length > 0,
            deliveries: carried.deliveries,
            shipped: sailed.deliveries
        }
    };
};

/** What a report says, as log lines: what was finished, and why the Builders stopped. */
export const reportLines = (base: Base, report: CatchUpReport, items: Item[] = [], bases: Base[] = []): string[] => {
    const lines: string[] = [];
    report.deliveries.forEach((counts, toId) => {
        lines.push(`The couriers of ${base.name} carry ${goodsSaid(counts, items)} to ${bases.find(one => one.id === toId)?.name ?? 'another base'}.`);
    });
    report.shipped?.forEach((counts, toId) => {
        lines.push(`Ships from ${base.name} carry ${goodsSaid(counts, items)} to ${bases.find(one => one.id === toId)?.name ?? 'another base'}.`);
    });
    if (report.built.length > 0) {
        const counts = new Map<string, number>();
        report.built.forEach(name => counts.set(name, (counts.get(name) ?? 0) + 1));
        const said = [...counts].map(([name, count]) => (count === 1 ? name.toLowerCase() : `${name.toLowerCase()} ×${count}`));
        lines.push(`The builders at ${base.name} finish ${said.join(', ')}.`);
    }
    if (report.repaired.length > 0) {
        lines.push(`The builders at ${base.name} mend ${report.repaired.map(name => name.toLowerCase()).join(', ')}.`);
    }
    if (report.tended.length > 0) lines.push(`The healers at ${base.name} tend ${report.tended.join(', ')}.`);
    if (report.made.size > 0 || report.loads.size > 0) {
        lines.push(`The workers at ${base.name} bring in ${countsSaid(report.made, report.loads)}.`);
    }
    if (report.announced) lines.push(announcement(base, report.announced, report.watched));
    return lines;
};
