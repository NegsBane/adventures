/**
 * Who casts, and what they decide to cast.
 *
 * Opens with the regression that prompted it: **a giant rat throwing fire bolts.**
 * `createBaseCharacter` copies a class's starting spells onto any character it makes, which is
 * right for a player who chose to be a wizard — and a monster is handed a class *at random*,
 * with eight of the twelve classes carrying spells. Two of every three creatures in the game
 * could cast whatever the dice gave them.
 */

import { createMonster } from '../../game-map/utils/Spawning';
import { createBiomeMonster } from '../../game-map/data/WildernessMaps';
import { Biome } from '../../world/types/Biome';
import { createRng } from '../../../shared/utils/Rng';
import { spellsFor } from '../data/Spellbook';
import { decideHostileAction } from '../../game-map/utils/HostileAi';
import { monsterRoster } from '../../character-builder/data/Roster';
import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { Position } from '../../room-editor/types/Room';

const room = (rows: string[]): MapGrid => ({
    roomAt: () => null,
    cellAt: () => null,
    isWalkable: (p: Position) => rows[p.y]?.[p.x] !== undefined && rows[p.y][p.x] !== '#',
    entityAt: () => null,
    isEnterable: () => true,
    bounds: () => ({ minX: 0, minY: 0, maxX: (rows[0]?.length ?? 1) - 1, maxY: rows.length - 1 })
});

const OPEN = room([
    '###############',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '###############'
]);

/** Two rooms and no line of sight between them. */
const SPLIT = room([
    '###############',
    '#.....###.....#',
    '#.....###.....#',
    '#.....###.....#',
    '#.....###.....#',
    '###############'
]);

describe('a monster knows what it is, not what its class rolled', () => {
    /**
     * One property, over a broad sample: **what a monster can cast is exactly what its race
     * knows.**
     *
     * Asserted of the race the monster *actually got* rather than the one asked for,
     * because `pickByThreat` may legitimately substitute — a difficulty-3 spawn cannot
     * field a threat-5 creature, and asking for one gets something else. The first version
     * of this test asserted against the requested race and failed for that reason, which is
     * the test being wrong rather than the code.
     *
     * Two hundred draws across every difficulty band, because the original fault only
     * showed when the random class happened to be one of the eight carrying spells — two
     * draws in three. A handful of samples would have caught it and nobody took them.
     */
    /**
     * The spells of its race — and its class's too, **only** when the class is in its name.
     *
     * A monster that trained in its class is *Skeleton Sorcerer* and casts like one; every
     * other monster casts what its race does and nothing else. Checked for both builders,
     * because the wilderness one kept the old fault after the dungeon one was fixed: a plain
     * skeleton on the road cast Web.
     */
    const checkSpells = (build: (draw: number) => Character) => {
        let casters = 0;
        let plain = 0;
        let trained = 0;

        for (let draw = 0; draw < 400; draw++) {
            const monster = build(draw);
            const classed = monster.name === `${monster.race.name} ${monster.characterClass.name}`;

            const expected = [...new Set([
                ...(monster.race.knownSpells ?? []),
                ...(classed ? monster.characterClass.startingSpells ?? [] : [])
            ])].sort();
            const known = spellsFor(monster).map(spell => spell.id).sort();

            expect(known).toEqual(expected);
            if (!classed) expect(monster.name).toBe(monster.race.name);

            if (classed) trained++;
            else if (expected.length > 0) casters++;
            else plain++;
        }

        // Every half has to be exercised, or the property is half checked.
        expect(plain).toBeGreaterThan(0);
        expect(casters).toBeGreaterThan(0);
        expect(trained).toBeGreaterThan(0);
        // And trained is the exception: about one in eight of those whose class casts.
        expect(trained).toBeLessThan(400 / 4);
    };

    it('gives a dungeon monster its race’s spells, and its class’s only when named for it', () => {
        checkSpells(draw => createMonster(createRng(`spawn:${draw}`), 1 + (draw % 9)));
    });

    it('gives a wilderness monster the same', () => {
        const biomes = [Biome.Forest, Biome.Hills, Biome.Swamp, Biome.Mountains, Biome.Grassland];
        checkSpells(draw => createBiomeMonster(
            createRng(`road:${draw}`), biomes[draw % biomes.length], 1 + (draw % 9)));
    });

    it('has both casting and non-casting races to draw from', () => {
        const roster = monsterRoster();
        expect(roster.filter(race => race.knownSpells?.length).length).toBeGreaterThan(0);
        expect(roster.filter(race => !race.knownSpells?.length).length).toBeGreaterThan(0);
    });
});

