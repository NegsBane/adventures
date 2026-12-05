/**
 * Random encounters while travelling — the last piece of Slice 3.
 */

import {
    buildEncounter,
    generateWildernessRoom,
    createBiomeMonster,
    WILDERNESS_WIDTH,
    WILDERNESS_HEIGHT
} from '../data/WildernessMaps';
import { racesForBiome, pickRaceForBiome, encounterSize } from '../../world/utils/EncounterTables';
import { buildMapGrid } from '../utils/MapGrid';
import { Biome } from '../../world/types/Biome';
import { createRng } from '../../../shared/utils/Rng';
import { ENCOUNTER_THRESHOLD } from '../hooks/useOverworld';
import {
    encounterChance, MAX_DANGER, MIN_ENCOUNTER_CHANCE, MAX_ENCOUNTER_CHANCE, RIDDEN_FLOOR, campChance, CAMP_SHARE
} from '../../world/utils/Danger';
import { avoidanceFor, CONVEYANCES } from '../../party/types/Conveyance';

const rng = (seed: string) => createRng(seed);

describe('EncounterTables', () => {
    it('offers creatures for every biome', () => {
        Object.values(Biome).forEach(biome => {
            expect(racesForBiome(biome).length).toBeGreaterThan(0);
        });
    });

    it('matches creatures to terrain', () => {
        const oceanRaces = racesForBiome(Biome.Ocean).map(r => r.id);
        const forestRaces = racesForBiome(Biome.Forest).map(r => r.id);

        expect(oceanRaces).toContain('kraken');
        // A kraken has no business in a forest.
        expect(forestRaces).not.toContain('kraken');
    });

    it('draws undead in the mountains and swamp, per their tags', () => {
        expect(racesForBiome(Biome.Mountains).some(r => r.category === 'Undead')).toBe(true);
        expect(racesForBiome(Biome.Swamp).some(r => r.category === 'Undead')).toBe(true);
    });

    it('picks reproducibly from a seed', () => {
        expect(pickRaceForBiome(rng('x'), Biome.Forest).id)
            .toBe(pickRaceForBiome(rng('x'), Biome.Forest).id);
    });

    // ADR-009: a run starts solo, so an early pack ambush would be an unwinnable wall.
    it('keeps encounters small for a solo party', () => {
        for (let i = 0; i < 40; i++) {
            const size = encounterSize(rng(`s${i}`), 1);
            expect(size).toBeGreaterThanOrEqual(1);
            expect(size).toBeLessThanOrEqual(2);
        }
    });

    it('scales modestly with party size but stays capped', () => {
        for (let i = 0; i < 40; i++) {
            expect(encounterSize(rng(`p${i}`), 6)).toBeLessThanOrEqual(3);
        }
    });
});

describe('generateWildernessRoom', () => {
    it('produces a map of the expected size', () => {
        const room = generateWildernessRoom(Biome.Forest, rng('a'));
        expect(room.cells).toHaveLength(WILDERNESS_HEIGHT);
        expect(room.cells[0]).toHaveLength(WILDERNESS_WIDTH);
    });

    it('is reproducible from a seed', () => {
        const a = generateWildernessRoom(Biome.Forest, rng('same'));
        const b = generateWildernessRoom(Biome.Forest, rng('same'));
        expect(a.cells.map(r => r.map(c => c.type))).toEqual(b.cells.map(r => r.map(c => c.type)));
    });

    // Withdrawing is a legitimate answer to a fight (charter: multiple solutions).
    it('leaves the whole border walkable as a way out', () => {
        const room = generateWildernessRoom(Biome.Mountains, rng('b'));
        const border = [
            ...room.cells[0],
            ...room.cells[WILDERNESS_HEIGHT - 1],
            ...room.cells.map(r => r[0]),
            ...room.cells.map(r => r[WILDERNESS_WIDTH - 1])
        ];
        expect(border.every(cell => cell.walkable)).toBe(true);
        expect(border.every(cell => cell.type === 'exit')).toBe(true);
    });

    it('gives dense biomes more cover than open ones', () => {
        const coverCount = (biome: Biome) =>
            generateWildernessRoom(biome, rng('cover')).cells
                .flat().filter(cell => !cell.walkable).length;

        expect(coverCount(Biome.Forest)).toBeGreaterThan(coverCount(Biome.Grassland));
        expect(coverCount(Biome.Mountains)).toBeGreaterThan(coverCount(Biome.Desert));
    });

    it('keeps the centre clear so nothing spawns inside cover', () => {
        Object.values(Biome).forEach(biome => {
            const room = generateWildernessRoom(biome, rng(`c-${biome}`));
            const cx = Math.floor(WILDERNESS_WIDTH / 2);
            const cy = Math.floor(WILDERNESS_HEIGHT / 2);
            expect(room.cells[cy][cx].walkable).toBe(true);
        });
    });
});

