/**
 * What happens to somebody who moves where they should not, and to a side that has lost.
 *
 * Three rules from `docs/Combat-Experience.md` §7, all about the space between the tokens rather
 * than the tokens themselves:
 *
 * - **Opportunity (7a).** Walking away from an enemy who is beside you gives them a blow as you
 *   go. Without it a fight had no front line: the rogue walked past the troll to the shaman, and
 *   standing in a doorway held nothing.
 * - **Readied (7b).** A party member can spend their action holding a blow for the first enemy
 *   to come within reach — the answer to something that will not come out from behind cover.
 * - **Nerve (7e).** A side that is losing badly breaks. Something hurt with half its friends
 *   down runs, so a fight that is won ends without walking after the last goblin for six rounds.
 *
 * One blow each a round (`TurnState.reacted`), whichever kind it was.
 *
 * Pure apart from `resolveAttack`, which changes the struck character's health in place — the
 * caller saves whoever was hit.
 */

import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { Item } from '../../items/types/Item';
import { MapGrid } from './MapGrid';
import { resolveAttack, getEquippedWeapon, BRACE_ARMOUR } from './Combat';
import { reachOf, canStrike, stride } from './Reach';
import { GARGANTUAN_REACH, nearestCellOf, spanOf } from './Footprint';

/** Armour added to a braced character — defined beside `resolveAttack`, which applies it. */
export { BRACE_ARMOUR };

/** How hurt a creature has to be before it will think of running — see `shouldFlee`. */
export const FLEE_BELOW = 0.5;

/**
 * What never runs: the dead, the made, the many and the bodiless. A skeleton that broke and
 * fled would be a skeleton that knew fear, and a swarm has nobody in it to be afraid.
 */
export const FEARLESS = new Set(['Undead', 'Constructs', 'Swarms', 'Spirits', 'Oozes', 'Elementals']);

export type ReactionKind = 'opportunity' | 'readied';

export interface Reaction {
    entity: MapEntity;
    kind: ReactionKind;
}

const standing = (entity: MapEntity, charactersById: Map<string, Character>): boolean =>
    !entity.incapacitated && (charactersById.get(entity.characterId)?.currentHealth ?? 0) > 0;

/**
 * Who gets a blow at `mover` as it steps from `from` to `to`, in the order they swing.
 *
 * Readied blows first, because they were waiting for it; then anyone it is walking away from.
 * A bystander never reacts, and nobody reacts twice in a round.
 */
export const reactionsToStep = (options: {
    mover: MapEntity;
    from: Position;
    to: Position;
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    items: Item[];
    grid: MapGrid;
    reacted?: string[];
    readied?: string[];
}): Reaction[] => {
    const { mover, from, to, entities, charactersById, items, grid } = options;
    const reacted = new Set(options.reacted ?? []);
    const readied = new Set(options.readied ?? []);

    const able = entities.filter(one => one.id !== mover.id
        && one.faction !== mover.faction
        && one.faction !== 'neutral'
        && !reacted.has(one.id)
        && standing(one, charactersById));

    const waiting: Reaction[] = able
        .filter(one => readied.has(one.id))
        .filter(one => {
            const who = charactersById.get(one.characterId);
            const reach = reachOf(who ? getEquippedWeapon(who, items) : undefined);
            /* From whichever part of it is nearest — four cells, for a gargantuan creature. */
            return canStrike(grid, nearestCellOf(one, to), to, reach)
                && !canStrike(grid, nearestCellOf(one, from), from, reach);
        })
        .map(entity => ({ entity, kind: 'readied' as const }));

    const taken = new Set(waiting.map(one => one.entity.id));
    const leaving: Reaction[] = able
        .filter(one => !taken.has(one.id))
        .filter(one => {
            /* Leaving its reach, which for something gargantuan is a cell further than an arm. */
            const arm = spanOf(one) > 1 ? GARGANTUAN_REACH : 1;
            return stride(nearestCellOf(one, from), from) <= arm && stride(nearestCellOf(one, to), to) > arm;
        })
        .map(entity => ({ entity, kind: 'opportunity' as const }));

    return [...waiting, ...leaving];
};

