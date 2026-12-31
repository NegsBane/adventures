/**
 * Tavern events — the plan's *Tavern events*.
 *
 * A base with a tavern (a building given that purpose, with a bar counter, a table, a hearth and
 * kegs: `Buildings.ts`) has an evening now and then while the party is there. Drawn from the
 * base's seed and the day (`eveningFor`), so reloading gives the same evening; at most one a
 * day, and `TAVERN_COOLDOWN` days between them. An Innkeeper at work, and the tavern's comfort
 * and decor (`Comfort.ts`), make an evening likelier and a good one likelier than a brawl.
 *
 * | Event | Comes when | Does |
 * | --- | --- | --- |
 * | Feast | The party is back after a raid won or a long time away; food in the store | Good cheer for the stationed; the party rested |
 * | Bard's night | A bard is passing | Good cheer; experience to the party |
 * | Storytelling | Any evening | A rumour of a place nearby, kept on the base (\`Visitors.rumourFor\`) |
 * | Drinking contest | Ale in the store | A Constitution check: a purse if won |
 * | Arm wrestling | Any evening | A Strength check: a purse if won |
 * | Brawl | Likelier at low morale | An Athletics check: won, good cheer; lost, bruises, never worse |
 * | Recruit at the bar | A Keep, with a comfortable tavern | A recruit waits to be seen (\`Recruits.ts\`) |
 * | Seasonal festival | The first evening of the harvest or midwinter | Great cheer, and a trader comes. Every year |
 *
 * An evening that cannot be supplied (a feast with no food, a contest with no Ale) does not
 * happen, and nothing is lost: the day stays free for another. Numbers are placeholders. Pure.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Season, seasonForDay, dayWithinSeason } from '../../world/types/Weather';
import { dateOf } from '../../world/types/Calendar';
import { createRng, Rng } from '../../../shared/utils/Rng';
import { Base } from '../types/Base';
import { goodsOf, takeItems, classOfItem } from './Goods';
import { stationsAt } from './Stationing';
import { MORALE_MOST, MORALE_START } from './Morale';
import { tavernOf, tavernComfort, hasInnkeeper, recruitsCome, COMFORT_FOR_DOUBLE, JOIN_SHARE } from './Recruits';
import { MOST_WAITING, rumourFor, Visitor } from './Visitors';
import { directionTo } from './Overview';

export type TavernEventId = 'feast' | 'bards_night' | 'storytelling' | 'drinking_contest' | 'arm_wrestling' | 'brawl' | 'recruit' | 'festival';

export const TAVERN_EVENT_NAMES: Record<TavernEventId, string> = {
    feast: 'A feast', bards_night: "A bard's night", storytelling: 'Storytelling', drinking_contest: 'A drinking contest',
    arm_wrestling: 'Arm wrestling', brawl: 'A brawl', recruit: 'A recruit at the bar', festival: 'A festival'
};

/** The chance of an evening, on a day one can come; more with an Innkeeper. */
export const EVENING_CHANCE = 0.35;
export const INNKEEPER_EVENING = 0.15;
/** Days after an evening before the next can come. */
export const TAVERN_COOLDOWN = 3;
/** Days away that make a homecoming worth a feast. */
export const LONG_AWAY = 10;
/** Food a feast eats: one for everybody, at least this many. */
export const FEAST_FOOD_LEAST = 3;
/** Ale a drinking contest drinks. */
export const CONTEST_ALE = 2;
/** What a contest pays, in copper; its check, against a d20 with the attribute's modifier. */
export const CONTEST_PURSE = 30;
export const CONTEST_DC = 12;
export const BRAWL_DC = 13;
/** Health a lost brawl costs each of the party, never below 1. */
export const BRUISES = 2;
/** Experience a bard's night gives each of the party. */
export const BARD_EXPERIENCE = 20;
/** The tavern comfort a recruit at the bar wants. */
export const RECRUIT_COMFORT = 8;
/** The morale under which a brawl is likelier. */
export const ROWDY_MORALE = 4;
/** The first days of a season a festival is held in. */
export const FESTIVAL_DAYS = 10;
export const FESTIVALS: Partial<Record<Season, string>> = { [Season.Autumn]: 'harvest festival', [Season.Winter]: 'midwinter festival' };

