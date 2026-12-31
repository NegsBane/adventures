/**
 * What makes a night in the open better: a tent, a bedroll, a fire, a line of bells.
 *
 * ## Worn in a slot of its own, counted for the whole party
 *
 * Each character has one **camping** slot. What is in it counts toward the party's camp, and
 * the party's camp is everybody's slots added up: one character carrying the tent and another
 * the bedroll is a better night than either alone. That is the whole of the decision — who
 * carries which piece — and it is the right one for a party rather than a person.
 *
 * ## Two things a night can be better at
 *
 * - **Rest** — a share of maximum health back, on top of the night's own (`CAMP_HEALTH`).
 * - **Watch** — a share of the chance the night is interrupted, taken away.
 *
 * Both are capped, so a party that fills every slot is camping well rather than camping
 * invulnerably: the charter's line is that a night in camp is a risk accepted, and a risk the
 * right equipment removed entirely would not be one.
 *
 * Matched on names, as tools and containers are (`Tools.ts`, `Containers.ts`).
 */

import { Item } from '../types/Item';

/** As much of a character as these need: what they have on. Not `Character` — see `Item.ts` on why items do not reach into the character module. */
type Wearer = { equipment?: Partial<Record<string, string>> };

export interface CampKind {
    id: string;
    words: RegExp;
    /** Share of maximum health back, added to the night's own. */
    rest: number;
    /** Share of the chance of an interrupted night, taken away. */
    watch: number;
    label: string;
}

export const CAMP_KINDS: CampKind[] = [
    { id: 'tent', words: /\btent\b/i, rest: 0.1, watch: 0.1, label: 'A roof, and walls nothing sees through.' },
    { id: 'bedroll', words: /bedroll|blanket roll/i, rest: 0.08, watch: 0, label: 'Off the ground, and warm.' },
    { id: 'mat', words: /bed mat|sleeping pad/i, rest: 0.05, watch: 0, label: 'Off the ground, at least.' },
    { id: 'blanket', words: /^(fine )?blanket$/i, rest: 0.05, watch: 0, label: 'Warm.' },
    { id: 'seat', words: /folding stool|camp seat/i, rest: 0.03, watch: 0, label: 'Somewhere to sit that is not a root.' },
    { id: 'fire', words: /tinderbox|flint and steel/i, rest: 0.04, watch: 0, label: 'A fire lit quickly, even in the wet.' },
    { id: 'water', words: /waterskin|canteen|water purifier|raincatcher/i, rest: 0.03, watch: 0, label: 'Clean water by the fire.' },
    { id: 'cooking', words: /cooking pot|kettle|mess kit|cooking spit|tripod/i, rest: 0.04, watch: 0, label: 'A hot meal.' },
    { id: 'netting', words: /camouflage netting/i, rest: 0, watch: 0.2, label: 'The camp is hard to find.' },
    { id: 'tripwire', words: /tripwire/i, rest: 0, watch: 0.15, label: 'Nothing walks in unannounced.' },
    { id: 'bell', words: /animal bell/i, rest: 0, watch: 0.08, label: 'Hung on a line round the camp.' },
    { id: 'whistle', words: /signal whistle/i, rest: 0, watch: 0.05, label: 'The watch can wake everybody at once.' }
];

/** The most camping gear can add to a night's rest, as a share of maximum health. */
export const MAX_CAMP_REST = 0.25;

/** The most camping gear can take off the chance of an interrupted night. */
export const MAX_CAMP_WATCH = 0.5;

const NEVER = new Set<string>(['Weapon', 'Armor', 'Food', 'Currency', 'Materials']);

export const campKindOf = (item: Item | null | undefined): CampKind | undefined =>
    item && !NEVER.has(item.category) && !item.magic
        ? CAMP_KINDS.find(kind => kind.words.test(item.name))
        : undefined;

export const isCampGear = (item: Item | null | undefined): boolean => campKindOf(item) !== undefined;

export interface PartyCamp {
    rest: number;
    watch: number;
    /** What is counted, by name, for saying so. */
    from: string[];
}

/** Everybody's camping slot, added up and capped. */
export const partyCamp = (party: Wearer[], items: Item[]): PartyCamp => {
    const byId = new Map(items.map(item => [item.id, item]));
    const worn = party
        .map(member => byId.get(member.equipment?.camping ?? ''))
        .filter((item): item is Item => isCampGear(item));

    const add = (pick: (kind: CampKind) => number): number =>
        worn.reduce((total, item) => total + pick(campKindOf(item) as CampKind), 0);

    return {
        rest: Math.min(MAX_CAMP_REST, add(kind => kind.rest)),
        watch: Math.min(MAX_CAMP_WATCH, add(kind => kind.watch)),
        from: worn.map(item => item.name)
    };
};

const percent = (share: number): string => `${Math.round(share * 100)}%`;

export const describeCampGear = (item: Item): string | null => {
    const kind = campKindOf(item);
    if (!kind) return null;
    const does = [
        kind.rest > 0 ? `+${percent(kind.rest)} health back` : '',
        kind.watch > 0 ? `${percent(kind.watch)} less chance of a night interrupted` : ''
    ].filter(Boolean).join(', ');
    return `${kind.label} In the camping slot: ${does}, for the whole party.`;
};
