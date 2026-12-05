/**
 * A spell the player wrote, cast by a monster.
 *
 * The longest seam in the magic system and the one nothing joined end to end. Five things
 * have to agree, and each of them has its own test: a spell is written to storage, storage is
 * read back into the running game's spellbook, a race names the spell's id, a spawned monster
 * of that race resolves it, and the hostile AI decides to cast it. Every link was checked;
 * the chain was not, and a chain is exactly the kind of thing that is sound in every link and
 * broken at one joint.
 *
 * It matters because it is the promise the whole arrangement makes: authoring is theatre
 * unless what somebody writes ends up being thrown at the party.
 *
 * ## The middle changed, the promise did not
 *
 * It used to be *ship in code, seed storage once, read storage thereafter*, and the spell
 * went into `fake-indexeddb` and came back out. The editors are a separate project now and
 * the catalogue is an **asset file**, so the chain is: a file the editor wrote, fetched by
 * `loadCatalogue`, into the running spellbook, named by a race, resolved by a monster, chosen
 * by the AI. One link is different; the other four are untouched, which is the point of
 * testing the chain rather than the links.
 */

import { loadCatalogue } from '../../../shared/utils/Assets';
import { BUILT_IN_SPELLS } from '../data/BuiltInSpells';
import { setSpellbook, spellsFor, spellById } from '../data/Spellbook';
import { setRoster, monsterRoster } from '../../character-builder/data/Roster';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';
import { decideHostileAction } from '../../game-map/utils/HostileAi';
import { Character, Race } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { MapGrid } from '../../game-map/utils/MapGrid';
import { Position } from '../../room-editor/types/Room';
import { Spell } from '../types/Spell';
/* Nothing to wipe: the catalogue is a file, and each test serves the one it wants. */

afterEach(() => {
    /*
     * Both seams are module state. Put the shipped content back, or the next file inherits
     * a spellbook with somebody's test spell in it.
     */
    setRoster(MONSTER_RACES);
    setSpellbook(BUILT_IN_SPELLS);
});

/** The spell a player would write: something no shipped race knows. */
const BORROWED_THUNDER: Spell = {
    id: 'borrowed_thunder',
    name: 'Borrowed Thunder',
    description: 'A noise that arrives before the thing that made it.',
    skillId: 'arcana',
    delivery: { kind: 'ranged', reach: 8 },
    shape: { kind: 'single' },
    payloads: [{ kind: 'damage', dice: '2d8', element: 'lightning' }],
    focus: 3,
    targets: 'enemies'
};

const OPEN: MapGrid = {
    roomAt: () => null,
    cellAt: () => null,
    isWalkable: (at: Position) => at.x >= 0 && at.y >= 0 && at.x < 14 && at.y < 6,
    entityAt: () => null,
    isEnterable: () => true,
    bounds: () => ({ minX: 0, minY: 0, maxX: 13, maxY: 5 })
};

/** A creature of a race that knows the authored spell. Shaped as `Casters.test.ts` shapes one. */
const creatureOf = (race: Race): Character => ({
    id: 'it', name: 'It', controlType: 'monster', level: 4,
    attributes: {
        strength: 10, dexterity: 10, constitution: 10,
        intuition: 12, knowledge: 14, charisma: 10
    },
    skills: {}, currentHealth: 40, maxHealth: 40,
    race,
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
} as unknown as Character);

const token = (
    id: string, characterId: string, faction: MapEntity['faction'], at: Position
): MapEntity => ({ id, characterId, position: at, roomInstanceId: 'r', faction });

/**
 * The catalogue as the editor would have written it: the shipped spells, plus one more.
 *
 * Served through a stubbed `fetch` rather than a stubbed loader, so the thing under test is
 * the path the game actually takes on startup — including the parsing and the shape check.
 */
const asFileContaining = (extra: Spell): void => {
    const catalogue = [...BUILT_IN_SPELLS, extra];

    (globalThis as unknown as { fetch: unknown }).fetch = async () => ({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => catalogue
    });
};

/** What the game does at startup, in one line. */
const asTheGameStarts = async (): Promise<void> => {
    setSpellbook(await loadCatalogue('spells.json', () => BUILT_IN_SPELLS));
};

describe('a spell the player wrote', () => {
    it('reaches the running game through the file, not through the code it shipped in', async () => {
        setSpellbook(BUILT_IN_SPELLS);
        expect(spellById(BORROWED_THUNDER.id)).toBeUndefined();

        asFileContaining(BORROWED_THUNDER);
        await asTheGameStarts();

        expect(spellById(BORROWED_THUNDER.id)?.name).toBe('Borrowed Thunder');
    });

    it('is what a monster of a race that knows it can cast, and the only thing', async () => {
        asFileContaining(BORROWED_THUNDER);
        await asTheGameStarts();

        /* A race the player wrote too, naming the spell the player wrote. */
        const thunderer: Race = {
            ...MONSTER_RACES[0],
            id: 'thunderer',
            name: 'Thunderer',
            knownSpells: [BORROWED_THUNDER.id]
        };

        setRoster([...MONSTER_RACES, thunderer]);
        expect(monsterRoster().some(race => race.id === 'thunderer')).toBe(true);

        const known = spellsFor(creatureOf(thunderer));
        expect(known.map(spell => spell.id)).toEqual([BORROWED_THUNDER.id]);
    });

    it('is the thing it throws, from across the room', async () => {
        asFileContaining(BORROWED_THUNDER);
        await asTheGameStarts();

        const thunderer: Race = {
            ...MONSTER_RACES[0],
            id: 'thunderer',
            name: 'Thunderer',
            knownSpells: [BORROWED_THUNDER.id]
        };

        const it = { ...creatureOf(thunderer), id: 'it' };
        const hero = {
            ...creatureOf({ ...thunderer, id: 'human', knownSpells: [] }),
            id: 'hero', name: 'Hero', controlType: 'user'
        } as Character;

        const entities = [
            token('e_it', 'it', 'hostile', { x: 2, y: 2 }),
            token('e_hero', 'hero', 'party', { x: 8, y: 2 })
        ];

        const action = decideHostileAction({
            self: entities[0],
            entities,
            charactersById: new Map([['it', it], ['hero', hero]]),
            grid: OPEN,
            movementBudget: 5,
            actionAvailable: true,
            items: []
        });

        /* Not adjacent, a clear line, and the only thing it knows is the spell it was given. */
        expect(action.type).toBe('cast');
        expect(action.type === 'cast' && action.spellId).toBe(BORROWED_THUNDER.id);
    });

    /**
     * And an edit to it changes what gets thrown, without the race being touched.
     *
     * The half that makes the whole arrangement worth having: the race names an **id**, so
     * rewriting the spell rewrites what every creature that knows it does.
     */
    it('changes what the monster does when it is edited', async () => {
        /* The file as the editor left it after the second edit — which is all a file has. */
        asFileContaining({
            ...BORROWED_THUNDER,
            payloads: [{ kind: 'damage', dice: '4d10', element: 'fire' }]
        });
        await asTheGameStarts();

        const thunderer: Race = {
            ...MONSTER_RACES[0], id: 'thunderer', name: 'Thunderer',
            knownSpells: [BORROWED_THUNDER.id]
        };

        const known = spellsFor(creatureOf(thunderer));
        const payload = known[0]?.payloads[0];

        expect(payload && 'dice' in payload ? payload.dice : null).toBe('4d10');
        expect(payload && 'element' in payload ? payload.element : null).toBe('fire');
    });
});
