import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';
import { dressBest } from '../BestArmor';

const piece = (id: string, armorValue: number, slot: Item['slot']): Item =>
    ({ id, name: id, category: 'Armor', weight: 1, armorValue, slot } as unknown as Item);
const ITEMS = [piece('Plate', 6, 'chest'), piece('Mail', 4, 'chest'), piece('Rags', 1, 'chest'), piece('Helmet', 2, 'head')];
const somebody = (name: string, worn: Record<string, string>, pack: string[]) => {
    const who = makeCharacter({ id: name, name });
    return { ...who, equipment: worn, inventory: { ...who.inventory, items: pack.map(itemId => ({ itemId, quantity: 1 })) } } as typeof who;
};

describe('the best armor for everybody', () => {
    it('goes from any pack to whoever gains the most, and what they had goes on to the next', () => {
        const { changed, said } = dressBest([
            somebody('Finn', { chest: 'Mail' }, ['Plate', 'Helmet']),
            somebody('Sefa', { chest: 'Rags' }, [])
        ], ITEMS);
        const worn = Object.fromEntries(changed.map(who => [who.name, who.equipment.chest]));
        expect(worn).toEqual({ Finn: 'Mail', Sefa: 'Plate' });
        expect(changed.find(who => who.equipment.head)?.equipment.head).toBe('Helmet');
        expect(said).toContain('Sefa: Plate');
        expect(changed.flatMap(who => who.inventory.items.map(one => one.itemId))).toEqual(['Rags']);
    });

    it('leaves everybody alone where nothing is better', () => {
        const party = [somebody('Finn', { chest: 'Plate' }, ['Mail'])];
        expect(dressBest(party, ITEMS)).toEqual({ changed: [], said: [] });
    });
});
