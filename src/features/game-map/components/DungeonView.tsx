/**
 * In-game map renderer.
 *
 * Draws the authored cells (via the shared `getCellAppearance`, so terrain looks identical
 * wherever a room is drawn), then an entity layer above them, then a movement-range overlay for
 * the active character.
 *
 * ADR-004: reads authored Room templates, never writes them.
 */

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Position, Room, RoomCell, CellType, CELL_TYPES } from '../../room-editor/types/Room';
import { getCellAppearance, isCellWalkable } from '../../room-editor/utils/cellAppearance';
import { activeConditions, effectOf } from '../../magic/utils/Conditions';
import { conditionById } from '../../magic/data/Conditions';
import { groundAt } from '../../magic/utils/Ground';
import { quarterKey } from '../utils/Bosses';
import { traitsOf, describeTraits } from '../../character-builder/utils/Abilities';
import { SpellMark } from '../../magic/utils/Glyphs';
import { MapInstance, cellKey } from '../../world/types/World';
import { Character } from '../../character-builder/types/Character';
import type { WorkKind } from '../../live-world/types';
import { buildMapGrid } from '../utils/MapGrid';
import { foundSecrets } from '../utils/Secrets';
import { portalsOn, describePortal } from '../utils/Portals';
import { isDark, isUnderground } from '../utils/Light';
import { condition, healthTone } from '../utils/Health';
import {
    circuitOf, describeCircuit, isBarred, workedCircuits
} from '../utils/Mechanisms';
import { ReachableCell } from '../utils/Movement';
import { TokenFace } from './TokenFace';
import { FigureLayer, PlacedFigure } from '../../sprites/components/FigureLayer';
import { figureOf } from '../../sprites/utils/Figures';
import { useFigureMotion, FigureAction, ACTION_MS } from '../../sprites/hooks/useFigureMotion';
import { useCamera, useGlides } from '../hooks/useCamera';
import { WALK_STEP_MS } from '../../sprites/data/Animations';
import { Picture } from './Picture';
import { npcFigure } from '../utils/NpcFigures';
import { cellPicture, lampPicture, PORTAL_PICTURE, STREET_PICTURE } from '../utils/CellPictures';
import { lampOf } from '../data/town/Lamps';
import { terrainMotionAt, terrainPictureAt } from '../utils/TerrainPictures';
import { fittingPictureAt } from '../utils/FittingPictures';
import { reliefPictureAt, underRoof } from '../utils/ReliefPictures';
import { useElementSize } from '../../../shared';
import { fitUnbounded, windowAround, TILE_MAX } from '../utils/Viewport';
import { GainLayer, gainsOnPlace, useGainFloats } from './GainFloats';
import { counted } from '../../../shared/utils/Words';

/**
 * A cell's drawing where it has one, and its glyph where it does not.
 *
 * The glyph is kept beside the drawing as hidden text. The playtest readers draw the map
 * from each cell's text, and a stair that read as an empty cell there would be a stair the
 * playtests could not find.
 *
 * `bareGround` is a cell whose only glyph is its terrain's, on a terrain that has pictures:
 * the picture is the cell's background, so the glyph goes to hidden text the same way.
 */
const drawn = (picture: string | null, glyph: string, bareGround = false): React.ReactNode =>
    picture ? (
        <>
            <Picture svg={picture} className="cell-picture" />
            <span className="glyph-text">{glyph}</span>
        </>
    ) : bareGround ? (
        <span className="glyph-text">{glyph}</span>
    ) : glyph;

/** A member stationed at a base, as the map draws them — see `stationedAt`. */
export interface StationedFigure {
    /** At a base, what they are at there and what they do, for the live world (`bases/utils/Posts.ts`). */
    place?: Position;
    work?: WorkKind;
    characterId: string;
    name: string;
    /** What follows the name: *stationed here*. */
    title: string;
    /** A short name for the Speak button, where name and title together are long: *the trader*. */
    speakAs?: string;
    character: Character;
}

interface DungeonViewProps {
    instance: MapInstance;
    templates: Map<string, Room>;
    charactersById: Map<string, Character>;
    /**
     * What the party can see by, in map space.
     *
     * Passed in rather than worked out here, because it depends on what is in the
     * packs and the renderer has no business reading inventories. Empty means the
     * question does not arise — above ground it never does.
     */
    lights?: Array<{ at: Position; radius: number }>;
    /**
     * Night in a town (`Light.isNightInTown`): the streets go dark outside the lamps, the
     * lamps are drawn lit, and each throws a pool of light. `lights` holds the lamps then.
     */
    night?: boolean;
    /**
     * Cells the party has seen, keyed `"x,y"`. Absent means there is no fog here.
     *
     * Worked out by the session and handed over, for the reason `lights` is: it
     * depends on what is in the packs and on where the party has *been*, and the
     * renderer has no business reading either. See `utils/Fog.ts`.
     */
    explored?: Set<string> | null;
    /**
     * Cells the party can see right now, keyed the same way. Explored ground outside it is
     * remembered rather than seen, and drawn dimmer. Absent means there is no fog here.
     */
    inView?: Set<string> | null;
    /** Cells the active character can move to this turn. */
    reachable?: ReachableCell[];
    /** Entity id whose turn it is, highlighted in the overlay. */
    activeEntityId?: string | null;
    /**
     * Whether a fight is on.
     *
     * `activeEntityId` is set at all times — out of combat it is simply whoever the player
     * is steering — so it cannot on its own justify the loud marker that says *this one
     * acts now*. Out of a fight that would be a red ring following the party everywhere,
     * which teaches the player to stop seeing it.
     */
    inCombat?: boolean;
    onCellClick?: (position: Position) => void;
    /**
     * Tile the view follows. The party, normally.
     *
     * Towns and dungeons are now windows onto a larger map, the same way the overworld is
     * (ADR-010) — previously every cell was drawn at a fixed size, which put a 45×29 town
     * well past the bottom of the screen and forced the page into a scrollbar.
     */
    centre?: Position | null;
    /**
     * Who to keep on screen, in a fight: the party and every enemy in sight.
     *
     * The view centred on whoever's turn it was, so with two party members six cells apart
     * every turn swapped the picture, and the enemy sat at the edge of both. With a frame, the
     * view holds still while everybody in it stays inside the safe area, and moves to take them
     * all in when somebody leaves it (`docs/Combat-Experience.md`, 6a).
     */
    frame?: Position[];
    /**
     * Tiles at each edge that the HUD covers — the turn strip above, the actions below, the
     * portraits on the left — which a framed fight keeps tokens out of (6b).
     */
    safeInsets?: { top: number; right: number; bottom: number; left: number };
    /** Tiles drawn smaller than usual, to see more of a fight at once (6c). 1 is normal size. */
    zoom?: number;
    /** What noticed the party: a mark on its cell, even in the dark (1a). */
    alert?: { at: Position; seen: boolean; key: number } | null;
    /** An entity lit because its face on the turn strip is being pointed at (2a). */
    highlightId?: string | null;
    /** The pointer moved onto, or off, somebody's token. */
    onEntityHover?: (entityId: string | null) => void;
    /**
     * Health as it stood at a moment being played back, by character id — the enemy's side,
     * a step at a time (`docs/Combat-Experience.md`, 5a). Characters are changed in place, so
     * without this the bars would show the end of the side before it had been played.
     */
    shownHealth?: Map<string, number>;
    /** Whoever is acting in the moment being played back, ringed in place of the active one. */
    actorId?: string;
    /** The cells a shot or a spell would cross on its way, while it is aimed (3c). */
    lineOfFire?: Position[];
    /**
     * What each party member last did that their figure shows — a blow, a spell, a skill
     * (`usePlaySession.figureActions`). Walking is worked out from where they stand.
     */
    figureActions?: Record<string, FigureAction>;
    /** A planned walk, drawn as a trail to its last cell (4c). */
    route?: Position[];
    /** Entities to flash, keyed by entity id — see `usePlaySession` impacts. */
    impacts?: Record<string, string>;
    /**
     * Cells a shot is passing through, keyed by `"x,y"`, each holding its glyph.
     *
     * Keyed by *cell* rather than by entity, unlike `impacts` — a shot happens between
     * two tiles and the whole point of drawing it is the ground it covers. Built by
     * `utils/Reach.ts`; the view only looks each cell up and draws what it finds.
     */
    tracers?: Record<string, string>;
    /**
     * Quarters of this floor the party has taken, as `quarterKey`s.
     *
     * A floor is carved into territories with their own residents, and taking one is now
     * a real event — this is what makes it a visible one. Without it, killing a captain
     * is a line in the log and the map looks exactly as it did before.
     */
    cleared?: string[];
    /**
     * Ground a spell is about to cover, for the preview.
     *
     * Areas are the one place on this map where a misclick is expensive — a fireball lands
     * on whoever is standing there, the party included — and the charter asks hardest for
     * clarity where the cost is highest. So the shape is shown before it is committed to.
     */
    covered?: Position[];
    /** Fires as the pointer crosses cells, and with null when it leaves the map. */
    onCellHover?: (position: Position | null) => void;
    /**
     * Cells a spell is filling right now, keyed by `"x,y"`.
     *
     * Distinct from `covered`, which is the *preview* of a spell not yet cast. This is what
     * happened. They use different colours for that reason — amber for "this is where it
     * would land", the element’s own colour for "this is where it did".
     */
    effects?: Record<string, SpellMark>;
    /**
     * Who is standing on each cell, keyed by `"x,y"` — see `usePlaySession.peopleAt`.
     *
     * Optional: a room drawn outside a session has nobody to
     * draw names from. Absent, a person is described the way every other marker is.
     */
    peopleAt?: Map<string, { name: string; title: string; role?: string; companion?: Character }>;
    /**
     * Members stationed at a base, keyed by `"x,y"` — see `bases/utils/Stationing.ts`. Drawn as
     * figures, the way townsfolk are, and named on their cell; never tokens, so nothing counts
     * them in a fight.
     */
    stationedAt?: Map<string, StationedFigure>;
    /**
     * Tiles planned at a base and not yet built, keyed by `"x,y"` — see `bases/utils/Blueprints.ts`.
     * Drawn as their tile's own picture, faint, over the ground.
     */
    ghosts?: Map<string, { cell: CellType; title: string }>;
    /**
     * What is wrong with tiles a hazard lies in, keyed by `"x,y"` — see `bases/utils/Hazards.ts`:
     * cracks, damp, a smell. A mark on the tile, and the hint as its title.
     */
    hints?: Map<string, string>;
    /**
     * Tiles raiders broke at a base, keyed by `"x,y"` (`bases/utils/Breaking.ts`): a crack over
     * the tile, and what it is and how to mend it as its title.
     */
    broken?: Map<string, string>;
    /** The tile last worked at a base, and when: a puff of dust off it, each action of work. */
    beingWorked?: { at: Position; tick: number } | null;
    /**
     * Ring the cells the active character can reach. On unless told otherwise; the game
     * turns it off by default — see the range toggle in `GameMap`.
     */
    showRange?: boolean;
}

