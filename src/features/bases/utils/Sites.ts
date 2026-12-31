/**
 * A site: one tile of a base as the party sees it before and while it works there. What it is,
 * what it would take, what it gives, how far the work is, and why it cannot be done if it cannot.
 *
 * Nothing here changes a rule. Clearing is still `Clearing.clearStep`, building
 * `Construction.buildStep`, a ghost `Blueprints.planTile`: this only asks them, ahead of time, the
 * questions they would ask, so that the answer is on screen before anybody presses a key.
 *
 * Also here, for working many tiles in one go: which of a list the party can reach now
 * (`inReach`), the tiles of one kind around a tile (`likeNearby`), and a straight row of tiles
 * from one to another (`rowBetween`).
 *
 * Pure.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { SKILLS } from '../../character-builder/types/Skills';
import { Base } from '../types/Base';
import { TileKind, tileKind } from '../data/TileKinds';
import { MaterialChoice, TileRecipe, materialChoice, tileRecipe } from '../data/TileRecipes';
import { TOOL_NAMES, makeshiftHint, toolShortfall } from '../data/Tools';
import { generatedTileAt, seenTiles } from '../data/BaseMap';
import { EIGHT_WAYS, isCleared, layerOf, storedTile, tileKey } from './BaseTiles';
import { SHUT } from './Roofs';
import type { MapGrid } from '../../game-map/utils/MapGrid';
import { bestClearer, clearingRoute, workPerAction, YIELD_SHARES } from './Clearing';
import {
    bestBuilder, buildStep, buildWorkPerAction, materialOnHand, materialShortfall, refundFor, aChoice
} from './Construction';
import { planRefusal } from './Blueprints';
import { brokenAt, repairChoice, repairWork } from './Breaking';
import { costOf } from './Specializations';
import { stationShortfall } from './Stations';
import { overlandKey, overlandTileAt } from './Overland';
import { WORK, workedBy } from './Work';

/** What the party sees of a tile it looks at. */
export interface Site {
    /** What it is: *Tree*, *Planned: stone wall*. */
    title: string;
    /** What doing it is called, on the key: *Chop down the tree*. */
    doing: string;
    /** What it takes and what it gives, a line each. */
    lines: string[];
    /** Why it cannot be done now, or `null` if it can. */
    refusal: string | null;
    /** The same in a few words, for a label: *needs an axe*. */
    blocked?: string;
    /** How much of the work is in it, 0 to 1. */
    done: number;
    /** Actions still to put in, at the pace of whoever is best at it. */
    strokes: number;
}

export interface SiteSource {
    base: Base;
    depth: number;
    members: Character[];
    items: Item[];
    /** Who is seen at the work, by name, where only one of the party is (`Work.workedBy`). */
    seen?: string;
}

