import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameMap } from '../GameMap';
import { CAPTURED_LOCATION_ID, ENCOUNTER_LOCATION_ID } from '../hooks/useGameSession';
import { buildPrisonInstance } from '../data/PrisonMaps';
import { buildEncounter } from '../data/WildernessMaps';
import { Biome } from '../../world/types/Biome';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import { PartyStorage } from '../../party/utils/PartyStorage';
import { SessionStorage } from '../utils/SessionStorage';
import { WorldStorage } from '../../world/utils/WorldStorage';
import { EnhancedItemStorage } from '../../items/utils/EnhancedItemStorage';
import { createSoloParty } from '../../party/types/Party';
import { buildStarterSession } from '../data/StarterMaps';
import { createWorld } from '../../world/utils/ChunkGeneration';
import { buildCityInstance } from '../data/CityGeneration';
import { createRng } from '../../../shared/utils/Rng';
import { makeCharacter } from '../../../test/characterFactory';
import { allBuiltIns } from '../data/town/BuiltInElements';
import { BUILT_IN_DUNGEON_ELEMENTS } from '../data/dungeon/BuiltInDungeonElements';
import { ALL_ITEMS } from '../../items/data';
import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { BUILT_IN_CONDITIONS } from '../../magic/data/BuiltInConditions';
import { BUILT_IN_RACES } from '../../character-builder/data/BuiltInRaces';
import { BUILT_IN_VOICES } from '../data/TownVoices';

jest.mock('../../character-builder/utils/CharacterStorage', () => {
    const actual = jest.requireActual('../../character-builder/utils/CharacterStorage');
    return {
        CharacterStorage: {
            getAllCharacters: jest.fn(),
            saveCharacter: jest.fn(),
            // The guild builds its roster through this. Delegating to the real
            // implementation keeps the mock honest: a hire is a genuine Character rather
            // than a stub the panel could never meet in the running game. Bound, because
            // it is a static that calls sibling statics through `this`.
            createBaseCharacter: actual.CharacterStorage.createBaseCharacter
                .bind(actual.CharacterStorage)
        }
    };
});
jest.mock('../../party/utils/PartyStorage', () => ({
    PartyStorage: { getAllParties: jest.fn(), saveParty: jest.fn() }
}));
jest.mock('../utils/SessionStorage', () => ({
    SessionStorage: { getSessionForParty: jest.fn(), saveSession: jest.fn() }
}));
jest.mock('../../world/utils/WorldStorage', () => ({
    WorldStorage: { getWorldById: jest.fn(), saveWorld: jest.fn(), discoverLocation: jest.fn() }
}));
jest.mock('../../items/utils/EnhancedItemStorage', () => ({
    EnhancedItemStorage: { loadItemsWithValidation: jest.fn() }
}));
/* The hall of fame, held in memory: the tally and ranking are real, only the store is not. */
const mockScores: Array<{ id: string }> = [];
jest.mock('../../party/utils/HallOfFame', () => {
    const actual = jest.requireActual('../../party/utils/HallOfFame');
    return {
        ...actual,
        ScoreStorage: {
            getAllScores: jest.fn(async () => actual.rankScores(mockScores)),
            saveScore: jest.fn(async (entry: { id: string }) => {
                const at = mockScores.findIndex(one => one.id === entry.id);
                if (at >= 0) mockScores[at] = entry; else mockScores.push(entry);
            }),
            deleteScore: jest.fn()
        }
    };
});
/*
 * The town generator reads its buildings out of storage now, so loading a
 * game touches it. Mocked like every other store — jsdom has no IndexedDB, and a real one
 * would make these tests depend on what is in a library rather than on what the view does.
 */


const mockCharacters = CharacterStorage as jest.Mocked<typeof CharacterStorage>;
const mockParties = PartyStorage as jest.Mocked<typeof PartyStorage>;
const mockSessions = SessionStorage as jest.Mocked<typeof SessionStorage>;
const mockWorlds = WorldStorage as jest.Mocked<typeof WorldStorage>;
const mockItems = EnhancedItemStorage as jest.Mocked<typeof EnhancedItemStorage>;
/**
 * The catalogue, served as the asset file it now is.
 *
 * The room library used to be mocked at `RoomStorage` and seeded with the shipped designs;
 * it is a file the game fetches now, so the fixture is a `fetch` rather than a mocked class.
 * Serving the built-ins is the same library the old mock ended up with — what changed is the
 * road it arrives by, which is exactly what these tests must not care about.
 */
const servingTheCatalogue = () => {
    (globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
        const name = String(url).split('/').pop() ?? '';

        const of: Record<string, unknown[]> = {
            'rooms.json': [...allBuiltIns(), ...BUILT_IN_DUNGEON_ELEMENTS],
            'items.json': ALL_ITEMS,
            'spells.json': BUILT_IN_SPELLS,
            'conditions.json': BUILT_IN_CONDITIONS,
            'races.json': BUILT_IN_RACES,
            'voices.json': BUILT_IN_VOICES
        };

        return of[name]
            ? { ok: true, status: 200, json: async () => of[name] }
            : { ok: false, status: 404, statusText: 'Not Found' };
    };
};

