/**
 * End-to-end exercise of the Slice 2 loop:
 * enter a room → hostiles spawn → they fight back → defeat one → loot and XP → equip it.
 *
 * This is the "done when" for Slice 2, expressed as a test.
 */

import { STARTER_ROOMS, buildStarterSession } from '../data/StarterMaps';
import { buildMapGrid } from '../utils/MapGrid';
import { spawnHostiles, markPlacementsConsumed } from '../utils/Spawning';
import { rollMonsterDrops } from '../utils/Loot';
import { decideHostileAction } from '../utils/HostileAi';
import { resolveAttack, isDowned, calculateWeaponBonus, calculateArmorBonus } from '../utils/Combat';
import { beginEncounter, getEncounterOutcome } from '../utils/TurnManager';
import { addToInventory, equipItem, getInventoryQuantity } from '../../character-builder/utils/EquipmentManager';
import { awardExperience, calculateMonsterExperienceReward } from '../../character-builder/utils/ExperienceSystem';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';
import { MapEntity } from '../../world/types/World';
import { Item } from '../../items/types/Item';

const templates = new Map(STARTER_ROOMS.map(room => [room.id, room]));

const catalog: Item[] = [
    { id: 'sword', name: 'Longsword', weight: 8, category: 'Weapon', damage: '1d8' },
    { id: 'plate', name: 'Full Plate', weight: 50, category: 'Armor', armorValue: 8 },
    { id: 'helm', name: 'Great Helm', weight: 6, category: 'Armor', armorValue: 2 },
    { id: 'bread', name: 'Bread', weight: 1, category: 'Food' },
    { id: 'rope', name: 'Rope', weight: 10, category: 'General Gear' },
    { id: 'coin', name: 'Gold Coin', weight: 0, category: 'Currency' }
];

const undercroft = () =>
    buildStarterSession({ partyId: 'p', seed: 99, memberIds: ['hero'], worldId: 'world_test', worldPosition: { x: 0, y: 0 } })
        .mapInstances.find(m => m.level === 1)!;

