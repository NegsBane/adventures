/**
 * Weapons, armour and materials on the Crafting tab, through the character sheet.
 */

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../../game-map/components/MemberSheet';
import { PREPARE_MS } from '../utils/Kitchen';
import { makeCharacter } from '../../../test/characterFactory';
import { ALL_ITEMS } from '../../items/data';
import { withTiers } from '../../items/utils/Tiers';
import { Character } from '../../character-builder/types/Character';

const ITEMS = withTiers(ALL_ITEMS);
const idOf = (name: string): string => ITEMS.find(one => one.name === name && !one.id.includes('~'))!.id;

const renderSheet = (member: Character, party: Character[], onCharacterChange = jest.fn()) => {
    render(
        <MemberSheet member={member} party={party} items={ITEMS}
            onCharacterChange={onCharacterChange} onClose={jest.fn()} />
    );
    return onCharacterChange;
};

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('the smithy on the Crafting tab', () => {
    it('offers weapons, armour and materials beside food', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        const craft = screen.getByRole('combobox', { name: 'What to craft' });
        expect(within(craft).getAllByRole('option').map(option => option.textContent))
            .toEqual(['Food', 'Weapons', 'Armour', 'Tools & Gear', 'Potions & Medicine', 'Materials']);

        await userEvent.selectOptions(craft, 'weapons');
        expect(screen.getByRole('region', { name: 'Weapons' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Longsword' })).toBeInTheDocument();
    });

    it('shows what a recipe uses up and which tools it keeps, with who has them', async () => {
        const wren = makeCharacter({
            id: 'wren', name: 'Wren', inventoryItems: [{ itemId: idOf('Leather'), quantity: 1 }]
        });
        const bram = makeCharacter({
            id: 'bram', name: 'Bram', inventoryItems: [{ itemId: idOf('Leatherworking tools'), quantity: 1 }]
        });
        renderSheet(wren, [wren, bram]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'armour');
        await userEvent.type(screen.getByRole('searchbox', { name: 'Find in armour' }), 'leather');
        await userEvent.click(screen.getByRole('button', { name: 'Leather Armor' }));

        expect(screen.getByText('3 × Leather').closest('li')).toHaveClass('missing');
        expect(screen.getByText('Leatherworking tools').closest('li')).toHaveTextContent('Leatherworking tools, Bram');
        expect(screen.getByRole('button', { name: 'Make' })).toBeDisabled();
    });

    /*
     * Asked for 2026-12-06: a missing tool that a crude one can stand in for names the crude one
     * too, since it is made from gathered things with no tools — the way in for a party with nothing.
     */
    it('offers the crude stand-in for a tool nobody has, with the way to its recipe', async () => {
        const wren = makeCharacter({ id: 'wren', name: 'Wren' });
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'armour');
        await userEvent.type(screen.getByRole('searchbox', { name: 'Find in armour' }), 'leather');
        await userEvent.click(screen.getByRole('button', { name: 'Leather Armor' }));

        const option = screen.getByText('Crude hide scraper').closest('li')!;
        expect(option).toHaveClass('tool-alternative');
        expect(option).toHaveTextContent(/^or/);
        expect(option).toHaveTextContent(/Makeshift: breaks after \d+ uses/);

        await userEvent.click(within(option).getByRole('button', { name: 'Go to the recipe for Crude hide scraper' }));
        expect(screen.getByRole('combobox', { name: 'What to craft' })).toHaveValue('gear');
        expect(screen.getByRole('heading', { name: /^Crude hide scraper/ })).toBeInTheDocument();
    });

    it('does not offer the crude stand-in when somebody has the proper tool', async () => {
        const wren = makeCharacter({
            id: 'wren', name: 'Wren', inventoryItems: [{ itemId: idOf('Leatherworking tools'), quantity: 1 }]
        });
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'armour');
        await userEvent.type(screen.getByRole('searchbox', { name: 'Find in armour' }), 'leather');
        await userEvent.click(screen.getByRole('button', { name: 'Leather Armor' }));

        expect(screen.getAllByText(/Leatherworking tools, Wren/)).toHaveLength(1);
        expect(screen.queryByText('Crude hide scraper')).not.toBeInTheDocument();
    });

    /** What it makes, in the same words the pack uses — and what a very good roll would make instead. */
    it('gives the stats of what it makes', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);

        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'weapons');
        await userEvent.click(screen.getByRole('button', { name: 'Longsword' }));

        expect(screen.getByRole('heading', { name: 'Makes' })).toBeInTheDocument();
        expect(screen.getByText(/Swung, it rolls 1d8./)).toBeInTheDocument();
        expect(screen.getByText('A very good roll makes the Uncommon Longsword — 1d8+1 damage.')).toBeInTheDocument();
    });

    it('makes the piece after two seconds at the anvil', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        jest.spyOn(Math, 'random').mockReturnValue(0.5);

        const wren = makeCharacter({
            id: 'wren', name: 'Wren', attributes: { dexterity: 1 },
            inventoryItems: [{ itemId: idOf('Leather'), quantity: 3 }, { itemId: idOf('Leatherworking tools'), quantity: 1 }]
        });
        const onCharacterChange = renderSheet(wren, [wren]);

        await user.click(screen.getByRole('tab', { name: 'Crafting' }));
        await user.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'armour');
        await user.click(screen.getByRole('button', { name: 'Leather Armor, can be made' }));
        await user.click(screen.getByRole('button', { name: 'Make' }));

        expect(screen.getByText('Wren is making the Leather Armor…')).toBeInTheDocument();
        act(() => { jest.advanceTimersByTime(PREPARE_MS); });

        const after = onCharacterChange.mock.calls[0][0] as Character;
        expect(after.inventory.items).toEqual(expect.arrayContaining([
            expect.objectContaining({ itemId: idOf('Leather Armor'), quantity: 1 }),
            expect.objectContaining({ itemId: idOf('Leatherworking tools'), quantity: 1 })
        ]));
        expect(screen.getByText(/Wren makes a Leather Armor/)).toBeInTheDocument();
    });

    /* It takes two seconds, and closing the sheet in them used to stop it without a word. */
    it('is finished at once, and said, when the sheet is closed while it is being made', () => {
        jest.useFakeTimers();
        jest.spyOn(Math, 'random').mockReturnValue(0.4);
        const wren = makeCharacter({
            id: 'wren', name: 'Wren',
            inventoryItems: [{ itemId: idOf('Leather'), quantity: 3 }, { itemId: idOf('Leatherworking tools'), quantity: 1 }]
        });
        const [onCharacterChange, onSay] = [jest.fn(), jest.fn()];
        const sheet = render(
            <MemberSheet member={wren} party={[wren]} items={ITEMS} onCharacterChange={onCharacterChange} onSay={onSay} onClose={jest.fn()} />
        );
        fireEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'What to craft' }), { target: { value: 'armour' } });
        fireEvent.click(screen.getByRole('button', { name: 'Leather Armor, can be made' }));
        fireEvent.click(screen.getByRole('button', { name: 'Make' }));
        expect(onCharacterChange).not.toHaveBeenCalled();

        sheet.unmount();
        expect(onSay).toHaveBeenCalledTimes(1);
        expect(onSay).toHaveBeenCalledWith(expect.stringMatching(/Leather Armor/), expect.any(Boolean));
        const times = onCharacterChange.mock.calls.length;
        expect(times).toBeGreaterThan(0);
        act(() => { jest.advanceTimersByTime(PREPARE_MS * 2); });
        expect(onCharacterChange).toHaveBeenCalledTimes(times);
    });
});

