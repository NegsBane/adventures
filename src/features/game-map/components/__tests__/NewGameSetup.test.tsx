/**
 * The rule for a fallen party is asked as a game begins. It stood in the settings only, and a player
 * learned that death ends everything by dying.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NewGameSetup } from '../NewGameSetup';
import { makeCharacter } from '../../../../test/characterFactory';

const hero = makeCharacter({ id: 'ada', name: 'Ada' });

describe('the page a game begins on', () => {
    it('says what each rule means, and begins with the usual one', async () => {
        const onBegin = jest.fn();
        render(<NewGameSetup characters={[hero]} onBegin={onBegin} />);

        const rules = screen.getByRole('group', { name: /when your whole party falls/i });
        expect(rules).toHaveTextContent(/Death is final/);
        expect(rules).toHaveTextContent(/wake in a cell with everything you carried/);
        expect(screen.getByRole('radio', { name: /The journey ends/ })).toBeChecked();

        await userEvent.click(screen.getByText('Ada'));
        await userEvent.click(screen.getByRole('button', { name: 'Set out' }));
        expect(onBegin).toHaveBeenCalledWith('ada', 'end');
    });

    it('is chosen and begun from the keyboard alone', async () => {
        const onBegin = jest.fn();
        render(<NewGameSetup characters={[hero]} onBegin={onBegin} />);

        await userEvent.tab();
        await userEvent.keyboard('{Enter}');
        await userEvent.tab();
        expect(screen.getByRole('radio', { name: /The journey ends/ })).toHaveFocus();
        await userEvent.keyboard('{ArrowDown}');
        expect(screen.getByRole('radio', { name: /Wake in a gaol/ })).toBeChecked();
        await userEvent.tab();
        await userEvent.keyboard('{Enter}');
        expect(onBegin).toHaveBeenCalledWith('ada', 'gaol');
    });

    it('starts from the rule of the game before', () => {
        render(<NewGameSetup characters={[hero]} onBegin={jest.fn()} defeatRule="gaol" />);
        expect(screen.getByRole('radio', { name: /Wake in a gaol/ })).toBeChecked();
    });
});
