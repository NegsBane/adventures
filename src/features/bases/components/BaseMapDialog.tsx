/**
 * The base map: a whole layer of a base in one picture, over the play area — the town map, for a
 * base (`game-map/components/TownMapDialog.tsx`), and in its frame.
 *
 * - **Every layer** the base has, one at a time, by a tab: the surface and every layer down.
 * - **The whole of it,** every chunk known, scaled to fit the window and kept square-pixelled,
 *   drawn in the minimap's colours (`LocalMap.renderLocalMap`) from the base's record, so a layer
 *   the party is not on is drawn too.
 * - **The party,** ringed, on the layer it is on.
 * - **Landmarks** beside it (`utils/BaseLandmarks.ts`), grouped and folding as the town map's
 *   people do: who is stationed where, production, stations, buildings, ways between layers, dens,
 *   hazard warnings and what is planned. Clicking one marks it on the map; again clears it.
 *
 * Closed by its button, by `Escape`, or by a click outside it. Opened at a base by its button, by
 * a click on the minimap, or by `M`.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Room } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { MapEntity, MapInstance } from '../../world/types/World';
import { useElementSize } from '../../../shared';
import { renderLocalMap, stitchRooms } from '../../game-map/utils/LocalMap';
import { Base } from '../types/Base';
import { compileBaseLayer } from '../data/BaseMap';
import { layersOf } from '../utils/BaseTiles';
import { layerName } from '../utils/Layers';
import { baseLandmarks, Landmark } from '../utils/BaseLandmarks';

interface BaseMapDialogProps {
    base: Base;
    /** The layer the party is on, which the map opens on. */
    depth: number;
    /** Who is standing on the party's layer: the party, and anything hostile. */
    entities: MapEntity[];
    people: Map<string, Character>;
    onClose: () => void;
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const BaseMapDialog: React.FC<BaseMapDialogProps> = ({ base, depth, entities, people, onClose }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [shown, setShown] = useState(depth);
    const [marked, setMarked] = useState<Landmark | null>(null);
    const [folded, setFolded] = useState<Set<string>>(() => new Set());
    const [stageRef, stage] = useElementSize<HTMLDivElement>();
    const layers = layersOf(base).map(one => one.depth);

    /* The layer, compiled from the record and laid out as one sheet. */
    const sheet = useMemo(() => {
        const compiled = compileBaseLayer(base, shown);
        const templates = new Map<string, Room>(compiled.rooms.map(one => [one.room.id, one.room]));
        const instance = {
            rooms: compiled.rooms.map(({ cx, cy, room }) => ({
                instanceId: `${cx},${cy}`, roomTemplateId: room.id, origin: { x: cx * 16, y: cy * 16 }, exploredCells: [], consumedPlacements: []
            }))
        } as unknown as MapInstance;
        return stitchRooms(instance, templates);
    }, [base, shown]);

    const here = shown === depth;
    const drawing = useMemo(() => {
        if (sheet.cells.length === 0) return null;
        const shift = (at: { x: number; y: number }) => ({ x: at.x - sheet.origin.x, y: at.y - sheet.origin.y });
        const onLayer = here ? entities : [];
        return renderLocalMap({
            cells: sheet.cells,
            entities: onLayer.map(one => ({ ...one, position: shift(one.position) })),
            partyIds: new Set(onLayer.filter(one => one.faction === 'party').map(one => one.id)),
            explored: null
        });
    }, [sheet, entities, here]);

    const groups = useMemo(() => baseLandmarks(base, shown, people), [base, shown, people]);
    const leader = here ? entities.find(one => one.faction === 'party' && !one.incapacitated) : undefined;

    useEffect(() => {
        const context = canvasRef.current?.getContext('2d');
        // jsdom has no 2D context; the drawing is the minimap's, tested through `renderLocalMap`.
        if (!context || !drawing) return;
        context.putImageData(new ImageData(drawing.pixels, drawing.width, drawing.height), 0, 0);
    }, [drawing]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    useEffect(() => { setMarked(null); }, [shown]);

    const scale = drawing && stage.width > 0 && stage.height > 0
        ? Math.min(stage.width / drawing.width, stage.height / drawing.height)
        : 0;
    const place = (at: { x: number; y: number }) => ({
        left: (at.x - sheet.origin.x + 0.5) * scale,
        top: (at.y - sheet.origin.y + 0.5) * scale
    });
    const toggleGroup = (group: string) => setFolded(previous => {
        const next = new Set(previous);
        if (next.has(group)) next.delete(group);
        else next.add(group);
        return next;
    });

    return (
        <div className="town-map-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
            <section className="town-map-dialog" role="dialog" aria-modal="true" aria-label={`Map of ${base.name}`}>
                <header className="town-map-header">
                    <h3>{base.name}</h3>
                    {layers.length > 1 && (
                        <span className="town-map-where" role="tablist" aria-label="Layers">
                            {layers.map(one => (
                                <button
                                    key={one}
                                    type="button"
                                    role="tab"
                                    aria-selected={one === shown}
                                    className={`town-map-group-toggle${one === shown ? ' marked' : ''}`}
                                    onClick={() => setShown(one)}
                                    title={one === depth ? 'The party is on this layer' : undefined}
                                >
                                    {capitalised(layerName(one))}{one === depth ? ' ·' : ''}
                                </button>
                            ))}
                        </span>
                    )}
                    <button type="button" className="panel-flyout-control" aria-label="Close the base map" title="Close (Esc)" onClick={onClose}>
                        ×
                    </button>
                </header>

                <div className="town-map-body">
                    <div className="town-map-stage" ref={stageRef}>
                        {drawing ? (
                            <div className="town-map-figure" style={{ width: drawing.width * scale, height: drawing.height * scale }}>
                                <canvas
                                    ref={canvasRef}
                                    className="town-map-canvas"
                                    width={drawing.width}
                                    height={drawing.height}
                                    role="img"
                                    aria-label={`Map of ${base.name}, ${layerName(shown)}, ${drawing.width} by ${drawing.height} tiles.`}
                                />
                                {marked && (
                                    <span className="town-map-person" style={place(marked.at)}>
                                        <span className="town-map-person-name">{marked.name}</span>
                                    </span>
                                )}
                                {leader && <span className="town-map-party" title="You are here" style={place(leader.position)} />}
                            </div>
                        ) : (
                            <p className="town-map-empty">Nothing is known of this layer yet.</p>
                        )}
                    </div>

                    <aside className="town-map-people" aria-label={`What is on ${layerName(shown)} of ${base.name}`}>
                        <h4>{capitalised(layerName(shown))}</h4>
                        {groups.length === 0 && <p className="town-map-empty">Nothing here yet but the ground.</p>}
                        {groups.map(({ group, items }) => {
                            const open = !folded.has(group);
                            return (
                                <section key={group} className="town-map-group">
                                    <button type="button" className="town-map-group-toggle" aria-expanded={open} onClick={() => toggleGroup(group)}>
                                        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                                        <span className="town-map-group-name">{group}</span>
                                        <span className="town-map-group-count">{items.length}</span>
                                    </button>
                                    {open && (
                                        <ul>
                                            {items.map(item => {
                                                const isMarked = marked?.id === item.id;
                                                return (
                                                    <li key={item.id}>
                                                        <button
                                                            type="button"
                                                            className={`town-map-person-pick${isMarked ? ' marked' : ''}`}
                                                            aria-pressed={isMarked}
                                                            title={isMarked ? 'Marked on the map. Click again to clear it.' : 'Mark where it is on the map'}
                                                            onClick={() => setMarked(isMarked ? null : item)}
                                                        >
                                                            <span>{item.name}</span>
                                                            {item.detail && <span className="town-map-person-where">{item.detail}</span>}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </section>
                            );
                        })}
                    </aside>
                </div>

                <footer className="town-map-legend">
                    White ring: you. Gold ring: what is picked from the list. White: your party; red: hostiles; amber: a
                    way between layers; green: the way out. Black: ground nobody has seen.
                </footer>
            </section>
        </div>
    );
};