/*
 * Asked for 2026-10-30: mark the ingredients that are gathered, give a way to the recipe for
 * one that is crafted, and let one recipe be focused with a way back to it from any other.
 */
describe('getting about the recipes', () => {
    afterEach(() => window.localStorage.clear());

    const openRecipe = async (bench: string, search: string, name: string) => {
        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), bench);
        await userEvent.type(screen.getByRole('searchbox'), search);
        await userEvent.click(screen.getByRole('button', { name }));
    };

    it('marks what is gathered, and says where', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);
        await openRecipe('gear', 'bireme', 'Bireme');

        const tar = screen.getByText('4 × Tar').closest('li')!;
        expect(within(tar).getByText('Gathered')).toHaveAttribute('title', expect.stringContaining('Tar Seep'));
        const pulley = screen.getByText('2 × Pulley system').closest('li')!;
        expect(within(pulley).queryByText('Gathered')).not.toBeInTheDocument();
    });

    it('opens the recipe for an ingredient, on its own bench', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);
        await openRecipe('armour', 'leather', 'Leather Armor');

        await userEvent.click(screen.getByRole('button', { name: 'Go to the recipe for Leather' }));

        expect(screen.getByRole('combobox', { name: 'What to craft' })).toHaveValue('materials');
        expect(screen.getByRole('heading', { name: /^Leather\b(?! Armor)/ })).toBeInTheDocument();
    });

    it('brings the focused recipe back from any other', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);
        await openRecipe('armour', 'leather', 'Leather Armor');

        await userEvent.click(screen.getByRole('button', { name: 'Focus on Leather Armor' }));
        expect(screen.getByRole('region', { name: 'Focused recipe' })).toHaveTextContent('Leather Armor');
        expect(screen.queryByRole('button', { name: 'Back to it' })).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Go to the recipe for Leather' }));
        await userEvent.click(screen.getByRole('button', { name: 'Back to it' }));

        expect(screen.getByRole('combobox', { name: 'What to craft' })).toHaveValue('armour');
        expect(screen.getByRole('heading', { name: /^Leather Armor/ })).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Clear the focus on Leather Armor' }));
        expect(screen.queryByRole('region', { name: 'Focused recipe' })).not.toBeInTheDocument();
    });
});

