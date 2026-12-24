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
import { anchorBeyond, fromStage, Layout, layoutChanges, layoutOf, MARK_COLORS, placeOrder, Spot, spotsOf, toStage, openToSky } from '../utils/Places';
import { lookOfTownsperson } from '../utils/Looks';
import { stage } from '../utils/Stage';
import { LiveCanvas } from './LiveCanvas';

/** What else can be done with a cell close by: a base's work, a bed, a waypoint. */
export interface Offer { label: string; run: () => void }
/** The cells something would take if it went where the leader looks, and whether it can. */
export interface Aim { cells: Position[]; fits: boolean }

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
    chosen: Record<string, string>;
    onChange: (character: Character) => void;
    onLeave?: () => void;
    stationed?: Map<string, StationedFigure>;
    onSpeak?: (characterId: string) => void;
    offerAt?: (position: Position) => Offer | null;
    /** While something is being placed: what a cell close by would show. */
    aimAt?: (position: Position) => Aim;
    /** Cells with a frame on the ground: what is planned there, what is broken. */
    marked?: { planned: string[]; broken: string[] };
    /** Handed the way to cast a spell on the spot, for the buttons outside the picture. */
    castRef?: React.MutableRefObject<((spell: Spell) => string | null) | null>;
    /** Handed the cell the leader looks at, for skills that are tried on something. */
    aheadRef?: React.MutableRefObject<Position | null>;
}

/** How near, in cells, somebody has to be to stand on the stage, and how far before they leave it. */
const NEAR = 13;
const FAR = 18;

const away = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

type Task =
    | { kind: 'step'; at: Position }
    | { kind: 'defeat'; id: string; by: string | null }
    | { kind: 'down'; down: Set<string> }
    | { kind: 'use'; what: string };

/** The hour over a town, a quarter at a time: the light moves, but not at every step. */
const hourOf = (clock: number): number => Math.round(((7 + (clock % TOWN_DAY) / TOWN_DAY * 24) % 24) * 4) / 4;

/**
 * A town, a dungeon's floor or a base, live and in three dimensions: `DungeonView`'s place taken
 * by the engine's canvas. The map, the rules and the save stay `usePlaySession`'s; this tells the
 * stage what the map holds, and the play session what the party has done on the stage.
 */
export const LivePlace: React.FC<LivePlaceProps> = ({
    play, map, templates, charactersById, items, townClock = 0, weather, snowy = false, chosen,
    onChange, onLeave, stationed, onSpeak, offerAt, aimAt, marked, castRef, aheadRef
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
            stage.tell(placeOrder(map, layout, leader?.position ?? { x: layout.minX, y: layout.minY }, { hour, weather, snow: snowed ? 1 : 0 }));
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
    const todo = useTasks<Task>(task => {
        switch (task.kind) {
            case 'step': return play.moveTo(task.at, cells.current);
            case 'defeat': return play.defeat(task.id, task.by);
            case 'down': return play.setDown(task.down);
            case 'use': return use(task.what);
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
        return { at, cells: aim.cells, fits: aim.fits && !underfoot, underfoot };
    }, [aimAt, under]);

    /* ---- Frames on the ground ---- */
    const framed = useRef('');
    const frame = useCallback((ahead: Position) => {
        const here = laid.current?.layout;
        if (!here) return;
        const colors = new Map<string, string>();
        for (const key of marked?.planned ?? []) colors.set(key, MARK_COLORS.planned);
        for (const key of marked?.broken ?? []) colors.set(key, MARK_COLORS.broken);
        const aim = aimed(ahead);
        aim?.cells.forEach(({ x, y }) => colors.set(`${x},${y}`, aim.fits ? MARK_COLORS.fits : MARK_COLORS.refused));
        const cells = [...colors].map(([key, color]) => {
            const [x, y] = key.split(',').map(Number);
            return [...toStage(here, { x, y }), color];
        });
        const said = JSON.stringify(cells);
        if (said === framed.current) return;
        framed.current = said;
        stage.tell({ do: 'marks', cells });
    }, [marked, aimed]);

    /* What lies ahead of the leader, and whether something can be done with it. */
    const lookAhead = useCallback((x: number, y: number, yaw: number) => {
        const here = laid.current?.layout;
        if (!here) return;
        const ahead = fromStage(here, Math.floor(x - Math.sin(yaw) * 0.75), Math.floor(y - Math.cos(yaw) * 0.75));
        const under = fromStage(here, Math.floor(x), Math.floor(y));
        if (aheadRef) aheadRef.current = ahead;
        frame(ahead);
        const found = [ahead, under].map(at => ({ at, offer: offerAt?.(aimed(at)?.at ?? at) ?? null })).find(one => one.offer !== null);
        const key = found ? `${found.at.x},${found.at.y}` : '';
        const label = found?.offer?.label ?? '';
        const before = offered.current;
        if ((before?.key ?? '') === key && (before?.label ?? '') === label) {
            if (before && found?.offer) before.run = found.offer.run;
            return;
        }
        if (before) stage.tell({ do: 'unspot', id: `offer:${before.key}` });
        offered.current = found?.offer ? { key, label, run: found.offer.run } : null;
        if (found) stage.tell({ do: 'spot', id: `offer:${key}`, label, at: toStage(here, found.at), reach: 4.4 });
    }, [offerAt, aheadRef, frame, aimed]);

    const latest = useRef({ lookAhead, activeId: play.activeEntityId });
    latest.current = { lookAhead, activeId: play.activeEntityId };
    const breath = useRef(1);

    useEffect(() => stage.listen(report => {
        const here = laid.current?.layout;
        if (!here) return;
        switch (report.say) {
            case 'stands':
                cells.current.clear();
                offered.current = null;
                framed.current = '[]';
                setStandsFor(laid.current?.mapId ?? null);
                break;
            case 'cell': {
                const at = fromStage(here, report.x, report.y);
                cells.current.set(report.id, at);
                if (report.led) todo({ kind: 'step', at });
                break;
            }
            case 'pose':
                latest.current.lookAhead(report.x, report.y, report.yaw);
                if (Math.abs(report.wind - breath.current) > 0.04 || (report.wind >= 1) !== (breath.current >= 1)) {
                    breath.current = report.wind;
                    setWind(report.wind);
                }
                break;
            case 'use': todo({ kind: 'use', what: report.what }); break;
            default: break;
        }
    }), [todo]);

    useEffect(() => {
        if (!castRef) return undefined;
        castRef.current = spell => cast.cast(latest.current.activeId ?? '', spell);
        return () => { castRef.current = null; };
    }, [castRef, cast]);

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

    return (
        <LiveCanvas>
            {wind < 0.98 && <div className="live-wind" aria-label="Breath"><span style={{ width: `${Math.max(0, wind) * 100}%` }} /></div>}
            {released && <div className="live-hint">The world waits. Click it to go on.</div>}
        </LiveCanvas>
    );
};
