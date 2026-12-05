/**
 * The dungeon designs the game ships with — the `dungeon`-tagged rooms of
 * `public/assets/rooms.json`. See `../rooms.ts`.
 *
 * Ids are stable (`element_d_hall_pillared`), so an edited crypt stays edited and a design
 * added later appears without disturbing anything. See `town/BuiltInElements.ts`, the same
 * view for settlements.
 */

import { Room } from '../../../room-editor/types/Room';
import { SHIPPED_ROOMS } from '../rooms';

export const BUILT_IN_DUNGEON_ELEMENTS: Room[] =
    SHIPPED_ROOMS.filter(room => room.tags?.includes('dungeon'));

export const BUILT_IN_DUNGEON_IDS = new Set(
    BUILT_IN_DUNGEON_ELEMENTS.map(room => room.id)
);

/** Which shipped dungeon designs a list is missing. Matched on id alone. */
export const missingDungeonBuiltIns = (existing: Room[]): Room[] => {
    const have = new Set(existing.map(room => room.id));
    return BUILT_IN_DUNGEON_ELEMENTS.filter(room => !have.has(room.id));
};
