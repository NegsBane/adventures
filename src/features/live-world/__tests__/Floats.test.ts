import { GainNews } from '../../game-map/utils/Gains';
import { FLOAT_COLORS, floatOrders } from '../utils/Floats';

const news = (where: GainNews['where']): GainNews => ({
    key: 1,
    where,
    lines: [{ text: '+3 Iron ore', tone: 'item' }, { text: '+12 gold', tone: 'coin' }]
});

describe('what was gained, as words for the stage', () => {
    it('is one order a line, at the cell or tile the game knows', () => {
        expect(floatOrders(news({ cell: { x: 9, y: 9 } }), [4, 2], false)).toEqual([
            { do: 'float', text: '+3 Iron ore', color: FLOAT_COLORS.item, at: [4, 2] },
            { do: 'float', text: '+12 gold', color: FLOAT_COLORS.coin, at: [4, 2] }
        ]);
    });

    it('rises over whoever it names where there is no place', () => {
        expect(floatOrders(news({ over: 'entity_goblin' }), undefined, false).map(one => one.id)).toEqual(['entity_goblin', 'entity_goblin']);
    });

    it('names nobody and no place when it is for whoever is led', () => {
        const [first] = floatOrders(news({}), undefined, false);
        expect(first).toEqual({ do: 'float', text: '+3 Iron ore', color: FLOAT_COLORS.item });
    });

    it('stays where it is for those who want little motion', () => {
        expect(floatOrders(news({}), undefined, true).every(one => one.still === true)).toBe(true);
        expect(floatOrders(news({}), undefined, false).some(one => 'still' in one)).toBe(false);
    });
});
