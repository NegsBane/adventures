/**
 * Who of the party is in the live world.
 *
 * While nothing threatens the party, only the one the player leads is on the stage; the others come when a
 * fight begins and go when it is over (`native/Source/Company.cpp`). The stage says so with `away`. The game
 * still has all of them: their sheets, their spells, their place in the line. Somebody who is not on the
 * stage is simply with the leader.
 */

import { Position } from '../../room-editor/types/Room';

/**
 * Where everybody of the party stands, for a step of the leader: those on the stage where the stage last
 * said, those who are away on the cell the leader steps to.
 */
export const withThoseAway = (cells: Map<string, Position>, away: Set<string>, leaderAt: Position): Map<string, Position> => {
    if (away.size === 0) return cells;
    const all = new Map(cells);
    away.forEach(id => all.set(id, leaderAt));
    return all;
};