/** A gaol instance as `recoverFromDefeat` saves it: the instance, and no template with it. */
const gaolInstance = () => buildPrisonInstance({
    rng: createRng(42).derive('gaol'),
    worldPosition: { x: 0, y: 0 }
}).instance;

/** The same for a roadside ambush. */
const ambushInstance = () => buildEncounter({
    biome: Biome.Forest,
    rng: createRng('ambush'),
    memberIds: [],
    worldPosition: { x: 3, y: 4 },
    difficulty: 1
}).instance;

const hero = makeCharacter({ name: 'Aldric' });
const monster = { ...makeCharacter({ name: 'Goblin Ted' }), id: 'mon_1', controlType: 'monster' as const };

/**
 * A run already in progress, out on the road and past the prologue.
 *
 * Both of those have to be said now. A run **begins** in the starter town with the opening
 * story over it, which is what these tests are not about — they are about what the map does
 * once a player is travelling, and a fixture that opened in a town under a story would be
 * testing the first thirty seconds of the game over and over.
 */
const existingRun = () => {
    const party = createSoloParty(hero.id, "Aldric's Journey");
    const world = createWorld({ seed: 'test-world' });
    const started = buildStarterSession({
        partyId: party.id,
        seed: 42,
        memberIds: party.memberIds,
        worldId: world.id,
        worldPosition: world.origin
    });

    const session = {
        ...started,
        currentLocationId: null,
        currentLocation: null,
        prologueRead: true
    };

    return { party, world, session };
};

