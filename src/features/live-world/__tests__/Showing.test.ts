/**
 * The small stage on which a character is shown while they are made (`utils/Showing.ts`): the
 * clearing, the camera, and the party of one in the words the engine makes bodies from.
 */

import { SHOWN, showCamera, showKey, showOver, showParty, showPlace } from '../utils/Showing';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';

const made = (raceId: string, classId: string, sex: 'female' | 'male' = 'female') => {
    const character = CharacterStorage.createBaseCharacter('Wren', 'user', raceId, classId, 'soldier', 'soldier', '');
    character.sex = sex;
    return character;
};

describe('the stage a character is shown on', () => {
    it('is a clearing: a cell for each place, cobbles in the middle, nothing near that a camera could meet', () => {
        const place = showPlace() as unknown as { w: number; h: number; cells: number[]; legend: string[]; start: number[]; inside: boolean };
        expect(place.cells).toHaveLength(place.w * place.h);
        place.cells.forEach(kind => expect(place.legend[kind]).toBeDefined());
        const [x, y, yaw] = place.start;
        expect(place.legend[place.cells[y * place.w + x]]).toBe('cobbles');
        expect(yaw).toBeCloseTo(Math.PI);
        expect(place.inside).toBe(false);
        /* Open ground for four cells around: the camera stays within one. */
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                expect(['grass', 'cobbles']).toContain(place.legend[place.cells[(y + dy) * place.w + x + dx]]);
            }
        }
        expect(place.cells.some(kind => place.legend[kind] === 'tree')).toBe(true);
    });

    it('puts one person there, as they are dressed, whom nobody else is', () => {
        const order = showParty(made('human', 'fighter')) as unknown as { do: string; led: string; members: Array<Record<string, unknown>> };
        expect(order.do).toBe('party');
        expect(order.led).toBe(SHOWN);
        expect(order.members).toHaveLength(1);
        const [one] = order.members;
        expect(one.id).toBe(SHOWN);
        expect(one.look).toEqual(expect.stringMatching(/^folk-/));
        expect(one.folk).toMatchObject({ female: true, garment: 'armor' });
        expect(one.arms).toMatchObject({ weapon: 'sword', other: 'shield' });
        expect(one.size).toBeGreaterThan(0);
    });

    it('has a key that changes with the body and the gear, and with nothing else', () => {
        const one = made('human', 'fighter');
        const same = { ...made('human', 'fighter'), name: 'Somebody Else' };
        expect(showKey(same)).toBe(showKey(one));
        expect(showKey(made('human', 'fighter', 'male'))).not.toBe(showKey(one));
        expect(showKey(made('elf', 'fighter'))).not.toBe(showKey(one));
        expect(showKey(made('human', 'wizard'))).not.toBe(showKey(one));
    });

    it('turns the camera, holds it where it is told, and gives it back', () => {
        expect(showCamera(0.3)).toMatchObject({ do: 'portrait', on: true, turn: 0.3 });
        expect(showCamera(0.3)).not.toHaveProperty('angle');
        expect(showCamera(0, 1.5)).toMatchObject({ turn: 0, angle: 1.5 });
        expect(showOver()).toEqual({ do: 'portrait', on: false });
    });
});
