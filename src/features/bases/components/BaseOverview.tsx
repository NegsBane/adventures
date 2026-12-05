/**
 * Every base the party has, from anywhere — the plan's *Base overview screen*
 * (`bases/utils/Overview.ts` for what it reads).
 *
 * On the left, the bases, the one needing most attention first, each with how many things it
 * needs looked at; and **All bases** above them, for the totals. On the right, the one picked:
 *
 * - **Summary:** its name (renamed here), biome, overland tile, when it was founded, its layers,
 *   who is stationed there and its buildings. Level, prestige and specialization join it with
 *   *Prestige and levels* and *Specialization*.
 * - **Alerts:** what it needs looked at.
 * - **Members:** who is stationed there, their role — changed here, from anywhere — and how they are.
 * - **Storage:** what it holds, by category, and how full it is.
 * - **Production:** each production tile, who works it, about how much a day, and why less.
 * - **Build queue:** what is planned there, in order, to move or cancel from here.
 * - **Show on the overland map** and **Fast travel there**, whenever the party could set out.
 *
 * **All bases:** everything they hold, added up, and everybody stationed and where.
 */

import React, { useMemo, useState } from 'react';
import { Modal } from '../../../shared/components';
import { Button } from '../../../shared';
import { Character } from '../../character-builder/types/Character';
import { Item, formatPrice } from '../../items/types/Item';
import { fromCopper } from '../../trade/utils/Pricing';
import { Position } from '../../room-editor/types/Room';
import { formatDate } from '../../world/types/Calendar';
import { BIOMES } from '../../world/types/Biome';
import { Base, VehicleTask } from '../types/Base';
import { ROLES, ROLE_IDS, RoleId, isRoleId } from '../data/Roles';
import { capacityOf, goodsOf } from '../utils/Goods';
import { COURIER_TRIP_DAYS, goodsSaid } from '../utils/Couriers';
import { haulNetwork, haulOf } from '../utils/Haulage';
import { boatOf, isShipRoute, voyageDays, waterway, isPort } from '../utils/Shipping';
import { GREENHOUSE_NAMES, detectGreenhouses } from '../utils/Greenhouses';
import { levelOf, nextLevel, prestigeOf, prestigeParts, HOLDFAST } from '../utils/Prestige';
import { VISITOR_NAMES, VisitorDeal, waresOf, buyingPrice, recipesOffered, RECIPE_PRICE, STRONGHOLD } from '../utils/Visitors';
import { decorDef } from '../data/Decor';
import { holderOf, holderStanding, HOLDER_EFFECTS, HOLDER_MENDING, contractsAt, contractStock } from '../utils/Contracts';
import { FACTIONS, StandingRecord } from '../../factions/types/Faction';
import { Quest } from '../../quests/types/Quest';
import { recruitFor, recruitLine, tavernOf, tavernComfort, hasInnkeeper, KEEP } from '../utils/Recruits';
import { SPECIALIZATIONS, specializationRoom } from '../utils/Specializations';
import { MORALE_MOST, moraleWord, moraleOf } from '../utils/Morale';
import { seasonForDay } from '../../world/types/Weather';
import { byTheRiver, onTheRoad } from '../utils/Overland';
import { TASK_NAMES, vehiclesOf } from '../utils/Vehicles';
import { countsOf, housed, roomFor } from '../utils/Animals';
import { ANIMALS, ANIMAL_KINDS, Animal } from '../data/Animals';
import { conveyancesOwned } from '../../party/types/Conveyance';
import { crewsOf, currentNote, dailyRate, producersOf } from '../utils/Production';
import { roleOf, roleRefusal } from '../utils/Roles';
import { stationsAt, statusOf } from '../utils/Stationing';
import { startedBuilds, startedRefusal, planKey } from '../utils/CatchUp';
import { detectBuildings } from '../utils/Buildings';
import { layersOf } from '../utils/BaseTiles';
import {
    baseAlerts, alertScore, storageByCategory, combinedStorage, everyoneStationed, directionTo, BASE_NAME_LIMIT
} from '../utils/Overview';