/** Lower case but for the first letter, for the start of a sentence. */
const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** A list in words: *timber*, *timber or feathers*, *timber, mushrooms or feathers*. */
const listed = (words: string[], last = 'or'): string =>
    words.length <= 1 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} ${last} ${words[words.length - 1]}`;

/** What clearing a kind of tile is called: a tree is chopped down, a boulder broken up. */
export const clearingVerb = (kind: TileKind): string => {
    if (kind.open) return 'Clear';
    if (kind.tool === 'axe') return kind.cell === 'tree' ? 'Chop down' : 'Chop up';
    if (kind.tool === 'pickaxe') return 'Break up';
    if (kind.tool === 'shovel') return 'Dig out';
    if (kind.tool === 'crowbar') return 'Break open';
    if (kind.skill === 'woodcutting') return 'Cut back';
    if (kind.skill === 'mining') return 'Clear away';
    return 'Gather in';
};

/** What a kind of tile gives, in words: the likeliest first. */
export const yieldWords = (kind: TileKind): string => {
    const byWeight = [...kind.yields].sort((a, b) => b.weight - a.weight).map(one => one.item.toLowerCase());
    const [most, ...rest] = byWeight;
    const few = `${YIELD_SHARES.failure} to ${YIELD_SHARES.wellClear}`;
    return rest.length === 0 ? `Gives ${few} ${most}.` : `Gives ${few}: mostly ${most}, sometimes ${listed(rest)}.`;
};

/** How many actions are left in a job, said so that nobody takes it for seconds. */
const strokesSaid = (strokes: number, who: Character | null, skill: string, seen?: string): string => {
    const name = SKILLS[skill as keyof typeof SKILLS]?.name ?? skill;
    const level = who?.skills?.[skill]?.level ?? 0;
    const by = who ? workedBy(who.name, seen) : null;
    return `${strokes} stroke${strokes === 1 ? '' : 's'} of work${by ? ` for ${by.name}${by.advice} (${name} ${level})` : ''}.`;
};

/**
 * A tile that can be cleared, or that is closed and says why: `null` when there is nothing to
 * clear there. A tile out past the edge counts, across the open ground between
 * (`Clearing.clearingRoute`), and says how much of that is cleared on the way.
 */
export const clearingSite = (source: SiteSource & { position: Position; claimed?: Map<string, string> }): Site | null => {
    const { base, depth, position, members, items } = source;
    const found = clearingRoute(base, depth, position);
    if (!found) return null;
    const { kind, route } = found;
    const name = kind.name.toLowerCase();
    const layer = layerOf(base, depth)!;
    const needed = WORK[kind.work];
    const progress = storedTile(layer, position)?.progress ?? 0;
    const worker = bestClearer(members, kind, items);
    const per = worker ? workPerAction(worker, kind) : 1;
    const strokes = Math.max(1, Math.ceil((needed - progress) / per));

    const owner = depth === 0 ? source.claimed?.get(overlandKey(overlandTileAt(base, position))) : undefined;
    const short = toolShortfall(kind.tool, kind.tier, { members, items, stored: base.goods?.items });
    const refusal = kind.closed ?? (owner ? `That ground is part of ${owner}.` : null)
        ?? (!worker ? 'Nobody is standing to do the work.' : null)
        ?? (short ? `It takes ${short}.` : null);

    const lines: string[] = [];
    if (!kind.closed) {
        /* The tool that is missing is the refusal itself, below: said once. */
        if (kind.tool && !short) lines.push(`Needs ${TOOL_NAMES[kind.tool]}: you have one.`);
        const byHand = short && makeshiftHint(kind.tool, kind.tier);
        if (byHand) lines.push(byHand);
        lines.push(strokesSaid(strokes, worker, kind.skill, source.seen));
        lines.push(yieldWords(kind));
        if (route.length > 1) lines.push(`The ${route.length - 1} tile${route.length === 2 ? '' : 's'} of open ground on the way ${route.length === 2 ? 'is' : 'are'} cleared first.`);
    }
    const blocked = kind.closed ? 'cannot be cleared' : owner ? 'another base has it' : !worker ? 'nobody can work'
        : short ? `needs ${TOOL_NAMES[kind.tool!]}${kind.tier > 1 ? ` of tier ${kind.tier}` : ''}` : undefined;
    return {
        title: kind.name,
        doing: `${clearingVerb(kind)} the ${name}`,
        lines,
        refusal,
        ...(blocked ? { blocked } : {}),
        done: Math.min(1, progress / needed),
        strokes
    };
};

/** What a choice costs here, a line for each material: *2 Timber (14 to hand)*. */
export const costLines = (choice: MaterialChoice, source: SiteSource): Array<{ text: string; short: boolean }> =>
    costOf(source.base, choice).map(({ item, count }) => {
        const have = materialOnHand(item, source);
        return { text: `${count} ${item} (${have} to hand)`, short: have < count };
    });

/** How many of a choice the store and the packs hold the materials for. `null` when it costs nothing. */
export const enoughFor = (choice: MaterialChoice, source: SiteSource): number | null => {
    const cost = costOf(source.base, choice).filter(one => one.count > 0);
    if (cost.length === 0) return null;
    return Math.min(...cost.map(({ item, count }) => Math.floor(materialOnHand(item, source) / count)));
};

/** What is being placed, whichever tile it goes to: its name, its cost, how many there is enough for, its work. */
export const placingSummary = (source: SiteSource & { recipe: TileRecipe; choice: MaterialChoice }): {
    cost: Array<{ text: string; short: boolean }>; enough: number | null; work: string;
} => {
    const { recipe, choice } = source;
    const builder = bestBuilder(source.members, choice);
    const strokes = Math.max(1, Math.ceil(WORK[recipe.work] / (builder ? buildWorkPerAction(builder, choice, source.base) : 1)));
    return { cost: costLines(choice, source), enough: enoughFor(choice, source), work: strokesSaid(strokes, builder, choice.skill, source.seen) };
};

/**
 * Why a choice cannot go on a tile, as building would say it, or `null`: the ground, the
 * materials, the station, the tool. `plan` asks only what a ghost asks: the ground.
 */
export const placingRefusal = (source: SiteSource & {
    position: Position; recipe: TileRecipe; choice: MaterialChoice; occupied?: Set<string>; plan?: boolean;
}): string | null => {
    if (source.plan) return planRefusal(source);
    const step = buildStep(source);
    return step.status === 'refused' ? step.reason : null;
};

/** A tile planned or begun, as the party finds it: what is in it, and what it waits for. */
export const plannedSite = (source: SiteSource & { position: Position; occupied?: Set<string> }): Site | null => {
    const { base, depth, position, members } = source;
    const layer = layerOf(base, depth);
    const stored = layer ? storedTile(layer, position) : undefined;
    const plan = stored?.plan;
    const recipe = plan ? tileRecipe(plan.recipe) : undefined;
    const choice = recipe && plan ? materialChoice(recipe, plan.variant) : undefined;
    if (!plan || !recipe || !choice) return null;

    const needed = WORK[recipe.work];
    const progress = stored?.progress ?? 0;
    const builder = bestBuilder(members, choice);
    const strokes = Math.max(1, Math.ceil((needed - progress) / (builder ? buildWorkPerAction(builder, choice, base) : 1)));
    const short = materialShortfall(choice, source);
    const refusal = (short.length > 0 ? `It still needs ${short.join(', ')}.` : null)
        ?? stationShortfall(base, depth, position, choice)
        ?? (!builder ? 'Nobody is standing to do the work.' : null);
    const then = plan.next ? tileRecipe(plan.next.recipe) : undefined;
    const after = then && plan.next ? materialChoice(then, plan.next.variant)?.name.toLowerCase() : undefined;

    return {
        title: `Planned: ${choice.name.toLowerCase()}${after ? `, then ${aChoice(after)}` : ''}`,
        doing: `${progress > 0 ? 'Go on with' : 'Build'} the ${choice.name.toLowerCase()}`,
        lines: [
            `Uses ${listed(costLines(choice, source).map(one => one.text), 'and') || 'no materials'}.`,
            strokesSaid(strokes, builder, choice.skill, source.seen)
        ],
        refusal,
        done: Math.min(1, progress / needed),
        strokes
    };
};

/** A tile raiders broke, and what mending it takes. */
export const brokenSite = (source: SiteSource & { position: Position }): Site | null => {
    const { base, depth, position, members } = source;
    const broken = brokenAt(base, depth, position);
    if (!broken) return null;
    const cost = repairChoice(broken.choice);
    const needed = repairWork(broken.recipe);
    const builder = bestBuilder(members, broken.choice);
    const strokes = Math.max(1, Math.ceil((needed - broken.progress) / (builder ? buildWorkPerAction(builder, broken.choice, base) : 1)));
    const short = materialShortfall(cost, source);
    const name = broken.choice.name.toLowerCase();
    return {
        title: `Broken: ${name}`,
        doing: `Mend the ${name}`,
        lines: [
            'It does nothing until it is mended.',
            `Uses ${listed(costLines(cost, source).map(one => one.text), 'and') || 'no materials'}.`,
            strokesSaid(strokes, builder, broken.choice.skill, source.seen)
        ],
        refusal: short.length > 0 ? `Mending it needs ${short.join(', ')}.` : !builder ? 'Nobody is standing to do the work.' : null,
        done: Math.min(1, broken.progress / needed),
        strokes
    };
};

/** A built tile, for taking down: what it is and what comes back. `null` where nothing is built. */
export const builtSite = (base: Base, depth: number, position: Position): Site | null => {
    const layer = layerOf(base, depth);
    const stored = layer ? storedTile(layer, position) : undefined;
    const recipe = stored?.recipe ? tileRecipe(stored.recipe) : undefined;
    const choice = recipe && stored?.variant ? materialChoice(recipe, stored.variant) : undefined;
    if (!stored?.built || !recipe || !choice) return null;
    const back = refundFor(recipe, choice).map(one => `${one.count} ${one.item}`);
    const name = choice.name.toLowerCase();
    return {
        title: sentence(name),
        doing: `Take down the ${name}`,
        lines: [back.length > 0 ? `Gives back ${listed(back, 'and')}, into the store.` : 'Gives nothing back.'],
        refusal: null,
        done: 1,
        strokes: 0
    };
};

/** How far apart two tiles are, counting a diagonal step as one. */
export const stride = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * How far off a tile the party works on may be, in tiles: beside somebody on the flat map, where a
 * step is an action; one tile further in the live world, where only what lay right before the
 * leader's feet could be built on, wherever the player looked (found in play, 2026-12-30). What is
 * further off is planned or marked there, and worked once the party comes near.
 */
export const REACH = 1;
export const LIVE_REACH = 2;

/** Whether nobody gets past a tile, to work on what lies behind it. */
export type Closes = (at: Position) => boolean;

/**
 * What closes the way on a map: walls, doors and rock, and what nobody knows. Over furniture, a
 * hedge or a pond one reaches.
 */
export const closesOn = (grid: Pick<MapGrid, 'cellAt'>): Closes => at => {
    const cell = grid.cellAt(at);
    return !cell || cell.type === 'void' || SHUT.has(cell.type) || SHUT.has(String(cell.properties?.look));
};

/** Whether a tile further off than the next can be got at: some tile between the two is open. */
const wayTo = (from: Position, at: Position, closes: Closes): boolean =>
    EIGHT_WAYS.some(step => {
        const between = { x: from.x + step.x, y: from.y + step.y };
        return stride(between, at) < stride(from, at) && !closes(between);
    });

/**
 * Whether somebody of the party stands near enough to a tile, and not on it: the rule every job at
 * a base asks, and the frame, the card and the key with it. Never through a wall: what lies behind
 * one is far off, however near it is.
 */
export const inReach = (party: Position[], at: Position, reach = REACH, closes?: Closes): boolean =>
    party.some(one => {
        const far = stride(one, at);
        return far >= 1 && far <= reach && (far === 1 || !closes || wayTo(one, at, closes));
    });

/** The first tile of a list that somebody can reach, in the list's own order: first marked, first worked. */
export const firstInReach = (list: Position[], party: Position[], reach = REACH, closes?: Closes): Position | null =>
    list.find(at => inReach(party, at, reach, closes)) ?? null;

/** The most tiles a row takes in one go. */
export const ROW_LIMIT = 16;

/**
 * The tiles in a straight line from one to another, both ends in, along a row or a column.
 * `null` when they are not in line, are the same tile, or lie too far apart.
 */
export const rowBetween = (from: Position, to: Position, limit = ROW_LIMIT): Position[] | null => {
    if ((from.x !== to.x) === (from.y !== to.y)) return null;
    const length = stride(from, to) + 1;
    if (length > limit) return null;
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    return Array.from({ length }, (_, i) => ({ x: from.x + dx * i, y: from.y + dy * i }));
};

/** How far around a tile others like it are looked for. */
export const NEARBY = 3;

/**
 * The tiles of the same kind as this one within a few steps, this one first and then the nearest:
 * all the trees of a stand, all the meadow before a door. Only ground the party has seen and
 * that is still to clear; nothing that can never be cleared.
 */
export const likeNearby = (base: Base, depth: number, position: Position, reach = NEARBY): Position[] => {
    const layer = layerOf(base, depth);
    if (!layer || isCleared(layer, position)) return [];
    const kindAt = (at: Position): TileKind | undefined =>
        tileKind(storedTile(layer, at)?.refill?.kind ?? generatedTileAt(base, depth, at).kind);
    const kind = kindAt(position);
    if (!kind || kind.closed) return [];
    const seen = seenTiles(base, layer);
    const found: Position[] = [];
    for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
            const at = { x: position.x + dx, y: position.y + dy };
            if (isCleared(layer, at) || !seen.has(tileKey(at)) || kindAt(at)?.id !== kind.id) continue;
            found.push(at);
        }
    }
    return found.sort((a, b) => stride(a, position) - stride(b, position));
};

/**
 * Whether a tile is ground still to be cleared that the party has seen and that can be cleared
 * one day: what a mark may wait on, while others stand between it and the cleared.
 */
export const awaitsClearing = (base: Base, depth: number, position: Position): boolean => {
    const layer = layerOf(base, depth);
    if (!layer || isCleared(layer, position) || !seenTiles(base, layer).has(tileKey(position))) return false;
    const kind = tileKind(storedTile(layer, position)?.refill?.kind ?? generatedTileAt(base, depth, position).kind);
    return !!kind && !kind.closed;
};
