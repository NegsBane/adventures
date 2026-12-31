/**
 * What a character carries their things in, and how much more it lets them carry.
 *
 * ## Worn, like the tool and the quiver
 *
 * A backpack sat in the pack — a pack inside the pack — weighing five pounds and doing
 * nothing. Now it is worn in a slot of its own, the **container** slot, and while it is worn
 * the character can carry more before the load starts to tell. One container at a time, so
 * the question is *which* one: the backpack is the best of them, and the scroll case is
 * what a scholar with nothing better has.
 *
 * ## No weight
 *
 * Every container in the catalogue weighs nothing, asked for in so many words. The obvious
 * alternative — a backpack that weighs five pounds and carries thirty — is the same thing
 * with a subtraction in it, and a player comparing a sack with a pouch should be comparing
 * one number rather than two.
 *
 * ## A vocabulary, matched on names
 *
 * The same arrangement as `Tools.ts`, for the reason it gives: the catalogue is the player's
 * to edit, so a kind is a pattern rather than a list of ids. The patterns are narrower than
 * they could be because the catalogue is full of near misses: *Fake coin pouch* is a con
 * artist's prop, *Coal pouch* is coal, *Dust pouch* is a tool for finding footprints, and
 * *Pouch of Lead Shot* is ammunition. Weapons, armour and anything magical are never
 * containers, whatever they are called.
 */

import { Item } from '../types/Item';

/**
 * As much of an item as it takes to tell. Narrower than `Item` because the weight system
 * passes its own narrower shape, and a container is known by its name and drawer alone.
 */
type Named = Pick<Item, 'name'> & { category: string; magic?: unknown };

export interface ContainerKind {
    id: string;
    /** What the container is called. */
    words: RegExp;
    /**
     * Pounds of carrying it adds, while worn.
     *
     * Against a capacity of 80 plus 5 for each point of Strength, so a backpack is roughly a
     * third as much again, and a pouch is a handful.
     */
    carries: number;
    /** For the reading line: what it is like to carry. */
    label: string;
}

export const CONTAINER_KINDS: ContainerKind[] = [
    {
        id: 'pack',
        words: /backpack|rucksack|knapsack|haversack/i,
        carries: 30,
        label: 'Straps, a frame, and room for nearly everything.'
    },
    {
        /* Made for a horse, and there are no horses: thrown over a shoulder, they still hold a lot. */
        id: 'saddlebags',
        words: /saddlebag/i,
        carries: 25,
        label: 'Two deep bags on a strap, awkward on a person and roomy anyway.'
    },
    {
        id: 'sacks',
        words: /\bsacks?\b/i,
        carries: 15,
        label: 'Plain sacking. Whatever fits, fits.'
    },
    {
        id: 'bag',
        words: /\bbag\b/i,
        carries: 10,
        label: 'A bag on a cord.'
    },
    {
        id: 'belt',
        words: /^(fine )?leather belt$|tool belt/i,
        carries: 8,
        label: 'Loops and hooks, so the hands are free.'
    },
    {
        /*
         * Anchored at the start, so *Fake coin pouch* — a coin pouch in its name and a prop
         * in its nature — is not one.
         */
        id: 'pouch',
        words: /^(herbal|bait|coin|belt) pouch/i,
        carries: 5,
        label: 'Small, and always to hand.'
    },
    {
        id: 'case',
        words: /map case|scroll case/i,
        carries: 3,
        label: 'Stiff, and made for one kind of thing; the odd extra rolls in beside it.'
    }
];

/** Things that are never containers, whatever their name says. */
const NEVER = new Set<string>(['Weapon', 'Armor', 'Food', 'Currency']);

/** The kind of container an item is, if it is one. */
export const containerKindOf = (item: Named | null | undefined): ContainerKind | undefined =>
    item && !NEVER.has(item.category) && !item.magic
        ? CONTAINER_KINDS.find(kind => kind.words.test(item.name))
        : undefined;

/** Whether an item can go in the container slot at all. */
export const isContainer = (item: Named | null | undefined): boolean =>
    containerKindOf(item) !== undefined;

/** Pounds of carrying it adds, worn. Zero for anything that is not a container. */
export const containerCapacity = (item: Named | null | undefined): number =>
    containerKindOf(item)?.carries ?? 0;

/** One line for the reading strip: what it is like, and what it adds. */
export const describeContainer = (item: Named): string | null => {
    const kind = containerKindOf(item);
    return kind ? `${kind.label} Worn, it lets you carry ${kind.carries} lb more.` : null;
};