/* On the road, a recipe's Gathered badge marks the resource on the overworld minimap. */
describe('marking a gathered ingredient on the minimap', () => {
    afterEach(() => window.localStorage.clear());

    it('marks it from the badge, and unmarks it', async () => {
        const wren = makeCharacter();
        const onTrackResource = jest.fn();
        const { rerender } = render(
            <MemberSheet member={wren} party={[wren]} items={ITEMS} onCharacterChange={jest.fn()} onClose={jest.fn()}
                trackedResource={null} onTrackResource={onTrackResource} />
        );
        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'gear');
        await userEvent.type(screen.getByRole('searchbox'), 'bireme');
        await userEvent.click(screen.getByRole('button', { name: 'Bireme' }));

        await userEvent.click(screen.getByRole('button', { name: 'Mark Tar on the minimap' }));
        expect(onTrackResource).toHaveBeenLastCalledWith('item:Tar');

        rerender(
            <MemberSheet member={wren} party={[wren]} items={ITEMS} onCharacterChange={jest.fn()} onClose={jest.fn()}
                trackedResource="item:Tar" onTrackResource={onTrackResource} />
        );
        await userEvent.click(screen.getByRole('button', { name: 'Stop marking Tar on the minimap' }));
        expect(onTrackResource).toHaveBeenLastCalledWith(null);
    });

    it('is only a badge off the road', async () => {
        const wren = makeCharacter();
        renderSheet(wren, [wren]);
        await userEvent.click(screen.getByRole('tab', { name: 'Crafting' }));
        await userEvent.selectOptions(screen.getByRole('combobox', { name: 'What to craft' }), 'gear');
        await userEvent.type(screen.getByRole('searchbox'), 'bireme');
        await userEvent.click(screen.getByRole('button', { name: 'Bireme' }));

        expect(screen.queryByRole('button', { name: /on the minimap/ })).not.toBeInTheDocument();
    });
});
