/**
 * Trade and factions at a base — the plan's *Trade & faction ties*.
 *
 * A base has no stance of its own: it stands in a region some faction holds (`holderOf`, from
 * its position), and reads the party's standing with that holder.
 *
 * | Standing with the holder | At the base |
 * | --- | --- |
 * | Trusted | Contracts often; envoys bring them; traders sell the holder's goods; never raided |
 * | Warm | Contracts; envoys bring them; never raided |
 * | Neutral | Now and then a contract |
 * | Cold | Seldom a contract; traders come half as often |
 * | Hostile | No contracts, no traders; the holder's forces raid it (`Raids.raidingFaction`) |
 *
 * **Supply contracts** are ordinary quests (`quests/types/Quest.ts`) with one *supply* step: so
 * many of a good, delivered from the base's store, for gold and standing. Like every quest they
 * have no deadline and never expire. The holder posts them on the calendar from the base's seed
 * (`contractsPosted`), at most `MOST_CONTRACTS` open at a base; an envoy from a faction the party
 * is Warm or Trusted with brings one too (`contractFor`).
 *
 * Standing moves as it always does (`Faction.adjustStanding`, the rival losing half): a contract
 * delivered, a den cleared in the holder's land (`DEN_STANDING`), a faction's banner flown
 * (`Decor.BANNER_WARMTH`). Numbers are placeholders. Pure.
 */

import { Item } from '../../items/types/Item';
import { Quest, isOpen } from '../../quests/types/Quest';
import { FACTIONS, FactionId, StandingLabel, StandingRecord, standingLabel, standingWith } from '../../factions/types/Faction';
import { baseFactionAt } from '../../factions/utils/Territory';
import { createRng } from '../../../shared/utils/Rng';
import { basePriceOf } from '../../trade/utils/Shops';
import { materialTier } from '../data/Materials';
import { toCopper } from '../../trade/utils/Pricing';
import { Base } from '../types/Base';
import { goodsOf, takeItems } from './Goods';
import { levelOf, OUTPOST } from './Prestige';

/** What a contract asks for, by catalogue name, and how many. */
export const CONTRACT_GOODS: Array<[string, number]> = [
    ['Iron ingots / Bars', 20], ['Timber', 40], ['Stone', 40], ['Leather', 15], ['Glass', 15],
    ['Wheat Flour', 30], ['Ale', 15], ['Clay', 30], ['Wool', 20], ['Steel Ingot', 8]
];
/** The chance a day the holder posts a contract, by the party's standing with it. */
export const CONTRACT_CHANCE: Record<StandingLabel, number> = { trusted: 1 / 12, warm: 1 / 18, neutral: 1 / 35, cold: 1 / 70, hostile: 0 };
/** The most open at one base. */
export const MOST_CONTRACTS = 2;
/**
 * What a contract pays for its goods, as a share of their worth, besides experience and standing.
 * Under the least any trader asks (`Visitors.TRADER_MARKUP` less a Trader's and a Trading post's
 * cuts: about 0.99), so goods bought from one never deliver at a profit; over the most any trader
 * pays (about 0.65), so delivering beats selling. `Balance.test.ts` holds it there.
 */
export const CONTRACT_PREMIUM = 0.9;
export const CONTRACT_EXPERIENCE = 100;
/** The standing a contract delivered earns with its faction. */
export const SUPPLY_STANDING = 6;
/** The standing a den cleared earns with the holder of its land. */
export const DEN_STANDING = 2;
/** What a holder's standing does to how often traders come. */
export const TRADER_BY_STANDING: Record<StandingLabel, number> = { trusted: 1, warm: 1, neutral: 1, cold: 0.5, hostile: 0 };
/** What a trader sells besides, from a holder the party is Trusted with. */
export const FACTION_GOODS: Record<FactionId, string[]> = {
    [FactionId.Crown]: ['Wax seal + candle', 'Paper sheets / Scrolls'],
    [FactionId.Covenant]: ['Scroll of Blessing', 'Scroll of Absolution'],
    [FactionId.Consortium]: ['Perfume vial (rare)', 'Silk Slippers'],
    [FactionId.Freeholders]: ['Fishing kit (line, hooks, sinker)', "Tinker's tools"]
};

/** The faction that holds the region a base stands in. */
export const holderOf = (base: Pick<Base, 'position' | 'worldSeed'>): FactionId | null =>
    base.worldSeed === undefined ? null : baseFactionAt(base.worldSeed, base.position);

/** The party's standing with a base's holder, as a label. */
export const holderStanding = (base: Pick<Base, 'position' | 'worldSeed'>, standings: StandingRecord): StandingLabel => {
    const holder = holderOf(base);
    return holder ? standingLabel(standingWith(standings, holder)) : 'neutral';
};

/** What the holder's standing means at the base, in words, for the overview. */
export const HOLDER_EFFECTS: Record<StandingLabel, string> = {
    trusted: 'contracts often, and envoys bring them; traders sell their goods; their forces never raid it',
    warm: 'contracts, and envoys bring them; their forces never raid it',
    neutral: 'now and then a contract',
    cold: 'seldom a contract, and traders come half as often',
    hostile: 'no contracts and no traders, and their forces raid it'
};

/**
 * What mends a Cold or Hostile standing, said at a base in the holder's land: a base can do
 * a little by itself, and the rest is done in their towns. Standing always recovers. Said
 * because a Hostile base had no word on it (the Phase 4 playtest).
 */
