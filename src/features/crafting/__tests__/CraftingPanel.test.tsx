/**
 * The essence forge, through its buttons: essences chosen up and down within what the party
 * holds, gear melted down, and gear bound with what was chosen, with what each says.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { CraftingPanel } from '../components/CraftingPanel';
import { ESSENCE_IDS, ESSENCES } from '../types/Essence';
import { ALL_ITEMS } from '../../items/data';
import { Character } from '../../character-builder/types/Character';
import { makeCharacter } from '../../../test/characterFactory';

const sword = ALL_ITEMS.find(item => item.category === 'Weapon')!;
const [first] = ESSENCE_IDS;
const smith = (): Character => {
    const made = makeCharacter({ id: 'wren', name: 'Wren' });
    return { ...made, inventory: { ...made.inventory, items: [{ itemId: sword.id, quantity: 1 }] } } as Character;
};

const setUp = (essences = { [first]: 2 }) => {
    const onSalvage = jest.fn(() => true);
    const onForge = jest.fn(() => ({ item: sword, masterwork: false, spent: { [first]: 1 }, description: `Bound into the ${sword.name}.` }));
    render(<CraftingPanel members={[smith()]} items={ALL_ITEMS} essences={essences} onSalvage={onSalvage} onForge={onForge} />);
    const entry = screen.getByText(sword.name).closest('li') as HTMLElement;
    return { onSalvage, onForge, entry };
};

describe('the essence forge', () => {
    it('says so when nobody is here to work it', () => {
        render(<CraftingPanel members={[]} items={ALL_ITEMS} essences={{}} onSalvage={jest.fn()} onForge={jest.fn()} />);
        expect(screen.getByText('Nobody here to do the work.')).toBeTruthy();
    });

    it('chooses essences up and down, never past what is held, and binds only once some are chosen', () => {
        const { onForge, entry } = setUp();
        const row = screen.getByText(ESSENCES[first].name).closest('li') as HTMLElement;
        const bindButton = within(entry).getByRole('button', { name: /^Bind/ }) as HTMLButtonElement;
        expect(bindButton.disabled).toBe(true);

        const more = within(row).getByRole('button', { name: '+' });
        fireEvent.click(more);
        fireEvent.click(more);
        fireEvent.click(more);
        expect(within(row).getByText('2', { selector: '.essence-chosen' })).toBeTruthy();
        fireEvent.click(within(row).getByRole('button', { name: '−' }));
        expect(within(row).getByText('1', { selector: '.essence-chosen' })).toBeTruthy();

        expect(bindButton.disabled).toBe(false);
        expect(bindButton.textContent).toMatch(/Bind \(1\)/);
        fireEvent.click(bindButton);
        expect(onForge).toHaveBeenCalledWith(expect.objectContaining({ id: 'wren' }), sword, { [first]: 1 });
        expect(screen.getByRole('status').textContent).toBe(`Bound into the ${sword.name}.`);
        /* The choice is spent with the binding. */
        expect(within(row).getByText('0', { selector: '.essence-chosen' })).toBeTruthy();
    });

    it('melts gear down, and says what it gave', () => {
        const { onSalvage, entry } = setUp();
        fireEvent.click(within(entry).getByRole('button', { name: /^Melt/ }));
        expect(onSalvage).toHaveBeenCalledWith(expect.objectContaining({ id: 'wren' }), sword);
        expect(screen.getByRole('status').textContent).toMatch(/^Melted down: /);
    });

    it('says so when the forge cannot take what was chosen', () => {
        const onForge = jest.fn(() => null);
        render(<CraftingPanel members={[smith()]} items={ALL_ITEMS} essences={{ [first]: 1 }} onSalvage={jest.fn()} onForge={onForge} />);
        const row = screen.getByText(ESSENCES[first].name).closest('li') as HTMLElement;
        fireEvent.click(within(row).getByRole('button', { name: '+' }));
        const entry = screen.getByText(sword.name).closest('li') as HTMLElement;
        fireEvent.click(within(entry).getByRole('button', { name: /^Bind/ }));
        expect(screen.getByRole('status').textContent).toBe('Not enough of what that would take.');
    });
});
