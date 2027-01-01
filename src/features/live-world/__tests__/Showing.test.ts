/**
 * The small stage on which a character is shown while they are made (`utils/Showing.ts`): the
 * clearing, the camera, and the party of one in the words the engine makes bodies from.
 */

import { armsKey, SHOWN, showCamera, showChange, showKey, showOver, showParty, showPlace } from '../utils/Showing';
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
        /* The same person: chance (where freckles sit) goes by who somebody is. */
        const same = { ...made('human', 'fighter'), id: one.id, name: 'Somebody Else' };
        expect(showKey(same)).toBe(showKey(one));
        expect(showKey(made('human', 'fighter', 'male'))).not.toBe(showKey(one));
        expect(showKey(made('elf', 'fighter'))).not.toBe(showKey(one));
        expect(showKey(made('human', 'wizard'))).not.toBe(showKey(one));
        expect(showKey({ ...one, appearance: { v: 1, seed: 4, set: { 'hair.color': '#c45a26' } } })).not.toBe(showKey(one));
    });

    it('changes somebody where they stand, by a number that the world answers with', () => {
        const one = { ...made('elf', 'wizard'), appearance: { v: 1 as const, seed: 4, set: { 'body.height': 190 } } };
        const order = showChange(one, 7) as unknown as Record<string, unknown>;
        expect(order).toMatchObject({ do: 'redress', id: SHOWN, n: 7, custom: { species: 'elf', sex: 'female', seed: 4, set: { 'body.height': 190 } } });
        expect(order.folk).toBeDefined();
        expect(armsKey(one)).toBe(armsKey({ ...one, appearance: undefined }));
    });

    it('shows them in their underclothes and with empty hands, and keeps their body', () => {
        const one = { ...made('human', 'fighter'), appearance: { v: 1 as const, seed: 4, set: { 'body.height': 180 } } };
        const [member] = (showParty(one, true) as unknown as { members: Array<{ folk: Record<string, unknown>; custom: unknown; arms: unknown }> }).members;
        expect(member.folk).toMatchObject({ garment: 'none', footwear: 'bare', undressed: true });
        ['suit', 'wears', 'headgear', 'cape'].forEach(word => expect(member.folk[word]).toBeUndefined());
        expect(member.custom).toMatchObject({ set: { 'body.height': 180 } });
        expect(member.arms).toEqual({ weapon: 'fists', other: 'none' });
        expect(showKey(one, true)).not.toBe(showKey(one));
    });

    it('turns the camera, holds it where it is told, and gives it back', () => {
        expect(showCamera(0.3)).toMatchObject({ do: 'portrait', on: true, turn: 0.3 });
        expect(showCamera(0.3)).not.toHaveProperty('angle');
        expect(showCamera(0, 1.5)).toMatchObject({ turn: 0, angle: 1.5 });
        expect(showOver()).toEqual({ do: 'portrait', on: false });
    });
});
