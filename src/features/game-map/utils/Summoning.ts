/**
 * Another creature arrives, mid-fight.
 *
 * Four abilities in the roster mean this — `Call the Fallen`, `Summon Lesser`, `Animate Trees`,
 * and the wight's half of `Warmth Drain`, which is `Call the Fallen` wearing a different name —
 * and **nothing in the game could add an entity to a map after it had been generated.** The
 * pieces all existed separately: `createMonster` makes a character, `spawnHostiles` places
 * them at authored markers, `rollInitiative` orders an encounter. What was missing was the
 * join, and the join is the interesting part.
 *
 * ## Where a new arrival goes in the order
 *
 * **Last.** A fight in progress has a fixed order and an arrival has no initiative roll of
 * its own to slot into it, so the only two honest answers are *last this round* or *next
 * round*. Last this round is the one that keeps a summon worth doing without making it free:
 * a creature that acted the moment it appeared would hand the summoner an extra turn for the
 * price of an action, which is the nearest thing the combat system has to a hard fail —
 * three summoners in a room would act six times before the party acted twice.
 *
 * ## Once, and weaker
 *
 * A summoner calls once per fight and calls things two threat tiers below itself. Both
 * numbers exist for the same reason: an encounter that doubles every round is not a fight
 * the party can read, and the charter asks that a fight be something you can see the shape
 * of. See `TRAIT_LIMITS` for the family this belongs to.
 */

import { Character, Race } from '../../character-builder/types/Character';
import { Summoning } from '../../character-builder/utils/Abilities';
import { Position } from '../../room-editor/types/Room';
import { MapEntity, MapInstance } from '../../world/types/World';
import { Rng } from '../../../shared/utils/Rng';
import { monsterRoster, isGargantuan } from '../../character-builder/data/Roster';
import { tierOf } from '../../world/utils/Threat';
import { waterNeedOf } from '../../world/utils/Habitat';
import { counted, withArticle } from '../../../shared/utils/Words';
import { createMonster } from './Spawning';
import { MapGrid } from './MapGrid';
import { Combatant, TurnState } from './TurnManager';

/**
 * The races a summoning could be describing.
 *
 * Matched on the name and on what the creature can do, because both are how a roster says
 * what something is: a *Skeleton* is undead by name and a *Barrow Wight* is undead by its
 * `Undead Immunity`. An author who draws a new undead gets raised by wights for free, which
 * is the entire argument for matching words rather than listing ids.
 */
export const kinFor = (
    summoning: Summoning,
    /**
     * The summoner, who is never its own kin.
     *
     * Measured: an Elderwood Walker’s words match Elderwood Walker and an Archdemon’s match
     * Archdemon, so the first version let both call up **themselves** — which is the one
     * outcome the whole design is arranged against. A thing that doubles itself for one
     * action is the nearest the combat system comes to a hard fail.
     */
    summoner?: Race,
    from: Race[] = monsterRoster()
): Race[] => {
    const words = new RegExp(summoning.kin, 'i');

    return from.filter(race =>
        race.id !== summoner?.id
        /* Never something four cells big, which would have nowhere beside the summoner to stand. */
        && !isGargantuan(race)
        /* Nor a ghost whale out of a barrow's floor: what lives in water comes only to one that lives there too. */
        && (waterNeedOf(race) !== 'lives' || (summoner !== undefined && waterNeedOf(summoner) === 'lives'))
        && (words.test(race.name)
            || (race.specialAbilities ?? []).some(ability => words.test(ability))));
};

/**
 * Cells a new arrival could stand on, nearest the summoner first.
 *
 * Searched outward a ring at a time, exactly as `stepThrough` places a party coming out of a
 * portal — a creature that appeared inside a wall or on top of somebody would be worse than
 * one that did not appear.
 */
export const roomBeside = (
    grid: MapGrid,
    from: Position,
    wanted: number
): Position[] => {
    const found: Position[] = [];
    const taken = new Set<string>();

    for (let ring = 1; ring <= 3 && found.length < wanted; ring++) {
        for (let dy = -ring; dy <= ring && found.length < wanted; dy++) {
            for (let dx = -ring; dx <= ring && found.length < wanted; dx++) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;

                const at = { x: from.x + dx, y: from.y + dy };
                const key = `${at.x},${at.y}`;
                if (taken.has(key) || !grid.isEnterable(at)) continue;

                taken.add(key);
                found.push(at);
            }
        }
    }

    return found;
};

export interface Summoned {
    instance: MapInstance;
    /** The characters that arrived, so the caller can persist them. */
    arrivals: Character[];
    /** Their entities, so they can be put into the turn order. */
    entities: MapEntity[];
    /** What to say. Empty when nothing came. */
    lines: string[];
}

/**
 * Call something up beside a creature.
 *
 * Answers with nothing rather than throwing when there is no room or no kin to call: a
 * summoner in a corridor with its back to a wall has simply failed to summon, which is a
 * readable outcome and a better one than a creature standing inside the rock.
 */
