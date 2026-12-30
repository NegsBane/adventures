/**
 * Sleeping at a base — the plan's *Rest*.
 *
 * A bed at a base gives the rest an inn gives (`useGameSession.restParty`): everyone whole,
 * injuries mended, focus and a wand's charge back, conditions gone. It costs no coin. A day
 * passes, and the party wakes in the morning.
 *
 * Any bed will do: the charter's bedroll by the fire, or a bed built since. The party sleeps from
 * beside one, as it opens the store from beside the chest.
 *
 * It mends everybody there: those stationed at the base as well as the party, the downed back on
 * their feet. They have beds of their own, and it was strange to find somebody lying in their blood
 * beside a party that had slept (`restInBed` is the night for one of them).
 *
 * Not with enemies about: anything hostile still standing within `REST_CLEAR_OF` tiles of the
 * party — a den's survivors, say — keeps it awake.
 */

import { CellType } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Character } from '../../character-builder/types/Character';
import { healInjuries } from '../../character-builder/utils/Injuries';
import { Item } from '../../items/types/Item';
import { maxFocusOf } from '../../magic/utils/Casting';
import { clearConditions } from '../../magic/utils/Conditions';
import { rechargeOvernight } from '../../magic/utils/Gear';

/** The cells a party can sleep in at a base. */
export const BED_CELLS: ReadonlySet<CellType> = new Set<CellType>(['bed', 'bedroll']);

export const isBedCell = (type: CellType | undefined): boolean => type !== undefined && BED_CELLS.has(type);

/** A night in a base bed: one day, as a night at an inn. */
export const BASE_REST_DAYS = 1;

/** How near anything hostile has to be, in tiles, to keep the party from sleeping. */
export const REST_CLEAR_OF = 8;

/**
 * A night in a bed: whole, with their injuries mended, their focus back, and bleeding, poison and
 * every other condition gone. A copy.
 */
export const restInBed = (who: Character, items: Item[]): Character => {
    const rested: Character = { ...who, currentHealth: who.maxHealth, focus: maxFocusOf(who), tendedSinceRest: undefined };
    healInjuries(rested);
    clearConditions(rested);
    rechargeOvernight(rested, items);
    return rested;
};

/** Why the party cannot sleep here now, or `null` if it can. */
export const restRefusal = (map: MapInstance): string | null => {
    const party = map.entities.filter(one => one.faction === 'party' && !one.incapacitated);
    if (party.length === 0) return 'Nobody is standing to go to bed.';
    const near = map.entities.some(one => one.faction === 'hostile' && !one.incapacitated
        && party.some(member => Math.max(
            Math.abs(member.position.x - one.position.x),
            Math.abs(member.position.y - one.position.y)) <= REST_CLEAR_OF));
    return near ? 'Not with enemies this close. Deal with them, or get further away.' : null;
};
