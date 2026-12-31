/**
 * Wilderness maps for random encounters.
 *
 * When travel triggers an encounter the party drops into a small tactical map generated
 * from the biome they were crossing — dense cover in a forest, open ground in grassland,
 * broken rock in mountains. Fully seeded (ADR-005), so the same encounter on the same run
 * always produces the same battlefield.
 *
 * Unlike the authored starter rooms these templates are generated per encounter. They are
 * still treated as read-only templates once built (ADR-004): the `MapInstance` carries the
 * mutable state.
 */

import { Room, RoomCell, CellType, Position } from '../../room-editor/types/Room';
import { Biome, BIOMES } from '../../world/types/Biome';
import { Season } from '../../world/types/Weather';
import { themeFor } from './TownThemes';
import { MapInstance, MapEntity } from '../../world/types/World';
import { Character, Race } from '../../character-builder/types/Character';
import { pickRaceForBiome, encounterSize } from '../../world/utils/EncounterTables';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { CLASSES } from '../../character-builder/data/Classes';
import { PROFESSIONS } from '../../character-builder/data/Professions';
import { BACKGROUNDS } from '../../character-builder/data/Backgrounds';
import { Rng, createRng, deriveSeed } from '../../../shared/utils/Rng';
import { trainMonster, armMonster } from '../utils/Spawning';
import { mightOf } from '../utils/Might';

export const WILDERNESS_WIDTH = 19;
export const WILDERNESS_HEIGHT = 13;

/**
 * Fraction of the interior filled with impassable cover, per biome.
 *
 * Cover is what makes terrain tactically meaningful — the charter asks that encounters be
 * winnable several ways, and something to break line of sight behind is what makes a
 * non-combat approach possible at all.
 */
const COVER_DENSITY: Partial<Record<Biome, number>> = {
    [Biome.Forest]: 0.22,
    [Biome.Swamp]: 0.20,
    [Biome.Mountains]: 0.24,
    [Biome.Hills]: 0.12,
    [Biome.Tundra]: 0.06,
    [Biome.Grassland]: 0.05,
    [Biome.Desert]: 0.05,
    [Biome.Coast]: 0.08,
    [Biome.Ocean]: 0.0
};

/**
 * What an ambush is fought over, per biome.
 *
 * The ground comes from `TownThemes`, which already answers "what is underfoot here" for every
 * biome in the game — grass in the meadows, sand in the dunes, snow on the tundra. Reusing it
 * is the point: a second table saying the same thing is a second table to get wrong, and a
 * settlement and the field outside it stand on the same earth.
 *
 * Cover is the one thing the town table cannot supply, because a town’s planting is decorative
 * and cover has to *block*. Every entry here is non-walkable and every one of them is something
 * that actually grows or lies there — trees in the forest, rock in the mountains, water in the
 * swamp. It was a grey `wall` everywhere, so an ambush in a meadow was fought around blocks of
 * masonry standing in the grass.
 */
const COVER: Partial<Record<Biome, CellType>> = {
    [Biome.Forest]: 'tree',
    [Biome.Grassland]: 'tree',
    [Biome.Hills]: 'rock',
    [Biome.Mountains]: 'rock',
    [Biome.Desert]: 'rock',
    [Biome.Tundra]: 'rock',
    [Biome.Swamp]: 'water',
    [Biome.Coast]: 'water',
    [Biome.Ocean]: 'water'
};

/**
 * The tag that marks a battlefield as a deck, and therefore as being at sea.
 *
 * Read rather than inferred from the biome, because the *map* is what the rules care
 * about: there is no escape from a deck because of what a deck is, not because of what
 * was underneath the party when the fight started.
 */
export const DECK_TAG = 'deck';

/** True when this battlefield is a ship's deck. See `DECK_TAG`. */
export const isDeckRoom = (room: Room | undefined | null): boolean =>
    room?.tags?.includes(DECK_TAG) === true;

