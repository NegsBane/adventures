/**
 * Visitors — the plan's *Traders & visitors*.
 *
 * Visitors come to a base on their own, on the calendar, from its seed (`arrivalsOver`): the
 * roll for each day is the base's own, so waiting or reloading changes nothing. They wait at
 * the base until the party has dealt with them, however long (`Base.visitors`), and they
 * accumulate, up to `MOST_WAITING`. What one sells can always be found again: no recipe or item
 * is offered once only.
 *
 * | Visitor | Comes to | Offers |
 * | --- | --- | --- |
 * | Travelling trader | A Holdfast; oftener with a market stall, and a Trading post | Seeds, rare materials and glass, into the store; a Trader at the stall gets better prices |
 * | Specialist merchant | A Holdfast with a specialization | Tools, and decor recipes (`Decor.fromTrader`) |
 * | Faction envoy | A Stronghold, from a faction the party stands well with | A word that warms the standing; contracts and faction goods come with *Trade & factions* |
 * | Wanderer | An Outpost, now and then | A rumour: a place nearby, found on the map |
 * | Recruit | A Keep; oftener with an Innkeeper and a comfortable tavern | Asks to join, or will not: fixed when they come (`Recruits.ts`) |
 *
 * A trader and a specialist also buy from the store, at half what a good is worth, more with a Trader.
 *
 * Traders come oftener to a base on the overland road with a town near (`ROAD_TOWN_DRAW`),
 * half as often when the party is Cold with the region's holder, and not at all when it is
 * Hostile; from a holder it is Trusted with, they sell its goods besides (`Contracts.ts`).
 *
 * Visitors walk in from the way out and wait along the road from it, where there is one
 * (`visitorSpots`). Contracts come with *Trade & factions*.
 * Numbers are placeholders.
 *
 * Pure.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { Position } from '../../room-editor/types/Room';
import { Item } from '../../items/types/Item';
import { FactionId } from '../../factions/types/Faction';
import { createRng } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { CROPS, CROP_IDS } from '../data/Crops';
import { DECOR } from '../data/Decor';
import { startingLayout } from './BaseTiles';
import { haulNetwork } from './Haulage';
import { HOLDFAST, OUTPOST, levelOf } from './Prestige';
import { holds } from './Specializations';
import { roleSlots, staffOf } from './Roles';
import { recruitsCome, recruitDraw, JOIN_SHARE } from './Recruits';
import { holderOf, holderStanding, goodWorth, FACTION_GOODS, TRADER_BY_STANDING } from './Contracts';
import { onTheRoad } from './Overland';
import { canStandAt, standingSpots } from './Stationing';
import { StandingLabel, StandingRecord } from '../../factions/types/Faction';
import { Character } from '../../character-builder/types/Character';
import { WorldLocation } from '../../world/types/World';
import { directionTo } from './Overview';
import { locationsForRegion, REGION_TILES } from '../../world/utils/ChunkGeneration';

export type VisitorKind = 'trader' | 'specialist' | 'envoy' | 'wanderer' | 'recruit';

export const VISITOR_NAMES: Record<VisitorKind, string> = {
    trader: 'Traveling trader', specialist: 'Specialist merchant', envoy: 'Faction envoy', wanderer: 'Wanderer', recruit: 'Recruit'
};

/** What a visitor is called: an envoy by whose word they carry. */
export const visitorName = (visitor: Pick<Visitor, 'kind' | 'faction'>): string => (visitor.kind === 'envoy' && visitor.faction
    ? `Envoy of the ${visitor.faction.charAt(0).toUpperCase()}${visitor.faction.slice(1)}`
    : VISITOR_NAMES[visitor.kind]);

/** What one says when the party comes to them. */
export const visitorGreeting = (visitor: Pick<Visitor, 'kind'>, base: Base): string => ({
    trader: 'Seeds, metal, glass, and whatever a place like this cannot make for itself. And I buy, if your store is too full.',
    specialist: 'Good tools, and the making of a few fine things. You will not find them on the road.',
    envoy: `I am sent with a word for whoever keeps ${base.name}. Have you a moment?`,
    wanderer: 'I have walked a good way round here, and seen a thing or two. Shall I tell you?',
    recruit: `I heard of ${base.name} on the road, and came to see it.`
}[visitor.kind]);