export const summonBeside = (options: {
    instance: MapInstance;
    grid: MapGrid;
    summoner: MapEntity;
    summoning: Summoning;
    /** The summoner's own level, which is what the arrivals come in under. */
    level: number;
    /** What the summoner is, so it cannot call up more of itself. */
    summonerRace?: Race;
    rng: Rng;
}): Summoned => {
    const { instance, grid, summoner, summoning, level, rng, summonerRace } = options;

    const kin = kinFor(summoning, summonerRace);
    const room = roomBeside(grid, summoner.position, summoning.count);

    if (kin.length === 0 || room.length === 0) {
        return { instance, arrivals: [], entities: [], lines: [] };
    }

    /*
     * Two tiers under the summoner, and **never out of its own kind**.
     *
     * `createMonster` reads a difficulty, works a threat ceiling out of it, and falls
     * back to the whole roster when the pool it was handed has nothing under that
     * ceiling. That fallback is right for a territory picking an ambush and wrong here:
     * measured, it had a wight raise a **Goblin Sapper**, because every undead in the
     * roster outranks a difficulty-two ceiling.
     *
     * So the floor is raised to whatever admits the weakest kin. The arrivals stay the
     * weakest things of their kind, which is the intent, rather than the weakest things
     * in the game, which is nonsense.
     */
    const weakest = kin.reduce(
        (least, race) => Math.min(least, tierOf(race)), 5);

    const admits = [1, 2, 3, 4, 5].map(tier => tier * 2)[weakest - 1] ?? 10;
    const difficulty = Math.max(1, level - summoning.below * 2, admits);

    const arrivals: Character[] = [];
    const entities: MapEntity[] = [];

    room.forEach((at, index) => {
        const monster = createMonster(rng.derive(`summon:${index}`), difficulty, kin);
        arrivals.push(monster);

        entities.push({
            id: `entity_${monster.id}`,
            characterId: monster.id,
            position: at,
            roomInstanceId: summoner.roomInstanceId,
            faction: summoner.faction
        });
    });

    const named = new Map<string, number>();
    arrivals.forEach(one => {
        const race = one.race?.name ?? 'something';
        named.set(race, (named.get(race) ?? 0) + 1);
    });

    const said = [...named.entries()]
        .map(([race, count]) => (count === 1 ? withArticle(race) : counted(count, race)))
        .join(' and ');

    return {
        instance: { ...instance, entities: [...instance.entities, ...entities] },
        arrivals,
        entities,
        lines: [`${said.charAt(0).toUpperCase()}${said.slice(1)} ${arrivals.length === 1 ? 'answers' : 'answer'}.`]
    };
};

/**
 * Put new arrivals into a fight that is already running.
 *
 * At the **end of the order**, which is the whole design decision — see the note at the top.
 * Their initiative is recorded as one below the lowest already rolled, so that if the
 * encounter is ever re-sorted they stay where they were put rather than jumping the queue.
 */
export const joinEncounter = (
    state: TurnState,
    entities: MapEntity[],
    charactersById: Map<string, Character>
): TurnState => {
    if (entities.length === 0) return state;

    const lowest = state.order.reduce(
        (least, one) => Math.min(least, one.initiative), Number.POSITIVE_INFINITY);

    const joining: Combatant[] = entities.map((entity, index) => ({
        entityId: entity.id,
        characterId: entity.characterId,
        faction: entity.faction,
        initiative: (Number.isFinite(lowest) ? lowest : 0) - 1 - index
    }));

    void charactersById;

    /*
     * At the end of their own side's block, not the end of the order: the sides take their
     * turns whole (`TurnManager`), and a summon put after the party would split the monsters'
     * turn in two. Placed after the summoner's side's last entry, so it still acts last.
     */
    const side = joining[0].faction;
    const lastOfSide = state.order.reduce((at, one, index) => (one.faction === side ? index : at), -1);
    const at = lastOfSide === -1 ? state.order.length : lastOfSide + 1;
    const order = [...state.order.slice(0, at), ...joining, ...state.order.slice(at)];

    return {
        ...state,
        order,
        /* Whoever is acting keeps acting, wherever they now sit in the list. */
        activeIndex: state.activeIndex >= at ? state.activeIndex + joining.length : state.activeIndex
    };
};

/**
 * Whether this creature has already called.
 *
 * Once per fight, recorded on the turn state rather than on the character: it is a fact about
 * *this encounter*, and writing it onto the monster would mean a wight that raised somebody
 * on floor three could never do it again on floor nine.
 */
export const hasSummoned = (state: TurnState | null, entityId: string): boolean =>
    (state?.summoned ?? []).includes(entityId);

/** Record that it has. */
export const recordSummon = (state: TurnState, entityId: string): TurnState => ({
    ...state,
    summoned: [...(state.summoned ?? []), entityId]
});
