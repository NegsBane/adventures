/**
 * The overworld minimap, as an overlay in the corner of the map.
 *
 * A canvas and nothing else. Every rule about what colour a tile is lives in
 * `utils/MiniMap.ts`, which is a pure function; this pushes the bytes it returns into an
 * `ImageData` and gets out of the way.
 *
 * ## Why a canvas rather than the grid of divs the main view uses
 *
 * Arithmetic. The main view draws about six hundred tiles, each an element with a class, a
 * tooltip and a click handler. This draws sixteen thousand, one pixel each. Six hundred
 * elements is a map; sixteen thousand is a stalled browser.
 *
 * ## Why it sits on the map rather than in the sidebar
 *
 * It began as a sidebar card, which was wrong for a reason that only shows up in play: a
 * minimap answers "where am I in all this", and that question is asked *while looking at the
 * map*. In a tab it was a thing you went and consulted. In the corner it is peripheral vision.
 */

import React, { useContext, useEffect, useMemo, useRef } from 'react';
import { Position } from '../../room-editor/types/Room';
import {
    MiniMapSource, renderMiniMap, spanToFill, trackedNodesIn, windowAround, cornerFit, MINIMAP_WIDTH, MINIMAP_HEIGHT, MINIMAP_SCALE, MINIMAP_CORNER_SCALE
} from '../utils/MiniMap';
import { roomInDialog } from '../utils/MapInFull';
import { useViewport } from '../hooks/useViewport';
import { MapInLarge } from './BigMap';
import { START_LABEL, StartStar } from './StartStar';
import { Compass } from './Compass';

interface MiniMapProps {
    source: MiniMapSource;
    partyPosition: Position;
    /**
     * Kinds of resource node to mark, by id — the resource picked under the minimap, or from a
     * recipe's *Gathered* badge. Marked as rings over the pixels, the way a town's quarter
     * crossings are: one pixel among sixteen thousand is not something anybody finds.
     */
    tracked?: Set<string>;
    /**
     * A place to mark — a base, picked on the overview's *Show on the overland map*. A gold ring on
     * it, or at the edge of the minimap the way it lies when it is past it.
     */
    beacon?: { at: Position; label: string } | null;
    /** Where the world begins: a star there, or at the edge the way it lies. */
    start?: Position;
    /** Whether the compass shows in its corner: in the live world, where the player can look around. */
    compass?: boolean;
}