const positionKey = (position: Position) => `${position.x},${position.y}`;

/** Rings of cells drawn past the window, off screen, for the camera to glide over — see `overscan`. */
const OVERSCAN = 2;

/** What a base tile's hover adds when it is not yet cleared (`BaseMap.Uncleared`), by its mark. */
const UNCLEARED_SAID: Record<string, string> = {
    open: ' — not yet cleared. Walkable; click it to clear it.',
    blocked: ' — not yet cleared, and in the way until it is. Click it to clear it.'
};

/** How long a floating number stays over a token. */
const FLOATER_MS = 1100;

type Side = 'top' | 'right' | 'bottom' | 'left';

const SIDES: Array<{ side: Side; dx: number; dy: number }> = [
    { side: 'top', dx: 0, dy: -1 },
    { side: 'right', dx: 1, dy: 0 },
    { side: 'bottom', dx: 0, dy: 1 },
    { side: 'left', dx: -1, dy: 0 }
];

/** Where a line on each side of a cell is drawn by an inset shadow. */
const EDGE_LINE: Record<Side, string> = {
    top: '0 2px', right: '-2px 0', bottom: '0 -2px', left: '2px 0'
};

/**
 * The edge of an open place: a way out that is a whole border rather than a gate.
 *
 * An unwalled settlement makes every cell of its boundary a way out (`CityGeneration`), and so
 * does the edge of a wilderness map. Each was drawn as a gateway — the red tile, the arch with
 * daylight through it, the green ring — so the side of a hamlet in a field was a column of
 * forty identical doorways standing in a row. Reported as a town edge that needed to look
 * better.
 *
 * It is drawn as the ground it is instead: the country the town sits in, darkening toward the
 * nothing past the map, with a thin green line along the outer side. Read together the lines
 * are the town's boundary, and the whole of it says what it always meant: walk off here.
 *
 * A border rather than a gate when the cell has open sky past one side **and** another way
 * out beside it, on a side or a corner. A gate in a wall and a dungeon's mouth have neither, and keep the arch.
 *
 * `ground` is the commonest walkable ground within two cells, so a snowy town's edge is snow.
 */
const openEdge = (
    grid: ReturnType<typeof buildMapGrid>,
    at: Position
): { out: Side[]; ground: RoomCell['type'] } | null => {
    const around = SIDES.map(one => ({
        side: one.side,
        cell: grid.cellAt({ x: at.x + one.dx, y: at.y + one.dy })
    }));

    const out = around.filter(one => !one.cell || one.cell.type === 'void').map(one => one.side);
    if (out.length === 0) return null;

    /*
     * Another way out beside it, the corners included. Where a town's boundary runs on the
     * slant it is a staircase, each step touching the next only at a corner, and asking the
     * four sides alone left every step of it drawn as a gateway — reported with a screenshot of
     * exactly that diagonal.
     */
    let besideAnother = false;
    for (let dy = -1; dy <= 1 && !besideAnother; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if ((dx !== 0 || dy !== 0) && grid.cellAt({ x: at.x + dx, y: at.y + dy })?.type === 'exit') {
                besideAnother = true;
                break;
            }
        }
    }
    if (!besideAnother) return null;

    const counts = new Map<RoomCell['type'], number>();
    for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
            const near = grid.cellAt({ x: at.x + dx, y: at.y + dy });
            if (!near || near.type === 'exit' || !isCellWalkable(near)) continue;
            counts.set(near.type, (counts.get(near.type) ?? 0) + 1);
        }
    }
    const ground = [...counts].reduce<[RoomCell['type'], number]>(
        (best, one) => (one[1] > best[1] ? one : best), ['grass', 0])[0];

    return { out, ground };
};