export const HOLDER_MENDING = 'Standing with them mends by clearing dens in their land, and by jobs done in their towns; it always can.';

/** Whether a quest is a supply contract: one *supply* step. */
export const isContract = (quest: Quest): boolean => quest.steps.some(step => step.kind === 'supply');

/** The open contracts for a base. */
export const contractsAt = (base: Base, quests: Quest[]): Quest[] =>
    quests.filter(quest => isContract(quest) && isOpen(quest) && quest.giver.locationId === base.id);

/**
 * What an unpriced building material is worth at a base, in copper, by its tier (`Materials.ts`):
 * stone is not steel. The catalogue never priced them, and a shop's flat fallback made them all
 * alike.
 */
export const MATERIAL_WORTH: Record<number, number> = { 1: 20, 2: 40, 3: 80, 4: 200, 5: 400 };

/** What a good is worth at a base, in copper: its catalogue price, its material tier's worth, or a shop's fallback. */
export const goodWorth = (item: Item): number =>
    item.price && toCopper(item.price) > 0 ? toCopper(item.price) : MATERIAL_WORTH[materialTier(item.name)] ?? toCopper(basePriceOf(item));

/** What a good is worth, by name. */
export const worth = (name: string, items: Item[]): number => {
    const item = items.find(one => one.name === name);
    return item ? goodWorth(item) : 0;
};

/** A contract from a faction, for a base, on a day: the same contract for the same day. */
export const contractFor = (base: Base, day: number, faction: FactionId, items: Item[], tag = 'posted'): Quest => {
    const rng = createRng(base.seed).derive(`contract:${tag}:${day}`);
    const [good, count] = rng.pick(CONTRACT_GOODS);
    const name = FACTIONS[faction].name;
    const gold = Math.max(1, Math.round((worth(good, items) * count * CONTRACT_PREMIUM) / 100));
    return {
        id: `contract_${base.id}_${tag}_${day}`,
        title: `${name}: ${count} ${good} from ${base.name}`,
        giver: { id: `faction_${faction}`, name, locationId: base.id, locationName: base.name, faction, role: 'envoy' },
        motivator: {
            id: 'supply',
            summary: `${name} want ${count} ${good}, delivered from ${base.name}'s store, whenever it has them.`,
            successOutcome: `${name} have their ${good}, and think the better of ${base.name}.`,
            failureOutcome: `${name} find their ${good} elsewhere.`,
            successDisposition: 1,
            failureDisposition: -1
        },
        steps: [{
            kind: 'supply', description: `Deliver ${count} ${good} from ${base.name}'s store`, required: count, progress: 0,
            commodityName: good, locationId: base.id, locationName: base.name, factionId: faction, factionName: name
        }],
        at: 0,
        status: 'offered',
        turnInAt: 'giver',
        experienceReward: CONTRACT_EXPERIENCE,
        goldReward: gold
    };
};

/**
 * Contracts the holder posts over the days from `from` up to `to`, by the base's seed and the
 * party's standing with it: at most one a day, and none past `MOST_CONTRACTS` open, nor to a
 * base smaller than an Outpost.
 */
export const contractsPosted = (options: {
    base: Base; from: number; to: number; standings: StandingRecord; quests: Quest[]; items: Item[];
}): Quest[] => {
    const { base, standings, items } = options;
    const holder = holderOf(base);
    if (!holder || levelOf(base).level < OUTPOST) return [];
    const chance = CONTRACT_CHANCE[standingLabel(standingWith(standings, holder))];
    let open = contractsAt(base, options.quests).length;
    const posted: Quest[] = [];
    for (let day = Math.floor(options.from); day < Math.floor(options.to) && open < MOST_CONTRACTS; day++) {
        if (!createRng(base.seed).derive(`contract-day:${day}`).bool(chance)) continue;
        const quest = contractFor(base, day, holder, items);
        if (options.quests.some(one => one.id === quest.id)) continue;
        posted.push(quest);
        open += 1;
    }
    return posted;
};

/** How many of a contract's good the base's store holds. */
export const contractStock = (base: Base, quest: Quest, items: Item[]): number => {
    const name = quest.steps.find(step => step.kind === 'supply')?.commodityName;
    const goods = goodsOf(base).items;
    return items.filter(item => item.name === name).reduce((sum, item) => sum + (goods[item.id] ?? 0), 0);
};

/**
 * A contract delivered from the store: the goods taken out, and the step done. Or why not: not
 * taken on, not this base's, or not enough in the store.
 */
export const deliverContract = (base: Base, quest: Quest, items: Item[]): { base: Base; quest: Quest } | string => {
    const index = quest.steps.findIndex(step => step.kind === 'supply');
    const step = quest.steps[index];
    if (!step || quest.giver.locationId !== base.id) return 'That contract is not for this base.';
    if (quest.status !== 'active') return 'Take the contract on first.';
    const have = contractStock(base, quest, items);
    if (have < step.required) return `${base.name}'s store has ${have} of the ${step.required} ${step.commodityName} wanted.`;
    let left = step.required;
    let out = base;
    items.filter(item => item.name === step.commodityName).forEach(item => {
        if (left <= 0) return;
        const taken = takeItems(out, item.id, left);
        out = taken.base;
        left -= taken.taken;
    });
    const steps = quest.steps.map((one, at) => (at === index ? { ...one, progress: one.required } : one));
    return { base: out, quest: { ...quest, steps, at: steps.length } };
};
