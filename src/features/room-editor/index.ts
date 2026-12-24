/**
 * Rooms — the grid every map in this game is made of.
 *
 * The folder is named after an editor that no longer lives here: the Room Editor has moved
 * to the editor tool. What stayed is the part 87 files in the game import — `Room`,
 * `RoomCell`, `CellType`, the placement vocabulary, and how a cell is drawn.
 *
 * Renaming the folder to match would touch every one of those imports for no gain, so the
 * name is left as history rather than as a description.
 */

export * from './types/Room';
export * from './utils/cellAppearance';
