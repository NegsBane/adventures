/**
 * The guild's roster of hireable mercenaries.
 *
 * This is the *secondary* recruitment route. ADR-009 makes exploration and discovery the
 * primary one, so the guild exists to fill a specific gap in a party rather than to be the
 * main way it grows.
 *
 * ## Charter constraints
 *
 * - **Deterministic acquisition, no gacha.** A guild's roster is a pure function of its
 *   location seed, so a given settlement always offers the same people. Wanting a
 *   particular kind of companion means travelling somewhere specific, never re-rolling.
 * - **Gold is not a survival tax.** Hiring costs gold because a mercenary is a luxury —
 *   the game is completable without ever hiring one.
 *
 * Life Events are the hook the quest system reads in Slice 5: a mercenary exiled from
 * Oakhaven gives the party a reason to go to Oakhaven.
 */

import { Character, LifeEvent } from '../../character-builder/types/Character';
import { withOwnLooks } from '../../character-builder/utils/Appearances';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { advanceToLevel } from '../../character-builder/utils/ExperienceSystem';
import { RACES } from '../../character-builder/data/Races';
import { CLASSES } from '../../character-builder/data/Classes';
import { PROFESSIONS } from '../../character-builder/data/Professions';
import { BACKGROUNDS } from '../../character-builder/data/Backgrounds';
import { Price } from '../../items/types/Item';
import { Rng } from '../../../shared/utils/Rng';
import { sexOfName } from '../../game-map/data/Names';
import { withBestWeapon } from '../../character-builder/utils/StartingEquipment';

const HIRE_NAMES = [
    'Bram', 'Edda', 'Corwin', 'Maerwyn', 'Halvard', 'Ysolde', 'Rurik', 'Nesta',
    'Osric', 'Gwenllian', 'Aldous', 'Sefa', 'Godwin', 'Aelfric', 'Mildreth', 'Cuthbert'
];

/**
 * Life-event templates.
 *
 * `{home}` is filled with a settlement name, giving the event a place in the world that a
 * quest can later point at.
 */
const LIFE_EVENTS: Array<{ id: string; template: string; usesHome: boolean }> = [
    { id: 'exiled', template: 'Exiled from {home}, and not inclined to explain why.', usesHome: true },
    { id: 'debt', template: 'Owes money to the wrong people in {home}.', usesHome: true },
    { id: 'survivor', template: 'The only one who walked out of {home} that winter.', usesHome: true },
    { id: 'deserter', template: 'Left a garrison at {home} in the night.', usesHome: true },
    { id: 'heir', template: 'Has a claim to something in {home} that nobody honours.', usesHome: true },
    { id: 'hunted', template: 'Something followed them out of {home}.', usesHome: true },
    { id: 'oath', template: 'Swore an oath they have not yet been able to keep.', usesHome: false },
    { id: 'grief', template: 'Buried someone and has not said the name since.', usesHome: false },
    { id: 'coin', template: 'Fights for coin and is honest about it.', usesHome: false },
    { id: 'faith', template: 'Believes rather more than is currently fashionable.', usesHome: false }
];

const HOME_NAMES = [
    'Oakhaven', 'Blackmoor', 'Greyford', 'Stonewatch', 'Elmsgate', 'Thornwick',
    'Coldharbour', 'Ravensmarch', 'Duncastle', 'Fallowmere'
];

export const generateLifeEvent = (rng: Rng): LifeEvent => {
    const template = rng.pick(LIFE_EVENTS);
    const homeName = template.usesHome ? rng.pick(HOME_NAMES) : undefined;

    return {
        id: template.id,
        summary: homeName ? template.template.replace('{home}', homeName) : template.template,
        homeName
    };
};

export interface HireOffer {
    character: Character;
    cost: Price;
    /**
     * Which offer this is — the town, the week and the slot — for remembering it was taken.
     * The character's id cannot do that job: it is minted fresh every time the roster is built.
     * Empty for an offer made outside a guild roster.
     */
    key: string;
}

