/**
 * Clearing and planning at a base in the live world, played through the whole game.
 *
 * The engine is not here: a stand-in stage keeps what the game tells it and says what an engine
 * would say (where the leader stands and looks, that E was pressed). Everything else is the real
 * game with its real saving. A party with an axe at its base:
 *
 * - looks at a tree and is told what it is, what it gives and how to fell it;
 * - marks all the trees close by, and they are felled while it stands beside them, with a bar on
 *   the tile, a swing for each few strokes, and a word of what each gave;
 * - plans a road where it looks, sees it shown there, and cancels it where it lies;
 * - looks further off: what is out of reach is planned with the same key, and built once it comes
 *   near; and the card, the frame and the key agree that nothing is built under its own feet;
 * - finds its lumberjack at the lumber yard, at work.
 */

import { shelf } from './Storage';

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

/* The stage: what it was told, and a way to say what an engine would. */
jest.mock('../../features/live-world/utils/Stage', () => {
    const listeners = new Set<(report: unknown) => void>();
    const orders: unknown[] = [];
    const board = { orders, say: (report: unknown) => [...listeners].forEach(listener => listener(report)) };
    (globalThis as unknown as { stageBoard: typeof board }).stageBoard = board;
    return {
        liveWorldSupported: () => Promise.resolve(true),
        stageOver: () => undefined,
        stage: {
            state: 'ready',
            show: () => () => undefined,
            tell: (...told: unknown[]) => { orders.push(...told); },
            listen: (listener: (report: unknown) => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
            watch: () => () => undefined,
            watchCurtain: () => () => undefined,
            hidden: false,
            focus: () => undefined
        }
    };
});
/* The live world is switched on once the party is in its base: the way there is the flat map's. */
jest.mock('../../features/live-world/hooks/useLiveWorld', () => {
    const react = jest.requireActual('react');
    const liveSwitch: { set: ((on: boolean) => void) | null } = { set: null };
    (globalThis as unknown as { liveSwitch: typeof liveSwitch }).liveSwitch = liveSwitch;
    return {
        useLiveWorld: () => {
            const [live, setLive] = react.useState(false);
            liveSwitch.set = setLive;
            return { live, able: true, settings: { on: true, quality: 'medium', style: 'realistic', sensitivity: 1, inverted: false, volume: 0.8 }, setSettings: () => undefined };
        }
    };
});

import { turnFor } from '../../features/live-world/utils/Lands';
import { act, fireEvent, screen } from '@testing-library/react';
import { sitDown } from './Harness';
import { CharacterStorage } from '../../features/character-builder/utils/CharacterStorage';
import { createParty } from '../../features/party/types/Party';
import { createWorld } from '../../features/world/utils/ChunkGeneration';
import { createChunkManager } from '../../features/world/utils/ChunkManager';
import { buildStarterSession } from '../../features/game-map/data/StarterMaps';
import { GameSession } from '../../features/game-map/types/GameSession';
import { foundingRefusal, createBase } from '../../features/bases/utils/Founding';
import { setTile, layerOf, storedTile, isCleared } from '../../features/bases/utils/BaseTiles';
import { Base } from '../../features/bases/types/Base';
import { ALL_ITEMS } from '../../features/items/data';
import { Position } from '../../features/room-editor/types/Room';

jest.setTimeout(240_000);

const WORLD_SEED = 20260930;
type Told = { do: string; [key: string]: unknown };
const board = () => (globalThis as unknown as { stageBoard: { orders: Told[]; say: (report: unknown) => void } }).stageBoard;
const liveSwitch = () => (globalThis as unknown as { liveSwitch: { set: ((on: boolean) => void) | null } }).liveSwitch;

const foundingTile = (): Position => {
    const ground = createChunkManager(WORLD_SEED);
    for (let ring = 4; ring < 60; ring++) {
        for (let x = -ring; x <= ring; x++) {
            const at = { x, y: ring };
            if (foundingRefusal({ position: at, ground, worldSeed: WORLD_SEED, bases: [] }) === null) return at;
        }
    }
    throw new Error('nowhere to found a base');
};

const pause = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
const idOf = (name: string) => ALL_ITEMS.find(item => item.name === name)!.id;
const latestSession = (): GameSession => { const all = [...shelf.sessions.values()]; return all[all.length - 1]; };
const press = (key: string, more: KeyboardEventInit = {}) =>
    act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...more })); await Promise.resolve(); });
