import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Position, Room } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { MapInstance } from '../../world/types/World';
import { PlaySessionState } from '../../game-map/hooks/usePlaySession';
import { StationedFigure } from '../../game-map/components/DungeonView';
import { findPlacementAt } from '../../game-map/utils/Spawning';
import { TOWN_DAY } from '../../game-map/utils/Light';
import { Spell } from '../../magic/types/Spell';
import { hashSeed } from '../../../shared/utils/Rng';
import { Player, useLiveCast } from '../hooks/useLiveCast';
import { usePause } from '../hooks/useStageUp';
import { useTasks } from '../hooks/useTasks';
import { homesOf } from '../utils/Homes';
import { anchorBeyond, fromStage, GroundMark, Layout, layoutChanges, layoutOf, MARK_COLORS, marksOrder, placeOrder, Spot, spotsOf, toStage, openToSky } from '../utils/Places';
import { createArrival } from '../utils/Arrival';
import { withThoseAway } from '../utils/Company';
import { lookOfTownsperson } from '../utils/Looks';
import { stage } from '../utils/Stage';
import type { Country } from '../utils/Country';
import { listenForGains } from '../../game-map/utils/Gains';
import { floatOrders } from '../utils/Floats';
import { LiveCanvas } from './LiveCanvas';

/** What else can be done with a cell close by: a base's work, a bed, a waypoint. */
export interface Offer { label: string; run: () => void }
/** The cells something would take if it went where the leader looks, and whether it can. */
export interface Aim {
    cells: Position[];
    fits: boolean;
    /** Why it cannot go there, said as the work itself would say it. */
    why?: string | null;
    /** The kind of cell each of them would become, to show it standing there before it is built. */
    shows?: Array<string | undefined>;
}

interface LivePlaceProps {
    play: PlaySessionState;
    map: MapInstance;
    templates: Map<string, Room>;
    charactersById: Map<string, Character>;
    items: Item[];
    /** The town's own clock, for where its sun stands. */
    townClock?: number;
    weather?: string;
    /** Whether snow lies outside (`Places.snowLies`). */
    snowy?: boolean;
    /** What the map has around the place: under the sky it is seen beyond the last houses (`Country.ts`). */
    country?: Country;
    chosen: Record<string, string>;
    onChange: (character: Character) => void;
    onLeave?: () => void;
    stationed?: Map<string, StationedFigure>;
    onSpeak?: (characterId: string) => void;
    offerAt?: (position: Position) => Offer | null;
    /** While something is being placed: what a cell close by would show. */
    aimAt?: (position: Position) => Aim;
    /** Cells with a frame on the ground: what is planned there, what is broken. */
    marked?: { planned: string[]; broken: string[]; more?: GroundMark[] };
    /** Told the cell the leader looks at, whenever it is another one: where what is placed would go. */
    onAim?: (at: Position | null) => void;
    /** The cell the party works on, and when it last did: whoever is led swings at it. */
    working?: { at: Position; tick: number } | null;
    /** A word that rises over whoever is led: what a clear gave. */
    said?: { text: string; tick: number } | null;
    /** Shown over the picture: what can be done here, and what is being done. */
    overlay?: React.ReactNode;
    /** Handed the way to cast a spell on the spot, for the buttons outside the picture. */
    castRef?: React.MutableRefObject<((spell: Spell) => string | null) | null>;
    /** Handed the cell the leader looks at, for skills that are tried on something. */
    aheadRef?: React.MutableRefObject<Position | null>;
}

/** How near, in cells, somebody has to be to stand on the stage, and how far before they leave it. */
const NEAR = 13;
const FAR = 18;

const away = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** How long a swing at a tree or a wall takes, before the next one. */
const SWING_MS = 900;

type Task =
    | { kind: 'step'; at: Position; mapId: string }
    | { kind: 'defeat'; id: string; by: string | null }
    | { kind: 'down'; down: Set<string> }
    | { kind: 'use'; what: string }
    | { kind: 'broke'; at: Position; mapId: string };

/** The hour over a town, a quarter at a time: the light moves, but not at every step. */
const hourOf = (clock: number): number => Math.round(((7 + (clock % TOWN_DAY) / TOWN_DAY * 24) % 24) * 4) / 4;