/** Cost scales with level; deliberately affordable, since hiring is optional. */
const costForLevel = (level: number): Price => ({
    gold: 10 + (level - 1) * 15,
    silver: 0,
    copper: 0
});

/**
 * Generate one hireable mercenary.
 *
 * Reuses `createBaseCharacter`, so a hire gets the same attribute, skill and equipment
 * pipeline as a player character — which is what makes them a real party member rather than
 * a stat block.
 */
export const generateHire = (rng: Rng, level = 1): HireOffer => {
    const character = CharacterStorage.createBaseCharacter(
        rng.pick(HIRE_NAMES),
        'ai',
        rng.pick(RACES).id,
        rng.pick(CLASSES).id,
        rng.pick(PROFESSIONS).id,
        rng.pick(BACKGROUNDS).id,
        // No specific portrait: the resolver picks one matching the race, stable per name.
        ''
    );

    /* Who is on the books is who comes along: the roster is built anew at every look, and an id with it. */
    character.sex = sexOfName(character.name);
    withOwnLooks(character, rng);

    /* Levelled properly, not labelled — see `advanceToLevel`. */
    advanceToLevel(character, level);
    withBestWeapon(character);
    character.lifeEvent = generateLifeEvent(rng.derive('life'));

    return { character, cost: costForLevel(character.level), key: '' };
};

/**
 * The roster a guild is offering.
 *
 * Pure in the location seed, so the same settlement always offers the same people however
 * often the player returns — deterministic acquisition, not a slot machine.
 */
/**
 * The most people a guild will ever have on its books at once.
 *
 * One. A settlement is not a hiring hall — the guildmaster's own line is "everyone worth
 * hiring is already hired", and the roster is built to make that true most of the time.
 */
export const MAX_ROSTER = 1;

/**
 * How often a guild has anybody at all.
 *
 * Low, because filling a party is meant to take days of play rather than one circuit of the
 * market. Combined with `TownNpcs.RECRUIT_CHANCE`, a party grows at the pace of travel:
 * you find someone, or you do not, and either way you move on.
 */
export const HIRE_AVAILABLE_CHANCE = 0.3;

/**
 * The roster a guild is offering, on a given day.
 *
 * Seeded on the location **and the day**, which is a deliberate change from "pure in the
 * location seed". A fixed roster meant a guild that had nobody had nobody forever, which
 * made the building pointless to revisit; keying on the day gives a reason to come back
 * without making it a slot machine — the cost of another look is the days it takes, and
 * the same day always shows the same person.
 */
export const generateGuildRoster = (options: {
    locationSeed: number;
    rng: Rng;
    partyLevel?: number;
    /** Day of the run. Rosters turn over as the calendar does. */
    day?: number;
    size?: number;
}): HireOffer[] => {
    const { rng, partyLevel = 1, day = 0, size = MAX_ROSTER, locationSeed } = options;

    // A week is long enough that checking back is a decision, short enough that a run
    // spanning seasons will see the books change several times.
    const week = Math.floor(day / 7);
    const stream = rng.derive(`roster:${week}`);

    if (!stream.bool(HIRE_AVAILABLE_CHANCE)) return [];

    return Array.from({ length: Math.max(0, size) }, (_, index) => {
        const hireStream = stream.derive(`hire:${index}`);
        // A spread around the party's level, so anyone who *is* there is worth taking.
        const level = Math.max(1, partyLevel + hireStream.int(-1, 1));
        return { ...generateHire(hireStream, level), key: `${locationSeed}:${week}:${index}` };
    });
};

export const canAfford = (purse: Price, cost: Price): boolean => {
    const toCopper = (price: Price) => price.copper + price.silver * 10 + price.gold * 100;
    return toCopper(purse) >= toCopper(cost);
};

export const deduct = (purse: Price, cost: Price): Price => {
    const toCopper = (price: Price) => price.copper + price.silver * 10 + price.gold * 100;
    let remaining = Math.max(0, toCopper(purse) - toCopper(cost));

    const gold = Math.floor(remaining / 100);
    remaining %= 100;
    const silver = Math.floor(remaining / 10);
    return { gold, silver, copper: remaining % 10 };
};
