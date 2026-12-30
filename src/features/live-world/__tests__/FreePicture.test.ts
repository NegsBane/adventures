import { freeOf } from '../hooks/useFreePicture';

const picture = { left: 100, top: 0, right: 1100, bottom: 600 };

describe('where the arrow of a guide may be', () => {
    it('stays above the log and the cards, whatever else there is', () => {
        expect(freeOf(picture, {})).toEqual([0.07, 0.16, 0.93, 0.55]);
    });

    it('goes beside the portraits and the minimap', () => {
        const free = freeOf(picture, { left: { left: 100, top: 0, right: 250, bottom: 300 }, right: { left: 900, top: 0, right: 1100, bottom: 250 } });
        expect(free).toEqual([0.17, 0.16, 0.78, 0.55]);
    });

    it('minds nothing that ends above it', () => {
        expect(freeOf(picture, { right: { left: 700, top: 0, right: 1100, bottom: 60 } })[2]).toBe(0.93);
    });

    it('leaves a left and a right in a small window full of panels', () => {
        const free = freeOf(picture, { left: { left: 100, top: 0, right: 700, bottom: 500 }, right: { left: 400, top: 0, right: 1100, bottom: 500 } });
        expect(free[0]).toBe(0.35);
        expect(free[2]).toBe(0.65);
    });
});
