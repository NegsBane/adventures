/**
 * Dual Techs — two party members acting as one.
 *
 * The vision, naming its source:
 *
 * > *"Combo Attacks: Inspired by Final Fantasy Chrono Trigger, let specific class
 * > combinations perform 'Dual Techs.' If your RNG-hired Knight and your RNG-hired Mage are
 * > both in the party, they unlock a 'Flaming Sword' move."*
 *
 * The point is that **who you hired matters beyond their stat block**. A roster assembled
 * from whoever the guild happened to offer should occasionally turn out to have a shape to
 * it, and that discovery is the reward.
 *
 * ## The anti-pattern this has to avoid
 *
 * The charter names it directly:
 *
 * > *"Social Pressures (The 'Weak Link' Syndrome) — designing mechanics where if one person
 * > dies, the whole party loses a massive buff… The Fix: Individual Resilience. A character
 * > falling in battle should be a tactical hurdle for the player to solve, not a reason for
 * > the community to get angry."*
 *
 * A Dual Tech is therefore strictly **additive**. Losing a partner removes an option; it
 * never weakens what remains, and no encounter is built assuming one is available. That is
 * also why the damage below is a modest multiplier rather than the only way to hurt
 * anything — a combo should feel like a good turn, not like the turn you were waiting for.
 *
 * ## In-game clarity
 *
 * Every tech is listed with the two classes that unlock it and what it does, in the panel,
 * before it is used. Nothing here needs a wiki.
 */

import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';

export interface DualTech {
    id: string;
    name: string;
    /** The two class ids that unlock it. Order does not matter. */
    classes: [string, string];
    /** Multiplier on the combined strike. */
    multiplier: number;
    description: string;
}

/**
 * The techs.
 *
 * Deliberately built from *pairs that read as a sentence* — a fighter and a wizard produce
 * a flaming sword, a rogue and a ranger produce crossfire. A combination the player can
 * guess at is one they can plan for, which is the charter's clarity rule applied to a
 * system that could easily have become a lookup table.
 */
export const DUAL_TECHS: DualTech[] = [
    {
        id: 'flaming_sword',
        name: 'Flaming Sword',
        classes: ['fighter', 'wizard'],
        multiplier: 1.8,
        description: 'The wizard sets the blade alight and the fighter swings it.'
    },
    {
        id: 'crossfire',
        name: 'Crossfire',
        classes: ['rogue', 'ranger'],
        multiplier: 1.6,
        description: 'Two angles at once. One of them gets through.'
    },
    {
        id: 'consecrated_charge',
        name: 'Consecrated Charge',
        classes: ['paladin', 'cleric'],
        multiplier: 1.7,
        description: 'A blessing spoken at a run, and something meets the end of it.'
    },
    {
        id: 'blood_and_thunder',
        name: 'Blood and Thunder',
        classes: ['barbarian', 'sorcerer'],
        multiplier: 1.9,
        description: 'No plan survives it, least of all the target.'
    },
    {
        id: 'war_song',
        name: 'War Song',
        classes: ['bard', 'fighter'],
        multiplier: 1.5,
        description: 'The bard finds the rhythm and the fighter keeps to it.'
    },
    {
        id: 'hexed_blade',
        name: 'Hexed Blade',
        classes: ['warlock', 'monk'],
        multiplier: 1.7,
        description: 'A whispered bargain, delivered at speed.'
    },
    {
        id: 'thornfall',
        name: 'Thornfall',
        classes: ['druid', 'ranger'],
        multiplier: 1.6,
        description: 'The ground itself takes a side.'
    }
];

export interface AvailableTech {
    tech: DualTech;
    /** The two entities who would perform it. */
    entityIds: [string, string];
    /** Their characters, in the same order. */
    characters: [Character, Character];
}

const classOf = (character: Character): string => character.characterClass?.id ?? '';

/**
 * Techs this party could perform right now.
 *
 * Requires both partners to be on the map and upright: a Dual Tech is two people acting
 * together, and half of one is just an attack. Downed members are excluded rather than
 * substituted — the option goes away, nothing else changes.
 *
 * `spentActions` lets the caller exclude anyone who has already acted this round, so a
 * combo cannot give one character two turns' worth of output.
 */
export const availableTechs = (options: {
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    /** Entity ids that have already acted this round. */
    spentActions?: string[];
}): AvailableTech[] => {
    const { entities, charactersById, spentActions = [] } = options;

    const ready = entities
        .filter(entity =>
            entity.faction === 'party' &&
            !entity.incapacitated &&
            !spentActions.includes(entity.id))
        .map(entity => ({ entity, character: charactersById.get(entity.characterId) }))
        .filter((pair): pair is { entity: MapEntity; character: Character } =>
            pair.character !== undefined && pair.character.currentHealth > 0);

    return DUAL_TECHS.flatMap(tech => {
        const [first, second] = tech.classes;

        const a = ready.find(pair => classOf(pair.character) === first);
        // `!==` on the entity guards the case where both halves want the same class: one
        // character cannot partner with themselves.
        const b = ready.find(pair =>
            classOf(pair.character) === second && pair.entity.id !== a?.entity.id);

        if (!a || !b) return [];

        return [{
            tech,
            entityIds: [a.entity.id, b.entity.id] as [string, string],
            characters: [a.character, b.character] as [Character, Character]
        }];
    });
};

/**
 * Damage for a combined strike, from the two partners' own output.
 *
 * Built on what the pair would do anyway rather than on a flat number, so a Dual Tech scales
 * with the characters performing it and never becomes the only thing worth doing — the
 * charter's "no single dominant strategy" read of the anti-pattern list.
 */
export const techDamage = (tech: DualTech, baseDamage: number): number =>
    Math.max(1, Math.round(baseDamage * tech.multiplier));

/** Plain-language summary, so the panel never needs a wiki to explain a combo. */
export const describeTech = (available: AvailableTech): string =>
    `${available.characters[0].name} and ${available.characters[1].name} — ${available.tech.description}`;
