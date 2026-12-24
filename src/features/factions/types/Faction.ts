/**
 * Factions — who holds what, and what they think of you.
 *
 * The vision asks for "factions that control territory, where helping one angers another"
 * and for city maps that visibly change when control changes hands. Both need the same
 * thing first: a small, opinionated roster where each faction *wants* something different,
 * because a faction that is only a name and a colour makes every choice equivalent.
 *
 * Four is deliberate. Two is a binary and collapses into "good side / bad side"; a dozen
 * makes standing with any one of them meaningless. Four gives every action a cost — the
 * `rivalId` below is what makes helping one of them genuinely anger another.
 *
 * ## Charter constraints
 *
 * - **No unwinnable states.** Standing floors out; a faction can refuse to deal with the
 *   party but can never lock content behind an unreachable reputation.
 * - **Consequence, not punishment.** Losing standing changes prices, city layout and who
 *   offers work. It never removes the ability to play.
 */

export enum FactionId {
    Crown = 'crown',
    Covenant = 'covenant',
    Consortium = 'consortium',
    Freeholders = 'freeholders'
}

export interface FactionDefinition {
    id: FactionId;
    name: string;
    /** Used in prose: "a Crown patrol", "Consortium prices". */
    adjective: string;
    /** Rendered on the overworld and in city chrome. */
    color: string;
    description: string;
    /**
     * The faction whose gain is this one's loss. Symmetric — helping one always costs the
     * other, which is what stops "help everybody" being the dominant strategy.
     */
    rivalId: FactionId;
    /**
     * How the faction builds. Read by city generation, so control is visible in the streets
     * rather than only in a menu.
     */
    build: {
        /** Fortifies the plaza into a keep. */
        walledPlaza: boolean;
        /** Multiplies how densely the town is built up. */
        density: number;
        /** Extra chance a building interior holds goods rather than a resident. */
        marketBias: number;
    };
    /** Multiplies prices in territory they hold. Their own goods are cheaper. */
    priceModifier: number;
}

export const FACTIONS: Record<FactionId, FactionDefinition> = {
    [FactionId.Crown]: {
        id: FactionId.Crown,
        name: 'The Crown',
        adjective: 'Crown',
        color: '#b8860b',
        description: 'Old authority, thinly stretched. Keeps the roads and counts the levy.',
        rivalId: FactionId.Freeholders,
        build: { walledPlaza: true, density: 1.1, marketBias: 0 },
        priceModifier: 1.1
    },
    [FactionId.Covenant]: {
        id: FactionId.Covenant,
        name: 'The Covenant',
        adjective: 'Covenant',
        color: '#6a5acd',
        description: 'Keeps the old rites, and the older bargains. Suspicious of coin.',
        rivalId: FactionId.Consortium,
        build: { walledPlaza: true, density: 0.85, marketBias: -0.1 },
        priceModifier: 1.0
    },
    [FactionId.Consortium]: {
        id: FactionId.Consortium,
        name: 'The Consortium',
        adjective: 'Consortium',
        color: '#2e8b57',
        description: 'Trade houses in coalition. Everything has a price, including peace.',
        rivalId: FactionId.Covenant,
        build: { walledPlaza: false, density: 1.25, marketBias: 0.2 },
        priceModifier: 0.85
    },
    [FactionId.Freeholders]: {
        id: FactionId.Freeholders,
        name: 'The Freeholders',
        adjective: 'Freeholder',
        color: '#c1440e',
        description: 'Villages that answer to nobody. Will not be taxed twice.',
        rivalId: FactionId.Crown,
        build: { walledPlaza: false, density: 0.8, marketBias: 0.05 },
        priceModifier: 0.95
    }
};

export const FACTION_ORDER: FactionId[] = [
    FactionId.Crown,
    FactionId.Covenant,
    FactionId.Consortium,
    FactionId.Freeholders
];

/** Standing with each faction. Absent means neutral. */
export type StandingRecord = Partial<Record<FactionId, number>>;

/**
 * Standing is clamped rather than unbounded.
 *
 * The ceiling stops a grind from trivialising every price; the floor is what keeps the
 * charter's "no unwinnable state" promise — however badly the party behaves, a faction
 * bottoms out at hostile and never becomes impossible to recover from.
 */
export const STANDING_MIN = -50;
export const STANDING_MAX = 50;

export const clampStanding = (value: number): number =>
    Math.max(STANDING_MIN, Math.min(STANDING_MAX, Math.round(value)));

export const standingWith = (standings: StandingRecord, faction: FactionId): number =>
    clampStanding(standings[faction] ?? 0);

export type StandingLabel = 'hostile' | 'cold' | 'neutral' | 'warm' | 'trusted';

export const standingLabel = (value: number): StandingLabel => {
    if (value <= -25) return 'hostile';
    if (value <= -8) return 'cold';
    if (value < 8) return 'neutral';
    if (value < 25) return 'warm';
    return 'trusted';
};

/**
 * Apply a change in standing, and the matching loss with the rival.
 *
 * This is the whole "helping one angers another" rule, and it lives here so no caller can
 * forget the second half of it. The rival moves by half as much: a rivalry should be felt,
 * but siding with someone should still be worth more to them than it costs elsewhere.
 */
export const adjustStanding = (
    standings: StandingRecord,
    faction: FactionId,
    delta: number
): StandingRecord => {
    const rival = FACTIONS[faction].rivalId;
    return {
        ...standings,
        [faction]: clampStanding(standingWith(standings, faction) + delta),
        [rival]: clampStanding(standingWith(standings, rival) - delta / 2)
    };
};
