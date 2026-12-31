import { alsoSmith, SERVICE_BY_ROLE, smithsStandIn } from '../utils/Services';

describe('a town without a smith', () => {
    it('has its farrier sell arms and armor, or whoever comes nearest to one', () => {
        expect(smithsStandIn(new Set(['smith', 'farrier']))).toBeNull();
        expect(smithsStandIn(new Set(['armourer', 'trader']))).toBeNull();
        expect(smithsStandIn(new Set(['cleric', 'trader', 'farrier']))).toBe('farrier');
        expect(smithsStandIn(new Set(['cleric', 'trader']))).toBe('trader');
        expect(smithsStandIn(new Set(['cleric']))).toBeNull();
        expect(alsoSmith(SERVICE_BY_ROLE.farrier).deals).toEqual(expect.arrayContaining(['Worker Tools', 'Weapon', 'Armor']));
        expect(alsoSmith(SERVICE_BY_ROLE.smith).deals.filter(deal => deal === 'Weapon')).toHaveLength(1);
    });
});

describe('a house with beds', () => {
    it('has something to eat, too: a village may have no other kitchen', () => {
        expect(SERVICE_BY_ROLE.host).toMatchObject({ kind: 'rest', deals: ['Food'] });
        expect(SERVICE_BY_ROLE.innkeeper).toMatchObject({ kind: 'rest', deals: ['Food'] });
    });
});
