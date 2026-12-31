/**
 * A spell, in words.
 *
 * **The only description of a spell anywhere.** Nothing writes a spell's prose by hand — not the
 * book, not a preview, not the card in a fight, not the tooltip on a wand. That is
 * the point rather than a tidiness preference: a written description is a second copy of what
 * the spell does, and a second copy drifts. A generated one is read from the same record the
 * resolver reads, so it cannot.
 *
 * The charter asks that no hidden stat require a wiki. A spell whose card is generated from its
 * facets has no hidden stats available to it — if a payload is on the record, it is in the
 * sentence, including the save it allows and what surviving it buys.
 *
 * `description` on the record is *flavour* and is said separately. It never carries a number.
 */

import { capital, withArticle } from '../../../shared/utils/Words';
import {
    Spell, Payload, Save, Element, saveFor, reachOf, coversArea, isAtWill
} from '../types/Spell';

/** Sentence case for the words that appear mid-sentence. */
const ELEMENT_WORDS: Record<Element, string> = {
    fire: 'fire',
    frost: 'frost',
    lightning: 'lightning',
    acid: 'acid',
    poison: 'poison',
    force: 'force',
    radiant: 'radiant',
    shadow: 'shadow',
    arcane: 'arcane'
};

const rounds = (count: number): string => `${count} ${count === 1 ? 'round' : 'rounds'}`;
const cells = (count: number): string => `${count} ${count === 1 ? 'cell' : 'cells'}`;

/** How it gets there and what it covers, as one clause. */
export const describeDelivery = (spell: Spell): string => {
    const reach = reachOf(spell);

    const where = spell.delivery.kind === 'self'
        ? 'On yourself'
        : spell.delivery.kind === 'touch'
            ? 'On someone you can reach'
            : `Up to ${cells(reach)} away, along a clear line`;

    switch (spell.shape.kind) {
        case 'single':
            return where + '.';
        case 'circle':
            return `${where}, filling everything within ${cells(spell.shape.radius)} of it.`;
        case 'cone':
            return `${where}, in a cone ${cells(spell.shape.length)} long.`;
        case 'line':
            return `${where}, in a line ${cells(spell.shape.length)} long.`;
        case 'burst':
            return `Centered on you, out to ${cells(spell.shape.radius)}.`;
    }
};

/** One effect, said plainly. */
export const describePayload = (payload: Payload): string => {
    switch (payload.kind) {
        case 'damage':
            return `${payload.dice} ${ELEMENT_WORDS[payload.element]} damage`;
        case 'healing':
            return `heals ${payload.dice}`;
        case 'condition':
            return `${payload.conditionId} for ${rounds(payload.rounds)}`;
        case 'boon':
            return `${payload.amount >= 0 ? '+' : ''}${payload.amount} ${payload.attribute}`
                + ` for ${rounds(payload.rounds)}`;
        case 'ward':
            return `+${payload.amount} to saves`
                + (payload.against && payload.against !== 'all'
                    ? ` against ${ELEMENT_WORDS[payload.against]}`
                    : '')
                + ` for ${rounds(payload.rounds)}`;
        case 'shift':
            return `${payload.away ? 'pushes' : 'pulls'} ${cells(payload.cells)}`;
        case 'light':
            return `lights ${cells(payload.radius)} around it for ${rounds(payload.rounds)}`;
        case 'cleanse':
            return payload.conditionIds?.length
                ? `lifts ${payload.conditionIds.join(' and ')}`
                : 'lifts what is ailing them';
        case 'ground':
            return `leaves the ground ${ELEMENT_WORDS[payload.element]}`
                + `, ${payload.dice} to anything standing in it`
                + ` for ${rounds(payload.rounds)}`;
    }
};

/**
 * What defends against it, and what defending buys.
 *
 * Said on the card because a save the player cannot see is the hidden stat the charter names.
 * The armour path is worth calling *armour* rather than *dexterity*, even though the check is
 * the same one an attack runs: "your armour" is the thing the player chose, and it is what they
 * will change if they do not like the answer.
 */
export const describeSave = (save: Save | null): string => {
    if (!save) return 'No save — it simply lands.';
    if (save.armour) return 'Defended by armor, like any other attack.';

    const outcome = save.onSuccess === 'half'
        ? 'takes half'
        : save.onSuccess === 'shorter'
            ? 'shakes it off early'
            : 'avoids it entirely';

    return `${capital(withArticle(save.attribute))} save; a success ${outcome}.`;
};

/**
 * The whole spell, in one paragraph.
 *
 * Deliberately built as sentences rather than a stat block. A stat block is faster to parse for
 * somebody who already knows the system and useless to somebody who does not, and the charter
 * asks for contextual learning rather than a manual — so the card teaches the vocabulary by
 * using it.
 */
export const describeSpell = (spell: Spell): string => {
    const facts = spellFacts(spell);
    return [facts.where, facts.effects, facts.defence, facts.cost].join(' ');
};

/** The parts of `describeSpell`, apart, for a card that lays them out under headings. */
export interface SpellFacts {
    /** Where it reaches and what it covers. */
    where: string;
    /** What it does, as one sentence. */
    effects: string;
    /** What defends against it, once per kind of save. */
    defence: string;
    /** *Costs 3 focus.*, or *Costs no focus.* */
    cost: string;
}

/**
 * The same sentences `describeSpell` joins, kept separate.
 *
 * One function builds both, so the card on the sheet and the paragraph on a button can never say
 * two different things about one spell.
 */
export const spellFacts = (spell: Spell): SpellFacts => {
    const effects = spell.payloads.map(describePayload);
    const list = effects.length === 1
        ? effects[0]
        : `${effects.slice(0, -1).join(', ')} and ${effects[effects.length - 1]}`;

    /*
     * Saves are listed per effect only when they differ. A fireball that says "a dexterity
     * save" once reads; one that says it twice reads as a bug.
     */
    const saves = spell.payloads
        .map(payload => describeSave(saveFor(payload, spell)))
        .filter((line, index, all) => all.indexOf(line) === index);

    return {
        where: describeDelivery(spell),
        effects: effects.length > 0 ? `${capitalise(list)}.` : 'It does nothing yet.',
        defence: saves.join(' '),
        cost: isAtWill(spell) ? 'Costs no focus.' : `Costs ${spell.focus} focus.`
    };
};

/** The short form, for a button or a list row. */
export const summariseSpell = (spell: Spell): string => {
    const effects = spell.payloads.map(describePayload).join(', ');
    const where = spell.delivery.kind === 'ranged'
        ? `${reachOf(spell)} cells`
        : spell.delivery.kind;
    const shape = coversArea(spell) ? `, ${spell.shape.kind}` : '';

    return `${where}${shape} — ${effects || 'nothing'}`;
};

const capitalise = (text: string): string =>
    text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
