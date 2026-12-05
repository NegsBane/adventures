/**
 * The town designs the game ships with — the `town`-tagged rooms of
 * `public/assets/rooms.json`. See `../rooms.ts`.
 *
 * They were drawn as ASCII sketches in `Dwellings.ts` and its siblings and converted into these
 * rooms at build time; the asset file is the only copy now, and the editor's room screens are
 * where a design is drawn or changed.
 *
 * Ids are derived and stable — `element_inn_ell` is the same room across every run and every
 * build — so an edited inn is never overwritten and a design added later appears without
 * disturbing anything.
 */

import { Room } from '../../../room-editor/types/Room';
import { SHIPPED_ROOMS } from '../rooms';

export const BUILT_IN_ELEMENTS: Room[] = SHIPPED_ROOMS.filter(room => room.tags?.includes('town'));

export const BUILT_IN_IDS = new Set(BUILT_IN_ELEMENTS.map(room => room.id));

/** Which shipped town designs a list is missing. Matched on id alone. */
export const missingBuiltIns = (existing: Room[]): Room[] => {
    const have = new Set(existing.map(room => room.id));
    return BUILT_IN_ELEMENTS.filter(room => !have.has(room.id));
};

/** Fresh copies, safe to hand to something that may edit them. */
export const allBuiltIns = (): Room[] => BUILT_IN_ELEMENTS.map(room => ({
    ...room,
    cells: room.cells.map(row => row.map(cell => ({ ...cell }))),
    updatedAt: new Date()
}));
