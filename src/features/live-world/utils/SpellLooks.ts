/**
 * What a spell looks like in the live world.
 *
 * The engine knows kinds of magic to look at — fire, frost, lightning and so on — and makes all of
 * a spell from the kind and a color: what gathers at the hand, what flies, what happens where it
 * lands, what comes over those it is for. Here every spell gets its kind from what it is made of,
 * so a spell that somebody writes tomorrow looks right without a line of code. A few look like
 * something of their own, whatever they are made of: a thrown boulder is a stone, not a push.
 */

import { Element, Spell } from '../../magic/types/Spell';
import { Json } from '../types';

/** The kinds the engine can show (`SpellKind` in its pack Basics). */
export type SpellKind =
    | 'fire' | 'frost' | 'lightning' | 'arcane' | 'force' | 'acid' | 'poison' | 'radiant' | 'shadow'
    | 'earth' | 'wind' | 'water' | 'heal' | 'ward' | 'boon';

export const SPELL_KINDS: SpellKind[] = [
    'fire', 'frost', 'lightning', 'arcane', 'force', 'acid', 'poison', 'radiant', 'shadow',
    'earth', 'wind', 'water', 'heal', 'ward', 'boon'
];

export interface SpellLook {
    kind: SpellKind;
    /** Where the look has a color of its own; else the spell's usual one. */
    color?: string;
}

/** A cell of a place, in meters. */
const CELL = 3;

const EARTH = '#c8a878';
const WIND = '#e6f0ea';
const WATER = '#9ad0f0';

/** Spells that look like something of their own. */
const OWN: Record<string, SpellLook> = {
    boulder_throw: { kind: 'earth', color: EARTH },
    earthquake: { kind: 'earth', color: EARTH },
    root_eruption: { kind: 'earth', color: '#9a8a5a' },
    stampede: { kind: 'earth', color: EARTH },
    wing_gale: { kind: 'wind', color: WIND },
    repulsion: { kind: 'wind', color: WIND },
    tidal_wave: { kind: 'water', color: WATER },
    tentacle_sweep: { kind: 'water', color: WATER },
    /* Pale strands rather than violet light. */
    web: { kind: 'arcane', color: '#ecece4' },
    /* Oil that has not been lit yet: a dark glob that splashes. */
    spilled_oil: { kind: 'acid', color: '#8a6428' }
};

/** A ward has the color of what it keeps away. */
const WARDS: Record<Element | 'all', string> = {
    fire: '#ffb070', frost: '#bfe6ff', lightning: '#fff0a0', acid: '#d0ee80', poison: '#a8e098',
    force: '#dcd0ff', radiant: '#fff0c0', shadow: '#b8a0e8', arcane: '#d8b0ff', all: '#cfe6ff'
};

const ELEMENT_KINDS: Record<Element, SpellKind> = {
    fire: 'fire', frost: 'frost', lightning: 'lightning', acid: 'acid', poison: 'poison',
    force: 'force', radiant: 'radiant', shadow: 'shadow', arcane: 'arcane'
};

/** What a spell that only hinders looks like, by what it does to them. */
const kindOfCondition = (conditionId: string, moves: boolean): SpellKind => {
    if (/poison|venom|sicken|disease/i.test(conditionId)) return 'poison';
    if (/corrod|rot|acid/i.test(conditionId)) return 'acid';
    if (/burn/i.test(conditionId)) return 'fire';
    if (/frozen|chill/i.test(conditionId)) return 'frost';
    if (/blind|dazzl/i.test(conditionId)) return 'radiant';
    if (/weak|hex|fright|fear|curse|doom/i.test(conditionId)) return 'shadow';
    if (/entangl|grapple|held/i.test(conditionId)) return moves ? 'force' : 'earth';
    return 'arcane';
};

/** The kind of magic a spell is to look at, and its color where that is not the usual one. */
export const lookOfSpell = (spell: Spell): SpellLook => {
    const own = OWN[spell.id];
    if (own) return own;
    const has = (kind: string): boolean => spell.payloads.some(one => one.kind === kind);
    if (has('healing')) return { kind: 'heal' };
    if (has('cleanse')) return { kind: 'heal', color: '#bff0e8' };
    for (const payload of spell.payloads) {
        if (payload.kind === 'ward') return { kind: 'ward', color: WARDS[payload.against ?? 'all'] };
    }
    for (const payload of spell.payloads) {
        if (payload.kind === 'damage' || payload.kind === 'ground') return { kind: ELEMENT_KINDS[payload.element] };
    }
    if (spell.targets === 'allies') {
        return has('light') ? { kind: 'radiant', color: '#fff0c0' } : { kind: 'boon', color: '#ffd98a' };
    }
    for (const payload of spell.payloads) {
        if (payload.kind === 'condition') return { kind: kindOfCondition(payload.conditionId, has('shift')) };
    }
    if (has('light')) return { kind: 'radiant' };
    return { kind: has('shift') ? 'force' : 'arcane' };
};

/**
 * How a spell that happens on the spot is shown (the `magic` order): around the caster and out
 * along the ground, ahead of them, or over those it reached.
 */
export const showOf = (spell: Spell, color: string, reached: string[]): { [key: string]: Json } => {
    const look = lookOfSpell(spell);
    const base = { kind: look.kind, color: look.color ?? color };
    const kind = spell.targets === 'allies';
    switch (spell.shape.kind) {
        case 'burst':
            return { ...base, form: 'wave', reach: Math.max(1, spell.shape.radius) * CELL, to: kind ? reached : [] };
        case 'cone':
        case 'line':
            return spell.delivery.kind === 'self'
                ? { ...base, form: 'breath', reach: Math.max(1, spell.shape.length) * CELL, to: [] }
                : { ...base, form: 'own', to: reached };
        default:
            return { ...base, form: 'own', to: reached };
    }
};
