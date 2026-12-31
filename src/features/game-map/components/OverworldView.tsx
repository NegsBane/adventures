/**
 * The overworld: a scrolling viewport onto an unbounded, chunk-generated world (ADR-010).
 *
 * The party stays centred and the world moves around them, so there is no map edge to
 * reach. Chunks load as the viewport uncovers them.
 */

import React, { useCallback, useEffect, useMemo } from 'react';
import { Position } from '../../room-editor/types/Room';
import { World, WorldLocation } from '../../world/types/World';
import { BIOMES } from '../../world/types/Biome';
import { Character } from '../../character-builder/types/Character';
import { OverworldTile } from '../hooks/useOverworld';
import { Button, useElementSize } from '../../../shared';
import { useDirectionalInput } from '../hooks/useDirectionalInput';
import { fitUnbounded } from '../utils/Viewport';
import { GainLayer, gainsOnLand, useGainFloats } from './GainFloats';
import { MiniMapSource } from '../utils/MiniMap';
import { MiniMap } from './MiniMap';
import { START_LABEL, StartStar } from './StartStar';
import { monsterLevelAt, tilesToNextLevel } from '../../world/utils/MonsterLevels';
import { counted } from '../../../shared/utils/Words';
import { MapHudRenderer } from './MapHud';
import { TokenFace } from './TokenFace';
import { FigureLayer } from '../../sprites/components/FigureLayer';
import { figureOf } from '../../sprites/utils/Figures';
import { useFigureMotion } from '../../sprites/hooks/useFigureMotion';
import { useCamera, useGlides } from '../hooks/useCamera';
import { WALK_STEP_MS } from '../../sprites/data/Animations';
import { Picture } from './Picture';
import { conveyancePicture } from '../../party/utils/ConveyancePictures';
import { joinsAny, locationPicture } from '../utils/LocationPictures';
import { biomePictureAt, riverPicture, roadPicture } from '../utils/TerrainPictures';
import { nodePicture } from '../../gathering/utils/NodePictures';
import { ResourceNode } from '../../gathering/utils/Nodes';
import { NODE_KINDS } from '../../gathering/data/Nodes';
import { GATHERED_ITEMS, Tracked, trackItem, trackKind, trackedKinds } from '../../gathering/utils/Tracking';
import { stealthAvoidance } from '../../items/utils/StealthGear';

