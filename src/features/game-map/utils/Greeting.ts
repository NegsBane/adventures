/**
 * Who says what in a street, settled for all of it at once (`data/Greetings.ts`).
 *
 * Each person has a few lines, one for each time they are spoken to. They go around in a fixed
 * order, and everybody takes a line that fits them, their trade and the day and that has been
 * taken the least so far. So a neighbor's line comes again only once everything else that fits has
 * been said, and the same street on the same kind of day always says the same.
 */

import { createRng, hashSeed } from '../../../shared/utils/Rng';
import { SettlementTraits, SettlementTrait } from '../../world/utils/SettlementTraits';
import { hasOwnVoice, voiceFor } from '../data/TownVoices';
import { GREETINGS, HourOfDay, Lately, Temper, TEMPERS, When } from '../data/Greetings';
import { npcLooks, tradeGroupOf } from './NpcPortraits';

/** The day somebody is spoken to on, and the town it is in. */
export interface Moment {
    town: string;
    season: string;
    weather: string;
    hour: HourOfDay;
    population?: number;
    faction?: string;
    traits?: SettlementTraits;
    lately: Partial<Record<Lately, string>>;
    /** What the power that holds the town is called, and the party's own base. */
    holderName?: string;
}

/** Somebody who can be spoken to. */
export interface Speaker {
    id: string;
    name: string;
    role?: string;
    /** Whether they are only passing through (`Strangers.ts`). */
    traveler?: boolean;
}

/** How many different things one person has to say before they begin again. */
export const LINES_EACH = 5;
/** A trait this high is what the town is known for. */
const KNOWN_FOR = 4;

/** An hour of the clock, 0 to 24, in words. */
export const partOfDay = (hour: number): HourOfDay =>
    (hour < 5 || hour >= 21 ? 'night' : hour < 10 ? 'morning' : hour < 17 ? 'day' : 'evening');

/** What somebody is like, always the same: read off their name, as their face is. */
export const temperOf = (name: string): Temper => TEMPERS[hashSeed(`temper:${name}`) % TEMPERS.length];

/** Whether they are old, by the gray hair they are drawn with, or young. */
export const ageOf = (name: string, role?: string): 'old' | 'young' | undefined => {
    if (npcLooks(name, role).hair === '#b8b4ae') return 'old';
    return hashSeed(`young:${name}`) % 6 === 0 ? 'young' : undefined;
};

const fits = (when: When, who: Speaker, moment: Moment): boolean => {
    const group = who.traveler ? 'traveler' : tradeGroupOf(who.role);
    if (when.trade && !when.trade.includes(group)) return false;
    if (when.age && ageOf(who.name, who.role) !== when.age) return false;
    if (when.temper && temperOf(who.name) !== when.temper) return false;
    if (when.season && !(when.season as string[]).includes(moment.season)) return false;
    if (when.weather && !(when.weather as string[]).includes(moment.weather)) return false;
    if (when.hour && !when.hour.includes(moment.hour)) return false;
    if (when.faction && when.faction !== moment.faction) return false;
    if (when.size === 'small' && !(moment.population !== undefined && moment.population < 300)) return false;
    if (when.size === 'large' && !((moment.population ?? 0) >= 1500)) return false;
    if (when.trait && !((moment.traits?.[when.trait as SettlementTrait] ?? 0) >= KNOWN_FOR)) return false;
    if (when.lately && !moment.lately[when.lately]) return false;
    /* Nobody speaks of themselves as of somebody the party has helped. */
    if (when.lately === 'job' && moment.lately.job === who.name) return false;
    /* Whoever is passing through knows nothing of the town's own affairs. */
    return !(who.traveler && !when.trade && (when.age || when.faction || when.trait || when.size || when.lately));
};

const filled = (line: string, moment: Moment): string => line
    .replace(/\{town\}/g, moment.town)
    .replace(/\{cleared\}/g, moment.lately.cleared ?? '')
    .replace(/\{giver\}/g, moment.lately.job ?? '')
    .replace(/\{base\}/g, moment.lately.raid ?? '')
    .replace(/\{holder\}/g, moment.holderName ?? '')
    .replace(/^[a-z]/, first => first.toUpperCase());

/** How much a line is made for somebody: the more it asks of them and the day, the sooner they say it. */
const madeFor = (when: When): number =>
    Object.keys(when).length + (when.trade ? 1 : 0) + (when.lately ? 2 : 0) + (when.weather ? 0.5 : 0);

/** The lines of everybody here, by their id. */
export const greetingsOf = (people: Speaker[], moment: Moment, seed: number): Map<string, string[]> => {
    const used = new Map<string, number>();
    const said = new Map<string, string[]>();
    const order = [...people].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const pools = order.map(who => {
        const rng = createRng(seed).derive(`greeting:${who.id}`);
        const own = who.traveler ? [] : hasOwnVoice(who.role) ? voiceFor(who.role).lines : [];
        const written = GREETINGS.filter(one => fits(one.when, who, moment))
            .flatMap(one => one.lines.map(line => ({ line: filled(line, moment), rank: rng.next() - 0.16 * madeFor(one.when) })));
        /* Their own trade's words come first, or a smith would talk like anybody. */
        return { who, pool: [...own.map(line => ({ line, rank: rng.next() - 0.7 })), ...written].sort((a, b) => a.rank - b.rank) };
    });

    for (let turn = 0; turn < LINES_EACH; turn++) {
        pools.forEach(({ who, pool }) => {
            const mine = said.get(who.id) ?? [];
            let best: string | null = null;
            let least = Infinity;
            for (const { line } of pool) {
                const often = used.get(line) ?? 0;
                if (often >= least || mine.includes(line)) continue;
                best = line;
                least = often;
                if (often === 0) break;
            }
            if (best === null) return;
            used.set(best, least + 1);
            said.set(who.id, [...mine, best]);
        });
    }
    return said;
};
