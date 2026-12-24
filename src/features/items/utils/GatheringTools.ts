/**
 * What to harvest with: a pick for rock, a sickle for a field, a knife for a carcass.
 *
 * ## Worn, in a slot of its own
 *
 * The belt (`Tools.ts`) already holds one tool for one kind of effort, and harvesting could
 * have shared it — but then a party walking up to a copper seam would have to choose between
 * the pick and the lockpicks for the dungeon after, and the answer would always be the
 * lockpicks. So harvesting gets its own slot, the **gathering** slot, and the question it
 * asks is only *which harvest am I ready for*.
 *
 * ## A vocabulary, matched on names
 *
 * The same arrangement as `Tools.ts` and `Containers.ts`. A shovel and a pitchfork are filed
 * as weapons and are still tools; a herbal pouch is a container and is still a tool for
 * foraging, so it fits both slots. Armour, food, coins and magic never fit, whatever their
 * names say — *Pig-faced Bascinet* is not a pick.
 *
 * ## Never the only way
 *
 * The bonus is a few points against difficulties of seven to thirteen. Bare hands can work
 * every node in the game; a pick only makes the seam give more readily.
 */

import { Item } from '../types/Item';

export interface GatheringToolKind {
    id: string;
    words: RegExp;
    /** The harvesting skills it helps, by id: `mining`, `farming`, `gathering`. */
    helps: string[];
    by: number;
    label: string;
}

export const GATHERING_TOOL_KINDS: GatheringToolKind[] = [
    {
        id: 'pick',
        words: /pickaxe|mattock|miner.s pick|dwarven drill/i,
        helps: ['mining'],
        by: 3,
        label: 'For ore and stone.'
    },
    {
        id: 'hammer',
        words: /sledgehammer|ice axe/i,
        helps: ['mining'],
        by: 2,
        label: 'Not made for it, and it still breaks rock.'
    },
    {
        id: 'spade',
        words: /shovel|spade|trowel|\bhoe\b/i,
        helps: ['farming', 'mining'],
        by: 2,
        label: 'For turning soil and digging clay.'
    },
    {
        id: 'reaping',
        words: /pitchfork|sickle|scythe/i,
        helps: ['farming'],
        by: 3,
        label: 'For fields and fodder.'
    },
    {
        id: 'hatchet',
        words: /hatchet|woodcutter|felling axe/i,
        /* Woodcutting for the tree itself, Gathering for what grows on it. */
        helps: ['woodcutting', 'gathering'],
        by: 2,
        label: 'For timber, and for getting at what grows on it.'
    },
    {
        id: 'knife',
        words: /hunting knife|skinning knife/i,
        helps: ['gathering'],
        by: 2,
        label: 'For game, and the hide off it.'
    },
    {
        id: 'forage',
        words: /herbal pouch|foraging/i,
        helps: ['gathering'],
        by: 2,
        label: 'For herbs and mushrooms, kept apart and kept whole.'
    },
    {
        id: 'fishing',
        words: /fishing|game snare|snares?\b/i,
        helps: ['gathering'],
        by: 2,
        label: 'For fish and small game, while the hands do something else.'
    }
];

const NEVER = new Set<string>(['Armor', 'Food', 'Currency', 'Materials']);

export const gatheringToolKindOf = (item: Item | null | undefined): GatheringToolKind | undefined =>
    /* A crude tool works from a pack only, where its wear is kept (`items/utils/Wear.ts`). */
    item && !NEVER.has(item.category) && !item.magic && !item.wearsOut
        ? GATHERING_TOOL_KINDS.find(kind => kind.words.test(item.name))
        : undefined;

export const isGatheringTool = (item: Item | null | undefined): boolean =>
    gatheringToolKindOf(item) !== undefined;

/** What it adds to this harvesting skill. Zero when it does not help, so it can be added unconditionally. */
export const gatheringToolBonus = (item: Item | null | undefined, skillId: string): number => {
    const kind = gatheringToolKindOf(item);
    return kind && kind.helps.includes(skillId) ? kind.by : 0;
};

export const describeGatheringTool = (item: Item): string | null => {
    const kind = gatheringToolKindOf(item);
    return kind ? `${kind.label} Worn for gathering: +${kind.by} to ${kind.helps.join(' and ')}.` : null;
};
