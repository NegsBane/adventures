import { Trail } from '../utils/Trail';

const at = (x: number, y = 0) => ({ x, y });

describe('the trail between the live world and the game', () => {
    it('knows a step that was walked, also when the game skips some', () => {
        const trail = new Trail();
        [at(1), at(2), at(3)].forEach(one => trail.walked(one));
        expect(trail.follows(at(1))).toBe(true);
        expect(trail.follows(at(3))).toBe(true);
    });

    it('knows a journey of one tile from a step', () => {
        const trail = new Trail();
        trail.walked(at(1));
        trail.walked(at(2));
        expect(trail.follows(at(2))).toBe(true);
        expect(trail.follows(at(1))).toBe(false);
        expect(trail.follows(at(3))).toBe(false);
    });

    it('knows a step back', () => {
        const trail = new Trail();
        [at(1), at(2), at(1)].forEach(one => trail.walked(one));
        expect(trail.follows(at(1))).toBe(true);
        expect(trail.follows(at(2))).toBe(true);
        expect(trail.follows(at(1))).toBe(true);
    });
});
