/**
 * The container slot on the paperdoll, and the room it makes on the sheet.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../MemberSheet';
import { makeCharacter } from '../../../../test/characterFactory';
import { ALL_ITEMS } from '../../../items/data';
import { Character } from '../../../character-builder/types/Character';

const backpack = ALL_ITEMS.find(item => item.name === 'Backpack')!;

const renderSheet = (member: Character, onCharacterChange = jest.fn()) => {
    render(
        <MemberSheet
            member={member}
            party={[member]}
            items={ALL_ITEMS}
            onCharacterChange={onCharacterChange}
            onClose={jest.fn()}
        />
    );
    return onCharacterChange;
};

describe('the container slot', () => {
    it('is on the paperdoll and offers what fits it', async () => {
        const wren = makeCharacter({ inventoryItems: [{ itemId: backpack.id, quantity: 1 }] });
        const onCharacterChange = renderSheet(wren);

        await userEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        await userEvent.click(screen.getByTitle('Container — 1 in the party’s packs fit'));
        await userEvent.click(screen.getByRole('button', { name: /^Backpack/ }));

        const worn = onCharacterChange.mock.calls[0][0] as Character;
        expect(worn.equipment.container).toBe(backpack.id);
    });

    it('says how much of the carrying limit the container makes', () => {
        const wren = makeCharacter({ equipment: { container: backpack.id } });
        renderSheet(wren);

        expect(screen.getByText('The Backpack adds 30 lbs of that.')).toBeInTheDocument();
    });
});
