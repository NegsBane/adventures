/**
 * Populating a map from its authored placement markers.
 *
 * Room designs have been able to mark `spawn_point`, `npc_location`, `treasure_chest`,
 * `fixed_item` and `random_item_spot` since June, and nothing has ever read them. This is
 * where they finally do something.
 *
 * Everything here is seeded (ADR-005): the same map and seed always produce the same
 * monsters. `consumedPlacements` records what has already been resolved, so re-entering a
 * cleared room does not respawn it (ADR-004 — that state lives on the MapInstance, never
 * on the authored Room).
 */

import { Position, Room, PlacementType } from '../../room-editor/types/Room';
import { Character, CharacterClass, Race } from '../../character-builder/types/Character';
import { withOwnLooks } from '../../character-builder/utils/Appearances';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { advanceToLevel } from '../../character-builder/utils/ExperienceSystem';
import { pickByThreat } from '../../world/utils/Threat';
import { RACES } from '../../character-builder/data/Races';
import { monsterRoster, gargantuanRoster, isGargantuan } from '../../character-builder/data/Roster';
import { GARGANTUAN_SPAN } from './Footprint';
import { CLASSES } from '../../character-builder/data/Classes';
import { PROFESSIONS } from '../../character-builder/data/Professions';
import { BACKGROUNDS } from '../../character-builder/data/Backgrounds';
import { MapInstance, MapEntity, cellKey } from '../../world/types/World';
import { Rng } from '../../../shared/utils/Rng';
import { personName, sexOfName } from '../data/Names';
import { mightOf } from './Might';
import { fitFor, hasWater, livesOnLand } from '../../world/utils/Habitat';
import { withBestWeapon } from '../../character-builder/utils/StartingEquipment';

export interface PlacementMarker {
    placement: PlacementType;
    /** Map-space position. */
    position: Position;
    roomInstanceId: string;
    /** Stable id, used for `consumedPlacements`. */
    id: string;
    itemId?: string;
    /**
     * Whatever the authored cell carried.
     *
     * Town generation uses this to record an occupant's trade, so the innkeeper behind the
     * inn's door speaks as an innkeeper rather than as a generic townsperson.
     */
    properties?: Record<string, unknown>;
}

/** Every placement marker on a map, in a stable order so seeded results are reproducible. */
export const findPlacements = (
    instance: MapInstance,
    templates: Map<string, Room>
): PlacementMarker[] => {
    const markers: PlacementMarker[] = [];

    instance.rooms.forEach(roomInstance => {
        const template = templates.get(roomInstance.roomTemplateId);
        if (!template) return;

        template.cells.forEach((row, y) => {
            row.forEach((cell, x) => {
                if (!cell.placementType) return;
                const position = { x: x + roomInstance.origin.x, y: y + roomInstance.origin.y };
                markers.push({
                    placement: cell.placementType,
                    position,
                    roomInstanceId: roomInstance.instanceId,
                    id: `${roomInstance.instanceId}:${cellKey(position)}`,
                    itemId: cell.itemId,
                    // Carried through so a marker can say what it is: an `npc_location`
                    // inside a smithy holds a smith, not a generic townsperson.
                    properties: cell.properties
                });
            });
        });
    });

    return markers;
};

/**
 * Somebody, rather than something.
 *
 * Consuming a marker means *there is nothing left to take from it* — the chest is empty,
 * the scrap has been read. Applied to a person it meant something else entirely: talking to
 * a townsperson made them **vanish off the street**, because the renderer hides a spent
 * marker and the finder stops returning one.
 *
 * So a person stays where they are and stays worth clicking. What consumption records for
 * them is narrower and still needed: that they have already said their piece, and already
 * thrown in with the party if they were ever going to.
 */
export const isPerson = (placement: PlacementType): boolean => placement === 'npc_location';

/**
 * The marker on a given cell, if any.
 *
 * Spent markers are skipped — except people, who are still standing there. The caller
 * decides what a second conversation is worth; see `hasBeenResolved`.
 */
