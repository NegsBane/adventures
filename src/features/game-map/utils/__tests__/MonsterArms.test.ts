/**
 * Monsters fight with what they are, not with a player's starting kit.
 *
 * Measured before: of 400 monsters, 374 carried a weapon and 115 could strike from range — 43 of
 * them with a longbow — and a Crow Flock wore chainmail, a helmet and a shield. An Insect Swarm
 * shot a ranger from three cells away. A new ranger won 48% of duels at difficulty 2; now 85%.
 */

import { createMonster, armMonster } from '../Spawning';
import { naturalAttackOf, attackDamageOf, getEquippedWeapon } from '../Combat';
import { reachOf } from '../Reach';
import { ALL_ITEMS } from '../../../items/data';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { createRng } from '../../../../shared/utils/Rng';
import { makeCharacter } from '../../../../test/characterFactory';

const monsters = Array.from({ length: 300 }, (_, at) => createMonster(createRng(at), 2));

it('wears no armour and carries no kit', () => {
    monsters.forEach(monster => {
        const worn = Object.entries(monster.equipment).filter(([slot]) => slot !== 'main_hand');
        expect(worn).toEqual([]);
        expect(monster.inventory.items).toEqual([]);
    });
});

it('shoots only if it is an archer, and reaches past arm’s length only if it holds something', () => {
    /* A goblin may throw its dagger (reach 3) or jab with a spear (2); only an archer has a bow. */
    const shooters = monsters.filter(monster => reachOf(getEquippedWeapon(monster, ALL_ITEMS)) > 3);
    expect(shooters.every(monster => /archer/i.test(monster.race.name))).toBe(true);

    const unarmed = monsters.filter(monster => !getEquippedWeapon(monster, ALL_ITEMS));
    expect(unarmed.length).toBeGreaterThan(0);
    unarmed.forEach(monster => expect(reachOf(getEquippedWeapon(monster, ALL_ITEMS))).toBe(1));
});

it('arms people and leaves beasts, swarms and spirits to their own bodies', () => {
    const rng = createRng('arms');
    const roster = monsterRoster();
    const byName = (name: string) => roster.find(race => race.name === name)!;

    const goblin = makeCharacter({ id: 'g' });
    armMonster(goblin, byName('Goblin'), rng);
    expect(goblin.equipment.main_hand).toBeDefined();

    const swarm = makeCharacter({ id: 's' });
    armMonster(swarm, byName('Insect Swarm'), rng);
    expect(swarm.equipment).toEqual({});

    const archer = makeCharacter({ id: 'a' });
    armMonster(archer, byName('Skeleton Archer'), rng);
    expect(getEquippedWeapon(archer, ALL_ITEMS)?.name).toBe('Shortbow');
});

it('gives an empty-handed monster a bite sized to it, and a person only a fist', () => {
    const roster = monsterRoster();
    const as = (name: string) => ({
        ...makeCharacter({ id: name }), controlType: 'monster' as const,
        race: roster.find(race => race.name === name)!, equipment: {}
    });

    expect(naturalAttackOf(as('Giant Rat'))).toBe('1d4');
    expect(naturalAttackOf(as('Cave Bear'))).toBe('1d8');
    expect(naturalAttackOf(as('Insect Swarm'))).toBe('1d4');
    expect(naturalAttackOf(as('Roc'))).toBe('2d6');
    expect(naturalAttackOf(makeCharacter({ id: 'hero' }))).toBeUndefined();
    expect(attackDamageOf({ ...makeCharacter({ id: 'hero' }), equipment: {} }, ALL_ITEMS)).toBe('1d2');
});