/** Good cheer each gives the stationed: so many points, for so many days. */
export const CHEER: Partial<Record<TavernEventId, { points: number; days: number }>> = {
    feast: { points: 2, days: 3 }, bards_night: { points: 1, days: 3 }, brawl: { points: 2, days: 2 }, festival: { points: 3, days: 5 }
};

/** What an evening does to the party, for the game to apply. */
export interface PartyEffects {
    /** A rest buff, as a bed's (\`Character.rested\`). */
    rested?: { name: string; tier: number; bonuses: Partial<Record<'strength' | 'constitution' | 'charisma' | 'intuition', number>> };
    experience?: number;
    /** Copper won. */
    copper?: number;
    /** Health lost by each, never below 1. */
    bruises?: number;
}

export interface Evening {
    event: TavernEventId;
    base: Base;
    said: string;
    party: PartyEffects;
}

/** The modifier of an attribute score, as a d20 check reads it. */
const modifier = (score: number | undefined): number => Math.floor(((score ?? 10) - 10) / 2);

/** The party's best at a check: the highest modifier, with a skill's levels counted a point each two. */
const bestAt = (party: Character[], attribute: 'strength' | 'constitution', skill?: string): Character | null =>
    [...party].sort((a, b) => score(b, attribute, skill) - score(a, attribute, skill))[0] ?? null;
const score = (who: Character, attribute: 'strength' | 'constitution', skill?: string): number =>
    modifier(who.attributes?.[attribute]) + (skill ? Math.floor((who.skills?.[skill]?.level ?? 0) / 2) : 0);

/** How good the tavern makes an evening: 0 to 1.5, from its comfort and an Innkeeper. */
export const eveningQuality = (base: Base): number =>
    Math.min(1, tavernComfort(base) / COMFORT_FOR_DOUBLE) + (hasInnkeeper(base) ? 0.5 : 0);

/** The festival due on a day, if one is and has not been held this year: its key and name. */
export const festivalDue = (base: Base, day: number): { key: string; name: string } | null => {
    const season = seasonForDay(day);
    const name = FESTIVALS[season];
    if (!name || dayWithinSeason(day) >= FESTIVAL_DAYS) return null;
    const key = `${dateOf(day).year}:${season}`;
    return (base.tavern?.festivals ?? []).includes(key) ? null : { key, name };
};

/** The average morale of the stationed, from their last catch-up. */
const averageMorale = (base: Base): number => {
    const stations = stationsAt(base);
    return stations.length === 0 ? MORALE_START : stations.reduce((sum, one) => sum + (one.morale ?? MORALE_START), 0) / stations.length;
};

/** Food items in the store, by id, as many as there are. */
const foodIn = (base: Base, items: Item[]): Array<[string, number]> =>
    Object.entries(goodsOf(base).items).filter(([id, count]) => count > 0 && classOfItem(items.find(item => item.id === id)) === 'food');

/** How many of an item, by name, are in the store. */
const countNamed = (base: Base, name: string, items: Item[]): number =>
    items.filter(item => item.name === name).reduce((sum, item) => sum + (goodsOf(base).items[item.id] ?? 0), 0);

/** Take some of an item, by name. Assumes there is enough. */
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

/** Good cheer for the stationed, from today: kept on the base, and their morale raised now. */
export const withCheer = (base: Base, points: number, days: number, why: string, day: number): Base => ({
    ...base,
    cheer: { points, until: day + days, why },
    stationed: stationsAt(base).map(one => ({
        ...one,
        morale: Math.min(MORALE_MOST, (one.morale ?? MORALE_START) + points),
        moraleNotes: [...(one.moraleNotes ?? []), `${why} +${points}`]
    }))
});

