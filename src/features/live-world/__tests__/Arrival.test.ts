import { createArrival } from '../utils/Arrival';

const stair = { x: 6, y: 1 };
const beside = { x: 6, y: 2 };

describe('arriving somewhere', () => {
    it('is not a step: the stairs do not take the party straight back', () => {
        const arrival = createArrival();
        arrival.came(stair, 1000);
        expect(arrival.isStep(stair, 1100)).toBe(false);
    });

    it('hears nothing of where the leader was before', () => {
        const arrival = createArrival();
        arrival.came(stair, 1000);
        expect(arrival.isStep({ x: 20, y: 20 }, 1010)).toBe(false);
        expect(arrival.isStep(stair, 1100)).toBe(false);
        expect(arrival.isStep(beside, 1200)).toBe(true);
    });

    it('lets the leader be jostled off the stairs and back onto them', () => {
        const arrival = createArrival();
        arrival.came(stair, 1000);
        arrival.isStep(stair, 1100);
        expect(arrival.isStep(beside, 1300)).toBe(true);
        expect(arrival.isStep(stair, 1500)).toBe(false);
    });

    it('lets them go back the way they came, once they have settled', () => {
        const arrival = createArrival();
        arrival.came(stair, 1000);
        arrival.isStep(stair, 1100);
        arrival.isStep(beside, 2600);
        expect(arrival.isStep(stair, 3000)).toBe(true);
    });

    it('takes every cell for a step where nobody has been put down', () => {
        expect(createArrival().isStep(stair, 0)).toBe(true);
    });
});
