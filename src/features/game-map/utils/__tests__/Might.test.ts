import { isGreat, mightOf } from '../Might';
import { buildMonster } from '../Spawning';
import { monsterRoster } from '../../../character-builder/data/Roster';
import { goalFor } from '../../../world/utils/DungeonGoals';
import { createRng } from '../../../../shared/utils/Rng';

const kind = (name: string) => monsterRoster().find(one => one.name === name)!;
const health = (name: string): number => Array.from({ length: 30 }, (_, at) =>
    buildMonster(createRng(at + 1), 3, kind(name)).maxHealth).reduce((sum, one) => sum + one, 0) / 30;

describe('the might of a kind', () => {
    it('is one for the common run and grows with threat and size', () => {
        expect(mightOf(kind('Giant Rat'))).toBe(1);
        expect(mightOf(kind('Demon Prince'))).toBeGreaterThan(2.5);
        expect(mightOf(undefined)).toBe(1);
        expect(isGreat(kind('Dire Wolf'))).toBe(false);
        expect(isGreat(kind('Dragon'))).toBe(true);
    });

    it('makes a demon prince last several times as long as a wolf', () => {
        expect(health('Demon Prince')).toBeGreaterThan(health('Dire Wolf') * 2.5);
    });

    it('puts none but the most fearsome kinds a place can field at its bottom', () => {
        const bosses = Array.from({ length: 200 }, (_, at) =>
            goalFor({ id: `d${at}`, kind: 'dungeon', seed: at * 7919, difficulty: 2 }, monsterRoster())?.boss)
            .filter(one => one !== undefined)
            .map(one => monsterRoster().find(race => race.id === one!.raceId)!);
        expect(bosses.length).toBeGreaterThan(50);
        bosses.forEach(race => {
            expect(race.threat).toBe(2);
            expect(['tiny', 'small']).not.toContain(race.size);
        });
    });
});
