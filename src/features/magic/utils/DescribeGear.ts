/**
 * What is magical about an item, in words.
 *
 * Separate from `items/utils/Describe.ts` and passed *into* it, because the dependency only
 * runs one way: magic reads the item catalogue, so an item module that read magic back would be
 * a cycle. `TownVoices` and `TownNpcs` already demonstrated what that costs here — whichever
 * module the bundler evaluated second saw the other half as `undefined`, and the game threw at
 * import time rather than warning.
 *
 * Every number it quotes comes from the record, and the spell it names describes itself through
 * `describeSpell`, so an item cannot promise something its spell does not do.
 */

import { Item } from '../../items/types/Item';
import { spellOfItem } from './Power';
import { describeSpell } from './Describe';

const ATTRIBUTE_ORDER = [
    'strength', 'dexterity', 'constitution', 'intuition', 'knowledge', 'charisma'
] as const;

const listOf = (
    bonuses: Partial<Record<string, number>> | undefined,
    unit: string
): string | null => {
    if (!bonuses) return null;

    const said = ATTRIBUTE_ORDER
        .filter(attribute => (bonuses[attribute] ?? 0) !== 0)
        .map(attribute => `${bonuses[attribute]! > 0 ? '+' : ''}${bonuses[attribute]} ${attribute}`);

    return said.length > 0 ? `${said.join(', ')} ${unit}` : null;
};

export const describeMagic = (item: Item): string | null => {
    const magic = item.magic;
    if (!magic) return null;

    if (magic.use === 'passive') {
        const parts: string[] = [];

        const attributes = listOf(magic.attributeBonuses, 'while worn');
        if (attributes) parts.push(attributes);

        const saves = listOf(magic.saveBonuses, 'to saves');
        if (saves) parts.push(saves);

        if (magic.resistances?.length) {
            parts.push(`halves ${magic.resistances.join(' and ')} damage`);
        }

        return parts.length > 0
            ? `Magical: ${parts.join('; ')}.`
            : 'Magical, though nothing is bound into it yet.';
    }

    const spell = spellOfItem(item);
    if (!spell) return 'Magical, but whatever was in it is no longer in the book.';

    const cost = magic.use === 'consumed'
        ? 'Using it destroys it.'
        : `${magic.maxCharges ?? 0} charges when new; a night's rest puts one back.`;

    return `Casts ${spell.name}. ${describeSpell(spell)} ${cost}`;
};