/** A visitor waiting at a base: the visitor record. */
export interface Visitor {
    id: string;
    kind: VisitorKind;
    arrivedDay: number;
    /** An envoy's faction (a `FactionId`; a string, as the base record keeps it). */
    faction?: string;
    /** A recruit's answer, fixed when they come: whether they will join (`Recruits.ts`). */
    joins?: boolean;
}

/** The most that wait at once. */
export const MOST_WAITING = 6;
/** The level a faction envoy comes to. */
export const STRONGHOLD = 5;
/** The chance each day, by kind. */
export const CHANCE: Record<VisitorKind, number> = { trader: 0.06, specialist: 0.04, envoy: 0.04, wanderer: 0.03, recruit: 0.03 };
/** What a market stall, and a Trading post, do to the trader's chance. */
export const STALL_DRAW = 1.5;
export const TRADING_POST_DRAW = 2;
/** The standing an envoy's faction wants. */
export const ENVOY_STANDING = 1;
/** What a trader asks over the catalogue's price; less with a Trader at the stall, and at a Trading post. */
export const TRADER_MARKUP = 1.3;
export const TRADER_ROLE_CUT = 0.85;
export const TRADING_POST_CUT = 0.9;
/** What an envoy's word does for the standing, once a visit. */
export const ENVOY_WARMTH = 2;

/** The trader's wares, by catalogue name: seeds, and what a base cannot make. */
export const TRADER_WARES: string[] = [
    ...CROP_IDS.map(id => CROPS[id].seed),
    'Rough Gems', 'Silver Ingot', 'Iron ingots / Bars', 'Copper Ingot', 'Glass', 'Wool', 'Rope', 'Coal'
];
/** The specialist's: tools. */
export const SPECIALIST_WARES: string[] = ['Hoe', 'Felling Axe', 'Steel Pickaxe', 'Steel Spade', 'Sickle', 'Scythe', 'Crowbar', 'Folding shovel'];

/** The decor recipes a specialist sells: those marked for a trader (`Decor.fromTrader`). */
export const SPECIALIST_RECIPES: string[] = DECOR.filter(def => def.fromTrader).map(def => def.id);
/** What a recipe costs, in copper. */
export const RECIPE_PRICE = 800;

/** How near a town a base on the road must be for traders to stop oftener, in overland tiles. */
export const TOWN_NEAR = 16;
/** What a road and a town near do to the trader's chance. */
export const ROAD_TOWN_DRAW = 1.5;

/** Whether a town stands within `TOWN_NEAR` of the base on the overland. */
export const nearTown = (base: Base): boolean => {
    if (base.worldSeed === undefined) return false;
    const rx = Math.floor(base.position.x / REGION_TILES);
    const ry = Math.floor(base.position.y / REGION_TILES);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (locationsForRegion(rx + dx, ry + dy, base.worldSeed).some(one => one.kind === 'city'
            && Math.max(Math.abs(one.position.x - base.position.x), Math.abs(one.position.y - base.position.y)) <= TOWN_NEAR)) return true;
    }
    return false;
};

/** What else draws or keeps traders away: the road and a town, and the holder's standing. */
export interface TraderDraw { roadTown?: boolean; standing?: StandingLabel }

/** Whether a kind can come to a base now, by what it has. */
export const canCome = (base: Base, kind: VisitorKind, standings: Partial<Record<string, number>> = {}): boolean => {
    const level = levelOf(base).level;
    switch (kind) {
        case 'trader': return level >= HOLDFAST;
        case 'specialist': return level >= HOLDFAST && (base.specializations ?? []).length > 0;
        case 'envoy': return level >= STRONGHOLD && Object.values(standings).some(one => (one ?? 0) >= ENVOY_STANDING);
        case 'wanderer': return level >= OUTPOST;
        case 'recruit': return recruitsCome(base);
    }
};

