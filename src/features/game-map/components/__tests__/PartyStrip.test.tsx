/**
 * The portraits down the left edge of the map, which replaced the party sidebar.
 *
 * A face and a health bar each; the full card on hover; the sheet on click.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { PartyStrip } from '../PartyStrip';
import { makeCharacter } from '../../../../test/characterFactory';

const ada = () => makeCharacter({ id: 'ada', name: 'Ada' });
const bram = () => makeCharacter({ id: 'bram', name: 'Bram' });

describe('PartyStrip', () => {
    it('draws one portrait per member, each a way into their sheet', () => {
        const onOpenMember = jest.fn();
        render(<PartyStrip members={[ada(), bram()]} items={[]} onOpenMember={onOpenMember} />);

        fireEvent.click(screen.getByRole('button', { name: "Open Bram's sheet" }));
        expect(onOpenMember).toHaveBeenCalledWith(expect.objectContaining({ id: 'bram' }));
        expect(screen.getByRole('button', { name: "Open Ada's sheet" })).toBeInTheDocument();
    });

    it('keeps the card out of the way until the portrait is hovered', () => {
        render(<PartyStrip members={[ada()]} items={[]} onOpenMember={jest.fn()} />);
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

        fireEvent.mouseEnter(screen.getByRole('button', { name: "Open Ada's sheet" }).parentElement!);
        expect(screen.getByRole('tooltip')).toHaveTextContent('Ada');
        expect(screen.getByRole('tooltip')).toHaveTextContent(/HP/);

        fireEvent.mouseLeave(screen.getByRole('button', { name: "Open Ada's sheet" }).parentElement!);
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('shows the card on keyboard focus as well', () => {
        render(<PartyStrip members={[ada()]} items={[]} onOpenMember={jest.fn()} />);
        fireEvent.focus(screen.getByRole('button', { name: "Open Ada's sheet" }));

        expect(screen.getByRole('tooltip')).toHaveTextContent('Ada');
    });

    it('carries the marching-order arrows on the card', () => {
        const onMove = jest.fn();
        render(<PartyStrip members={[ada(), bram()]} items={[]} onOpenMember={jest.fn()} onMove={onMove} />);

        fireEvent.mouseEnter(screen.getByRole('button', { name: "Open Bram's sheet" }).parentElement!);
        fireEvent.click(screen.getByRole('button', { name: 'Move Bram forward' }));

        expect(onMove).toHaveBeenCalledWith('bram', -1);
    });

    it('fills the health bar to the share of health left', () => {
        const hurt = makeCharacter({ id: 'hurt', name: 'Hurt' });
        hurt.maxHealth = 20;
        hurt.currentHealth = 5;
        const { container } = render(<PartyStrip members={[hurt]} items={[]} onOpenMember={jest.fn()} />);

        expect(container.querySelector<HTMLElement>('.health-fill')!.style.width).toBe('25%');
        expect(container.querySelector('.party-portrait')).toHaveClass('critical');
    });
});

describe('a level to spend', () => {
    /** A dot on the portrait, so nobody has to open every sheet to find a waiting level. */
    it('marks a member with attribute points to spend', () => {
        const levelled = { ...ada(), availableAttributePoints: 1 };
        const { container } = render(
            <PartyStrip members={[levelled, bram()]} items={[]} onOpenMember={jest.fn()} />);

        expect(container.querySelectorAll('.party-portrait-levelup')).toHaveLength(1);
        expect(screen.getByRole('button', { name: "Open Ada's sheet — a level to spend" })).toBeInTheDocument();
    });

    it('marks a level earned but not yet taken', () => {
        const earned = { ...bram(), experience: 5000, level: 1 };
        const { container } = render(<PartyStrip members={[earned]} items={[]} onOpenMember={jest.fn()} />);
        expect(container.querySelector('.party-portrait-levelup')).not.toBeNull();
    });

    it('marks nobody with nothing waiting', () => {
        const { container } = render(<PartyStrip members={[ada(), bram()]} items={[]} onOpenMember={jest.fn()} />);
        expect(container.querySelector('.party-portrait-levelup')).toBeNull();
    });

    /* A cleric won his first fight and died of poison seconds later: only the log had said a word of it. */
    it('shows what is wrong with them as signs on the face, what takes health first, each with its words', () => {
        const ill = ada();
        ill.conditions = [
            { id: 'blessed', name: 'Blessed', rounds: 3 }, { id: 'slowed', name: 'Slowed', rounds: 2 },
            { id: 'poisoned', name: 'Poisoned', rounds: 4 }, { id: 'burning', name: 'Burning', rounds: 1 }
        ];
        const { container } = render(<PartyStrip members={[ill, bram()]} items={[]} onOpenMember={jest.fn()} />);

        const signs = [...container.querySelectorAll('.condition-sign')];
        expect(signs).toHaveLength(3); // two, and how many more: nobody else has any
        expect(signs.map(one => one.classList.contains('hurts'))).toEqual([true, true, false]);
        expect(signs[0]).toHaveAttribute('title', expect.stringMatching(/^Poisoned: .*1d3 health each round.*4 rounds more.*antidote/));
        expect(signs[1]).toHaveAttribute('title', expect.stringMatching(/1 round more/));
        expect(signs[2]).toHaveTextContent('+2');
        expect(screen.getByRole('button', { name: /Ada's sheet — blessed, slowed, poisoned, burning/ })).toBeInTheDocument();
    });
});
