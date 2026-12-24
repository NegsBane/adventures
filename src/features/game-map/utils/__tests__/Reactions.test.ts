import { reactionsToStep, reactToWalk, shouldFlee } from '../Reactions';
import { resolveAttack, BRACE_ARMOUR } from '../Combat';
import { buildMapGrid } from '../MapGrid';
import { MapEntity, MapInstance } from '../../../world/types/World';
import { Room, RoomCell, CellType } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { Item } from '../../../items/types/Item';
import { makeCharacter } from '../../../../test/characterFactory';

const OPEN: Room = {
    id: 'open',
    name: 'open',
    description: '',
    dimensions: { width: 9, height: 6 },
    cells: [
        '#########',
        '#.......#',
        '#.......#',
        '#.......#',
        '#.......#',
        '#########'
    ].map(row => [...row].map(char => {
        const type: CellType = char === '#' ? 'wall' : 'floor';
        return { type, walkable: char !== '#' } as RoomCell;
    })),
    createdAt: new Date(),
    updatedAt: new Date()
};

const entity = (id: string, faction: MapEntity['faction'], x: number, y: number): MapEntity =>
    ({ id, characterId: id, position: { x, y }, roomInstanceId: 'ri_1', faction });

const gridFor = (entities: MapEntity[]) => {
    const instance: MapInstance = {
        id: 'm', locationId: 'l', name: 'm', level: 0, seed: 1,
        rooms: [{ instanceId: 'ri_1', roomTemplateId: 'open', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities
    };
    return buildMapGrid(instance, new Map([[OPEN.id, OPEN]]));
};

const sword: Item = { id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' };
const mail: Item = { id: 'mail', name: 'Chainmail', weight: 25, category: 'Armor', armorValue: 5 };
const ITEMS = [sword, mail];

const cast = (...ids: string[]): Map<string, Character> =>
    new Map(ids.map(id => [id, makeCharacter({ id, name: id, equipment: { main_hand: 'sword' } })]));

describe('Reactions', () => {
    describe('reactionsToStep', () => {
        it('gives a blow to an enemy being walked away from', () => {
            const hero = entity('hero', 'party', 2, 2);
            const goblin = entity('goblin', 'hostile', 1, 2);
            const all = [hero, goblin];
            const owed = reactionsToStep({
                mover: hero, from: hero.position, to: { x: 4, y: 2 }, entities: all,
                charactersById: cast('hero', 'goblin'), items: ITEMS, grid: gridFor(all)
            });

            expect(owed.map(one => [one.entity.id, one.kind])).toEqual([['goblin', 'opportunity']]);
        });

        it('gives nothing for stepping round an enemy while staying beside it', () => {
            const hero = entity('hero', 'party', 2, 2);
            const goblin = entity('goblin', 'hostile', 3, 2);
            const all = [hero, goblin];
            const owed = reactionsToStep({
                mover: hero, from: hero.position, to: { x: 2, y: 3 }, entities: all,
                charactersById: cast('hero', 'goblin'), items: ITEMS, grid: gridFor(all)
            });

            expect(owed).toEqual([]);
        });

        it('never from a bystander, nor from one who has already reacted this round', () => {
            const hero = entity('hero', 'party', 2, 2);
            const townsman = entity('townsman', 'neutral', 1, 2);
            const goblin = entity('goblin', 'hostile', 2, 1);
            const all = [hero, townsman, goblin];
            const owed = reactionsToStep({
                mover: hero, from: hero.position, to: { x: 2, y: 4 }, entities: all,
                charactersById: cast('hero', 'townsman', 'goblin'), items: ITEMS, grid: gridFor(all),
                reacted: ['goblin']
            });

            expect(owed).toEqual([]);
        });

        it('gives a readied blow to whoever steps within reach', () => {
            const guard = entity('guard', 'party', 2, 2);
            const goblin = entity('goblin', 'hostile', 5, 2);
            const all = [guard, goblin];
            const owed = reactionsToStep({
                mover: goblin, from: { x: 4, y: 2 }, to: { x: 3, y: 2 }, entities: all,
                charactersById: cast('guard', 'goblin'), items: ITEMS, grid: gridFor(all),
                readied: ['guard']
            });

            expect(owed.map(one => [one.entity.id, one.kind])).toEqual([['guard', 'readied']]);
        });
    });

    describe('reactToWalk', () => {
        const sure = { checkRollFn: () => 0, rollFn: () => 0.99 };

        it('stops a walker put down as they pull away, where they stood', () => {
            const hero = entity('hero', 'party', 2, 2);
            const goblin = entity('goblin', 'hostile', 1, 2);
            const all = [hero, goblin];
            const characters = cast('hero', 'goblin');
            characters.get('hero')!.currentHealth = 1;

            const walk = reactToWalk({
                mover: hero, path: [{ x: 3, y: 2 }, { x: 4, y: 2 }], entities: all,
                charactersById: characters, items: ITEMS, grid: gridFor(all), ...sure
            });

            expect(walk.downed).toBe(true);
            expect(walk.walked).toBe(0);
            expect(walk.reacted).toEqual(['goblin']);
            expect(walk.lines[0].text).toMatch(/goblin strikes as hero pulls away/);
        });

        it('lets a readied blow land in the cell stepped into, and spends it', () => {
            const guard = entity('guard', 'party', 2, 2);
            const goblin = entity('goblin', 'hostile', 5, 2);
            const all = [guard, goblin];
            const characters = cast('guard', 'goblin');
            characters.get('goblin')!.currentHealth = 1;

            const walk = reactToWalk({
                mover: goblin, path: [{ x: 4, y: 2 }, { x: 3, y: 2 }], entities: all,
                charactersById: characters, items: ITEMS, grid: gridFor(all), readied: ['guard'], ...sure
            });

            expect(walk.downed).toBe(true);
            expect(walk.walked).toBe(2);
            expect(walk.readied).toEqual([]);
            expect(walk.lines[0].tone).toBe('success');
        });

        it('walks the whole way when nobody is owed a blow', () => {
            const hero = entity('hero', 'party', 2, 2);
            const all = [hero];
            const walk = reactToWalk({
                mover: hero, path: [{ x: 3, y: 2 }, { x: 4, y: 2 }], entities: all,
                charactersById: cast('hero'), items: ITEMS, grid: gridFor(all)
            });

            expect(walk).toMatchObject({ walked: 2, downed: false, lines: [] });
        });
    });

    describe('shouldFlee', () => {
        const side = () => {
            const characters = cast('a', 'b', 'c', 'd');
            const entities = [entity('a', 'hostile', 1, 1), entity('b', 'hostile', 2, 1),
                entity('c', 'hostile', 3, 1), entity('d', 'hostile', 4, 1)];
            return { characters, entities };
        };
        const hurt = (who: Character) => { who.currentHealth = Math.floor(who.maxHealth / 3); };

        it('breaks when hurt and half its side is down', () => {
            const { characters, entities } = side();
            hurt(characters.get('a')!);
            entities[2].incapacitated = true;
            entities[3].incapacitated = true;

            expect(shouldFlee(entities[0], entities, characters)).toBe(true);
        });

        it('holds while its side is mostly standing, or while it is not badly hurt', () => {
            const { characters, entities } = side();
            hurt(characters.get('a')!);
            entities[3].incapacitated = true;
            expect(shouldFlee(entities[0], entities, characters)).toBe(false);

            entities[2].incapacitated = true;
            characters.get('a')!.currentHealth = characters.get('a')!.maxHealth;
            expect(shouldFlee(entities[0], entities, characters)).toBe(false);
        });

        it('never for what knows no fear, nor for what must hold its ground', () => {
            const { characters, entities } = side();
            hurt(characters.get('a')!);
            entities[1].incapacitated = true;
            entities[2].incapacitated = true;
            entities[3].incapacitated = true;
            expect(shouldFlee(entities[0], entities, characters)).toBe(true);
            expect(shouldFlee(entities[0], entities, characters, () => true)).toBe(false);

            characters.get('a')!.race = { ...characters.get('a')!.race, category: 'Undead' };
            expect(shouldFlee(entities[0], entities, characters)).toBe(false);
        });

        it('fights on alone when it came alone', () => {
            const characters = cast('a');
            hurt(characters.get('a')!);
            const lone = [entity('a', 'hostile', 1, 1)];
            expect(shouldFlee(lone[0], lone, characters)).toBe(false);
        });
    });

    describe('bracing', () => {
        it('takes less from the same blows, and never more', () => {
            let seed = 7;
            const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
            const run = (braced: boolean) => {
                seed = 7;
                const spy = jest.spyOn(Math, 'random').mockImplementation(rng);
                let total = 0;
                for (let swing = 0; swing < 200; swing++) {
                    const attacker = makeCharacter({ id: 'x', equipment: { main_hand: 'sword' } });
                    const defender = makeCharacter({ id: 'y', equipment: { chest: 'mail' } });
                    total += resolveAttack({
                        attacker, defender, items: ITEMS, rollFn: rng, checkRollFn: rng, braced
                    }).damage;
                }
                spy.mockRestore();
                return total;
            };

            expect(BRACE_ARMOUR).toBeGreaterThan(0);
            expect(run(true)).toBeLessThan(run(false));
        });
    });
});