/** The chance a kind comes on a day, from what draws it. */
export const chanceOf = (base: Base, kind: VisitorKind, draw: TraderDraw = {}): number => {
    if (kind === 'recruit') return CHANCE.recruit * recruitDraw(base);
    if (kind !== 'trader') return CHANCE[kind];
    return CHANCE.trader * (roleSlots(base, 'trader') > 0 ? STALL_DRAW : 1) * (holds(base, 'trading') ? TRADING_POST_DRAW : 1)
        * (draw.roadTown ? ROAD_TOWN_DRAW : 1) * TRADER_BY_STANDING[draw.standing ?? 'neutral'];
};

/** The factions the party stands well enough with for an envoy. */
const envoyFactions = (standings: Partial<Record<string, number>>): FactionId[] =>
    (Object.entries(standings) as Array<[FactionId, number | undefined]>).filter(([, one]) => (one ?? 0) >= ENVOY_STANDING).map(([id]) => id);

/**
 * Who arrives over the days from `from` up to `to`, by the base's seed: at most one a day, and
 * none past `MOST_WAITING` waiting. The base with them waiting, and who came.
 */
export const arrivalsOver = (options: { base: Base; from: number; to: number; standings?: Partial<Record<string, number>> }): { base: Base; came: Visitor[] } => {
    const { standings = {} } = options;
    let waiting = [...(options.base.visitors ?? [])];
    /* Worked out once: the road and a town near, and the holder's standing (`Contracts.ts`). */
    const standing = holderStanding(options.base, standings as StandingRecord);
    const holder = holderOf(options.base);
    const draw: TraderDraw = { standing, roadTown: canCome(options.base, 'trader', standings) && onTheRoad(options.base) && nearTown(options.base) };
    const came: Visitor[] = [];
    const kinds: VisitorKind[] = ['trader', 'specialist', 'envoy', 'wanderer', 'recruit'];
    for (let day = Math.floor(options.from); day < Math.floor(options.to); day++) {
        if (waiting.length >= MOST_WAITING) break;
        const rng = createRng(options.base.seed).derive(`visitor:${day}`);
        for (const kind of kinds) {
            if (!canCome(options.base, kind, standings)) continue;
            if (!rng.derive(kind).bool(chanceOf(options.base, kind, draw))) continue;
            /* An envoy's faction; a trader's, where the party is Trusted with the holder, whose goods they carry. */
            const faction = kind === 'envoy' ? rng.derive('faction').pick(envoyFactions(standings))
                : kind === 'trader' && standing === 'trusted' && holder ? holder : undefined;
            /* A recruit's answer, drawn on its own: nothing that draws them changes it. */
            const joins = kind === 'recruit' ? rng.derive('joins').bool(JOIN_SHARE) : undefined;
            const visitor: Visitor = {
                id: `visitor_${day}_${kind}`, kind, arrivedDay: day, ...(faction ? { faction } : {}), ...(joins !== undefined ? { joins } : {})
            };
            waiting = [...waiting, visitor];
            came.push(visitor);
            break;
        }
    }
    return { base: { ...options.base, visitors: waiting }, came };
};

/** The base without a visitor: dealt with, and gone. */
export const sendOn = (base: Base, visitorId: string): Base =>
    ({ ...base, visitors: (base.visitors ?? []).filter(one => one.id !== visitorId) });

/** What a Trader at the stall and a Trading post take off a trader's prices, and add to what they pay. */
export const priceCut = (base: Base, people: Map<string, Character>): number =>
    (staffOf(base, 'trader', people).length > 0 ? TRADER_ROLE_CUT : 1) * (holds(base, 'trading') ? TRADING_POST_CUT : 1);

/** What a trader asks for one of an item here, in copper. */
export const traderPrice = (base: Base, item: Item, people: Map<string, Character>): number => {
    /* What it is worth at a base: unpriced materials by their tier (`Contracts.goodWorth`). */
    const list = goodWorth(item);
    return Math.max(1, Math.round(list * TRADER_MARKUP * priceCut(base, people)));
};

