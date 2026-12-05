/**
 * The location map as a viewport.
 *
 * A town is 45×29 and a dungeon 45×29; drawn whole at a fixed tile size they ran well past
 * the bottom of the window and forced the page into a scrollbar. The view now crops to what
 * fits and follows the party, the same way the overworld does (ADR-010).
 *
 * `useElementSize` is stubbed because jsdom reports every element as zero-sized, which is
 * exactly the "not yet measured" case — without a stub the view would always take its
 * whole-map fallback and the cropping under test could never happen.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { DungeonView } from '../DungeonView';
import { Room, RoomCell } from '../../../room-editor/types/Room';
import { MapInstance } from '../../../world/types/World';
import { makeCharacter } from '../../../../test/characterFactory';
import { Character } from '../../../character-builder/types/Character';

const VIEW_WIDTH = 420;
const VIEW_HEIGHT = 300;

jest.mock('../../../../shared', () => ({
    ...jest.requireActual('../../../../shared'),
    useElementSize: () => [() => undefined, { width: VIEW_WIDTH, height: VIEW_HEIGHT }]
}));

const MAP_SIZE = 60;

const bigRoom = (): Room => ({
    id: 'room_big',
    name: 'The Long Hall',
    description: '',
    dimensions: { width: MAP_SIZE, height: MAP_SIZE },
    cells: Array.from({ length: MAP_SIZE }, () =>
        Array.from({ length: MAP_SIZE }, (): RoomCell => ({ type: 'floor', walkable: true }))
    ),
    createdAt: new Date(),
    updatedAt: new Date(),
    tags: [],
    difficulty: 1
});

const instance = (): MapInstance => ({
    id: 'inst',
    locationId: 'loc',
    name: 'The Long Hall',
    level: 1,
    seed: 1,
    rooms: [{
        instanceId: 'inst_r0',
        roomTemplateId: 'room_big',
        origin: { x: 0, y: 0 },
        exploredCells: [],
        consumedPlacements: []
    }],
    connections: [],
    entities: []
});

const renderAt = (centre: { x: number; y: number } | null) => {
    const templates = new Map([['room_big', bigRoom()]]);
    return render(
        <DungeonView
            instance={instance()}
            templates={templates}
            charactersById={new Map()}
            centre={centre}
        />
    );
};

/** Every drawn cell carries a title, so counting them counts the rendered viewport. */
const cellCount = (container: HTMLElement) =>
    container.querySelectorAll('.dungeon-cell').length;