describe('buildEncounter', () => {
    const build = (seed = 'enc', memberIds = ['hero']) =>
        buildEncounter({
            biome: Biome.Forest,
            rng: rng(seed),
            memberIds,
            worldPosition: { x: 12, y: -8 },
            difficulty: 2
        });

    it('places the party and at least one hostile', () => {
        const { instance, monsters } = build();

        expect(instance.entities.some(e => e.faction === 'party')).toBe(true);
        expect(monsters.length).toBeGreaterThan(0);
        expect(instance.entities.filter(e => e.faction === 'hostile')).toHaveLength(monsters.length);
    });

    it('places every entity on a walkable cell', () => {
        const { room, instance } = build();
        const grid = buildMapGrid(instance, new Map([[room.id, room]]));

        instance.entities.forEach(entity => {
            expect(grid.isWalkable(entity.position)).toBe(true);
        });
    });

    it('never stacks two entities on one cell', () => {
        const { instance } = build('stack', ['a', 'b', 'c', 'd']);
        const keys = instance.entities.map(e => `${e.position.x},${e.position.y}`);
        expect(new Set(keys).size).toBe(keys.length);
    });

    // The first turn should be a decision, not an unavoidable melee.
    it('starts hostiles away from the party', () => {
        const { instance } = build();
        const party = instance.entities.find(e => e.faction === 'party')!;

        instance.entities.filter(e => e.faction === 'hostile').forEach(hostile => {
            const distance =
                Math.abs(hostile.position.x - party.position.x) +
                Math.abs(hostile.position.y - party.position.y);
            expect(distance).toBeGreaterThan(1);
        });
    });

    it('draws hostiles from the biome', () => {
        const { monsters } = build();
        const forestIds = racesForBiome(Biome.Forest).map(r => r.id);
        monsters.forEach(monster => expect(forestIds).toContain(monster.race.id));
    });

    it('is reproducible from the same seed and position', () => {
        const a = build('fixed');
        const b = build('fixed');

        expect(a.instance.entities.map(e => e.position)).toEqual(b.instance.entities.map(e => e.position));
        expect(a.monsters.map(m => m.race.id)).toEqual(b.monsters.map(m => m.race.id));
    });

    it('ties the instance id to the world tile', () => {
        expect(build().instance.id).toContain('12');
        expect(build().instance.id).toContain('-8');
    });

    it('scales monster level with difficulty', () => {
        const easy = buildEncounter({
            biome: Biome.Forest, rng: rng('d'), memberIds: ['hero'],
            worldPosition: { x: 0, y: 0 }, difficulty: 1
        });
        const hard = buildEncounter({
            biome: Biome.Forest, rng: rng('d'), memberIds: ['hero'],
            worldPosition: { x: 0, y: 0 }, difficulty: 6
        });

        expect(hard.monsters[0].level).toBeGreaterThan(easy.monsters[0].level);
        expect(hard.monsters[0].maxHealth).toBeGreaterThan(easy.monsters[0].maxHealth);
    });

    it('handles every biome without failing', () => {
        Object.values(Biome).forEach(biome => {
            const result = buildEncounter({
                biome, rng: rng(`b-${biome}`), memberIds: ['hero'],
                worldPosition: { x: 0, y: 0 }
            });
            expect(result.monsters.length).toBeGreaterThan(0);
        });
    });
});

