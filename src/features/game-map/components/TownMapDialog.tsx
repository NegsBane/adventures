/**
 * The town map: the whole settlement in one picture, over the play area.
 *
 * Asked for as a popup beside the minimap switch that *"will show the entire town — so, for
 * large towns, all of the quarters on one map"*, with more to come. Towns only: a dungeon is
 * meant to be found out by walking it, and a map of every floor would undo its fog.
 *
 * The drawing is `utils/TownMap.ts`; this is the frame round it. It fills most of the window and
 * the picture is scaled to fit whatever room it has, kept square-pixelled (`image-rendering:
 * pixelated`), so it grows and shrinks with the browser. Labels and the party's marker are laid
 * over the canvas in the same scaled space, so they stay on the ground they belong to.
 *
 * Closed by its button, by `Escape`, or by a click outside it. Opened, in a town, by `M` too.
 *
 * ## The people of the town
 *
 * Beside the map, everybody standing about in the town, every quarter of it, grouped by what
 * they do — the chapel's keeper under *Keeper of the chapel*, the townsfolk under *Townsperson*.
 * Each group folds away. Clicking a person marks where they stand on the map; one at a time,
 * and clicking them again clears it. Who they are comes from `peopleInTown`, the same draw the
 * street makes, so the name here is the name on the tooltip and in the conversation.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { useElementSize } from '../../../shared';
import { drawTownMap, peopleInTown, TownPerson } from '../utils/TownMap';

interface TownMapDialogProps {
    /** The settlement's name, for the title. */
    townName: string;
    /** Every map of the settlement, the core first. */
    quarters: MapInstance[];
    templates: Map<string, Room>;
    /** The quarter the party is in, which is labelled as such. */
    currentMapId: string | null;
    /** The run's seed, which names the townsfolk — see `peopleInTown`. */
    seed: number;
    onClose: () => void;
}

/** The group the townsfolk with no trade go under, listed last. */
const NO_TRADE = 'Townsperson';

/**
 * What to call a quarter on the map: *"the North Quarter"* rather than *"Bleakmoor, the North
 * Quarter"*, since the town's name is already the title. The core keeps the town's own name.
 */
const shortName = (townName: string) => (map: MapInstance): string =>
    map.name.startsWith(`${townName}, `) ? map.name.slice(townName.length + 2) : map.name;

