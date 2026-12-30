/**
 * The way into a game: the title page, what it offers, and the log a game is opened with.
 *
 * Driven through `GameMap` with the stores mocked, as `GameMap.test.tsx` does.
 */

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeCharacter } from '../../../test/characterFactory';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { EnhancedItemStorage } from '../../items/utils/EnhancedItemStorage';
import { createSoloParty } from '../../party/types/Party';
import { PartyStorage } from '../../party/utils/PartyStorage';
import { createWorld } from '../../world/utils/ChunkGeneration';
import { WorldStorage } from '../../world/utils/WorldStorage';
import { buildStarterSession } from '../data/StarterMaps';
import { GameMap } from '../GameMap';
import { SessionStorage } from '../utils/SessionStorage';

jest.mock('../../character-builder/utils/CharacterStorage');
jest.mock('../../items/utils/EnhancedItemStorage');
jest.mock('../../party/utils/PartyStorage');
jest.mock('../../world/utils/WorldStorage');
jest.mock('../utils/SessionStorage');

const hero = makeCharacter({ name: 'Aldric' });

const run = (more: object = {}) => {
    const party = createSoloParty(hero.id, "Aldric's Journey");
    const world = createWorld({ seed: 'test-world' });
    const session = {
        ...buildStarterSession({ partyId: party.id, seed: 42, memberIds: party.memberIds, worldId: world.id, worldPosition: world.origin }),
        currentLocationId: null, currentLocation: null, prologueRead: true, ...more
    };
    jest.mocked(PartyStorage).getAllParties.mockResolvedValue([party]);
    jest.mocked(SessionStorage).getSessionForParty.mockResolvedValue(session);
    jest.mocked(WorldStorage).getWorldById.mockResolvedValue(world);
    return { party, session };
};

beforeEach(() => {
    jest.mocked(EnhancedItemStorage).loadItemsWithValidation.mockResolvedValue([]);
    jest.mocked(CharacterStorage).getAllCharacters.mockResolvedValue([hero]);
    jest.mocked(PartyStorage).getAllParties.mockResolvedValue([]);
    jest.mocked(PartyStorage).saveParty.mockResolvedValue(undefined);
    jest.mocked(SessionStorage).getSessionForParty.mockResolvedValue(null);
    jest.mocked(SessionStorage).saveSession.mockReset().mockResolvedValue(undefined);
    jest.mocked(WorldStorage).getWorldById.mockResolvedValue(null);
    jest.mocked(WorldStorage).saveWorld.mockResolvedValue(undefined);
});

describe('the title page', () => {
    it('offers a new player a new game, and nothing to go on with', async () => {
        render(<GameMap startAtTitle />);
        await userEvent.click(await screen.findByRole('button', { name: /New game/ }));
        expect(await screen.findByText('Begin a new journey')).toBeInTheDocument();
    });

    it('lets a returning player go on where they were', async () => {
        run();
        render(<GameMap startAtTitle />);
        const go = await screen.findByRole('button', { name: /Continue/ });
        expect(go).toHaveTextContent("Aldric's Journey");
        expect(screen.queryByLabelText('Overworld map')).not.toBeInTheDocument();
        await userEvent.click(go);
        expect(await screen.findByLabelText('Overworld map')).toBeInTheDocument();
    });

    it('offers no way on into a run that has ended, there or on the page where one begins', async () => {
        run({ ended: true });
        jest.mocked(CharacterStorage).getAllCharacters.mockResolvedValue([hero, { ...hero, id: 'una', name: 'Una' }]);
        render(<GameMap startAtTitle />);
        await userEvent.click(await screen.findByRole('button', { name: /New game/ }));
        expect(screen.queryByRole('button', { name: /Continue/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Back to Aldric/ })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Back to the title page' })).toBeInTheDocument();
    });
});

describe('the log of a game that is opened', () => {
    const lines = () => [...document.querySelectorAll('.log-list li')].map(line => line.textContent);

    it('has the lines the save kept, and keeps new ones with the save', async () => {
        const { session } = run({ log: [{ id: 'log_5', text: 'The road is clear.', tone: 'success' }] });
        const { unmount } = render(<GameMap />);
        await screen.findByLabelText('Overworld map');
        expect(lines()).toEqual(['The road is clear.']);

        await userEvent.click(await screen.findByRole('button', { name: /Make camp/ }));
        await waitFor(() => expect(lines().length).toBeGreaterThan(1));
        await act(async () => unmount());
        const saved = jest.mocked(SessionStorage).saveSession.mock.calls.slice(-1)[0][0];
        expect(saved.partyId).toBe(session.partyId);
        expect(saved.log?.[0].text).toBe('The road is clear.');
        expect(saved.log!.length).toBeGreaterThan(1);
        expect(saved.log!.length).toBeLessThanOrEqual(40);
    });
});
