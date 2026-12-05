/**
 * Morale — the plan's *Comfort & morale*, its members.
 *
 * Each stationed member's morale (`BaseStation.morale`, 0 to `MORALE_MOST`) is worked out from
 * what the base has for them, as it is caught up each day (`moraleOf`), and never from time
 * passing, the party being away, or want of food:
 *
 * | Raises it | Lowers it |
 * | --- | --- |
 * | A bed in a room, more the more comfortable (`Comfort.ts`) | No bed: sleeping outside |
 * | A Cooking team at work, with food in the store | Raiders holding the ground: a raid lost |
 * | Raids won | Being hurt |
 * | A role they are good at | A role they are bad at |
 * | Decor about the base, a hearth, and the season's dressing in its season | |
 * | Good cheer from an evening at the tavern, for its days (`Tavern.ts`) | |
 *
 * Morale scales what they do (`moraleFactor`): at the top, a fifth more; at the bottom, a fifth
 * less; and below `STOPS_WORKING` they stop working until things improve (they are idle for
 * their role, and it says so). High morale also mends them faster (`recoveryFor`). Nobody ever
 * leaves over morale.
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Season } from '../../world/types/Weather';
import { Base, BaseStation } from '../types/Base';
import { decorDef } from '../data/Decor';
import { ROLES } from '../data/Roles';
import { comfortsOf } from './Comfort';
import { roleOf, memberScore, staffOf } from './Roles';
import { goodsOf } from './Goods';
import { classOfItem } from './Goods';
import { layersOf } from './BaseTiles';
import { activeInjuries } from '../../character-builder/utils/Injuries';

export const MORALE_MOST = 10;
/** Where a member starts: unremarkable. */
export const MORALE_START = 5;
/** Below this they stop working. */
export const STOPS_WORKING = 2;
/** How much morale moves what they do: a fifth either way at the ends. */
export const MORALE_SWING = 0.2;

const NO_BED = -2;
const BED = 1;
const COMFORT_PER_POINT = 1 / 4;
const COMFORT_MOST = 3;
const FED = 1;
const RAID_LOST = -3;
const RAID_WON = 1;
const RAIDS_WON_MOST = 2;
const HURT = -2;
const GOOD_AT = 1;
const BAD_AT = -1;
const DECOR_PER_POINT = 1 / 6;
const DECOR_MOST = 2;
const IN_SEASON = 1;

/** A score of this is good at a role; one below ordinary is bad at it. */
const GOOD_SCORE = 2;
const BAD_SCORE = 0.8;

export interface MoraleReport {
    morale: number;
    /** Where it comes from, for the overview. */
    notes: string[];
}

/** The base's decor, as comfort points, and whether any is of this season. */
const decorAbout = (base: Base, season: Season): { points: number; inSeason: boolean } => {
    let points = 0;
    let inSeason = false;
    layersOf(base).forEach(layer => Object.values(layer.chunks).forEach(chunk => Object.values(chunk.tiles ?? {}).forEach(tile => {
        if (tile.state !== 'built') return;
        const def = decorDef(tile.recipe);
        if (!def) return;
        points += def.comfort;
        if (def.season === season) inSeason = true;
    })));
    return { points, inSeason };
};

/**
 * A stationed member's morale from what the base has (see the header). The bedrooms' beds are
 * shared out first stationed first, as `Comfort.comfortsOf` shares them.
 */
