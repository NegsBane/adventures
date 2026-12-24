/**
 * Not being noticed, and noticing anyway.
 *
 * Two halves of one mechanic, built together because neither is visible without the other.
 * `Awareness.ts` decided what a monster had spotted using one number — `SIGHT_RANGE`, nine
 * cells, the same for a mailed knight and a barefoot scout — so a party had no way to
 * influence whether a fight started. And `keenSenses`, read off a creature's abilities since
 * the trait vocabulary was written, cancelled elusiveness in combat and nothing else: a thing
 * that hunts by smell was exactly as easy to creep past as a thing that hunts by eye.
 *
 * ## How far away you are noticed
 *
 * Everything here moves one number: the range at which an observer notices a particular
 * target. Nine cells is still the default and the ceiling. Stealth subtracts from it, and
 * keen senses put it back.
 *
 * A **range** rather than a roll, deliberately. A roll would make sneaking a thing that
 * sometimes works, discovered only after it has failed; a range is a fact the player can see
 * on the sheet and plan around, which is the charter's in-game-clarity line. It is also
 * stable — walking back and forth across a threshold does not re-roll whether you were seen.
 *
 * ## What makes somebody hard to notice
 *
 * Four things, the first three already in the game before any of them were read:
 *
 * - The **stealth skill**, which has existed in `SKILLS` since skills existed and had no
 *   caller anywhere in the repository.
 * - **Elusiveness**, off the race's abilities — `Shadow Camouflage`, `Camouflage`, `Incorporeal`.
 * - **What they are carrying**. A heavy load is loud, and this is the first thing in the game
 *   that makes encumbrance cost something other than movement.
 * - **What they are wearing for it** — a black hood, silk slippers (`StealthGear.ts`).
 *
 * ## The party moves at the pace of its loudest member
 *
 * A party's stealth is its **worst** member's, which is the only honest reading: the scout
 * creeping ahead does not help if the knight behind them is in plate. That also keeps the
 * mechanic legible — one number for the party, shown on the sheet, changed by the obvious
 * things.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { traitsOf } from '../../character-builder/utils/Abilities';
import { wornStealth } from '../../items/utils/StealthGear';
import { calculateWeightLoad, WeightLoadCategory } from '../../character-builder/utils/WeightSystem';
import { SIGHT_RANGE } from './Awareness';
import { MapGrid } from './MapGrid';
import { Position } from '../../room-editor/types/Room';

/**
 * The closest anything is ever noticed from.
 *
 * A floor on the whole mechanic, and the thing that stops it becoming invisibility. Something
 * standing next to you has seen you, whatever you are wearing and however good you are — and
 * a party that could walk through a room untouched would have opted out of the game rather
 * than played it well.
 */
export const MINIMUM_NOTICE = 3;

/** The most stealth can ever take off, before the floor above applies. */
export const MAX_CONCEALMENT = 5;

/**
 * What picking your way costs, and what it buys.
 *
 * Half your movement for two cells of concealment. Stealth was entirely a **build** —
 * the skill you trained, the race you are, the armour you bought — and a number you can
 * only change between dungeons is not a decision, it is a stat. This is the version you
 * make in the moment, with the cost paid in the currency the moment actually has.
 *
 * Two cells rather than four: it has to be worth taking and must not be strictly better
 * than training the skill, or the skill stops meaning anything. And it stacks with
 * everything else under the same `MAX_CONCEALMENT` ceiling, so a careful scout is at the
 * floor rather than invisible.
 */
export const CAREFUL_CONCEALMENT = 2;

/** What is left of your movement while you are doing it. Halved, rounded up. */
export const carefulBudget = (cells: number): number => Math.max(1, Math.ceil(cells / 2));

/**
 * What standing against something is worth.
 *
 * Concealment was entirely about *what you are* and *what you are doing*, and said
 * nothing about **where you are standing** — a party in the middle of a hall and a party
 * pressed into a doorway were noticed at the same range. That is the one term a player
 * changes without spending anything, and it is what gives the careful stance somewhere
 * to be used deliberately rather than held all the way down a corridor.
 *
 * One cell, not two. Cover is the cheapest of the three terms to obtain — the map is
 * full of walls — so it must be the smallest, or the skill and the stance stop mattering.
 */
export const COVER_CONCEALMENT = 1;

/** The most worn stealth gear can add to a character's concealment. */
export const MAX_WORN_CONCEALMENT = 2;