describe('GameMap', () => {
    beforeEach(() => {
        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        // An empty library: seeding writes the shipped designs, and the generator uses them.
        servingTheCatalogue();
        mockParties.getAllParties.mockResolvedValue([]);
        mockParties.saveParty.mockResolvedValue(undefined);
        mockSessions.getSessionForParty.mockResolvedValue(null);
        mockSessions.saveSession.mockResolvedValue(undefined);
        mockWorlds.getWorldById.mockResolvedValue(null);
        mockWorlds.saveWorld.mockResolvedValue(undefined);
        mockCharacters.getAllCharacters.mockResolvedValue([hero]);
    });

    describe('starting out', () => {
        it('prompts to create a character when none exist', async () => {
            mockCharacters.getAllCharacters.mockResolvedValue([]);
            render(<GameMap />);

            expect(await screen.findByText('No characters yet')).toBeInTheDocument();
        });

        it('offers a new game when a character exists but no party does', async () => {
            render(<GameMap />);
            expect(await screen.findByText('Begin a new journey')).toBeInTheDocument();
            expect(screen.getByText('Aldric')).toBeInTheDocument();
        });

        it('excludes monsters from the playable starting characters', async () => {
            mockCharacters.getAllCharacters.mockResolvedValue([hero, monster]);
            render(<GameMap />);

            await screen.findByText('Begin a new journey');
            expect(screen.queryByText('Goblin Ted')).not.toBeInTheDocument();
        });

        it('cannot set out before choosing a character', async () => {
            render(<GameMap />);
            await screen.findByText('Begin a new journey');
            expect(screen.getByRole('button', { name: /set out/i })).toBeDisabled();
        });

        it('creates a solo party, a world and a run', async () => {
            render(<GameMap />);
            await screen.findByText('Begin a new journey');

            await userEvent.click(screen.getByText('Aldric'));
            await userEvent.click(screen.getByRole('button', { name: /set out/i }));

            await waitFor(() => expect(mockParties.saveParty).toHaveBeenCalled());

            const savedParty = mockParties.saveParty.mock.calls[0][0];
            expect(savedParty.memberIds).toEqual([hero.id]);

            // A run now also needs an unbounded world to travel (ADR-010).
            expect(mockWorlds.saveWorld).toHaveBeenCalled();
            expect(mockSessions.saveSession).toHaveBeenCalled();

            const savedSession = mockSessions.saveSession.mock.calls[0][0];
            expect(savedSession.worldId).toBe(mockWorlds.saveWorld.mock.calls[0][0].id);
            /*
             * A run opens **in the starter town**, on the cobbles the prologue leaves you on.
             *
             * It used to open on the overworld, and the two hand-authored maps below were
             * built by every new game and visited by none of them. Played from a cold start
             * that read as *pick a direction*: no quest, no destination and, in two runs of
             * four, nothing within sixty steps of walking.
             */
            expect(savedSession.currentLocationId).toBe('loc_starter_town');
            expect(savedSession.currentLocation?.name).toBe('Town Square');

            /* And the story has not been told yet, so the run will open with it. */
            expect(savedSession.prologueRead).toBe(false);
            expect(savedSession.onDefeat).toBe('end');
        });

        /** Asked where a game begins, and kept with that game: the settings change it there as before. */
        it('plays the new run under the rule that was chosen for it', async () => {
            render(<GameMap />);
            await screen.findByText('Begin a new journey');

            await userEvent.click(screen.getByText('Aldric'));
            await userEvent.click(screen.getByRole('radio', { name: /Wake in a gaol/ }));
            mockSessions.saveSession.mockClear();
            await userEvent.click(screen.getByRole('button', { name: /set out/i }));

            await waitFor(() => expect(mockSessions.saveSession).toHaveBeenCalled());
            expect(mockSessions.saveSession.mock.calls[0][0].onDefeat).toBe('gaol');
        });
    });

    describe('overworld', () => {
        beforeEach(() => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockSessions.getSessionForParty.mockResolvedValue(session);
            mockWorlds.getWorldById.mockResolvedValue(world);
        });

        it('shows the overworld when the party is travelling', async () => {
            render(<GameMap />);
            expect(await screen.findByLabelText('Overworld map')).toBeInTheDocument();
        });

        it('shows the party on the map', async () => {
            render(<GameMap />);
            await screen.findByLabelText('Overworld map');

            expect(screen.getByRole('list', { name: 'Party' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: "Open Aldric's sheet" })).toBeInTheDocument();
        });

        /* How many chunks are kept, and how far they reach, was for whoever built it. */
        it('says how many places are known, and nothing of how the land is made', async () => {
            render(<GameMap />);
            await screen.findByLabelText('Overworld map');

            expect(screen.getByText(/places? known/)).toBeInTheDocument();
            expect(screen.queryByText(/chunks/)).not.toBeInTheDocument();
        });

        /*
         * The season and the weather are one label, on the date over the map. There were two:
         * this one, and a chip in the title bar saying the season again. And the *World is
         * unbounded* note went with it, asked for.
         */
        it('puts the season and the weather on the date, and says them once', async () => {
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Overworld map');

            const season = container.querySelector('.hud-date .party-season');
            expect(season?.textContent).toMatch(/^\w+ · \w/);
            expect(container.querySelector('.overworld-conditions')).toBeNull();
            expect(screen.queryByText(/unbounded/i)).toBeNull();
        });
    });

    describe('inside a location', () => {
        beforeEach(() => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockSessions.getSessionForParty.mockResolvedValue({
                ...session,
                currentLocationId: 'loc_city_0_0'
            });
            mockWorlds.getWorldById.mockResolvedValue(world);
        });

        it('shows the tactical map instead of the overworld', async () => {
            render(<GameMap />);

            expect(await screen.findByLabelText('Location map')).toBeInTheDocument();
            expect(screen.queryByLabelText('Overworld map')).not.toBeInTheDocument();
        });

        /**
         * The way out is a place now, not a button available anywhere.
         *
         * Leaving used to be possible from any cell, which made the marked red exit purely
         * decorative. The control still sits in the map header so it is always findable —
         * but it only works from the exit tile.
         */
        it('offers a way back out to the overworld', async () => {
            render(<GameMap />);
            await screen.findByLabelText('Location map');

            expect(screen.getByRole('button', { name: /leave/i })).toBeInTheDocument();
        });

        it('says how to leave when the party is not standing on the exit', async () => {
            render(<GameMap />);
            await screen.findByLabelText('Location map');

            const leave = screen.getByRole('button', { name: /leave/i });
            // The starter town square has no marked exit, so leaving stays open there —
            // the party must never be trapped. Either way the control explains itself.
            expect(leave).toHaveAttribute('title');
        });

        /**
         * Regression: a wiped party could press "Leave for the overworld" and carry on
         * playing with everyone at 0 HP.
         */
        /** The gaol is a rule chosen in Settings now; the default ends the run. */
        const underTheGaolRule = () => {
            const { session } = existingRun();
            mockSessions.getSessionForParty.mockResolvedValue({
                ...session,
                currentLocationId: 'loc_city_0_0',
                onDefeat: 'gaol'
            });
        };

        it('blocks the normal exit when the whole party is down', async () => {
            underTheGaolRule();
            const downed = { ...hero, currentHealth: 0 };
            mockCharacters.getAllCharacters.mockResolvedValue([downed]);
            render(<GameMap />);

            await screen.findByLabelText('Location map');

            expect(screen.queryByRole('button', { name: /leave for the overworld/i })).not.toBeInTheDocument();
            expect(screen.getByRole('button', { name: /wake in the gaol/i })).toBeInTheDocument();
            expect(screen.getByRole('alert')).toHaveTextContent(/fallen/i);
        });

        // Under the gaol rule a wipe is capture, not a game over — and never a loss of gear.
        it('promises the party keeps what it carried', async () => {
            underTheGaolRule();
            mockCharacters.getAllCharacters.mockResolvedValue([{ ...hero, currentHealth: 0 }]);
            render(<GameMap />);

            await screen.findByLabelText('Location map');
            expect(screen.getByRole('alert')).toHaveTextContent(/nothing is taken from you/i);
        });

        it('contains no remnants of the old test harness', async () => {
            render(<GameMap />);
            await screen.findByLabelText('Location map');

            expect(screen.queryByText(/test combat/i)).not.toBeInTheDocument();
            expect(screen.queryByText(/defeat monster/i)).not.toBeInTheDocument();
        });
    });

    /**
     * The map is the game, so it holds the stage everywhere.
     *
     * Regression: the guild and quest cards used to render *above* the map inside a town,
     * which pushed the thing being played off the bottom of the screen at exactly the
     * moment there was most to do with it.
     */
    describe('layout', () => {
        const inTown = () => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockWorlds.getWorldById.mockResolvedValue(world);
            mockSessions.getSessionForParty.mockResolvedValue({
                ...session,
                currentLocationId: 'loc_city_0_0',
                currentLocation: {
                    id: 'loc_city_0_0', name: 'Ashford', kind: 'city', seed: 7, difficulty: 1
                }
            });
        };

        /** Open the menu of cards under the minimap. */
        const openCards = () => userEvent.click(screen.getByRole('button', { name: 'Panels' }));

        const onTheRoad = () => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockSessions.getSessionForParty.mockResolvedValue(session);
            mockWorlds.getWorldById.mockResolvedValue(world);
        };

        /** The map has the whole stage, with nothing beside it, in every context. */
        const expectWholeStage = (container: HTMLElement, map: Element) => {
            expect(container.querySelector('.game-sidebar')).not.toBeInTheDocument();
            expect(container.querySelector('.game-stage')!.contains(map)).toBe(true);
        };

        it('gives the map the whole stage on the overworld', async () => {
            onTheRoad();
            const { container } = render(<GameMap />);
            expectWholeStage(container, await screen.findByLabelText('Overworld map'));
        });

        it('gives the map the whole stage in a town too', async () => {
            inTown();
            const { container } = render(<GameMap />);
            expectWholeStage(container, await screen.findByLabelText('Location map'));
        });

        it('lays the party over the top-left corner of the map', async () => {
            inTown();
            const { container } = render(<GameMap />);
            const map = await screen.findByLabelText('Location map');

            const party = container.querySelector('.party-strip')!;
            expect(container.querySelector('.hud-top-left')!.contains(party)).toBe(true);
            expect(map.contains(party)).toBe(true);
        });

        it('puts the date in the top-left corner of the map', async () => {
            inTown();
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Location map');

            expect(container.querySelector('.hud-top-left .party-date')).toBeInTheDocument();
        });

        it('puts the games menu at the start of the title bar and help at its end', async () => {
            inTown();
            const onOpenHelp = jest.fn();
            const { container } = render(<GameMap onOpenHelp={onOpenHelp} />);
            await screen.findByLabelText('Location map');

            const bar = container.querySelector('.play-header')!;
            const games = screen.getByRole('button', { name: 'Games' });
            const help = screen.getByRole('button', { name: 'Help' });
            expect(bar.firstElementChild!.contains(games)).toBe(true);
            expect(bar.lastElementChild!.contains(help)).toBe(true);

            await userEvent.click(help);
            expect(onOpenHelp).toHaveBeenCalled();

            await userEvent.click(games);
            expect(screen.getByRole('menuitem', { name: /switch games/i })).toBeInTheDocument();
            expect(screen.getByRole('menuitem', { name: /new game/i })).toBeInTheDocument();
        });

        it('hides and shows the minimap from the title bar', async () => {
            onTheRoad();
            window.localStorage.removeItem('adventures.minimap.shown');

            render(<GameMap />);
            await screen.findByLabelText('Overworld map');
            expect(screen.getByRole('img', { name: /minimap/i })).toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: /hide the minimap/i }));
            expect(screen.queryByRole('img', { name: /minimap/i })).not.toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: /show the minimap/i }));
            expect(screen.getByRole('img', { name: /minimap/i })).toBeInTheDocument();
        });

        it('puts the map readout in its lower-right corner', async () => {
            onTheRoad();
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Overworld map');

            expect(container.querySelector('.hud-bottom-right')).toHaveTextContent(/places? known/);
        });

        it('puts the actions in the lower-left corner of the map', async () => {
            inTown();
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Location map');

            const actions = await screen.findByLabelText('Actions');
            expect(container.querySelector('.hud-bottom-left')!.contains(actions)).toBe(true);
        });

        /*
         * The guild and the forge stopped being tabs.
         *
         * Both were sidebar panels reachable from anywhere in the world, including the middle
         * of a field — so the guild was a screen rather than a building and the guildmaster
         * standing in front of you had nothing to do with it. They are in the conversation
         * with whoever runs them now.
         */
        it('has no guild or forge tab anywhere', async () => {
            inTown();
            render(<GameMap />);
            await screen.findByLabelText('Location map');

            await openCards();
            expect(screen.queryByRole('menuitem', { name: /guild/i })).not.toBeInTheDocument();
            expect(screen.queryByRole('menuitem', { name: /forge/i })).not.toBeInTheDocument();
        });

        it('flies the quest log out from under the minimap', async () => {
            inTown();
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Location map');

            await openCards();
            await userEvent.click(screen.getByRole('menuitem', { name: /work/i }));

            const quests = container.querySelector('.quest-panel');
            expect(quests).toBeInTheDocument();
            expect(container.querySelector('.hud-top-right .panel-flyout')!.contains(quests)).toBe(true);
        });

        it('offers the work log and travel in a town', async () => {
            inTown();
            render(<GameMap />);
            await screen.findByLabelText('Location map');

            await openCards();
            expect(screen.getByRole('menuitem', { name: /work/i })).toBeInTheDocument();
            expect(screen.getByRole('menuitem', { name: /travel/i })).toBeInTheDocument();
        });

        it('offers no guild out on the road either', async () => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockSessions.getSessionForParty.mockResolvedValue(session);
            mockWorlds.getWorldById.mockResolvedValue(world);

            render(<GameMap />);
            await screen.findByLabelText('Overworld map');

            await openCards();
            expect(screen.queryByRole('menuitem', { name: /guild/i })).not.toBeInTheDocument();
            expect(screen.getByRole('menuitem', { name: /travel/i })).toBeInTheDocument();
        });

        it('explains fast travel before anywhere has been discovered', async () => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockSessions.getSessionForParty.mockResolvedValue(session);
            /* A new world knows the town it starts beside now; this is a save from before that. */
            mockWorlds.getWorldById.mockResolvedValue({ ...world, discoveredLocationIds: [] });

            render(<GameMap />);
            await screen.findByLabelText('Overworld map');
            await openCards();
            await userEvent.click(screen.getByRole('menuitem', { name: /travel/i }));

            expect(screen.getByText(/nowhere to return to yet/i)).toBeInTheDocument();
        });
    });

    /**
     * Regression: entering a town after a page reload drew a black rectangle.
     *
     * A generated map is two halves in two places — the `MapInstance` is saved with the
     * session, the `Room` template was only ever in React state. After a reload the
     * instance came back and the template did not, `buildMapGrid` drops a room whose
     * template is missing, and every cell resolved to void.
     */
    describe('generated maps after a reload', () => {
        const townLocation = {
            id: 'loc_city_0_0', name: 'Elmsgate', kind: 'city', seed: 991, difficulty: 1
        };

        /** A session saved on an earlier visit: the instance persisted, the template did not. */
        const savedInsideTown = () => {
            const { party, world, session } = existingRun();
            mockParties.getAllParties.mockResolvedValue([party]);
            mockWorlds.getWorldById.mockResolvedValue(world);
            mockSessions.getSessionForParty.mockResolvedValue({
                ...session,
                currentLocationId: townLocation.id,
                currentLocation: townLocation,
                currentMapInstanceId: `city_${townLocation.id}`,
                mapInstances: [
                    ...session.mapInstances,
                    {
                        id: `city_${townLocation.id}`,
                        locationId: townLocation.id,
                        name: townLocation.name,
                        level: 0,
                        seed: townLocation.seed,
                        rooms: [{
                            // The id the city generator produces for this seed.
                            instanceId: `city_${townLocation.id}_r0`,
                            roomTemplateId: buildCityInstance({
                                rng: createRng(townLocation.seed).derive('city'),
                                locationId: townLocation.id,
                                name: townLocation.name
                            }).room.id,
                            origin: { x: 0, y: 0 },
                            exploredCells: [],
                            consumedPlacements: []
                        }],
                        connections: [],
                        entities: []
                    }
                ]
            });
        };

        /**
         * Mostly town, rather than a field of nothing.
         *
         * This used to demand *zero* void cells, because a void cell could only mean "the
         * template is missing" — the failure this whole section is about. Void is legitimate
         * now: the ground outside a settlement is nothing rather than an acre of solid rock,
         * and the party arrives at the gate, so some of it is on screen. The assertion that
         * still catches the original bug is that the view is not *all* void, since a missing
         * template collapses the map to a single void tile.
         */
        it('draws the town rather than a field of void', async () => {
            savedInsideTown();
            const { container } = render(<GameMap />);
            await screen.findByLabelText('Location map');

            const cells = container.querySelectorAll('.dungeon-cell');
            const empty = container.querySelectorAll('.dungeon-cell.void');

            expect(cells.length).toBeGreaterThan(1);
            expect(empty.length).toBeLessThan(cells.length / 2);
        });

        it('names the map it restored', async () => {
            savedInsideTown();
            render(<GameMap />);

            expect(await screen.findByLabelText(/^Map: /)).toBeInTheDocument();
        });

        /**
         * The same gap, on the two maps that are not locations.
         *
         * Restoring templates worked from `currentLocation`, which covers a town and a
         * dungeon and nothing else. The gaol the party wakes in after a wipe is not a
         * location — `recoverFromDefeat` sets `currentLocation: null` outright — and neither
         * is a roadside ambush. Both drew as a single black tile once anything rebuilt state
         * from storage. Losing a fight and then losing the escape map is exactly the
         * hard-fail the charter rules out.
         */
        describe('maps that are not locations', () => {
            const savedIn = (instance: ReturnType<typeof gaolInstance>, locationId: string) => {
                const { party, world, session } = existingRun();
                mockParties.getAllParties.mockResolvedValue([party]);
                mockWorlds.getWorldById.mockResolvedValue(world);
                mockSessions.getSessionForParty.mockResolvedValue({
                    ...session,
                    currentLocationId: locationId,
                    currentLocation: null,
                    currentMapInstanceId: instance.id,
                    mapInstances: [...session.mapInstances, instance]
                });
            };

            it('draws the gaol rather than a field of void', async () => {
                const instance = gaolInstance();
                savedIn(instance, CAPTURED_LOCATION_ID);
                const { container } = render(<GameMap />);
                await screen.findByLabelText('Location map');

                expect(container.querySelectorAll('.dungeon-cell').length).toBeGreaterThan(1);
                /* Drawn, not a field of void — past the map's edge is void now, so ask for map. */
                expect(container.querySelectorAll('.dungeon-cell:not(.void)').length).toBeGreaterThan(0);

                /*
                 * By the name of **whichever** gaol this capture built. There are three of
                 * them now, picked by seed, and pinning the string here would make the test
                 * a statement about the seed rather than about the reload — which is the
                 * thing it is actually for.
                 */
                expect(screen.getByLabelText(`Map: ${instance.name}`)).toBeInTheDocument();
            });

            it('draws the ambush rather than a field of void', async () => {
                savedIn(ambushInstance(), ENCOUNTER_LOCATION_ID);
                const { container } = render(<GameMap />);
                await screen.findByLabelText('Location map');

                expect(container.querySelectorAll('.dungeon-cell').length).toBeGreaterThan(1);
                /* Drawn, not a field of void — past the map's edge is void now, so ask for map. */
                expect(container.querySelectorAll('.dungeon-cell:not(.void)').length).toBeGreaterThan(0);
            });
        });
    });

    it('surfaces load failures instead of hanging', async () => {
        mockCharacters.getAllCharacters.mockRejectedValue(new Error('storage down'));
        render(<GameMap />);

        expect(await screen.findByRole('alert')).toHaveTextContent(/could not load/i);
    });
});