describe('DungeonView viewport', () => {
    it('draws only what fits instead of the whole map', () => {
        const { container } = renderAt({ x: 30, y: 30 });

        const drawn = cellCount(container);
        expect(drawn).toBeGreaterThan(0);
        expect(drawn).toBeLessThan(MAP_SIZE * MAP_SIZE);
    });

    it('never draws more cells than the container could hold', () => {
        const { container } = renderAt({ x: 30, y: 30 });
        const grid = container.querySelector('.dungeon-grid') as HTMLElement;

        // The component sets an explicit pixel track size. What fits the box, and one ring of cells
        // past it, twice over on each side — drawn off screen so a gliding camera never shows empty ground.
        const columns = (grid.style.gridTemplateColumns.match(/repeat\((\d+), (\d+)px\)/) ?? []);
        const cols = Number(columns[1]);
        const tile = Number(columns[2]);

        expect((cols - 4) * tile).toBeLessThanOrEqual(VIEW_WIDTH);
    });

    it('follows the party as it moves', () => {
        // The top-left cell's own coordinate is the window origin, and clicking it is the
        // only place the component reports a position back — a cell's title would not do,
        // since every floor tile is labelled the same.
        const originFor = (centre: { x: number; y: number }) => {
            const clicked: Array<{ x: number; y: number }> = [];
            const view = render(
                <DungeonView
                    instance={instance()}
                    templates={new Map([['room_big', bigRoom()]])}
                    charactersById={new Map()}
                    centre={centre}
                    onCellClick={position => clicked.push(position)}
                />
            );
            fireEvent.click(view.container.querySelector('.dungeon-cell')!);
            view.unmount();
            return clicked[0];
        };

        const left = originFor({ x: 20, y: 30 });
        const right = originFor({ x: 45, y: 30 });

        expect(right.x).toBeGreaterThan(left.x);
        // Moving along x alone must not scroll the view vertically.
        expect(right.y).toBe(left.y);
    });

    it('renders the same number of cells wherever the party stands', () => {
        const middle = renderAt({ x: 30, y: 30 });
        const count = cellCount(middle.container);
        middle.unmount();

        // Including hard against a corner, where a strictly centred window would run off
        // the map and leave dead space.
        [{ x: 0, y: 0 }, { x: MAP_SIZE - 1, y: MAP_SIZE - 1 }].forEach(corner => {
            const view = renderAt(corner);
            expect(cellCount(view.container)).toBe(count);
            view.unmount();
        });
    });

    it('shows the middle of the map when there is nothing to follow', () => {
        const { container } = renderAt(null);
        expect(cellCount(container)).toBeGreaterThan(0);
        expect(screen.getByLabelText('Map: The Long Hall')).toBeInTheDocument();
    });

    /**
     * The view used to stop at the map's edge, so a party in a corner was drawn in the corner
     * of the screen — under the minimap. It stays in the middle now, with void past the edge.
     */
    it('keeps the party in the middle at a corner of the map', () => {
        const { container } = renderAt({ x: 0, y: 0 });
        const grid = container.querySelector<HTMLElement>('.dungeon-grid')!;
        const cols = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1]);
        const rows = Number(grid.style.gridTemplateRows.match(/repeat\((\d+)/)?.[1]);
        const cells = [...container.querySelectorAll('.dungeon-cell')];

        const middle = cells[Math.floor(rows / 2) * cols + Math.floor(cols / 2)];
        const corner = cells[0];

        expect(middle.classList.contains('void')).toBe(false);
        expect(corner.classList.contains('void')).toBe(true);
    });
});

/**
 * A marker the party has already dealt with stops being drawn.
 *
 * The glyph comes from the authored `Room` template, which is read-only and knows nothing
 * about what has happened on it (ADR-004); whether it has been *resolved* lives on the
 * `MapInstance`. Nothing used to join the two, so a `?` kept its glyph after the search that
 * answered it and a chest stayed a chest after it was emptied — a cleared room looked
 * exactly like an untouched one.
 */
describe('resolved markers', () => {
    const markedRoom = (): Room => {
        const room = bigRoom();
        room.cells[5][5] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
        room.cells[5][7] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
        return room;
    };

    const renderMarked = (consumed: string[]) => {
        const map = instance();
        map.rooms[0].consumedPlacements = consumed;
        map.rooms[0].roomTemplateId = 'room_big';

        return render(
            <DungeonView
                instance={map}
                templates={new Map([['room_big', markedRoom()]])}
                charactersById={new Map()}
                centre={{ x: 6, y: 5 }}
            />
        );
    };

    /** Titles are how a cell says what it is, and the only handle a test has on one. */
    const titles = (container: HTMLElement) =>
        Array.from(container.querySelectorAll('.dungeon-cell'))
            .map(cell => cell.getAttribute('title'));

    it('draws an unresolved marker', () => {
        const { container } = renderMarked([]);
        expect(titles(container).some(title => title?.includes('Something lying here'))).toBe(true);
        expect(titles(container).some(title => title?.includes('A chest'))).toBe(true);
    });

    it('draws a resolved one as plain floor', () => {
        const { container } = renderMarked(['inst_r0:5,5']);
        expect(titles(container).some(title => title?.includes('Something lying here'))).toBe(false);
        // And only that one: the chest beside it is untouched.
        expect(titles(container).some(title => title?.includes('A chest'))).toBe(true);
    });

    it('clears every marker once they are all resolved', () => {
        const { container } = renderMarked(['inst_r0:5,5', 'inst_r0:7,5']);
        expect(titles(container).some(title => title?.includes('Something lying here'))).toBe(false);
        expect(titles(container).some(title => title?.includes('A chest'))).toBe(false);
    });

    /** The editor's words for a marker are the editor's; a player saw "Random Item on Floor". */
    it('names markers the way a player would', () => {
        const { container } = renderMarked([]);
        const all = titles(container).join('\n');
        expect(all).not.toMatch(/Random Item|Treasure Chest| on Floor/);
    });

    /** A consumed id belonging to another room instance must not clear this one's marker. */
    it('does not confuse markers between room instances', () => {
        const { container } = renderMarked(['other_r0:5,5']);
        expect(titles(container).some(title => title?.includes('Something lying here'))).toBe(true);
    });
});