/**
 * The deck of the party's own boat, for a fight at sea.
 *
 * A sea encounter used to be generated like any other: open ground the colour of water
 * with a walkable border round it, so a party attacked in the middle of the ocean fought
 * on a meadow and withdrew by walking off the edge of the sea.
 *
 * The hull is a lens — widest amidships, tapering to bow and stern — and **everything
 * outside it is water and does not accept a foot**. That is the whole of "no escape at
 * sea": not a rule that refuses to let the party leave, but a map with nowhere to leave
 * to. The border ring of `exit` cells that every land ambush carries is simply absent.
 *
 * Cargo is the cover. A deck with nothing on it is a duel in a corridor, and the charter
 * asks for more than one way through a fight; crates and barrels are what a boat has.
 */
const generateDeckRoom = (rng: Rng): Room => {
    const centre = { x: Math.floor(WILDERNESS_WIDTH / 2), y: Math.floor(WILDERNESS_HEIGHT / 2) };

    /** Half the deck's length at this row: full amidships, cut back toward bow and stern. */
    const hullAt = (y: number): [number, number] => {
        const offset = Math.abs(y - centre.y);
        if (offset > 4) return [1, 0];
        return [2 + offset, WILDERNESS_WIDTH - 3 - offset];
    };

    const cells: RoomCell[][] = [];
    for (let y = 0; y < WILDERNESS_HEIGHT; y++) {
        const [from, to] = hullAt(y);
        const row: RoomCell[] = [];

        for (let x = 0; x < WILDERNESS_WIDTH; x++) {
            if (x < from || x > to) {
                row.push({ type: 'water', walkable: false });
                continue;
            }

            /*
             * The middle stays clear so nobody starts inside a barrel, and so do the two
             * ends, which is where `buildEncounter` puts the hostiles — a fight that began
             * with half the boarders shuffled into the bilges would be no fight.
             */
            const amidships = Math.abs(x - centre.x) <= 2 && Math.abs(y - centre.y) <= 1;
            const atTheRails = x <= from + 1 || x >= to - 1;
            const clutter = !amidships && !atTheRails
                && rng.derive(`cargo:${x},${y}`).next() < 0.14;

            row.push(clutter
                ? { type: rng.derive(`what:${x},${y}`).next() < 0.5 ? 'crate' : 'barrel', walkable: false }
                : { type: 'planks', walkable: true });
        }

        cells.push(row);
    }

    return {
        id: `wilderness_${Biome.Ocean}_${rng.seed}`,
        name: 'Boarded at sea',
        description: 'Your own deck, and something on it that did not sail with you.',
        dimensions: { width: WILDERNESS_WIDTH, height: WILDERNESS_HEIGHT },
        cells,
        createdAt: new Date(),
        updatedAt: new Date(),
        tags: ['wilderness', Biome.Ocean, DECK_TAG],
        difficulty: 1
    };
};

/**
 * Where the party was caught, as a place: *"You come to a mountain pass."*
 *
 * The map was `Forest — ambush`, which read like a label on a filing drawer and made the
 * log say *"You come to Forest — ambush."* That it is an ambush is already on screen — the
 * header says *Ambushed while travelling* — so the name only has to say where.
 */
const WAYLAID_AT: Partial<Record<Biome, string>> = {
    [Biome.Coast]: 'a stretch of shore',
    [Biome.Grassland]: 'open grassland',
    [Biome.Forest]: 'a forest clearing',
    [Biome.Hills]: 'a fold in the hills',
    [Biome.Mountains]: 'a mountain pass',
    [Biome.Desert]: 'open desert',
    [Biome.Swamp]: 'a stretch of swamp',
    [Biome.Tundra]: 'open tundra'
};