export interface WalkReactions {
    /** Steps of the path taken before it was stopped — all of them, unless somebody fell. */
    walked: number;
    lines: Array<{ text: string; tone: 'danger' | 'success' }>;
    struck: Record<string, 'strike' | 'hit' | 'miss'>;
    /** Everybody who has used their reaction this round, these included. */
    reacted: string[];
    /** Readied blows still held. */
    readied: string[];
    /** Whoever was walking went down. */
    downed: boolean;
    /** Ids of anyone who reacted, for the caller to save. */
    reactors: string[];
}

const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/**
 * Walk `mover` along `path`, giving each enemy its blow where it is owed, and stop if it falls.
 *
 * A blow for walking away lands as the mover leaves, so a mover it puts down falls where it
 * stood; a readied blow lands as it arrives, so it falls in the cell it stepped into.
 */
export const reactToWalk = (options: {
    mover: MapEntity;
    path: Position[];
    entities: MapEntity[];
    charactersById: Map<string, Character>;
    items: Item[];
    grid: MapGrid;
    reacted?: string[];
    readied?: string[];
    rollFn?: () => number;
    checkRollFn?: () => number;
}): WalkReactions => {
    const { mover, path, entities, charactersById, items, grid, rollFn, checkRollFn } = options;
    const victim = charactersById.get(mover.characterId);
    const reacted = [...(options.reacted ?? [])];
    let readied = [...(options.readied ?? [])];
    const lines: WalkReactions['lines'] = [];
    const struck: WalkReactions['struck'] = {};
    const reactors: string[] = [];
    const tone = mover.faction === 'party' ? 'danger' : 'success';

    let from = mover.position;
    for (let at = 0; at < path.length; at++) {
        const to = path[at];
        if (!victim) return { walked: path.length, lines, struck, reacted, readied, downed: false, reactors };

        const owed = reactionsToStep({
            mover: { ...mover, position: from }, from, to, entities, charactersById, items, grid,
            reacted, readied
        });

        for (const { entity, kind } of owed) {
            const striker = charactersById.get(entity.characterId);
            if (!striker) continue;
            const result = resolveAttack({
                attacker: striker,
                defender: victim,
                items,
                rollFn,
                checkRollFn,
                distance: stride(entity.position, kind === 'readied' ? to : from)
            });
            reacted.push(entity.id);
            reactors.push(entity.id);
            if (kind === 'readied') readied = readied.filter(id => id !== entity.id);
            struck[entity.id] = 'strike';
            struck[mover.id] = result.hit ? 'hit' : 'miss';
            lines.push({
                text: kind === 'readied'
                    ? `${striker.name} was waiting for it — ${sentence(result.description)}`
                    : `${striker.name} strikes as ${victim.name} pulls away — ${sentence(result.description)}`,
                tone
            });

            if (victim.currentHealth <= 0) {
                lines.push({ text: `${victim.name} is down!`, tone });
                return {
                    walked: kind === 'readied' ? at + 1 : at,
                    lines, struck, reacted, readied, downed: true, reactors
                };
            }
        }
        from = to;
    }

    return { walked: path.length, lines, struck, reacted, readied, downed: false, reactors };
};

/**
 * Whether a creature's nerve has gone.
 *
 * Hurt below half, and either half its side is down or it is the last one standing. Never what
 * `FEARLESS` names, and never whatever `holdsGround` says must stay — a boss that ran off the
 * map would take the quest with it.
 */
export const shouldFlee = (
    self: MapEntity,
    entities: MapEntity[],
    charactersById: Map<string, Character>,
    holdsGround: (character: Character) => boolean = () => false
): boolean => {
    const me = charactersById.get(self.characterId);
    if (!me || me.maxHealth <= 0 || me.currentHealth <= 0) return false;
    if (FEARLESS.has(me.race?.category ?? '') || holdsGround(me)) return false;
    if (me.currentHealth / me.maxHealth >= FLEE_BELOW) return false;

    const side = entities.filter(one => one.faction === self.faction);
    const up = side.filter(one => standing(one, charactersById));
    if (side.length > 1 && up.length === 1) return true;
    return side.length - up.length >= side.length / 2 && side.length > 1;
};