/**
 * Where visitors wait: in from the way out, along the road from it where there is one, each a
 * tile on, and beside the way out where there is none.
 */
export const visitorSpots = (base: Base, count: number, occupied: Set<string> = new Set()): Position[] => {
    const exit = startingLayout().exit;
    /*
     * Never where somebody already stands (the party, or a member stationed: the 2026-11-13
     * playtest drew Corin over the wanderer beside the way out), nor where nobody can stand.
     */
    const taken = new Set([...occupied, ...[...standingSpots(base).values()].map(at => `${at.x},${at.y}`)]);
    const free = (at: Position) => !taken.has(`${at.x},${at.y}`) && canStandAt(base, at);
    const network = haulNetwork(base);
    const road: Position[] = [];
    const seen = new Set<string>();
    let frontier = [...network.nodes.values()].filter(node => node.depth === 0 && node.kind !== 'lift' && Math.max(Math.abs(node.at.x - exit.x), Math.abs(node.at.y - exit.y)) <= 1).map(node => node.key);
    frontier.forEach(key => seen.add(key));
    while (frontier.length > 0 && road.length < count * VISITOR_GAP) {
        const next: string[] = [];
        frontier.forEach(key => {
            const node = network.nodes.get(key)!;
            if (free(node.at)) road.push(node.at);
            (network.links.get(key) ?? []).forEach(link => { if (!seen.has(link)) { seen.add(link); next.push(link); } });
        });
        frontier = next;
    }
    /* Then round the way out, ring by ring, on free ground. */
    const beside: Position[] = [];
    for (let ring = 1; ring <= VISITOR_REACH; ring++) {
        for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
            const at = { x: exit.x + dx, y: exit.y + dy };
            if (free(at) && !road.some(one => one.x === at.x && one.y === at.y)) beside.push(at);
        }
    }
    /*
     * Not in a crowd: six of them stood on nine tiles before the gate, and nobody got past. First whoever
     * has some room around them, and only where there is too little ground for that the others. The first
     * few stand in a row along the road, as people wait.
     */
    const chosen: Position[] = road.slice(0, Math.min(count, IN_A_ROW));
    const all = [...road, ...beside];
    for (const gap of [VISITOR_GAP, 2, 1]) {
        for (const at of all) {
            if (chosen.length >= count) return chosen;
            if (chosen.every(one => Math.max(Math.abs(one.x - at.x), Math.abs(one.y - at.y)) >= gap)) chosen.push(at);
        }
    }
    return chosen;
};

/** Tiles from one visitor to the next, where there is room. */
const VISITOR_GAP = 3;
const IN_A_ROW = 3;

/** How far round the way out visitors look for free ground. */
export const VISITOR_REACH = 6;

/* ---- Dealing with them ----------------------------------------------------- */

/** What the party does with a visitor (`useGameSession.dealWithVisitor`). */
export type VisitorDeal =
    | { kind: 'buy'; itemId: string }
    | { kind: 'sell'; itemId: string }
    | { kind: 'recipe'; recipeId: string }
    | { kind: 'hear' }
    /** A recruit who will join: into the party, or stationed here. */
    | { kind: 'join'; where: 'party' | 'base' }
    | { kind: 'send' };

/** What a visitor sells, as catalogue items with this base's price: none for an envoy or a wanderer. */
export const waresOf = (base: Base, visitor: Visitor, items: Item[], people: Map<string, Character>): Array<{ item: Item; price: number }> => {
    const names = visitor.kind === 'trader'
        ? [...TRADER_WARES, ...(visitor.faction ? FACTION_GOODS[visitor.faction as FactionId] ?? [] : [])]
        : visitor.kind === 'specialist' ? SPECIALIST_WARES : [];
    return names.flatMap(name => {
        const item = items.find(one => one.name === name);
        return item ? [{ item, price: traderPrice(base, item, people) }] : [];
    });
};

/**
 * What a trader or specialist pays for one of an item from the store, in copper: half what it is
 * worth, and more with a Trader at the stall and at a Trading post, as they ask less.
 */
