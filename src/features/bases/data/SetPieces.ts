/**
 * Set pieces: small hand-designed places a base's chunks can hold — a ruined tower, a spring,
 * a cave entrance — that reward clearing toward them.
 *
 * ## Authored, not coded
 *
 * They are ordinary rooms in `public/assets/rooms.json`, the file Adventures-Editor writes,
 * tagged `base_set_piece` and with a `biome:<id>` tag for each biome they belong in. A new one
 * drawn in the editor with those tags is placed without a line of code changing. `void` cells
 * are see-through: the generated ground shows there.
 *
 * ## Placed during generation
 *
 * About one chunk in `SET_PIECE_ONE_IN` holds one, never the origin chunk or the eight round
 * it, so there is always some clearing to do to reach it. Which chunk, which piece and where
 * in the chunk all come from the base's seed, so a chunk holds the same piece every time.
 *
 * A set piece is made of the same uncleared ground as everything else: its walls and its water
 * block until cleared, its floor is quick to clear and stays its own floor once cleared. The
 * markers a room can carry — a chest, a spawn — are not placed yet; loot from ruins comes with
 * the *Clearing* section's yields.
 *
 * Because they are authored, editing a set piece changes it wherever it already stands. The
 * same is true of every town and dungeon design.
 */

import { CellType, Room, CELL_TYPES } from '../../room-editor/types/Room';
import { Biome } from '../../world/types/Biome';
import { hashLattice } from '../../world/utils/WorldNoise';
import { deriveSeed } from '../../../shared/utils/Rng';
import { SHIPPED_ROOMS } from '../../game-map/data/rooms';

export const SET_PIECE_TAG = 'base_set_piece';

/** About one chunk in this many holds a set piece. Placeholder for balancing. */
export const SET_PIECE_ONE_IN = 10;

/** How far from the origin chunk (in chunks, eight ways) a set piece may first stand. */
export const SET_PIECE_FROM = 2;

/** Every set piece the catalogue holds. */
export const setPieces = (rooms: Room[] = SHIPPED_ROOMS): Room[] =>
    rooms.filter(room => room.tags?.includes(SET_PIECE_TAG))
        .sort((a, b) => a.id.localeCompare(b.id));

/** The set pieces that belong in a biome. */
export const setPiecesFor = (biome: Biome, rooms?: Room[]): Room[] =>
    setPieces(rooms).filter(room => room.tags?.includes(`biome:${biome}`));

/** A set piece placed in a chunk: which, and its top-left corner within the chunk. */
export interface PlacedSetPiece {
    room: Room;
    at: { x: number; y: number };
}

/** The set piece in this chunk, if it holds one. Pure in its inputs. */
export const setPieceIn = (options: {
    seed: number;
    biome: Biome;
    depth: number;
    cx: number;
    cy: number;
    chunkSize: number;
    rooms?: Room[];
}): PlacedSetPiece | null => {
    const { seed, biome, depth, cx, cy, chunkSize } = options;
    /* The surface only, for now: the underground has tables of its own still to come. */
    if (depth !== 0) return null;
    if (Math.max(Math.abs(cx), Math.abs(cy)) < SET_PIECE_FROM) return null;

    const stream = deriveSeed(seed, `base:set_piece:layer:${depth}`);
    if (hashLattice(cx, cy, stream) >= 1 / SET_PIECE_ONE_IN) return null;

    const fitting = setPiecesFor(biome, options.rooms).filter(room =>
        room.dimensions.width <= chunkSize && room.dimensions.height <= chunkSize);
    if (fitting.length === 0) return null;

    const room = fitting[Math.floor(hashLattice(cx, cy, deriveSeed(stream, 'which')) * fitting.length)];
    const roomX = chunkSize - room.dimensions.width;
    const roomY = chunkSize - room.dimensions.height;
    return {
        room,
        at: {
            x: Math.floor(hashLattice(cx, cy, deriveSeed(stream, 'x')) * (roomX + 1)),
            y: Math.floor(hashLattice(cx, cy, deriveSeed(stream, 'y')) * (roomY + 1))
        }
    };
};

/**
 * The tile kind a set piece's cell is, for clearing: its floor is quick, its water is a
 * spring, its rock an outcrop, and anything else that blocks is old stonework.
 */
export const setPieceKind = (cell: CellType): string => {
    if (CELL_TYPES[cell]?.walkable) return 'set_piece_floor';
    if (cell === 'water') return 'spring';
    if (cell === 'rock') return 'rock_outcrop';
    if (cell === 'tree') return 'ancient_tree';
    return 'set_piece_wall';
};