export const findPlacementAt = (
    instance: MapInstance,
    templates: Map<string, Room>,
    position: Position
): PlacementMarker | null => {
    const consumed = new Set(instance.rooms.flatMap(room => room.consumedPlacements));
    const departed = new Set(
        instance.rooms.flatMap(room => room.departedPlacements ?? []));

    return findPlacements(instance, templates).find(marker =>
        marker.position.x === position.x &&
        marker.position.y === position.y &&
        (!consumed.has(marker.id) || isPerson(marker.placement))
        && !departed.has(marker.id)
    ) ?? null;
};

/** Whether this marker has already been acted on. */
export const hasBeenResolved = (instance: MapInstance, markerId: string): boolean =>
    instance.rooms.some(room => room.consumedPlacements.includes(markerId));

/** Whether whoever stood here has gone — see `MapInstanceRoom.departedPlacements`. */
export const hasDeparted = (instance: MapInstance, markerId: string): boolean =>
    instance.rooms.some(room => (room.departedPlacements ?? []).includes(markerId));

/**
 * Create a companion the party can recruit.
 *
 * Per ADR-009 this is the primary way a party grows — found through exploration, not hired.
 * Companions are drawn from the player races and marked `ai`, so they fight alongside the
 * party rather than being controlled directly.
 */
export const createCompanion = (rng: Rng, level = 1): Character => {
    const race = rng.pick(RACES);
    const characterClass = rng.pick(CLASSES);
    const profession = rng.pick(PROFESSIONS);
    const background = rng.pick(BACKGROUNDS);

    const companion = CharacterStorage.createBaseCharacter(
        personName(rng, COMPANION_NAMES),
        'ai',
        race.id,
        characterClass.id,
        profession.id,
        background.id,
        'companion_default'
    );

    /* What their name says, and not what falls out of an id that is made anew each time (`figureSexOf`). */
    companion.sex = sexOfName(companion.name);
    withOwnLooks(companion, rng);

    /* Levelled properly, not labelled — see `advanceToLevel`. */
    advanceToLevel(companion, level);
    return withBestWeapon(companion);
};

/**
 * Names for found companions. Deliberately plain and medieval, matching the mood.
 *
 * Now the seed of a style rather than the whole pool: `personName` draws from these about a
 * third of the time and generates the rest from the same elements. Twelve names meant two
 * companions in a row called Bram often enough to notice, and a companion is supposed to be
 * an event you remember.
 */
export const COMPANION_NAMES = [
    'Bram', 'Edda', 'Corwin', 'Maerwyn', 'Halvard', 'Ysolde',
    'Rurik', 'Nesta', 'Osric', 'Gwenllian', 'Aldous', 'Sefa'
];

/**
 * Create a monster character for a spawn point.
 *
 * Reuses `createBaseCharacter`, so monsters get the same attribute, skill and equipment
 * pipeline as player characters — which is what makes them valid combat participants.
 */
/**
 * How often a monster has really trained in its class — one in eight.
 *
 * Every monster is built with a class, because `createBaseCharacter` needs one for its hit
 * die. Most of them have not *learned* it: a skeleton is a skeleton. A few have, and those
 * few are the exception worth naming.
 */
export const CLASSED_MONSTER_CHANCE = 0.125;

/**
 * What a monster knows, and what it is called for it.
 *
 * A monster knows what its **race** knows — unless it is one of the few that trained, and
 * then it knows its class's spells too and **says so in its name**: *Skeleton Sorcerer*.
 *
 * Both halves were reported. A giant rat threw fire bolts, because `createBaseCharacter`
 * copies the class's starting spells onto anybody and a monster's class is random — eight
 * of twelve classes carry spells. That was fixed here once; the wilderness builder kept the
 * fault, and a plain skeleton on the road cast Web. And a creature casting a spell nothing
 * about it explains is the other half: if a class is doing something, the name says which.
 *
 * One function for both builders, so they cannot drift apart again. Mutates `monster`, as
 * the builders around it do.
 */
export const trainMonster = (
    monster: Character,
    race: Race,
    characterClass: CharacterClass,
    rng: Rng
): void => {
    const own = race.knownSpells ? [...race.knownSpells] : [];
    const taught = characterClass.startingSpells ?? [];

    if (taught.length > 0 && rng.bool(CLASSED_MONSTER_CHANCE)) {
        monster.name = `${race.name} ${characterClass.name}`;
        monster.knownSpells = [...new Set([...own, ...taught])];
        return;
    }

    monster.knownSpells = own;
};