interface OverworldViewProps {
    world: World;
    rows: OverworldTile[][];
    partyPosition: Position;
    leader: Character | null;
    /** The rest of the party, walking in single file behind the leader. */
    followers: Array<{ position: Position; character: Character | null }>;
    /**
     * What the party is travelling on, if anything — see `Conveyance.ts`.
     *
     * When set, the file behind the leader is **not drawn**. Six riders is a column of
     * horses and a boat is a boat; a queue of characters trailing either would say the
     * party is walking alongside their own transport.
     */
    travellingAs?: { id?: string; kind: 'boat' | 'mount'; name: string } | null;
    currentTile: OverworldTile | null;
    locationHere: WorldLocation | null;
    conditions: string;
    weatherDescription: string;
    onTravel: (position: Position) => void;
    onTravelBy: (dx: number, dy: number) => void;
    onEnterLocation: (location: WorldLocation) => void;
    /**
     * Something to harvest underfoot, with who would do it and how likely it is to go well —
     * see `features/gathering`. Worked out by the caller, which has the party and the items.
     */
    harvestHere?: { node: ResourceNode; who: string; chance: number; left: number } | null;
    onHarvest?: (node: ResourceNode) => void;
    /** A wild animal underfoot, and who would best tame it (`bases/utils/Taming.ts`). */
    tameHere?: { node: ResourceNode; who: string; chance: number } | null;
    onTame?: (node: ResourceNode) => void;
    /**
     * The party's stealth — everybody's worn stealth gear, added up (`items/utils/StealthGear.ts`).
     * On the title bar because it is out here that it counts: it is what makes the road quieter.
     */
    partyStealth?: number;
    /** The party's chance to escape an ambush, 0 to 1 — see `items/utils/ExplorationGear.ts`. */
    partyEscape?: number;
    stranded: boolean;
    onRescue: () => void;
    /** Everything the corner minimap draws from. See `utils/MiniMap.ts`. */
    miniMap: MiniMapSource;
    /**
     * The resource marked on the minimap, and how to change it — the picker under the minimap,
     * or a recipe's *Gathered* badge. See `gathering/utils/Tracking.ts`. Absent, no picker.
     */
    tracked?: Tracked | null;
    /** A place marked on the minimap: a base shown from the overview. */
    beacon?: { at: Position; label: string } | null;
    onTrack?: (tracked: Tracked | null) => void;
    /**
     * How many tiles now fit, reported after measuring.
     *
     * The tile *count* is what the hook needs in order to generate the right chunks, but
     * only this component knows how much room the grid actually has. Measuring here and
     * reporting upward keeps a single measurement rather than guessing at the parent's
     * padding. It cannot loop: the grid is sized by the flex layout, not by its contents.
     */
    onViewportChange?: (cols: number, rows: number) => void;
    /**
     * Whose ground a tile is, once the party can tell.
     *
     * The Lore Archive's first chapter is about an administration that split over what was
     * to be written down, and its payout is that the party can finally read the map
     * politically — so the answer arrives as a **function supplied by the caller** rather
     * than as a seed and an override table this component would have to interpret. Absent,
     * or returning null, the map says nothing about who holds what, which is exactly the
     * state a party who has not read that chapter should be in.
     */
    holderAt?: (position: Position, locationId?: string | null) => string | null;
    /** Controls at the start of the title bar, before the world's name — the games menu. */
    titleStart?: React.ReactNode;
    /** Controls at the end of the title bar — help, and the minimap switch. */
    titleEnd?: React.ReactNode;
    /**
     * The layer over the map, supplied by `GameMap`. See `MapHud`.
     *
     * Absent — as in a test that renders this view on its own — the minimap sits in its
     * corner and the readout goes under the map, which is how this view looked before it
     * had a HUD laid over it.
     */
    renderHud?: MapHudRenderer;
    /** The country live, in three dimensions, in place of the grid of tiles — `live-world/LiveLand`. */
    live?: React.ReactNode;
}