/**
 * The tavern's evening for a day, while the party is at the base: what it is and what it does,
 * or `null` for a quiet night. Drawn once a day (\`Base.tavern.drawnDay\`); the base comes back
 * marked drawn either way, so call \`markDrawn\` on a quiet night.
 */
export const eveningFor = (options: {
    base: Base; day: number; party: Character[]; items: Item[]; worldSeed: number; discovered: string[];
}): Evening | null => {
    const { base } = options;
    const day = Math.floor(options.day);
    if (!tavernOf(base)) return null;
    const record = base.tavern ?? {};
    if (record.drawnDay === day) return null;
    if (record.heldDay !== undefined && day - record.heldDay < TAVERN_COOLDOWN) return null;
    const rng = createRng(base.seed).derive(`tavern:${day}`);
    const held = (event: TavernEventId, next: Base, said: string, effects: PartyEffects = {}): Evening => {
        const cheer = CHEER[event];
        const cheered = cheer ? withCheer(next, cheer.points, cheer.days, event === 'festival' ? `the ${festivalDue(base, day)?.name ?? 'festival'}` : TAVERN_EVENT_NAMES[event].replace(/^A /, 'a '), day) : next;
        return { event, base: { ...cheered, tavern: { ...(cheered.tavern ?? {}), drawnDay: day, heldDay: day } }, said, party: effects };
    };

    /* A festival, on its first evening of the season, comes before anything. */
    const festival = festivalDue(base, day);
    if (festival) {
        let next: Base = { ...base, tavern: { ...record, festivals: [...(record.festivals ?? []), festival.key] } };
        const trader: Visitor = { id: `visitor_${day}_festival`, kind: 'trader', arrivedDay: day };
        const room = (next.visitors ?? []).length < MOST_WAITING;
        if (room) next = { ...next, visitors: [...(next.visitors ?? []), trader] };
        return held('festival', next, `${base.name} keeps the ${festival.name}: the stationed are merry for days${room ? ', and a trader comes for it' : ''}.`);
    }

    if (!rng.derive('evening').bool(EVENING_CHANCE + (hasInnkeeper(base) ? INNKEEPER_EVENING : 0))) return null;

    /* What kind, by weight: a good tavern makes good evenings likelier, low spirits a brawl. */
    const quality = eveningQuality(base);
    const good = 1 + quality;
    const rowdy = averageMorale(base) < ROWDY_MORALE ? 3 : Math.max(0.25, 1 - quality / 2);
    const homecoming = (base.raidsWon ?? 0) > (record.raidsSeen ?? 0) || (record.drawnDay !== undefined && day - record.drawnDay >= LONG_AWAY);
    const event = rng.derive('kind').pickWeighted<TavernEventId>([
        { value: 'feast', weight: homecoming ? 4 * good : 0 },
        { value: 'bards_night', weight: 2 * good },
        { value: 'storytelling', weight: 2 * good },
        { value: 'drinking_contest', weight: 1 },
        { value: 'arm_wrestling', weight: 1 },
        { value: 'brawl', weight: rowdy },
        { value: 'recruit', weight: recruitsCome(base) ? 1.5 * good : 0 }
    ]);
    return supplied(event, { ...options, day, rng: rng.derive('play') }, held);
};