/**
 * What a monster fights with: its own body, or a weapon that suits it.
 *
 * `createBaseCharacter` hands every character the starting kit of its class, profession and
 * background — right for a player, and for a monster a random draw. Measured over 400 monsters:
 * **374 carried a weapon and 115 could strike from range**, 43 of them with a longbow; a Crow
 * Flock wore chainmail and a helmet and carried a longsword and a shield. An Insect Swarm shot a
 * ranger from three cells away down a corridor. The kit made beasts fight like soldiers, and the
 * armour made them hard to hit; it was much of why a new character could not win a fight.
 *
 * Now the kit is taken away, and a creature that would carry something is given one weapon that
 * fits it — a bow for an archer, a trident for a sailfin, a blade or a mace for an armed dead
 * man or a goblin. Everything else fights with what it is: `naturalAttackOf` in `Combat.ts`.
 * No armour for anybody; how hard a creature is to hurt is its race's business (its hide,
 * its traits), not a coat it was issued.
 *
 * One function for both builders, as `trainMonster` is. Mutates `monster`.
 */
const WIELDERS: Array<[RegExp, string[]]> = [
    [/archer/i, ['71']],                                        // Shortbow
    [/sailfin|merrow/i, ['57']],                               // Trident
    [/centaur/i, ['50']],                                       // Spear
    [/skeleton|oathbound knight|revenant|wight/i, ['1', '43', '35']], // Longsword, Mace, Battleaxe
    /* A faction's soldiers (`Race.faction`), each with the arm of their station. */
    [/bowman/i, ['71']],                                        // Shortbow
    [/levy|militia/i, ['50']],                                  // Spear
    [/knight|man-at-arms|sellsword/i, ['1']],                   // Longsword
    [/zealot|warden/i, ['43']],                                 // Mace
    [/champion/i, ['35']],                                      // Battleaxe
    [/guard\b/i, ['2']],                                        // Shortsword
    [/rite-keeper/i, ['61']]                                    // Wooden Staff
];
const HUMANOID_ARMS = ['2', '50', '43', '33', '24'];            // Shortsword, Spear, Mace, Handaxe, Dagger
const SMALL_HUMANOID_ARMS = ['24', '2', '50'];                  // Dagger, Shortsword, Spear

export const armMonster = (monster: Character, race: Race, rng: Rng): void => {
    const named = WIELDERS.find(([pattern]) => pattern.test(race.name))?.[1];
    const choices = named
        ?? (race.category === 'Humanoids'
            ? (race.size === 'small' || race.size === 'tiny' ? SMALL_HUMANOID_ARMS : HUMANOID_ARMS)
            : null);

    monster.equipment = choices ? { main_hand: rng.pick(choices) } : {};
    monster.inventory = { ...monster.inventory, items: [] };
};

/**
 * How tough the weakest creatures are, as a share of everybody else's health.
 *
 * A creature's level comes from where it is, so a rat swarm at difficulty 1 was a level-1
 * creature with the 16 health a level-1 hero has. Measured over 2,000 fights each, a lone
 * level-1 ranger beat one only 61% of the time toe to toe, and the playtest that found it
 * fell three times in five fights to swarms. Threat 1 is vermin, goblins and the like, the
 * things a new character is meant to cut their teeth on. At 0.6 the same ranger wins about
 * 82%, and a full party walks through them, which is what the weakest creatures are for.
 */
export const LOW_THREAT_HEALTH = 0.6;

export const createMonster = (
    rng: Rng,
    difficulty: number,
    /**
     * The races this ground actually holds, if the generator said (§6.1).
     *
     * A territory’s resident supplies its own kind; the threat ceiling is applied to
     * whatever it supplies, **after** it has chosen. That ordering is the whole safety
     * property — see the note in `pickByThreat`.
     *
     * Absent means the old behaviour: the whole roster, under the same ceiling. That is
     * what a wilderness ambush and a hand-authored map still want.
     */
    roster?: Race[]
): Character => {
    /*
     * What is sent, not merely how strong it is.
     *
     * This was `rng.pick(monsterRoster())` — a uniform draw from all fifty-six — and difficulty
     * only set the level afterwards. A dungeon two tiles from the origin therefore fielded a
     * level-1 minotaur, which is still a minotaur: the race carries the strength and the
     * constitution, and level is a small multiplier on top. See `world/utils/Threat.ts`.
     */
    const race = pickByThreat(rng, difficulty, roster && roster.length > 0 ? roster : undefined);
    return buildMonster(rng, difficulty, race);
};

