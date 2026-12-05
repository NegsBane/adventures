import { advanceTrail, conformTrail, samePosition } from '../PartyFormation';
import { Position } from '../../../room-editor/types/Room';

const at = (x: number, y: number): Position => ({ x, y });

describe('advanceTrail', () => {
    it('has nothing to move for a solo party', () => {
        expect(advanceTrail(at(1, 1), [])).toEqual([]);
    });

    it('puts the first follower on the tile the leader just left', () => {
        expect(advanceTrail(at(5, 5), [at(4, 5)])).toEqual([at(5, 5)]);
    });

    it('shifts the whole line up one place', () => {
        const followers = [at(4, 5), at(3, 5), at(2, 5)];
        expect(advanceTrail(at(5, 5), followers)).toEqual([at(5, 5), at(4, 5), at(3, 5)]);
    });

    it('returns exactly as many positions as it was given', () => {
        [0, 1, 2, 5].forEach(count => {
            const followers = Array.from({ length: count }, (_, i) => at(i, 0));
            expect(advanceTrail(at(9, 9), followers)).toHaveLength(count);
        });
    });

    it('drops the last follower\'s old tile rather than growing the line', () => {
        // Two followers in, two out — the rearmost tile (3,5) is simply forgotten.
        expect(advanceTrail(at(5, 5), [at(4, 5), at(3, 5)])).toEqual([at(5, 5), at(4, 5)]);
    });

    /**
     * The leader walking backwards into the character behind them. The rule handles it with
     * no special case: the leader's vacated tile is exactly what the first follower takes,
     * so the two swap.
     */
    it('swaps leader and follower when the leader steps backwards', () => {
        const leaderAt = at(5, 5);
        const followerAt = at(4, 5);

        // The leader moves onto the follower's tile; the follower takes the leader's.
        expect(advanceTrail(leaderAt, [followerAt])).toEqual([leaderAt]);
    });

    it('keeps the line connected as the leader walks a corner', () => {
        let leader = at(0, 0);
        let followers = [at(0, 0), at(0, 0)];

        const steps = [at(1, 0), at(2, 0), at(2, 1), at(2, 2)];
        steps.forEach(next => {
            followers = advanceTrail(leader, followers);
            leader = next;
        });

        // Each follower stands where the one ahead of it stood a step earlier.
        expect(followers).toEqual([at(2, 1), at(2, 0)]);
        expect(leader).toEqual(at(2, 2));
    });

    it('only ever places followers on tiles the leader has stood on', () => {
        const visited = [at(0, 0)];
        let leader = at(0, 0);
        let followers = [at(0, 0), at(0, 0), at(0, 0)];

        [at(1, 0), at(1, 1), at(0, 1), at(0, 2)].forEach(next => {
            followers = advanceTrail(leader, followers);
            leader = next;
            visited.push(next);
        });

        followers.forEach(follower => {
            expect(visited).toContainEqual(follower);
        });
    });
});

describe('conformTrail', () => {
    it('is empty for a solo party, whatever was stored', () => {
        expect(conformTrail([at(1, 1), at(2, 2)], at(0, 0), 0)).toEqual([]);
    });

    it('leaves a correctly sized trail alone', () => {
        const trail = [at(1, 1), at(2, 2)];
        expect(conformTrail(trail, at(0, 0), 2)).toEqual(trail);
    });

    /** A companion was recruited: they start on the leader and fall into line. */
    it('pads a short trail with the leader\'s own tile', () => {
        expect(conformTrail([at(1, 1)], at(5, 5), 3)).toEqual([at(1, 1), at(5, 5), at(5, 5)]);
    });

    /** Someone was benched at the guild or left downed. */
    it('truncates a trail longer than the party', () => {
        expect(conformTrail([at(1, 1), at(2, 2), at(3, 3)], at(0, 0), 1)).toEqual([at(1, 1)]);
    });

    it('copes with no stored trail at all, as on an older save', () => {
        expect(conformTrail([], at(4, 7), 2)).toEqual([at(4, 7), at(4, 7)]);
    });

    it('copies the leader position rather than sharing it', () => {
        const leader = at(3, 3);
        const [padded] = conformTrail([], leader, 1);
        expect(padded).toEqual(leader);
        expect(padded).not.toBe(leader);
    });

    it('a new companion falls into line after a couple of steps', () => {
        // Recruited while the leader stands at (5,5), so both start stacked there.
        let leader = at(5, 5);
        let followers = conformTrail([], leader, 2);
        expect(followers).toEqual([at(5, 5), at(5, 5)]);

        [at(6, 5), at(7, 5)].forEach(next => {
            followers = advanceTrail(leader, followers);
            leader = next;
        });

        expect(leader).toEqual(at(7, 5));
        expect(followers).toEqual([at(6, 5), at(5, 5)]);
    });
});

describe('samePosition', () => {
    it('compares by value', () => {
        expect(samePosition(at(1, 2), at(1, 2))).toBe(true);
        expect(samePosition(at(1, 2), at(2, 1))).toBe(false);
    });
});
