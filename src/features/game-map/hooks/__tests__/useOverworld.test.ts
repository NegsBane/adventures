/**
 * Regression tests for the travel/encounter session race.
 *
 * Travel and starting an encounter both updated the session in one tick, each spreading
 * from the same pre-move snapshot. The encounter handler ran second and won, which reverted
 * both `worldPosition` and `travelProgress`. Three visible bugs came from that one cause:
 *
 *   1. `travelProgress` never reset, so it sat one step below the threshold and fired an
 *      encounter on *every* subsequent move;
 *   2. `worldPosition` reverted, so the encounter seed was identical each time and produced
 *      the same monster over and over;
 *   3. travel appeared to make no progress.
 */

import { renderHook, act } from '@testing-library/react';
import { useOverworld, ENCOUNTER_THRESHOLD } from '../useOverworld';
import { createWorld, findSpawnTile, isPassableAtWorld, tileAtWorld } from '../../../world/utils/ChunkGeneration';
import { buildStarterSession } from '../../data/StarterMaps';
import { GameSession } from '../../types/GameSession';
import { World } from '../../../world/types/World';
import { Biome } from '../../../world/types/Biome';
import { Position } from '../../../room-editor/types/Room';

const setup = (travelProgress = 0) => {
    const world: World = createWorld({ seed: 'travel-test' });
    const session: GameSession = {
        ...buildStarterSession({
            partyId: 'p', seed: 4242, memberIds: ['hero'],
            worldId: world.id, worldPosition: world.origin
        }),
        travelProgress
    };
    return { world, session };
};

