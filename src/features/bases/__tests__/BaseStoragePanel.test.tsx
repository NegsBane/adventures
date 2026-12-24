/**
 * A base's store, through its controls: who carries, taking from and storing into the store,
 * trade loads in and out, and a storehouse's loads broken into items and bundled back.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { BaseStoragePanel } from '../components/BaseStoragePanel';
import { createBase } from '../utils/Founding';
import { setTile } from '../utils/BaseTiles';
import { storeItems, storeLoads } from '../utils/Goods';
import { assignPurpose, detectBuildings } from '../utils/Buildings';
import { COMMODITY_ITEMS } from '../utils/Goods';
import { tileRecipe, materialChoice } from '../data/TileRecipes';
import { Base, BaseTile } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { Character } from '../../character-builder/types/Character';
import { ALL_ITEMS } from '../../items/data';
import { makeCharacter } from '../../../test/characterFactory';

const built = (recipe: string, variant?: string): BaseTile => {
    const def = tileRecipe(recipe)!;
    const choice = variant ? materialChoice(def, variant)! : def.materials[0];
    return { state: 'built', built: choice.cell, recipe, variant: choice.id };
};
const [tag, match] = Object.entries(COMMODITY_ITEMS)[0];
const loose = ALL_ITEMS.find(item => item.name === match.item)!;
const stone = ALL_ITEMS.find(item => item.name === 'Stone')!;

/** A store at a base with a storehouse, Stone and a load of the first commodity in it. */
const aBase = (): Base => {
    let base = createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Grassland, worldSeed: 12345, day: 0, bases: [] });
    for (let x = 1; x <= 5; x++) for (let y = 1; y <= 5; y++) {
        if (x !== 1 && x !== 5 && y !== 1 && y !== 5) continue;
        base = setTile(base, 0, { x, y }, x === 3 && y === 5 ? built('door') : built('wall', 'timber'));
    }
    base = setTile(base, 0, { x: 2, y: 2 }, built('chest'));
    base = assignPurpose(base, detectBuildings(base)[0].id, 'storehouse');
    base = storeItems(storeItems(base, stone.id, 5), loose.id, match.perLoad);
    return storeLoads(base, tag, 1);
};
const member = (id: string, name: string, carrying: Array<[string, number]> = []): Character => {
    const made = makeCharacter({ id, name });
    return { ...made, inventory: { ...made.inventory, items: carrying.map(([itemId, quantity]) => ({ itemId, quantity })) } } as Character;
};

const open = () => {
    const onMove = jest.fn(() => 'Done.');
    const wren = member('wren', 'Wren');
    const bryn = member('bryn', 'Bryn', [[stone.id, 3]]);
    render(
        <BaseStoragePanel isOpen onClose={jest.fn()} base={{ ...aBase(), name: 'Alpha' }} members={[wren, bryn]}
            items={ALL_ITEMS} cargo={{ [tag]: 1 }} cargoCapacity={4} onMove={onMove} />
    );
    const row = (name: string, under: string) =>
        within(screen.getByRole('heading', { name: under }).parentElement as HTMLElement).getByText(name).closest('li') as HTMLElement;
    return { onMove, row };
};

describe("a base's store", () => {
    it('takes from the store, one or all, for whoever is chosen to carry', () => {
        const { onMove, row } = open();
        fireEvent.click(within(row('Stone', 'In the store')).getByRole('button', { name: 'Take 1' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'take-item', memberId: 'wren', itemId: stone.id, count: 1 });
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bryn' } });
        fireEvent.click(within(row('Stone', 'In the store')).getByRole('button', { name: 'Take all' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'take-item', memberId: 'bryn', itemId: stone.id, count: 5 });
        expect(screen.getByRole('status').textContent).toBe('Done.');
    });

    it("stores from the chosen member's pack, one or all", () => {
        const { onMove, row } = open();
        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bryn' } });
        fireEvent.click(within(row('Stone', 'Bryn carries')).getByRole('button', { name: 'Store 1' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'store-item', memberId: 'bryn', itemId: stone.id, count: 1 });
        fireEvent.click(within(row('Stone', 'Bryn carries')).getByRole('button', { name: 'Store all' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'store-item', memberId: 'bryn', itemId: stone.id, count: 3 });
    });

    it('takes and stores trade loads, and at the storehouse breaks and bundles them', () => {
        const { onMove } = open();
        const loads = screen.getByRole('heading', { name: /^Trade loads/ }).parentElement as HTMLElement;
        const loadRow = within(loads).getAllByRole('listitem')[0];
        fireEvent.click(within(loadRow).getByRole('button', { name: 'Take a load' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'take-load', tag, count: 1 });
        fireEvent.click(within(loadRow).getByRole('button', { name: 'Store a load' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'store-load', tag, count: 1 });

        const storehouse = screen.getByRole('heading', { name: 'At the storehouse' }).parentElement as HTMLElement;
        const commodity = within(storehouse).getByText(`a load is ${match.perLoad} ${match.item}`).closest('li') as HTMLElement;
        fireEvent.click(within(commodity).getByRole('button', { name: 'Break a load' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'break-load', tag });
        fireEvent.click(within(commodity).getByRole('button', { name: 'Bundle a load' }));
        expect(onMove).toHaveBeenLastCalledWith({ kind: 'bundle-load', tag });
    });
});