/** Generate the battlefield for an encounter in a given biome. */
export const generateWildernessRoom = (biome: Biome, rng: Rng): Room => {
    /*
     * Open water is the one biome the party cannot be standing on, so a fight there is
     * fought on the thing that is keeping them up. Routed here rather than at the call
     * site so that `rebuildEncounterRoom` reproduces a deck from a saved ambush without
     * knowing decks exist — the template id is unchanged.
     */
    if (biome === Biome.Ocean) return generateDeckRoom(rng);

    const density = COVER_DENSITY[biome] ?? 0.1;
    const ground = themeFor(biome).verge;
    const cover = COVER[biome] ?? 'rock';
    const centre = { x: Math.floor(WILDERNESS_WIDTH / 2), y: Math.floor(WILDERNESS_HEIGHT / 2) };

    const cells: RoomCell[][] = [];
    for (let y = 0; y < WILDERNESS_HEIGHT; y++) {
        const row: RoomCell[] = [];
        for (let x = 0; x < WILDERNESS_WIDTH; x++) {
            const onBorder =
                x === 0 || y === 0 || x === WILDERNESS_WIDTH - 1 || y === WILDERNESS_HEIGHT - 1;

            // The border is the way out — the party can always withdraw. Fleeing is a
            // legitimate solution, not a failure state (charter: multiple solutions).
            if (onBorder) {
                row.push({ type: 'exit' as CellType, walkable: true });
                continue;
            }

            // Keep the middle clear so nobody spawns inside a rock.
            const nearCentre =
                Math.abs(x - centre.x) <= 2 && Math.abs(y - centre.y) <= 1;

            const isCover = !nearCentre && rng.derive(`cover:${x},${y}`).next() < density;
            row.push(isCover
                ? { type: cover, walkable: false }
                : { type: ground, walkable: true });
        }
        cells.push(row);
    }

    return {
        id: `wilderness_${biome}_${rng.seed}`,
        name: WAYLAID_AT[biome] ?? `the open ${BIOMES[biome].name.toLowerCase()}`,
        description: BIOMES[biome].description,
        dimensions: { width: WILDERNESS_WIDTH, height: WILDERNESS_HEIGHT },
        cells,
        createdAt: new Date(),
        updatedAt: new Date(),
        tags: ['wilderness', biome],
        difficulty: 1
    };
};

/** Create a hostile appropriate to the biome. */
export const createBiomeMonster = (
    rng: Rng,
    biome: Biome,
    difficulty: number,
    extraTags: string[] = [],
    season?: Season,
    /** A kind the party is hunting here (`quests/utils/Quarry.ts`), in place of the draw. */
    sought?: Race
): Character => {
    // Difficulty bounds what the land is allowed to send, not merely how strong it is.
    const race = sought ?? pickRaceForBiome(rng, biome, extraTags, difficulty, season);
    const characterClass = rng.pick(CLASSES);

    const monster = CharacterStorage.createBaseCharacter(
        race.name,
        'monster',
        race.id,
        characterClass.id,
        rng.pick(PROFESSIONS).id,
        rng.pick(BACKGROUNDS).id,
        'monster_default'
    );

    /*
     * What it knows is its race's, unless it trained — see `trainMonster`. This builder
     * never reset the class's starting spells, so a plain skeleton that happened to draw
     * Druid cast Web at the party.
     */
    trainMonster(monster, race, characterClass, rng);
    /* And what it fights with — its own body, or a weapon that suits it. See `armMonster`. */
    armMonster(monster, race, rng.derive('arms'));

    const level = Math.max(1, Math.round(difficulty));
    monster.level = level;
    monster.maxHealth = Math.max(1, Math.round(monster.maxHealth * (1 + (level - 1) * 0.25) * mightOf(race)));
    monster.currentHealth = monster.maxHealth;
    return monster;
};

export interface EncounterBuild {
    room: Room;
    instance: MapInstance;
    monsters: Character[];
}

/**
 * Build a complete random encounter: battlefield, party placement and hostiles.
 *
 * The party starts at the centre and hostiles a few tiles off, so the first turn is a real
 * decision — close, withdraw to the border, or take cover — rather than an immediate melee.
 */