/**
 * A monster of a race already chosen, at a difficulty.
 *
 * The second half of `createMonster`, split out for the one caller that must not draw by threat:
 * a lair's heart, which asks for a gargantuan creature by name and which `pickByThreat` would
 * never hand it (`Roster.isGargantuan`). Called from `createMonster` with the same stream it
 * drew the race from, so every monster that was drawn before is drawn exactly as before.
 */
export const buildMonster = (rng: Rng, difficulty: number, race: Race): Character => {
    const characterClass = rng.pick(CLASSES);
    const profession = rng.pick(PROFESSIONS);
    const background = rng.pick(BACKGROUNDS);

    const monster = CharacterStorage.createBaseCharacter(
        race.name,
        'monster',
        race.id,
        characterClass.id,
        profession.id,
        background.id,
        'monster_default'
    );

    /*
     * A monster knows what its **race** knows, and nothing else.
     *
     * `createBaseCharacter` copies the class’s starting spells onto any character it makes,
     * which is right for a player who chose to be a wizard and catastrophic here: a monster
     * is handed a class **at random**, eight of the twelve classes carry spells, and so two
     * of every three creatures in the game could cast whatever the dice gave them.
     *
     * Reported as a **giant rat throwing fire bolts**, which is the polite version — the
     * same roll was making oozes pray and zombies bless each other.
     *
     * Set explicitly rather than deleted, so the meaning of the field stays what it is
     * everywhere else: absent means *the default for what you are*, and for a monster that
     * default has to be **nothing**, not a class list it never chose.
     */
    trainMonster(monster, race, characterClass, rng);
    /* And what it fights with — its own body, or a weapon that suits it. See `armMonster`. */
    armMonster(monster, race, rng.derive('arms'));

    // Difficulty raises level; health is recomputed from the class hit die.
    const level = Math.max(1, Math.round(difficulty));
    monster.level = level;
    const lowThreat = (race.threat ?? 1) <= 1 ? LOW_THREAT_HEALTH : 1;
    monster.maxHealth = Math.max(1, Math.round(
        monster.maxHealth * (1 + (level - 1) * 0.25) * lowThreat * mightOf(race)));
    monster.currentHealth = monster.maxHealth;

    return monster;
};

/** How much health the foe has that a new character meets first. */
export const FIRST_FOE_HEALTH = 5;

/**
 * The first foe of a run: one of a weak kind, by itself, who has learned nothing.
 *
 * A run begins alone and at level 1, with any of the twelve classes, over a cellar whose monster was
 * drawn like any other. A playtest met three imps, four jackalopes and a swarm there in three visits,
 * and died in the first minute. This one is for learning to strike and to block, and it has nothing in
 * its hands: blow for blow, without a spell or a step back, even a monk or a sorcerer wins nine times
 * in ten in turns, and always in the live world.
 */
export const firstFoe = (rng: Rng, race: Race): Character => {
    const foe = buildMonster(rng, 1, race);
    foe.name = race.name;
    foe.knownSpells = [];
    foe.equipment = {};
    foe.maxHealth = Math.min(foe.maxHealth, FIRST_FOE_HEALTH);
    foe.currentHealth = foe.maxHealth;
    return foe;
};

export interface SpawnResult {
    entities: MapEntity[];
    monsters: Character[];
    /** Marker ids resolved by this pass. */
    consumed: string[];
}

/**
 * Spawn hostiles for every unconsumed `spawn_point` on a map.
 *
 * Returns new entities and their characters rather than mutating the instance, so the
 * caller decides when to commit and persist them.
 */
