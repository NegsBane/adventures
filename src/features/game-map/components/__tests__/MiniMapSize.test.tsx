/**
 * How large the two minimaps are in the corner of the map: the overland's half again as wide and
 * as high as it was, a place's twice, where the window has room; as they were in a small window
 * and in the dialog that shows them in large; and what is laid over them moves with them.
 */

import { act, render } from '@testing-library/react';
import { MiniMap } from '../MiniMap';
import { LocalMap } from '../LocalMap';
import { MapInLarge } from '../BigMap';
import { cornerFit, MiniMapSource, MINIMAP_CORNER_SCALE, MINIMAP_HEIGHT, MINIMAP_SCALE, MINIMAP_WIDTH } from '../../utils/MiniMap';
import { LOCAL_CORNER_ZOOM, LOCAL_MAX_HEIGHT, LOCAL_MAX_WIDTH, localScale } from '../../utils/LocalMap';
import { Biome } from '../../../world/types/Biome';
import { MapInstance } from '../../../world/types/World';
import { Room, RoomCell } from '../../../room-editor/types/Room';

const source: MiniMapSource = { explored: () => true, biomeAt: () => Biome.Grassland, locations: [] };

const resize = (width: number, height: number) => act(() => {
    Object.assign(window, { innerWidth: width, innerHeight: height });
    window.dispatchEvent(new Event('resize'));
});

const sizeOf = (container: HTMLElement): [number, number] => {
    const canvas = container.querySelector('canvas')!;
    return [parseFloat(canvas.style.width), parseFloat(canvas.style.height)];
};

const WINDOWS = { wide: [1440, 900], usual: [1280, 720], narrow: [800, 600], low: [1440, 560] } as const;

beforeEach(() => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterAll(() => {
    jest.restoreAllMocks();
    resize(1024, 768);
});

describe('how many times its unit a minimap in the corner is drawn', () => {
    const overland = { width: MINIMAP_WIDTH, height: MINIMAP_HEIGHT };
    const place = { width: LOCAL_MAX_WIDTH, height: LOCAL_MAX_HEIGHT };
    const of = ([width, height]: readonly [number, number]) => ({ width, height });

    it('is the most where the window has room', () => {
        expect(cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, overland, of(WINDOWS.wide))).toBe(3);
        expect(cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, overland, of(WINDOWS.usual))).toBe(3);
        expect(cornerFit(LOCAL_CORNER_ZOOM, 1, place, of(WINDOWS.wide))).toBe(2);
        expect(cornerFit(LOCAL_CORNER_ZOOM, 1, place, of(WINDOWS.usual))).toBe(2);
    });

    it('is what it used to be in a narrow or a low window, and never less', () => {
        expect(cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, overland, of(WINDOWS.narrow))).toBe(2);
        expect(cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, overland, of(WINDOWS.low))).toBe(2);
        expect(cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, overland, { width: 320, height: 480 })).toBe(2);
        expect(cornerFit(LOCAL_CORNER_ZOOM, 1, place, of(WINDOWS.narrow))).toBe(1);
        expect(cornerFit(LOCAL_CORNER_ZOOM, 1, place, { width: 320, height: 480 })).toBe(1);
    });

    it('is the most where there is no window to measure', () => {
        expect(cornerFit(3, 2, overland, null)).toBe(3);
    });
});

describe('the overland minimap', () => {
    it('has a star where the journey began, at the edge the way it lies when that is further off', () => {
        const { container, rerender } = render(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} start={{ x: 4, y: -3 }} />);
        expect(container.querySelector('.minimap-start svg')).not.toBeNull();
        expect(container.querySelector('.minimap-start.past')).toBeNull();
        rerender(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} start={{ x: 4000, y: 0 }} />);
        expect(container.querySelector('.minimap-start.past')).not.toBeNull();
        rerender(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} />);
        expect(container.querySelector('.minimap-start')).toBeNull();
    });

    it('is half again as wide and as high in the corner, with every tile three pixels', () => {
        resize(...WINDOWS.wide);
        const { container } = render(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} compass />);
        expect(sizeOf(container)).toEqual([MINIMAP_WIDTH * 3, MINIMAP_HEIGHT * 3]);
        expect(sizeOf(container)).toEqual([1.5 * MINIMAP_WIDTH * MINIMAP_SCALE, 1.5 * MINIMAP_HEIGHT * MINIMAP_SCALE]);
        /* The same piece of country: one pixel of the canvas for each tile, as many tiles as before. */
        expect(container.querySelector('canvas')!.width).toBe(MINIMAP_WIDTH);
        expect(container.querySelector('.minimap-compass')).not.toBeNull();
    });

    it('is as large at 1280 by 720, and as it was in a narrow window', () => {
        resize(...WINDOWS.usual);
        const view = render(<MiniMap source={source} partyPosition={{ x: 0, y: 0 }} />);
        expect(sizeOf(view.container)).toEqual([453, 333]);
        resize(...WINDOWS.narrow);
        expect(sizeOf(view.container)).toEqual([302, 222]);
    });

    it('keeps its marks on their tiles at the larger size', () => {
        resize(...WINDOWS.wide);
        const { container } = render(
            <MiniMap source={source} partyPosition={{ x: 0, y: 0 }} beacon={{ at: { x: 0, y: 0 }, label: 'Home' }} />);
        const beacon = container.querySelector('.minimap-beacon') as HTMLElement;
        /* The party is in the middle of the map, and so is a mark on its tile. */
        expect(parseFloat(beacon.style.left)).toBe(MINIMAP_WIDTH * 3 / 2);
        expect(parseFloat(beacon.style.top)).toBe(MINIMAP_HEIGHT * 3 / 2);
    });

    it('fills the window in large, with more of the country rather than bars beside it', () => {
        resize(...WINDOWS.wide);
        const town = { id: 'loc_city_0_0', name: 'Hartwell', kind: 'city' as const, position: { x: 5, y: 4 }, seed: 1, difficulty: 1, discovered: true, biome: Biome.Grassland };
        const { container, getByText, queryByText } = render(
            <MapInLarge.Provider value><MiniMap source={{ ...source, locations: [town] }} partyPosition={{ x: 0, y: 0 }} /></MapInLarge.Provider>);
        const [width, height] = sizeOf(container);
        expect(width / WINDOWS.wide[0]).toBeGreaterThan(0.85);
        expect(height / WINDOWS.wide[1]).toBeGreaterThan(0.65);
        expect(container.querySelector('canvas')!.width).toBeGreaterThan(MINIMAP_WIDTH);
        /* A pixel of one color in the corner, and a name here. */
        expect(getByText('Hartwell')).toBeTruthy();
        expect(queryByText('You')).toBeTruthy();
    });
});

