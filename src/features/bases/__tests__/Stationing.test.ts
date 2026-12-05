/**
 * Stationed members: leaving them at a base, taking them back, and where they stand.
 */

import {
    stationRefusal, stationMember, rejoinRefusal, rejoinMember, stationOf, stationedIds,
    reconcileStations, canStandAt, standingSpots, stationsAt
} from '../utils/Stationing';
import { createBase } from '../utils/Founding';
import { setTile, startingLayout } from '../utils/BaseTiles';
import { Base } from '../types/Base';
import { Biome } from '../../world/types/Biome';
import { createParty, validateParty, PARTY_LIMITS, Party } from '../../party/types/Party';

const founded = (): Base =>
    createBase({ partyId: 'p', position: { x: 40, y: -12 }, biome: Biome.Forest, worldSeed: 12345, day: 3, bases: [] });

const partyOf = (members: string[], reserve: string[] = []): Party =>
    createParty({ name: 'Test', memberIds: members, reserveIds: reserve });

const { exit, chest, campfire } = startingLayout();
const spot = { x: 3, y: 3 };

describe('leaving a member at a base', () => {
    it('takes them out of the party, puts a station on the base, and keeps the party valid', () => {
        const { party, base } = stationMember({ party: partyOf(['a', 'b']), base: founded(), characterId: 'b', day: 7, at: spot });
        expect(party.memberIds).toEqual(['a']);
        expect(party.marchingOrder).toEqual(['a']);
        expect(party.reserveIds).toEqual([]);
        expect(validateParty(party).valid).toBe(true);
        expect(stationsAt(base)).toEqual([{ characterId: 'b', since: 7, at: spot, role: null }]);
        expect(stationOf([base], 'b')?.base.id).toBe(base.id);
        expect(stationedIds([base])).toEqual(['b']);
    });

    it('never leaves the last active member behind', () => {
        expect(stationRefusal({ party: partyOf(['a']), bases: [founded()], characterId: 'a', name: 'Wren' }))
            .toMatch(/last of the party/);
        expect(stationRefusal({ party: partyOf(['a', 'b']), bases: [founded()], characterId: 'a', name: 'Wren' })).toBeNull();
    });

    it('asks a member on the guild\'s bench to rejoin the party first', () => {
        expect(stationRefusal({ party: partyOf(['a', 'b'], ['c']), bases: [founded()], characterId: 'c', name: 'Alda' }))
            .toMatch(/guild's bench.*Take them back into the party at a guild first/);
    });

    it('will not station somebody twice, or somebody not with the party', () => {
        const { party, base } = stationMember({ party: partyOf(['a', 'b', 'c']), base: founded(), characterId: 'b', day: 1, at: spot });
        expect(stationRefusal({ party, bases: [base], characterId: 'b', name: 'Bryn' })).toMatch(/already stationed at/);
        expect(stationRefusal({ party, bases: [base], characterId: 'z', name: 'Zed' })).toMatch(/not with the party/);
    });
});

describe('taking a stationed member back', () => {
    it('puts them back in the party, at the back of the line, and takes the station off', () => {
        const left = stationMember({ party: partyOf(['a', 'b']), base: founded(), characterId: 'b', day: 1, at: spot });
        expect(rejoinRefusal({ ...left, characterId: 'b', name: 'Bryn' })).toBeNull();
        const { party, base } = rejoinMember({ ...left, characterId: 'b' });
        expect(party.memberIds).toEqual(['a', 'b']);
        expect(party.marchingOrder).toEqual(['a', 'b']);
        expect(stationsAt(base)).toEqual([]);
    });

    it('refuses with a full party, or for somebody not stationed here', () => {
        const six = ['a', 'b', 'c', 'd', 'e', 'f'];
        /* Six, one of them left here, and a new one found since: full again. */
        const left = stationMember({ party: partyOf(six), base: founded(), characterId: 'f', day: 1, at: spot });
        const full = { ...left.party, memberIds: [...left.party.memberIds, 'h'], marchingOrder: [...left.party.marchingOrder, 'h'] };
        expect(full.memberIds).toHaveLength(PARTY_LIMITS.MAX_ACTIVE_MEMBERS);
        expect(rejoinRefusal({ party: full, base: left.base, characterId: 'f', name: 'Fen' })).toMatch(/party is full/);
        expect(rejoinRefusal({ party: left.party, base: left.base, characterId: 'a', name: 'Ash' })).toMatch(/not stationed here/);
    });
});

describe('a party and its bases that disagree', () => {
    it('trust the party: a member in both loses the station, and only that base is handed back', () => {
        const left = stationMember({ party: partyOf(['a', 'b', 'c']), base: founded(), characterId: 'b', day: 1, at: spot });
        expect(reconcileStations(left.party, [left.base])).toEqual([]);
        const [fixed] = reconcileStations(partyOf(['a', 'b', 'c']), [left.base]);
        expect(stationsAt(fixed)).toEqual([]);
    });
});

describe('where stationed members stand', () => {
    it('on cleared ground, not on the camp, a wall, or ground still to clear', () => {
        const base = founded();
        expect(canStandAt(base, spot)).toBe(true);
        [exit, chest, campfire].forEach(at => expect(canStandAt(base, at)).toBe(false));
        expect(canStandAt(base, { x: -3, y: 4 })).toBe(false);
        const walled = setTile(base, 0, spot, { state: 'built', built: 'timber_wall', recipe: 'wall', variant: 'timber' });
        expect(canStandAt(walled, spot)).toBe(false);
        const floored = setTile(base, 0, spot, { state: 'built', built: 'plank_floor', recipe: 'floor', variant: 'plank' });
        expect(canStandAt(floored, spot)).toBe(true);
    });

    it('where they were left, each on a tile of their own, and beside it if it is built over', () => {
        let party = partyOf(['a', 'b', 'c']);
        let base = founded();
        for (const id of ['b', 'c']) ({ party, base } = stationMember({ party, base, characterId: id, day: 1, at: spot }));
        const spots = standingSpots(base);
        expect(spots.get('b')).toEqual(spot);
        expect(spots.get('c')).not.toEqual(spot);
        expect(Math.max(Math.abs(spots.get('c')!.x - spot.x), Math.abs(spots.get('c')!.y - spot.y))).toBe(1);

        const walled = setTile(base, 0, spot, { state: 'built', built: 'timber_wall', recipe: 'wall', variant: 'timber' });
        const moved = standingSpots(walled);
        expect(moved.get('b')).not.toEqual(spot);
        expect(canStandAt(walled, moved.get('b')!)).toBe(true);
        expect(moved.get('b')).not.toEqual(moved.get('c'));
    });
});