/**
 * Falling down, and being able to get up again — under the `'gaol'` rule, which a player
 * chooses in Settings. (The default ends the run; see `when the journey ends` below.)
 *
 * ADR-009 is soft-setback death: a wipe is capture, the gear is kept, and the party escapes.
 * The one thing it must never produce is a screen with nothing on it that does anything.
 *
 * It produced exactly that. The defeat bar read `partyDefeated && !captured ? button :
 * status`, which is exhaustive over the wrong pair — **falling while already in the gaol**
 * is `partyDefeated && captured` and landed in the `status` branch, which has no control on
 * it, while the map's own way out is withheld from a defeated party. Everyone at nought
 * health, in a cell, and no button anywhere. Reported as *dying in the gaol puts the game in
 * a non-playable state*.
 */
describe('when the party is put down', () => {
    const downed = () => {
        const flat = { ...makeCharacter({ name: 'Aldric' }), id: hero.id, currentHealth: 0 };
        return flat;
    };

    const inState = async (options: { captured: boolean }) => {
        const { party, world, session } = existingRun();

        mockCharacters.getAllCharacters.mockResolvedValue([downed()]);
        mockParties.getAllParties.mockResolvedValue([party]);
        mockWorlds.getWorldById.mockResolvedValue(world);
        mockSessions.getSessionForParty.mockResolvedValue({
            ...session,
            onDefeat: 'gaol',
            captured: options.captured,
            /*
             * A party falls **inside a location**, so both states are set up in one: the
             * gaol when they are already captured, and the roadside ambush when they are
             * not. The defeat bar only exists in the location view, which is correct — the
             * overworld has nothing to be put down by.
             */
            currentLocationId: options.captured ? CAPTURED_LOCATION_ID : ENCOUNTER_LOCATION_ID,
            currentLocation: null,
            mapInstances: [
                ...session.mapInstances,
                options.captured ? gaolInstance() : ambushInstance()
            ],
            currentMapInstanceId: options.captured ? gaolInstance().id : ambushInstance().id
        });

        render(<GameMap />);
        await screen.findByRole('alert');
    };

    it('offers a way on from the first fall', async () => {
        await inState({ captured: false });

        expect(screen.getByRole('button', { name: /Wake in the gaol/ })).toBeInTheDocument();
    });

    /**
     * The state that had nothing in it. Whatever the wording, there has to be **a control**:
     * a party cannot be left at nought health with no move to make.
     */
    it('offers a way on from a fall inside the gaol as well', async () => {
        await inState({ captured: true });

        const bar = screen.getByRole('alert');
        expect(within(bar).getAllByRole('button').length).toBeGreaterThan(0);
    });

    it('says it is the second time rather than repeating the first', async () => {
        await inState({ captured: true });

        expect(screen.getByRole('alert')).toHaveTextContent(/again/i);
    });

    /** And it still costs nothing that was earned, which is the whole of the charter line. */
    it('promises the gear is kept, either time', async () => {
        await inState({ captured: true });

        expect(screen.getByRole('alert')).toHaveTextContent(/nothing is taken/i);
    });
});