const card = (): string => (document.querySelector('.work-card')?.textContent ?? '').replace(/\s+/g, ' ');

/** Three trees in a row just east of the cleared start, beside (15, 5). */
const TREES: Position[] = [{ x: 16, y: 4 }, { x: 16, y: 5 }, { x: 16, y: 6 }];
const BESIDE: Position = { x: 15, y: 5 };
/** Where the lumberjack works. */
const YARD: Position = { x: 12, y: 9 };

it('fells marked trees in passing, and plans and cancels where the leader looks', async () => {
    const made: { base?: Base } = {};
    const hero = { ...CharacterStorage.createBaseCharacter('Wren', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'), id: 'hero' };
    hero.inventory = { ...hero.inventory, items: [{ itemId: idOf('Hatchet'), quantity: 1 }] };
    const finn = { ...CharacterStorage.createBaseCharacter('Finn', 'user', 'human', 'fighter', 'soldier', 'local_hero', 'human_warrior'), id: 'finn' };
    const table = await sitDown({
        characters: [hero, finn],
        prepare: () => {
            const tile = foundingTile();
            const party = createParty({ name: "Wren's Journey", memberIds: ['hero'] });
            const world = createWorld({ seed: WORLD_SEED });
            const start = buildStarterSession({ partyId: party.id, seed: 11, memberIds: party.memberIds, worldId: world.id, worldPosition: tile });
            shelf.parties.set(party.id, party);
            shelf.worlds.set(world.id, world);
            shelf.sessions.set(start.id, { ...start, encountersOff: true, prologueRead: true, currentLocationId: null, currentLocation: null, roadTurn: turnFor(10, start.dayNumber, 0) });
            let base = createBase({
                partyId: party.id, position: tile, biome: createChunkManager(WORLD_SEED).biomeAt(tile), worldSeed: WORLD_SEED, day: 0, bases: []
            });
            TREES.forEach(at => { base = setTile(base, 0, at, { refill: { kind: 'tree' } }); });
            base = setTile(base, 0, YARD, { state: 'built', built: 'lumber_yard', recipe: 'lumber_yard', variant: 'wood' });
            base = { ...base, stationed: [{ characterId: 'finn', since: 0, at: { x: 1, y: 1 }, role: 'lumberjack' }] };
            made.base = base;
            shelf.bases.set(base.id, base);
        }
    });
    const base = made.base!;
    const tileNow = (at: Position) => storedTile(layerOf(shelf.bases.get(base.id)!, 0)!, at);
    const clearedNow = (at: Position) => isCleared(layerOf(shelf.bases.get(base.id)!, 0)!, at);

    await table.settle(new RegExp(`Enter ${base.name}`), 10_000);
    expect(await table.press(new RegExp(`Enter ${base.name}`), 'enter the base')).toBe(true);
    await table.settle(/🔨 Build/, 10_000);

    /* The live world comes up: the place is told, and stands. */
    await act(async () => { liveSwitch().set!(true); await Promise.resolve(); });
    await pause(300);
    const place = board().orders.find(one => one.do === 'place')!;
    expect(place).toBeDefined();
    const me = () => {
        const session = latestSession();
        return session.mapInstances.find(map => map.id === session.currentMapInstanceId)!.entities.find(one => one.characterId === 'hero')!;
    };
    const [startX, startY] = place.start as number[];
    const min = { x: me().position.x - startX, y: me().position.y - startY };
    const say = (report: object) => act(async () => { board().say(report); await Promise.resolve(); });
    /** The leader stands on a tile and looks along +x (east) or -x (west). */
    const stand = async (at: Position, east: boolean) => {
        await say({ say: 'cell', id: me().id, x: at.x - min.x, y: at.y - min.y, led: true });
        /* The step is saved a moment later. */
        for (let i = 0; i < 40 && (me().position.x !== at.x || me().position.y !== at.y); i++) await pause(100);
        await say({ say: 'pose', x: at.x - min.x + 0.5, y: at.y - min.y + 0.5, yaw: east ? -Math.PI / 2 : Math.PI / 2, wind: 1, fight: false, rides: false, wet: 0 });
        await pause(50);
    };
    await say({ say: 'stands' });
    await pause(100);
    /* Arrived: the first cell said is where the party was put. */
    await say({ say: 'cell', id: me().id, x: startX, y: startY, led: true });

    const everybody = board().orders.filter(one => one.do === 'spawn');

    /* Beside the trees, looking at the middle one. */
    await stand(BESIDE, true);
    expect(me().position).toEqual(BESIDE);
    const spot = [...board().orders].reverse().find(one => one.do === 'spot' && String(one.id).startsWith('offer:'))!;
    expect(spot.label).toBe('Chop down the tree');
    expect(card()).toMatch(/Tree/);
    expect(card()).toMatch(/Needs an axe: you have one\./);
    expect(card()).toMatch(/Gives 1 to 3: mostly timber/);
    expect(card()).toMatch(/Mark all 3 like it close by/);

    /* All three marked: yellow frames, and the party sets to them without another key. */
    board().orders.length = 0;
    await press('G', { shiftKey: true });
    await stand(BESIDE, true);
    const marks = [...board().orders].reverse().find(one => one.do === 'marks')!;
    const yellow = (marks.cells as unknown[][]).filter(cell => cell[2] === '#FFD23D');
    expect(yellow).toHaveLength(3);
    /* Some strokes in: a bar on the tile that is worked, and the leader swings. */
    await pause(700);
    await stand(BESIDE, true);
    const bars = board().orders.filter(one => one.do === 'marks').flatMap(one => one.cells as unknown[][]).filter(cell => typeof cell[4] === 'number');
    expect(bars.length).toBeGreaterThan(0);
    /* With an axe at a tree, turned to it, and not with whatever the leader fights with. */
    const work = board().orders.find(one => one.do === 'work')!;
    expect(work.kind).toBe('chop');
    expect(TREES.some(at => (work.at as number[]).join(',') === `${at.x - min.x},${at.y - min.y}`)).toBe(true);

    /* Three trees of fifteen strokes: all down, the stage told each, and a word of what each gave. */
    for (let i = 0; i < 240 && !TREES.every(clearedNow); i++) await pause(250);
    expect(TREES.map(clearedNow)).toEqual([true, true, true]);
    const fell = board().orders.filter(one => one.do === 'cell');
    TREES.forEach(at => expect(fell.some(one => one.x === at.x - min.x && one.y === at.y - min.y)).toBe(true));
    /*
     * What it gave, or that it gave nothing: chance decides the yield of a tree. What it gave rises
     * over the tree's own tile, a line for each kind of thing (`game-map/utils/Gains.ts`); that it
     * gave nothing is a word over whoever felled it.
     */
    const nothing = board().orders.filter(one => one.do === 'note').map(one => String(one.note));
    nothing.forEach(word => expect(word).toBe('Nothing worth keeping'));
    const gave = board().orders.filter(one => one.do === 'float');
    gave.forEach(one => expect(String(one.text)).toMatch(/^\+\d+ \S/));
    const over = new Set(gave.map(one => (one.at as number[]).join(',')));
    over.forEach(key => expect(TREES.some(at => `${at.x - min.x},${at.y - min.y}` === key)).toBe(true));
    expect(nothing.length + over.size).toBe(3);
    expect(table.log().join(' ')).toMatch(/clears the Tree/);

    /* B opens the build window; a road is planned where the leader looks, and shown there. */
    await press('b');
    await table.settle(/Build queue/, 5_000);
    expect(await table.press(/^Plan gravel road$/, 'plan a road')).toBe(true);
    await pause(200);
    await stand(BESIDE, false);
    expect(card()).toMatch(/Planning: gravel road/);
    expect(card()).toMatch(/1 Stone \(0 to hand\)/);
    expect(card()).toMatch(/A plan waits/);
    const offered = [...board().orders].reverse().find(one => one.do === 'spot' && String(one.id).startsWith('offer:'))!;
    expect(offered.label).toBe('Plan here: gravel road');
    const aimed = String(offered.id).slice('offer:'.length).split(',').map(Number);
    const road = { x: aimed[0], y: aimed[1] };
    /* What would go there stands in the green frame before it is planned. */
    const green = [...board().orders].reverse().find(one => one.do === 'marks')!.cells as unknown[][];
    expect(green).toContainEqual([road.x - min.x, road.y - min.y, '#7DFF8A', 'gravel']);
    await say({ say: 'use', what: `spot:${offered.id}` });
    await pause(300);
    expect(tileNow(road)).toMatchObject({ plan: { recipe: 'road', variant: 'gravel' } });

    /* X stops planning. The plan is blue, shows what it is, and X on it cancels it where it lies. */
    await press('x');
    await pause(100);
    await stand(BESIDE, false);
    expect(card()).toMatch(/Planned: gravel road/);
    expect(card()).toMatch(/Cancel the plan/);
    const blue = [...board().orders].reverse().find(one => one.do === 'marks')!.cells as unknown[][];
    expect(blue).toContainEqual([road.x - min.x, road.y - min.y, '#7AB8FF', 'gravel']);
    await press('x');
    await pause(200);
    expect(tileNow(road)?.plan).toBeUndefined();

    /* The lumberjack is not where the party left him but at the yard, felling. */
    const spawned = everybody.find(one => one.id === 'folk:finn')!;
    expect(spawned).toMatchObject({ do: 'spawn', goes: [YARD.x - min.x, YARD.y - min.y], work: 'chop' });

    /* A floor of earth, which takes nothing, placed where the leader looks: four tiles off. */
    const lastSpot = () => [...board().orders].reverse().find(one => (one.do === 'spot' || one.do === 'unspot') && String(one.id).startsWith('offer:'))!;
    const looksAt = (at: Position) => say({ say: 'aim', x: at.x - min.x, y: at.y - min.y });
    await press('b');
    await table.settle(/Build queue/, 5_000);
    await act(async () => { fireEvent.click(screen.getByTitle('Build a dirt floor.')); await Promise.resolve(); });
    await pause(200);
    const far: Position = { x: BESIDE.x - 4, y: BESIDE.y };
    await stand(BESIDE, true);
    await looksAt(far);
    await pause(100);
    expect(card()).toMatch(/Plan here: built as you come near/);
    expect(card()).toMatch(/For a roof: walls all around/);
    expect(lastSpot()).toMatchObject({ do: 'spot', id: `offer:${far.x},${far.y}`, label: 'Plan here: dirt floor' });
    await say({ say: 'use', what: `spot:${lastSpot().id}` });
    await pause(400);
    expect(tileNow(far)).toMatchObject({ plan: { recipe: 'floor', variant: 'dirt' } });
    expect(tileNow(far)?.built).toBeUndefined();
    /* Two tiles from it, the party builds it without another key. */
    await stand({ x: far.x + 2, y: far.y }, true);
    for (let i = 0; i < 40 && !tileNow(far)?.built; i++) await pause(100);
    expect(tileNow(far)).toMatchObject({ state: 'built', built: 'dirt' });

    /* On the tile itself: the frame is red, the card says why, and there is no key to press. */
    await looksAt(me().position);
    await pause(100);
    expect(card()).toMatch(/You are standing on the ground it would take\. Step back first\./);
    expect(card()).not.toMatch(/Build here/);
    expect(lastSpot().do).toBe('unspot');
    const here = [me().position.x - min.x, me().position.y - min.y];
    expect([...board().orders].reverse().find(one => one.do === 'marks')!.cells).toContainEqual([...here, '#FF4A3D']);
});
