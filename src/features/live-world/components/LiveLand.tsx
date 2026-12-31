import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Position } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Spell } from '../../magic/types/Spell';
import { Biome } from '../../world/types/Biome';
import { WorldLocation } from '../../world/types/World';
import { CHUNK_SIZE } from '../../world/utils/ChunkGeneration';
import { ResourceNode } from '../../gathering/utils/Nodes';
import { Player, useLiveCast } from '../hooks/useLiveCast';
import { usePause } from '../hooks/useStageUp';
import { useSteady } from '../hooks/useSteady';
import { useTasks } from '../hooks/useTasks';
import { chunkOrder, LAND_LEGEND, LandAt, lookAlong, lookOnArrival, sailOrder, wordOn } from '../utils/Lands';
import { lookOfMount } from '../utils/Looks';
import { stage } from '../utils/Stage';
import { showWork } from '../utils/Work';
import { listenForGains } from '../../game-map/utils/Gains';
import { floatOrders } from '../utils/Floats';
import { useGuideOnStage } from '../hooks/useGuide';
import { useWalkAlong } from '../hooks/useWalkAlong';
import { OPEN_COUNTRY } from '../utils/Guide';
import { Trail } from '../utils/Trail';
import { Breath } from './Breath';
import { LiveCanvas } from './LiveCanvas';
import { Waiting } from './Waiting';

interface LiveLandProps {
    position: Position;
    members: Character[];
    items: Item[];
    /** Whoever has set upon the party on the road. */
    foes: Character[];
    landAt: LandAt;
    hour: number;
    /** The day of the run: the weather is new each day. */
    day: number;
    /** The weather on the tile where the party is. */
    weather: string;
    /**
     * Whether snow lies on the country whatever the weather, as in winter, and whether it lies on
     * the tile where the party is (`Places.snowLies`). While it snows the country is white as well.
     */
    snowy: boolean;
    frosty: boolean;
    /** What they would sail, or null: it decides how the ship looks. */
    boat: string | null;
    /** Why they cannot put to sea, where they cannot (`Conveyance.whyNoBoat`). */
    noBoat?: string | null;
    /** Whose ship it is: its looks are theirs (`Lands.sailOrder`). */
    partyId: string;
    /** What it draws, as the engine's model: the party's wagon or cart. */
    tows?: string | null;
    /** The animal the party owns, if any. */
    mount: { id: string; name: string } | null;
    chosen: Record<string, string>;
    onArrive: (position: Position) => void;
    onChange: (character: Character) => void;
    onSay: (text: string, tone?: 'info' | 'combat' | 'success' | 'danger') => void;
    onDefeat: (foe: Character, victor: Character | null) => void;
    /** The party has got away from them. */
    onEscaped: () => void;
    onEnter: (location: WorldLocation) => void;
    onHarvest: (node: ResourceNode) => void;
    onLead?: (characterId: string) => void;
    castRef?: React.MutableRefObject<((spell: Spell) => string | null) | null>;
}

type Task =
    | { kind: 'step'; at: Position }
    | { kind: 'defeat'; foe: Character; victor: Character | null }
    | { kind: 'use'; what: string }
    | { kind: 'escaped' };

const tileOf = (at: Position): [number, number] => [at.x, at.y];

/** The way the party was last going, for when it comes back onto the road from a camp or a fight. */
let heading: number | null = null;

/** Why nobody can go on there. */
const edgeWords = (of: 'sea' | 'land', sailing: boolean, boat: boolean, noBoat?: string | null): string => {
    if (sailing) return 'The boat goes no further this way.';
    if (of === 'land') return 'There is no way on over there.';
    return boat
        ? 'Too far from the shore to swim. The boat would go on: press B to launch it.'
        : `Too far from the shore to swim. ${noBoat ?? 'A boat would go on, and a town on the coast may sell one.'}`;
};

/** Tiles the party has to put between itself and an ambush to be rid of it. */
const ESCAPE = 6;