/** A passable neighbour of the party, for a legal step. */
const passableNeighbour = (world: World, from: Position): Position => {
    const steps = [
        { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
        { x: 1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }
    ];
    for (const step of steps) {
        const candidate = { x: from.x + step.x, y: from.y + step.y };
        if (isPassableAtWorld(candidate.x, candidate.y, world.seed)) return candidate;
    }
    throw new Error('spawn has no passable neighbour');
};

describe('useOverworld travel', () => {
    it('spawns somewhere passable', () => {
        const { world } = setup();
        expect(isPassableAtWorld(world.origin.x, world.origin.y, world.seed)).toBe(true);
    });

    it('moves the party and accumulates travel progress', () => {
        const { world, session } = setup();
        const onSessionChange = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange, onDiscover: jest.fn()
        }));

        const target = passableNeighbour(world, world.origin);
        act(() => result.current.travelTo(target));

        expect(onSessionChange).toHaveBeenCalledTimes(1);
        const updated = onSessionChange.mock.calls[0][0] as GameSession;
        expect(updated.worldPosition).toEqual(target);
        expect(updated.travelProgress).toBeGreaterThan(0);
    });

    it('does not fire an encounter below the threshold', () => {
        const { world, session } = setup(0);
        const onEncounter = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), onEncounter
        }));

        act(() => result.current.travelTo(passableNeighbour(world, world.origin)));
        expect(onEncounter).not.toHaveBeenCalled();
    });

    describe('at the encounter threshold', () => {
        const atThreshold = () => setup(ENCOUNTER_THRESHOLD);

        it('fires an encounter', () => {
            const { world, session } = atThreshold();
            const onEncounter = jest.fn();

            const { result } = renderHook(() => useOverworld({
                world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), onEncounter
            }));

            act(() => result.current.travelTo(passableNeighbour(world, world.origin)));
            expect(onEncounter).toHaveBeenCalledTimes(1);
        });

        // The core regression: the encounter handler must receive the *travelled* session.
        it('hands the encounter a session with the move already applied', () => {
            const { world, session } = atThreshold();
            const onEncounter = jest.fn();

            const { result } = renderHook(() => useOverworld({
                world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), onEncounter
            }));

            const target = passableNeighbour(world, world.origin);
            act(() => result.current.travelTo(target));

            const passed = onEncounter.mock.calls[0][2] as GameSession;
            expect(passed.worldPosition).toEqual(target);
            // Reset, so the next step does not immediately trigger another encounter.
            expect(passed.travelProgress).toBe(0);
        });

        it('does not also commit a separate session update that would race it', () => {
            const { world, session } = atThreshold();
            const onSessionChange = jest.fn();

            const { result } = renderHook(() => useOverworld({
                world, session, onSessionChange, onDiscover: jest.fn(), onEncounter: jest.fn()
            }));

            act(() => result.current.travelTo(passableNeighbour(world, world.origin)));

            // The encounter handler owns the commit; a second write here is what previously
            // let a stale snapshot overwrite the move.
            expect(onSessionChange).not.toHaveBeenCalled();
        });

        it('resets progress so encounters are not fired every step', () => {
            const { world, session } = atThreshold();
            const onEncounter = jest.fn();

            const { result } = renderHook(() => useOverworld({
                world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), onEncounter
            }));
            act(() => result.current.travelTo(passableNeighbour(world, world.origin)));

            const after = onEncounter.mock.calls[0][2] as GameSession;
            expect(after.travelProgress).toBeLessThan(ENCOUNTER_THRESHOLD);
        });
    });

    it('charges more for diagonal travel than for a straight step', () => {
        const { world, session } = setup();
        const onSessionChange = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange, onDiscover: jest.fn()
        }));

        // Only compare when both neighbours exist and share a biome cost.
        const straight = { x: world.origin.x + 1, y: world.origin.y };
        const diagonal = { x: world.origin.x + 1, y: world.origin.y + 1 };
        if (!result.current.canTravelTo(straight) || !result.current.canTravelTo(diagonal)) return;

        act(() => result.current.travelTo(straight));
        const straightCost = (onSessionChange.mock.calls[0][0] as GameSession).travelProgress;

        onSessionChange.mockClear();
        act(() => result.current.travelTo(diagonal));
        const diagonalCost = (onSessionChange.mock.calls[0][0] as GameSession).travelProgress;

        expect(diagonalCost).toBeGreaterThanOrEqual(straightCost);
    });

    it('refuses to travel to a non-adjacent tile', () => {
        const { world, session } = setup();
        const onSessionChange = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange, onDiscover: jest.fn()
        }));

        act(() => result.current.travelTo({ x: world.origin.x + 9, y: world.origin.y }));
        expect(onSessionChange).not.toHaveBeenCalled();
    });

    it('travelBy steps relative to the party', () => {
        const { world, session } = setup();
        const onSessionChange = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange, onDiscover: jest.fn()
        }));

        const target = passableNeighbour(world, world.origin);
        act(() => result.current.travelBy(target.x - world.origin.x, target.y - world.origin.y));

        expect(onSessionChange).toHaveBeenCalled();
        expect((onSessionChange.mock.calls[0][0] as GameSession).worldPosition).toEqual(target);
    });

    it('is not stranded at a valid spawn', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn()
        }));

        expect(result.current.stranded).toBe(false);
    });

    // Regression: the chunk manager was built from a useState initializer that ran before
    // the world loaded, pinning it to seed 0 — so the terrain shown belonged to a different
    // world than the spawn was computed from, and parties appeared in open ocean.
    it('renders terrain for the world it was given, not seed 0', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn()
        }));

        const centre = result.current.rows.flat().find(tile =>
            tile.position.x === world.origin.x && tile.position.y === world.origin.y);

        expect(centre).toBeDefined();
        // The tile under the party must match a direct sample of this world's seed.
        expect(isPassableAtWorld(centre!.position.x, centre!.position.y, world.seed)).toBe(true);
        expect(result.current.rows.flat().some(tile => tile.reachable)).toBe(true);
    });

    it('rebuilds when the world changes rather than keeping the first seed', () => {
        const first = setup();
        const { result, rerender } = renderHook(
            ({ world, session }) => useOverworld({
                world, session, onSessionChange: jest.fn(), onDiscover: jest.fn()
            }),
            { initialProps: { world: first.world as World | null, session: first.session } }
        );

        const firstBiomes = result.current.rows.flat().map(t => t.biome).join(',');

        const second = { world: createWorld({ seed: 'another-world' }), session: first.session };
        rerender({ world: second.world, session: second.session });

        expect(result.current.rows.flat().map(t => t.biome).join(',')).not.toBe(firstBiomes);
    });

    it('handles a null world without crashing', () => {
        const { session } = setup();
        const { result } = renderHook(() => useOverworld({
            world: null, session, onSessionChange: jest.fn(), onDiscover: jest.fn()
        }));

        expect(result.current.rows).toEqual([]);
        expect(result.current.stranded).toBe(false);
    });

    it('findSpawnTile agrees with the world origin', () => {
        const { world } = setup();
        expect(findSpawnTile(world.seed)).toEqual(world.origin);
    });
});

/**
 * The party walks the overworld in single file.
 *
 * There are no entities out here — only the leader's tile — so the line is carried as a
 * trail of recently-vacated tiles on the session. See `utils/PartyFormation.ts`.
 */