interface BaseOverviewProps {
    isOpen: boolean;
    onClose: () => void;
    bases: Base[];
    people: Map<string, Character>;
    items: Item[];
    day: number;
    /** The run's random encounters are off: an announced raid is held. */
    encountersOff?: boolean;
    /** Where the party is on the overland, for how far each base is. */
    partyPosition: Position;
    /** The base the party is in, if it is in one: opened on it. */
    hereId: string | null;
    /** Whether the party could set out now, and how many days each base is away. */
    canFastTravel: boolean;
    daysTo: (base: Base) => number | null;
    onRename: (baseId: string, name: string) => string;
    onSetRole: (characterId: string, role: RoleId | null, baseId: string) => string;
    onMovePlan: (key: string, by: -1 | 1, baseId: string) => void;
    onCancelPlan: (key: string, baseId: string) => string;
    onFastTravel: (base: Base) => void;
    onShowOnOverland: (base: Base) => void;
    /** A courier route from a base, or another good on one (`utils/Couriers.ts`). Says what happened. */
    onAddRoute?: (baseId: string, toBaseId: string, itemId: string, keep: number, by?: 'couriers' | 'ship') => string;
    /** A courier route, or one good on it, taken off a base. */
    onRemoveRoute?: (baseId: string, routeId: string, itemId?: string) => string;
    /** The bases the party could go to now by the base waypoint it stands beside (`utils/Waypoints.ts`). */
    byWaypoint?: Base[];
    onWaypointTravel?: (base: Base) => void;
    /** The party's conveyances, by id (`party/types/Conveyance.ts`), to give to the base it is in. */
    owned?: string[];
    /** A conveyance given to a base's task (`utils/Vehicles.ts`). Says what happened. */
    onAssignVehicle?: (baseId: string, conveyanceId: string, task: VehicleTask, routeId?: string) => string;
    /** A vehicle taken back from a base into the party's set. */
    onReleaseVehicle?: (baseId: string, conveyanceId: string) => string;
    /** The party's farm animals, bought or tamed, to pen (`utils/Animals.ts`). */
    partyAnimals?: Animal[];
    /** One penned at the base the party is in. Says what happened. */
    onPenAnimal?: (baseId: string, animalId: string) => string;
    /** The party's crest, if it has picked one (`Party.crest`). */
    crest?: { colour: string; secondary: string } | null;
    /** Decor recipes the party has bought (`Party.knownRecipes`). */
    knownRecipes?: string[];
    /** The party's purse, in copper, for what it can afford. */
    purse?: number;
    /** Whether the party has six: a recruit can still be stationed. */
    partyFull?: boolean;
    /** The party's standings, for the base's holder (`utils/Contracts.ts`). */
    standings?: StandingRecord;
    /** The run's quests, for each base's supply contracts. */
    quests?: Quest[];
    /** Take a contract on, as any quest. */
    onAcceptContract?: (questId: string) => void;
    /** Deliver one from the store of the base the party is in. Says what happened. */
    onDeliverContract?: (baseId: string, questId: string) => string;
    /** Deal with a visitor waiting at the base the party is in (`utils/Visitors.ts`). Says what happened. */
    onDealWithVisitor?: (baseId: string, visitorId: string, deal: VisitorDeal) => string;
    /** Pick it, once. Says what happened. */
    onSetCrest?: (colour: string, secondary: string) => string;
}

const ALL = 'all';