export const OverworldView: React.FC<OverworldViewProps> = ({
        beacon,
world,
    rows,
    partyPosition,
    leader,
    followers,
    travellingAs,
    currentTile,
    locationHere,
    conditions,
    weatherDescription,
    onTravel,
    onTravelBy,
    onEnterLocation,
    harvestHere,
    onHarvest,
    tameHere,
    onTame,
    partyStealth,
    partyEscape,
    stranded,
    onRescue,
    miniMap,
    tracked = null,
    onTrack,
    onViewportChange,
    holderAt,
    titleStart,
    titleEnd,
    renderHud,
    live
}) => {
    const width = rows[0]?.length ?? 0;

    const [gridRef, gridSize] = useElementSize<HTMLDivElement>();
    const fit = fitUnbounded(gridSize.width, gridSize.height);

    useEffect(() => {
        /*
         * Two rings of tiles past the edge, so the camera never glides empty ground into view —
         * see `DungeonView`'s `overscan` for why one is not enough.
         */
        onViewportChange?.(fit.cols + 4, fit.rows + 4);
    }, [fit.cols, fit.rows, onViewportChange]);

    const handleStep = useCallback(
        (step: { x: number; y: number }) => onTravelBy(step.x, step.y),
        [onTravelBy]
    );
    /*
     * Enter (or F, Space, Insert — the interact keys) does what the title bar's button offers:
     * goes into the place the party is standing on, or else works the resource under it —
     * the same order the bar puts them in, so the key and the button never disagree.
     * Nothing to interact with anywhere else on the road, so nothing is bound there.
     */
    const canHarvest = harvestHere !== undefined && harvestHere !== null && onHarvest !== undefined;
    const interactHere = useCallback(() => {
        if (locationHere) onEnterLocation(locationHere);
        else if (harvestHere && onHarvest) onHarvest(harvestHere.node);
    }, [locationHere, onEnterLocation, harvestHere, onHarvest]);
    useDirectionalInput(handleStep, !stranded && !live, locationHere || canHarvest ? interactHere : undefined);

    /**
     * Follower lookup by tile.
     *
     * Nearest-first, so when two followers share a tile — which happens the moment a new
     * companion joins and has not yet fallen into line — the one closest to the leader is
     * drawn on top.
     */
    /*
     * The party as figures walking the road, as on a local map (`sprites/`): each faces the way
     * it last stepped and stands idle a moment after. Not for anyone the figures cannot draw yet.
     *
     * Mounted, each rides their own horse or mule in the same file (*"enough of them for
     * everybody"*). Afloat, one boat carries them all, with the leader in it — and the boat is
     * drawn even under a leader the figures cannot draw, empty, since it is the boat that matters.
     */
    const afloat = travellingAs?.kind === 'boat';
    const riding = travellingAs ? { id: travellingAs.id ?? '', kind: travellingAs.kind } : undefined;
    const leaderFigure = leader ? figureOf(leader) : null;
    const walkers = [
        ...(leaderFigure || riding ? [{ id: 'leader', position: partyPosition, figure: leaderFigure }] : []),
        ...(afloat ? [] : followers.flatMap((one, index) => {
            const figure = one.character ? figureOf(one.character) : null;
            return figure ? [{ id: `follower-${index}`, position: one.position, figure }] : [];
        }))
    ];
    const figureState = useFigureMotion(walkers);
    /* The camera glides a tile as the party walks, and the figures with it — see `useCamera`. */
    const camera = useCamera(rows[0]?.[0]?.position ?? null, fit.tile, WALK_STEP_MS);
    const walkerGlides = useGlides(walkers.map(one => ({ id: one.id, at: one.position })), WALK_STEP_MS, fit.tile);
    const walking = new Set(walkers.map(one => one.id));
    /* What the party has just gained, over the tile it came from (`utils/Gains.ts`). The live country shows its own. */
    const gains = useGainFloats();
    const tileShown = (at: { x: number; y: number }): boolean => rows.some(row => row.some(one => one.position.x === at.x && one.position.y === at.y));

    const followerAt = new Map(
        (afloat ? [] : followers)
            .map((follower, index) => [`${follower.position.x},${follower.position.y}`, { ...follower, index }] as const)
            .reverse()
    );

    const trackedIds = useMemo(() => new Set(trackedKinds(tracked).map(kind => kind.id)), [tracked]);

    const minimap = (
        <div className="minimap-overlay">
            <MiniMap source={miniMap} partyPosition={partyPosition} start={world.origin} tracked={trackedIds} beacon={beacon} compass={live !== undefined} />
            {/*
              * Which resource to mark: a kind of place, or a thing — *Timber* marks every kind
              * that gives it. Under the minimap, because it is the minimap it changes.
              */}
            {onTrack && (
                <label className="minimap-track">
                    <span aria-hidden="true">◎</span>
                    <select
                        aria-label="Mark a resource on the minimap"
                        title="Mark every one of these the party has seen on the minimap"
                        value={tracked ?? ''}
                        onChange={event => onTrack(event.target.value || null)}
                    >
                        <option value="">Mark a resource…</option>
                        <optgroup label="Places">
                            {[...NODE_KINDS].sort((a, b) => a.name.localeCompare(b.name)).map(kind => (
                                <option key={kind.id} value={trackKind(kind.id)}>{kind.name}</option>
                            ))}
                        </optgroup>
                        <optgroup label="What they give">
                            {GATHERED_ITEMS.map(name => (
                                <option key={name} value={trackItem(name)}>{name}</option>
                            ))}
                        </optgroup>
                    </select>
                </label>
            )}
        </div>
    );

    /*
     * What the map says about itself. Under the map when this view stands alone; in the
     * lower-right corner of it when there is a HUD, which is where the eye does not need to
     * be while walking.
     */
    const readout = (
        <div className="overworld-readout">
            <span>{world.discoveredLocationIds.length} {world.discoveredLocationIds.length === 1 ? 'place' : 'places'} known</span>
        </div>
    );

    return (
        <section className="overworld-view" aria-label="Overworld map">
            <header className="overworld-header">
                {titleStart}

                <div className="overworld-title">
                    <h3>{world.name}</h3>
                    <span className="overworld-coords">
                        {partyPosition.x}, {partyPosition.y}
                        {currentTile && <> · {BIOMES[currentTile.biome].name}</>}
                    </span>
                    {/*
                      * The season and the weather, here only when there is no HUD. With one,
                      * they are on the date over the map — two labels both saying *Autumn*
                      * was one too many.
                      */}
                    {!renderHud && (
                        <span className="overworld-conditions" title={weatherDescription}>
                            {conditions}
                        </span>
                    )}

                    {/*
                      * What is carrying the party, named.
                      *
                      * The token on the map changes to a sail or a horse, which says that
                      * *something* changed but not what or why it is faster. The step onto
                      * water is the moment a player most needs telling that the boat came
                      * out, and a chip beside the coordinates is where they are already
                      * looking.
                      */}
                    {travellingAs && (
                        <span className="overworld-conveyance">
                            <Picture
                                svg={conveyancePicture(travellingAs.id ?? '', travellingAs.kind)}
                                className="conveyance-picture"
                            />
                            {travellingAs.name}
                        </span>
                    )}
                    <span className="overworld-stealth" title={`${START_LABEL} The next level begins ${counted(tilesToNextLevel(partyPosition, world.origin), 'tile')} further out.`}>
                        Monsters: level {monsterLevelAt(partyPosition, world.origin)}
                    </span>
                    {partyStealth !== undefined && (
                        <span
                            className="overworld-stealth"
                            title={`Party stealth ${partyStealth}: ${Math.round(stealthAvoidance(partyStealth) * 100)}% fewer`
                                + ' encounters on the road and in camp. Everybody’s worn stealth gear, added up.'}
                        >
                            Stealth {partyStealth}
                            {partyStealth > 0 && ` · −${Math.round(stealthAvoidance(partyStealth) * 100)}%`}
                        </span>
                    )}
                    {partyEscape !== undefined && (
                        <span
                            className="overworld-stealth"
                            title="The party's chance to break away from an ambush, once a round. A small chance for anybody, and everybody's exploration gear added to it."
                        >
                            Escape {Math.round(partyEscape * 100)}%
                        </span>
                    )}
                </div>

                <div className="overworld-actions">
                    {locationHere ? (
                        <>
                            <Button variant="primary" onClick={() => onEnterLocation(locationHere)}>
                                Enter {locationHere.name}
                            </Button>
                            {/* A base's grown tile can keep a node, still there to be worked. */}
                            {locationHere.kind === 'base' && harvestHere && onHarvest && (
                                <Button
                                    variant="secondary"
                                    onClick={() => onHarvest(harvestHere.node)}
                                    title={`${harvestHere.who} has the best chance. Success or failure, it uses one of the ${harvestHere.left} left.`}
                                >
                                    {harvestHere.node.kind.verb} the {harvestHere.node.kind.name}
                                    {' '}· {harvestHere.who}, {Math.round(harvestHere.chance * 100)}% · {harvestHere.left} left
                                </Button>
                            )}
                        </>
                    ) : harvestHere && onHarvest ? (
                        /*
                         * Worked from where the party stands, and said in full before it is
                         * pressed: who will do it, how likely it is, and how much is left.
                         */
                        <Button
                            variant="primary"
                            onClick={() => onHarvest(harvestHere.node)}
                            title={`${harvestHere.who} has the best chance. Success or failure, it uses one of the ${harvestHere.left} left.`}
                        >
                            {harvestHere.node.kind.verb} the {harvestHere.node.kind.name}
                            {' '}· {harvestHere.who}, {Math.round(harvestHere.chance * 100)}% · {harvestHere.left} left
                        </Button>
                    ) : null}
                    {/*
                      * A wild herd or flock: tamed, it joins the party to be penned at a base. Up to
                      * three tries, two to settle it, and either way it is gone from the map.
                      */}
                    {!locationHere && tameHere && onTame && (
                        <Button
                            variant="secondary"
                            onClick={() => onTame(tameHere.node)}
                            title={`Up to three tries, and two must go well. ${tameHere.who} has the best chance at each. Tamed or not, the ${tameHere.node.kind.name.toLowerCase()} will be gone from here.`}
                        >
                            Tame the {tameHere.node.kind.name} · {tameHere.who}, {Math.round(tameHere.chance * 100)}% a try
                        </Button>
                    )}
                    {locationHere || harvestHere ? null : (
                        /*
                         * About the ground underfoot. It read *"Rough ground costs more."*
                         * everywhere, which on open grassland is a general truth said at the
                         * wrong moment.
                         */
                        <span className="overworld-hint">
                            {currentTile && BIOMES[currentTile.biome].travelCost > 1
                                ? `${BIOMES[currentTile.biome].name}: rough going, ${BIOMES[currentTile.biome].travelCost}× the time.`
                                : 'Easy going.'}
                        </span>
                    )}
                </div>

                {titleEnd && <div className="titlebar-end">{titleEnd}</div>}
            </header>

            {stranded && (
                <div className="overworld-stranded" role="alert">
                    <span>Your party is stranded with nowhere to go.</span>
                    <Button variant="primary" onClick={onRescue}>Return to solid ground</Button>
                </div>
            )}

            <div className="overworld-grid-wrap" ref={gridRef}>
                {/*
                  * Pinned to the corner of the map rather than placed in the flow, because
                  * the grid fills whatever space it is given — a minimap in the flow would
                  * take that space away from the thing it is a map of.
                  */}
                {renderHud
                    ? renderHud({ minimap, readout })
                    : minimap}

                {live ?? <div className="map-world" style={camera.world}>
                <div
                    className="overworld-grid"
                    style={{
                        gridTemplateColumns: `repeat(${width}, ${fit.tile}px)`,
                        gridTemplateRows: `repeat(${rows.length}, ${fit.tile}px)`,
                        fontSize: `${Math.max(8, Math.round(fit.tile * 0.6))}px`,
                        position: 'relative',
                        ...camera.place
                    }}
                >
                    {rows.flatMap(row =>
                        row.map(tile => {
                            const biome = BIOMES[tile.biome];
                            // The country itself, drawn: see `data/terrain/Biomes.ts`.
                            const country = biomePictureAt(tile.biome, world.seed, tile.position);
                            /* And a river or a road over it, the road on top: a bridge where both (`world/utils/Rivers.ts`, `Roads.ts`). */
                            const layers = [
                                tile.road ? roadPicture(tile.road, !!tile.river) : null,
                                tile.river ? riverPicture(tile.river) : null,
                                country
                            ].filter(Boolean).join(', ') || null;
                            const ways = [
                                tile.road ? (tile.river ? 'a road, bridging a river' : 'a road') : null,
                                tile.river && !tile.road ? 'a river: fording it costs extra' : null
                            ].filter(Boolean).join(', ');
                            const along = ways ? ` · ${ways}` : '';
                            const isParty =
                                tile.position.x === partyPosition.x && tile.position.y === partyPosition.y;
                            const follower = isParty
                                ? undefined
                                : followerAt.get(`${tile.position.x},${tile.position.y}`);

                            const classNames = [
                                'overworld-tile',
                                tile.reachable ? 'reachable' : '',
                                !biome.passable ? 'impassable' : '',
                                isParty ? 'party-here' : '',
                                follower ? 'follower-here' : ''
                            ].filter(Boolean).join(' ');

                            /*
                             * Whose country this is, for a party that has read the first
                             * chapter. Said on empty ground as well as on settlements,
                             * because control is region-scale — the point of knowing is
                             * seeing where one power's country stops, and that border is
                             * out in the fields rather than at anybody's gate.
                             */
                            const holder = holderAt?.(tile.position, tile.location?.id ?? null) ?? null;
                            const held = holder ? ` · ${holder}` : '';

                            const what = tile.location
                                ? `${tile.location.name} — ${biome.name} (${tile.position.x}, ${tile.position.y})${along}${held}`
                                : tile.node
                                ? `${tile.node.kind.name} — ${biome.name} (${tile.position.x}, ${tile.position.y})${along}${held}`
                                : `${biome.name} (${tile.position.x}, ${tile.position.y}) · travel ${biome.travelCost}${along}${held}`;

                            /*
                             * And what clicking it will do, which was the missing half.
                             *
                             * The label named the place and said nothing about the one thing
                             * the player wanted from it. A tile out of reach now says that a
                             * click walks a step that way — the map crosses every square
                             * between here and there by design, so *that way* is the honest
                             * promise rather than *there*.
                             */
                            const title = isParty
                                ? `${what} — you are here`
                                : tile.reachable
                                    ? `${what} — click to step here`
                                    : `${what} — click to head this way, a tile at a time`;

                            return (
                                <div
                                    key={`${tile.position.x},${tile.position.y}`}
                                    className={classNames}
                                    style={{
                                        backgroundColor: biome.color,
                                        '--terrain': layers ?? undefined
                                    } as React.CSSProperties}
                                    title={title}
                                    onClick={() => onTravel(tile.position)}
                                    /*
                                     * Only the neighbours are *controls*, though every tile
                                     * answers a click.
                                     *
                                     * A screen reader offered a grid of buttons would be
                                     * handed several hundred of them, which is worse than
                                     * being handed eight and the arrow keys — and the arrow
                                     * keys are the accessible way to walk, not this.
                                     */
                                    role={tile.reachable ? 'button' : undefined}
                                >
                                    {isParty && walking.has('leader') ? (
                                        /* Drawn by the figure layer, over the map — on foot, mounted or afloat. */
                                        <span
                                            className="overworld-party figured"
                                            aria-label={travellingAs
                                                ? `Your party, by ${travellingAs.name.toLowerCase()}`
                                                : 'Your party'}
                                            title={travellingAs?.name}
                                        />
                                    ) : isParty ? (
                                        <span className="overworld-party" aria-label="Your party">
                                            {leader ? <TokenFace character={leader} /> : '@'}
                                        </span>
                                    ) : follower?.character && walking.has(`follower-${follower.index}`) ? (
                                        <span
                                            className="overworld-follower figured"
                                            aria-label={`${follower.character.name}, following`}
                                        />
                                    ) : follower ? (
                                        <span
                                            className="overworld-follower"
                                            aria-label={follower.character
                                                ? `${follower.character.name}, following`
                                                : 'Party member, following'}
                                        >
                                            {follower.character
                                                ? <TokenFace character={follower.character} />
                                                : '·'}
                                        </span>
                                    ) : tile.location ? (
                                        <span className={`overworld-location ${tile.location.kind}${joinsAny(tile.location.baseTile?.joins) ? ' joined' : ''}`}>
                                            <Picture
                                                svg={locationPicture(tile.location)}
                                                className="location-picture"
                                            />
                                            {/* A node on a tile a base has grown into stays, drawn over the marker. */}
                                            {tile.node && tile.location.kind === 'base' && (
                                                <span className="overworld-node" aria-label={tile.node.kind.name}>
                                                    <Picture svg={nodePicture(tile.node.kind.id)} className="node-picture" />
                                                </span>
                                            )}
                                        </span>
                                    ) : tile.node ? (
                                        /* Something to harvest: on the ground, with no badge, so it never reads as a place to enter. */
                                        <span className="overworld-node" aria-label={tile.node.kind.name}>
                                            <Picture
                                                svg={nodePicture(tile.node.kind.id)}
                                                className="node-picture"
                                            />
                                        </span>
                                    ) : country ? null : (
                                        <span className="overworld-symbol" aria-hidden="true">{biome.symbol}</span>
                                    )}
                                    {tile.position.x === world.origin.x && tile.position.y === world.origin.y && (
                                        <span className="overworld-start" title={START_LABEL}><StartStar /></span>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
                <GainLayer tile={fit.tile} gains={gainsOnLand(gains, partyPosition, tileShown)} />
                <FigureLayer
                    tile={fit.tile}
                    figures={walkers.map((one, index) => ({
                        id: one.id,
                        figure: one.figure,
                        at: one.position,
                        animation: figureState(one.id).animation,
                        facing: figureState(one.id).facing,
                        side: figureState(one.id).side,
                        riding,
                        /* A file of horses out of step with each other, as real ones are. */
                        phase: index * 170,
                        glideMs: walkerGlides.get(one.id) ?? 0
                    }))}
                />
                </div>}
            </div>

            {!renderHud && <footer className="overworld-footer">{readout}</footer>}
        </section>
    );
};