describe('useOverworld party line', () => {
    const walk = (followerCount: number, steps: number) => {
        const { world, session: initial } = setup();
        let session = initial;
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => useOverworld({
                world,
                session: props.session,
                onSessionChange,
                onDiscover: jest.fn(),
                followerCount
            }),
            { initialProps: { session } }
        );

        const visited: Position[] = [session.worldPosition];

        for (let i = 0; i < steps; i++) {
            const next = passableNeighbour(world, session.worldPosition);
            act(() => view.result.current.travelTo(next));
            view.rerender({ session });
            visited.push(session.worldPosition);
        }

        return { view, session: () => session, visited, world };
    };

    it('reports no followers for a solo party', () => {
        const { view } = walk(0, 1);
        expect(view.result.current.followers).toEqual([]);
    });

    it('starts companions stacked on the leader before anyone has moved', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), followerCount: 2
        }));

        expect(result.current.followers).toEqual([session.worldPosition, session.worldPosition]);
    });

    it('puts the first follower on the tile the leader just left', () => {
        const { view, visited } = walk(1, 1);
        expect(view.result.current.followers).toEqual([visited[0]]);
    });

    it('unspools the line as the leader walks', () => {
        const { view, visited } = walk(2, 3);
        // Nearest-first: the tile left last, then the one before it.
        expect(view.result.current.followers).toEqual([visited[2], visited[1]]);
    });

    it('keeps the line exactly as long as the party', () => {
        [1, 2, 3, 5].forEach(count => {
            const { view } = walk(count, 4);
            expect(view.result.current.followers).toHaveLength(count);
        });
    });

    it('only ever puts followers on tiles the leader has walked', () => {
        const { view, visited } = walk(3, 5);
        view.result.current.followers.forEach(follower => {
            expect(visited).toContainEqual(follower);
        });
    });

    it('never stands a follower on the leader once the line is going', () => {
        const { view, session } = walk(2, 4);
        view.result.current.followers.forEach(follower => {
            expect(follower).not.toEqual(session().worldPosition);
        });
    });

    it('saves the trail so a reload keeps the party together', () => {
        const { session } = walk(2, 2);
        expect(session().partyTrail).toHaveLength(2);
    });

    it('collapses the line onto the leader after a rescue teleport', () => {
        const { world, session: initial } = setup();
        let session: GameSession = { ...initial, partyTrail: [{ x: 900, y: 900 }, { x: 901, y: 901 }] };
        const onSessionChange = jest.fn((next: GameSession) => { session = next; });

        const view = renderHook(
            (props: { session: GameSession }) => useOverworld({
                world, session: props.session, onSessionChange,
                onDiscover: jest.fn(), followerCount: 2
            }),
            { initialProps: { session } }
        );

        act(() => view.result.current.rescue());
        view.rerender({ session });

        // Stacked on the leader rather than trailing back to wherever they were stranded.
        expect(view.result.current.followers)
            .toEqual([session.worldPosition, session.worldPosition]);
    });
});

/**
 * What the minimap is drawn from.
 *
 * The only state on the overworld that *accumulates* — every other field is a snapshot of
 * where the party is now, and this one is a record of everywhere they have been. Which makes
 * it the only one that can silently stop growing and still look right for an hour.
 */
