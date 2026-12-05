/**
 * Escaping a random encounter: the button, its chance, and what a try costs.
 *
 * Rendered on a small wilderness map with a foe beside the party, which starts the fight on
 * its own (an ambush starts with the ambush — see `usePlaySession`).
 */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { PlayView } from '../PlayView';
import { GameSession, createGameSession } from '../../types/GameSession';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { Character } from '../../../character-builder/types/Character';
import { makeCharacter } from '../../../../test/characterFactory';

const clearing = (): Room => ({
    id: 'wild', name: 'Clearing', description: '', dimensions: { width: 12, height: 9 },
    cells: Array.from({ length: 9 }, () =>
        Array.from({ length: 12 }, (): RoomCell => ({ type: 'floor', walkable: true }))),
    createdAt: new Date(), updatedAt: new Date(), tags: ['wilderness'], difficulty: 1
});

const ambush = (): { session: GameSession; charactersById: Map<string, Character> } => {
    /* Quick enough to act before the foe, so the party has the first turn whatever the dice. */
    const hero = makeCharacter({ id: 'hero', name: 'Wren', attributes: { dexterity: 60 } });
    const foe = { ...makeCharacter({ id: 'foe', name: 'Bandit', attributes: { dexterity: 0 } }), controlType: 'monster' } as Character;
    const map: MapInstance = {
        id: 'encounter_map', locationId: 'wilderness', name: 'Clearing', level: 0, seed: 1,
        rooms: [{ instanceId: 'r', roomTemplateId: 'wild', origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [
            { id: 'e_hero', characterId: 'hero', position: { x: 5, y: 4 }, roomInstanceId: 'r', faction: 'party' },
            { id: 'e_foe', characterId: 'foe', position: { x: 6, y: 4 }, roomInstanceId: 'r', faction: 'hostile' }
        ]
    };
    return {
        session: {
            ...createGameSession({ partyId: 'p', seed: 3, worldId: 'w', worldPosition: { x: 0, y: 0 } }),
            mapInstances: [map],
            currentMapInstanceId: map.id,
            currentLocationId: '__encounter__'
        },
        charactersById: new Map([['hero', hero], ['foe', foe]])
    };
};

const renderAmbush = (escape?: { chance: number; onEscaped: () => void }, onLog = jest.fn()) => {
    const { session, charactersById } = ambush();
    render(
        <PlayView
            session={session}
            templates={new Map([['wild', clearing()]])}
            charactersById={charactersById}
            items={[]}
            onSessionChange={jest.fn()}
            onCharacterChange={jest.fn()}
            onLeave={jest.fn()}
            onLog={onLog}
            escape={escape}
        />
    );
};

const escapeButton = () => screen.getByRole('button', { name: /^Escape · / }) as HTMLButtonElement;

/** Let the ambushers' opening turn play out, until it is the party's turn and Escape can be tried. */
const untilOurTurn = (): void => {
    for (let step = 0; step < 40 && escapeButton().disabled; step++) {
        act(() => { jest.advanceTimersByTime(250); });
    }
    expect(escapeButton()).not.toBeDisabled();
};

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('escaping an ambush', () => {
    it('offers Escape in the fight, with the party’s chance on it', () => {
        renderAmbush({ chance: 0.4, onEscaped: jest.fn() });
        expect(escapeButton()).toHaveTextContent('Escape · 40%');
    });

    it('is not offered anywhere it was not passed', () => {
        renderAmbush(undefined);
        expect(screen.queryByRole('button', { name: /^Escape · / })).not.toBeInTheDocument();
    });

    it('is refused, and says so, when there is no chance at all', () => {
        jest.useFakeTimers();
        renderAmbush({ chance: 0, onEscaped: jest.fn() });
        for (let step = 0; step < 40; step++) act(() => { jest.advanceTimersByTime(250); });
        expect(escapeButton()).toBeDisabled();
        expect(escapeButton()).toHaveAttribute('title', expect.stringMatching(/no getting away/));
    });

    it('takes the party back to the road when it works', () => {
        jest.useFakeTimers();
        const onEscaped = jest.fn();
        renderAmbush({ chance: 0.75, onEscaped });
        untilOurTurn();
        jest.spyOn(Math, 'random').mockReturnValue(0);

        fireEvent.click(escapeButton());
        expect(onEscaped).toHaveBeenCalledTimes(1);
    });

    /** A miss costs the turn and the round: it cannot be tried again until the next one. */
    it('costs the turn when it fails, and cannot be tried again that round', () => {
        jest.useFakeTimers();
        const onEscaped = jest.fn();
        const onLog = jest.fn();
        renderAmbush({ chance: 0.25, onEscaped }, onLog);
        untilOurTurn();
        jest.spyOn(Math, 'random').mockReturnValue(0.99);

        fireEvent.click(escapeButton());

        expect(onEscaped).not.toHaveBeenCalled();
        const said = onLog.mock.calls.flatMap(call => call[0] as Array<{ text: string }>).map(line => line.text);
        expect(said.some(text => /they cut you off/.test(text))).toBe(true);
        /* Straight after: the round it was tried in, and the turn handed on — before the foe has gone. */
        expect(escapeButton()).toBeDisabled();
    });
});
