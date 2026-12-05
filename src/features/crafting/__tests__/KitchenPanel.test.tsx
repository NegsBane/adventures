/**
 * Cooking and eating, through the character sheet rather than around it.
 *
 * The rules are tested in `Kitchen.test.ts`. What is tested here is what the player sees: the
 * Crafting tab and its Food selector, recipes that can be made standing out, the ingredients
 * a recipe needs and who carries them, two seconds at the stove, and the meal on the sheet
 * afterwards.
 */

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../../game-map/components/MemberSheet';
import { PREPARE_MS } from '../utils/Kitchen';
import { makeCharacter } from '../../../test/characterFactory';
import { ALL_ITEMS } from '../../items/data';
import { Character } from '../../character-builder/types/Character';

const idOf = (name: string): string => {
    const item = ALL_ITEMS.find(one => one.name === name && one.category === 'Food');
    if (!item) throw new Error(`No food called ${name}`);
    return item.id;
};

const renderSheet = (member: Character, party: Character[], onCharacterChange = jest.fn()) => {
    render(
        <MemberSheet
            member={member}
            party={party}
            items={ALL_ITEMS}
            onCharacterChange={onCharacterChange}
            onClose={jest.fn()}
        />
    );
    return onCharacterChange;
};

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('the Crafting tab', () => {
    it('offers Food, and marks what the party can make from everyone’s packs', async () => {
        const wren = makeCharacter({
            id: 'wren', name: 'Wren', inventoryItems: [{ itemId: idOf('Wheat Flour'), quantity: 1 }]
        });
        const bram = makeCharacter({
            id: 'bram', name: 'Bram', inventoryItems: [{ itemId: idOf('Fresh Water'), quantity: 1 }]
        });
        renderSheet(wren, [wren, bram]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));

        expect(screen.getByRole('combobox', { name: 'What to craft' })).toHaveValue('food');
        expect(screen.getByRole('region', { name: 'Meals' })).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'Drinks' })).toBeInTheDocument();

        /* Flour from Wren and water from Bram make a Flatbread; Hearth Bread still wants salt. */
        expect(screen.getByRole('button', { name: 'Flatbread, can be made' })).toHaveClass('ready');
        expect(screen.getByRole('button', { name: 'Hearth Bread' })).not.toHaveClass('ready');

        await userEvent.click(screen.getByRole('button', { name: 'Hearth Bread' }));
        const needs = screen.getByText('Salt').closest('li') as HTMLElement;
        expect(needs).toHaveClass('missing');
        expect(within(needs).getByText('Nobody has any')).toBeInTheDocument();
        expect(screen.getByText('Fresh Water').closest('li')).toHaveTextContent('Bram ×1');
        expect(screen.getByRole('button', { name: 'Prepare' })).toBeDisabled();
    });

    it('narrows the list to what can be made', async () => {
        const wren = makeCharacter({ inventoryItems: [{ itemId: idOf('Nuts'), quantity: 1 }] });
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.click(screen.getByRole('checkbox', { name: 'Only what we can make' }));

        const meals = screen.getByRole('region', { name: 'Meals' });
        expect(within(meals).getAllByRole('button').map(button => button.textContent))
            .toEqual(['Roasted Nuts✓']);
        expect(within(screen.getByRole('region', { name: 'Drinks' }))
            .getByText('Nothing the party can make yet.')).toBeInTheDocument();
    });

    /** Two seconds at the stove, and only then the roll and the dish. */
    it('prepares a dish after two seconds and puts it in the cook’s pack', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        /* The die comes up 100, and the skill does not rise. */
        jest.spyOn(Math, 'random').mockReturnValue(0.999);

        const wren = makeCharacter({
            id: 'wren', name: 'Wren', inventoryItems: [{ itemId: idOf('Nuts'), quantity: 1 }]
        });
        const onCharacterChange = renderSheet(wren, [wren]);

        await user.click(screen.getByRole('tab', { name: 'Crafting' }));
        await user.click(screen.getByRole('button', { name: 'Roasted Nuts, can be made' }));
        await user.click(screen.getByRole('button', { name: 'Prepare' }));

        expect(screen.getByText('Wren is preparing the Roasted Nuts…')).toBeInTheDocument();
        expect(onCharacterChange).not.toHaveBeenCalled();

        act(() => { jest.advanceTimersByTime(PREPARE_MS); });

        expect(onCharacterChange).toHaveBeenCalledTimes(1);
        const cooked = onCharacterChange.mock.calls[0][0] as Character;
        expect(cooked.inventory.items).toEqual([{ itemId: idOf('Roasted Nuts'), quantity: 1 }]);
        expect(screen.getByText(/Wren makes the Roasted Nuts/)).toBeInTheDocument();
        expect(screen.queryByText('Wren is preparing the Roasted Nuts…')).not.toBeInTheDocument();
    });

    it('will not cook in a fight', async () => {
        const wren = makeCharacter({ inventoryItems: [{ itemId: idOf('Nuts'), quantity: 1 }] });
        render(
            <MemberSheet member={wren} party={[wren]} items={ALL_ITEMS} inCombat
                onCharacterChange={jest.fn()} onClose={jest.fn()} />
        );

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.click(screen.getByRole('button', { name: 'Roasted Nuts, can be made' }));
        expect(screen.getByRole('button', { name: 'Prepare' })).toBeDisabled();
    });
});

describe('eating, and what it shows', () => {
    it('offers Eat for a dish and nothing for an ingredient', async () => {
        const wren = makeCharacter({
            name: 'Wren',
            inventoryItems: [{ itemId: idOf('Hearth Bread'), quantity: 1 }, { itemId: idOf('Onions'), quantity: 1 }]
        });
        const onCharacterChange = renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        expect(screen.queryByRole('button', { name: 'Eat Onions' })).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Eat Hearth Bread' }));

        const fed = onCharacterChange.mock.calls[0][0] as Character;
        expect(fed.fed?.meal?.name).toBe('Hearth Bread');
        expect(screen.getByRole('status')).toHaveTextContent('Wren eats the Hearth Bread');
    });

    it('offers Drink for a drink', async () => {
        const wren = makeCharacter({ inventoryItems: [{ itemId: idOf('Ale'), quantity: 1 }] });
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        expect(screen.getByRole('button', { name: 'Drink Ale' })).toBeInTheDocument();
    });

    it('shows the meal, the drink and their bonuses on the sheet', () => {
        const wren = makeCharacter({ attributes: { constitution: 3 } });
        wren.fed = { meal: { name: 'Hearth Bread', tier: 3, bonuses: { constitution: 2, strength: 1 } } };
        renderSheet(wren, [wren]);

        expect(screen.getByText('Hearth Bread · +2 Constitution, +1 Strength')).toBeInTheDocument();
        expect(screen.getByText('Nothing yet')).toBeInTheDocument();
        const constitution = screen.getByText('Constitution').closest('li') as HTMLElement;
        expect(within(constitution).getByTitle('From food and drink')).toHaveTextContent('+2');
    });
});