export const buildEncounter = (options: {
    biome: Biome;
    rng: Rng;
    memberIds: string[];
    worldPosition: Position;
    difficulty?: number;
    /** Encounter tags contributed by the weather and the season, e.g. undead in snow. */
    extraTags?: string[];
    /** The season, which decides which seasonal creatures are about (`Race.seasons`). */
    season?: Season;
    /** What the party is hunting in this country: the first of those met is one of them. */
    sought?: Race;
}): EncounterBuild => {
    const { biome, rng, memberIds, worldPosition, difficulty = 1, extraTags = [], season, sought } = options;

    const room = generateWildernessRoom(biome, rng.derive('terrain'));
    const centre = { x: Math.floor(WILDERNESS_WIDTH / 2), y: Math.floor(WILDERNESS_HEIGHT / 2) };

    const instanceId = `encounter_${worldPosition.x}_${worldPosition.y}_${rng.seed}`;
    const roomInstanceId = `${instanceId}_r0`;

    const walkable = (position: Position): boolean =>
        room.cells[position.y]?.[position.x]?.walkable === true;

    /**
     * The border is the way out, and nobody starts standing on it.
     *
     * It is made of `exit` cells, which are **walkable** — so `claim` accepted them, and a
     * hostile placed at `centre.x + 5 + i` landed on the edge at i = 4, with
     * `centre.x - 5 - i` doing the same on the other side. A monster spawned in the border
     * ring: standing in the way out, in the one place the party is guaranteed to want to
     * reach, and reading on screen as something embedded in the outer wall.
     *
     * Worse than cosmetic. The border exists so that withdrawing is always available — the
     * charter’s multiple-solutions rule — and a hostile sitting on it takes that away.
     */
    const interior = (position: Position): boolean =>
        position.x > 0 && position.y > 0
        && position.x < WILDERNESS_WIDTH - 1 && position.y < WILDERNESS_HEIGHT - 1;

    const taken = new Set<string>();
    const claim = (position: Position): boolean => {
        const key = `${position.x},${position.y}`;
        if (taken.has(key) || !interior(position) || !walkable(position)) return false;
        taken.add(key);
        return true;
    };

    // Party around the centre.
    const partyEntities: MapEntity[] = [];
    memberIds.forEach((characterId, index) => {
        const offsets: Position[] = [
            centre,
            { x: centre.x - 1, y: centre.y },
            { x: centre.x + 1, y: centre.y },
            { x: centre.x, y: centre.y + 1 },
            { x: centre.x - 2, y: centre.y },
            { x: centre.x + 2, y: centre.y }
        ];
        const spot = offsets.slice(index).find(claim) ?? offsets.find(claim);
        if (!spot) return;
        partyEntities.push({
            id: `entity_${characterId}`,
            characterId,
            position: spot,
            roomInstanceId,
            faction: 'party'
        });
    });

    // Hostiles along the far side, kept off the party's doorstep.
    const monsters: Character[] = [];
    const hostileEntities: MapEntity[] = [];
    const count = encounterSize(rng.derive('size'), Math.max(1, memberIds.length));

    for (let i = 0; i < count; i++) {
        const monster = createBiomeMonster(
            rng.derive(`monster:${i}`), biome, difficulty, extraTags, season, i === 0 ? sought : undefined);
        /*
         * Kept off the party’s doorstep and off the border, with the row of fallbacks that
         * used to be implicit in "walk further out". Clamped rather than extended, because
         * walking further out is exactly what ran into the edge.
         */
        const candidates: Position[] = [
            { x: centre.x + 5, y: centre.y - 1 + i },
            { x: centre.x + 5, y: centre.y + 1 - i },
            { x: centre.x + 4, y: centre.y + i },
            { x: centre.x - 5, y: centre.y - 1 + i },
            { x: centre.x - 4, y: centre.y + i },
            { x: centre.x + 5 + (i % 3), y: centre.y },
            { x: centre.x - 5 - (i % 3), y: centre.y }
        ];

        /*
         * And a sweep of the far half if every named spot is taken, so a large party never
         * silently loses monsters from its own ambush.
         */
        const spot = candidates.find(claim) ?? (() => {
            for (let y = 1; y < WILDERNESS_HEIGHT - 1; y++) {
                for (let x = 1; x < WILDERNESS_WIDTH - 1; x++) {
                    const at = { x, y };
                    if (Math.abs(x - centre.x) < 4) continue;
                    if (claim(at)) return at;
                }
            }
            return undefined;
        })();

        if (!spot) continue;

        monsters.push(monster);
        hostileEntities.push({
            id: `entity_${monster.id}`,
            characterId: monster.id,
            position: spot,
            roomInstanceId,
            faction: 'hostile'
        });
    }

    const instance: MapInstance = {
        id: instanceId,
        locationId: 'wilderness',
        name: room.name,
        level: 0,
        seed: rng.seed,
        rooms: [{
            instanceId: roomInstanceId,
            roomTemplateId: room.id,
            origin: { x: 0, y: 0 },
            exploredCells: [],
            // Generated maps carry no authored markers, so nothing is left to resolve.
            consumedPlacements: []
        }],
        connections: [],
        entities: [...partyEntities, ...hostileEntities]
    };

    return { room, instance, monsters };
};