export const spawnHostiles = (options: {
    instance: MapInstance;
    templates: Map<string, Room>;
    rng: Rng;
    difficulty?: number;
    /**
     * Markers somebody has already claimed, by id.
     *
     * The named creatures — the dungeon boss, a quarter captain — choose a spawn point
     * before this runs, and without being told they had, this filled it as well. Measured:
     * **27 of 27 bosses and 829 of 829 captains ended up sharing a cell with an anonymous
     * monster**, and whichever the lookup found first is who the party actually met.
     *
     * Not folded into `consumedPlacements`, which means *this has been dealt with and must
     * never fire again* and is written to the save. A claim is about this one call.
     */
    claimed?: string[];
    /** A dungeon's floor: with too little on it for its size, more is put there (`thinSpots`). */
    fill?: boolean;
}): SpawnResult => {
    const { instance, templates, rng, difficulty = 1, claimed = [], fill = false } = options;

    const already = new Set([
        ...instance.rooms.flatMap(room => room.consumedPlacements),
        ...claimed
    ]);
    const spawnPoints = findPlacements(instance, templates)
        .filter(marker => marker.placement === 'spawn_point' && !already.has(marker.id));

    /* What needs water is not on a floor without any (`world/utils/Habitat.ts`). */
    const wet = hasWater(instance, templates);
    const entities: MapEntity[] = [];
    const monsters: Character[] = [];
    const consumed: string[] = [];

    spawnPoints.forEach(marker => {
        // A labelled child stream per marker, so adding a spawn point elsewhere on the map
        // cannot change what this one produces (ADR-005).
        /*
         * Who lives here, written onto the marker by the generator.
         *
         * The territory decided this when the floor was cut, and it travels on the cell
         * rather than being recomputed — the spawner runs long afterwards, from a stored
         * instance, and has no idea what a territory is. `RoomCell.properties` already
         * carried an NPC’s trade the same way.
         */
        const named = Array.isArray(marker.properties?.races)
            ? (marker.properties?.races as unknown[]).filter(
                (id): id is string => typeof id === 'string')
            : [];

        const roster = fitFor(named
            .map(id => monsterRoster().find(race => race.id === id))
            .filter((race): race is Race => race !== undefined), wet);
        /* The one a new character meets first, and nobody with it: see `firstFoe`. */
        const first = marker.properties?.firstFoe === true && roster.length > 0;

        /*
         * The master of a lair, where the boss is not standing on it.
         *
         * A lair's heart is the spot its design built for the biggest thing on the floor
         * (`DungeonGeneration`, *lairs*). On the bottom floor the boss takes it; anywhere else
         * whatever is drawn for it is raised as a quarter's captain is — so the den of the
         * floor is never home to the same goblin as the storeroom next door.
         */
        const master = marker.properties?.lair === true;

        /*
         * And the master of a lair is gargantuan, when there is anything gargantuan to be.
         *
         * Four cells big, and the heart is the one place built for that: the square round it
         * is kept clear by the design and by the generator. These creatures are met nowhere
         * else — every draw by threat leaves them out — so they are asked for here by name,
         * and built at the floor's own difficulty like everything else on it.
         */
        const giants = master ? gargantuanRoster().filter(race => wet || livesOnLand(race)) : [];
        const stream = rng.derive(`spawn:${marker.id}`);
        const monster = first ? firstFoe(stream, roster[0]) : giants.length > 0
            ? buildMonster(stream, difficulty + LAIR_MASTER_LEVELS, stream.derive('gargantuan').pick(giants))
            : createMonster(stream, difficulty + (master ? LAIR_MASTER_LEVELS : 0), roster);
        if (master) {
            monster.maxHealth = Math.max(1, Math.round(monster.maxHealth * LAIR_MASTER_HEALTH));
            monster.currentHealth = monster.maxHealth;
            monster.dungeonBoss = true;
        }
        monsters.push(monster);
        entities.push({
            id: `entity_${monster.id}`,
            characterId: monster.id,
            position: marker.position,
            roomInstanceId: marker.roomInstanceId,
            faction: 'hostile',
            /* Counted as a pack of one already, so the live world calls no others (`Packs.ts`). */
            ...(first ? { pack: 1, gentle: true } : {}),
            ...(isGargantuan(monster.race) ? { span: GARGANTUAN_SPAN } : {})
        });
        consumed.push(marker.id);
    });

    /* Once, as the floor is first seen: later it is empty because the party has emptied it. */
    if (fill && instance.rooms.every(room => room.consumedPlacements.length === 0) && !instance.entities.some(one => one.faction === 'hostile')) {
        const taken = findPlacements(instance, templates).filter(marker => marker.placement === 'spawn_point').map(marker => marker.position);
        thinSpots(instance, templates, taken).forEach(spot => {
            const monster = createMonster(rng.derive(`thin:${spot.position.x},${spot.position.y}`), difficulty);
            monsters.push(monster);
            entities.push({
                id: `entity_${monster.id}`, characterId: monster.id, position: spot.position, roomInstanceId: spot.roomInstanceId, faction: 'hostile'
            });
        });
    }

    return { entities, monsters, consumed };
};