/**
 * A town, a dungeon's floor or a base, live and in three dimensions: `DungeonView`'s place taken
 * by the engine's canvas. The map, the rules and the save stay `usePlaySession`'s; this tells the
 * stage what the map holds, and the play session what the party has done on the stage.
 */
export const LivePlace: React.FC<LivePlaceProps> = ({
    play, map, templates, charactersById, items, townClock = 0, weather, snowy = false, country, chosen,
    onChange, onLeave, stationed, onSpeak, offerAt, aimAt, marked, onAim, working, said, overlay, castRef, aheadRef
}) => {
    /* Which map the stage has up. Another one is not standing yet: whoever is there would come on in the old. */
    const [standsFor, setStandsFor] = useState<string | null>(null);
    const standing = standsFor === map.id;
    const [wind, setWind] = useState(1);
    const { paused, released } = usePause();

    /* The fighters' rest comes before their place: who joins them when a floor is first seen. */
    useEffect(() => { play.reinforce(); });

    /* ---- The floor ---- */
    /* Snow on the ground is settled as the party arrives: a whole town does not turn white in a blink. */
    const snow = useRef<{ mapId: string; lies: boolean } | null>(null);
    if (snow.current?.mapId !== map.id) snow.current = { mapId: map.id, lies: openToSky(map) && snowy };
    const snowed = snow.current.lies;
    const layout = useMemo(() => layoutOf(map, templates, snowed), [map, templates, snowed]);
    const laid = useRef<{ mapId: string; layout: Layout } | null>(null);
    /* Whether the stage has this place up yet: until then it still speaks of the one before. */
    const up = useRef(false);
    const arrival = useRef(createArrival());
    const leader = map.entities.find(one => one.id === play.activeEntityId)
        ?? map.entities.find(one => one.faction === 'party') ?? null;
    const outdoors = openToSky(map);
    /* Nobody camps at noon, and a fire wants the dark. */
    const hour = map.locationId === 'camp' ? 20.5 : outdoors ? hourOf(townClock) : 12;

    useEffect(() => {
        const before = laid.current;
        const changes = before?.mapId === map.id ? layoutChanges(before.layout, layout) : null;
        if (changes) {
            if (changes.length > 0) stage.tell(...changes);
        } else {
            setStandsFor(null);
            up.current = false;
            stage.tell(placeOrder(map, layout, leader?.position ?? { x: layout.minX, y: layout.minY }, { hour, weather, snow: snowed ? 1 : 0 }, homesOf(map, templates, layout), country));
        }
        laid.current = { mapId: map.id, layout };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the sky has its own effect, and where the leader stands is asked only once
    }, [map.id, layout]);

    useEffect(() => {
        if (standing) stage.tell({ do: 'sky', hour, weather: weather ?? 'clear', snow: snowed ? 1 : 0 });
    }, [standing, hour, weather, snowed]);

    /* ---- Who is there ---- */
    const onStage = useRef(new Set<string>());
    const players = useMemo((): Player[] => {
        const from = leader?.position;
        const near = (id: string, at: Position): boolean => {
            const shown = !!from && away(from, at) <= (onStage.current.has(id) ? FAR : NEAR);
            if (shown) onStage.current.add(id);
            else onStage.current.delete(id);
            return shown;
        };
        const crowds = new Map<string, number>();
        const fighters = map.entities.flatMap((one): Player[] => {
            const character = charactersById.get(one.characterId);
            if (!character) return [];
            if (one.faction === 'party') return [{ id: one.id, side: 'party', character, name: character.name }];
            const key = `${one.position.x},${one.position.y}`;
            const crowd = crowds.get(key) ?? 0;
            crowds.set(key, crowd + 1);
            /* One who has just fallen lies there a while; the stage takes them away. */
            if (!near(one.id, one.position)) return [];
            return [{
                id: one.id, side: one.faction === 'hostile' ? 'foes' : 'others', character, name: character.name,
                at: toStage(layout, one.position), crowd, yaw: (hashSeed(one.id) % 628) / 100,
                boss: character.name.includes(', '), roams: 3
            }];
        });
        const folk = [...play.peopleAt].flatMap(([key, person]): Player[] => {
            const [x, y] = key.split(',').map(Number);
            const id = `npc:${key}`;
            if (!near(id, { x, y }) || !findPlacementAt(map, templates, { x, y })) return [];
            return [{ id, side: 'others', name: person.name, ...lookOfTownsperson(person), at: toStage(layout, { x, y }), yaw: (hashSeed(key) % 628) / 100, talks: true, roams: 2 }];
        });
        const posted = [...(stationed ?? [])].flatMap(([key, one]): Player[] => {
            const [x, y] = key.split(',').map(Number);
            const id = `folk:${key}`;
            return near(id, { x, y })
                ? [{ id, side: 'others', character: one.character, name: one.name, at: toStage(layout, { x, y }), talks: true }] : [];
        });
        return [...fighters, ...folk, ...posted];
    }, [map, layout, charactersById, templates, play.peopleAt, stationed, leader?.position]);

    /* ---- What happens ---- */
    const cells = useRef(new Map<string, Position>());
    /** Who of the party is not on the stage: while nothing threatens, only the one who is led is there. */
    const hidden = useRef(new Set<string>());
    const todo = useTasks<Task>(task => {
        switch (task.kind) {
            case 'step': {
                /* Said on another floor, or where the party stands already: no step. */
                const here = leader?.position;
                if (task.mapId !== map.id || (here && here.x === task.at.x && here.y === task.at.y)) return;
                /* Whoever of the party is not on the stage goes where the leader goes. */
                return play.moveTo(task.at, withThoseAway(cells.current, hidden.current, task.at));
            }
            case 'defeat': return play.defeat(task.id, task.by);
            case 'down': return play.setDown(task.down);
            case 'use': return use(task.what);
            /* A chest that was smashed is opened: what it held is the party's, once (`usePlaySession.breakOpen`). */
            case 'broke': return task.mapId === map.id ? play.breakOpen(task.at) : undefined;
        }
    });

    const cast = useLiveCast({
        standing,
        players,
        items,
        chosen,
        paused,
        onChange,
        onSay: play.say,
        onDefeat: (foe, victor) => todo({ kind: 'defeat', id: foe.id, by: victor?.id ?? null }),
        onDown: down => todo({ kind: 'down', down }),
        onLead: play.lead
    });

    const offered = useRef<{ key: string; label: string; run: () => void } | null>(null);
    const use = (what: string) => {
        const [kind, id, key = ''] = what.split(':');
        const [x, y] = key.split(',').map(Number);
        const at = { x, y };
        if (kind === 'who') {
            if (id === 'npc') play.searchHere(at);
            else if (id === 'folk') onSpeak?.(stationed?.get(key)?.characterId ?? '');
            else cast.helpUp(what.slice(4));
        } else if (id === 'mark') play.searchHere(at);
        else if (id === 'board') play.readBoardAt(at);
        else if (id === 'leave') onLeave?.();
        else if (id === 'offer') {
            /* Whoever of the party stands where it goes makes room. */
            const cell = offered.current?.key.split(',').map(Number);
            const here = laid.current?.layout;
            const aim = cell && aimed({ x: cell[0], y: cell[1] });
            if (aim?.underfoot) return play.say('You are standing on the ground it would take. Step back first.', 'info');
            if (here && leader && aim?.fits) {
                const taken = new Set(aim.cells.map(one => `${one.x},${one.y}`));
                map.entities.filter(one => one.faction === 'party' && one.id !== leader.id).forEach((one, i) => {
                    const at = cells.current.get(one.id);
                    if (at && taken.has(`${at.x},${at.y}`)) stage.tell({ do: 'move', id: one.id, at: toStage(here, leader.position), crowd: i + 1 });
                });
            }
            offered.current?.run();
        }
    };

    /** Where what is being placed would go, lying away from the leader, and never under their own feet. */
    const under = leader?.position;
    const aimed = useCallback((ahead: Position): (Aim & { at: Position; underfoot: boolean }) | null => {
        const first = aimAt?.(ahead);
        if (!aimAt || !first || !under) return null;
        const at = anchorBeyond(under, ahead, first.cells);
        const aim = at.x === ahead.x && at.y === ahead.y ? first : aimAt(at);
        const underfoot = aim.cells.some(one => one.x === under.x && one.y === under.y);
        return { ...aim, at, fits: aim.fits && !underfoot, underfoot };
    }, [aimAt, under]);

    /* ---- Frames on the ground ---- */
    const framed = useRef('');
    const frame = useCallback((ahead: Position) => {
        const here = laid.current?.layout;
        if (!here) return;
        const marks: GroundMark[] = [
            ...(marked?.planned ?? []).map(key => ({ key, color: MARK_COLORS.planned })),
            ...(marked?.broken ?? []).map(key => ({ key, color: MARK_COLORS.broken })),
            ...(marked?.more ?? [])
        ];
        /* Where it fits it is shown standing there. Where it does not, something else is in its place. */
        const aim = aimed(ahead);
        aim?.cells.forEach(({ x, y }, i) => marks.push({
            key: `${x},${y}`, color: aim.fits ? MARK_COLORS.fits : MARK_COLORS.refused, ...(aim.fits && aim.shows?.[i] ? { shows: aim.shows[i] } : {})
        }));
        const order = marksOrder(here, marks);
        const said = JSON.stringify(order.cells);
        if (said === framed.current) return;
        framed.current = said;
        stage.tell(order);
    }, [marked, aimed]);

    /* What lies ahead of the leader, and whether something can be done with it. */
    const lookedAt = useRef<Position | null>(null);
    const lookAhead = useCallback((x: number, y: number, yaw: number) => {
        const here = laid.current?.layout;
        if (!here) return;
        const ahead = fromStage(here, Math.floor(x - Math.sin(yaw) * 0.75), Math.floor(y - Math.cos(yaw) * 0.75));
        const under = fromStage(here, Math.floor(x), Math.floor(y));
        if (aheadRef) aheadRef.current = ahead;
        frame(ahead);
        const found = [ahead, under].map(at => ({ at, offer: offerAt?.(aimed(at)?.at ?? at) ?? null })).find(one => one.offer !== null);
        const key = found ? `${found.at.x},${found.at.y}` : '';
        /* The cell a press of the key would be about, or the one looked at. */
        const looked = aimed(found?.at ?? ahead)?.at ?? found?.at ?? ahead;
        if (looked.x !== lookedAt.current?.x || looked.y !== lookedAt.current?.y) {
            lookedAt.current = looked;
            onAim?.(looked);
        }
        const label = found?.offer?.label ?? '';
        const before = offered.current;
        if ((before?.key ?? '') === key && (before?.label ?? '') === label) {
            if (before && found?.offer) before.run = found.offer.run;
            return;
        }
        if (before) stage.tell({ do: 'unspot', id: `offer:${before.key}` });
        offered.current = found?.offer ? { key, label, run: found.offer.run } : null;
        if (found) stage.tell({ do: 'spot', id: `offer:${key}`, label, at: toStage(here, found.at), reach: 4.4 });
    }, [offerAt, aheadRef, frame, aimed, onAim]);

    const latest = useRef({ lookAhead, activeId: play.activeEntityId, stood: leader?.position });
    latest.current = { lookAhead, activeId: play.activeEntityId, stood: leader?.position };
    const breath = useRef(1);

    useEffect(() => stage.listen(report => {
        const here = laid.current?.layout;
        if (!here) return;
        switch (report.say) {
            case 'stands':
                cells.current.clear();
                hidden.current.clear();
                offered.current = null;
                framed.current = '[]';
                lookedAt.current = null;
                up.current = true;
                if (latest.current.stood) arrival.current.came(latest.current.stood, performance.now());
                setStandsFor(laid.current?.mapId ?? null);
                break;
            case 'cell': {
                if (!up.current) break;
                const at = fromStage(here, report.x, report.y);
                cells.current.set(report.id, at);
                if (report.led && arrival.current.isStep(at, performance.now())) todo({ kind: 'step', at, mapId: laid.current!.mapId });
                break;
            }
            case 'away':
                if (report.on) {
                    hidden.current.add(report.id);
                    cells.current.delete(report.id);
                } else hidden.current.delete(report.id);
                break;
            case 'pose':
                latest.current.lookAhead(report.x, report.y, report.yaw);
                if (Math.abs(report.wind - breath.current) > 0.04 || (report.wind >= 1) !== (breath.current >= 1)) {
                    breath.current = report.wind;
                    setWind(report.wind);
                }
                break;
            case 'use': todo({ kind: 'use', what: report.what }); break;
            case 'broke':
                if (up.current && report.kind === 'chest') todo({ kind: 'broke', at: fromStage(here, report.x, report.y), mapId: laid.current!.mapId });
                break;
            default: break;
        }
    }), [todo]);

    /* What the party gains rises where it was gained: over the chest, the fallen, or whoever is led (`utils/Floats.ts`). */
    useEffect(() => listenForGains(news => {
        const here = laid.current?.layout;
        if (here && up.current) stage.tell(...floatOrders(news, news.where.cell ? toStage(here, news.where.cell) : undefined));
    }), []);

    useEffect(() => {
        if (!castRef) return undefined;
        castRef.current = spell => cast.cast(latest.current.activeId ?? '', spell);
        return () => { castRef.current = null; };
    }, [castRef, cast]);

    /* A portal has set the party down elsewhere on the same floor: the stage has yet to hear of it. */
    const stood = useRef<{ id: string; mapId: string; at: Position } | null>(null);
    useEffect(() => {
        const before = stood.current;
        stood.current = leader ? { id: leader.id, mapId: map.id, at: leader.position } : null;
        if (!standing || !leader || before?.id !== leader.id || before.mapId !== map.id || away(before.at, leader.position) <= 1) return;
        const said = cells.current.get(leader.id);
        if (said && said.x === leader.position.x && said.y === leader.position.y) return;
        arrival.current.came(leader.position, performance.now());
        stage.tell(...map.entities.filter(one => one.faction === 'party' && !one.incapacitated)
            .map(one => ({ do: 'move', id: one.id, at: toStage(layout, one.position) })));
    }, [standing, leader, map, layout]);

    /* ---- What can be used ---- */
    /* While something is being placed, the key that uses things places it, and nothing else. */
    const placing = aimAt !== undefined;
    const spots = useMemo(() => placing ? [] : spotsOf(map, templates, onLeave !== undefined), [map, templates, onLeave, placing]);
    const spotted = useRef(new Map<string, string>());
    useEffect(() => {
        if (!standing) {
            spotted.current.clear();
            return;
        }
        const said = (spot: Spot) => JSON.stringify([spot.label, spot.item]);
        const next = new Map(spots.map(spot => [spot.id, said(spot)]));
        spotted.current.forEach((_, id) => { if (!next.has(id)) stage.tell({ do: 'unspot', id }); });
        spots.forEach(({ id, at, ...rest }) => {
            if (spotted.current.get(id) !== next.get(id)) stage.tell({ do: 'spot', id, at: toStage(layout, at), ...rest });
        });
        spotted.current = next;
    }, [standing, spots, layout]);

    /* ---- Work that is seen ---- */
    /* Whoever is led swings at what the party works on, if they stand by it: not at every stroke, a swing takes its time. */
    const swung = useRef(0);
    const workedAt = working?.tick;
    useEffect(() => {
        const now = performance.now();
        if (!working || !standing || !leader || away(working.at, leader.position) > 1 || now - swung.current < SWING_MS) return;
        swung.current = now;
        stage.tell({ do: 'work' });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each stroke, wherever the leader stands then
    }, [workedAt]);

    const saidAt = said?.tick;
    useEffect(() => {
        if (said && standing && leader) stage.tell({ do: 'note', id: leader.id, note: said.text, color: '#FFE9A8', seconds: 2.4 });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each thing said
    }, [saidAt]);

    return (
        <LiveCanvas>
            {overlay}
            {wind < 0.98 && <div className="live-wind" aria-label="Breath"><span style={{ width: `${Math.max(0, wind) * 100}%` }} /></div>}
            {released && <div className="live-hint">The world waits. Click it to go on.</div>}
        </LiveCanvas>
    );
};