describe('createBiomeMonster', () => {
    it('creates a valid, biome-appropriate monster', () => {
        const monster = createBiomeMonster(rng('m'), Biome.Tundra, 3);

        expect(monster.controlType).toBe('monster');
        expect(monster.currentHealth).toBe(monster.maxHealth);
        expect(monster.maxHealth).toBeGreaterThan(0);
        expect(racesForBiome(Biome.Tundra).map(r => r.id)).toContain(monster.race.id);
    });
});

/**
 * How often travelling turns into a fight.
 *
 * This was one number and it was wrong twice over: crossing the accumulated-travel
 * threshold *was* the encounter, and the threshold was low. Mountains cost 3 a tile and a
 * diagonal step costs half again, so a party crossing high ground in bad weather met
 * something every three or four paces and the overworld became a corridor of ambushes.
 *
 * It is two numbers now. The threshold says how much ground earns a **check**;
 * `encounterChance` says whether the check comes to anything, and mostly it does not.
 */
describe('encounter pacing', () => {
    it('uses a threshold high enough that travel is not constant combat', () => {
        // Grassland costs 1/tile, so this is a meaningful stretch of road per check.
        expect(ENCOUNTER_THRESHOLD).toBeGreaterThanOrEqual(20);
    });

    it('never makes crossing the threshold a certainty', () => {
        for (let danger = 1; danger <= MAX_DANGER; danger++) {
            expect(encounterChance(danger)).toBeGreaterThan(0);
            expect(encounterChance(danger)).toBeLessThan(1);
        }
    });

    it('keeps the heartland quiet', () => {
        expect(encounterChance(1)).toBe(MIN_ENCOUNTER_CHANCE);
        expect(encounterChance(1)).toBeLessThanOrEqual(0.35);
    });

    it('makes the frontier dangerous', () => {
        expect(encounterChance(MAX_DANGER)).toBe(MAX_ENCOUNTER_CHANCE);
        expect(encounterChance(MAX_DANGER)).toBeGreaterThan(encounterChance(1) * 2);
    });

    it('rises the further out the party has wandered', () => {
        const byDistance = Array.from({ length: MAX_DANGER }, (_, i) => encounterChance(i + 1));
        byDistance.slice(1).forEach((chance, index) => {
            expect(chance).toBeGreaterThan(byDistance[index]);
        });
    });

    it('clamps rather than extrapolating off either end', () => {
        expect(encounterChance(0)).toBe(encounterChance(1));
        expect(encounterChance(-5)).toBe(encounterChance(1));
        expect(encounterChance(999)).toBe(encounterChance(MAX_DANGER));
    });

    /**
     * The change, in the units the report was made in.
     *
     * A party crossing mountains in fair weather pays 3 a tile, so it takes nine tiles to
     * earn a check and a bit under a third of those checks fire. Three or four steps
     * between fights is no longer reachable anywhere in the world.
     */
    it('puts many tiles between fights even on the worst ground', () => {
        const worstCostPerTile = 3 * 1.5; // mountains, taken diagonally
        const tilesPerCheck = ENCOUNTER_THRESHOLD / worstCostPerTile;
        const expectedTiles = tilesPerCheck / encounterChance(MAX_DANGER);

        expect(expectedTiles).toBeGreaterThan(6);
    });

    it('leaves settled country quieter still', () => {
        const expectedTiles = ENCOUNTER_THRESHOLD / encounterChance(1);
        expect(expectedTiles).toBeGreaterThan(60);
    });
});

/**
 * What a horse is actually for.
 *
 * `pace` halves the days a journey costs and skips no tiles — deliberately, because the
 * overworld would otherwise become a menu. But the encounter check runs on **ground
 * crossed**, so before this a mounted party crossed exactly as much ground and met exactly
 * as many things: a horse bought the calendar and nothing else, which is not what anybody
 * expects a horse to buy.
 *
 * So the benefit lands on whether a check *becomes* a fight. Seeing it coming and being gone
 * before it reaches the road is the thing being modelled, and it is a different question
 * from how long the road took.
 */