export const DungeonView: React.FC<DungeonViewProps> = ({
    instance,
    templates,
    charactersById,
    lights = [],
    night = false,
    explored = null,
    inView = null,
    reachable = [],
    activeEntityId,
    inCombat = false,
    onCellClick,
    centre,
    impacts,
    tracers,
    covered,
    onCellHover,
    effects,
    cleared,
    peopleAt,
    stationedAt,
    ghosts,
    hints,
    broken,
    beingWorked,
    showRange = true,
    frame,
    safeInsets = { top: 0, right: 0, bottom: 0, left: 0 },
    zoom = 1,
    alert = null,
    highlightId = null,
    onEntityHover,
    route,
    shownHealth,
    actorId,
    lineOfFire,
    figureActions
}) => {
    const healthOf = (who: Character) => shownHealth?.get(who.id) ?? who.currentHealth;
    const grid = useMemo(() => buildMapGrid(instance, templates), [instance, templates]);
    /* Below the earth walls go up to the ceiling, and are no higher ground than what is beside them. */
    const below = isUnderground(instance);

    /** Secret doors this party has found. Everything else of that type reads as rock. */
    const secrets = useMemo(() => foundSecrets(instance), [instance]);

    /*
     * Party members who are down, by where they fell.
     *
     * The grid leaves anybody incapacitated out — they are not in anybody's way and cannot be
     * struck — so a fallen companion simply vanished. In the 2026-10-10 playtest the only sign
     * one was down was a greyed portrait, and tending her meant guessing the cell she fell on.
     */
    const fallenAt = useMemo(() => new Map(instance.entities
        .filter(one => one.faction === 'party' && one.incapacitated)
        .map(one => [positionKey(one.position), one])), [instance]);
    const bounds = useMemo(() => grid.bounds(), [grid]);

    const reachableByKey = useMemo(
        () => new Map(reachable.map(cell => [positionKey(cell.position), cell.cost])),
        [reachable]
    );

    /** Looked up per cell, so a Set rather than a list. */
    const clearedQuarters = useMemo(() => new Set(cleared ?? []), [cleared]);

    const coveredKeys = useMemo(
        () => new Set((covered ?? []).map(positionKey)),
        [covered]
    );

    /**
     * Markers the party has already resolved.
     *
     * Held on the instance, never on the template (ADR-004), so this is the only place the
     * renderer can learn that the `?` it is about to draw has already been answered.
     */
    /**
     * Cells that lead to another map, and what kind of leaving it is.
     *
     * A stairway has always been drawn into its room — the `>` glyph is authored in the
     * sketch — but a street between city quarters is generated, and generated onto ordinary
     * paving. So the boundary between two districts was a cell that looked exactly like the
     * road either side of it, and the only way to discover one was to walk onto it by
     * accident and read the log.
     *
     * Read off the instance rather than baked into the room, because a connection is runtime
     * state and the room template is authored (ADR-004). Both ends are checked: a connection
     * is held by both maps it joins, so whichever side this map is, its own cell is the one
     * to mark.
     */
    const exits = useMemo(() => {
        const roomId = instance.rooms[0]?.roomTemplateId;
        const found = new Map<string, string>();

        instance.connections.forEach(connection => {
            /*
             * A portal joins two cells of *this* floor, so both its ends match the
             * room and both would be drawn here as a way off the map — the amber ring
             * and "leads off this floor", neither of which is true. It has its own
             * mark below.
             */
            if (connection.kind === 'portal') return;

            if (connection.fromRoomId === roomId) {
                found.set(positionKey(connection.fromCell), connection.kind);
            }
            if (connection.toRoomId === roomId) {
                found.set(positionKey(connection.toCell), connection.kind);
            }
        });

        return found;
    }, [instance]);

    /**
     * Both ends of every portal on this floor, by the cell they stand on.
     *
     * The map has known both ends since it was generated and had no way to say so:
     * the pair drew as plain tunnel and the only way to learn what a cell did was to
     * stand on it and be moved. Reported as *nothing tells the player a portal is
     * two-way*.
     */
    const portals = useMemo(
        () => new Map(portalsOn(instance).map(end => [positionKey(end.at), end])),
        [instance]
    );

/**
     * Circuits already worked, and what each one is wired to.
     *
     * Both computed once for the map rather than per cell: `describeCircuit` walks every
     * placement on the floor to count what answers, which is fine once and is not fine
     * two thousand times a render.
     */
    const worked = useMemo(() => workedCircuits(instance), [instance]);

    const circuitSays = useMemo(() => {
        const said = new Map<string, string>();
        instance.rooms.forEach(room => {
            const template = templates.get(room.roomTemplateId);
            if (!template) return;
            template.cells.forEach(row => row.forEach(cell => {
                if (cell.placementType !== 'lever') return;
                const circuit = circuitOf(cell);
                if (circuit === undefined || said.has(circuit)) return;
                said.set(circuit, describeCircuit(instance, templates, circuit));
            }));
        });
        return said;
    }, [instance, templates]);

    /**
     * The portal the pointer is over, so the **far** end can be rung at the same time.
     *
     * A sentence in a tooltip says where it goes; ringing the other end shows it. One
     * cell of state, and it is the difference between a player reading "31 paces
     * north-east" and a player looking at the place they would arrive.
     */
    const [tracing, setTracing] = useState<string | null>(null);

    const consumed = useMemo(
        () => new Set(instance.rooms.flatMap(room => room.consumedPlacements)),
        [instance]
    );

    /** Cells whose occupant has gone with the party, rather than merely been spoken to. */
    const departed = useMemo(
        () => new Set(instance.rooms.flatMap(room => room.departedPlacements ?? [])),
        [instance]
    );

    /*
     * Floating numbers: *−7* over whoever just lost seven, *Miss* over whoever was missed
     * (`docs/Combat-Experience.md`, 5b). Worked out from health itself rather than from each
     * place that deals damage, so a burn, a poison and a blow all show the same way and none can
     * be forgotten. Characters are mutated in place, so the change is read off a signature.
     */
    const healthSignature = instance.entities
        .map(one => {
            const who = charactersById.get(one.characterId);
            return `${one.id}:${who ? healthOf(who) : ''}`;
        })
        .join('|');
    const lastHealth = useRef<Map<string, number> | null>(null);
    const [floaters, setFloaters] = useState<Array<{ id: string; text: string; tone: string; key: number }>>([]);
    /* What the party has just gained, over the cell it came from (`utils/Gains.ts`). */
    const gains = useGainFloats();
    useEffect(() => {
        const now = new Map<string, number>();
        instance.entities.forEach(one => {
            const who = charactersById.get(one.characterId);
            const health = who ? healthOf(who) : undefined;
            if (health !== undefined) now.set(one.id, health);
        });
        const before = lastHealth.current;
        lastHealth.current = now;
        if (!before) return;
        const fresh: Array<{ id: string; text: string; tone: string; key: number }> = [];
        now.forEach((health, id) => {
            const was = before.get(id);
            if (was === undefined || was === health) return;
            fresh.push({
                id,
                text: health < was ? `−${was - health}` : `+${health - was}`,
                tone: health < was ? 'hurt' : 'mend',
                key: Date.now() + Math.random()
            });
        });
        if (fresh.length > 0) setFloaters(previous => [...previous, ...fresh]);
    }, [healthSignature]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const missed = Object.entries(impacts ?? {}).filter(([, kind]) => kind === 'miss');
        if (missed.length === 0) return;
        setFloaters(previous => [...previous, ...missed.map(([id]) => ({
            id, text: 'Miss', tone: 'miss', key: Date.now() + Math.random()
        }))]);
    }, [impacts]);
    useEffect(() => {
        if (floaters.length === 0) return;
        const clear = window.setTimeout(() => setFloaters(previous =>
            previous.filter(one => Date.now() - one.key < FLOATER_MS)), FLOATER_MS);
        return () => window.clearTimeout(clear);
    }, [floaters]);

    /*
     * Everybody as figures rather than faces in circles (`sprites/`) — the party, and the monsters
     * (`sprites/data/Monsters.ts`): idle where they stand, walking the way they went when they have
     * just moved, and a blow, a spell or a skill when they have just used one. Anyone the figures
     * cannot draw yet, and anyone down, keeps their token.
     */
    const figured = useMemo(() => new Map(instance.entities
        .filter(one => !one.incapacitated)
        .flatMap(one => {
            const who = charactersById.get(one.characterId);
            const figure = who ? figureOf(who) : null;
            return figure ? [[one.id, figure] as const] : [];
        })), [instance.entities, charactersById]);
    const figureState = useFigureMotion(
        instance.entities.filter(one => figured.has(one.id)).map(one => ({ id: one.id, position: one.position })),
        figureActions,
        (id, kind) => figured.get(id)?.look.animations[kind].duration ?? ACTION_MS[kind]
    );

    const [viewRef, viewSize] = useElementSize<HTMLDivElement>();

    const mapCols = bounds.maxX - bounds.minX + 1;
    const mapRows = bounds.maxY - bounds.minY + 1;

    /* Sized to the view, not the map, and centred on the party — see `windowAround`. */
    const fit = fitUnbounded(viewSize.width, viewSize.height, Math.round(TILE_MAX * zoom));

    // Fall back to the middle of the map when there is nothing to follow, so a map with no
    // party on it still shows its centre rather than its top-left corner.
    const followed = useMemo(() => centre ?? {
        x: bounds.minX + Math.floor(mapCols / 2),
        y: bounds.minY + Math.floor(mapRows / 2)
    }, [centre, bounds.minX, bounds.minY, mapCols, mapRows]);

    /*
     * Hold still while everybody in the frame is inside the safe area; otherwise take them all
     * in, or failing that follow whoever is acting. Remembered between renders so the view does
     * not drift with every step — see `frame`.
     */
    const heldCentre = useRef<Position | null>(null);
    const focus = useMemo(() => {
        if (!frame || frame.length === 0) return followed;
        const keep = [...frame, followed];
        const safe = (at: Position, middle: Position) => {
            const window = windowAround(middle, fit.cols, fit.rows);
            return at.x >= window.minX + safeInsets.left && at.x <= window.maxX - safeInsets.right
                && at.y >= window.minY + safeInsets.top && at.y <= window.maxY - safeInsets.bottom;
        };
        const before = heldCentre.current;
        if (before && keep.every(at => safe(at, before))) return before;

        const minX = Math.min(...keep.map(at => at.x));
        const maxX = Math.max(...keep.map(at => at.x));
        const minY = Math.min(...keep.map(at => at.y));
        const maxY = Math.max(...keep.map(at => at.y));
        const middle = {
            x: Math.round((minX + maxX) / 2 + (safeInsets.right - safeInsets.left) / 2),
            y: Math.round((minY + maxY) / 2 + (safeInsets.bottom - safeInsets.top) / 2)
        };
        return keep.every(at => safe(at, middle)) ? middle : followed;
    }, [frame, followed, fit.cols, fit.rows, safeInsets]); // eslint-disable-line react-hooks/exhaustive-deps
    heldCentre.current = frame && frame.length > 0 ? focus : null;

    const view = windowAround(focus, fit.cols, fit.rows);
    /*
     * The camera, which glides a cell as the view follows a step rather than jumping; and the
     * figures, which glide from cell to cell in the same world — see `useCamera`.
     */
    /*
     * What is drawn: the window and two rings of cells round it, off screen. While the camera
     * glides the grid is up to a cell out of place, and without them a strip of empty ground
     * opened at the trailing edge on every step and closed again — a band flashing at the edge of
     * the screen four times a second. Two, because the window is a whole odd number of cells and
     * can stop up to a cell short of the screen's edge; one ring reached only a few pixels past it.
     */
    const overscan = { minX: view.minX - OVERSCAN, minY: view.minY - OVERSCAN, maxX: view.maxX + OVERSCAN, maxY: view.maxY + OVERSCAN };
    const camera = useCamera({ x: overscan.minX, y: overscan.minY }, fit.tile, WALK_STEP_MS);
    /* Where a cell would have drawn them: never on ground the party has not seen. */
    const onScreen = instance.entities.filter(one => figured.has(one.id)
        && one.position.x >= view.minX - 2 && one.position.x <= view.maxX + 2
        && one.position.y >= view.minY - 2 && one.position.y <= view.maxY + 2
        && (one.faction === 'party' || !explored || explored.has(positionKey(one.position))));
    /*
     * Dimmed with their ground, as the cell would have dimmed their token — the layer they stand
     * in is over the cells. The party stands in its own light and in its own sight.
     */
    const dimOf = (one: { faction: string; position: Position }): PlacedFigure['dim'] => {
        if (one.faction === 'party') return undefined;
        if (inView !== null && !inView.has(positionKey(one.position))) return 'remembered';
        if (lights.length > 0 && isDark(instance, lights, one.position, night)) return night ? 'night' : 'unlit';
        return undefined;
    };
    /* A creature's health along its feet, as it was along the foot of its token. */
    const healthBarOf = (one: { faction: string; characterId: string }): PlacedFigure['health'] => {
        const who = charactersById.get(one.characterId);
        if (!who || one.faction === 'party' || who.maxHealth <= 0) return undefined;
        const share = Math.max(0, Math.min(1, healthOf(who) / who.maxHealth));
        return { share, tone: healthTone(healthOf(who), who.maxHealth) };
    };
    const figureGlides = useGlides(onScreen.map(one => ({ id: one.id, at: one.position })), WALK_STEP_MS, fit.tile);

    /*
     * The townsfolk in view, as figures (`NpcFigures.ts`) — wherever a cell would have drawn their
     * portrait: on ground the party has seen, and until they leave with the party. Dimmed the way
     * their cell is, since the layer they stand in is over the cells rather than in them. Still
     * drawn when one of the party stands with them: dropping them the moment a step began onto
     * their cell, and back when it left, would blink a figure in and out.
     */
    const townsfolk = [...(peopleAt ?? [])].flatMap(([key, person]) => {
        const [x, y] = key.split(',').map(Number);
        const position = { x, y };
        if (x < overscan.minX || x > overscan.maxX || y < overscan.minY || y > overscan.maxY) return [];
        if (grid.cellAt(position)?.placementType !== 'npc_location') return [];
        if (explored && !explored.has(key)) return [];
        const room = grid.roomAt(position);
        if (room && departed.has(`${room.instanceId}:${cellKey(position)}`)) return [];
        const remembered = inView !== null && !inView.has(key);
        const unlit = lights.length > 0 && isDark(instance, lights, position, night);
        const dim: PlacedFigure['dim'] = remembered ? 'remembered' : unlit ? (night ? 'night' : 'unlit') : undefined;
        /* Whoever might come along is drawn as who they are, and not in townsfolk's clothes (`utils/Strangers.ts`). */
        const own = person.companion ? figureOf(person.companion) : null;
        return [{ id: `person-${key}`, at: position, dim, ...(own ? { figure: own, phase: 0 } : npcFigure(person)) }];
    });

    /* And anybody stationed at a base, in their own likeness — on ground the party has seen. */
    const stationedFolk = [...(stationedAt ?? [])].flatMap(([key, one]) => {
        const [x, y] = key.split(',').map(Number);
        const position = { x, y };
        if (x < overscan.minX || x > overscan.maxX || y < overscan.minY || y > overscan.maxY) return [];
        if (explored && !explored.has(key)) return [];
        const remembered = inView !== null && !inView.has(key);
        const unlit = lights.length > 0 && isDark(instance, lights, position, night);
        const dim: PlacedFigure['dim'] = remembered ? 'remembered' : unlit ? (night ? 'night' : 'unlit') : undefined;
        const own = figureOf(one.character);
        return [{ id: `stationed-${one.characterId}`, at: position, dim, ...(own ? { figure: own, phase: 0 } : npcFigure(one)) }];
    });

    /*
     * The lights in view, each with a key that stays its own: its place in the whole list, not in
     * the ones on screen. Keyed by the latter, a lamp coming into view handed every glow after it
     * to the next lamp along — the glows jumped and their flicker restarted at a different point,
     * so the brightness jumped too, on most steps through a lit town.
     */
    const shownLights = lights
        .map((light, index) => ({ light, key: `light-${index}` }))
        .filter(({ light }) => light.at.x + light.radius >= overscan.minX
            && light.at.x - light.radius <= overscan.maxX
            && light.at.y + light.radius >= overscan.minY
            && light.at.y - light.radius <= overscan.maxY);
    /* A light carried by somebody glides with them — see `useCamera`. */
    const lightGlides = useGlides(shownLights.map(({ light, key }) => ({ id: key, at: light.at })), WALK_STEP_MS, fit.tile);
    const routeKeys = new Set((route ?? []).map(positionKey));
    const lineKeys = new Set((lineOfFire ?? []).map(positionKey));
    const routeEnd = route && route.length > 0 ? positionKey(route[route.length - 1]) : null;

    const width = overscan.maxX - overscan.minX + 1;
    const height = overscan.maxY - overscan.minY + 1;

    const rows = Array.from({ length: height }, (_, rowIndex) => overscan.minY + rowIndex);
    const columns = Array.from({ length: width }, (_, colIndex) => overscan.minX + colIndex);

    return (
        <div
            className="dungeon-view"
            aria-label={`Map: ${instance.name}`}
            ref={viewRef}
            onMouseLeave={onCellHover ? () => onCellHover(null) : undefined}
        >
            <div className="map-world" style={camera.world}>
            <div
                className={night ? 'dungeon-grid night' : 'dungeon-grid'}
                style={{
                    gridTemplateColumns: `repeat(${width}, ${fit.tile}px)`,
                    gridTemplateRows: `repeat(${height}, ${fit.tile}px)`,
                    fontSize: `${Math.max(8, Math.round(fit.tile * 0.6))}px`,
                    ...camera.place
                }}
            >
                {rows.flatMap(y =>
                    columns.map(x => {
                        const position = { x, y };
                        const cell = grid.cellAt(position);

                        /*
                         * Nothing to draw: either off the edge of every placed room, or a
                         * `void` cell — which is the same idea authored deliberately. A town's
                         * countryside is void rather than solid rock, so the settlement is
                         * what is on screen instead of an acre of masonry around it.
                         */
                        if (!cell || cell.type === 'void') {
                            return <div key={positionKey(position)} className="dungeon-cell void" />;
                        }

                        /*
                         * Ground the party has never laid eyes on.
                         *
                         * Drawn as nothing at all — not dimmed, not outlined, no glyph and no
                         * tooltip. That is the difference between this and `unlit` below,
                         * which dims ground the party *knows about* and cannot work by.
                         *
                         * Returning early rather than adding a class is deliberate: every
                         * other branch in this loop puts something on the tile that would
                         * give the game away — a chest glyph, a monster letter, a resident
                         * tint, a title saying what is standing there. A fog that leaked
                         * the boss’s position through a tooltip would be worse than none.
                         *
                         * Not clickable either, since a party cannot decide to walk somewhere
                         * they have not seen — and that costs them nothing: a step is one cell
                         * and `DARK_REACH` is two, so the ground next to them is always drawn.
                         * What it does stop is routing a path through unexplored rock, which
                         * would have made the fog decorative.
                         */
                        if (explored && !explored.has(positionKey(position))) {
                            const marked = alert && alert.at.x === x && alert.at.y === y;
                            return (
                                <div
                                    key={positionKey(position)}
                                    className="dungeon-cell unseen"
                                    title={marked ? 'Something is here, out of sight.' : undefined}
                                >
                                    {marked && <span key={alert.key} className="notice-mark unseen" aria-hidden="true">?</span>}
                                </div>
                            );
                        }

                        /*
                         * Searched or opened: the marker is spent and the cell goes back to
                         * being floor.
                         *
                         * Not a person. Talking to a townsperson spent their marker too, so
                         * they were **rubbed off the street by being spoken to** — the one
                         * thing a player does in a town emptied it. A spent chest is an empty
                         * chest; a spent conversation is somebody who has already told you what
                         * they know and is still standing there. Only joining the party takes
                         * anyone off the map, which is what `departed` records.
                         */
                        const room = cell.placementType ? grid.roomAt(position) : null;
                        const marked = room ? `${room.instanceId}:${cellKey(position)}` : null;
                        const spent = marked !== null && (
                            cell.placementType === 'npc_location'
                                ? departed.has(marked)
                                : consumed.has(marked));

                        /*
                         * A secret door the party has not noticed is drawn as wall.
                         *
                         * Read off the instance rather than passed in, because the same
                         * fact decides whether it can be walked through (`MapGrid`) and
                         * two sources for one truth is how a door comes to look solid and
                         * behave open.
                         */
                        /*
                         * Two things can be waiting to be noticed, and they hide
                         * differently: a door pretends to be wall, a cache pretends there
                         * is nothing there. Both come off the same set.
                         */
                        /*
                         * Three things can be waiting to be noticed, and they hide
                         * differently: a door pretends to be wall, a cache pretends there
                         * is nothing there, and a **trap** pretends to be floor.
                         *
                         * The trap is the newest of the three and the one that changes how
                         * the floor plays. It used to be drawn from the moment the cell was
                         * visible, on the reasoning — still right — that a hazard you
                         * cannot see is a gotcha. The cost was that every trap in the game
                         * was free: you walked round it, and it never cost more than a step.
                         *
                         * Hidden until noticed, then marked exactly as loudly as before.
                         * See `utils/Secrets.ts`, which does the noticing for all three.
                         */
                        const unfound = (cell.type === 'secret_door'
                            || cell.placementType === 'hidden_cache'
                            || cell.placementType === 'trap')
                            && !secrets.has(positionKey(position));

                        const undiscovered = unfound && cell.type === 'secret_door';

                        /*
                         * Something to pull, and the gate it answers for.
                         *
                         * Both stay drawn once worked, unlike every other marker: a
                         * chest that has been emptied is floor again, and a lever that
                         * has been pulled is a lever somebody pulled. Rubbing it off
                         * would take away the only record on the map of what the party
                         * did to the floor.
                         */
                        const lever = cell.placementType === 'lever'
                            ? circuitOf(cell) ?? null
                            : null;

                        /*
                         * Both kinds of thing that stand in a doorway until they are dealt
                         * with, and whether this one still is.
                         *
                         * A locked door is a portcullis with a different reason for being
                         * down — see `Mechanisms.isBarred`, which is the one function that
                         * decides it for either — so they are asked the same question here.
                         * Asking only about the portcullis is why a picked lock kept its
                         * padlock for the rest of the run.
                         */
                        const barrier = cell.placementType === 'portcullis'
                            || cell.placementType === 'locked_door'
                            ? (isBarred(cell, worked) ? 'shut' : 'open')
                            : null;

                        const gate = cell.placementType === 'portcullis' ? barrier : null;

                        /*
                         * A cache nobody has spotted shows no marker at all, and a worked
                         * lever is still a lever — see above.
                         */
                        const hideMarker = (spent && lever === null) || unfound;

                        const appearance = getCellAppearance(cell, {
                            hidePlacement: hideMarker,
                            hidden: undiscovered,
                            /*
                             * And an opened one is drawn opened rather than rubbed out: the
                             * door is still a door, and it is the only record on the map of
                             * what the party did to get through it.
                             */
                            opened: barrier === 'open',
                            forPlay: true
                        });
                        /*
                         * The border of an open place, drawn as its ground rather than as a
                         * row of gateways — see `openEdge`.
                         */
                        const edge = cell.type === 'exit' ? openEdge(grid, position) : null;
                        const groundLook = edge
                            ? getCellAppearance({ ...cell, type: edge.ground }, { forPlay: true })
                            : null;

                        // A town lamp, if one stands here (`data/town/Lamps.ts`).
                        const lamp = lampOf(cell);

                        // A door or a way off the floor, drawn rather than given a glyph.
                        const picture = edge ? null : cellPicture(cell, {
                            hidden: undiscovered,
                            markerShown: !hideMarker,
                            barrier,
                            spent
                        });

                        /*
                         * The ground's own picture, where its terrain has some
                         * (`data/terrain/`). It is the cell's bottom layer, under every
                         * ring, glow and marker; see `utils/TerrainPictures.ts`.
                         */
                        const terrain = terrainPictureAt(
                            undiscovered ? 'wall' : edge?.ground ?? cell.type, instance.id, position,
                            next => grid.cellAt(next)?.type);
                        // And how high it lies, on a map with hills (`utils/ReliefPictures.ts`).
                        const rise = grid.levelAt ? reliefPictureAt(below ? underRoof({ cellAt: grid.cellAt, levelAt: grid.levelAt }) : { cellAt: grid.cellAt, levelAt: grid.levelAt }, position) : null;
                        // And what stands or lies there, where that is more than the cell's kind (`utils/FittingPictures.ts`).
                        const thing = undiscovered || edge ? null : fittingPictureAt(cell);
                        // And whether that ground moves: water, lava, a hearth's fire.
                        const moving = terrain !== null
                            ? terrainMotionAt(cell.type, instance.id, position)
                            : null;
                        const bareGround = terrain !== null
                            && !(cell.placementType && !hideMarker && !undiscovered);

                        const entity = grid.entityAt(position);
                        const character = entity ? charactersById.get(entity.characterId) : undefined;
                        /* Somebody of ours lying here, when nobody is standing on them. */
                        const fallen = !entity ? fallenAt.get(positionKey(position)) : undefined;
                        const fallenCharacter = fallen ? charactersById.get(fallen.characterId) : undefined;

                        const moveCost = reachableByKey.get(positionKey(position));
                        const isActive = entity?.id === (actorId ?? activeEntityId);

                        // A blow just landed here, or just missed. Drives a brief flash so
                        // an exchange is visible on the map and not only in the log.
                        const impact = entity ? impacts?.[entity.id] : undefined;

                        // And a shot passing over this tile on its way somewhere else.
                        const tracer = tracers?.[positionKey(position)];

                        // And whether a spell being aimed right now would cover it.
                        const inBlast = coveredKeys.has(positionKey(position));

                        // And whether a spell just filled it.
                        const spell = effects?.[positionKey(position)];

                        /*
                         * And who it is, if it is anybody.
                         *
                         * Only while they are still there: a marker the party has
                         * already taken into the party is `spent`, and naming somebody
                         * who has gone would be worse than saying nothing.
                         */
                        const person = (cell.placementType === 'npc_location' && !spent
                            ? peopleAt?.get(positionKey(position))
                            : undefined) ?? stationedAt?.get(positionKey(position));

                        /* A tile planned here and not yet built, if any (`ghosts`). */
                        const ghost = ghosts?.get(positionKey(position));
                        /* And a hazard's hint, if one lies in it (`hints`). */
                        const hint = hints?.get(positionKey(position));
                        /* And whether raiders broke it (`broken`). */
                        const wreck = broken?.get(positionKey(position));

                        /*
                         * Whether anything is currently true about whoever stands here.
                         *
                         * A dot rather than a name: the map has one cell to say it in, and
                         * the party cards carry the detail. What the map has to answer is
                         * "is something wrong with that one" from across the screen.
                         */
                        /*
                         * And what it *is*, which the map is the only place to ask.
                         *
                         * There is no bestiary and no enemy sheet: a monster is a letter on
                         * a tile. So the tooltip is where a player finds out that the thing
                         * they are trading blows with closes its own wounds — and finding
                         * that out is the difference between losing the fight and bringing
                         * a torch to it. Traits without this are a mechanic the player can
                         * only infer from the arithmetic going wrong.
                         */
                        const nature = character
                            ? [
                                ...(entity?.faction === 'hostile' ? [`Level ${character.level}`] : []),
                                ...describeTraits(
                                    traitsOf(character),
                                    id => conditionById(id)?.name ?? id
                                )
                            ]
                            : [];

                        /*
                         * A creature says how it looks, since the party cannot see its
                         * numbers — see `condition`. The party's own are on their portraits.
                         */
                        const sized = character && entity && entity.faction !== 'party'
                            && character.maxHealth > 0;
                        const who = character
                            ? sized
                                ? `${character.name}, ${condition(healthOf(character), character.maxHealth)}`
                                : character.name
                            : '';

                        /*
                         * And whether the floor itself is a problem.
                         *
                         * Drawn on the **cell** rather than on whoever stands there,
                         * because that is what it is — ground you would rather not be
                         * on. A fire nobody can see is a fire that reads as the game
                         * taking damage off you at random, which is the clarity rule
                         * exactly: the terrain has to be readable to be usable.
                         */
                        /*
                         * Whose ground this is, and whether it is still theirs.
                         *
                         * The resident is written onto every owned cell by the dungeon
                         * generator (§6) and has only ever biased what got built. Read
                         * here it becomes the thing a player can see: the part of the
                         * floor they have taken stops looking like the part they have not.
                         */
                        const owner = cell.properties?.resident;
                        const taken = typeof owner === 'string'
                            && clearedQuarters.has(quarterKey(instance.id, owner));

                        const burning = groundAt(instance, position);

                        const afflicted = character ? activeConditions(character) : [];
                        const ailing = afflicted.length > 0
                            ? (afflicted.some(one => !effectOf(one).boon) ? 'bane' : 'boon')
                            : null;
                        const leadsAway = exits.get(positionKey(position));
                        const portal = portals.get(positionKey(position));

                        /*
                         * Ground nobody can see by.
                         *
                         * Dimmed rather than hidden: this is not fog of war. The party
                         * knows the corridor is there — they simply cannot work by it,
                         * and a check made here is a check made by feel. It is what the
                         * dark modifier looks like, and a modifier the player cannot see
                         * is indistinguishable from the dice being unkind.
                         */
                        const unlit = lights.length > 0 && isDark(instance, lights, position, night);

                        /*
                         * Ground the party has seen but cannot see from here.
                         *
                         * Drawn dimmer than ground in sight, which is the difference between
                         * a map of where you have been and a view of where you are. Not the
                         * same as `unlit`: that is ground you can see and cannot work by.
                         */
                        const remembered = inView !== null && !inView.has(positionKey(position));

                        /*
                         * The way out of the *map*, which is a cell rather than a connection.
                         *
                         * `exits` above is built from `instance.connections`, so it finds every
                         * way to another map and misses the one way back to the overworld —
                         * which is an `exit` cell the generator paints and nothing links to.
                         * Reported as "missing dungeon entrance, no way to exit": it was
                         * there, drawn in its own red, on a floor the player had not explored
                         * and with nothing to distinguish it from the rest of the dark.
                         */
                        const leadsOut = cell.type === 'exit';

                        const classNames = [
                            'dungeon-cell',
                            showRange && !actorId && moveCost !== undefined ? 'reachable' : '',
                            isActive ? 'active-entity' : '',
                            isActive && inCombat ? 'taking-turn' : '',
                            /*
                             * A figure stands here: its ring is drawn on the figure, which glides,
                             * rather than on the cell, which would jump ahead of it each step.
                             */
                            entity && figured.has(entity.id) ? 'figure-here' : '',
                            impact ? `impact-${impact}` : '',
                            /*
                              * Marked before it matters — **once it has been noticed**. A
                              * hazard you cannot see is a gotcha and the charter rules those
                              * out, so a trap the party knows about is rung as loudly as it
                              * ever was; a trap they have walked past without seeing is not
                              * drawn at all, because a trap that is always visible is
                              * scenery. See `unfound` above, and `utils/Secrets.ts`.
                              *
                              * And **unmarked once sprung**. A trap fires once; leaving
                              * the dashed ring on a spent one would have the map warning
                              * about something that cannot happen, which is the same
                              * fault as hiding a live one, pointed the other way.
                              */
                            cell.placementType === 'trap' && !spent && !unfound ? 'hazard' : '',
                            /*
                              * Three readings of one record: something burning, a
                              * puddle waiting to, and a wall. They have to look
                              * different because the right move differs — you go round
                              * fire, you avoid *standing* on oil, and you cannot cross
                              * a wall at all.
                              */
                            burning ? `burning ${burning.element}` : '',
                            burning?.fuel ? 'unlit' : '',
                            burning?.blocks ? 'blocking' : '',
                            taken ? 'taken' : '',
                            leadsAway ? `leads-away ${leadsAway}` : '',
                            leadsOut ? 'leads-out' : '',
                            edge ? 'edge' : '',
                            unlit ? 'unlit' : '',
                            remembered ? 'remembered' : '',
                            moving ? `moves-${moving.motion}` : '',
                            portal ? 'portal-here' : '',
                            lever !== null ? (spent ? 'lever worked' : 'lever') : '',
                            gate ? `gate ${gate}` : '',
                            /*
                              * A locked door reads as a door rather than as a portcullis,
                              * so it gets a class of its own rather than borrowing the
                              * bars: what is in the way is the lock, not iron across a
                              * corridor, and the two should not look alike.
                              */
                            cell.placementType === 'locked_door' ? `locked ${barrier}` : '',
                            /*
                              * Both ends light together, because they share an id.
                              * A sentence says where it goes; two rings show it, which
                              * is the difference between reading "31 paces north-east"
                              * and looking at the place you would arrive.
                              */
                            portal && portal.id === tracing ? 'portal-traced' : '',
                            inBlast ? 'covered' : '',
                            routeKeys.has(positionKey(position)) ? 'on-route' : '',
                            lineKeys.has(positionKey(position)) ? 'in-line' : '',
                            routeEnd === positionKey(position) ? 'route-end' : '',
                            ailing ? `afflicted ${ailing}` : ''
                        ].filter(Boolean).join(' ');

                        return (
                            <div
                                key={positionKey(position)}
                                className={classNames}
                                /*
                                 * Whether the ground here can be walked, for the playtest
                                 * driver's route-finding. The
                                 * grid's own answer, so a shut lock or an unnoticed secret
                                 * door reads as shut, the way the party knows it. Seen cells
                                 * only: unseen ones return before this.
                                 */
                                data-walk={grid.isWalkable(position) ? '1' : '0'}
                                style={{
                                    backgroundColor: groundLook?.backgroundColor
                                        ?? appearance.backgroundColor,
                                    color: appearance.color,
                                    /*
                                     * Not round a townsperson: they are a figure standing there
                                     * now, which says *somebody* better than a pink square did,
                                     * and the square boxed them in with their head out of the top.
                                     */
                                    boxShadow: appearance.outlineColor && !person
                                        ? `inset 0 0 0 3px ${appearance.outlineColor}`
                                        : undefined,
                                    '--terrain': [rise, thing, terrain].filter(Boolean).join(', ') || undefined,
                                    '--phase': moving ? moving.phase : undefined,
                                    /*
                                     * The edge: darkening toward each open side, and a thin
                                     * line along it. See `.leads-out.edge` in Play.css.
                                     */
                                    '--edge-fade': edge
                                        ? edge.out.map(side =>
                                            `linear-gradient(to ${side}, transparent 35%, rgba(8, 12, 10, 0.62))`)
                                            .join(', ')
                                        : undefined,
                                    '--edge-line': edge
                                        ? edge.out.map(side =>
                                            `inset ${EDGE_LINE[side]} 0 rgba(63, 191, 111, 0.7)`)
                                            .join(', ')
                                        : undefined
                                } as React.CSSProperties}
                                title={
                                    hint && !character
                                        ? hint
                                        : wreck && !character
                                        ? wreck
                                        : ghost && !character
                                        ? ghost.title
                                        : fallenCharacter
                                        ? `${fallenCharacter.name} — down. Tend them to get them up.`
                                        : person && !character
                                        ? `${person.name}, ${person.title}`
                                        : burning && !character
                                        ? burning.fuel
                                            ? `${burning.name} — harmless until something`
                                                + ` lights it, ${counted(burning.rounds, 'round')} left`
                                            : `${burning.name} — ${burning.dice} to anything`
                                                + ` standing here, ${counted(burning.rounds, 'round')} left`
                                                + (burning.blocks ? ', and nothing gets through' : '')
                                        : character && person
                                        ? [`${who} — with ${person.name}, ${person.title}`, ...nature].join('\n')
                                        : character && afflicted.length > 0
                                        ? [`${who} — ${afflicted
                                            .map(one => `${one.name} (${one.rounds})`)
                                            .join(', ')}`, ...nature].join('\n')
                                        : character
                                        ? [`${who} — ${appearance.label}`, ...nature].join('\n')
                                        : lever !== null
                                            ? (spent
                                                ? 'A lever, already pulled.'
                                                : circuitSays.get(lever)
                                                    ?? 'A lever. Nothing here answers to it.')
                                        : gate
                                            ? (gate === 'shut'
                                                ? 'A portcullis, down. Something on this floor lifts it.'
                                                : 'A portcullis, raised.')
                                        /*
                                          * Its own sentence rather than the generated label,
                                          * which would read *Locked Door on Door*. And it
                                          * names **both** roads through, because a control
                                          * that refuses without saying what would work is
                                          * the greyed-button fault this project keeps
                                          * finding — a lock yields to the pins or to
                                          * shoulders, and a party with no thief needs to
                                          * know the second one exists.
                                          */
                                        : cell.placementType === 'locked_door'
                                            ? (barrier === 'shut'
                                                ? 'Locked. Pick it, or put your backs into it.'
                                                : 'A door you have already opened.')
                                        /* A cell's own words, where its map gives it some (the cell a party wakes in). */
                                        : typeof cell.properties?.title === 'string'
                                            ? cell.properties.title + (UNCLEARED_SAID[String(cell.properties.uncleared)] ?? '')
                                        : portal
                                            ? describePortal(portal)
                                        : leadsAway === 'district'
                                            ? 'The way into the next quarter'
                                            : leadsOut
                                                ? `${appearance.label} — the way out`
                                                : leadsAway
                                                    ? `${appearance.label} — leads off this floor`
                                                    : appearance.label
                                }
                                onClick={onCellClick ? () => onCellClick(position) : undefined}
                                onMouseEnter={() => {
                                    onCellHover?.(position);
                                    onEntityHover?.(entity?.id ?? null);
                                    setTracing(portal?.id ?? null);
                                }}
                                onMouseLeave={portal ? () => setTracing(null) : undefined}
                                role={onCellClick ? 'button' : undefined}
                                tabIndex={onCellClick && moveCost !== undefined ? 0 : undefined}
                            >
                                {alert && alert.at.x === x && alert.at.y === y && (
                                    <span key={alert.key} className="notice-mark" aria-hidden="true">!</span>
                                )}
                                {entity && floaters.filter(one => one.id === entity.id).map(one => (
                                    <span key={one.key} className={`floater ${one.tone}`} aria-hidden="true">{one.text}</span>
                                ))}
                                {entity && character && figured.has(entity.id) ? (
                                    /* Who stands here — drawn by the figure layer, over the map. */
                                    <span className={`entity-figure ${entity.faction}`} aria-label={who} />
                                ) : entity && character ? (
                                    <span
                                        className={`entity-token ${entity.faction}${highlightId === entity.id ? ' hovered' : ''}`}
                                        aria-label={who}
                                    >
                                        <TokenFace character={character} />
                                        {sized && (
                                            <span
                                                className={`token-health member-health ${healthTone(
                                                    healthOf(character), character.maxHealth)}`}
                                                aria-hidden="true"
                                            >
                                                <span
                                                    className="health-fill"
                                                    style={{
                                                        width: `${Math.max(0, Math.min(100,
                                                            100 * healthOf(character)
                                                                / character.maxHealth))}%`
                                                    }}
                                                />
                                            </span>
                                        )}
                                    </span>
                                ) : fallenCharacter ? (
                                    <span
                                        className="entity-token party fallen"
                                        aria-label={`${fallenCharacter.name}, down`}
                                    >
                                        <TokenFace character={fallenCharacter} />
                                    </span>
                                ) : person ? (
                                    /*
                                     * A townsperson — drawn by the figure layer, over the map
                                     * (`townsfolk` above).
                                     *
                                     * Not an `entity-token`: they are not in the fight
                                     * order and cannot be attacked, and the playtest
                                     * tools read that class as somebody who can.
                                     */
                                    <span
                                        className="person-token figured"
                                        aria-label={`${person.name}, ${person.title}`}
                                    />
                                ) : leadsAway === 'district' ? (
                                    <span className="cell-symbol street-mark" aria-label="Way to the next quarter">
                                        {drawn(STREET_PICTURE, '⇔')}
                                    </span>
                                ) : portal ? (
                                    /*
                                     * Its own glyph, over its own ring.
                                     *
                                     * A portal is drawn on `tunnel`, which is bare floor, so
                                     * unlike a stairway there is nothing underneath worth
                                     * keeping — and unlike a district street it is the one
                                     * mark on this map that does not take you off it.
                                     */
                                    <span
                                        className="cell-symbol portal-mark"
                                        aria-label={describePortal(portal)}
                                    >
                                        {drawn(PORTAL_PICTURE, '◎')}
                                    </span>
                                ) : leadsAway || leadsOut ? (
                                    /*
                                     * A stairway keeps its own glyph and gains the marker.
                                     *
                                     * The district crossing replaces the symbol because there is
                                     * nothing underneath it worth keeping — it is drawn on paving.
                                     * A way between floors is drawn as stairs, a shaft or a tunnel
                                     * already, and which of the three it is matters: the symbol
                                     * stays and the ring around it is what makes it findable.
                                     */
                                    <span className="cell-symbol way-mark" aria-hidden="true">
                                        {drawn(picture, appearance.symbol, bareGround)}
                                    </span>
                                ) : (
                                    <span className="cell-symbol" aria-hidden="true">
                                        {drawn(picture, appearance.symbol, bareGround)}
                                    </span>
                                )}

                                {/*
                                  * A town lamp, over its ground and under nobody: whoever is
                                  * standing on it is drawn instead, as with any small thing
                                  * on a street.
                                  */}
                                {/* Being worked: dust off it, started again by each action (`beingWorked`). */}
                                {beingWorked && beingWorked.at.x === position.x && beingWorked.at.y === position.y ? (
                                    <span key={beingWorked.tick} className="work-dust" aria-hidden="true" />
                                ) : null}

                                {/* A hazard lies in this tile: a mark, and its hint on the title (`hints`). */}
                                {hint ? <span className="hazard-hint" aria-label={hint}>!</span> : null}

                                {/*
                                  * Base ground not yet cleared that could pass for cleared ground
                                  * (`BaseMap.Uncleared`): open ground walked on, or ground that
                                  * blocks though its picture does not.
                                  */}
                                {cell.properties?.uncleared === 'open' || cell.properties?.uncleared === 'blocked' ? (
                                    <span className={`uncleared-mark ${cell.properties.uncleared}`} aria-hidden="true" />
                                ) : null}

                                {/* A tile raiders broke: a crack across it (`broken`). */}
                                {wreck ? <span className="broken-tile" aria-label={wreck} /> : null}

                                {/* A tile planned and not yet built: its picture, faint (`ghosts`). */}
                                {ghost ? (
                                    <span
                                        className="ghost-tile"
                                        aria-label={ghost.title}
                                        style={{ backgroundImage: terrainPictureAt(ghost.cell, instance.id, position) ?? undefined }}
                                    >
                                        {terrainPictureAt(ghost.cell, instance.id, position) ? null : CELL_TYPES[ghost.cell]?.symbol}
                                    </span>
                                ) : null}

                                {lamp && !entity && !person ? (
                                    <Picture svg={lampPicture(lamp, night)} className="lamp-picture" />
                                ) : null}

                                {/*
                                  * Drawn over whatever the tile already holds rather than
                                  * instead of it. An arrow crosses ground that is still
                                  * there — and it may cross a companion, whose token must
                                  * not blink out for half a second because something flew
                                  * past them.
                                  */}
                                {tracer ? (
                                    <span className="tracer" aria-hidden="true">{tracer}</span>
                                ) : null}

                                {/*
                                  * The spell itself, over the tile rather than instead of it.
                                  *
                                  * Same rule the arrow tracer follows: a fireball crossing a
                                  * companion must not blink the companion out, and an area
                                  * effect that hid its own targets would be answering the
                                  * wrong question — the one thing a player wants to see when
                                  * a blast lands is *who was standing in it*.
                                  *
                                  * `--ring` is the distance from where the effect started,
                                  * and the CSS turns it into a delay so a burst blooms
                                  * outward instead of appearing as a flat rectangle.
                                  */}
                                {spell ? (
                                    <span
                                        className={`spell-mark ${spell.element} ${spell.shape}`}
                                        style={{ '--ring': spell.ring } as React.CSSProperties}
                                        aria-hidden="true"
                                    >
                                        {spell.glyph}
                                    </span>
                                ) : null}
                            </div>
                        );
                    })
                )}

                {/*
                  * The light the party is carrying, flickering.
                  *
                  * One warm pool per light, over the cells rather than in them: it costs one
                  * element per lamp rather than an animation on every tile in reach, and a
                  * flame is one thing that wavers, not two hundred that waver separately.
                  *
                  * Wherever the dark is real, which is the same test `unlit` makes through
                  * `isDark`: a dungeon, and anywhere else the game treats as underground. It
                  * was fogged maps only, which left the starter town dimmed past the torch
                  * with no torch to be seen.
                  *
                  * And a town at night, where the lamps are lights too. Only those near
                  * enough to the window to show, since a city has a hundred of them.
                  */}
            </div>
            {/*
              * The light the party carries, and a town's lamps at night — over the cells, under the
              * black of ground never seen, in the same world as the figures so a light somebody
              * carries glides with them rather than jumping a cell ahead of them.
              */}
            {shownLights.length > 0 && (isUnderground(instance) || night) && (
                <div className="torchlight" aria-hidden="true">
                    {shownLights.map(({ light, key }, index) => (
                        <span
                            key={key}
                            className="torch-glow"
                            style={{
                                /*
                                 * Moved by `translate`, as the figures are by a transform (see
                                 * `FigureLayer`), so a carried light keeps step with its bearer;
                                 * `translate`, because the glow's own swell is its `transform`.
                                 */
                                translate: `${(light.at.x - light.radius) * fit.tile}px ${(light.at.y - light.radius) * fit.tile}px`,
                                width: (light.radius * 2 + 1) * fit.tile,
                                height: (light.radius * 2 + 1) * fit.tile,
                                transition: (lightGlides.get(key) ?? 0) > 0
                                    ? `translate ${lightGlides.get(key)}ms linear`
                                    : 'none',
                                // Lamps out of step with each other, as real ones are.
                                animationDelay: `${-0.37 * (index % 7)}s`
                            }}
                        />
                    ))}
                </div>
            )}
            {/* What the party has just gained, over the chest, the fallen or whoever is led: above the figures. */}
            <GainLayer
                tile={fit.tile}
                gains={gainsOnPlace(gains, id => instance.entities.find(one => one.id === id)?.position,
                    (instance.entities.find(one => one.id === (actorId ?? activeEntityId))
                        ?? instance.entities.find(one => one.faction === 'party'))?.position)}
            />
            <FigureLayer
                tile={fit.tile}
                figures={[
                    /* Townsfolk first, so one of the party standing with them is drawn in front. */
                    ...[...townsfolk, ...stationedFolk].map(one => ({
                        ...one, animation: 'idle' as const, facing: 'front' as const, glideMs: 0
                    })),
                    ...onScreen.map((one): PlacedFigure => ({
                        id: one.id,
                        figure: figured.get(one.id)!,
                        at: one.position,
                        animation: figureState(one.id).animation,
                        facing: figureState(one.id).facing,
                        glideMs: figureGlides.get(one.id) ?? 0,
                        hovered: highlightId === one.id,
                        ring: one.id === (actorId ?? activeEntityId) ? (inCombat ? 'turn' : 'active') : undefined,
                        dim: dimOf(one),
                        health: healthBarOf(one),
                        span: one.span
                    }))
                ]}
            />
            </div>
        </div>
    );
};
