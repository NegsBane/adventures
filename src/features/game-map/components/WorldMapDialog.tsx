/**
 * The whole world the party knows, in one picture: every town, ruin and base on it, what each is, and the way there.
 *
 * Opened from the title bar, wherever the party is, or with Shift M. Drag to move, turn the wheel for closer or
 * farther. A marker says what its place is under the pointer, and keeps saying it once it is clicked: then the
 * party can set out from there, by the same rules as from the Travel list.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Position } from '../../room-editor/types/Room';
import { World, WorldLocation } from '../../world/types/World';
import { CHUNK_SIZE, generateChunk } from '../../world/utils/ChunkGeneration';
import { goalFor, isCleared } from '../../world/utils/DungeonGoals';
import { monsterRoster } from '../../character-builder/data/Roster';
import { Button, useElementSize } from '../../../shared';
import { Modal } from '../../../shared/components/Modal/Modal';
import { counted } from '../../../shared/utils/Words';
import { FastTravelDestination, fastTravelDays, tileDistance } from '../utils/FastTravel';
import { locationPicture } from '../utils/LocationPictures';
import { detailOf, whereOf } from '../utils/PlaceFacts';
import { chunksOf, extentOf, MapView, moved, paintChunk, toScreen, wholeView, zoomed } from '../utils/WorldMap';
import { Picture } from './Picture';
import { START_LABEL, StartStar } from './StartStar';
import '../styles/WorldMap.css';

interface WorldMapDialogProps {
    world: World;
    /** Chunks the party has seen, by key. */
    explored: string[];
    party: Position;
    destinations: FastTravelDestination[];
    /** What the party has been asked to do, and where. */
    jobs?: Array<{ title: string; locationId: string }>;
    cleared?: string[];
    /** Whether the party can set out from where it is. */
    enabled: boolean;
    onTravel: (location: WorldLocation) => void;
    onClose: () => void;
}

/** A place on the map. `afar`: seen, and never been to, so that the party cannot travel there by the list. */
type Marked = FastTravelDestination & { afar?: boolean };

type Kind = 'city' | 'dungeon' | 'base';
const KINDS: Array<{ id: Kind; label: string }> = [
    { id: 'city', label: 'Towns' }, { id: 'dungeon', label: 'Ruins and deeps' }, { id: 'base', label: 'Your bases' }
];
/** Whatever else can be entered is a ruin to the eye (`generateLocationMap`). */
const kindOf = (place: WorldLocation): Kind => (place.kind === 'city' || place.kind === 'base' ? place.kind : 'dungeon');

/** From so many pixels a tile on, the names stand beside the markers. */
const NAMED_FROM = 2.4;
/** Until the frame has said how large it is, and where nothing can: about a window. */
const BEFORE_MEASURED = { width: 1200, height: 640 };
/** How long painting may take of one frame, in ms: the map is there at once and fills in. */
const A_FRAME = 9;

