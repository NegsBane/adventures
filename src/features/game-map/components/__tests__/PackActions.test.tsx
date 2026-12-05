/**
 * Dropping something, and banking coin, through the pack rather than around it.
 *
 * Both are one-line handlers and neither is worth a unit test. What is worth testing is the
 * **conditions around them**, because that is where the design lives: Drop asks first and
 * says *permanent*, it is never offered for money, and Bank it is offered instead — so that
 * the only route money has out of a bag is not one that destroys it.
 */

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../MemberSheet';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';

const rope: Item = {
    id: 'rope', name: 'Rope', weight: 5, category: 'Survival Gear',
    price: { gold: 0, silver: 5, copper: 0 }
};
const silver: Item = {
    id: 'silver', name: 'Silver Coin', weight: 0.02, category: 'Currency',
    price: { gold: 0, silver: 1, copper: 0 }
};

const potion: Item = {
    id: 'potion', name: 'Potion of Healing', weight: 0.5, category: 'Medical Supplies',
    magic: { spellId: 'cure_wounds', use: 'consumed' }
};

const ITEMS = [rope, silver, potion];

const openPack = async (options: {
    carrying: Array<{ itemId: string; quantity: number }>;
    onCharacterChange?: jest.Mock;
    onCoinFound?: jest.Mock;
    inCombat?: boolean;
}) => {
    const member = makeCharacter({
        id: 'wren', name: 'Wren', inventoryItems: options.carrying
    });

    render(
        <MemberSheet
            member={member}
            party={[member]}
            items={ITEMS}
            purse={{ gold: 1, silver: 0, copper: 0 }}
            onCharacterChange={options.onCharacterChange ?? jest.fn()}
            onCoinFound={options.onCoinFound}
            inCombat={options.inCombat}
            onClose={jest.fn()}
        />
    );

    /* A `role="tab"`, not a button — the sheet's own tab strip. */
    await userEvent.click(screen.getByRole('tab', { name: /^Pack$/ }));
    return member;
};

const rowFor = (name: string) =>
    screen.getByText(name).closest('li') as HTMLElement;

afterEach(() => jest.restoreAllMocks());

describe('dropping a thing', () => {
    /**
     * The one control here that gives nothing back, so it asks — and the asking has to name
     * the item and say *permanent*, because there is no floor to pick it back up off.
     */
    it('asks before it destroys anything, naming the item', async () => {
        const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
        const onCharacterChange = jest.fn();

        await openPack({ carrying: [{ itemId: 'rope', quantity: 2 }], onCharacterChange });
        await userEvent.click(within(rowFor('Rope')).getByRole('button', { name: 'Drop Rope' }));

        expect(confirm).toHaveBeenCalledTimes(1);
        expect(confirm.mock.calls[0][0]).toContain('Rope');
        expect(confirm.mock.calls[0][0]).toContain('permanent');
    });

    it('does nothing at all when the asking is refused', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(false);
        const onCharacterChange = jest.fn();

        await openPack({ carrying: [{ itemId: 'rope', quantity: 2 }], onCharacterChange });
        await userEvent.click(within(rowFor('Rope')).getByRole('button', { name: 'Drop Rope' }));

        expect(onCharacterChange).not.toHaveBeenCalled();
    });

    /** One at a time: a stack is thinned rather than emptied, which is hardest to regret. */
    it('throws away one of a stack when it is agreed to', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        const onCharacterChange = jest.fn();

        await openPack({ carrying: [{ itemId: 'rope', quantity: 2 }], onCharacterChange });
        await userEvent.click(within(rowFor('Rope')).getByRole('button', { name: 'Drop Rope' }));

        expect(onCharacterChange).toHaveBeenCalledTimes(1);
        const after = onCharacterChange.mock.calls[0][0];
        expect(after.inventory.items.find((one: { itemId: string }) => one.itemId === 'rope'))
            .toMatchObject({ quantity: 1 });
    });

    it('says how many would be left, so the decision is the right size', async () => {
        const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);

        await openPack({ carrying: [{ itemId: 'rope', quantity: 1 }] });
        await userEvent.click(within(rowFor('Rope')).getByRole('button', { name: 'Drop Rope' }));

        expect(confirm.mock.calls[0][0]).toContain('last one');
    });
});

describe('money', () => {
    /**
     * Destroying money to tidy a list is not a choice worth putting in front of anybody, so
     * the row that would offer it offers the opposite instead.
     */
    it('offers Bank it for coin, and never Drop', async () => {
        await openPack({
            carrying: [{ itemId: 'silver', quantity: 3 }],
            onCoinFound: jest.fn()
        });

        const row = rowFor('Silver Coin');
        expect(within(row).getByRole('button', { name: /Bank Silver Coin/ })).toBeInTheDocument();
        expect(within(row).queryByRole('button', { name: /^Drop/ })).not.toBeInTheDocument();
    });

    it('still offers Drop for anything that is not money', async () => {
        await openPack({ carrying: [{ itemId: 'rope', quantity: 1 }] });

        expect(within(rowFor('Rope')).getByRole('button', { name: 'Drop Rope' }))
            .toBeInTheDocument();
    });

    it('banks the whole stack at what it is worth, and takes it out of the pack', async () => {
        const onCoinFound = jest.fn();
        const onCharacterChange = jest.fn();

        await openPack({
            carrying: [{ itemId: 'silver', quantity: 3 }], onCoinFound, onCharacterChange
        });
        await userEvent.click(
            within(rowFor('Silver Coin')).getByRole('button', { name: /Bank Silver Coin/ }));

        /* Three silver, at ten copper each. */
        expect(onCoinFound).toHaveBeenCalledWith(30);

        const after = onCharacterChange.mock.calls[0][0];
        expect(after.inventory.items
            .find((one: { itemId: string }) => one.itemId === 'silver')).toBeUndefined();
    });

    /**
     * The sheet is a view of a *character*, and a character can exist outside a party — so
     * with nowhere to put the money, the offer is not made rather than made and refused.
     */
    it('does not offer to bank anything when there is no purse to bank into', async () => {
        await openPack({ carrying: [{ itemId: 'silver', quantity: 1 }] });

        expect(within(rowFor('Silver Coin')).queryByRole('button', { name: /Bank Silver Coin/ }))
            .not.toBeInTheDocument();
    });
});

describe('using a thing in the middle of a fight', () => {
    /**
     * The fight's Carried bar spends the turn's action and writes to the log; the sheet's
     * Use did neither, so a potion drunk from here mid-fight was free and unrecorded.
     */
    it('refuses, and says where to do it instead', async () => {
        const onCharacterChange = jest.fn();
        await openPack({
            carrying: [{ itemId: 'potion', quantity: 1 }], onCharacterChange, inCombat: true
        });

        const use = within(rowFor('Potion of Healing'))
            .getByRole('button', { name: /^Use Potion of Healing/ });
        expect(use).toBeDisabled();
        expect(use).toHaveAttribute('title', expect.stringMatching(/Carried bar/));
        expect(onCharacterChange).not.toHaveBeenCalled();
    });

    it('is offered as ever when there is no fight', async () => {
        await openPack({ carrying: [{ itemId: 'potion', quantity: 1 }] });

        expect(within(rowFor('Potion of Healing'))
            .getByRole('button', { name: /^Use Potion of Healing/ })).toBeEnabled();
    });
});
