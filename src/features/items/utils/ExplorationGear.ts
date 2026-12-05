/**
 * What helps a party get away: a compass, a journal of the country, chalk on the trees,
 * snowshoes for the drifts.
 *
 * ## Worn in a slot of its own, and added up across the party
 *
 * Each character has one **exploration** slot. What is in it is worth a share of the chance
 * to **Escape** a random encounter — break off the fight and get back to the road without
 * walking to the edge of the map. The party's chance is everybody's slot added together, the
 * same arrangement as stealth (`StealthGear.ts`): a party where everybody knows the way out
 * is likelier to take it than one where one person does.
 *
 * Every party starts with a small chance, `BASE_ESCAPE` — anybody can turn and run, and
 * sometimes it works — and the slot is what makes it worth trying. Capped at three in four, so
 * a party that fills every slot gets away most of the time rather than whenever it likes.
 *
 * Matched on names, as tools and containers are.
 */

import { Item } from '../types/Item';

/** As much of a character as this needs: what they have on. See `CampGear.ts`. */
type Wearer = { equipment?: Partial<Record<string, string>> };

export interface ExplorationKind {
    id: string;
    words: RegExp;
    /** Share of the chance to escape it adds, worn. */
    escape: number;
    label: string;
}

export const EXPLORATION_KINDS: ExplorationKind[] = [
    { id: 'compass', words: /\bcompass\b/i, escape: 0.15, label: 'Which way is away, at a glance.' },
    { id: 'snowshoes', words: /snowshoes|crampons/i, escape: 0.12, label: 'Over the drifts and the ice faster than anything following.' },
    { id: 'journal', words: /notebook|field journal/i, escape: 0.1, label: 'The country written down: where the fords are, where the paths go.' },
    { id: 'chalk', words: /\bchalk\b/i, escape: 0.06, label: 'Marks on the way in, to follow on the way out.' }
];

/**
 * The chance every party has to escape, with nothing in anybody's exploration slot. One in ten:
 * enough that running is always an option, small enough that a compass is worth carrying.
 */
export const BASE_ESCAPE = 0.1;

/** The most the party's exploration gear can make its chance to escape. */
export const MAX_ESCAPE = 0.75;

const NEVER = new Set<string>(['Weapon', 'Armor', 'Food', 'Currency', 'Materials']);

export const explorationKindOf = (item: Item | null | undefined): ExplorationKind | undefined =>
    item && !NEVER.has(item.category) && !item.magic
        ? EXPLORATION_KINDS.find(kind => kind.words.test(item.name))
        : undefined;

export const isExplorationGear = (item: Item | null | undefined): boolean =>
    explorationKindOf(item) !== undefined;

/** What the party's exploration slots add to the base chance, before the cap. */
export const escapeFromGear = (party: Wearer[], items: Item[]): number => {
    const byId = new Map(items.map(item => [item.id, item]));
    return party.reduce(
        (sum, member) => sum + (explorationKindOf(byId.get(member.equipment?.exploration ?? ''))?.escape ?? 0), 0);
};

/**
 * The party's chance to escape a random encounter: `BASE_ESCAPE` and every exploration slot,
 * added, up to `MAX_ESCAPE`. Nothing for a party with nobody in it.
 */
export const partyEscape = (party: Wearer[], items: Item[]): number =>
    party.length === 0 ? 0 : Math.min(MAX_ESCAPE, BASE_ESCAPE + escapeFromGear(party, items));

export const describeExplorationGear = (item: Item): string | null => {
    const kind = explorationKindOf(item);
    return kind
        ? `${kind.label} In the exploration slot: +${Math.round(kind.escape * 100)}% to the party's chance to escape an ambush.`
        : null;
};