export const WorldMapDialog: React.FC<WorldMapDialogProps> = ({
    world, explored, party, destinations, jobs = [], cleared, enabled, onTravel, onClose
}) => {
    const [frameRef, measured] = useElementSize<HTMLDivElement>();
    const frame = measured.width > 0 ? measured : BEFORE_MEASURED;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const chunks = useMemo(() => chunksOf(explored), [explored]);
    const extent = useMemo(
        () => extentOf(chunks, [party, world.origin, ...destinations.map(one => one.location.position)]),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- as it was when the map was opened: the ground must not move under it
        [chunks]
    );

    const [view, setView] = useState<MapView | null>(null);
    const seen = view ?? wholeView(extent, frame);
    const [shown, setShown] = useState<Record<Kind, boolean>>({ city: true, dungeon: true, base: true });
    const [pointed, setPointed] = useState<string | null>(null);
    const [picked, setPicked] = useState<string | null>(null);

    /* What stands on ground they have seen and is on no Travel list yet: M and the minimap show it, and this one did not. */
    const [sighted, setSighted] = useState<WorldLocation[]>([]);

    /* Painted once, from the party outward, a few chunks at a time. */
    useEffect(() => {
        const context = canvasRef.current?.getContext('2d');
        const far = (one: { cx: number; cy: number }) => Math.max(Math.abs(one.cx - party.x / CHUNK_SIZE), Math.abs(one.cy - party.y / CHUNK_SIZE));
        const waiting = [...chunks].sort((a, b) => far(b) - far(a));
        let next = 0;
        const paint = () => {
            const until = performance.now() + A_FRAME;
            const found: WorldLocation[] = [];
            while (waiting.length > 0 && performance.now() < until) {
                const { cx, cy } = waiting.pop()!;
                const chunk = generateChunk(world.seed, cx, cy);
                found.push(...chunk.locations);
                context?.putImageData(new ImageData(paintChunk(chunk), CHUNK_SIZE, CHUNK_SIZE),
                    cx * CHUNK_SIZE - extent.minX, cy * CHUNK_SIZE - extent.minY);
            }
            if (found.length > 0) setSighted(now => [...now, ...found]);
            if (waiting.length > 0) next = requestAnimationFrame(paint);
        };
        setSighted([]);
        paint();
        return () => cancelAnimationFrame(next);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- where the party stood when it was opened
    }, [chunks, extent, world.seed]);

    /* The wheel would scroll the page behind it: that can only be refused by a listener that says so. */
    const frameNode = useRef<HTMLDivElement | null>(null);
    const latest = useRef({ seen, frame });
    latest.current = { seen, frame };
    useEffect(() => {
        const node = frameNode.current;
        if (!node) return undefined;
        const onWheel = (event: WheelEvent) => {
            event.preventDefault();
            const { seen: now, frame: size } = latest.current;
            const box = node.getBoundingClientRect();
            setView(zoomed(now, Math.exp(-event.deltaY * 0.0015), { x: event.clientX - box.left, y: event.clientY - box.top }, size));
        };
        node.addEventListener('wheel', onWheel, { passive: false });
        return () => node.removeEventListener('wheel', onWheel);
    }, []);

    /* One function for good: a new one each time would measure the frame anew at every move. */
    const hold = useCallback((node: HTMLDivElement | null) => { frameRef(node); frameNode.current = node; }, [frameRef]);

    const drag = useRef<{ x: number; y: number; from: MapView; far: boolean } | null>(null);
    const middle = { x: frame.width / 2, y: frame.height / 2 };
    const onKey = (event: React.KeyboardEvent) => {
        const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key];
        if (step) setView(moved(seen, step[0], step[1], extent));
        else if (event.key === '+' || event.key === '=') setView(zoomed(seen, 1.35, middle, frame));
        else if (event.key === '-') setView(zoomed(seen, 1 / 1.35, middle, frame));
        else return;
        event.preventDefault();
        event.stopPropagation();
    };

    const all: Marked[] = useMemo(() => {
        const listed = new Set(destinations.map(one => one.location.id));
        return [...destinations, ...sighted.filter(one => !listed.has(one.id)).map(location => ({
            location,
            distance: tileDistance(party, location.position),
            days: fastTravelDays(party, location.position),
            here: false,
            afar: true
        }))];
    }, [destinations, sighted, party]);
    const places = all.filter(one => shown[kindOf(one.location)]);
    const told = places.find(one => one.location.id === (pointed ?? picked)) ?? null;
    const at = (tile: Position) => toScreen(tile, seen, frame);
    const [start, here] = [at(world.origin), at(party)];
    const count = (kind: Kind) => all.filter(one => kindOf(one.location) === kind).length;

    return createPortal(
        <Modal isOpen onClose={onClose} title={`${world.name}: the world you know`} size="fullscreen">
            <div className="world-map">
                <div className="world-map-bar">
                    {KINDS.filter(one => count(one.id) > 0).map(({ id, label }) => (
                        <label key={id} className={`world-map-kind ${id}`}>
                            <input type="checkbox" checked={shown[id]} onChange={() => setShown(now => ({ ...now, [id]: !now[id] }))} />
                            {label} <span className="world-map-count">{count(id)}</span>
                        </label>
                    ))}
                    <span className="world-map-hint">Drag to move, turn the wheel for closer or farther. Click a place to set out.</span>
                    <span className="world-map-zoom">
                        <Button variant="secondary" size="small" aria-label="Farther" onClick={() => setView(zoomed(seen, 1 / 1.35, middle, frame))}>−</Button>
                        <Button variant="secondary" size="small" aria-label="Closer" onClick={() => setView(zoomed(seen, 1.35, middle, frame))}>+</Button>
                        <Button variant="secondary" size="small" onClick={() => setView(null)}>All of it</Button>
                        <Button variant="secondary" size="small" onClick={() => setView({ x: party.x, y: party.y, scale: Math.max(seen.scale, 5) })}>Where you are</Button>
                    </span>
                </div>

                <div
                    ref={hold}
                    className="world-map-frame"
                    tabIndex={0}
                    role="group"
                    aria-label="Map of the world. Arrow keys move it, plus and minus zoom."
                    onKeyDown={onKey}
                    onPointerDown={event => {
                        if (event.button !== 0 || (event.target as HTMLElement).closest('button, .world-map-card')) return;
                        drag.current = { x: event.clientX, y: event.clientY, from: seen, far: false };
                        event.currentTarget.setPointerCapture?.(event.pointerId);
                    }}
                    onPointerMove={event => {
                        const now = drag.current;
                        if (!now) return;
                        const [dx, dy] = [event.clientX - now.x, event.clientY - now.y];
                        now.far = now.far || Math.abs(dx) + Math.abs(dy) > 4;
                        if (now.far) setView(moved(now.from, dx, dy, extent));
                    }}
                    onPointerUp={() => {
                        /* A click on the ground puts the card away; the end of a drag does not. */
                        if (drag.current && !drag.current.far) setPicked(null);
                        drag.current = null;
                    }}
                    onPointerCancel={() => { drag.current = null; }}
                >
                    <canvas
                        ref={canvasRef}
                        className="world-map-canvas"
                        width={extent.width}
                        height={extent.height}
                        style={{
                            transform: `translate(${frame.width / 2 + (extent.minX - seen.x) * seen.scale}px, ${frame.height / 2 + (extent.minY - seen.y) * seen.scale}px) scale(${seen.scale})`
                        }}
                        aria-hidden="true"
                    />
                    <span className="world-map-start" style={{ left: start.x, top: start.y }} title={START_LABEL}><StartStar /></span>
                    {places.map(({ location, afar }) => {
                        const spot = at(location.position);
                        const kind = kindOf(location);
                        const named = seen.scale >= NAMED_FROM || told?.location.id === location.id;
                        return (
                            <button
                                key={location.id}
                                type="button"
                                className={`world-map-place ${kind}${isCleared(cleared, location.id) ? ' done' : ''}${afar ? ' afar' : ''}${picked === location.id ? ' picked' : ''}`}
                                style={{ left: spot.x, top: spot.y }}
                                aria-label={location.name}
                                aria-pressed={picked === location.id}
                                onPointerEnter={() => setPointed(location.id)}
                                onPointerLeave={() => setPointed(null)}
                                onFocus={() => setPointed(location.id)}
                                onBlur={() => setPointed(null)}
                                onClick={() => setPicked(location.id)}
                            >
                                <Picture svg={locationPicture(location, true)} className="world-map-picture" />
                                {jobs.some(job => job.locationId === location.id) && <span className="world-map-job" aria-hidden="true">!</span>}
                                {named && <span className="world-map-name">{location.name}</span>}
                            </button>
                        );
                    })}
                    <span className="world-map-you" style={{ left: here.x, top: here.y }}>You</span>
                    {told && (
                        <PlaceCard
                            place={told}
                            start={world.origin}
                            jobs={jobs.filter(job => job.locationId === told.location.id).map(job => job.title)}
                            done={isCleared(cleared, told.location.id)}
                            enabled={enabled}
                            pinned={picked === told.location.id}
                            at={at(told.location.position)}
                            frame={frame}
                            onTravel={onTravel}
                        />
                    )}
                </div>
            </div>
        </Modal>,
        document.body
    );
};