export const MiniMap: React.FC<MiniMapProps> = ({ source, partyPosition, tracked, beacon, start, compass = false }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    /*
     * In the corner of the map it is half again as large as it used to be, every tile three screen
     * pixels, where the window has room beside the portraits and over the log; in a small window
     * it is as large as it always was. In large it fills the dialog, with more of the country
     * beside what the corner shows (`spanToFill`), and the places have their names.
     */
    const large = useContext(MapInLarge);
    const viewport = useViewport();
    const { span, scale } = useMemo(() => (large ? spanToFill(roomInDialog(viewport)) : {
        span: { width: MINIMAP_WIDTH, height: MINIMAP_HEIGHT },
        scale: cornerFit(MINIMAP_CORNER_SCALE, MINIMAP_SCALE, { width: MINIMAP_WIDTH, height: MINIMAP_HEIGHT }, viewport)
    }), [large, viewport]);

    const marks = useMemo(
        () => (tracked ? trackedNodesIn(source, partyPosition, tracked, span) : []),
        [source, partyPosition, tracked, span]
    );
    const corner = windowAround(partyPosition, span);
    const shows = (at: Position) => at.x >= corner.minX && at.x <= corner.maxX && at.y >= corner.minY && at.y <= corner.maxY;

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');

        /*
         * Both are absent under jsdom, which has no 2D context at all. Bailing rather than
         * throwing keeps the component renderable anywhere — the colour rules are exercised
         * against `renderMiniMap` directly, so a no-op canvas costs nothing.
         */
        if (!canvas || !context) return;

        const pixels = renderMiniMap(source, partyPosition, span);
        context.putImageData(new ImageData(pixels, span.width, span.height), 0, 0);
    }, [source, partyPosition, span]);

    return (
        <div className="minimap-figure">
            <canvas
                ref={canvasRef}
                className="minimap-canvas"
                /*
                 * Two sizes, and the distinction is the whole trick. The `width`/`height`
                 * attributes are the canvas's own resolution — one pixel per tile, always. The
                 * style is how large it is drawn on screen. Enlarging the second without touching
                 * the first is what keeps this a pixel map rather than a blurry photograph of one.
                 */
                width={span.width}
                height={span.height}
                style={{
                    width: span.width * scale,
                    height: span.height * scale
                }}
                role="img"
                aria-label={
                    `Overworld minimap, ${span.width} by ${span.height} tiles, `
                    + `centered on ${partyPosition.x}, ${partyPosition.y}. `
                    + 'Towns magenta, roads pale tan, rivers light blue, dungeons and unexplored country black, your party white.'
                }
                title={
                    `${span.width} x ${span.height} tiles, one pixel each. `
                    + 'Magenta: town. Pale tan: road. Light blue: river. Black: dungeon, or country you have not had on screen.'
                    + (start ? ' Gold star: where your journey began.' : '')
                    + (tracked && tracked.size > 0 ? ` Yellow rings: the marked resource, ${marks.length} in sight.` : '')
                }
            />
            {start && (() => {
                const x = Math.max(corner.minX, Math.min(corner.maxX, start.x));
                const y = Math.max(corner.minY, Math.min(corner.maxY, start.y));
                const past = x !== start.x || y !== start.y;
                return (
                    <span
                        className={`minimap-start${past ? ' past' : ''}`}
                        role="img"
                        title={past ? `${START_LABEL} It lies further that way.` : START_LABEL}
                        aria-label={past ? 'Where your journey began, past the edge of the minimap' : 'Where your journey began'}
                        style={{ left: (x - corner.minX + 0.5) * scale, top: (y - corner.minY + 0.5) * scale }}
                    >
                        <StartStar />
                    </span>
                );
            })()}
            {beacon && (() => {
                const x = Math.max(corner.minX, Math.min(corner.maxX, beacon.at.x));
                const y = Math.max(corner.minY, Math.min(corner.maxY, beacon.at.y));
                const past = x !== beacon.at.x || y !== beacon.at.y;
                return (
                    <span
                        className={`minimap-beacon${past ? ' past' : ''}`}
                        title={past ? `${beacon.label}: further that way` : beacon.label}
                        aria-label={past ? `${beacon.label}, past the edge of the minimap` : beacon.label}
                        style={{ left: (x - corner.minX + 0.5) * scale, top: (y - corner.minY + 0.5) * scale }}
                    />
                );
            })()}
            {marks.map(at => (
                <span
                    key={`${at.x},${at.y}`}
                    className="minimap-resource"
                    style={{
                        left: (at.x - corner.minX + 0.5) * scale,
                        top: (at.y - corner.minY + 0.5) * scale
                    }}
                />
            ))}
            {/* A base is several tiles, and has its name once. */}
            {large && source.locations
                .filter(one => shows(one.position) && (one.kind !== 'base' || one.baseTile?.keep !== false))
                .map(one => (
                    <span
                        key={one.id}
                        className={`local-map-landmark${one.position.x > corner.minX + span.width * 0.8 ? ' leftward' : ''}`}
                        style={{ left: (one.position.x - corner.minX + 0.5) * scale, top: (one.position.y - corner.minY + 0.5) * scale }}
                    >
                        {one.name}
                    </span>
                ))}
            {large && (
                <span
                    className="local-map-you"
                    style={{ left: (partyPosition.x - corner.minX + 0.5) * scale, top: (partyPosition.y - corner.minY + 0.5) * scale }}
                >
                    You
                </span>
            )}
            {compass && <Compass />}
        </div>
    );
};