/**
 * Whether this cell has something solid against it.
 *
 * Any of the eight neighbours being unwalkable counts, including the diagonals: the
 * question is whether there is something to put your back to, and a corner is the best
 * cover on the map rather than the worst.
 *
 * Off the **terrain**, not `isEnterable` — a companion standing beside you is not cover,
 * and counting them would mean a party in single file concealed itself by existing.
 */
export const inCover = (grid: MapGrid, at: Position): boolean => {
    for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
            if (dx === 0 && dy === 0) continue;
            if (!grid.isWalkable({ x: at.x + dx, y: at.y + dy })) return true;
        }
    }
    return false;
};

/**
 * How many cells of sight this character takes away from whoever is looking.
 *
 * Skill first, because it is the thing a player builds toward on purpose. Trait second,
 * because it is what they are. Load last, and it is the only term that can be negative.
 *
 * A negative total **cancels stealth rather than creating the opposite of it**. Nine
 * cells is the ceiling as well as the default: a clanking knight is noticed at nine, the
 * same as anybody else, and never further. That is not squeamishness — `combatantsFor`
 * enrols whatever can see the party, so a creature noticing them from eleven cells could
 * join a fight from outside the range at which the party can see it, which is the arena
 * bug `Awareness.ts` was written to end. The armour costs a rogue their sneaking, which
 * is the trade worth having, and nothing more.
 */
export const concealmentOf = (
    character: Character,
    items: Item[] = [],
    /** Whether the party is picking its way rather than walking. */
    careful = false,
    /** Whether they have something solid at their back — see `inCover`. */
    covered = false
): number => {
    const skill = character.skills?.stealth;
    const trained = skill ? Math.floor((skill.level + skill.bonus) / 2) : 0;

    const traits = traitsOf(character);
    const natural = traits.elusive > 0 ? 2 : 0;

    const load = calculateWeightLoad(character, items).category;
    const noisy = load === WeightLoadCategory.OVERBURDENED ? -3
        : load === WeightLoadCategory.HEAVY ? -2
            : 0;

    const picking = careful ? CAREFUL_CONCEALMENT : 0;
    const behind = covered ? COVER_CONCEALMENT : 0;

    /*
     * What they have on for it: a black hood, soft slippers — see `items/utils/StealthGear.ts`.
     * Two cells at most, the size of the careful stance, so dressing for it is worth doing and
     * never better than learning how.
     */
    const dressed = Math.min(MAX_WORN_CONCEALMENT, wornStealth(character, items));

    return Math.min(MAX_CONCEALMENT, trained + natural + noisy + picking + behind + dressed);
};

/**
 * The party's concealment: the worst of them.
 *
 * Not the average and not the leader's. A file of six moves as quietly as its noisiest
 * member, and any other rule would let a player park the knight at the back and creep.
 */
export const partyConcealment = (
    party: Character[],
    items: Item[] = [],
    careful = false,
    covered = false
): number =>
    party.length === 0
        ? 0
        : Math.min(...party.map(member => concealmentOf(member, items, careful, covered)));

/**
 * How far away `observer` notices `target`.
 *
 * The one function `Awareness.ts` asks. Keen senses skip the subtraction entirely rather than
 * reducing it: a hard counter is right here for the reason it is right in combat — a partial
 * one would be invisible against a range of nine, and the counter belongs to *the party* as
 * often as to the monster, since a party with a keen-nosed companion is the one that cannot
 * be crept up on.
 */
export const noticeRange = (
    observer: Character | undefined,
    target: Character | undefined,
    items: Item[] = [],
    careful = false,
    covered = false
): number => {
    if (!target) return SIGHT_RANGE;
    if (observer && traitsOf(observer).keenSenses) return SIGHT_RANGE;

    /* Clamped at both ends: never closer than `MINIMUM_NOTICE`, never further than sight. */
    const hidden = Math.max(0, concealmentOf(target, items, careful, covered));
    return Math.max(MINIMUM_NOTICE, SIGHT_RANGE - hidden);
};

/** The sentence for the sheet, so the number is never a hidden stat. */
export const describeConcealment = (cells: number): string => {
    if (cells > 0) {
        return `Hard to notice: seen from ${Math.max(MINIMUM_NOTICE, SIGHT_RANGE - cells)} `
            + `cells rather than ${SIGHT_RANGE}. Anything with keen senses finds you anyway.`;
    }
    if (cells < 0) {
        return `Too loaded to move quietly — noticed from the full ${SIGHT_RANGE} cells.`
            + ' Dropping weight would buy back any stealth you have.';
    }
    return `Noticed from ${SIGHT_RANGE} cells, like most people.`;
};
