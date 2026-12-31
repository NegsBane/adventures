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
import { useLiveRaid } from '../hooks/useLiveRaid';
import { usePause } from '../hooks/useStageUp';
import { useTasks } from '../hooks/useTasks';
import { townOf, withYards } from '../utils/Yards';
import { fromStage, GroundMark, Layout, layoutChanges, layoutOf, MARK_COLORS, marksOrder, placeOrder, Spot, spotsOf, toStage, openToSky } from '../utils/Places';
import type { AimHere } from '../utils/Aiming';
import type { WorkKind } from '../types';
import { createArrival } from '../utils/Arrival';
import { withThoseAway } from '../utils/Company';
import { mannerOf } from '../utils/LiveCombat';
import { isDefender } from '../../bases/utils/Defenders';
import { Siege } from '../../bases/utils/RaiderObjectives';
import { lookOfCharacter, lookOfTownsperson, lookOfMount } from '../utils/Looks';
import { stage } from '../utils/Stage';
import type { Country } from '../utils/Country';
import { listenForGains } from '../../game-map/utils/Gains';
import { floatOrders } from '../utils/Floats';
import { useGuideOnStage } from '../hooks/useGuide';
import { useWalkAlong } from '../hooks/useWalkAlong';
import { Breath } from './Breath';
import { LiveCanvas } from './LiveCanvas';
import { Waiting } from './Waiting';
import { parked, Stock } from '../utils/Livestock';

