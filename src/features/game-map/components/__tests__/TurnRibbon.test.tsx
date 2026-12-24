/**
 * The turn strip: who acts, in what order, and the party's way of choosing who goes next.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { TurnRibbon } from '../TurnRibbon';
import { TurnState } from '../../utils/TurnManager';
import { MapEntity } from '../../../world/types/World';
import { makeCharacter } from '../../../../test/characterFactory';

const hero = makeCharacter({ id: 'hero', name: 'Aldric' });
const mage = makeCharacter({ id: 'mage', name: 'Mira' });
const goblin = makeCharacter({ id: 'gob', name: 'Goblin' });
const lurker = makeCharacter({ id: 'lurk', name: 'Lurker' });

const entities: MapEntity[] = [
    { id: 'e_hero', characterId: 'hero', position: { x: 1, y: 1 }, roomInstanceId: 'r', faction: 'party' },
    { id: 'e_mage', characterId: 'mage', position: { x: 2, y: 1 }, roomInstanceId: 'r', faction: 'party' },
    { id: 'e_gob', characterId: 'gob', position: { x: 5, y: 1 }, roomInstanceId: 'r', faction: 'hostile' },
    { id: 'e_lurk', characterId: 'lurk', position: { x: 9, y: 1 }, roomInstanceId: 'r', faction: 'hostile' }
];

const state = {
    order: entities.map(one => ({
        entityId: one.id, characterId: one.characterId, faction: one.faction, initiative: 10
    })),
    activeIndex: 0,
    round: 2,
    movementRemaining: 6,
    actionAvailable: true
} as unknown as TurnState;

const draw = (onSelect = jest.fn(), onToggleAuto = jest.fn()) => {
    render(
        <TurnRibbon
            turnState={state}
            entities={entities}
            charactersById={new Map([['hero', hero], ['mage', mage], ['gob', goblin], ['lurk', lurker]])}
            visibleIds={new Set(['e_gob'])}
            hoveredId={null}
            onHover={jest.fn()}
            onSelect={onSelect}
            onToggleAuto={onToggleAuto}
        />
    );
    return { onSelect, onToggleAuto };
};

describe('the turn strip', () => {
    it('shows the round and both sides, saying whose turn it is', () => {
        draw();
        expect(screen.getByText('Round 2')).toBeInTheDocument();
        expect(screen.getByText('Your turn')).toBeInTheDocument();
        expect(screen.getByText('Them')).toBeInTheDocument();
    });

    it('lets the player choose who on their side acts next', () => {
        const { onSelect } = draw();
        fireEvent.click(screen.getByRole('button', { name: 'Mira' }));
        expect(onSelect).toHaveBeenCalledWith('e_mage');
    });

    it('names an enemy in sight, and only hints at one out of it', () => {
        draw();
        expect(screen.getByRole('button', { name: 'Goblin' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Something out of sight' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Lurker' })).toBeNull();
    });

    it('offers a companion, not the leader, the choice to fight alone', () => {
        const { onToggleAuto } = draw();
        const toggles = screen.getAllByRole('button', { name: /Orders|Auto/ });
        expect(toggles).toHaveLength(1);
        fireEvent.click(toggles[0]);
        expect(onToggleAuto).toHaveBeenCalledWith('mage');
    });
});