describe('a creature on the map', () => {
    /**
     * Enemies showed no health anywhere, so thirty damage into a bat swarm there was no way
     * to tell how near it was to dropping. It is on the token and in the tooltip now.
     */
    const withHostile = (current: number, faction: 'hostile' | 'party' = 'hostile') => {
        const bat = { ...makeCharacter({ id: 'bat', name: 'Bat Swarm' }), maxHealth: 20, currentHealth: current };
        const map = {
            ...instance(),
            entities: [{
                id: 'e_bat', characterId: 'bat', position: { x: 30, y: 30 },
                roomInstanceId: 'inst_r0', faction
            }]
        };
        return render(
            <DungeonView
                instance={map}
                templates={new Map([['room_big', bigRoom()]])}
                charactersById={new Map([['bat', bat]])}
                centre={{ x: 30, y: 30 }}
            />
        );
    };

    const batCell = (container: HTMLElement) =>
        [...container.querySelectorAll<HTMLElement>('.dungeon-cell')]
            .find(cell => cell.getAttribute('title')?.startsWith('Bat Swarm')) as HTMLElement;

    it('says how hurt it looks', () => {
        expect(batCell(withHostile(20).container).getAttribute('title')).toMatch(/^Bat Swarm, unhurt/);
    });

    it('says so when it is nearly done', () => {
        expect(batCell(withHostile(4).container).getAttribute('title')).toMatch(/^Bat Swarm, badly hurt/);
    });

    it('draws a bar along its feet, as full as it is', () => {
        const fill = withHostile(10).container.querySelector<HTMLElement>('.figure-slot .figure-health .health-fill');
        expect(fill?.style.width).toBe('50%');
    });

    it('leaves the party to its portraits', () => {
        const cell = batCell(withHostile(10, 'party').container);
        expect(cell.getAttribute('title')).toMatch(/^Bat Swarm — /);
        expect(cell.querySelector('.token-health')).toBeNull();
        expect(cell.ownerDocument.querySelector('.figure-health')).toBeNull();
    });
});

describe('the movement range', () => {
    const reachable = [{ position: { x: 31, y: 30 }, cost: 1 }, { position: { x: 32, y: 30 }, cost: 2 }];

    const ringed = (showRange?: boolean) => render(
        <DungeonView
            instance={instance()}
            templates={new Map([['room_big', bigRoom()]])}
            charactersById={new Map()}
            centre={{ x: 30, y: 30 }}
            reachable={reachable}
            showRange={showRange}
        />
    ).container.querySelectorAll('.dungeon-cell.reachable').length;

    /** Blue rings round the party every step read as marking vision; the game turns them off. */
    it('is drawn only when asked for', () => {
        expect(ringed(false)).toBe(0);
        expect(ringed(true)).toBe(2);
    });
});

/**
 * A companion who is down is drawn where they fell. They used to vanish, and tending one meant
 * guessing the cell (the 2026-10-10 playtest).
 */
