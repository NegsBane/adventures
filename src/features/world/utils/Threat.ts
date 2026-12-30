/**
 * How dangerous each monster is, and what the world is willing to send at a given difficulty.
 *
 * ## Why this exists
 *
 * Nothing chose *which* monster to send. `createMonster` picked uniformly from all fifty-six
 * races and then set its **level** from the difficulty — so a dungeon two tiles from the
 * origin, correctly rated difficulty 1, fielded a level-1 minotaur and two level-1 drakes. A
 * level-1 minotaur is still a minotaur: the race's own attribute modifiers give it the
 * strength and the constitution, and level is a small multiplier on top. The party had no
 * chance, and nothing about the numbers was wrong — the *cast* was.
 *
 * ## Why these are written down rather than computed
 *
 * The obvious move is to derive a threat rating from each race's attribute modifiers. It does
 * not survive contact with the data: summed, a Zombie scores 17 and a Minotaur 11, because the
 * undead at the top of `MonsterRaces.ts` were authored with far more generous numbers than the
 * hybrids further down. A derived rating would confidently rank a shambling corpse above a
 * bull-headed giant.
 *
 * More to the point, how dangerous a thing *should be* is a design decision. It belongs
 * somewhere a person can read and argue with, not inferred from a column that was filled in
 * for a different purpose.
 *
 * ## Charter constraints
 *
 * - **Scales content, never gates.** A tier bounds what the *world* sends unprompted. Nothing
 *   here stops a party walking into a dragon's floor; it stops one walking out of the starting
 *   town into one.
 * - **Distance and depth are the two dials.** Difficulty already carries both — distance from
 *   the origin (`Danger.dangerAt`) and floors descended (`difficultyAtDepth`). This turns that
 *   one number into a cast list.
 */

import { Race } from '../../character-builder/types/Character';
import { monsterRoster, isGargantuan } from '../../character-builder/data/Roster';
import { Rng } from '../../../shared/utils/Rng';
import { livesOnLand } from './Habitat';

/** The bands, weakest first. */
export const THREAT_TIERS = [1, 2, 3, 4, 5] as const;
export type ThreatTier = (typeof THREAT_TIERS)[number];

export const MAX_THREAT_TIER = 5;

/**
 * A race’s tier, read off the race.
 *
 * This was a table of ninety ids living here, parallel to the roster in
 * `MonsterRaces.ts` — two files that had to be edited in lockstep, where a race present in
 * one and missing from the other failed silently in opposite directions. Adding thirty-four
 * monsters in one sitting is what made the cost of that obvious.
 *
 * The rating still belongs to a person rather than to arithmetic: see the note on
 * `Race.threat`. It has simply moved to where the race is.
 *
 * Defaults to the middle for anything unrated, rather than the bottom. A monster somebody
 * adds without thinking about it should not quietly become common vermin outside the
 * starting town.
 */
export const tierOf = (race: Race): ThreatTier => (race.threat ?? 3) as ThreatTier;


/**
 * The worst thing the world will send at a given difficulty.
 *
 * Difficulty 1–2 is the country round the starting town and the first floor of the ruin behind
 * it; 11 and up is the frontier, or the bottom of something a long way out. The bands are wide
 * on purpose — a tier should last long enough to become familiar before the next one arrives.
 */
export const tierForDifficulty = (difficulty: number): ThreatTier => {
    if (difficulty <= 2) return 1;
    if (difficulty <= 4) return 2;
    if (difficulty <= 7) return 3;
    if (difficulty <= 10) return 4;
    return 5;
};

/** Every monster that can be met on dry ground: what is drawn from where nobody says what lives there. */
const onLand = (): Race[] => monsterRoster().filter(livesOnLand);

/** Every race the world may send at this difficulty. */
export const racesUpTo = (tier: ThreatTier, from: Race[] = monsterRoster()): Race[] =>
    /* Never a gargantuan creature: those are met only in a lair (`Roster.isGargantuan`). */
    from.filter(race => tierOf(race) <= tier && !isGargantuan(race));

/**
 * Pick something to fight.
 *
 * Weighted towards the top of the allowed band, so a party that has earned tier 3 mostly meets
 * tier 3 rather than wading through kobolds — while the weaker tiers stay on the table, because
 * a warren of goblins with one ogre in it is a better encounter than four identical ogres.
 *
 * Falls back to the whole roster if the pool is somehow empty, so this can never throw in front
 * of a player.
 */
export const pickByThreat = (rng: Rng, difficulty: number, from: Race[] = onLand()): Race => {
    const ceiling = tierForDifficulty(difficulty);
    const pool = racesUpTo(ceiling, from);

    /*
     * An empty pool falls back **within the ceiling**, never through it.
     *
     * This read `rng.pick(from)` — the *unfiltered* list — which was harmless while `from`
     * was always the whole roster, because a roster of ninety always has something at
     * tier 1. Step 3 of the dungeon plan made `from` a territory’s resident roster, and a
     * resident is perfectly entitled to field nothing below tier 4: an aberrant territory
     * on floor one would have hit this line and answered with a bellwraith.
     *
     * That is the regression that cost us a minotaur on floor one, in a new disguise. The
     * fallback is now the whole roster *filtered by the same ceiling* — so a resident
     * whose own kind are all too dangerous fields something else weak rather than
     * something of its own that is not.
     */
    if (pool.length === 0) {
        const within = racesUpTo(ceiling, onLand());
        return rng.pick(within.length > 0 ? within : monsterRoster());
    }

    return rng.pickWeighted(pool.map(race => ({
        value: race,
        // Each step down from the ceiling is half as likely as the step above it.
        weight: Math.max(1, 16 / Math.pow(2, ceiling - tierOf(race)))
    })));
};

/**
 * One word for a tier, for anywhere the player is choosing.
 *
 * The tiers already have descriptions — "the thing the village has been talking about" — and
 * those are for the person reading the table, not for a card two hundred pixels wide. These
 * are the same five bands said briefly, and they live here rather than in the panel that
 * wants them so that the tier and its name cannot drift apart.
 *
 * Comparable at a glance is the whole requirement: the player is deciding between two ruins,
 * so the words have to sort obviously.
 */
export const THREAT_LABELS: Record<ThreatTier, string> = {
    1: 'Slight',
    2: 'Moderate',
    3: 'Serious',
    4: 'Grave',
    5: 'Deadly'
};

export const describeThreat = (tier: ThreatTier): string => THREAT_LABELS[tier];