export const TownMapDialog: React.FC<TownMapDialogProps> = ({
    townName, quarters, templates, currentMapId, seed, onClose
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    /* Who is marked on the map, and which groups are folded away. */
    const [marked, setMarked] = useState<string | null>(null);
    const [folded, setFolded] = useState<Set<string>>(() => new Set());

    const people = useMemo(
        () => peopleInTown(quarters, templates, seed),
        [quarters, templates, seed]
    );

    /* By trade, the trades in order and the townsfolk last; names in order within each. */
    const groups = useMemo(() => {
        const byTrade = new Map<string, TownPerson[]>();
        people.forEach(person => {
            const list = byTrade.get(person.trade) ?? [];
            list.push(person);
            byTrade.set(person.trade, list);
        });
        return [...byTrade.entries()]
            .map(([trade, list]) => ({ trade, list: [...list].sort((a, b) => a.name.localeCompare(b.name)) }))
            .sort((a, b) => (a.trade === NO_TRADE ? 1 : 0) - (b.trade === NO_TRADE ? 1 : 0)
                || a.trade.localeCompare(b.trade));
    }, [people]);

    const toggleGroup = (trade: string) => setFolded(previous => {
        const next = new Set(previous);
        if (next.has(trade)) next.delete(trade);
        else next.add(trade);
        return next;
    });
    const [stageRef, stage] = useElementSize<HTMLDivElement>();

    const drawing = useMemo(
        () => drawTownMap(quarters, templates, shortName(townName)),
        [quarters, templates, townName]
    );

    useEffect(() => {
        const context = canvasRef.current?.getContext('2d');
        // jsdom has no 2D context; the drawing itself is tested through `drawTownMap`.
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

    /* As large as the frame allows, keeping every cell square. */
    const scale = drawing && stage.width > 0 && stage.height > 0
        ? Math.min(stage.width / drawing.width, stage.height / drawing.height)
        : 0;

    const current = quarters.find(map => map.id === currentMapId);

    /* The marked person, where they are on the town map. */
    const markedPerson = people.find(person => person.id === marked) ?? null;
    const markedOffset = markedPerson && drawing ? drawing.offsets[markedPerson.mapId] : undefined;
    const markedAt = markedPerson && markedOffset
        ? { x: markedPerson.at.x + markedOffset.x, y: markedPerson.at.y + markedOffset.y }
        : null;

    const quarterOf = (mapId: string): string | null => {
        if (quarters.length <= 1) return null;
        const map = quarters.find(one => one.id === mapId);
        return map ? shortName(townName)(map) : null;
    };

    return (
        <div
            className="town-map-backdrop"
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section className="town-map-dialog" role="dialog" aria-modal="true" aria-label={`Map of ${townName}`}>
                <header className="town-map-header">
                    <h3>{townName}</h3>
                    {drawing && drawing.quarters.length > 1 && current && (
                        <span className="town-map-where">
                            You are in {shortName(townName)(current)} · {drawing.quarters.length} quarters
                        </span>
                    )}
                    <button
                        type="button"
                        className="panel-flyout-control"
                        aria-label="Close the town map"
                        title="Close (Esc)"
                        onClick={onClose}
                    >
                        ×
                    </button>
                </header>

                <div className="town-map-body">
                <div className="town-map-stage" ref={stageRef}>
                    {drawing ? (
                        <div
                            className="town-map-figure"
                            style={{
                                width: drawing.width * scale,
                                height: drawing.height * scale
                            }}
                        >
                            <canvas
                                ref={canvasRef}
                                className="town-map-canvas"
                                width={drawing.width}
                                height={drawing.height}
                                role="img"
                                aria-label={`Map of ${townName}, ${drawing.quarters.length} `
                                    + `${drawing.quarters.length === 1 ? 'quarter' : 'quarters'}.`}
                            />

                            {/* Quarter names, on the middle of each quarter's ground. */}
                            {drawing.quarters.length > 1 && drawing.quarters.map(quarter => (
                                <span
                                    key={quarter.instanceId}
                                    className={`town-map-label${quarter.instanceId === currentMapId ? ' here' : ''}`}
                                    style={{
                                        left: (quarter.centre.x + 0.5) * scale,
                                        top: (quarter.centre.y + 0.5) * scale
                                    }}
                                >
                                    {quarter.name}
                                </span>
                            ))}

                            {/*
                              * The streets into the next quarter, each end marked so it can be
                              * found at any size — one cell is a pixel or two across a whole town.
                              */}
                            {drawing.crossings.map(at => (
                                <span
                                    key={`crossing:${at.x},${at.y}`}
                                    className="town-map-crossing"
                                    title="A street into the next quarter"
                                    style={{
                                        left: (at.x + 0.5) * scale,
                                        top: (at.y + 0.5) * scale
                                    }}
                                />
                            ))}

                            {/* The ways out of town, the same diamond in the way-out green. */}
                            {drawing.exits.map(at => (
                                <span
                                    key={`exit:${at.x},${at.y}`}
                                    className="town-map-exit"
                                    title="A way out of town"
                                    style={{
                                        left: (at.x + 0.5) * scale,
                                        top: (at.y + 0.5) * scale
                                    }}
                                />
                            ))}

                            {/* The person picked from the list, with their name beside them. */}
                            {markedAt && markedPerson && (
                                <span
                                    className="town-map-person"
                                    style={{
                                        left: (markedAt.x + 0.5) * scale,
                                        top: (markedAt.y + 0.5) * scale
                                    }}
                                >
                                    <span className="town-map-person-name">
                                        {markedPerson.name}, {markedPerson.title}
                                    </span>
                                </span>
                            )}

                            {/* The party, ringed so it can be found at any size. */}
                            {drawing.party.slice(0, 1).map(at => (
                                <span
                                    key="party"
                                    className="town-map-party"
                                    title="You are here"
                                    style={{
                                        left: (at.x + 0.5) * scale,
                                        top: (at.y + 0.5) * scale
                                    }}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="town-map-empty">This town has not been drawn yet.</p>
                    )}
                </div>

                <aside className="town-map-people" aria-label={`People of ${townName}`}>
                    <h4>People · {people.length}</h4>
                    {groups.length === 0 && (
                        <p className="town-map-empty">Nobody is about.</p>
                    )}
                    {groups.map(({ trade, list }) => {
                        const open = !folded.has(trade);
                        return (
                            <section key={trade} className="town-map-group">
                                <button
                                    type="button"
                                    className="town-map-group-toggle"
                                    aria-expanded={open}
                                    onClick={() => toggleGroup(trade)}
                                >
                                    <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                                    <span className="town-map-group-name">{trade}</span>
                                    <span className="town-map-group-count">{list.length}</span>
                                </button>
                                {open && (
                                    <ul>
                                        {list.map(person => {
                                            const isMarked = person.id === marked;
                                            const where = quarterOf(person.mapId);
                                            return (
                                                <li key={person.id}>
                                                    <button
                                                        type="button"
                                                        className={`town-map-person-pick${isMarked ? ' marked' : ''}`}
                                                        aria-pressed={isMarked}
                                                        title={isMarked
                                                            ? 'Marked on the map. Click again to clear it.'
                                                            : 'Mark where they are on the map'}
                                                        onClick={() => setMarked(isMarked ? null : person.id)}
                                                    >
                                                        <span>{person.name}</span>
                                                        {where && <span className="town-map-person-where">{where}</span>}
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
                    White ring: you. Gold ring: the person picked from the list. Magenta diamond: a
                    street into the next quarter. Green diamond: a way out of town. Fawn: buildings;
                    grey lines: streets.
                </footer>
            </section>
        </div>
    );
};
