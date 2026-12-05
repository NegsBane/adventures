/**
 * Injuries — the lasting cost of being downed.
 *
 * The vision asks for this explicitly: *"characters shouldn't just hit 0 HP and be fine.
 * Give them permanent scars or temporary traumas that require Guild downtime to heal. This
 * forces the player to use their backup roster."*
 *
 * ## Charter constraints this is built under
 *
 * - **Soft setback, never a death spiral.** Penalties are small, capped in number, and
 *   always removable. An injured character is worse, never useless — otherwise a bad run
 *   compounds into an unrecoverable one, which is exactly the "punitive setback" the
 *   charter forbids.
 * - **No gold sink.** Healing at the guild is free. Gold is for luxury, never for the right
 *   to keep playing.
 * - **Permanent milestones.** Healed injuries leave a *scar*: flavour that persists, with
 *   no mechanical penalty. The character's history is kept without taxing them for it.
 */

import { Character, CharacterAttributes, Injury } from '../types/Character';
import { Rng } from '../../../shared/utils/Rng';

/** How many active injuries a character can carry before further ones are ignored. */
export const MAX_ACTIVE_INJURIES = 3;

type InjuryTemplate = Omit<Injury, 'id'>;

const INJURY_TABLE: InjuryTemplate[] = [
    {
        name: 'Cracked Ribs',
        description: 'Every breath is work.',
        attributePenalties: { constitution: -1 }
    },
    {
        name: 'Torn Shoulder',
        description: 'The arm will not come fully up.',
        attributePenalties: { strength: -1 }
    },
    {
        name: 'Bad Leg',
        description: 'It holds, but it does not hurry.',
        attributePenalties: { dexterity: -1 },
        speedPenalty: 1
    },
    {
        name: 'Concussion',
        description: 'The world arrives a moment late.',
        attributePenalties: { intuition: -1 }
    },
    {
        name: 'Ruined Hand',
        description: 'Two fingers no longer answer.',
        attributePenalties: { dexterity: -1 }
    },
    {
        name: 'Deep Gash',
        description: 'It reopens whenever it is forgotten.',
        attributePenalties: { constitution: -1 }
    },
    {
        name: 'Rattled Nerve',
        description: 'Loud noises land harder than they should.',
        attributePenalties: { charisma: -1 }
    }
];

export const activeInjuries = (character: Character): Injury[] =>
    (character.injuries ?? []).filter(injury => !injury.scarred);

export const scars = (character: Character): Injury[] =>
    (character.injuries ?? []).filter(injury => injury.scarred);

/**
 * The scars, once each with a count: "Concussion ×27, Rattled Nerve ×2".
 *
 * Every fall leaves one, and they are kept on purpose, so a character who has gone down often
 * carries dozens. Listed one by one, a sheet read *Concussion, Concussion, Concussion* for six
 * lines. First-earned first, and the count only where there is more than one.
 */
export const tallyScars = (character: Character): string => {
    const counts = new Map<string, number>();
    scars(character).forEach(scar => counts.set(scar.name, (counts.get(scar.name) ?? 0) + 1));
    return [...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(', ');
};

/**
 * Total attribute penalty from active injuries.
 * Applied at use sites rather than written into `attributes`, so healing cleanly restores
 * the character without needing to remember what was subtracted.
 */
export const injuryAttributePenalty = (
    character: Character,
    attribute: keyof CharacterAttributes
): number =>
    activeInjuries(character)
        .reduce((total, injury) => total + (injury.attributePenalties[attribute] ?? 0), 0);

/** Total movement penalty from active injuries. */
export const injurySpeedPenalty = (character: Character): number =>
    activeInjuries(character)
        .reduce((total, injury) => total + (injury.speedPenalty ?? 0), 0);

/**
 * Injure a character who has been downed.
 *
 * Returns the injury taken, or null when they were lucky or already at the cap. Mutates the
 * character, matching how the rest of the combat path works.
 */
export const applyDownedInjury = (
    character: Character,
    rng: Rng,
    chance = 0.6
): Injury | null => {
    if (activeInjuries(character).length >= MAX_ACTIVE_INJURIES) return null;
    if (!rng.bool(chance)) return null;

    const template = rng.pick(INJURY_TABLE);
    // One of each kind at a time; a second Bad Leg is not interesting.
    if (activeInjuries(character).some(injury => injury.name === template.name)) return null;

    const injury: Injury = {
        ...template,
        id: `injury_${template.name.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}`
    };

    character.injuries = [...(character.injuries ?? []), injury];
    return injury;
};

/**
 * Heal at the guild.
 *
 * Active injuries become scars rather than disappearing — the penalty lifts, the history
 * stays. Returns how many were healed.
 */
export const healInjuries = (character: Character): number => {
    const active = activeInjuries(character);
    if (active.length === 0) return 0;

    character.injuries = (character.injuries ?? []).map(injury =>
        injury.scarred ? injury : { ...injury, scarred: true }
    );
    return active.length;
};

/** A character carrying wounds that guild downtime would clear. */
export const needsDowntime = (character: Character): boolean =>
    activeInjuries(character).length > 0;

/** Short readable summary, e.g. "Bad Leg, Concussion". */
export const describeInjuries = (character: Character): string =>
    activeInjuries(character).map(injury => injury.name).join(', ');