export const moraleOf = (options: {
    base: Base; station: BaseStation; who: Character | undefined; people: Map<string, Character>; items: Item[]; season: Season;
    /** The day, for good cheer that lasts some days (`Base.cheer`). */
    day?: number;
}): MoraleReport => {
    const { base, station, who, people, items, season, day } = options;
    const notes: string[] = [];
    let morale = MORALE_START;
    const add = (points: number, note: string) => { if (points !== 0) { morale += points; notes.push(`${note} ${points > 0 ? '+' : '\u2212'}${Math.abs(points)}`); } };

    /* A bed, and the room it is in. */
    const rooms = comfortsOf(base, 0);
    const index = (base.stationed ?? []).findIndex(one => one.characterId === station.characterId);
    let bedsBefore = 0;
    let room: typeof rooms[number] | null = null;
    for (const one of rooms) {
        if (index >= bedsBefore && index < bedsBefore + one.beds) { room = one; break; }
        bedsBefore += one.beds;
    }
    if (room) {
        add(BED, 'a bed');
        add(Math.min(COMFORT_MOST, Math.round(room.comfort * COMFORT_PER_POINT)), 'its comfort');
    } else {
        add(NO_BED, 'no bed');
    }

    /* Meals: a Cooking team at work, with food to cook. */
    const cooks = staffOf(base, 'cook', people);
    const food = Object.entries(goodsOf(base).items).some(([id, count]) => count > 0 && classOfItem(items.find(item => item.id === id)) === 'food');
    if (cooks.length > 0 && food) add(FED, 'meals');

    /* Raids. */
    if (base.raid?.status === 'left_over') add(RAID_LOST, 'raiders on the ground');
    add(Math.min(RAIDS_WON_MOST, base.raidsWon ?? 0) * RAID_WON, 'raids won');

    /* Hurt. */
    if (who && (who.currentHealth < who.maxHealth || activeInjuries(who).length > 0)) add(HURT, 'hurt');

    /* The role, and how good they are at it. */
    const role = roleOf(station);
    if (who && role) {
        const score = memberScore(who, role);
        if (score >= GOOD_SCORE) add(GOOD_AT, `good at ${ROLES[role].name.toLowerCase()}`);
        else if (score < BAD_SCORE) add(BAD_AT, `poor at ${ROLES[role].name.toLowerCase()}`);
    }

    /* Decor about, and the season's. */
    const decor = decorAbout(base, season);
    add(Math.min(DECOR_MOST, Math.floor(decor.points * DECOR_PER_POINT)), 'decor');
    if (decor.inSeason) add(IN_SEASON, "the season's dressing");

    /* Good cheer from the tavern, while it lasts. */
    if (base.cheer && day !== undefined && day <= base.cheer.until) add(base.cheer.points, base.cheer.why);

    return { morale: Math.max(0, Math.min(MORALE_MOST, morale)), notes };
};

/** What a member's work is multiplied by, for their morale: unremarkable is 1. */
export const moraleFactor = (morale: number | undefined): number =>
    1 + ((morale ?? MORALE_START) - MORALE_START) / (MORALE_MOST - MORALE_START) * MORALE_SWING;

/** Whether a member's morale has them stopped: idle for their role until it improves. */
export const stoppedByMorale = (station: BaseStation): boolean => (station.morale ?? MORALE_START) < STOPS_WORKING;

/** How much faster a member mends at a base, for their morale: a fifth faster at the top. */
export const recoveryFor = (morale: number | undefined): number => Math.max(1, moraleFactor(morale));

/** The share of their health a stationed member standing mends in a day at the base, before morale. */
export const MEND_SHARE = 0.1;

/** How much slower the downed mend than the standing: they come round first. */
export const DOWNED_RATE = 0.5;

/**
 * A hurt member mends a little each day at the base, faster in good spirits (`recoveryFor`).
 * The downed too, at half the rate: they come round in a day or two and mend on from there. A
 * Healer makes them whole at once (`Departure.tend`). Without this a member downed in a lost raid
 * stayed at 0 for good (the Phase 3 gate playtest). A copy, or the same one unhurt.
 */
export const mendByMorale = (who: Character, morale: number | undefined, days: number): Character => {
    if (who.currentHealth >= who.maxHealth || days <= 0) return who;
    const rate = who.currentHealth <= 0 ? DOWNED_RATE : 1;
    const mended = Math.ceil(who.maxHealth * MEND_SHARE * rate * recoveryFor(morale) * days);
    return { ...who, currentHealth: Math.min(who.maxHealth, who.currentHealth + mended) };
};

/** A word for a morale, for the overview. */
export const moraleWord = (morale: number | undefined): string => {
    const value = morale ?? MORALE_START;
    if (value >= 9) return 'high spirits';
    if (value >= 7) return 'content';
    if (value >= 4) return 'steady';
    if (value >= STOPS_WORKING) return 'low';
    return 'wretched, and not working';
};
