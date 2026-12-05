/**
 * How a room cell looks.
 *
 * Extracted from RoomGrid so the editor and the in-game renderer paint cells identically —
 * a wall must not look like one thing in the editor and another in play. Pure functions,
 * no React, so both consumers and tests can use them freely.
 */

import { RoomCell, CELL_TYPES, PLACEMENT_TYPES } from '../types/Room';

export interface CellAppearance {
    /** Glyph drawn in the cell. */
    symbol: string;
    /** Foreground colour, chosen for contrast against `backgroundColor`. */
    color: string;
    backgroundColor: string;
    /** Present when the cell carries a placement marker; drawn as an inset outline. */
    outlineColor?: string;
    label: string;
}

/** Readable foreground for a hex background, via perceived brightness. */
export const getContrastColor = (backgroundColor: string): string => {
    const hex = backgroundColor.replace('#', '');
    const normalised = hex.length === 3
        ? hex.split('').map(char => char + char).join('')
        : hex;

    const r = parseInt(normalised.slice(0, 2), 16);
    const g = parseInt(normalised.slice(2, 4), 16);
    const b = parseInt(normalised.slice(4, 6), 16);

    if ([r, g, b].some(Number.isNaN)) return '#000000';

    // ITU-R BT.601 luma.
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness > 128 ? '#000000' : '#FFFFFF';
};

export interface CellAppearanceOptions {
    /**
     * Draw the cell as bare terrain, ignoring any marker on it.
     *
     * A marker is authored on the read-only `Room` template (ADR-004) while *whether it has
     * been resolved* lives on the `MapInstance`. Without this the two could never agree: a
     * chest stayed a chest after it was emptied and a `?` kept its glyph after the search
     * that answered it, so a cleared room looked exactly like an untouched one and the only
     * record of what you had already done was your own memory.
     *
     * The editor never passes it — there, every marker is authored and none is resolved.
     */
    hidePlacement?: boolean;
    /**
     * Draw this cell as plain wall, whatever it actually is.
     *
     * For a secret door the party has not noticed. The door is authored on the read-only
     * template and *whether it has been found* lives on the `MapInstance` — the same
     * split `hidePlacement` exists for, pointed the other way: that one hides something
     * that has been dealt with, this one hides something that has not been discovered.
     *
     * The editor never passes it. Somebody drawing a map is entitled to see what they
     * drew.
     */
    hidden?: boolean;
    /**
     * Whatever was shutting this cell has been dealt with.
     *
     * The same split as the two flags above, pointed at a third case: a gate and a locked
     * door are **authored** on the read-only template and *whether they have been opened*
     * lives on the `MapInstance`, so the template alone cannot tell the two apart. Without
     * it, a door the party picked kept its padlock for the rest of the run — reported as
     * exactly that.
     *
     * Not the same as `hidePlacement`, which rubs the marker out entirely. A door that has
     * been opened is still a door, and it is the only record on the map of what the party
     * did to the floor.
     *
     * The editor never passes it. There is no run, so nothing has been opened.
     */
    opened?: boolean;
    /**
     * Label the cell in the player's words rather than the author's — see `seenAs` on
     * `PLACEMENT_TYPES`. The marker is named alone, without *"on Floor"*: that suffix tells
     * a designer which terrain the marker was dropped on, and a player nothing.
     *
     * The editor never passes it.
     */
    forPlay?: boolean;
}

export const getCellAppearance = (
    cell: RoomCell,
    options: CellAppearanceOptions = {}
): CellAppearance => {
    /*
     * A secret door nobody has noticed is drawn as the wall it is pretending to be.
     *
     * Here rather than in the renderer, because *what a cell looks like* is exactly what
     * this function is for — and there are two renderers. The room editor never passes
     * `hidden`, which is right: somebody drawing a map is entitled to see what they drew.
     */
    const disguised = options.hidden;
    const cellType = CELL_TYPES[disguised ? 'wall' : cell.type];
    const backgroundColor = cellType?.color ?? '#DEB887';
    const placement = cell.placementType && !options.hidePlacement && !disguised
        ? PLACEMENT_TYPES[cell.placementType]
        : undefined;

    /*
     * The open face, where the marker has one and the caller says it is open.
     *
     * Falls back to the shut face rather than to nothing, so a marker that gains an
     * `opened` caller before it gains an open symbol draws as it always did instead of
     * vanishing.
     */
    const symbol = options.opened
        ? placement?.openSymbol ?? placement?.symbol
        : placement?.symbol;

    const name = options.opened
        ? placement?.openName ?? placement?.name
        : placement?.name;

    const terrain = cellType?.name ?? cell.type;
    const playerSays = (): string => {
        if (!placement) return terrain;
        if (options.opened && placement.openName) return placement.openName;
        if (placement.seenAs === null) return terrain;
        return placement.seenAs ?? name ?? terrain;
    };

    return {
        // A placement marker takes visual precedence over the underlying terrain.
        symbol: symbol ?? cellType?.symbol ?? '?',
        color: getContrastColor(backgroundColor),
        backgroundColor,
        outlineColor: placement?.color,
        label: disguised
            ? (cellType?.name ?? 'Wall')
            : options.forPlay
                ? playerSays()
                : placement
                    ? `${name} on ${terrain}`
                    : terrain
    };
};

/**
 * Whether a cell can be entered.
 *
 * Prefers the authored `walkable` flag, falling back to the cell type's default so that
 * older saved rooms missing the flag still behave sensibly.
 */
export const isCellWalkable = (cell: RoomCell | null | undefined): boolean => {
    if (!cell) return false;
    if (typeof cell.walkable === 'boolean') return cell.walkable;
    return CELL_TYPES[cell.type]?.walkable ?? false;
};