describe('the minimap of a place', () => {
    const WIDTH = 40;
    const HEIGHT = 25;
    const room: Room = {
        id: 'room_hall', name: 'Hall', description: '',
        dimensions: { width: WIDTH, height: HEIGHT },
        cells: Array.from({ length: HEIGHT }, (_, y) => Array.from({ length: WIDTH }, (_, x): RoomCell =>
            (x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1 ? { type: 'wall', walkable: false } : { type: 'floor', walkable: true }))),
        createdAt: new Date(), updatedAt: new Date(), tags: [], difficulty: 1
    };
    const instance: MapInstance = {
        id: 'map_hall', locationId: 'loc_dungeon_1_1', name: 'Hall', level: 1, seed: 1,
        rooms: [{ instanceId: 'inst', roomTemplateId: room.id, origin: { x: 0, y: 0 }, exploredCells: [], consumedPlacements: [] }],
        connections: [],
        entities: [{ id: 'hero', characterId: 'hero', position: { x: 3, y: 3 }, roomInstanceId: 'inst', faction: 'party' }]
    };
    const templates = new Map([[room.id, room]]);
    const usual = localScale(WIDTH, HEIGHT);

    it('is twice as wide and as high in the corner: the same cells, each twice as large', () => {
        resize(...WINDOWS.wide);
        const { container } = render(<LocalMap instance={instance} templates={templates} label="Floor 1" />);
        expect(sizeOf(container)).toEqual([2 * WIDTH * usual, 2 * HEIGHT * usual]);
        expect(container.querySelector('canvas')!.width).toBe(WIDTH);
        const figure = container.querySelector('.local-map-figure') as HTMLElement;
        expect(parseFloat(figure.style.width)).toBe(2 * WIDTH * usual);
        expect(container.querySelector('.local-map-label')?.textContent).toBe('Floor 1');
    });

    it('is as large at 1280 by 720, and as it was in a narrow window', () => {
        resize(...WINDOWS.usual);
        const view = render(<LocalMap instance={instance} templates={templates} />);
        expect(sizeOf(view.container)).toEqual([2 * WIDTH * usual, 2 * HEIGHT * usual]);
        resize(...WINDOWS.narrow);
        expect(sizeOf(view.container)).toEqual([WIDTH * usual, HEIGHT * usual]);
    });

    it('fills the window in large with what the party knows, and names what is there', () => {
        resize(...WINDOWS.wide);
        const known = new Set(Array.from({ length: 6 * 6 }, (_, at) => `${2 + at % 6},${2 + Math.floor(at / 6)}`));
        const { container, getByText } = render(
            <MapInLarge.Provider value><LocalMap instance={instance} templates={templates} explored={known} /></MapInLarge.Provider>);
        const shown = container.querySelector('.local-map-window') as HTMLElement;
        /* Nearly as high or as wide as the window; it was a stamp in the middle of it. */
        const fills = Math.max(parseFloat(shown.style.width) / WINDOWS.wide[0], parseFloat(shown.style.height) / WINDOWS.wide[1]);
        expect(fills).toBeGreaterThan(0.6);
        expect(parseFloat(shown.style.width)).toBeLessThanOrEqual(WINDOWS.wide[0]);
        expect(parseFloat(shown.style.height)).toBeLessThanOrEqual(WINDOWS.wide[1]);
        expect(getByText('You')).toBeTruthy();
    });
});