/**
 * Rebuild the battlefield behind a stored ambush, from the instance alone.
 *
 * ## Why this has to exist
 *
 * A generated map has two halves living in different places (ADR-004): the `MapInstance` is
 * runtime state and is saved with the session, while the `Room` template is derived and was
 * only ever held in React state. Anything that rebuilds that state from storage — a page
 * reload, a hot reload in dev, a remount — restores the instance and loses the template, and
 * `buildMapGrid` drops a room whose template is missing. Every cell then resolves to null
 * and the whole map draws as one void tile: a black rectangle where the fight should be.
 *
 * `generateLocationMap` already solved this for towns and dungeons, but it can only work
 * from a `WorldLocation`, and an ambush does not happen at one.
 *
 * ## How it is recovered
 *
 * Everything needed is already on the instance. The biome is named in the template id, and
 * `instance.seed` is the root seed `buildEncounter` derived its terrain stream from — so
 * `deriveSeed(seed, 'terrain')` reproduces the identical stream and therefore the identical
 * map, exactly as `buildEncounter` built it the first time (ADR-005).
 *
 * Returns null rather than a substitute if the rebuilt room does not match the id it was
 * asked for. A *different* battlefield under the party's feet — walls where there were none,
 * mid-fight — would be far worse than a black screen.
 */
export const rebuildEncounterRoom = (instance: MapInstance): Room | null => {
    const templateId = instance.rooms[0]?.roomTemplateId ?? '';

    // `wilderness_<biome>_<seed>`. Matched loosely on the middle so a biome whose name
    // contains an underscore still resolves.
    const parsed = /^wilderness_(.+)_(\d+)$/.exec(templateId);
    const biome = parsed?.[1] as Biome | undefined;
    if (!biome || !Object.values(Biome).includes(biome)) return null;

    const room = generateWildernessRoom(biome, createRng(deriveSeed(instance.seed, 'terrain')));
    return room.id === templateId ? room : null;
};

/** True when this instance is an ambush map rather than a place on the world. */
export const isEncounterInstance = (instance: MapInstance): boolean =>
    instance.locationId === 'wilderness';

/* ---- A camp on the road ---------------------------------------------------- */

/** Where the fire is: the middle of the map. The tent stands two cells north of it. */
export const CAMP_FIRE: Position = { x: Math.floor(WILDERNESS_WIDTH / 2), y: Math.floor(WILDERNESS_HEIGHT / 2) };
export const CAMP_TENT: Position = { x: CAMP_FIRE.x, y: CAMP_FIRE.y - 2 };

/**
 * The ground a camp is made on: the wild of the biome, the way an ambush's is, with a space
 * cleared in the middle and the tent and the fire put down in it.
 *
 * Pure in its biome and seed (ADR-005), and named for both — \`camp_<biome>_<seed>\` — so
 * \`rebuildCampRoom\` can put it back from the saved instance alone, as \`rebuildEncounterRoom\`
 * does an ambush's.
 */
export const campRoom = (biome: Biome, seed: number): Room => {
    const wild = generateWildernessRoom(biome, createRng(deriveSeed(seed, 'terrain')));

    /* The ground the clearing is made of: whatever the wild walks on most. */
    const counts = new Map<CellType, number>();
    wild.cells.forEach(row => row.forEach(cell => {
        if (cell.walkable && cell.type !== 'exit') counts.set(cell.type, (counts.get(cell.type) ?? 0) + 1);
    }));
    const ground = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'grass';

    const cells = wild.cells.map((row, y) => row.map((cell, x): RoomCell => {
        const onBorder = x === 0 || y === 0 || x === WILDERNESS_WIDTH - 1 || y === WILDERNESS_HEIGHT - 1;
        if (onBorder) return cell;
        if (x === CAMP_FIRE.x && y === CAMP_FIRE.y) return { type: 'campfire', walkable: false };
        if (x === CAMP_TENT.x && y === CAMP_TENT.y) return { type: 'tent', walkable: false };
        /* Cleared round them, so there is room to stand by either and nothing to trip on. */
        const cleared = Math.abs(x - CAMP_FIRE.x) <= 3 && Math.abs(y - CAMP_FIRE.y) <= 3;
        return cleared && !cell.walkable ? { type: ground, walkable: true } : cell;
    }));

    return {
        ...wild,
        id: `camp_${biome}_${seed}`,
        /* Lower case, as an ambush's ground is: the log says `You come to the camp.` */
        name: 'the camp',
        description: `Stopped for the night in ${wild.name}.`,
        cells,
        tags: ['camp', 'wilderness', biome]
    };
};