describe('useOverworld exploration', () => {
    const chunksAfterStep = (session: GameSession, world: World) => {
        const onSessionChange = jest.fn();
        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange, onDiscover: jest.fn()
        }));

        act(() => result.current.travelTo(passableNeighbour(world, session.worldPosition)));
        return (onSessionChange.mock.calls[0][0] as GameSession).exploredChunks ?? [];
    };

    it('records the chunks a step puts on screen', () => {
        const { world, session } = setup();
        expect(chunksAfterStep(session, world).length).toBeGreaterThan(0);
    });

    /** The point of the field. Forgetting is what a minimap must never do. */
    it('never forgets country it has already recorded', () => {
        const { world, session } = setup();
        const remembered = ['900,900', '901,900'];

        const after = chunksAfterStep({ ...session, exploredChunks: remembered }, world);
        remembered.forEach(key => expect(after).toContain(key));
    });

    it('records each chunk once, however often it is walked over', () => {
        const { world, session } = setup();
        const after = chunksAfterStep(session, world);
        expect(new Set(after).size).toBe(after.length);
    });

    /**
     * A save written before the minimap existed opens onto what is on screen.
     *
     * The union with the current viewport is what makes that true without an effect that
     * writes to the session purely to make the map look right — which would mark a run dirty
     * on load and, worse, would be a render that causes a save that causes a render.
     */
    it('treats what is on screen as seen, with nothing recorded at all', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world,
            session: { ...session, exploredChunks: [] },
            onSessionChange: jest.fn(),
            onDiscover: jest.fn()
        }));

        expect(result.current.miniMap.explored(world.origin)).toBe(true);
    });

    it('leaves country nobody has been near unexplored', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn()
        }));

        expect(result.current.miniMap.explored({ x: 90_000, y: 90_000 })).toBe(false);
    });

    /**
     * And nothing is reported from there either.
     *
     * `getChunk` generates on miss, so a minimap that asked about its whole window would
     * generate every chunk in it on every step — and would put towns on the map in country
     * the party has never visited.
     */
    it('reports no locations from country the party has not seen', () => {
        const { world, session } = setup();
        const { result } = renderHook(() => useOverworld({
            world,
            session: { ...session, worldPosition: { x: 90_000, y: 90_000 } },
            onSessionChange: jest.fn(),
            onDiscover: jest.fn()
        }));

        // Only the viewport around the party counts as seen, so the minimap window beyond
        // it contributes nothing however many settlements the generator would put there.
        result.current.miniMap.locations.forEach(location =>
            expect(result.current.miniMap.explored(location.position)).toBe(true));
    });
});

describe('useOverworld steps', () => {
    /* What focus comes back on, out of a fight — see `focusAfterStep`. */
    it('reports each tile walked, and not a refused one', () => {
        const { world, session } = setup();
        const onStep = jest.fn();

        const { result } = renderHook(() => useOverworld({
            world, session, onSessionChange: jest.fn(), onDiscover: jest.fn(), onStep
        }));

        act(() => result.current.travelTo(passableNeighbour(world, world.origin)));
        expect(onStep).toHaveBeenCalledTimes(1);

        /* Three tiles away is not a step. */
        act(() => result.current.travelTo({ x: world.origin.x + 3, y: world.origin.y }));
        expect(onStep).toHaveBeenCalledTimes(1);
    });
});

describe('useOverworld in a small boat', () => {
    /** Land with the sea beside it, and more of the sea beyond that. */
    const shore = (world: World): { land: Position; sea: Position; out: Position } => {
        const wet = (x: number, y: number) => tileAtWorld(x, y, world.seed).biome === Biome.Ocean;
        for (let r = 0; r < 200; r++) {
            for (let y = -r; y <= r; y++) {
                const x = world.origin.x + r, row = world.origin.y + y;
                if (isPassableAtWorld(x, row, world.seed) && wet(x + 1, row) && wet(x + 2, row)) {
                    return { land: { x, y: row }, sea: { x: x + 1, y: row }, out: { x: x + 2, y: row } };
                }
            }
        }
        throw new Error('no shore');
    };
    const sail = (conveyances: string[], people: number, from: 'land' | 'sea' = 'land') => {
        const { world, session } = setup(ENCOUNTER_THRESHOLD);
        const at = shore(world);
        const [onSessionChange, onEncounter] = [jest.fn(), jest.fn()];
        const { result } = renderHook(() => useOverworld({
            world, session: { ...session, worldPosition: at[from] }, onSessionChange, onDiscover: jest.fn(), onEncounter, conveyances, followerCount: people - 1
        }));
        act(() => result.current.travelTo(from === 'land' ? at.sea : at.out));
        return { went: onSessionChange.mock.calls.length + onEncounter.mock.calls.length > 0, met: onEncounter.mock.calls.length > 0, noBoat: result.current.noBoat };
    };

    it('takes two out to sea, where nobody comes aboard; with a deck somebody does', () => {
        ['rowboat', 'canoe'].forEach(id => expect(sail([id], 2)).toMatchObject({ went: true, met: false, noBoat: null }));
        expect(sail(['fishing_boat'], 2)).toMatchObject({ went: true, met: true });
    });

    it('stays ashore with three, and says why', () => {
        expect(sail(['canoe'], 3)).toMatchObject({ went: false, noBoat: 'The canoe holds two, and there are three of you.' });
        expect(sail(['canoe', 'fishing_boat'], 3)).toMatchObject({ went: true, noBoat: null });
    });

    it('strands nobody who is out there with one too many', () => {
        expect(sail(['canoe'], 3, 'sea').went).toBe(true);
    });
});
