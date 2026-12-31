/**
 * How much more there is to a great creature than to a common one.
 *
 * A monster's health came from its class and its level alone, so everything from a goblin to a
 * demon prince three times a man's height had two dozen points of it, and paid the same for its
 * death. The prince at the bottom of a dungeon fell in fourteen seconds and left less than a
 * swarm of bats does. What the roster says of a kind, its threat and its size, counts here.
 *
 * Health rather than harder blows, for the reason `Bosses.BOSS_HEALTH` gives: a longer fight has
 * decisions in it, and one that hits twice as hard takes them away.
 */

import { Race } from '../../character-builder/types/Character';

const BY_THREAT: Record<number, number> = { 3: 1.15, 4: 1.4, 5: 1.7 };
const BY_SIZE: Partial<Record<Race['size'], number>> = { huge: 1.4, gargantuan: 1.8 };

type Kind = Pick<Race, 'threat' | 'size'> | undefined;

/** One for the common run of creatures, three for the greatest. */
export const mightOf = (race: Kind): number =>
    (BY_THREAT[race?.threat ?? 1] ?? 1) * (race ? BY_SIZE[race.size] ?? 1 : 1);

/** Whether it is great enough that its fall is never empty-handed. */
export const isGreat = (race: Kind): boolean => mightOf(race) >= 1.4;

/** What a name is worth on top: a captain or a dungeon's boss is a fight of its own. */
export const NAMED_WORTH = 1.5;
