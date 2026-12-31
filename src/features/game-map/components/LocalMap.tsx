/**
 * The minimap for the map you are standing on, as an overlay in the corner of it.
 *
 * A canvas and nothing else; every rule about what colour a cell is lives in
 * `utils/LocalMap.ts`, which is pure. The same arrangement as the overworld's `MiniMap`, and
 * for the same two reasons: the rules stay testable without a rendering context, and drawing
 * twenty thousand cells as pixels is a canvas job rather than twenty thousand elements.
 *
 * ## Why a town needs one at all
 *
 * The main view fits about thirty cells by twenty on screen. A town quarter is up to 185 by
 * 109, and a city is nine of those. Walking one has been like reading a book through a
 * keyhole — you can see the shop in front of you and never the street it is on.
 */

import React, { useContext, useEffect, useRef, useMemo } from 'react';
import { Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { renderLocalMap, localScale, crossingsOn, exitsOn, stitchRooms, LOCAL_MAX_WIDTH, LOCAL_MAX_HEIGHT, LOCAL_CORNER_ZOOM } from '../utils/LocalMap';
import { cornerFit } from '../utils/MiniMap';
import { useViewport } from '../hooks/useViewport';
import { MapInLarge, TakenAbove } from './BigMap';
import { cellToFill, knownPart, landmarksOf, leadsOn, roomInDialog, sidesOf } from '../utils/MapInFull';
import { disguised } from '../utils/Fog';
import { isFound } from '../utils/Secrets';
import { spotsOf } from '../../live-world/utils/Places';

interface LocalMapProps {
    instance: MapInstance;
    templates: Map<string, Room>;
    /** What to call the place, for the label under it. */
    label?: string;
    /**
     * Cells the party has seen, keyed `"x,y"`. Absent means this place is not fogged.
     *
     * Handed down from the session rather than worked out here, for the reason the main
     * view takes it the same way: it depends on where the party has been and on what is in
     * their packs, and neither is a renderer’s business. See `utils/Fog.ts`.
     */
    explored?: Set<string> | null;
}

export const LocalMap: React.FC<LocalMapProps> = ({
    instance, templates, label, explored = null
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const large = useContext(MapInLarge);
    const above = useContext(TakenAbove);
    const viewport = useViewport();

    const room = useMemo(() => {
        const roomInstance = instance.rooms[0];
        return roomInstance ? templates.get(roomInstance.roomTemplateId) : undefined;
    }, [instance, templates]);

    /*
     * The streets into the next quarter, as magenta dots over the pixels — the town map's
     * colour for them. A dot rather than a pixel: one cell is one pixel on a quarter this size,
     * and a magenta pixel among the paving is not something anybody finds.
     */
    const crossings = useMemo(
        () => (room
            ? crossingsOn(instance, room.id)
                .filter(at => !explored || explored.has(`${at.x},${at.y}`))
            : []),
        [instance, room, explored]
    );

    /*
     * The ways out of a town, as green dots — the minimap's green for the way out, made big
     * enough to find, as the crossings are. One per gate, shown once any of it has been seen.
     */
    const exits = useMemo(
        () => (room && instance.locationId.startsWith('loc_city')
            ? exitsOn(room.cells)
                .filter(gate => !explored || gate.cells.some(at => explored.has(`${at.x},${at.y}`)))
                .map(gate => gate.at)
            : []),
        [instance, room, explored]
    );

    /* In large, by name, what the party has seen that can be used: the stairs, a chest, the way out. */
    const landmarks = useMemo(
        () => (large && instance.rooms.length === 1 ? landmarksOf(spotsOf(instance, templates, true), explored) : []),
        [large, instance, templates, explored]
    );
    /* Where a floor goes on into the dark. Not in a town: its map is no secret, and its streets lead everywhere. */
    const onward = useMemo(() => {
        if (!large || !room || instance.rooms.length !== 1 || instance.locationId.startsWith('loc_city')) return [];
        const passes = (at: { x: number; y: number }) => {
            const cell = room.cells[at.y]?.[at.x];
            return cell?.walkable === true && (cell.type !== 'secret_door' || isFound(instance, at));
        };
        return leadsOn({ width: room.cells[0]?.length ?? 0, height: room.cells.length }, passes, explored);
    }, [large, room, instance, explored]);
    const leader = instance.rooms.length === 1
        ? instance.entities.find(entity => entity.faction === 'party' && !entity.incapacitated)?.position
        : undefined;

    const drawn = useMemo(() => {
        if (!room) return null;

        const partyIds = new Set(
            instance.entities.filter(entity => entity.faction === 'party').map(entity => entity.id)
        );

        /*
         * A map of many rooms — a base, a room for every chunk — drawn as one sheet, and only
         * as much as the corner holds, centred on the party the way the overland's minimap is.
         * Drawing the first room alone left a base's minimap on its first chunk for good.
         */
        if (instance.rooms.length > 1) {
            const leader = instance.entities.find(entity => entity.faction === 'party' && !entity.incapacitated)
                ?? instance.entities.find(entity => entity.faction === 'party');
            const sheet = stitchRooms(instance, templates, leader
                ? { around: leader.position, width: LOCAL_MAX_WIDTH, height: LOCAL_MAX_HEIGHT }
                : undefined);
            const shift = (at: { x: number; y: number }) => ({ x: at.x - sheet.origin.x, y: at.y - sheet.origin.y });
            return renderLocalMap({
                cells: sheet.cells,
                heights: sheet.heights,
                entities: instance.entities.map(entity => ({ ...entity, position: shift(entity.position) })),
                partyIds,
                explored: explored ? new Set([...explored].map(key => {
                    const [x, y] = key.split(',').map(Number);
                    const at = shift({ x, y });
                    return `${at.x},${at.y}`;
                })) : explored
            });
        }

        return renderLocalMap({
            cells: disguised(room.cells, at => isFound(instance, at)), heights: room.heights, entities: instance.entities, partyIds, explored
        });
    }, [instance, room, templates, explored]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');

        // jsdom has no 2D context. Bailing keeps the component renderable in a test; the
        // colour rules are exercised against `renderLocalMap` directly.
        if (!canvas || !context || !drawn || drawn.width === 0) return;

        context.putImageData(new ImageData(drawn.pixels, drawn.width, drawn.height), 0, 0);
    }, [drawn]);

    if (!drawn || drawn.width === 0 || drawn.height === 0) return null;

    /*
     * In the corner: twice as wide and as high as it used to be, each cell twice as large, where
     * the window has room for that beside the portraits and over the log. In a small window the
     * size it always had. In large, what is known of it fills the window (`utils/MapInFull.ts`).
     */
    const usual = localScale(drawn.width, drawn.height);
    const part = large ? knownPart(explored, drawn.width, drawn.height) : { x: 0, y: 0, width: drawn.width, height: drawn.height };
    const scale = large ? cellToFill(part, roomInDialog(viewport, above + (onward.length > 0 ? 34 : 0)))
        : usual * cornerFit(LOCAL_CORNER_ZOOM, 1, { width: drawn.width * usual, height: drawn.height * usual }, viewport);

    const sides = sidesOf(landmarks, scale, part, onward, leader);

    return (
        <div className="local-map">
            <div className="local-map-window" style={{ width: part.width * scale, height: part.height * scale }}>
            <div
                className="local-map-figure"
                style={{
                    width: drawn.width * scale, height: drawn.height * scale,
                    ...(large ? { transform: `translate(${-part.x * scale}px, ${-part.y * scale}px)` } : {})
                }}
            >
                <canvas
                    ref={canvasRef}
                    className="local-map-canvas"
                    /*
                     * Resolution in cells, size in screen pixels — the same two-sizes trick the
                     * overworld minimap uses. Enlarging the second without touching the first is
                     * what keeps this a pixel map rather than a blurry photograph of one.
                     */
                    width={drawn.width}
                    height={drawn.height}
                    style={{ width: drawn.width * scale, height: drawn.height * scale }}
                    role="img"
                    aria-label={
                        `Map of ${label ?? instance.name}, ${drawn.width} by ${drawn.height} cells. `
                        + 'Your party white, hostiles red, ways to another map amber, the way out green.'
                        + (crossings.length > 0 ? ' Magenta dots: streets into the next quarter.' : '')
                        + (exits.length > 0 ? ' Green dots: the ways out of town.' : '')
                        + (explored ? ' Ground you have not explored is left dark.' : '')
                    }
                    title={
                        'White: your party. Red: hostiles. '
                        + 'Amber: a way to another floor or quarter. Green: the way out.'
                        + (crossings.length > 0 ? ' Magenta: a street into the next quarter.' : '')
                        + (exits.length > 0 ? ' Green dot: a way out of town.' : '')
                    }
                />
                {crossings.map(at => (
                    <span
                        key={`${at.x},${at.y}`}
                        className="local-map-crossing"
                        style={{ left: (at.x + 0.5) * scale, top: (at.y + 0.5) * scale }}
                    />
                ))}
                {exits.map(at => (
                    <span
                        key={`exit ${at.x},${at.y}`}
                        className="local-map-exit"
                        style={{ left: (at.x + 0.5) * scale, top: (at.y + 0.5) * scale }}
                    />
                ))}
                {onward.map(at => (
                    <span
                        key={`on ${at.x},${at.y}`}
                        className="local-map-onward"
                        style={{ left: (at.x + 0.5) * scale, top: (at.y + 0.5) * scale }}
                        role="img"
                        aria-label="Not explored yet: it goes on here"
                    >
                        ?
                    </span>
                ))}
                {landmarks.map(({ label: name, at }, index) => (
                    <span
                        key={`${name} ${at.x},${at.y}`}
                        className={`local-map-landmark ${sides[index]}`}
                        style={{ left: (at.x + 0.5) * scale, top: (at.y + 0.5) * scale }}
                    >
                        {name}
                    </span>
                ))}
                {large && leader && (
                    <span className="local-map-you" style={{ left: (leader.x + 0.5) * scale, top: (leader.y + 0.5) * scale }}>You</span>
                )}
            </div>
            </div>
            {onward.length > 0 && (
                <p className="local-map-key"><span className="local-map-onward" aria-hidden="true">?</span> It goes on here, and you have not been there yet.</p>
            )}
            {label && <span className="local-map-label">{label}</span>}
        </div>
    );
};