export const SELL_SHARE = 0.5;
export const buyingPrice = (base: Base, item: Item, people: Map<string, Character>): number =>
    Math.max(1, Math.floor((goodWorth(item) * SELL_SHARE) / priceCut(base, people)));

/** The decor recipes a specialist has that the party does not know yet. */
export const recipesOffered = (visitor: Visitor, known: string[] = []): string[] =>
    visitor.kind === 'specialist' ? SPECIALIST_RECIPES.filter(id => !known.includes(id)) : [];

/** How far a wanderer has heard of: regions round the base's, either way. */
export const RUMOUR_REGIONS = 1;

/**
 * A wanderer's rumour: the nearest place round the base the party has not found, among the
 * regions next to its own. The same place for the same wanderer, whenever they are heard.
 */
export const rumourFor = (base: Base, worldSeed: number, discovered: string[]): WorldLocation | null => {
    const rx = Math.floor(base.position.x / REGION_TILES);
    const ry = Math.floor(base.position.y / REGION_TILES);
    const places: WorldLocation[] = [];
    for (let dy = -RUMOUR_REGIONS; dy <= RUMOUR_REGIONS; dy++) {
        for (let dx = -RUMOUR_REGIONS; dx <= RUMOUR_REGIONS; dx++) places.push(...locationsForRegion(rx + dx, ry + dy, worldSeed));
    }
    const far = (one: WorldLocation) => Math.max(Math.abs(one.position.x - base.position.x), Math.abs(one.position.y - base.position.y));
    return places
        .filter(one => !discovered.includes(one.id) && far(one) > 0)
        .sort((a, b) => far(a) - far(b) || a.id.localeCompare(b.id))[0] ?? null;
};

/** The line said when visitors arrive at a base. */
export const arrivalLine = (base: Base, visitor: Visitor): string => {
    const who = visitor.kind === 'envoy' && visitor.faction
        ? `An envoy of the ${visitor.faction.charAt(0).toUpperCase()}${visitor.faction.slice(1)}`
        : `${capital(withArticle(VISITOR_NAMES[visitor.kind].toLowerCase()))}`;
    return `${who} arrives at ${base.name}, and will wait to be seen.`;
};

/** What a place is called in a rumour. */
const PLACE_WORDS: Record<string, string> = { city: 'a settlement', dungeon: 'an old place underground', poi: 'something worth a look', base: 'somebody\'s holding' };

/**
 * Hear a wanderer out: the rumour, kept on the base (`Base.rumours`), and the wanderer gone on.
 * Nothing about the place is marked found: the party finds it by going there.
 */
export const hearWanderer = (base: Base, visitorId: string, worldSeed: number, discovered: string[], today: number): { base: Base; said: string } => {
    const place = rumourFor(base, worldSeed, [...discovered, ...(base.rumours ?? []).map(one => one.locationId)]);
    const gone = sendOn(base, visitorId);
    if (!place) return { base: gone, said: 'The wanderer has heard of nothing round here the party does not know already, and goes on.' };
    const where = directionTo(base.position, place.position);
    const rumour = { locationId: place.id, name: place.name, kind: place.kind, at: place.position, heardDay: today };
    return {
        base: { ...gone, rumours: [...(gone.rumours ?? []), rumour] },
        said: `The wanderer tells of ${PLACE_WORDS[place.kind] ?? 'a place'} called ${place.name}, ${where} of ${base.name}, and goes on.`
    };
};

/** Hear an envoy out: the faction thinks better of the party (capped by the caller), and the envoy goes. */
export const hearEnvoy = (base: Base, visitorId: string): { base: Base; faction: FactionId | null; said: string } => {
    const visitor = (base.visitors ?? []).find(one => one.id === visitorId);
    const faction = (visitor?.faction as FactionId | undefined) ?? null;
    const name = faction ? `${faction.charAt(0).toUpperCase()}${faction.slice(1)}` : 'their masters';
    return {
        base: sendOn(base, visitorId),
        faction,
        said: `The envoy carries the ${name}'s good word to ${base.name}, and leaves it the better for the hearing.`
    };
};
