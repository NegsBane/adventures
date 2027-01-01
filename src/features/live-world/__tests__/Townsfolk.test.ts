/**
 * Townspeople have bodies of their own (`utils/Looks.lookOfTownsperson`): by chance, by their name,
 * and with the colors of their portrait.
 */

import { lookOfTownsperson } from '../utils/Looks';
import { npcMakings } from '../../game-map/utils/NpcFigures';
import { customization } from '../../character-builder/data/Customization';
import { validate } from '../../../shared/customization';

const NAMES = ['Marta Oldfield', 'Joss Harrow', 'Edda Finch', 'Bram Tully', 'Ysolde Marsh', 'Perrin Cole', 'Hale Warden', 'Tilda Reed', 'Osric Vane', 'Nell Barrow'];

describe('the bodies of a town', () => {
    it('are the same for the same person, and of another shape for each', () => {
        const bodies = NAMES.map(name => lookOfTownsperson({ name }).look.custom);
        expect(NAMES.map(name => lookOfTownsperson({ name }).look.custom)).toEqual(bodies);
        expect(new Set(bodies.map(body => JSON.stringify(body))).size).toBe(NAMES.length);
    });

    it('have the skin and the hair of the portrait, and nothing that cannot be', () => {
        NAMES.forEach(name => {
            const { looks, sex } = npcMakings({ name });
            const body = lookOfTownsperson({ name }).look.custom as unknown as { species: string; sex: string; set: Record<string, unknown> };
            expect(body).toMatchObject({ species: 'human', sex, set: { 'skin.tone': looks.skin, 'hair.color': looks.hair } });
            expect(validate(body as never, customization())).toEqual([]);
        });
    });
});