/**
 * The default rule: when the whole party falls, the run is over.
 *
 * The tally first, then the hall of fame, and from there a new game. And a run that has ended
 * stays ended — reloading it opens on the hall, not on a party lying in the road.
 */
describe('when the journey ends', () => {
    const fallen = () => ({ ...makeCharacter({ name: 'Aldric' }), id: hero.id, currentHealth: 0 });

    const ambushed = (extra: Record<string, unknown> = {}) => {
        const { party, world, session } = existingRun();

        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        servingTheCatalogue();
        mockCharacters.getAllCharacters.mockResolvedValue([fallen()]);
        mockCharacters.saveCharacter.mockResolvedValue(undefined);
        mockParties.getAllParties.mockResolvedValue([party]);
        mockParties.saveParty.mockResolvedValue(undefined);
        mockWorlds.getWorldById.mockResolvedValue(world);
        mockSessions.saveSession.mockResolvedValue(undefined);
        mockSessions.getSessionForParty.mockResolvedValue({
            ...session,
            dayNumber: 6.4,
            defeated: ['mon_1', 'mon_2', 'mon_3'],
            currentLocationId: ENCOUNTER_LOCATION_ID,
            currentLocation: null,
            mapInstances: [...session.mapInstances, ambushInstance()],
            currentMapInstanceId: ambushInstance().id,
            ...extra
        });

        return { party };
    };

    beforeEach(() => { mockScores.length = 0; });

    it('shows how the journey went instead of the gaol', async () => {
        ambushed();
        render(<GameMap />);

        const tally = await screen.findByRole('alertdialog');
        expect(within(tally).getByText('Days survived').previousSibling).toHaveTextContent('7');
        expect(within(tally).getByText('Monsters slain').previousSibling).toHaveTextContent('3');
        expect(within(tally).getByText(/Towns? discovered/)).toBeInTheDocument();
        expect(within(tally).getByText('Aldric')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /wake in the gaol/i })).not.toBeInTheDocument();
    });

    it('goes on to the hall of fame, and from there to a new game', async () => {
        ambushed();
        render(<GameMap />);

        await userEvent.click(await screen.findByRole('button', { name: /to the hall of fame/i }));

        const hall = await screen.findByRole('dialog', { name: 'Hall of Fame' });
        /* The run is marked over, so a reload cannot stand the party back up. */
        await waitFor(() => expect(mockSessions.saveSession).toHaveBeenCalledWith(
            expect.objectContaining({ ended: true })));
        expect(await within(hall).findByText('Aldric')).toBeInTheDocument();
        expect(within(hall).getByText('Days survived').previousSibling).toHaveTextContent('7');

        await userEvent.click(within(hall).getByRole('button', { name: /begin a new game/i }));
        expect(screen.queryByRole('dialog', { name: 'Hall of Fame' })).not.toBeInTheDocument();
    });

    /* Whoever has just learned what death costs is asked as well. */
    it('asks for the rule on the way into the game after a fall', async () => {
        ambushed({ ended: true });
        const survivor = makeCharacter({ id: 'survivor', name: 'Brannoc' });
        mockCharacters.getAllCharacters.mockResolvedValue([hero, survivor]);
        render(<GameMap />);

        const hall = await screen.findByRole('dialog', { name: 'Hall of Fame' });
        await userEvent.click(within(hall).getByRole('button', { name: /begin a new game/i }));
        expect(await screen.findByRole('radio', { name: /The journey ends/ })).toBeChecked();
        expect(screen.getByRole('radio', { name: /Wake in a gaol/ })).toBeInTheDocument();
    });

    it('opens an ended run on the hall of fame', async () => {
        ambushed({ ended: true });
        render(<GameMap />);

        const hall = await screen.findByRole('dialog', { name: 'Hall of Fame' });
        expect(within(hall).getByRole('button', { name: /begin a new game/i })).toBeInTheDocument();
        expect(screen.queryByLabelText('Location map')).not.toBeInTheDocument();
    });

    /* Their party fell and the run ended; deleting the game does not bring them back. */
    it('never offers a fallen founder for a new game', async () => {
        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        servingTheCatalogue();
        const survivor = makeCharacter({ id: 'survivor', name: 'Brannoc' });
        mockCharacters.getAllCharacters.mockResolvedValue([hero, survivor]);
        mockParties.getAllParties.mockResolvedValue([]);
        mockSessions.getSessionForParty.mockResolvedValue(null);
        mockWorlds.getWorldById.mockResolvedValue(null);
        mockScores.push({
            id: 'party_gone',
            hero: { id: hero.id, name: hero.name },
            stats: { daysSurvived: 3, monstersSlain: 0 },
            endedAt: new Date()
        } as unknown as { id: string });

        render(<GameMap />);
        await screen.findByText('Brannoc');

        expect(screen.queryByText('Aldric')).not.toBeInTheDocument();
    });

    it('can be looked at from the games menu at any time', async () => {
        const { session, party, world } = existingRun();
        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        servingTheCatalogue();
        mockCharacters.getAllCharacters.mockResolvedValue([hero]);
        mockParties.getAllParties.mockResolvedValue([party]);
        mockWorlds.getWorldById.mockResolvedValue(world);
        mockSessions.getSessionForParty.mockResolvedValue(session);
        render(<GameMap />);

        await userEvent.click(await screen.findByRole('button', { name: 'Games' }));
        await userEvent.click(screen.getByRole('menuitem', { name: /hall of fame/i }));

        const hall = await screen.findByRole('dialog', { name: 'Hall of Fame' });
        await userEvent.click(within(hall).getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog', { name: 'Hall of Fame' })).not.toBeInTheDocument();
    });
});