/** Open floor for each one that lives there, and how many a floor has at least, and is filled up to. */
const FLOOR_EACH = 90;
const FEWEST = 4;
const FILLED_TO = 8;

/**
 * Where more could live on a floor that is thin for its size, as far from what is there as can be.
 *
 * One in ten dungeons of a single floor came out with two or three spawn points in six rooms, and
 * the party walked through empty halls. Topped up here rather than in the generator, which draws the
 * floors of every old save anew from their seeds.
 */
export const thinSpots = (
    instance: MapInstance, templates: Map<string, Room>, taken: Array<{ x: number; y: number }>
): Array<{ position: { x: number; y: number }; roomInstanceId: string }> => {
    /* Nor beside the way in. */
    const doors = instance.rooms.flatMap(room => (templates.get(room.roomTemplateId)?.cells ?? []).flatMap((row, y) => row.flatMap((cell, x) =>
        (cell.type === 'exit' || cell.type === 'entrance' || cell.type === 'stairs_up' ? [{ x: x + room.origin.x, y: y + room.origin.y }] : []))));
    const floor = instance.rooms.flatMap(room => (templates.get(room.roomTemplateId)?.cells ?? []).flatMap((row, y) => row.flatMap((cell, x) =>
        (cell.walkable && !cell.placementType && !NOT_TO_STAND_ON.has(cell.type)
            ? [{ position: { x: x + room.origin.x, y: y + room.origin.y }, roomInstanceId: room.instanceId }] : []))));
    const wanted = Math.min(FILLED_TO, Math.max(FEWEST, Math.round(floor.length / FLOOR_EACH)));
    const missing = wanted - taken.length;
    const spots: typeof floor = [];
    const away = (at: { x: number; y: number }): number =>
        Math.min(99, ...[...taken, ...doors, ...spots.map(one => one.position)].map(one => Math.max(Math.abs(one.x - at.x), Math.abs(one.y - at.y))));
    for (let i = 0; i < missing; i++) {
        const next = floor.reduce<(typeof floor)[number] | null>((best, one) => (!best || away(one.position) > away(best.position) ? one : best), null);
        if (!next || away(next.position) < 5) break;
        spots.push(next);
    }
    return spots;
};

/** How much tougher the master of a lair is than the floor: a captain's measure (`Bosses.CAPTAIN_LEVELS`). */
export const LAIR_MASTER_LEVELS = 1;
export const LAIR_MASTER_HEALTH = 1.5;

/** Cells that do something, which nothing is ever put down on. */
const NOT_TO_STAND_ON = new Set([
    'door', 'secret_door', 'stairs_up', 'stairs_down', 'hatch_up', 'hatch_down',
    'elevator_up', 'elevator_down', 'pit_down', 'entrance', 'exit', 'tunnel', 'steps', 'timber_steps'
]);

/**
 * Put down the creatures a job sent the party for, where the job said they would be.
 *
 * A job that says *"Put down 3 Skeleton Warriors around the Cold Delve"* only counts kills made
 * there — and the Cold Delve draws its monsters from whoever holds each part of it, so a
 * particular race may simply never turn up. The quarry is chosen from what the site's
 * difficulty allows (`killAt` in `quests/data/Templates.ts`); this makes sure it is there.
 *
 * Unused spawn points first, then the open floor furthest from the party, never on a cell
 * anybody is standing on or one that does something. Built with `createMonster` and a roster
 * of one, so they are the same creatures the floor would have drawn; one that came out as
 * something else (the race above the floor's ceiling) is left out rather than mislabelled.
 */
