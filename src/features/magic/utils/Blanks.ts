/**
 * Fresh, valid values of each facet — what the editor reaches for when a kind changes.
 *
 * ## Why these are constructed rather than spread
 *
 * A payload, a shape and a delivery are all discriminated unions, so `{...old, kind: 'healing'}`
 * is not a healing payload: it is a damage payload wearing the wrong label, carrying an
 * `element` that means nothing and missing nothing it needs only by luck. TypeScript will
 * often allow it — excess properties survive a spread — and the result is a record that type
 * checks, saves, loads, and then does something inexplicable when cast.
 *
 * So changing a kind **builds a new one**. Fields that happen to be shared do not carry over,
 * which is the right trade: a row that silently kept a stale `dice` value would be worse than
 * one that visibly resets.
 *
 * In `utils/` rather than beside the form because a module that exports components should
 * export only components — otherwise fast refresh stops working for it.
 */

import { Payload, EffectKind, Shape, ShapeKind, Delivery, DeliveryKind, Spell } from '../types/Spell';

export const blankPayload = (kind: EffectKind): Payload => {
    switch (kind) {
        case 'damage': return { kind: 'damage', dice: '1d6', element: 'fire' };
        case 'healing': return { kind: 'healing', dice: '1d8' };
        case 'condition': return { kind: 'condition', conditionId: 'burning', rounds: 2 };
        case 'boon': return { kind: 'boon', attribute: 'strength', amount: 2, rounds: 4 };
        case 'ward': return { kind: 'ward', amount: 15, rounds: 5, against: 'all' };
        case 'shift': return { kind: 'shift', cells: 2, away: true };
        case 'light': return { kind: 'light', radius: 4, rounds: 20 };
        /* No ids: an antidote lifts whatever is wrong rather than one named thing. */
        case 'cleanse': return { kind: 'cleanse' };
        case 'ground':
            return { kind: 'ground', element: 'fire', dice: '1d6', rounds: 3 };
    }
};

export const blankShape = (kind: ShapeKind): Shape => {
    switch (kind) {
        case 'single': return { kind: 'single' };
        case 'circle': return { kind: 'circle', radius: 2 };
        case 'cone': return { kind: 'cone', length: 4 };
        case 'line': return { kind: 'line', length: 6 };
        case 'burst': return { kind: 'burst', radius: 2 };
    }
};

export const blankDelivery = (kind: DeliveryKind): Delivery =>
    kind === 'ranged' ? { kind: 'ranged', reach: 6 } : { kind };

/**
 * A new spell, ready to be edited into something.
 *
 * The id is a timestamp rather than a slug of the name, because the name is about to change and
 * an id that follows it would strand every reference to the old one. Ids are opaque here for
 * the same reason `knownSpells` stores ids rather than records.
 */
export const newSpell = (): Spell => ({
    id: `spell_${Date.now().toString(36)}`,
    name: 'New Spell',
    description: '',
    skillId: 'arcana',
    delivery: { kind: 'ranged', reach: 6 },
    shape: { kind: 'single' },
    payloads: [blankPayload('damage')],
    focus: 2,
    targets: 'enemies'
});