describe('Slice 2 — loot and gear', () => {
    it('populates a map from its authored spawn points', () => {
        const instance = undercroft();
        const spawn = spawnHostiles({ instance, templates, rng: createRng('run').derive('map:1'), difficulty: 2 });

        expect(spawn.entities.length).toBeGreaterThan(0);
        expect(spawn.monsters[0].controlType).toBe('monster');

        const grid = buildMapGrid({ ...instance, entities: spawn.entities }, templates);
        // Hostiles must land somewhere walkable, or they could never be reached.
        spawn.entities.forEach(e => expect(grid.isWalkable(e.position)).toBe(true));
    });

    it('does not repopulate a cleared room on re-entry', () => {
        const instance = undercroft();
        const first = spawnHostiles({ instance, templates, rng: createRng('run') });
        const cleared = markPlacementsConsumed(instance, first.consumed);

        expect(spawnHostiles({ instance: cleared, templates, rng: createRng('run') }).entities).toEqual([]);
    });

    it('hostiles close distance and then attack', () => {
        const hero = makeCharacter({ name: 'Aldric' });
        hero.id = 'hero';
        const goblin = makeCharacter({ name: 'Goblin' });
        goblin.id = 'goblin';
        const charactersById = new Map<string, Character>([['hero', hero], ['goblin', goblin]]);

        const instance = undercroft();
        let entities: MapEntity[] = [
            { id: 'e_hero', characterId: 'hero', position: { x: 2, y: 2 }, roomInstanceId: instance.rooms[0].instanceId, faction: 'party' },
            { id: 'e_gob', characterId: 'goblin', position: { x: 9, y: 4 }, roomInstanceId: instance.rooms[0].instanceId, faction: 'hostile' }
        ];

        // Far apart: the goblin should move, not attack.
        const first = decideHostileAction({
            self: entities[1], entities, charactersById,
            grid: buildMapGrid({ ...instance, entities }, templates),
            movementBudget: 6, actionAvailable: true
        });
        expect(first.type).toBe('move');

        // Walk it adjacent, then it should attack.
        entities = entities.map(e => e.id === 'e_gob' ? { ...e, position: { x: 3, y: 2 } } : e);
        const second = decideHostileAction({
            self: entities[1], entities, charactersById,
            grid: buildMapGrid({ ...instance, entities }, templates),
            movementBudget: 6, actionAvailable: true
        });
        expect(second.type).toBe('attack');
    });

    // Regression: combat was one-sided because hostiles never acted.
    it('hostiles actually damage the party', () => {
        const hero = makeCharacter({ name: 'Aldric' });
        const goblin = makeCharacter({ name: 'Goblin', attributes: { strength: 18, dexterity: 18 } });
        const before = hero.currentHealth;

        // Swing repeatedly; over many attempts at least one must land.
        for (let i = 0; i < 80 && hero.currentHealth === before; i++) {
            resolveAttack({ attacker: goblin, defender: hero, items: catalog });
        }

        expect(hero.currentHealth).toBeLessThan(before);
    });

    it('awards loot and experience for a defeated monster', () => {
        const hero = makeCharacter({ name: 'Aldric', equipment: { main_hand: 'sword' } });
        const goblin = makeCharacter({ name: 'Goblin' });
        goblin.level = 3;
        goblin.currentHealth = 3;

        for (let i = 0; i < 100 && !isDowned(goblin); i++) {
            resolveAttack({ attacker: hero, defender: goblin, items: catalog, rollFn: () => 0.99 });
        }
        expect(isDowned(goblin)).toBe(true);

        const experienceBefore = hero.experience;
        const reward = calculateMonsterExperienceReward(hero.level, goblin.level, 100);
        awardExperience(hero, reward);
        expect(hero.experience).toBeGreaterThan(experienceBefore);

        // Loot is seeded off the kill, so the same defeat always yields the same drop.
        const dropsA = rollMonsterDrops({ rng: createRng('s').derive('drops:e_gob'), catalog, monsterLevel: 3 });
        const dropsB = rollMonsterDrops({ rng: createRng('s').derive('drops:e_gob'), catalog, monsterLevel: 3 });
        expect(dropsA.map(d => d.id)).toEqual(dropsB.map(d => d.id));
    });

    it('picks up loot and equips it, changing combat and encumbrance', () => {
        let hero = makeCharacter({ name: 'Aldric', attributes: { strength: 10 } });

        expect(calculateWeaponBonus(hero, catalog)).toBe(0);
        expect(calculateArmorBonus(hero, catalog)).toBe(0);

        // Loot a sword and plate into the pack.
        hero = addToInventory(hero, 'sword');
        hero = addToInventory(hero, 'plate');
        expect(getInventoryQuantity(hero, 'sword')).toBe(1);

        const withSword = equipItem(hero, catalog[0]);
        expect(withSword.ok).toBe(true);
        hero = withSword.character;

        const withPlate = equipItem(hero, catalog[1]);
        expect(withPlate.ok).toBe(true);
        hero = withPlate.character;

        // Equipping changed both sides of combat…
        expect(calculateWeaponBonus(hero, catalog)).toBeGreaterThan(0);
        expect(calculateArmorBonus(hero, catalog)).toBe(8);
        // …and the gear is worn, not carried.
        expect(hero.equipment.main_hand).toBe('sword');
        expect(hero.equipment.chest).toBe('plate');
        expect(getInventoryQuantity(hero, 'sword')).toBe(0);
    });

    it('heavy loot makes a character encumbered rather than blocking pickup (ADR-001/006)', () => {
        let hero = makeCharacter({ attributes: { strength: 10 } }); // capacity 90
        // Well past capacity — this must still succeed.
        for (let i = 0; i < 5; i++) hero = addToInventory(hero, 'plate');

        expect(getInventoryQuantity(hero, 'plate')).toBe(5);

        const { calculateWeightLoad } = jest.requireActual<
            typeof import('../../character-builder/utils/WeightSystem')
        >('../../character-builder/utils/WeightSystem');
        const load = calculateWeightLoad(hero, catalog);

        expect(load.isOverloaded).toBe(true);
        expect(load.skillPenalty).toBeLessThan(0);
    });

    it('resolves a full encounter to a party victory', () => {
        const hero = makeCharacter({ name: 'Aldric', equipment: { main_hand: 'sword' } });
        hero.id = 'hero';
        const goblin = makeCharacter({ name: 'Goblin', attributes: { dexterity: 4 } });
        goblin.id = 'goblin';
        goblin.currentHealth = 4;
        const charactersById = new Map<string, Character>([['hero', hero], ['goblin', goblin]]);

        const entities: MapEntity[] = [
            { id: 'e_hero', characterId: 'hero', position: { x: 2, y: 2 }, roomInstanceId: 'ri', faction: 'party' },
            { id: 'e_gob', characterId: 'goblin', position: { x: 3, y: 2 }, roomInstanceId: 'ri', faction: 'hostile' }
        ];

        const turn = beginEncounter(entities, charactersById, catalog, () => 0.5);
        for (let i = 0; i < 100 && !isDowned(goblin); i++) {
            resolveAttack({ attacker: hero, defender: goblin, items: catalog, rollFn: () => 0.99 });
        }

        expect(getEncounterOutcome(turn, charactersById)).toEqual({ over: true, victor: 'party' });
        // Soft setback: the defeated monster still exists.
        expect(charactersById.get('goblin')).toBeDefined();
    });
});
