/**
 * Every shipped room design — towns and dungeons — as the asset file holds them.
 *
 * ## One source: `public/assets/rooms.json`
 *
 * The designs were drawn as ASCII sketches in about twenty TypeScript files, converted to cell
 * grids by `npm run assets`, and copied a third time into the editor. The asset file is the only
 * copy now: the editor's room screens write it in place, the game fetches it at runtime, and
 * this module imports it for everything that needs the designs synchronously — the generators'
 * default libraries, the building footprints, tests. The sketch files are retired; the note on
 * the change is in the Change-Log for 2026-09-29.
 *
 * One import for both halves, because it is one file: `town/BuiltInElements.ts` and
 * `dungeon/BuiltInDungeonElements.ts` are views of it by tag.
 */

import { Room } from '../../room-editor/types/Room';
import designs from '../../../../public/assets/rooms.json';

export const SHIPPED_ROOMS: Room[] = designs as unknown as Room[];