export const placeQuarry = (options: {
    instance: MapInstance;
    templates: Map<string, Room>;
    race: Race;
    count: number;
    difficulty: number;
    rng: Rng;
    /** Where the party is, to put them at the far end. */
    from: Position;
}): { entities: MapEntity[]; monsters: Character[] } => {
    const { instance, templates, race, count, difficulty, rng, from } = options;
    if (count <= 0) return { entities: [], monsters: [] };

    const taken = new Set(instance.entities.map(one => cellKey(one.position)));
    const away = (at: Position) => Math.abs(at.x - from.x) + Math.abs(at.y - from.y);

    const marked = findPlacements(instance, templates)
        .filter(marker => marker.placement === 'spawn_point' && !taken.has(cellKey(marker.position)))
        .sort((a, b) => away(b.position) - away(a.position))
        .map(marker => ({ position: marker.position, roomInstanceId: marker.roomInstanceId }));

    const open: Array<{ position: Position; roomInstanceId: string }> = [];
    instance.rooms.forEach(room => {
        templates.get(room.roomTemplateId)?.cells.forEach((row, y) => row.forEach((cell, x) => {
            if (!cell.walkable || cell.placementType || NOT_TO_STAND_ON.has(cell.type)) return;
            const position = { x: x + room.origin.x, y: y + room.origin.y };
            if (!taken.has(cellKey(position))) open.push({ position, roomInstanceId: room.instanceId });
        }));
    });
    open.sort((a, b) => away(b.position) - away(a.position));

    const spots = [...marked, ...open].slice(0, count);
    const entities: MapEntity[] = [];
    const monsters: Character[] = [];

    spots.forEach((spot, at) => {
        /* Not drawn by threat: the job has named them, and a floor too mild for them would send none (`MonsterLevels.ts`). */
        const monster = buildMonster(rng.derive(`quarry:${at}`), difficulty, race);
        monsters.push(monster);
        entities.push({
            id: `entity_${monster.id}`,
            characterId: monster.id,
            position: spot.position,
            roomInstanceId: spot.roomInstanceId,
            faction: 'hostile'
        });
    });

    return { entities, monsters };
};

/** Record resolved markers on the instance so they do not fire again. */
export const markPlacementsConsumed = (
    instance: MapInstance,
    consumed: string[]
): MapInstance => {
    if (consumed.length === 0) return instance;
    const consumedSet = new Set(consumed);

    return {
        ...instance,
        rooms: instance.rooms.map(room => {
            const forThisRoom = [...consumedSet].filter(id => id.startsWith(`${room.instanceId}:`));
            if (forThisRoom.length === 0) return room;
            return {
                ...room,
                consumedPlacements: [...new Set([...room.consumedPlacements, ...forThisRoom])]
            };
        })
    };
};

/** The same for traps that somebody has stilled, and that did not go off (`MapInstanceRoom.disarmedTraps`). */
export const markTrapsDisarmed = (instance: MapInstance, ids: string[]): MapInstance => {
    const spent = markPlacementsConsumed(instance, ids);
    if (spent === instance) return instance;
    return {
        ...spent,
        rooms: spent.rooms.map(room => {
            const here = ids.filter(id => id.startsWith(`${room.instanceId}:`));
            return here.length > 0 ? { ...room, disarmedTraps: [...new Set([...(room.disarmedTraps ?? []), ...here])] } : room;
        })
    };
};

/**
 * Record that whoever stood on these markers has gone with the party.
 *
 * The companion case, and the only one. Everything else that is finished with is merely
 * consumed — see `MapInstanceRoom.departedPlacements` for why those are two things.
 */
export const markPlacementsDeparted = (
    instance: MapInstance,
    departed: string[]
): MapInstance => {
    if (departed.length === 0) return instance;
    const departedSet = new Set(departed);

    return {
        ...instance,
        rooms: instance.rooms.map(room => {
            const forThisRoom = [...departedSet].filter(id => id.startsWith(`${room.instanceId}:`));
            if (forThisRoom.length === 0) return room;
            return {
                ...room,
                departedPlacements: [...new Set([...(room.departedPlacements ?? []), ...forThisRoom])]
            };
        })
    };
};