/** What a place is. Beside its marker, on the side where there is room. */
const PlaceCard: React.FC<{
    place: Marked;
    start: Position;
    jobs: string[];
    done: boolean;
    enabled: boolean;
    /** Clicked, and not only pointed at: then it can be pressed. */
    pinned: boolean;
    at: Position;
    frame: { width: number; height: number };
    onTravel: (location: WorldLocation) => void;
}> = ({ place: { location, distance, days, here, afar }, start, jobs, done, enabled, pinned, at, frame, onTravel }) => {
    const goal = location.kind === 'dungeon' ? goalFor(location, monsterRoster()) : null;
    const detail = location.kind === 'base' ? 'Your own ground' : detailOf(location, start);
    return (
        <div
            className={`world-map-card${pinned ? ' pinned' : ''}${at.x > frame.width * 0.6 ? ' leftward' : ''}${at.y > frame.height * 0.6 ? ' upward' : ''}`}
            style={{ left: at.x, top: at.y }}
            role="status"
        >
            <strong>{location.name}</strong> <span className="world-map-where">{whereOf(location)}</span>
            {detail && <p>{detail}</p>}
            {goal && <p className="world-map-goal">{done ? `Finished — ${goal.title}` : goal.title}</p>}
            {jobs.map(title => <p key={title} className="world-map-work">Your job: {title}</p>)}
            <p>{here ? 'You are here.' : `${counted(distance, 'tile')} away, ${counted(days, 'day')} on the way.`}</p>
            {afar && <p className="world-map-hint">Only seen from afar. Once you have been there, you can set out for it from here.</p>}
            {!here && !afar && (pinned
                ? <Button variant="primary" size="small" disabled={!enabled} onClick={() => onTravel(location)}>Set out</Button>
                : <p className="world-map-hint">Click to set out.</p>)}
            {!here && !afar && pinned && !enabled && <p className="world-map-hint">You would have to be out on the road to set off. Leave here first.</p>}
        </div>
    );
};