describe('what a caster decides', () => {
    const being = (spells: string[] | undefined, health = 1): Character => ({
        id: 'who', name: 'Who', controlType: 'monster', level: 4,
        attributes: {
            strength: 10, dexterity: 10, constitution: 10,
            intuition: 12, knowledge: 14, charisma: 10
        },
        skills: {}, currentHealth: Math.round(40 * health), maxHealth: 40,
        race: {
            id: 'r', name: 'R', description: '', attributeModifiers: {},
            size: 'medium', speed: 5, knownSpells: spells
        },
        characterClass: {
            id: 'c', name: 'C', description: '',
            primaryAttribute: 'strength', startingEquipment: [], hitDieType: 8
        },
        profession: { id: 'p', name: 'P', description: '', startingEquipment: [], startingGold: 0 },
        background: { id: 'b', name: 'B', description: '' },
        avatar: { id: 'a', name: 'A', imageData: '', category: 'other' },
        equipment: {}, inventory: { capacity: 100, items: [] },
        experience: 0, nextLevelExperience: 1000,
        createdAt: new Date(), updatedAt: new Date()
    });

    const token = (
        id: string, characterId: string, faction: MapEntity['faction'], at: Position
    ): MapEntity => ({ id, characterId, position: at, roomInstanceId: 'r', faction });

    const decide = (opts: {
        grid?: MapGrid;
        selfAt: Position;
        heroAt: Position;
        spells?: string[];
        ally?: { at: Position; health: number };
    }) => {
        const shaman = { ...being(opts.spells), id: 'shaman', name: 'Shaman' };
        const hero = { ...being(undefined), id: 'hero', name: 'Hero' };

        const charactersById = new Map<string, Character>([
            ['shaman', shaman], ['hero', hero]
        ]);

        const entities: MapEntity[] = [
            token('e_shaman', 'shaman', 'hostile', opts.selfAt),
            token('e_hero', 'hero', 'party', opts.heroAt)
        ];

        if (opts.ally) {
            charactersById.set('friend', {
                ...being(undefined, opts.ally.health), id: 'friend', name: 'Friend'
            });
            entities.push(token('e_friend', 'friend', 'hostile', opts.ally.at));
        }

        return decideHostileAction({
            self: entities[0],
            entities,
            charactersById,
            grid: opts.grid ?? OPEN,
            movementBudget: 5,
            actionAvailable: true,
            items: []
        });
    };

    const BOLTS = ['flame_dart', 'shock_lance'];
    const HEALER = ['mending_touch', 'flame_dart'];

    /**
     * Adjacency beats everything, so closing with a caster stays worth doing — the one counter
     * a melee party has. Same rule the bow follows.
     */
    it('swings when somebody is in its face, even holding a staff', () => {
        const action = decide({
            selfAt: { x: 5, y: 2 }, heroAt: { x: 6, y: 2 }, spells: BOLTS
        });
        expect(action.type).toBe('attack');
    });

    it('casts when it has a line and nobody adjacent', () => {
        const action = decide({
            selfAt: { x: 2, y: 2 }, heroAt: { x: 8, y: 2 }, spells: BOLTS
        });
        expect(action.type).toBe('cast');
    });

    /** Focus a creature never spends is focus it may as well not have had. */
    it('picks the most expensive spell that reaches', () => {
        const action = decide({
            selfAt: { x: 2, y: 2 }, heroAt: { x: 8, y: 2 }, spells: BOLTS
        });
        expect(action.type === 'cast' && action.spellId).toBe('shock_lance');
    });

    it('does not cast through a wall, and does not waste the turn finding out', () => {
        const action = decide({
            grid: SPLIT, selfAt: { x: 2, y: 2 }, heroAt: { x: 11, y: 2 }, spells: BOLTS
        });
        expect(action.type).toBe('move');
    });

    it('heals the ally who needs it', () => {
        const action = decide({
            selfAt: { x: 3, y: 2 }, heroAt: { x: 11, y: 2 }, spells: HEALER,
            ally: { at: { x: 4, y: 2 }, health: 0.3 }
        });
        expect(action.type === 'cast' && action.spellId).toBe('mending_touch');
    });

    /**
     * A creature that healed at the first scratch would undo every blow the party landed and
     * the fight would never end — which is a wall, not a challenge.
     */
    it('does not heal a scratch', () => {
        const action = decide({
            selfAt: { x: 3, y: 2 }, heroAt: { x: 8, y: 2 }, spells: HEALER,
            ally: { at: { x: 4, y: 2 }, health: 0.9 }
        });
        expect(action.type === 'cast' && action.spellId).not.toBe('mending_touch');
    });

    /**
     * A burst is centred on the caster, so it is worth casting only when somebody is inside it.
     * Without this a shaman across the room sets off thunderclaps around itself for ever, which
     * is indistinguishable from a bug.
     */
    it('does not set off a burst with nobody in it', () => {
        const action = decide({
            selfAt: { x: 2, y: 2 }, heroAt: { x: 5, y: 2 }, spells: ['concussion']
        });
        expect(action.type).not.toBe('cast');
    });
});