/** The country, live: chunks come and go around the party, and what waits on the road meets it there. */
export const LiveLand: React.FC<LiveLandProps> = ({
    position, members, items, foes, landAt, hour, day, weather, snowy, frosty, boat, noBoat, partyId, mount, tows, chosen,
    onArrive, onChange, onSay, onDefeat, onEscaped, onEnter, onHarvest, onLead, castRef
}) => {
    const [standing, setStanding] = useState(false);
    const { paused, released } = usePause();
    const sails = useRef(false);
    /** Whether somebody has just asked to put to sea or to land: only that is news. */
    const asked = useRef(false);
    const [afloat, setAfloat] = useState(false);

    /*
     * The weather and the ground are worked out for the tile underfoot, and differ from one tile to
     * the next along a shore or the edge of a wood. The sky and the snow follow only what lasts, so
     * that snow does not come and go at every step (`Places.steadied`).
     */
    const shownWeather = useSteady(weather, position, day);
    const shownFrost = useSteady(frosty, position, day);
    const sky = useMemo(() => {
        const white = snowy || shownWeather === 'snow';
        return { hour, weather: shownWeather, snow: white ? 1 : 0, frost: shownFrost || shownWeather === 'snow' ? 1 : 0 };
    }, [hour, shownWeather, snowy, shownFrost]);
    const party = members.map(one => one.id);
    const latest = useRef({ landAt, boat, noBoat, partyId, onSay, position, sky, party, fights: foes.some(one => one.currentHealth > 0) });
    latest.current = { landAt, boat, noBoat, partyId, onSay, position, sky, party, fights: foes.some(one => one.currentHealth > 0) };

    /* ---- The country ---- */
    const last = useRef<Position | null>(null);
    const trail = useRef(new Trail());
    const given = useRef(new Map<string, string[]>());
    useEffect(() => {
        /* Somewhere else at once — a fast journey, a rescue — is a new stage. A step is not. */
        const before = last.current;
        if (before && (trail.current.follows(position) || (before.x === position.x && before.y === position.y))) return;
        last.current = position;
        trail.current.clear();
        given.current.clear();
        sails.current = false;
        setStanding(false);
        const yaw = lookOnArrival(latest.current.landAt(position), heading);
        stage.tell({ do: 'land', x: position.x, y: position.y, legend: LAND_LEGEND, ...(yaw !== undefined ? { yaw } : {}), ...latest.current.sky });
    }, [position]);

    useEffect(() => { if (standing) stage.tell({ do: 'sky', ...sky }); }, [standing, sky]);

    /* A vein worked out, a base that has grown: only what changed on the chunks that are there. */
    useEffect(() => {
        given.current.forEach((words, key) => {
            const [cx, cy] = key.split(',').map(Number);
            words.forEach((word, index) => {
                const at = { x: cx * CHUNK_SIZE + index % CHUNK_SIZE, y: cy * CHUNK_SIZE + Math.floor(index / CHUNK_SIZE) };
                const next = wordOn(landAt(at));
                if (next === word) return;
                words[index] = next;
                stage.tell({ do: 'cell', x: at.x, y: at.y, kind: next });
            });
        });
    }, [landAt]);

    /* The way to a job's place, or wherever somebody asked to be led: tiles of the world are its cells here. */
    useGuideOnStage(OPEN_COUNTRY, standing, tileOf);

    /* ---- Who is there ---- */
    const met = useRef<Position | null>(null);
    if (foes.length > 0 && !met.current) met.current = position;
    if (foes.length === 0) met.current = null;
    const players = useMemo((): Player[] => [
        ...members.map((one): Player => ({ id: one.id, side: 'party', character: one, name: one.name })),
        ...foes.map((one, index): Player => ({
            id: one.id, side: 'foes', character: one, name: one.name, near: 24, crowd: index, boss: one.name.includes(', '),
            /* They have been lying in wait: they come on, and give up only when left well behind. */
            sight: 90, hunts: true
        }))
    ], [members, foes]);

    const todo = useTasks<Task>(task => {
        switch (task.kind) {
            case 'step': return onArrive(task.at);
            case 'defeat': return onDefeat(task.foe, task.victor);
            case 'use': return use(task.what);
            case 'escaped': return onEscaped();
        }
    });

    const cast = useLiveCast({
        standing, players, items, chosen, paused, onChange, onSay, onLead,
        onDefeat: (foe, victor) => { if (foe.character) todo({ kind: 'defeat', foe: foe.character, victor: victor?.character ?? null }); }
    });
    useWalkAlong(standing, players);

    const use = (what: string) => {
        const [kind, id, key = ''] = what.split(':');
        if (kind === 'who') {
            cast.helpUp(what.slice(4));
            return;
        }
        const [x, y] = key.split(',').map(Number);
        const here = landAt({ x, y });
        if (id === 'site' && here.location) onEnter(here.location);
        else if (id === 'node' && here.node) {
            showWork(here.node);
            onHarvest(here.node);
        }
    };

    useEffect(() => stage.listen(report => {
        switch (report.say) {
            case 'chunk': {
                const { landAt: at } = latest.current;
                const words: string[] = [];
                for (let i = 0; i < CHUNK_SIZE * CHUNK_SIZE; i++) {
                    words.push(wordOn(at({ x: report.x * CHUNK_SIZE + i % CHUNK_SIZE, y: report.y * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE) })));
                }
                given.current.set(`${report.x},${report.y}`, words);
                stage.tell(chunkOrder(report.x, report.y, at));
                break;
            }
            case 'stands': setStanding(true); break;
            case 'cell': {
                if (!report.led) break;
                const at = { x: report.x, y: report.y };
                const was = last.current;
                if (was && (was.x !== at.x || was.y !== at.y)) heading = lookAlong(at.x - was.x, at.y - was.y);
                if (!was || was.x !== at.x || was.y !== at.y) trail.current.walked(at);
                last.current = at;
                todo({ kind: 'step', at });
                /* A ship is not run away from with those who are on it. */
                if (met.current && !sails.current && Math.max(Math.abs(met.current.x - at.x), Math.abs(met.current.y - at.y)) > ESCAPE) todo({ kind: 'escaped' });
                /* Chunks far behind are gone from the stage, and need no more news. */
                given.current.forEach((_, key) => {
                    const [cx, cy] = key.split(',').map(Number);
                    if (Math.max(Math.abs(cx - Math.floor(at.x / CHUNK_SIZE)), Math.abs(cy - Math.floor(at.y / CHUNK_SIZE))) > 4) given.current.delete(key);
                });
                break;
            }
            case 'use': todo({ kind: 'use', what: report.what }); break;
            /* An end one cannot see is only strange until somebody says what it is. */
            case 'edge': latest.current.onSay(edgeWords(report.of, sails.current, latest.current.boat !== null, latest.current.noBoat), 'info'); break;
            case 'sail':
                if (!report.on && latest.current.fights) latest.current.onSay('Not while they are aboard.', 'info');
                else if (!report.on || latest.current.boat) { asked.current = true; stage.tell(sailOrder(report.on, latest.current.partyId, latest.current.boat)); }
                else latest.current.onSay(latest.current.noBoat ?? 'The party has no boat. A harbor town may sell one.', 'info');
                break;
            case 'sails':
                sails.current = report.on;
                setAfloat(report.on);
                if (report.why === 'water') latest.current.onSay('There is no water near enough to launch a boat.', 'info');
                else if (report.why === 'land') latest.current.onSay('Too far from the shore to land.', 'info');
                /* Whoever loads a game at sea, or comes back from a fight, has been out there all along. */
                else if (asked.current) latest.current.onSay(report.on ? 'The party puts to sea.' : 'The party goes ashore.', 'info');
                asked.current = false;
                break;
            default: break;
        }
    }), [todo]);

    /* What the party gains rises where it was gained: over the node, the fallen, or whoever is led (`utils/Floats.ts`). */
    useEffect(() => listenForGains(news => {
        stage.tell(...floatOrders(news, news.where.tile ? [news.where.tile.x, news.where.tile.y] : undefined));
    }), []);

    useEffect(() => {
        if (!castRef) return undefined;
        /* Whoever is led casts it: the first of them, until the stage has said who that is. */
        castRef.current = spell => cast.cast(cast.led.current ?? latest.current.party[0] ?? '', spell);
        return () => { castRef.current = null; };
    }, [castRef, cast]);

    /* Where there is no ground, they are aboard. */
    useEffect(() => {
        if (!standing) return;
        if (landAt(latest.current.position).tile.biome === Biome.Ocean && latest.current.boat) stage.tell(sailOrder(true, latest.current.partyId, latest.current.boat));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each stage
    }, [standing]);

    /* Their horse waits beside them on land. At sea it is below, and not at the wheel, where it stood inside whoever steered. */
    const mountId = mount?.id;
    const mountName = mount?.name;
    useEffect(() => {
        if (!standing || !mountId || afloat) return undefined;
        if (landAt(latest.current.position).tile.biome === Biome.Ocean && latest.current.boat) return undefined;
        const { size, ...look } = lookOfMount(mountId);
        stage.tell({ do: 'spawn', id: 'mount', name: mountName, ...look, size, near: 4, crowd: 1, ride: true, ...(tows ? { tows } : {}) });
        return () => stage.tell({ do: 'remove', id: 'mount' });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each stage, however the land around it changes
    }, [standing, mountId, mountName, afloat, tows]);

    /* ---- What can be used: on this tile and those around it ---- */
    const spotted = useRef(new Map<string, string>());
    useEffect(() => {
        if (!standing) {
            spotted.current.clear();
            return;
        }
        const next = new Map<string, string>();
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const at = { x: position.x + dx, y: position.y + dy };
                const here = landAt(at);
                if (here.location) next.set(`site:${at.x},${at.y}`, `Enter ${here.location.name}`);
                else if (here.node) next.set(`node:${at.x},${at.y}`, `${here.node.kind.verb} the ${here.node.kind.name}`);
            }
        }
        spotted.current.forEach((_, id) => { if (!next.has(id)) stage.tell({ do: 'unspot', id }); });
        next.forEach((label, id) => {
            if (spotted.current.get(id) === label) return;
            const [x, y] = id.slice(5).split(',').map(Number);
            stage.tell({ do: 'spot', id, label, at: [x, y], reach: id.startsWith('site') ? 11 : 5 });
        });
        spotted.current = next;
    }, [standing, position, landAt]);

    return (
        <LiveCanvas>
            <Breath />
            {released && <Waiting />}
        </LiveCanvas>
    );
};
