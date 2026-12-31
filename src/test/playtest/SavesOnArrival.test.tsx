/**
 * What the play view saves in the moment a run is drawn, and what the page around it saves right after.
 *
 * A job sent the party into a dungeon for four Kikimoras. On arrival the view put them on the floor and
 * wrote down that it had, and the log said so. Then the hook around it took the run as drawn for the
 * newest one, and the next save began from there: no Kikimora, no record, and a job without an end.
 */

import { shelf, resetShelf } from './Storage';

jest.mock('../../features/character-builder/utils/CharacterStorage', () => {
    const actual = jest.requireActual('../../features/character-builder/utils/CharacterStorage');
    const mem = jest.requireActual('./Storage');
    return {
        CharacterStorage: {
            ...mem.characterShelf,
            createBaseCharacter: actual.CharacterStorage.createBaseCharacter.bind(actual.CharacterStorage)
        }
    };
});
jest.mock('../../features/party/utils/PartyStorage', () => ({
    PartyStorage: jest.requireActual('./Storage').partyShelf
}));
jest.mock('../../features/game-map/utils/SessionStorage', () => ({
    SessionStorage: jest.requireActual('./Storage').sessionShelf
}));
jest.mock('../../features/world/utils/WorldStorage', () => ({
    WorldStorage: jest.requireActual('./Storage').worldShelf
}));
jest.mock('../../features/items/utils/EnhancedItemStorage', () => ({
    EnhancedItemStorage: jest.requireActual('./Storage').itemShelf
}));
jest.mock('../../features/bases/utils/BaseStorage', () => ({
    BaseStorage: jest.requireActual('./Storage').baseShelf
}));

import { useEffect, useRef } from 'react';
import { render, waitFor } from '@testing-library/react';
import { wholeCatalogue } from './Harness';
import { useGameSession } from '../../features/game-map/hooks/useGameSession';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createSoloParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';

jest.setTimeout(60_000);

type Game = ReturnType<typeof useGameSession>;

/** Saves in its first effect, as the play view does for a job's quarry. */
const View = ({ game }: { game: Game }) => {
    const done = useRef(false);
    useEffect(() => {
        if (!game.session || done.current) return;
        done.current = true;
        const map = game.session.mapInstances[0];
        const kikimora = { ...map.entities[0], id: 'kikimora', characterId: 'kikimora', faction: 'hostile' as const };
        game.recordBossPlaced('quarry');
        void game.saveSession({ ...game.session, mapInstances: [{ ...map, entities: [...map.entities, kikimora] }] }, game.session);
    });
    return null;
};

let game: Game;
/** And saves something of its own from the same copy, after its view. */
const Page = () => {
    game = useGameSession();
    const { session, saveSession } = game;
    const done = useRef(false);
    useEffect(() => {
        if (!session || done.current) return;
        done.current = true;
        void saveSession({ ...session, dayNumber: session.dayNumber + 1 }, session);
    });
    return <View game={game} />;
};

it('keeps what was put on a floor in the moment the party arrived there', async () => {
    const hero = { ...CharacterStorage.createBaseCharacter('Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'), id: 'hero' };
    resetShelf(wholeCatalogue());
    shelf.characters.set(hero.id, hero);
    const party = createSoloParty(hero.id, "Wren's Journey");
    const world = createWorld({ seed: 20260930 });
    const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: { x: 0, y: 0 } });
    shelf.parties.set(party.id, party);
    shelf.worlds.set(world.id, world);
    shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true });

    render(<Page />);
    await waitFor(() => expect(game.session?.dayNumber).toBe((start.dayNumber ?? 0) + 1), { timeout: 10_000 });
    expect(game.session!.bossesPlaced).toEqual(['quarry']);
    expect(game.session!.mapInstances[0].entities.map(one => one.id)).toContain('kikimora');
});