describe('a fallen companion', () => {
    it('lies where they fell, and says how to get them up', () => {
        const fallen = makeCharacter({ id: 'gwen', name: 'Gwenllian' });
        const map: MapInstance = {
            ...instance(),
            entities: [{
                id: 'e_gwen', characterId: 'gwen', position: { x: 30, y: 30 },
                roomInstanceId: 'inst_r0', faction: 'party', incapacitated: true
            }]
        };
        const { container } = render(
            <DungeonView
                instance={map}
                templates={new Map([['room_big', bigRoom()]])}
                charactersById={new Map([['gwen', fallen]])}
                centre={{ x: 30, y: 30 }}
            />
        );
        expect(container.querySelector('.entity-token.fallen')).not.toBeNull();
        expect(screen.getByTitle(/Gwenllian — down\. Tend them/)).toBeInTheDocument();
    });
});

/** The camera in a fight — `docs/Combat-Experience.md`, 6a. */
describe('a framed fight', () => {
    type Cell = { x: number; y: number };
    const draw = (centre: Cell, frame: Cell[] | undefined, onCellClick: (at: Cell) => void) => (
        <DungeonView
            instance={instance()}
            templates={new Map([['room_big', bigRoom()]])}
            charactersById={new Map()}
            centre={centre}
            frame={frame}
            onCellClick={onCellClick}
        />
    );
    const originOf = (container: HTMLElement, clicked: Cell[]) => {
        fireEvent.click(container.querySelector('.dungeon-cell')!);
        return clicked[clicked.length - 1];
    };

    it('holds still while everybody in it stays on screen', () => {
        const clicked: Cell[] = [];
        const push = (at: Cell) => { clicked.push(at); };
        const frame = [{ x: 30, y: 30 }, { x: 33, y: 31 }];
        const { container, rerender } = render(draw({ x: 30, y: 30 }, frame, push));
        const before = originOf(container, clicked);

        rerender(draw({ x: 33, y: 31 }, frame, push));
        expect(originOf(container, clicked)).toEqual(before);
    });

    it('moves to take everybody in when somebody leaves it', () => {
        const clicked: Cell[] = [];
        const push = (at: Cell) => { clicked.push(at); };
        const { container, rerender } = render(draw({ x: 30, y: 30 }, [{ x: 30, y: 30 }], push));
        const before = originOf(container, clicked);

        rerender(draw({ x: 30, y: 30 }, [{ x: 30, y: 30 }, { x: 40, y: 30 }], push));
        expect(originOf(container, clicked).x).toBeGreaterThan(before.x);
    });
});

/** What noticed the party (1a), and the numbers over whoever was hit (5b). */
describe('marks in a fight', () => {
    const goblin = makeCharacter({ id: 'gob', name: 'Goblin' });
    const map = (): MapInstance => ({
        ...instance(),
        entities: [{
            id: 'e_gob', characterId: 'gob', position: { x: 31, y: 30 },
            roomInstanceId: 'inst_r0', faction: 'hostile'
        }]
    });
    const draw = (props: Partial<React.ComponentProps<typeof DungeonView>> = {}) => (
        <DungeonView
            instance={map()}
            templates={new Map([['room_big', bigRoom()]])}
            charactersById={new Map([['gob', goblin]])}
            centre={{ x: 30, y: 30 }}
            {...props}
        />
    );

    it('marks whatever noticed the party, even where nobody can see', () => {
        const seen = render(draw({ alert: { at: { x: 31, y: 30 }, seen: true, key: 1 } }));
        expect(seen.container.querySelector('.notice-mark')?.textContent).toBe('!');
        seen.unmount();

        const dark = render(draw({
            explored: new Set(['30,30']),
            alert: { at: { x: 33, y: 30 }, seen: false, key: 2 }
        }));
        expect(dark.container.querySelector('.dungeon-cell.unseen .notice-mark')?.textContent).toBe('?');
    });

    it('floats the damage over whoever took it', () => {
        const before = new Map([['gob', goblin.currentHealth]]);
        const after = new Map([['gob', goblin.currentHealth - 4]]);
        const { container, rerender } = render(draw({ shownHealth: before }));
        expect(container.querySelector('.floater')).toBeNull();

        rerender(draw({ shownHealth: after }));
        expect(container.querySelector('.floater.hurt')?.textContent).toBe('−4');
    });
});