/** What else can be done with a cell close by: a base's work, a bed, a waypoint. */
export interface Offer { label: string; run: () => void }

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
    /** While something is placed, with where it would go (`aimAt`). */
    offerAt?: (position: Position, aim?: AimHere) => Offer | null;
    /** While something is being placed: what a cell the leader looks at would show (`utils/Aiming.ts`). */
    aimAt?: (position: Position) => AimHere;
    /** Cells with a frame on the ground: what is planned there, what is broken. */
    marked?: { planned: string[]; broken: string[]; more?: GroundMark[] };
    /** Told the cell the leader looks at, whenever it is another one: where what is placed would go. */
    onAim?: (at: Position | null) => void;
    /** The cell the party works on, when it last did and what kind of work it is: whoever is led is seen doing it. */
    working?: { at: Position; tick: number; kind?: WorkKind } | null;
    /** How far off the party works, in cells (`bases/utils/Sites.LIVE_REACH`). */
    workReach?: number;
    /** A word that rises over whoever is led: what a clear gave. */
    said?: { text: string; tick: number } | null;
    /** Shown over the picture: what can be done here, and what is being done. */
    overlay?: React.ReactNode;
    /** Handed the way to cast a spell on the spot, for the buttons outside the picture. */
    castRef?: React.MutableRefObject<((spell: Spell) => string | null) | null>;
    /** Handed the cell the leader looks at, for skills that are tried on something. */
    aheadRef?: React.MutableRefObject<Position | null>;
    /** A raid under way here, or raiders left over from one (`hooks/useLiveRaid.ts`). */
    siege?: Siege | null;
    /** What a base keeps, and the party's horse and cart that wait there (`utils/Livestock.ts`). */
    stock?: Stock;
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
    onChange, onLeave, stationed, onSpeak, offerAt, aimAt, marked, onAim, working, workReach = 1, said, overlay, castRef, aheadRef, siege, stock
}) => {
    /* Which map the stage has up. Another one is not standing yet: whoever is there would come on in the old. */
    const [standsFor, setStandsFor] = useState<string | null>(null);
    const standing = standsFor === map.id;
    const { paused, released } = usePause();

    /* The fighters' rest comes before their place: who joins them when a floor is first seen. */
    useEffect(() => { play.reinforce(); });

    /* ---- The floor ---- */
    /* Snow on the ground is settled as the party arrives: a whole town does not turn white in a blink. */
    const snow = useRef<{ mapId: string; lies: boolean } | null>(null);
    if (snow.current?.mapId !== map.id) snow.current = { mapId: map.id, lies: openToSky(map) && snowy };
    const snowed = snow.current.lies;
    const { layout, mountAt } = useMemo(
        () => parked(withYards(map, templates, layoutOf(map, templates, snowed), snowed), stock),
        [map, templates, snowed, stock]
    );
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
            stage.tell(placeOrder(map, layout, leader?.position ?? { x: layout.minX, y: layout.minY }, { hour, weather, snow: snowed ? 1 : 0 }, townOf(map, templates, layout).homes, country));
        }
        laid.current = { mapId: map.id, layout };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the sky has its own effect, and where the leader stands is asked only once
    }, [map.id, layout]);

    useEffect(() => {
        if (standing) stage.tell({ do: 'sky', hour, weather: weather ?? 'clear', snow: snowed ? 1 : 0 });
    }, [standing, hour, weather, snowed]);

    /* The way to somebody, or out: asked for in the map's own cells (`utils/Guide.ts`). */
    useGuideOnStage(map.id, standing, at => toStage(layout, at));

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
            if (one.faction === 'party' && !isDefender(one.id)) return [{ id: one.id, side: 'party', character, name: character.name }];
            const key = `${one.position.x},${one.position.y}`;
            const crowd = crowds.get(key) ?? 0;
            crowds.set(key, crowd + 1);
            /*
             * Defenders hold the post they were given, and fight for the party from there; they are nobody whom
             * the player leads. They and the raiders are there wherever the party is: a raid goes on without it.
             */
            if (one.faction === 'party') {
                return [{
                    id: one.id, side: 'party', posted: true, character, name: character.name, at: toStage(layout, one.position), crowd,
                    armour: siege?.armour(one.characterId), roams: 1.5, sight: 20
                }];
            }
            const raids = siege?.raiders.includes(one.characterId) === true;
            /* One who has just fallen lies there a while; the stage takes them away. */
            if (!raids && !near(one.id, one.position)) return [];
            /* What comes for a camp's fire, or waylaid the party, has seen it already. Raiders left over stand idle. */
            const hunts = raids ? siege!.marching : map.locationId === 'camp' || map.locationId === 'wilderness';
            return [{
                ...(raids || hunts ? { hunts } : {}),
                ...(one.gentle ? { gentle: true } : {}),
                id: one.id, side: one.faction === 'hostile' ? 'foes' : 'others', character, name: character.name,
                at: toStage(layout, one.position), crowd, yaw: (hashSeed(one.id) % 628) / 100,
                boss: character.name.includes(', '), roams: 3
            }];
        });
        const folk = [...play.peopleAt].flatMap(([key, person]): Player[] => {
            const [x, y] = key.split(',').map(Number);
            const id = `npc:${key}`;
            if (!near(id, { x, y }) || !findPlacementAt(map, templates, { x, y })) return [];
            /* Those on the streets walk up and down; whoever keeps a shop stays in it. */
            const strolls = layout.kinds[(y - layout.minY) * layout.width + x - layout.minX] === 'path';
            return [{ id, side: 'others', name: person.name, ...(person.companion ? lookOfCharacter(person.companion) : lookOfTownsperson(person)), at: toStage(layout, { x, y }), yaw: (hashSeed(key) % 628) / 100, talks: true, roams: strolls ? 6 : 2 }];
        });
        const posted = [...(stationed ?? [])].flatMap(([key, one]): Player[] => {
            const [x, y] = key.split(',').map(Number);
            /* By who they are, not by where: they walk to their work in the morning and to the fire at night. */
            const id = `folk:${one.characterId}`;
            return near(id, { x, y }) ? [{
                id, side: 'others', character: one.character, name: one.name, at: toStage(layout, { x, y }), talks: true,
                /* Whoever is down lies where they are, to be seen and spoken to, and goes nowhere. */
                ...(one.character && one.character.currentHealth <= 0 ? {} : { goes: toStage(layout, one.place ?? { x, y }), work: one.work })
            }] : [];
        });
        const beasts = [
            ...(stock?.animals ?? []).map(one => ({ ...one, at: toStage(layout, one.at), roams: one.id.includes('hens') ? 3 : 2 })),
            ...(stock?.mount && mountAt ? [{ id: 'kept:mount', name: stock.mount.name, look: lookOfMount(stock.mount.id), at: mountAt, roams: 0.5 }] : [])
        ].flatMap(({ id, name, look, at, roams }): Player[] => (near(id, fromStage(layout, ...at))
            ? [{ id, side: 'others', name, look, at, roams, yaw: (hashSeed(id) % 628) / 100 }] : []));
        return [...fighters, ...folk, ...posted, ...beasts];
    }, [map, layout, mountAt, stock, charactersById, templates, play.peopleAt, stationed, leader?.position, siege]);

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
    useWalkAlong(standing, players);

    /* A camp for six is for six: on the road the others are taken as read, but around the fire they are there. */
    const camps = standing && map.locationId === 'camp';
    const company = players.filter(one => one.side === 'party' && !one.posted).map(one => one.id).join(' ');
    useEffect(() => {
        if (camps && company) stage.tell({ do: 'walkalong', ids: company.split(' '), seconds: 3600 });
    }, [camps, company]);

    /* ---- A raid ---- */
    const raiders = useMemo(() => players.filter(one => one.side === 'foes' && one.hunts !== undefined && one.character && one.character.currentHealth > 0)
        .map(one => ({ id: one.id, name: one.name, swift: Number(mannerOf(one.character!, items, null).swift) })), [players, items]);
    const against = players.filter(one => one.side === 'party' && one.character && one.character.currentHealth > 0).map(one => one.id);
    const { steps } = useLiveRaid({
        standing, paused, map, templates, siege, raiders, cells, against,
        toStage: at => toStage(layout, at), harm: cast.harm, onSay: play.say, onBreach: play.breach
    });

    const offered = useRef<{ key: string; label: string; run: () => void } | null>(null);
    const use = (what: string) => {
        const [kind, id, key = ''] = what.split(':');
        const [x, y] = key.split(',').map(Number);
        const at = { x, y };
        if (kind === 'who') {
            if (id === 'npc') play.searchHere(at);
            else if (id === 'folk') onSpeak?.(what.slice('who:folk:'.length));
            else cast.helpUp(what.slice(4));
        } else if (id === 'mark') play.searchHere(at);
        else if (id === 'trap') {
            /* With whichever of their skills is best at it. */
            const skill = play.skillOffersAt(at).find(one => one.use.id === 'disarm_trap')?.skills[0];
            if (skill) play.attemptSkill('disarm_trap', skill.id, at);
        }
        else if (id === 'way') play.takeWay(at, withThoseAway(cells.current, hidden.current, at));
        else if (id === 'board') play.readBoardAt(at);
        else if (id === 'leave') onLeave?.();
        else if (id === 'offer') {
            /* Whoever of the party stands where it goes makes room. */
            const cell = offered.current?.key.split(',').map(Number);
            const here = laid.current?.layout;
            const aim = cell && aimAt?.({ x: cell[0], y: cell[1] });
            /* No key is offered where it does not fit; asked again all the same, for what has changed since. */
            if (aim && !aim.fits) return play.say(aim.why ?? 'It cannot go there.', 'info');
            if (here && leader && aim && !aim.far) {
                const taken = new Set(aim.cells.map(one => `${one.x},${one.y}`));
                map.entities.filter(one => one.faction === 'party' && one.id !== leader.id).forEach((one, i) => {
                    const at = cells.current.get(one.id);
                    if (at && taken.has(`${at.x},${at.y}`)) stage.tell({ do: 'move', id: one.id, at: toStage(here, leader.position), crowd: i + 1 });
                });
            }
            offered.current?.run();
        }
    };

    /* ---- Frames on the ground ---- */
    const framed = useRef('');
    const frame = useCallback((aim: AimHere | null) => {
        const here = laid.current?.layout;
        if (!here) return;
        const marks: GroundMark[] = [
            ...(marked?.planned ?? []).map(key => ({ key, color: MARK_COLORS.planned })),
            ...(marked?.broken ?? []).map(key => ({ key, color: MARK_COLORS.broken })),
            ...(marked?.more ?? [])
        ];
        /* Where it fits it is shown standing there. Where it does not, something else is in its place. */
        aim?.cells.forEach(({ x, y }, i) => marks.push({
            key: `${x},${y}`, color: aim.fits ? MARK_COLORS.fits : MARK_COLORS.refused, ...(aim.fits && aim.shows?.[i] ? { shows: aim.shows[i] } : {})
        }));
        const order = marksOrder(here, marks);
        const said = JSON.stringify(order.cells);
        if (said === framed.current) return;
        framed.current = said;
        stage.tell(order);
    }, [marked]);

    /*
     * What the leader looks at, and whether something can be done with it: the cell the middle of the
     * view rests on (the stage's `aim`), and without one, looking at the sky or in a stage that does
     * not say, the cell one step ahead.
     */
    const viewed = useRef<Position | null>(null);
    const lookedAt = useRef<Position | null>(null);
    const lookAhead = useCallback((x: number, y: number, yaw: number) => {
        const here = laid.current?.layout;
        if (!here) return;
        const ahead = fromStage(here, Math.floor(x - Math.sin(yaw) * 0.75), Math.floor(y - Math.cos(yaw) * 0.75));
        const under = fromStage(here, Math.floor(x), Math.floor(y));
        if (aheadRef) aheadRef.current = ahead;
        const target = viewed.current ?? ahead;
        const aim = aimAt?.(target) ?? null;
        frame(aim);
        /* While something is placed the key is about that and nothing else, and only where it fits. */
        const found = (aim ? [{ at: target, offer: aim.fits ? offerAt?.(aim.at, aim) ?? null : null }]
            : [target, ahead, under].map(at => ({ at, offer: offerAt?.(at) ?? null }))).find(one => one.offer !== null);
        const key = found ? `${found.at.x},${found.at.y}` : '';
        /* The cell a press of the key would be about, or the one looked at. */
        const looked = found?.at ?? target;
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
        if (found) stage.tell({ do: 'spot', id: `offer:${key}`, label, at: toStage(here, found.at), reach: Math.max(4.4, 3 + 4.3 * away(found.at, under)) });
    }, [offerAt, aheadRef, frame, aimAt, onAim]);

    const posed = useRef<[number, number, number] | null>(null);
    const latest = useRef({ lookAhead, activeId: play.activeEntityId, stood: leader?.position, say: play.say });
    latest.current = { lookAhead, activeId: play.activeEntityId, stood: leader?.position, say: play.say };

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
                viewed.current = null;
                up.current = true;
                if (latest.current.stood) arrival.current.came(latest.current.stood, performance.now());
                setStandsFor(laid.current?.mapId ?? null);
                break;
            case 'cell': {
                if (!up.current) break;
                const at = fromStage(here, report.x, report.y);
                cells.current.set(report.id, at);
                steps(report.id, at);
                if (report.led && arrival.current.isStep(at, performance.now())) todo({ kind: 'step', at, mapId: laid.current!.mapId });
                break;
            }
            case 'away':
                if (report.on) {
                    hidden.current.add(report.id);
                    cells.current.delete(report.id);
                } else hidden.current.delete(report.id);
                break;
            case 'aim':
                if (!up.current) break;
                viewed.current = report.x < 0 ? null : fromStage(here, report.x, report.y);
                if (posed.current) latest.current.lookAhead(...posed.current);
                break;
            case 'pose':
                posed.current = [report.x, report.y, report.yaw];
                latest.current.lookAhead(report.x, report.y, report.yaw);
                break;
            case 'use': todo({ kind: 'use', what: report.what }); break;
            case 'edge':
                if (up.current) latest.current.say(report.of === 'sea' ? 'Too deep, and too far to swim.' : 'This is as far as it goes here. The way out is by a gate, or back the way the party came.', 'info');
                break;
            case 'broke':
                if (up.current && report.kind === 'chest') todo({ kind: 'broke', at: fromStage(here, report.x, report.y), mapId: laid.current!.mapId });
                break;
            default: break;
        }
    }), [todo, steps]);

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
    /*
     * Whoever is led is seen at what the party works on, if they are near it, with the tool for it in
     * hand: not at every stroke, a swing takes its time.
     */
    const swung = useRef(0);
    const workedAt = working?.tick;
    useEffect(() => {
        const now = performance.now();
        if (!working || !standing || !leader || away(working.at, leader.position) > workReach || now - swung.current < SWING_MS) return;
        swung.current = now;
        stage.tell({ do: 'work', ...(working.kind ? { kind: working.kind, at: toStage(layout, working.at) } : {}) });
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
            <Breath />
            {released && <Waiting />}
        </LiveCanvas>
    );
};
