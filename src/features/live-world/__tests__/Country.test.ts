import { Biome } from '../../world/types/Biome';
import { Position } from '../../room-editor/types/Room';
import { countryAround } from '../utils/Country';

const town = { x: 100, y: 100 };
const [N, NE, E, SE, S, SW, W, NW] = [0, 1, 2, 3, 4, 5, 6, 7];

describe('the far country around a town', () => {
    it('is all meadows in the meadows', () => {
        const country = countryAround(town, () => Biome.Grassland);
        expect(country.here).toBe('grassland');
        expect(country.near).toEqual(Array(8).fill('grassland'));
        expect(country.mid).toEqual(Array(8).fill('grassland'));
        expect(country.far).toEqual(Array(8).fill('grassland'));
    });

    it('has the sea on the side where the sea is, from the north on clockwise', () => {
        /* A harbour: water from two tiles east of the town on. */
        const at = ({ x }: Position) => (x >= 102 ? Biome.Ocean : x === 101 || x === 100 ? Biome.Coast : Biome.Forest);
        const country = countryAround(town, at);
        expect(country.here).toBe('coast');
        expect(country.near[E]).toBe('ocean');
        expect(country.mid[E]).toBe('ocean');
        expect(country.far[E]).toBe('ocean');
        expect(country.near[W]).toBe('forest');
        expect(country.far[W]).toBe('forest');
        expect(country.far[NE]).toBe('ocean');
        expect(country.far[SW]).toBe('forest');
        /* Straight north and south runs the shore itself. */
        expect(country.near[N]).toBe('coast');
        expect(country.near[S]).toBe('coast');
    });

    it('counts the south as the south: y grows that way', () => {
        const at = ({ y }: Position) => (y > 104 ? Biome.Desert : Biome.Grassland);
        const country = countryAround(town, at);
        expect(country.near[S]).toBe('grassland');
        expect(country.mid[S]).toBe('desert');
        expect(country.far[S]).toBe('desert');
        expect(country.far[N]).toBe('grassland');
        expect(country.far[SE]).toBe('desert');
        expect(country.far[NW]).toBe('grassland');
    });

    it('sees mountains over what lies before them', () => {
        /* Meadows, and peaks only twenty tiles to the west and beyond: less than half of what lies that way. */
        const at = ({ x }: Position) => (x <= 80 ? Biome.Mountains : Biome.Grassland);
        const country = countryAround(town, at);
        expect(country.far[W]).toBe('mountains');
        expect(country.near[W]).toBe('grassland');
        expect(country.far[E]).toBe('grassland');
    });

    it('sees hills at the horizon, but no hills over the open sea', () => {
        const hilly = ({ y }: Position) => (y <= 80 ? Biome.Hills : Biome.Grassland);
        expect(countryAround(town, hilly).far[N]).toBe('hills');
        const islands = ({ y }: Position) => (y <= 80 ? Biome.Hills : y < 95 ? Biome.Ocean : Biome.Grassland);
        expect(countryAround(town, islands).far[N]).toBe('ocean');
    });

    it('says the same for the same town every time', () => {
        const at = ({ x, y }: Position) => [Biome.Forest, Biome.Hills, Biome.Swamp, Biome.Grassland][(x * 7 + y * 13) % 4];
        expect(countryAround(town, at)).toEqual(countryAround(town, at));
    });
});