/** Party members and monsters as figures in place of their faces in circles. */
describe('figures', () => {
    it('draws a party member and a monster as figures, and anything not drawn yet as a token', () => {
        const base = makeCharacter({ id: 'mira', name: 'Mira' });
        const mira = {
            ...base,
            race: { ...base.race, id: 'human', name: 'Human' },
            characterClass: { ...base.characterClass, id: 'sorcerer', name: 'Sorcerer' },
            sex: 'female' as const
        };
        const goblin = makeCharacter({ id: 'gob', name: 'Goblin' });
        const ooze = makeCharacter({ id: 'ooze', name: 'Ooze' });
        const map: MapInstance = {
            ...instance(),
            entities: [
                { id: 'e_mira', characterId: 'mira', position: { x: 30, y: 30 }, roomInstanceId: 'inst_r0', faction: 'party' },
                { id: 'e_gob', characterId: 'gob', position: { x: 31, y: 30 }, roomInstanceId: 'inst_r0', faction: 'hostile' },
                { id: 'e_ooze', characterId: 'ooze', position: { x: 29, y: 30 }, roomInstanceId: 'inst_r0', faction: 'hostile' }
            ]
        };
        const { container } = render(
            <DungeonView
                instance={map}
                templates={new Map([['room_big', bigRoom()]])}
                charactersById={new Map<string, Character>([
                    ['mira', mira],
                    ['gob', { ...goblin, race: { ...goblin.race, id: 'goblin', name: 'Goblin' }, controlType: 'monster' as const }],
                    ['ooze', { ...ooze, race: { ...ooze.race, id: 'grey_ooze', name: 'Grey Ooze' }, controlType: 'monster' as const }]
                ])}
                centre={{ x: 30, y: 30 }}
                figureActions={{ e_mira: { kind: 'cast', at: Date.now() }, e_gob: { kind: 'melee', at: Date.now() } }}
            />
        );
        /* Drawn in the figure layer over the map, with a marker in its cell saying who stands there. */
        expect(container.querySelector('.figure-layer svg[aria-label="Human female Sorcerer, cast"]')).not.toBeNull();
        expect(container.querySelector('.dungeon-cell .entity-figure.party[aria-label]')).not.toBeNull();
        /* The goblin too, mid-blow, with its health along its feet. */
        expect(container.querySelector('.figure-layer svg[aria-label="Goblin male Goblin, melee"]')).not.toBeNull();
        expect(container.querySelector('.dungeon-cell .entity-figure.hostile[aria-label]')).not.toBeNull();
        expect(container.querySelector('.figure-slot .figure-health .health-fill')).not.toBeNull();
        /* A kind the figures cannot draw yet keeps its token. */
        expect(container.querySelectorAll('.entity-token.hostile')).toHaveLength(1);
        expect(container.querySelector('.entity-token.party')).toBeNull();
    });

    it('draws a townsperson as a figure facing the player, and nobody on ground not yet seen', () => {
        const room = bigRoom();
        room.cells[30][31] = { type: 'floor', walkable: true, placementType: 'npc_location', properties: { role: 'witness' } };
        const draw = (explored?: Set<string>) => (
            <DungeonView
                instance={instance()}
                templates={new Map([['room_big', room]])}
                charactersById={new Map()}
                centre={{ x: 30, y: 30 }}
                explored={explored}
                peopleAt={new Map([['31,30', { name: 'Wren Hale', title: 'a woman with a basket', role: 'witness' }]])}
            />
        );
        const { container, rerender } = render(draw());
        expect(container.querySelector('.figure-layer svg[aria-label="Human female witness, idle"]')).not.toBeNull();
        /* The cell keeps a marker saying who stands there, and no longer a portrait in a ring. */
        const marker = container.querySelector('.dungeon-cell .person-token.figured');
        expect(marker?.getAttribute('aria-label')).toBe('Wren Hale, a woman with a basket');
        expect(marker?.querySelector('.token-face')).toBeNull();

        rerender(draw(new Set(['30,30'])));
        expect(container.querySelector('.figure-layer svg')).toBeNull();
    });
});