describe('riding past trouble', () => {
    const mounted = (ids: string[], afloat = false) => avoidanceFor(ids, afloat);

    it('is nothing at all on foot, which is where every party starts', () => {
        expect(mounted([])).toBe(0);
        expect(encounterChance(5, mounted([]))).toBe(encounterChance(5));
    });

    it('makes the road quieter on a mount', () => {
        [1, 5, MAX_DANGER].forEach(danger => {
            expect(encounterChance(danger, mounted(['riding_horse'])))
                .toBeLessThan(encounterChance(danger));
        });
    });

    /** Better horses, quieter road — or the cheap one is strictly the right buy. */
    it('is worth more on the better mount', () => {
        expect(encounterChance(5, mounted(['riding_horse'])))
            .toBeLessThan(encounterChance(5, mounted(['pack_mules'])));
        expect(encounterChance(5, mounted(['pack_mules'])))
            .toBeLessThan(encounterChance(5));
    });

    /**
     * Never silence. The note on `MIN_ENCOUNTER_CHANCE` forbids a region with no risk in it,
     * because the safe route would become the only route — and a horse must not create that
     * region by the back door.
     */
    it('never makes a road entirely safe, however good the horses', () => {
        for (let danger = 1; danger <= MAX_DANGER; danger++) {
            [0.4, 0.9, 1, 5].forEach(avoids => {
                expect(encounterChance(danger, avoids)).toBeGreaterThanOrEqual(RIDDEN_FLOOR);
                expect(encounterChance(danger, avoids)).toBeGreaterThan(0);
            });
        }
    });

    it('still rises the further out the party rides', () => {
        const ridden = Array.from({ length: MAX_DANGER },
            (_, at) => encounterChance(at + 1, mounted(['riding_horse'])));

        ridden.slice(1).forEach((chance, at) =>
            expect(chance).toBeGreaterThanOrEqual(ridden[at]));
    });

    /** Nobody rides a horse across the water, so it counts on land and nowhere else. */
    it('is worth nothing at sea', () => {
        expect(mounted(['riding_horse'], true)).toBe(0);
        expect(encounterChance(5, mounted(['riding_horse'], true))).toBe(encounterChance(5));
    });

    it('is declared by every conveyance, so none is quietly undecided', () => {
        CONVEYANCES.forEach(one => {
            expect(typeof one.avoids).toBe('number');
            expect(one.avoids).toBeGreaterThanOrEqual(0);
            expect(one.avoids).toBeLessThan(1);
        });
    });

    /** And it is said before it is bought, because nothing in this game is bought blind. */
    it('is mentioned in what a mount says about itself', () => {
        CONVEYANCES.filter(one => one.avoids > 0).forEach(one => {
            expect(one.description).toMatch(/near you|away from/i);
        });
    });
});

/**
 * A night in the open.
 *
 * Camping is the charter-safe recovery: free, always available, no bed required. What it
 * costs is a day and a **small** chance of being found — small enough that the night is
 * worth taking, real enough that stopping on the frontier is a decision.
 */
describe('stopping for the night', () => {
    it('is far quieter than being on the move', () => {
        for (let danger = 1; danger <= MAX_DANGER; danger++) {
            expect(campChance(danger)).toBeLessThan(encounterChance(danger));
        }
    });

    /** Very small, in the words the item asked for: single figures near home. */
    it('is a small risk even at its worst', () => {
        expect(campChance(1)).toBeLessThan(0.1);
        expect(campChance(MAX_DANGER)).toBeLessThan(0.2);
    });

    /** And never nothing, or the safe route becomes the only route — see the note above. */
    it('is never a guarantee of a quiet night', () => {
        for (let danger = 1; danger <= MAX_DANGER; danger++) {
            expect(campChance(danger)).toBeGreaterThan(0);
        }
    });

    /**
     * The one property worth stating over a separate table: the frontier stays worse than
     * the heartland whether the party is walking or stopped, for free, because this is
     * expressed against the travelling curve rather than beside it.
     */
    it('still rises the further out they have camped', () => {
        const byDistance = Array.from({ length: MAX_DANGER }, (_, at) => campChance(at + 1));

        byDistance.slice(1).forEach((chance, at) =>
            expect(chance).toBeGreaterThan(byDistance[at]));
    });

    it('keeps the same share of the road at every distance', () => {
        for (let danger = 1; danger <= MAX_DANGER; danger++) {
            expect(campChance(danger) / encounterChance(danger)).toBeCloseTo(CAMP_SHARE, 6);
        }
    });
});
