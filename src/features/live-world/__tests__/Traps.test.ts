/** A trap is bare floor until somebody knows of it, and shows what became of it: set, sprung or stilled. */

import { CELL_TYPES, CellType, Room, RoomCell } from '../../room-editor/types/Room';
import { MapEntity, MapInstance } from '../../world/types/World';
import { makeCharacter } from '../../../test/characterFactory';
import { recordFound } from '../../game-map/utils/Secrets';
import { findPlacements, markPlacementsConsumed, markTrapsDisarmed } from '../../game-map/utils/Spawning';
import { skillUseById } from '../../game-map/utils/SkillUses';
import { layoutOf, spotsOf } from '../utils/Places';

const cell = (type: CellType, more: Partial<RoomCell> = {}): RoomCell => ({ type, walkable: CELL_TYPES[type].walkable, ...more }) as RoomCell;
const hall = (pit = false): Room => ({
    id: 'r', name: 'A hall',
    cells: [0, 1, 2].map(y => [0, 1, 2, 3, 4].map(x => (x === 2 && y === 1 ? cell(pit ? 'spike_pit' : 'mosaic', { placementType: 'trap' }) : cell('mosaic'))))
}) as unknown as Room;
const templates = new Map([['r', hall()]]);
const map: MapInstance = {
    id: 'dungeon_1_1', locationId: 'loc_dungeon_1_1', name: 'A deep place', level: 1, seed: 1, connections: [],
    rooms: [{ instanceId: 'i', roomTemplateId: 'r', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
    entities: [{ id: 'a', characterId: 'a', faction: 'party', position: { x: 1, y: 1 }, roomInstanceId: 'i' } as MapEntity]
};
const AT = { x: 2, y: 1 };
const marker = findPlacements(map, templates)[0];
const kind = (of: MapInstance, rooms = templates) => layoutOf(of, rooms).kinds[1 * 5 + 2];
const offered = (of: MapInstance, rooms = templates) => skillUseById('disarm_trap')!.applies(
    { kind: 'marker', at: AT, marker } as never,
    { map: of, templates: rooms, actor: makeCharacter({ name: 'Wren' }), from: { x: 1, y: 1 } } as never
);
const named = (of: MapInstance) => spotsOf(of, templates, true).map(one => one.label);

it('is the floor it lies in until somebody notices it, and nothing is offered at it', () => {
    expect(kind(map)).toBe('mosaic');
    expect(offered(map)).toBe(false);
    expect(named(map)).toEqual([]);
});

it('is seen once it is noticed, and can be disarmed then', () => {
    const seen = recordFound(map, templates, [AT]);
    expect(kind(seen)).toBe('trap');
    expect(offered(seen)).toBe(true);
    expect(named(seen)).toEqual(['Disarm the trap']);
});

it('leaves its spikes where it has gone off, noticed before or not', () => {
    [map, recordFound(map, templates, [AT])].forEach(one => {
        const sprung = markPlacementsConsumed(one, [marker.id]);
        expect(kind(sprung)).toBe('sprung_trap');
        expect(offered(sprung)).toBe(false);
        expect(named(sprung)).toEqual([]);
    });
});

it('is jammed where somebody has stilled it', () => {
    const stilled = markTrapsDisarmed(recordFound(map, templates, [AT]), [marker.id]);
    expect(kind(stilled)).toBe('disarmed_trap');
    expect(offered(stilled)).toBe(false);
});

it('hides nothing where it is an open pit', () => {
    const pits = new Map([['r', hall(true)]]);
    expect(kind(map, pits)).toBe('spike_pit');
    expect(offered(map, pits)).toBe(true);
});