export const BaseOverview: React.FC<BaseOverviewProps> = ({
    isOpen, onClose, bases, people, items, day, encountersOff = false, partyPosition, hereId, canFastTravel, daysTo,
    onRename, onSetRole, onMovePlan, onCancelPlan, onFastTravel, onShowOnOverland,
    onAddRoute, onRemoveRoute, byWaypoint = [], onWaypointTravel, owned = [], onAssignVehicle, onReleaseVehicle,
    partyAnimals = [], onPenAnimal, crest = null, onSetCrest, knownRecipes = [], purse = 0, onDealWithVisitor, partyFull = false,
    standings = {}, quests = [], onAcceptContract, onDeliverContract
}) => {
    /* The colours being picked for the crest. */
    const [crestColour, setCrestColour] = useState('#a83a2a');
    const [crestSecondary, setCrestSecondary] = useState('#f2e6c8');
    /* A vehicle being given: which, and to what. */
    const [giving, setGiving] = useState<string>('');
    const [givingTo, setGivingTo] = useState<VehicleTask>('couriers');
    /* A route being written: where to, what, and how many to keep. */
    const [routeTo, setRouteTo] = useState<string>('');
    const [routeItem, setRouteItem] = useState<string>('');
    const [routeKeep, setRouteKeep] = useState<string>('0');
    const [routeBy, setRouteBy] = useState<'couriers' | 'ship'>('couriers');
    /* A boat being given to a shipping route, by route id. */
    const [sailing, setSailing] = useState<Record<string, string>>({});
    const alerts = useMemo(() => new Map(bases.map(base => [base.id, baseAlerts(base, people, items, { today: day, encountersOff })])), [bases, people, items, day, encountersOff]);
    const ordered = useMemo(() => [...bases].sort((a, b) =>
        alertScore(alerts.get(b.id) ?? []) - alertScore(alerts.get(a.id) ?? []) || a.name.localeCompare(b.name)), [bases, alerts]);
    const [picked, setPicked] = useState<string>(hereId ?? ordered[0]?.id ?? ALL);
    const [notice, setNotice] = useState<string | null>(null);
    const [naming, setNaming] = useState<string>('');
    const base = bases.find(one => one.id === picked) ?? null;

    const say = (said: string) => setNotice(said);

    const summary = (one: Base) => {
        const buildings = detectBuildings(one).length;
        /* At it already (inside, or on its overland tile), there is nowhere to travel. */
        const atIt = one.id === hereId || directionTo(partyPosition, one.position) === 'here';
        const away = atIt ? null : daysTo(one);
        return (
            <div className="npc-shop">
                <h4>Summary</h4>
                <form
                    className="npc-service"
                    onSubmit={event => {
                        event.preventDefault();
                        say(onRename(one.id, naming || one.name));
                        setNaming('');
                    }}
                >
                    <input
                        aria-label={`A new name for ${one.name}`}
                        maxLength={BASE_NAME_LIMIT}
                        placeholder={one.name}
                        value={naming}
                        onChange={event => setNaming(event.target.value)}
                    />
                    <Button variant="secondary" size="small" type="submit" disabled={naming.trim().length === 0}>Rename</Button>
                </form>
                <p className="npc-note">
                    {BIOMES[one.biome]?.name ?? one.biome} · at {one.position.x}, {one.position.y} on the overland,{' '}
                    {directionTo(partyPosition, one.position) === 'here' ? 'where the party is' : `${directionTo(partyPosition, one.position)} of the party`}
                    {' · '}founded {formatDate(one.foundedDay)} · {layersOf(one).length} layer{layersOf(one).length === 1 ? '' : 's'}
                    {' · '}{stationsAt(one).length} stationed · {buildings} building{buildings === 1 ? '' : 's'}
                    {onTheRoad(one) ? ' · on the road' : ''}{byTheRiver(one) ? ' · by a river' : ''}{isPort(one) ? ' · a port' : ''}
                </p>
                {/* Under glass (`utils/Greenhouses.ts`): what each is, so the player sees the tier take. */}
                {(() => {
                    const glass = layersOf(one).flatMap(layer => detectGreenhouses(one, layer.depth));
                    return glass.length > 0
                        ? <p className="npc-note">Under glass: {glass.map(g => `a ${GREENHOUSE_NAMES[g.tier]} (${g.building.interior.length} tiles)`).join(', ')}.</p>
                        : null;
                })()}
                {/* Its level and prestige (`utils/Prestige.ts`): what it is, how far to the next, and from what. */}
                {(() => {
                    const level = levelOf(one);
                    const next = nextLevel(one);
                    const prestige = prestigeOf(one);
                    const parts = prestigeParts(one);
                    return (
                        <p className="npc-note base-level" title={parts.length > 0 ? parts.map(part => `${part.what}: ${part.points}`).join(' · ') : 'Nothing built or done yet.'}>
                            <strong>Level {level.level}, {level.name}</strong> · {prestige} prestige
                            {next ? ` · ${next.name} at ${next.at}, for ${next.unlocks}` : ' · the highest level'}
                            {parts.length > 0 ? ` · from ${parts.map(part => `${part.what} ${part.points}`).join(', ')}` : ''}
                        </p>
                    );
                })()}
                {/* Its specializations (`utils/Specializations.ts`): held, and what it would take for one. */}
                {(() => {
                    const held = (one.specializations ?? []).map(id => SPECIALIZATIONS[id]).filter(Boolean);
                    const room = specializationRoom(one);
                    return (
                        <p className="npc-note base-specialization">
                            {held.length > 0
                                ? held.map(spec => `${spec.name}: ${spec.gives}${spec.best.includes(one.biome) ? ', the more in its own land' : ''}`).join(' · ')
                                : room === 0
                                    ? 'No specialization: an Outpost earns one by what it builds.'
                                    : 'No specialization yet: earned by what is built. A Mining outpost by 2 mines or quarries and a smelter, a Farmstead by fields, a pen and a granary, a Fortress by walling in the camp; and more.'}
                            {held.length > 0 && held.length < room ? ' · room for one more' : ''}
                        </p>
                    );
                })()}
                <div className="npc-service">
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={() => onShowOnOverland(one)}
                        title="Mark it on the overland minimap, with a ring at the edge if it is past it."
                    >
                        Show on the overland map
                    </Button>
                    <Button
                        variant="primary"
                        size="small"
                        disabled={!canFastTravel || away === null}
                        title={atIt
                            ? 'The party is there already.'
                            : !canFastTravel
                            ? 'Out on the overland, and not in a fight, the party can set out.'
                            : away === null ? 'It is not on the fast-travel list.' : `${away} day${away === 1 ? '' : 's'} on the road.`}
                        onClick={() => onFastTravel(one)}
                    >
                        Fast travel there{away !== null ? ` · ${away} day${away === 1 ? '' : 's'}` : ''}
                    </Button>
                    {/* From beside a base waypoint, to a linked base: a day at any distance (`utils/Waypoints.ts`). */}
                    {onWaypointTravel && byWaypoint.some(other => other.id === one.id) && (
                        <Button
                            variant="primary"
                            size="small"
                            title="Through the base waypoint the party stands beside: a day, however far."
                            onClick={() => onWaypointTravel(one)}
                        >
                            By waypoint · 1 day
                        </Button>
                    )}
                </div>
            </div>
        );
    };

    const alertsOf = (one: Base) => {
        const list = alerts.get(one.id) ?? [];
        return (
            <div className="npc-shop">
                <h4>Alerts</h4>
                {list.length === 0 ? <p className="panel-empty">Nothing needs looking at.</p> : (
                    <ul className="shop-list">
                        {list.map((alert, index) => (
                            <li key={index} className="shop-row base-row">
                                <span className="shop-name">{alert.weight === 3 ? '⚠ ' : ''}{alert.text}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        );
    };

    const membersOf = (one: Base) => (
        <div className="npc-shop">
            <h4>Members</h4>
            {stationsAt(one).length === 0 ? <p className="panel-empty">Nobody is stationed here.</p> : (
                <ul className="shop-list">
                    {stationsAt(one).map(station => {
                        const who = people.get(station.characterId);
                        if (!who) return null;
                        const role = roleOf(station);
                        /*
                         * Worked out at each day's catch-up; until the first, worked out here from the
                         * same rules, so an old save shows a member's morale and its reasons at once
                         * (the Phase 4 playtest read "5, steady" with none).
                         */
                        const mood = station.morale !== undefined
                            ? { morale: station.morale, notes: station.moraleNotes ?? [] }
                            : moraleOf({ base: one, station, who, people, items, season: seasonForDay(day), day });
                        return (
                            <li key={station.characterId} className="shop-row base-row">
                                <span className="shop-name">
                                    {who.name}
                                    <span className="shop-note" title={mood.notes.join(' · ')}>
                                        {statusOf(who)} · morale {mood.morale} of {MORALE_MOST}, {moraleWord(mood.morale)}
                                    </span>
                                </span>
                                <select
                                    aria-label={`${who.name}'s role at ${one.name}`}
                                    value={role ?? ''}
                                    onChange={event => {
                                        const chosen = event.target.value;
                                        say(onSetRole(who.id, isRoleId(chosen) ? chosen : null, one.id));
                                    }}
                                >
                                    <option value="">No role</option>
                                    {ROLE_IDS.map(id => {
                                        const why = roleRefusal({ base: one, characterId: who.id, role: id, name: who.name });
                                        return <option key={id} value={id} disabled={why !== null} title={why ?? ROLES[id].does}>{ROLES[id].name}</option>;
                                    })}
                                </select>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );

    const storageOf = (one: Base) => {
        const held = storageByCategory(one, items);
        const room = capacityOf(one, items, people);
        return (
            <div className="npc-shop">
                <h4>Storage · {room.used} of {room.capacity}{room.over ? ' · over capacity' : ''}</h4>
                {held.categories.length === 0 && held.loads.length === 0 ? <p className="panel-empty">The store is empty.</p> : (
                    <ul className="shop-list">
                        {held.categories.map(({ category, goods }) => (
                            <li key={category} className="shop-row base-row">
                                <span className="shop-name">
                                    {category}
                                    <span className="shop-note">{goods.map(good => `${good.count} ${good.name}`).join(', ')}</span>
                                </span>
                            </li>
                        ))}
                        {held.loads.length > 0 && (
                            <li className="shop-row base-row">
                                <span className="shop-name">
                                    Trade loads
                                    <span className="shop-note">{held.loads.map(load => `${load.count} ${load.tag}`).join(', ')}</span>
                                </span>
                            </li>
                        )}
                    </ul>
                )}
            </div>
        );
    };

    const productionOf = (one: Base) => {
        const producers = producersOf(one);
        const crews = crewsOf(one, people);
        const over = capacityOf(one, items, people).over;
        const network = haulNetwork(one);
        return (
            <div className="npc-shop">
                <h4>Production</h4>
                {producers.length === 0 ? <p className="panel-empty">No production tiles.</p> : (
                    <ul className="shop-list">
                        {producers.map(producer => {
                            const crew = crews.get(producer.key) ?? [];
                            const haul = haulOf(one, producer, network);
                            const rate = dailyRate({ base: one, def: producer.def, crew, day, over, haul: haul.rate });
                            const note = currentNote(one, producer, crew);
                            return (
                                <li key={producer.key} className="shop-row base-row">
                                    <span className="shop-name">
                                        {producer.def.name}
                                        <span className="shop-note">
                                            {crew.length > 0 ? crew.map(who => who.name).join(', ') : 'unstaffed'}
                                            {/* A field ripens over days, and says how far it has grown (`utils/Farming.ts`). */}
                                            {producer.def.crop ? (note ? '' : ' · sown, and growing') : rate > 0 ? ` · about ${rate.toFixed(1)} a day` : ''}
                                            {haul.by ? ` · hauled by ${haul.by}, ×${haul.rate.toFixed(2)}` : ' · no road or rail to a store'}
                                            {note ? ` · ${note}` : ''}
                                        </span>
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        );
    };

    const queueOf = (one: Base) => {
        const queue = startedBuilds(one);
        return (
            <div className="npc-shop">
                <h4>Build queue</h4>
                {queue.length === 0 ? <p className="panel-empty">Nothing planned.</p> : (
                    <ul className="shop-list">
                        {queue.map((job, index) => {
                            const key = planKey(job.depth, job.position);
                            const waiting = startedRefusal(one, job, items);
                            return (
                                <li key={key} className="shop-row base-row">
                                    <span className="shop-name">
                                        {index + 1}. {job.choice.name}
                                        <span className="shop-note">
                                            {job.progress > 0 ? `${Math.round((100 * job.progress) / job.needed)}% built` : 'a ghost'}
                                            {waiting ? ` · ${waiting}` : ' · ready for the builders'}
                                        </span>
                                    </span>
                                    <Button variant="secondary" size="small" disabled={index === 0} title="Earlier in the queue." onClick={() => onMovePlan(key, -1, one.id)}>↑</Button>
                                    <Button variant="secondary" size="small" disabled={index === queue.length - 1} title="Later in the queue." onClick={() => onMovePlan(key, 1, one.id)}>↓</Button>
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        aria-label={`Cancel the ${job.choice.name.toLowerCase()} at ${one.name}`}
                                        onClick={() => say(onCancelPlan(key, one.id))}
                                    >
                                        ✕
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        );
    };

    const animalsPanel = (one: Base) => {
        const room = roomFor(one);
        const homes = housed(one);
        const count = countsOf(one.animals ?? []);
        const here = hereId === one.id;
        const kept = ANIMAL_KINDS.filter(kind => count[kind] > 0);
        return (
            <div className="npc-shop">
                <h4>Animals</h4>
                <p className="npc-note">
                    Room: {room.hens} hen{room.hens === 1 ? '' : 's'} in coops, {room.pens} in pens ({room.cattle} of them cattle, by the barns).
                    Farmhands tend them; they need no feed.
                </p>
                {kept.length === 0 ? <p className="panel-empty">No animals.</p> : (
                    <ul className="shop-list">
                        {kept.map(kind => (
                            <li key={kind} className="shop-row base-row">
                                <span className="shop-name">
                                    {ANIMALS[kind].name} × {count[kind]}
                                    <span className="shop-note">
                                        {homes[kind] === count[kind] ? 'all housed' : `${homes[kind]} housed, ${count[kind] - homes[kind]} with no home`}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
                {one.animalNote && <p className="npc-note">{one.animalNote}</p>}
                {onPenAnimal && here && partyAnimals.length > 0 && (
                    <ul className="shop-list">
                        {partyAnimals.map(animal => (
                            <li key={animal.id} className="shop-row base-row">
                                <span className="shop-name">{ANIMALS[animal.kind].one.replace(/^an? /, '').replace(/^./, c => c.toUpperCase())}, with the party</span>
                                <Button variant="primary" size="small" onClick={() => say(onPenAnimal(one.id, animal.id))}>
                                    Pen at {one.name}
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                {!here && partyAnimals.length > 0 && <p className="panel-empty">The party&rsquo;s animals are penned at the base, where they are.</p>}
            </div>
        );
    };

    /* Visitors waiting, and what wanderers have told (`utils/Visitors.ts`). */
    const visitorsPanel = (one: Base) => {
        const waiting = one.visitors ?? [];
        const here = hereId === one.id;
        const level = levelOf(one).level;
        const held = Object.entries(goodsOf(one).items)
            .filter(([, count]) => count > 0)
            .map(([id]) => items.find(item => item.id === id))
            .filter((item): item is Item => item !== undefined)
            .sort((a, b) => a.name.localeCompare(b.name));
        /* Coins as the game writes them: 3g 5s (`Item.formatPrice`). */
        const copper = (amount: number) => formatPrice(fromCopper(amount));
        const act = (visitorId: string, deal: VisitorDeal) => onDealWithVisitor && say(onDealWithVisitor(one.id, visitorId, deal));
        return (
            <div className="npc-shop">
                <h4>Visitors &amp; events</h4>
                <p className="npc-note">
                    {level < HOLDFAST
                        ? 'Wanderers come to an Outpost now and then; traders, and merchants to a base with a specialization, come to a Holdfast.'
                        : level < STRONGHOLD
                            ? 'Traders come oftener to a market stall, and oftener still to a Trading post. Envoys come to a Stronghold.'
                            : 'Envoys come from the factions the party stands well with.'}
                    {' '}{level >= KEEP ? 'Recruits come to a Keep, oftener with an Innkeeper and a comfortable tavern. ' : ''}They wait to be seen, however long the party is away.
                </p>
                {/* The region's holder, and what the party's standing with it means here (`utils/Contracts.ts`). */}
                {(() => {
                    const holder = holderOf(one);
                    if (!holder) return null;
                    const label = holderStanding(one, standings);
                    return (
                        <p className="npc-note">
                            {one.name} stands in land held by {FACTIONS[holder].name}. The party is {label} with them: {HOLDER_EFFECTS[label]}.
                            {(label === 'cold' || label === 'hostile') && ` ${HOLDER_MENDING}`}
                        </p>
                    );
                })()}
                {/* Supply contracts: ordinary quests, delivered from the store, with no deadline. */}
                {contractsAt(one, quests).length > 0 && (
                    <ul className="shop-list" aria-label={`Contracts at ${one.name}`}>
                        {contractsAt(one, quests).map(quest => {
                            const step = quest.steps[0];
                            const have = contractStock(one, quest, items);
                            return (
                                <li key={quest.id} className="shop-row base-row">
                                    <span className="shop-name">
                                        {quest.title}
                                        <span className="shop-note">{Math.min(have, step.required)} of {step.required} in store · {quest.goldReward} gold</span>
                                    </span>
                                    {quest.status === 'offered' && onAcceptContract && (
                                        <Button variant="primary" size="small" onClick={() => { onAcceptContract(quest.id); say(`The party takes on the contract: ${step.description.toLowerCase()}.`); }}>Take on</Button>
                                    )}
                                    {quest.status === 'active' && onDeliverContract && (
                                        <Button variant="primary" size="small" disabled={hereId !== one.id || have < step.required}
                                            title={hereId !== one.id ? `Delivered at ${one.name}.` : have < step.required ? 'The store has too few.' : undefined}
                                            onClick={() => say(onDeliverContract(one.id, quest.id))}>Deliver</Button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
                {/* The tavern's evenings (`utils/Tavern.ts`). */}
                <p className="npc-note">
                    {tavernOf(one)
                        ? `The tavern (comfort ${tavernComfort(one)}${hasInnkeeper(one) ? ', with an Innkeeper' : ''}) has an evening now and then while the party is here: feasts, music, stories, contests, a recruit at the bar; and the harvest and midwinter festivals every year.${one.tavern?.heldDay !== undefined ? ` The last was on day ${one.tavern.heldDay + 1}.` : ''}`
                        : 'A building with a bar counter, a table, a hearth and kegs, given the purpose of a tavern, has evenings while the party is here.'}
                </p>
                {waiting.length === 0 ? <p className="panel-empty">Nobody is waiting.</p> : (
                    <ul className="shop-list">
                        {waiting.map(visitor => {
                            const name = visitor.kind === 'envoy' && visitor.faction
                                ? `Envoy of the ${visitor.faction.charAt(0).toUpperCase()}${visitor.faction.slice(1)}`
                                : VISITOR_NAMES[visitor.kind];
                            const wares = waresOf(one, visitor, items, people);
                            const recipes = recipesOffered(visitor, knownRecipes);
                            const trades = visitor.kind === 'trader' || visitor.kind === 'specialist';
                            const since = day - visitor.arrivedDay;
                            return (
                                <li key={visitor.id} className="shop-row base-row base-visitor">
                                    <span className="shop-name">
                                        {name}
                                        <span className="shop-note">waiting {since <= 0 ? 'since today' : `${since} day${since === 1 ? '' : 's'}`}</span>
                                    </span>
                                    {!here || !onDealWithVisitor ? <span className="shop-note">to be seen at {one.name}</span> : (
                                        <div className="base-visitor-deal">
                                            {wares.length > 0 && (
                                                <ul className="shop-list" aria-label={`${name}'s wares`}>
                                                    {wares.map(({ item, price }) => (
                                                        <li key={item.id} className="shop-row">
                                                            <span className="shop-name">{item.name}<span className="shop-note">{copper(price)}</span></span>
                                                            <Button variant="primary" size="small" disabled={purse < price} onClick={() => act(visitor.id, { kind: 'buy', itemId: item.id })}>Buy</Button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {recipes.length > 0 && (
                                                <ul className="shop-list" aria-label={`${name}'s makings`}>
                                                    {recipes.map(id => (
                                                        <li key={id} className="shop-row">
                                                            <span className="shop-name">The making of a {(decorDef(id)?.name ?? id).toLowerCase()}<span className="shop-note">{copper(RECIPE_PRICE)}</span></span>
                                                            <Button variant="primary" size="small" disabled={purse < RECIPE_PRICE} onClick={() => act(visitor.id, { kind: 'recipe', recipeId: id })}>Learn</Button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {trades && held.length > 0 && (
                                                <ul className="shop-list" aria-label={`Sell to the ${name.toLowerCase()}`}>
                                                    {held.map(item => (
                                                        <li key={item.id} className="shop-row">
                                                            <span className="shop-name">Sell {item.name}<span className="shop-note">{copper(buyingPrice(one, item, people))} · {goodsOf(one).items[item.id]} in store</span></span>
                                                            <Button variant="secondary" size="small" onClick={() => act(visitor.id, { kind: 'sell', itemId: item.id })}>Sell</Button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {/* A recruit: who they are, and whether they will join (`utils/Recruits.ts`). */}
                                            {visitor.kind === 'recruit' && (() => {
                                                const recruit = recruitFor(one, visitor.id);
                                                return (
                                                    <>
                                                        <p className="npc-note">{recruitLine(recruit, visitor.joins === true, one)}</p>
                                                        {visitor.joins && (
                                                            <>
                                                                <Button variant="primary" size="small" disabled={partyFull} title={partyFull ? 'The party has six: they can be stationed here instead.' : undefined}
                                                                    onClick={() => act(visitor.id, { kind: 'join', where: 'party' })}>Join the party</Button>
                                                                <Button variant="primary" size="small" onClick={() => act(visitor.id, { kind: 'join', where: 'base' })}>Station at {one.name}</Button>
                                                            </>
                                                        )}
                                                    </>
                                                );
                                            })()}
                                            {(visitor.kind === 'envoy' || visitor.kind === 'wanderer') && <Button variant="primary" size="small" onClick={() => act(visitor.id, { kind: 'hear' })}>Hear them out</Button>}
                                            <Button variant="secondary" size="small" onClick={() => act(visitor.id, { kind: 'send' })}>Send on</Button>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
                {(one.rumours ?? []).length > 0 && (
                    <>
                        <p className="npc-note">Heard of, from wanderers:</p>
                        <ul className="shop-list">
                            {(one.rumours ?? []).map(rumour => (
                                <li key={rumour.locationId} className="shop-row base-row">
                                    <span className="shop-name">{rumour.name}<span className="shop-note">{directionTo(one.position, rumour.at)} of {one.name}</span></span>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>
        );
    };

    const vehiclesPanel = (one: Base) => {
        const kept = vehiclesOf(one);
        const here = hereId === one.id;
        /* A boat is given from its shipping route, below. */
        const giveable = conveyancesOwned(owned).filter(what => what.kind !== 'boat');
        const chosen = giving && giveable.some(what => what.id === giving) ? giving : giveable[0]?.id ?? '';
        return (
            <div className="npc-shop">
                <h4>Vehicles</h4>
                <p className="npc-note">
                    A horse or a cart given to the base works one task: the Couriers (a mount makes trips quicker
                    and carries more, a cart more again) or hauling (a cart for cart tracks, a mount along roads).
                    A boat sails a shipping route, given from the route. Kept in a stable, a cart shed or at a dock,
                    one each. Given and taken back here, at the base.
                </p>
                {kept.length === 0 ? <p className="panel-empty">No vehicles.</p> : (
                    <ul className="shop-list">
                        {kept.map(vehicle => (
                            <li key={vehicle.conveyanceId} className="shop-row base-row">
                                <span className="shop-name">
                                    {vehicle.conveyance.name}
                                    <span className="shop-note">
                                        {vehicle.task === 'shipping'
                                            ? `Sailing to ${bases.find(other => other.id === (one.routes ?? []).find(route => route.id === vehicle.routeId)?.toBaseId)?.name ?? 'nowhere: its route is gone'}`
                                            : `For ${TASK_NAMES[vehicle.task]}`}, since {formatDate(vehicle.since)}
                                    </span>
                                </span>
                                {onReleaseVehicle && here && (
                                    <Button variant="secondary" size="small" onClick={() => say(onReleaseVehicle(one.id, vehicle.conveyanceId))}>
                                        Take back
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {onAssignVehicle && here && giveable.length > 0 && (
                    <form
                        className="npc-service base-route-form"
                        onSubmit={event => {
                            event.preventDefault();
                            say(onAssignVehicle(one.id, chosen, givingTo));
                        }}
                    >
                        <select aria-label={`A vehicle to give to ${one.name}`} value={chosen} onChange={event => setGiving(event.target.value)}>
                            {giveable.map(what => <option key={what.id} value={what.id}>{what.name}</option>)}
                        </select>
                        <select aria-label="Its task" value={givingTo} onChange={event => setGivingTo(event.target.value as VehicleTask)}>
                            <option value="couriers">For the Couriers</option>
                            <option value="hauling">For hauling</option>
                        </select>
                        <Button variant="primary" size="small" type="submit">Give to {one.name}</Button>
                    </form>
                )}
                {!here && <p className="panel-empty">Vehicles are given and taken back at the base.</p>}
            </div>
        );
    };

    const routesOf = (one: Base) => {
        const others = bases.filter(other => other.id !== one.id);
        const held = Object.entries(goodsOf(one).items)
            .filter(([, count]) => count > 0)
            .map(([id]) => items.find(item => item.id === id))
            .filter((item): item is Item => item !== undefined)
            .sort((a, b) => a.name.localeCompare(b.name));
        const nameOf = (id: string) => items.find(item => item.id === id)?.name ?? id;
        return (
            <div className="npc-shop">
                <h4>Routes</h4>
                <p className="npc-note">
                    Couriers carry goods from here to another base, through base waypoints at both: a trip every {COURIER_TRIP_DAYS} days,
                    as much as they can carry, keeping at least what you say here. Ships sail them between ports, a dock or a pier at
                    both ends, with a boat given to the route and water the whole way: as much as the hold takes.
                </p>
                {(one.routes ?? []).length === 0 ? <p className="panel-empty">No routes.</p> : (
                    <ul className="shop-list">
                        {(one.routes ?? []).map(route => {
                            const to = bases.find(other => other.id === route.toBaseId);
                            const last = route.lastTrip
                                ? `last carried ${goodsSaid(route.lastTrip.carried, items)} on ${formatDate(route.lastTrip.day)}`
                                : 'nothing carried yet';
                            /* By ship: its boat and how long the way out takes (`utils/Shipping.ts`). */
                            const ship = isShipRoute(route);
                            const boat = ship ? boatOf(one, route) : null;
                            const length = ship && to ? waterway(one, to) : null;
                            const sail = boat && length !== null ? ` · ${boat.name}, ${voyageDays(length, boat)} day${voyageDays(length, boat) === 1 ? '' : 's'} each way` : '';
                            const boats = conveyancesOwned(owned).filter(what => what.kind === 'boat');
                            const pick = sailing[route.id] && boats.some(what => what.id === sailing[route.id]) ? sailing[route.id] : boats[0]?.id ?? '';
                            return (
                                <li key={route.id} className="shop-row base-row">
                                    <span className="shop-name">
                                        To {to?.name ?? 'a base that is gone'}{ship ? ', by ship' : ''}
                                        <span className="shop-note">
                                            {route.goods.map(good => `${nameOf(good.itemId)} (keep ${good.keep})`).join(', ')}
                                            {sail}{' · '}{route.note ?? last}
                                        </span>
                                    </span>
                                    {ship && !boat && onAssignVehicle && hereId === one.id && boats.length > 0 && (
                                        <>
                                            <select aria-label={`A boat for the route to ${to?.name ?? 'there'}`} value={pick}
                                                onChange={event => setSailing({ ...sailing, [route.id]: event.target.value })}>
                                                {boats.map(what => <option key={what.id} value={what.id}>{what.name}</option>)}
                                            </select>
                                            <Button variant="primary" size="small" onClick={() => say(onAssignVehicle(one.id, pick, 'shipping', route.id))}>
                                                Give the boat
                                            </Button>
                                        </>
                                    )}
                                    {onRemoveRoute && route.goods.length > 1 && route.goods.map(good => (
                                        <Button key={good.itemId} variant="secondary" size="small"
                                            aria-label={`Stop carrying ${nameOf(good.itemId)} to ${to?.name ?? 'there'}`}
                                            onClick={() => say(onRemoveRoute(one.id, route.id, good.itemId))}>
                                            ✕ {nameOf(good.itemId)}
                                        </Button>
                                    ))}
                                    {onRemoveRoute && (
                                        <Button variant="secondary" size="small"
                                            aria-label={`Remove the route from ${one.name} to ${to?.name ?? 'there'}`}
                                            onClick={() => say(onRemoveRoute(one.id, route.id))}>
                                            ✕
                                        </Button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
                {onAddRoute && others.length > 0 && held.length > 0 && (
                    <form
                        className="npc-service base-route-form"
                        onSubmit={event => {
                            event.preventDefault();
                            const toId = routeTo || others[0].id;
                            const itemId = routeItem || held[0].id;
                            say(onAddRoute(one.id, toId, itemId, Number(routeKeep) || 0, routeBy));
                        }}
                    >
                        <select aria-label={`Where couriers from ${one.name} carry to`} value={routeTo || others[0].id} onChange={event => setRouteTo(event.target.value)}>
                            {others.map(other => <option key={other.id} value={other.id}>To {other.name}</option>)}
                        </select>
                        <select aria-label={`What couriers from ${one.name} carry`} value={routeItem || held[0].id} onChange={event => setRouteItem(event.target.value)}>
                            {held.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                        <select aria-label="Carried by" value={routeBy} onChange={event => setRouteBy(event.target.value as 'couriers' | 'ship')}>
                            <option value="couriers">By the Couriers</option>
                            <option value="ship">By ship</option>
                        </select>
                        <label>
                            Keep
                            <input type="number" min={0} aria-label="How many to keep here" value={routeKeep} onChange={event => setRouteKeep(event.target.value)} />
                        </label>
                        <Button variant="primary" size="small" type="submit">Add to route</Button>
                    </form>
                )}
            </div>
        );
    };

    const everything = () => {
        const totals = combinedStorage(bases, items);
        const stationed = everyoneStationed(bases, people);
        return (
            <>
                {/* The party's colours, picked once: its banners and tapestries fly in them (`data/Decor.ts`). */}
                <div className="npc-shop">
                    <h4>Your crest</h4>
                    {crest ? (
                        <p className="npc-note">
                            The party's colours:{' '}
                            <span className="crest-swatch" style={{ background: crest.colour }} aria-label={`colour ${crest.colour}`} />{' '}
                            <span className="crest-swatch" style={{ background: crest.secondary }} aria-label={`second colour ${crest.secondary}`} />
                            {' '}Its banners, pennants and tapestries fly in them.
                        </p>
                    ) : onSetCrest ? (
                        <form className="npc-service base-route-form" onSubmit={event => { event.preventDefault(); say(onSetCrest(crestColour, crestSecondary)); }}>
                            <label>Colour <input type="color" aria-label="The crest's colour" value={crestColour} onChange={event => setCrestColour(event.target.value)} /></label>
                            <label>Second colour <input type="color" aria-label="The crest's second colour" value={crestSecondary} onChange={event => setCrestSecondary(event.target.value)} /></label>
                            <Button variant="primary" size="small" type="submit">Take these colours</Button>
                            <span className="shop-note">Picked once, for good: banners at every base fly in them.</span>
                        </form>
                    ) : null}
                </div>
                <div className="npc-shop">
                    <h4>Everything your bases hold</h4>
                    {totals.goods.length === 0 && totals.loads.length === 0 ? <p className="panel-empty">Nothing yet.</p> : (
                        <ul className="shop-list">
                            {totals.goods.map(good => (
                                <li key={good.name} className="shop-row base-row">
                                    <span className="shop-name">{good.name}<span className="shop-note">{good.where === 1 ? 'at one base' : `across ${good.where} bases`}</span></span>
                                    <span className="shop-meta">{good.count}</span>
                                </li>
                            ))}
                            {totals.loads.map(load => (
                                <li key={`load:${load.tag}`} className="shop-row base-row">
                                    <span className="shop-name">{load.tag}<span className="shop-note">trade loads</span></span>
                                    <span className="shop-meta">{load.count}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="npc-shop">
                    <h4>Everybody stationed</h4>
                    {stationed.length === 0 ? <p className="panel-empty">Nobody is stationed anywhere.</p> : (
                        <ul className="shop-list">
                            {stationed.map(({ who, base: at, role }) => (
                                <li key={who.id} className="shop-row base-row">
                                    <span className="shop-name">{who.name}<span className="shop-note">{role ? ROLES[role as RoleId].name : 'no role'} · {statusOf(who)}</span></span>
                                    <span className="shop-meta">{at.name}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </>
        );
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Your bases" size="large">
            <div className="npc-panel base-overview">
                {notice && <p className="npc-note" role="status">{notice}</p>}
                {bases.length === 0 ? (
                    <p className="panel-empty">No bases yet. Found one on open country with a Base Charter.</p>
                ) : (
                    <div className="base-overview-columns">
                        <nav className="base-overview-list" aria-label="Your bases">
                            <button
                                type="button"
                                className={`town-map-person-pick${picked === ALL ? ' marked' : ''}`}
                                aria-pressed={picked === ALL}
                                onClick={() => { setPicked(ALL); setNotice(null); }}
                            >
                                <span>All bases</span><span className="town-map-person-where">{bases.length}</span>
                            </button>
                            {ordered.map(one => {
                                const count = alerts.get(one.id)?.length ?? 0;
                                return (
                                    <button
                                        key={one.id}
                                        type="button"
                                        className={`town-map-person-pick${picked === one.id ? ' marked' : ''}`}
                                        aria-pressed={picked === one.id}
                                        onClick={() => { setPicked(one.id); setNotice(null); setNaming(''); }}
                                    >
                                        <span>{one.name}{one.id === hereId ? ' · here' : ''}</span>
                                        <span className="town-map-person-where">{count === 0 ? 'all well' : `${count} alert${count === 1 ? '' : 's'}`}</span>
                                    </button>
                                );
                            })}
                        </nav>
                        <div className="base-overview-detail">
                            {base ? (
                                <>
                                    {summary(base)}
                                    {alertsOf(base)}
                                    {membersOf(base)}
                                    {visitorsPanel(base)}
                                    {storageOf(base)}
                                    {productionOf(base)}
                                    {routesOf(base)}
                                    {vehiclesPanel(base)}
                                    {animalsPanel(base)}
                                    {queueOf(base)}
                                </>
                            ) : everything()}
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
};
