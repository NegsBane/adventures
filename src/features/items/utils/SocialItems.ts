/**
 * What helps in company: a signet ring, a lute, a pack of cards, a little perfume.
 *
 * ## Worn in a slot of its own
 *
 * One **social** slot per character, and what is in it lends a small bonus to the skills it
 * suits — the same arrangement as the tool on the belt (`Tools.ts`), and resolved the same way:
 * whoever has the character works out what is worn and passes it to the check as a
 * circumstance (`Surroundings.social`), so it prints with its own reason.
 *
 * Small on purpose: one to three points, against checks in the teens. A signet ring makes a
 * persuasive person more persuasive; it does not make anybody persuasive.
 *
 * Perfume is the one that touches more than a skill: it helps everything Charisma does in
 * company — Persuasion, Deception and Performance — by a point, which is as near as a thing in a
 * pocket should come to changing who somebody is.
 */

import { Item } from '../types/Item';

/** As much of a character as these need: what they have on. Not `Character` — see `Item.ts` on why items do not reach into the character module. */
type Wearer = { equipment?: Partial<Record<string, string>> };

export interface SocialKind {
    id: string;
    words: RegExp;
    /** The skills it helps, by id. */
    helps: string[];
    by: number;
    label: string;
}

export const SOCIAL_KINDS: SocialKind[] = [
    { id: 'instrument', words: /musical instrument/i, helps: ['performance'], by: 3, label: 'Something to play.' },
    { id: 'disguise', words: /disguise materials/i, helps: ['deception'], by: 3, label: 'A different face.' },
    { id: 'signet', words: /signet ring/i, helps: ['persuasion'], by: 2, label: 'A name people know.' },
    { id: 'writs', words: /official writs|charters/i, helps: ['intimidation'], by: 2, label: 'Papers with a seal on them.' },
    { id: 'seal', words: /wax seal/i, helps: ['deception'], by: 2, label: 'Any letter can be official.' },
    { id: 'cards', words: /dice|playing cards/i, helps: ['insight'], by: 2, label: 'People show who they are over a game.' },
    { id: 'perfume', words: /perfume/i, helps: ['persuasion', 'deception', 'performance'], by: 1, label: 'A good impression before a word is said.' },
    { id: 'grooming', words: /comb \/ brush|soap/i, helps: ['persuasion'], by: 1, label: 'Turned out properly.' },
    { id: 'handkerchief', words: /handkerchief/i, helps: ['persuasion'], by: 1, label: 'Manners.' },
    { id: 'pipe', words: /pipe & tobacco/i, helps: ['insight'], by: 1, label: 'Time to listen.' },
    { id: 'flask', words: /flask \(for alcohol\)/i, helps: ['persuasion'], by: 1, label: 'A drink, shared.' },
    { id: 'false-coin', words: /fake coin pouch/i, helps: ['deception'], by: 1, label: 'Money that is not there.' }
];

const NEVER = new Set<string>(['Weapon', 'Armor', 'Food', 'Currency', 'Materials']);

export const socialKindOf = (item: Item | null | undefined): SocialKind | undefined =>
    item && !NEVER.has(item.category) && !item.magic
        ? SOCIAL_KINDS.find(kind => kind.words.test(item.name))
        : undefined;

export const isSocialItem = (item: Item | null | undefined): boolean => socialKindOf(item) !== undefined;

/** What it adds to this skill. Zero when it does not help, so it can be added unconditionally. */
export const socialBonusFor = (item: Item | null | undefined, skillId: string): number => {
    const kind = socialKindOf(item);
    return kind && kind.helps.includes(skillId) ? kind.by : 0;
};

/**
 * What this character's social item is worth to this check, as the circumstance a check takes:
 * a name and a number, or nothing when it does not help.
 */
export const socialWornBy = (
    who: Wearer | null | undefined,
    skillId: string | undefined,
    items: Item[]
): { name: string; by: number } | undefined => {
    if (!who || !skillId) return undefined;
    const worn = items.find(item => item.id === who.equipment?.social);
    const by = socialBonusFor(worn, skillId);
    return worn && by !== 0 ? { name: worn.name, by } : undefined;
};

export const describeSocialItem = (item: Item): string | null => {
    const kind = socialKindOf(item);
    return kind ? `${kind.label} In the social slot: +${kind.by} to ${kind.helps.join(', ')}.` : null;
};