/** The evening played out, or `null` where it cannot be supplied: then it does not happen. */
const supplied = (
    event: TavernEventId,
    options: { base: Base; day: number; party: Character[]; items: Item[]; worldSeed: number; discovered: string[]; rng: Rng },
    held: (event: TavernEventId, next: Base, said: string, effects?: PartyEffects) => Evening
): Evening | null => {
    const { base, day, party, items, rng } = options;
    const record = { ...(base.tavern ?? {}), raidsSeen: base.raidsWon ?? 0 };
    const at: Base = { ...base, tavern: record };
    switch (event) {
        case 'feast': {
            const wanted = Math.max(FEAST_FOOD_LEAST, party.length + stationsAt(base).length);
            const food = foodIn(base, items);
            if (food.reduce((sum, [, count]) => sum + count, 0) < wanted) return null;
            let next = at;
            let left = wanted;
            food.forEach(([id, count]) => {
                if (left <= 0) return;
                const taken = takeItems(next, id, Math.min(count, left));
                next = taken.base;
                left -= taken.taken;
            });
            return held('feast', next, `A feast at ${base.name}'s tavern, ${wanted} dishes from the store: the stationed are merry, and the party sleeps well on it.`,
                { rested: { name: 'A feast', tier: 1, bonuses: { constitution: 1, strength: 1 } } });
        }
        case 'bards_night':
            return held('bards_night', at, `A bard passing through plays at ${base.name}'s tavern all evening; the party learns a verse or two of the old roads.`, { experience: BARD_EXPERIENCE });
        case 'storytelling': {
            const place = rumourFor(base, options.worldSeed, [...options.discovered, ...(base.rumours ?? []).map(one => one.locationId)]);
            if (!place) return held('storytelling', at, `Stories round ${base.name}'s hearth: old ones, and nothing new.`);
            const rumour = { locationId: place.id, name: place.name, kind: place.kind, at: place.position, heardDay: day };
            return held('storytelling', { ...at, rumours: [...(at.rumours ?? []), rumour] },
                `Stories round ${base.name}'s hearth: someone swears to ${place.name}, ${directionTo(base.position, place.position)} of here.`);
        }
        case 'drinking_contest':
        case 'arm_wrestling': {
            const drinking = event === 'drinking_contest';
            if (drinking && countNamed(base, 'Ale', items) < CONTEST_ALE) return null;
            const who = bestAt(party, drinking ? 'constitution' : 'strength');
            if (!who) return null;
            const roll = rng.int(1, 20) + score(who, drinking ? 'constitution' : 'strength');
            const won = roll >= CONTEST_DC;
            const next = drinking ? takeNamed(at, 'Ale', CONTEST_ALE, items) : at;
            const what = drinking ? 'drinking contest' : 'arm-wrestling match';
            return held(event, next, won
                ? `${capital(withArticle(what))} at ${base.name}'s tavern: ${who.name} wins it, and ${CONTEST_PURSE} copper.`
                : `${capital(withArticle(what))} at ${base.name}'s tavern: ${who.name} loses it, cheerfully.`, won ? { copper: CONTEST_PURSE } : {});
        }
        case 'brawl': {
            const who = bestAt(party, 'strength', 'athletics');
            if (!who) return null;
            const won = rng.int(1, 20) + score(who, 'strength', 'athletics') >= BRAWL_DC;
            if (won) return held('brawl', at, `A brawl breaks out at ${base.name}'s tavern; ${who.name} ends it, and the place is the merrier for it.`);
            /* Lost: bruises, and no cheer. */
            return { event: 'brawl', base: { ...at, tavern: { ...record, drawnDay: day, heldDay: day } }, said: `A brawl breaks out at ${base.name}'s tavern, and the party comes off worst: bruises all round.`, party: { bruises: BRUISES } };
        }
        case 'recruit': {
            if (tavernComfort(base) < RECRUIT_COMFORT || (base.visitors ?? []).length >= MOST_WAITING) return null;
            const recruit: Visitor = { id: `visitor_${day}_bar`, kind: 'recruit', arrivedDay: day, joins: rng.derive('joins').bool(JOIN_SHARE) };
            return held('recruit', { ...at, visitors: [...(at.visitors ?? []), recruit] }, `Someone at the bar of ${base.name}'s tavern wants a word with the party. They will wait to be seen.`);
        }
        case 'festival':
            return null;
    }
};

/** The base marked drawn for a day: a quiet night, or one that could not be supplied. */
export const markDrawn = (base: Base, day: number): Base => ({ ...base, tavern: { ...(base.tavern ?? {}), drawnDay: Math.floor(day) } });