/**
 * Making a character, where a character is needed.
 *
 * The Character Builder was a menu section: a different screen, in a different mode of play,
 * that also edited monsters and races. So the first thing the game ever said to a new player
 * was *go somewhere else and come back* — and the somewhere else was a development tool.
 *
 * The tool has gone to a project of its own. This is the half of it a player needs, at the
 * one moment they need it.
 */
describe('starting with nobody', () => {
    /*
     * Every mock, not only the one this block cares about.
     *
     * These sit outside the suite's own `beforeEach`, so without this they inherit
     * whatever the tests above them last set — and the block before this one leaves a
     * **party** in storage, which sends the app into the game instead of the new-game
     * screen. A fixture that depends on test order is a fixture that breaks when somebody
     * adds a test.
     */
    beforeEach(() => {
        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        servingTheCatalogue();
        mockParties.getAllParties.mockResolvedValue([]);
        mockParties.saveParty.mockResolvedValue(undefined);
        mockSessions.getSessionForParty.mockResolvedValue(null);
        mockSessions.saveSession.mockResolvedValue(undefined);
        mockWorlds.getWorldById.mockResolvedValue(null);
        mockWorlds.saveWorld.mockResolvedValue(undefined);
        mockCharacters.getAllCharacters.mockResolvedValue([]);
    });

    it('offers to make one rather than sending the player elsewhere', async () => {
        render(<GameMap />);
        await screen.findByText('No characters yet');

        expect(screen.getByRole('button', { name: /Create a character/ })).toBeInTheDocument();
    });

    /** The sentence that used to name the other screen must not survive it. */
    it('never mentions a Character Builder', async () => {
        render(<GameMap />);
        await screen.findByText('No characters yet');

        expect(screen.queryByText(/Character Builder/)).not.toBeInTheDocument();
    });

    it('opens the creator in place', async () => {
        render(<GameMap />);
        await screen.findByText('No characters yet');

        await userEvent.click(screen.getByRole('button', { name: /Create a character/ }));

        expect(screen.queryByText('No characters yet')).not.toBeInTheDocument();
    });
});

describe('starting with somebody already', () => {
    beforeEach(() => {
        mockItems.loadItemsWithValidation.mockResolvedValue([]);
        servingTheCatalogue();
        mockParties.getAllParties.mockResolvedValue([]);
        mockSessions.getSessionForParty.mockResolvedValue(null);
        mockWorlds.getWorldById.mockResolvedValue(null);
        mockCharacters.getAllCharacters.mockResolvedValue([hero]);
    });

    it('still offers to make somebody new', async () => {
        render(<GameMap />);
        await screen.findByText('Begin a new journey');

        expect(screen.getByRole('button', { name: /Make someone new/ })).toBeInTheDocument();
    });
});
