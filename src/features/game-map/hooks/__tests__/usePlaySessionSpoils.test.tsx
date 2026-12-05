/**
 * What a kill leaves in the pack.
 *
 * Every item a monster ever dropped was logged — *"Looted: Sabatons."* — and lost. The loot
 * went onto a copy of the character, which was saved; the experience went onto the original,
 * which was saved afterwards and over it. Found in a playtest by looking in the pack after the
 * fight, which is the only thing that would have found it: the log was right and the save
 * was wrong.
 */

import { renderHook, act } from '@testing-library/react';
import { usePlaySession } from '../usePlaySession';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance, MapEntity } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';
import { rollMonsterDrops } from '../../utils/Loot';
import { createRng } from '../../../../shared/utils/Rng';

const ROOM_ID = 'room_open';
const MAP_ID = 'map_1';
const SIZE = 8;

const room = (): Room => ({
    id: ROOM_ID,
    name: 'Cellar',
    description: '',
    dimensions: { width: SIZE, height: SIZE },
    cells: Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x): RoomCell =>
            x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1
                ? { type: 'wall', walkable: false }
                : { type: 'floor', walkable: true })),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const CATALOG: Item[] = [
    { id: 'sabatons', name: 'Sabatons', weight: 4, category: 'Armor' },
    { id: 'rope', name: 'Rope', weight: 5, category: 'General Gear' },
    { id: 'bread', name: 'Bread', weight: 1, category: 'Food' }
];

const entity = (characterId: string, x: number, faction: MapEntity['faction']): MapEntity => ({
    id: `entity_${characterId}`,
    characterId,
    position: { x, y: 3 },
    roomInstanceId: 'inst_r0',
    faction
});

/** A session seed on which this goblin is carrying goods — found, not assumed. */
const seedWithSpoils = (): number => {
    for (let seed = 1; seed < 500; seed++) {
        const drops = rollMonsterDrops({
            rng: createRng(seed).derive('drops:entity_goblin'),
            catalog: CATALOG,
            monsterLevel: 1,
            category: 'Humanoids'
        });
        if (drops.length > 0) return seed;
    }
    throw new Error('no seed with spoils');
};

it('keeps what a monster drops, and the experience for killing it', () => {
    const hero: Character = { ...makeCharacter({ name: 'Wren', attributes: { strength: 18, dexterity: 18 } }), id: 'hero' };
    const base = makeCharacter({ name: 'Goblin' });
    const goblin: Character = {
        ...base,
        id: 'goblin',
        race: { ...base.race, category: 'Humanoids' },
        currentHealth: 1,
        maxHealth: 1
    };

    const map: MapInstance = {
        id: MAP_ID,
        locationId: 'loc',
        name: 'Cellar',
        level: 1,
        seed: 1,
        rooms: [{
            instanceId: 'inst_r0', roomTemplateId: ROOM_ID, origin: { x: 0, y: 0 },
            exploredCells: [], consumedPlacements: []
        }],
        connections: [],
        entities: [entity('hero', 3, 'party'), entity('goblin', 4, 'hostile')]
    };

    let session: GameSession = {
        ...createGameSession({
            partyId: 'party', seed: seedWithSpoils(), worldId: 'w', worldPosition: { x: 0, y: 0 }
        }),
        mapInstances: [map],
        currentMapInstanceId: MAP_ID,
        currentLocationId: 'loc'
    };

    const saved = new Map<string, Character>([['hero', hero], ['goblin', goblin]]);
    const onCharacterChange = jest.fn((character: Character) => {
        saved.set(character.id, { ...character, inventory: { ...character.inventory } });
    });

    const view = renderHook(
        (props: { session: GameSession }) => usePlaySession({
            session: props.session,
            templates: new Map([[ROOM_ID, room()]]),
            charactersById: new Map(saved),
            items: CATALOG,
            onSessionChange: next => { session = next; },
            onCharacterChange
        }),
        { initialProps: { session } }
    );

    /* Swing until it lands. A miss ends nothing, and the goblin has one hit point. */
    for (let swing = 0; swing < 40 && (saved.get('goblin')?.currentHealth ?? 0) > 0; swing++) {
        act(() => view.result.current.attackAt({ x: 4, y: 3 }));
        view.rerender({ session });
        if (view.result.current.turnState && view.result.current.turnState.actionAvailable === false) {
            act(() => view.result.current.finishTurn());
            view.rerender({ session });
        }
    }

    const log = view.result.current.log.map(line => line.text).join('\n');
    expect(log).toMatch(/Goblin is down/);
    expect(log).toMatch(/Looted: /);

    const after = saved.get('hero')!;
    const looted = CATALOG.filter(item => log.includes(item.name));
    expect(looted.length).toBeGreaterThan(0);
    looted.forEach(item =>
        expect(after.inventory.items.some(slot => slot.itemId === item.id)).toBe(true));
    expect(after.experience).toBeGreaterThan(hero.experience);
});
