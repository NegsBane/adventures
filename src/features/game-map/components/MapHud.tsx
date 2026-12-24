/**
 * Everything pinned over the map: the heads-up layer.
 *
 * The map used to sit between two sidebars — the party on the left, the contextual cards on
 * the right — with the actions stacked under the party. Both columns are gone and the map
 * has the whole width; what they held is laid over its corners instead:
 *
 *   - **top left** — the date and season, and under them the party's portraits;
 *   - **top right** — the minimap, and under it the menu of cards;
 *   - **bottom left** — the log, in the corner under the portraits, and beside it the actions,
 *     running right and wrapping onto more rows;
 *   - **bottom right** — the map's own readout (on the overworld: discovered, chunks, sight).
 *
 * ## Why a render prop
 *
 * The HUD belongs to `GameMap` — it is built from the party, the session and the card list,
 * none of which a view has — but it has to be drawn *inside* each view's map area, because
 * that is the positioned box its corners are measured from, and only the view knows which
 * box that is. And two things in it do belong to the view: the minimap (a different one on
 * the overworld and in a location) and the readout. So the view calls a function it was
 * handed, passing its own parts, and `GameMap` returns the layer.
 *
 * The layer itself ignores the pointer; only the things on it take clicks, so the map
 * underneath stays playable everywhere nothing is drawn.
 */

import React from 'react';

/** What a view contributes to its own HUD. */
export interface MapHudParts {
    /** This view's minimap, or null when it has none to show (a location, mid-fight). */
    minimap: React.ReactNode;
    /** A few words about the map itself, for the lower-right corner. */
    readout?: React.ReactNode;
}

export type MapHudRenderer = (parts: MapHudParts) => React.ReactNode;

interface MapHudProps {
    /** Top-left: the date, and the party under it. */
    topLeft: React.ReactNode;
    /** Top-right, under the minimap: the menu of cards. */
    topRight: React.ReactNode;
    /** Bottom-left, in the corner: the log. See `LogCard`. */
    bottomLeft?: React.ReactNode;
    minimap: React.ReactNode;
    readout?: React.ReactNode;
    /** Where `PlayView` portals its actions — see `actionsSlot`. */
    actionsRef?: (node: HTMLDivElement | null) => void;
}

export const MapHud: React.FC<MapHudProps> = ({
    topLeft, topRight, bottomLeft, minimap, readout, actionsRef
}) => (
    <div className="map-hud">
        <div className="hud-top-left">{topLeft}</div>

        <div className="hud-top-right">
            {minimap}
            {topRight}
        </div>

        <div className="hud-bottom-left">
            {bottomLeft}
            <div className="hud-actions" ref={actionsRef} />
        </div>

        {readout && <div className="hud-bottom-right">{readout}</div>}
    </div>
);
