/**
 * The Games panel, through its clicks and its one form: open or reload a game, rename it,
 * delete it only once asked twice, and begin another.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { GamesPanel } from '../GamesPanel';
import { SavedGame } from '../../../party/utils/Games';
import { createParty } from '../../../party/types/Party';
import { makeCharacter } from '../../../../test/characterFactory';

const game = (name: string, id: string, day: number, where: string): SavedGame => {
    const wren = makeCharacter({ id: `${id}_hero`, name: `${name}'s hero` });
    return {
        party: { ...createParty({ name, memberIds: [wren.id] }), id },
        session: null,
        world: null,
        members: [wren],
        day,
        where,
        lastPlayed: new Date(2026, 10, 13)
    };
};

const setUp = () => {
    const handlers = { onSwitch: jest.fn(), onDelete: jest.fn(), onRename: jest.fn(), onNew: jest.fn(), onClose: jest.fn() };
    render(
        <GamesPanel
            games={[game("Wren's Journey", 'p1', 12, 'Hills Camp'), game('Second Wind', 'p2', 0, 'Bleakwell')]}
            currentPartyId="p1"
            {...handlers}
        />
    );
    const card = (name: string) => screen.getByRole('button', { name }).closest('li') as HTMLElement;
    return { handlers, card };
};

describe('the Games panel', () => {
    it('lists every game with its day, place and people, and opens one or reloads the current', () => {
        const { handlers, card } = setUp();
        expect(within(card("Wren's Journey")).getByText(/Day 12 · Hills Camp/)).toBeTruthy();
        expect(within(card('Second Wind')).getByText('Bleakwell')).toBeTruthy();
        fireEvent.click(within(card("Wren's Journey")).getByRole('button', { name: 'Reload' }));
        expect(handlers.onSwitch).toHaveBeenLastCalledWith('p1');
        fireEvent.click(within(card('Second Wind')).getByRole('button', { name: 'Open' }));
        expect(handlers.onSwitch).toHaveBeenLastCalledWith('p2');
    });

    it('renames a game through its form', () => {
        const { handlers } = setUp();
        fireEvent.click(screen.getByRole('button', { name: 'Second Wind' }));
        const input = screen.getByLabelText('Name this game') as HTMLInputElement;
        expect(input.value).toBe('Second Wind');
        fireEvent.change(input, { target: { value: 'Third Time' } });
        fireEvent.submit(input.closest('form')!);
        expect(handlers.onRename).toHaveBeenCalledWith('p2', 'Third Time');
        expect(screen.queryByLabelText('Name this game')).toBeNull();
    });

    it('deletes a game only when asked twice, and keeps it when told to', () => {
        const { handlers, card } = setUp();
        fireEvent.click(within(card('Second Wind')).getByRole('button', { name: 'Delete' }));
        expect(handlers.onDelete).not.toHaveBeenCalled();
        fireEvent.click(within(card('Second Wind')).getByRole('button', { name: 'Keep it' }));
        expect(within(card('Second Wind')).getByRole('button', { name: 'Delete' })).toBeTruthy();
        fireEvent.click(within(card('Second Wind')).getByRole('button', { name: 'Delete' }));
        fireEvent.click(within(card('Second Wind')).getByRole('button', { name: 'Delete for good' }));
        expect(handlers.onDelete).toHaveBeenCalledWith('p2');
    });

    it('begins another journey, and closes', () => {
        const { handlers } = setUp();
        fireEvent.click(screen.getByRole('button', { name: 'Begin another journey' }));
        expect(handlers.onNew).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(handlers.onClose).toHaveBeenCalled();
    });
});
