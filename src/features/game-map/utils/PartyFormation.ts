/**
 * Walking as a party.
 *
 * Outside combat the player steers one character and the rest follow in single file, each
 * stepping into the tile the one ahead just left. It is the oldest convention in the genre
 * and it exists because the alternative — ordering four people around a corridor one at a
 * time — is tedious rather than tactical.
 *
 * ## The rule, in full
 *
 * Everyone shifts up one place. The first follower takes the leader's vacated tile, the
 * second takes the first's, and so on. That single rule gives all the behaviour asked for:
 *
 * - **Followers never block the leader.** They are not obstacles; callers exclude party
 *   members from passability checks while out of combat.
 * - **Walking into a follower reforms the line.** Stepping backwards onto the character
 *   behind you simply swaps you — the leader takes their tile, and they take the leader's,
 *   because the leader's vacated tile is exactly what the first follower moves into.
 * - **The line re-forms itself after a fight.** Combat scatters the party; the first step
 *   afterwards pulls the nearest follower onto the leader's tile and the queue rebuilds
 *   from wherever everyone ended up, with no separate regroup step.
 *
 * Note what is deliberately *not* here: no pathfinding for followers, and no check that a
 * follower's new tile is passable. Followers only ever occupy tiles the leader has just
 * stood on, so a reachable leader guarantees a reachable line.
 */

import { Position } from '../../room-editor/types/Room';

/**
 * Where the followers stand after the leader steps away from `leaderFrom`.
 *
 * Returns exactly as many positions as it was given, so the caller can zip the result
 * straight back onto its followers without length checks.
 */
export const advanceTrail = (leaderFrom: Position, followers: Position[]): Position[] =>
    followers.length === 0 ? [] : [leaderFrom, ...followers.slice(0, -1)];

/**
 * Bring a stored trail into line with the party's current size.
 *
 * The roster changes mid-run: a companion is recruited, someone is benched at the guild, a
 * member is left downed. Rather than tracking those events, the trail is reconciled against
 * the party on use. New followers start stacked on the leader and unspool into the queue as
 * it moves, which reads as them falling in — and extra entries are dropped.
 */
export const conformTrail = (
    trail: Position[],
    leader: Position,
    followerCount: number
): Position[] => {
    if (followerCount <= 0) return [];
    const kept = trail.slice(0, followerCount);
    return [
        ...kept,
        ...Array.from({ length: followerCount - kept.length }, () => ({ ...leader }))
    ];
};

/** True when two tiles are the same. */
export const samePosition = (a: Position, b: Position): boolean => a.x === b.x && a.y === b.y;