/** A camp, ready to stand in: the ground, and the party round the fire. Nobody else, yet. */
export const buildCamp = (options: {
    biome: Biome;
    seed: number;
    memberIds: string[];
    worldPosition: Position;
}): { room: Room; instance: MapInstance } => {
    const { biome, seed, memberIds, worldPosition } = options;
    const room = campRoom(biome, seed);
    const instanceId = `camp_${worldPosition.x}_${worldPosition.y}_${seed}`;
    const roomInstanceId = `${instanceId}_r0`;

    /* South of the fire, where the party would sit down: a row, then a second row. */
    const spots: Position[] = [0, -1, 1, -2, 2, 0, -1, 1]
        .map((dx, index) => ({ x: CAMP_FIRE.x + dx, y: CAMP_FIRE.y + (index < 5 ? 2 : 3) }))
        .filter(at => room.cells[at.y]?.[at.x]?.walkable);

    const entities: MapEntity[] = memberIds.slice(0, spots.length).map((characterId, index) => ({
        id: `entity_${characterId}`,
        characterId,
        position: spots[index],
        roomInstanceId,
        faction: 'party'
    }));

    return {
        room,
        instance: {
            id: instanceId,
            locationId: 'camp',
            name: room.name,
            level: 0,
            seed,
            rooms: [{
                instanceId: roomInstanceId,
                roomTemplateId: room.id,
                origin: { x: 0, y: 0 },
                exploredCells: [],
                consumedPlacements: []
            }],
            connections: [],
            entities
        }
    };
};

/** Put a camp's ground back from its saved instance — see \`campRoom\` and \`rebuildEncounterRoom\`. */
export const rebuildCampRoom = (instance: MapInstance): Room | null => {
    /* A seed can be negative (`camp_hills_-2099666005`): the 2026-11-13 playtest reloaded into a black camp. */
    const parsed = /^camp_(.+)_(-?\d+)$/.exec(instance.rooms[0]?.roomTemplateId ?? '');
    const biome = parsed?.[1] as Biome | undefined;
    if (!biome || !Object.values(Biome).includes(biome)) return null;
    const room = campRoom(biome, Number(parsed?.[2]));
    return room.id === instance.rooms[0]?.roomTemplateId ? room : null;
};

/** True when this instance is a camp on the road. */
export const isCampInstance = (instance: MapInstance): boolean => instance.locationId === 'camp';

/**
 * Where something that finds the camp comes in: one cell inside the edge of the map, spread
 * round it — the dark beyond the firelight — and never on anybody. As many as asked for, or as
 * many as there is room for.
 */
export const campAmbushSpots = (room: Room, taken: Position[], count: number, rng: Rng): Position[] => {
    const inside = (at: Position) => room.cells[at.y]?.[at.x]?.walkable === true
        && !taken.some(one => one.x === at.x && one.y === at.y);
    const ring: Position[] = [];
    for (let y = 1; y < WILDERNESS_HEIGHT - 1; y++) {
        for (let x = 1; x < WILDERNESS_WIDTH - 1; x++) {
            const edge = x === 1 || y === 1 || x === WILDERNESS_WIDTH - 2 || y === WILDERNESS_HEIGHT - 2;
            if (edge && inside({ x, y })) ring.push({ x, y });
        }
    }

    /* Each next one as far as it can be from those already placed, from a random start. */
    const chosen: Position[] = [];
    if (ring.length > 0) chosen.push(ring[rng.int(0, ring.length - 1)]);
    while (chosen.length < count && chosen.length < ring.length) {
        const apart = (at: Position) => Math.min(...chosen.map(one =>
            Math.max(Math.abs(one.x - at.x), Math.abs(one.y - at.y))));
        const next = ring
            .filter(at => !chosen.includes(at))
            .reduce((best, at) => (apart(at) > apart(best) ? at : best));
        chosen.push(next);
    }
    return chosen;
};
