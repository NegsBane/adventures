/**
 * Dungeon designs by the part they build, and the range of their sizes — measured off the
 * shipped designs in `public/assets/rooms.json` (`BuiltInDungeonElements.ts`). These were
 * ASCII sketches until 2026-09-29.
 */

import { Room } from '../../../room-editor/types/Room';
import { BUILT_IN_DUNGEON_ELEMENTS } from './BuiltInDungeonElements';

/** Every shipped dungeon design. */
export const DUNGEON_TEMPLATES: Room[] = BUILT_IN_DUNGEON_ELEMENTS;

export const DUNGEON_TEMPLATES_BY_PART: Map<string, Room[]> =
    DUNGEON_TEMPLATES.reduce((index, room) => {
        const part = room.element?.partId;
        if (!part) return index;
        const existing = index.get(part);
        if (existing) existing.push(room);
        else index.set(part, [room]);
        return index;
    }, new Map<string, Room[]>());

export const dungeonTemplateBounds = {
    maxWidth: DUNGEON_TEMPLATES.reduce((w, room) => Math.max(w, room.dimensions.width), 0),
    maxHeight: DUNGEON_TEMPLATES.reduce((h, room) => Math.max(h, room.dimensions.height), 0),
    minWidth: DUNGEON_TEMPLATES.reduce((w, room) => Math.min(w, room.dimensions.width), Infinity),
    minHeight: DUNGEON_TEMPLATES.reduce((h, room) => Math.min(h, room.dimensions.height), Infinity)
};
