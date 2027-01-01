/**
 * The playable map screen: renderer, turn controls and the event log.
 */

import { Siege } from '../../bases/utils/RaiderObjectives';
import { isDefender } from '../../bases/utils/Defenders';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FigureAction } from '../../sprites/hooks/useFigureMotion';
import { createPortal } from 'react-dom';
import { Position, Room, PlacementType } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { GameSession } from '../types/GameSession';
import { usePlaySession, PlayLogEntry } from '../hooks/usePlaySession';
import type { CampTerms } from '../hooks/useGameSession';
import { SwapWeapons } from './SwapWeapons';
import { iconForItem, iconForSpell, iconForUse, iconForShove, ActionIcon } from '../utils/ActionIcons';
import { DungeonView, StationedFigure } from './DungeonView';
import { LocalMap } from './LocalMap';
import { activeCombatant, stillToAct } from '../utils/TurnManager';
import { TurnRibbon } from './TurnRibbon';
import { useRemembered } from '../../../shared/hooks';
import { findPath, isAdjacent } from '../utils/Movement';
import { describeForecast } from '../utils/Forecast';
import { tracerFor, stride } from '../utils/Reach';
import { occupies } from '../utils/Footprint';
import { buildMapGrid } from '../utils/MapGrid';
import { isBedCell } from '../../bases/utils/Rest';
import { ClearingWork, PlacingWork, PlannedWork, useBaseWork } from '../hooks/useBaseWork';
import { WorkCard } from './WorkCard';
import { TryList } from './TryList';
import { partOf } from '../utils/MapLabel';
import { triesOf, TRY_KEY, useTryList } from '../hooks/useTryList';
import { AimHere, aimFrom, Country, goOn, LivePlace, Offer, withHomes, WorkKind } from '../../live-world';
import { closesOn, inReach, LIVE_REACH } from '../../bases/utils/Sites';
import { isThrown, spellToThrow } from '../../live-world/utils/LiveCombat';
import { decideHostileAction } from '../utils/HostileAi';
import { isClaimedElsewhere } from '../../../shared/utils/KeyTargets';
import { Button } from '../../../shared';
import { Modal } from '../../../shared/components';
import { WaypointChoice } from '../../bases/utils/Waypoints';
import {
    useDirectionalInput, INTERACT_HINT, END_TURN_HINT
} from '../hooks/useDirectionalInput';
import { describeTech } from '../utils/DualTechs';
import { NpcPanel, TownContext } from '../../trade/components/NpcPanel';
import { Moment } from '../utils/Greeting';
import { NoticeBoardDialog } from './NoticeBoardDialog';
import { TownGoal } from '../hooks/useTownWay';
import { MapHudRenderer } from './MapHud';
import { nameAtPower, spellOfItem } from '../../magic/utils/Power';
import { inCatalogueOrder } from '../utils/SkillUses';
import { isUtilitySpell, Spell } from '../../magic/types/Spell';
import { TokenFace } from './TokenFace';
import { Stock } from '../../live-world/utils/Livestock';
import { listed } from '../../../shared/utils/Words';

/** Contextual label for the action offered by the marker underfoot. */
const SEARCH_LABELS: Partial<Record<PlacementType, string>> = {
    treasure_chest: 'Open the chest',
    fixed_item: 'Pick it up',
    random_item_spot: 'Search here',
    /*
     * Only reached when nobody could be resolved, which should not happen — see
     * `personHere`. Kept as a floor rather than deleted: a button with no label is
     * worse than a vague one.
     */
    npc_location: 'Speak to them',
    /* The only one of these that does nothing where the party is standing. */
    lever: 'Pull the lever'
};

/**
 * How the enemy's side is played out: a creature at a time with a pause between (`normal`), the
 * same with a shorter pause (`fast`), or all at once as it used to be (`instant`) —
 * `docs/Combat-Experience.md`, 5a.
 */
export type EnemyPace = 'normal' | 'fast' | 'instant';

/** The most a companion who fights alone does in one turn: moves, blows and casts together. */
const AUTO_STEPS = 4;

/** The pause after each step of the enemy's side, by pace. */
const PACE_MS: Record<EnemyPace, number> = { normal: 550, fast: 220, instant: 0 };

/** How long the view rests on whatever noticed the party — `docs/Combat-Experience.md`, 1b. */
const PEEK_MS = 1500;

/**
 * Tiles at each edge of a fight that the HUD covers: the turn strip above, the actions below,
 * the portraits on the left — 6b.
 */
const FIGHT_INSETS = { top: 2, right: 1, bottom: 3, left: 2 };

/** Tile size when a fight is zoomed out, against the usual — 6c. */
const FIGHT_ZOOM = 0.7;

/**
 * What the button offers, and what it promises will happen.
 *
 * "Speak to them" was two questions in three words: who, and what for. The name and
 * the trade answer the first. The second is answered by the tooltip rather than the
 * label, because the label has to fit in a header bar — and because what a
 * conversation *does* is the same every time and so belongs somewhere you read once.
 */
/**
 * One action, as a square you can fit six of across a sidebar.
 *
 * A button with a picture on it and the words in the tooltip, which is the whole of what was
 * asked for. The words are not thrown away — they are in `title` and in `aria-label`, so the
 * tooltip carries them for a pointer and the accessible name carries them for everything
 * else. A grid of unlabelled squares would be unusable without one of those two.
 *
 * `ActionIcon` gives a picture when the item has one and a glyph when it does not; see
 * `utils/ActionIcons.ts` for why that is currently always a glyph.
 */
const IconButton: React.FC<{
    icon: ActionIcon;
    /** The name, for the tooltip and for anything not looking at a screen. */
    name: string;
    /** The rest of what a player needs before pressing it. */
    reading: string;
    armed?: boolean;
    disabled?: boolean;
    /** A charge count, or anything else worth putting in the corner. */
    badge?: string | null;
    /** The number key that presses it, in a fight — `docs/Combat-Experience.md`, 4d. */
    hotkey?: number;
    /** A letter that has to be pressed before the number: the group says it once, in the same color (`KeyFirst`). */
    first?: string;
    onClick: () => void;
}> = ({ icon, name, reading, armed = false, disabled = false, badge, hotkey, first, onClick }) => (
    <button
        type="button"
        className={`action-icon${armed ? ' armed' : ''}`}
        disabled={disabled}
        title={`${name} — ${reading}${hotkey ? ` [${first ? `press ${first}, then ` : ''}${hotkey}]` : ''}`}
        aria-label={`${name}. ${reading}`}
        aria-keyshortcuts={hotkey && !first ? String(hotkey) : undefined}
        /*
         * Hands the focus back after it has done its job.
         *
         * Every button on this card **arms** something and then wants the next input to go
         * to the map — a click on a cell, or `Enter` to aim at yourself. But a clicked
         * button keeps focus, and `useDirectionalInput` deliberately refuses the interact
         * keys whenever a control has it, because the browser already activates a focused
         * button on `Enter` and `Space` and firing twice is the older bug.
         *
         * So the two correct rules met and produced a wrong one: press Enter after arming a
         * skill and the browser re-activated *this* button, whose handler toggles — and the
         * skill the player had just armed disarmed itself. Reported as the auto-target not
         * working, which it was not, because nothing ever reached it.
         *
         * Blurring is the whole fix and it is kinder to a keyboard user rather than worse:
         * tab here, press Enter to arm, press Enter again to aim at yourself.
         */
        onClick={event => {
            event.currentTarget.blur();
            onClick();
        }}
    >
        {icon.image
            ? <img src={icon.image} alt="" />
            : <span className="action-glyph" aria-hidden="true">{icon.glyph}</span>}

        {/*
          * Which skill, in the top corner — asked for by name: *a magnifying glass with a
          * "P" in its upper right*. It carries real weight rather than being decoration:
          * the same attempt is offered once per skill that could make it, so without the
          * letter the Try row is a line of identical squares.
          */}
        {icon.corner ? <span className="action-corner">{icon.corner}</span> : null}

        {badge ? <span className="action-badge">{badge}</span> : null}

        {hotkey ? <span className={`action-hotkey${first ? ' after-letter' : ''}`} aria-hidden="true">{hotkey}</span> : null}
    </button>
);

const describePerson = (person: { name: string; title: string }): string =>
    `Speak to ${person.name}, ${person.title}`;

const SPEAKING_DOES =
    'They will say what they know. Now and then somebody will offer to come with you.';

interface PlayViewProps {
    /**
     * Where to draw the Actions card, which is **not** inside this view.
     *
     * The bar used to sit under the map, and every row added to it took height off the map
     * — five rows by the time weapons, carried magic, spells, skills and an attempt were all
     * on screen at once. Reported exactly that way, with a screenshot of a map two hundred
     * pixels tall above a wall of buttons.
     *
     * It moved to a column under the party, and then — when the sidebars went — onto the
     * map itself, over its lower-left corner (see `MapHud`). Laid over the map rather than
     * beside or under it, more rows cost the map nothing at all.
     *
     * Passed as a **node** and rendered through a portal rather than lifting the whole play
     * session into `GameMap`. The session hook is thirty-odd fields and every one of the
     * action controls is a closure over it; a portal keeps all of that exactly where it is
     * and changes only where the pixels land. Absent — in a test, or before the layout has
     * mounted — the card simply is not drawn.
     */
    actionsSlot?: HTMLElement | null;
    session: GameSession;
    templates: Map<string, Room>;
    charactersById: Map<string, Character>;
    items: Item[];
    onSessionChange: (session: GameSession, from?: GameSession) => void;
    onCharacterChange: (character: Character) => void;
    onRecruit?: (companion: Character, alongside?: (session: GameSession) => GameSession) => boolean;
    /** A hostile went down — credits quest "deal with" tasks. */
    onEnemyDefeated?: () => void;
    /** The party's carried goods changed — recounts quest collect tasks. */
    onInventoryChanged?: () => void;
    /** Coin found on a defeated monster, in copper. Goes to the shared purse. */
    onCoinFound?: (copper: number) => void;
    /** A dungeon boss was placed on a floor, or the dungeon was finished. */
    onBossPlaced?: (key: string) => void;
    onLocationCleared?: (locationId: string) => void;
    /** An item the world invented — a dungeon relic. Goes into the catalogue. */
    onItemMinted?: (item: Item) => void;
    /** Which creature holds which quarter, and when one falls. */
    onCaptainPlaced?: (characterId: string, quarter: string) => void;
    onQuarterCleared?: (quarter: string) => void;
    /** Quarters the party has taken, so the floor can show them. */
    clearedQuarters?: string[];
    /**
     * The event log, handed up so the sidebar can show it.
     *
     * The log used to live under the map, which meant the map **resized every time a
     * line arrived** — a fight would push the floor up and down under the pointer. It
     * belongs in a tab beside the map, where it can be as long as it likes; and the tab
     * strip is owned by `GameMap`, so the log has to get there somehow.
     *
     * Reported from an effect rather than during render, which is the only safe way to
     * hand state to a parent: calling a parent setter while rendering is a loop.
     */
    onLog?: (log: PlayLogEntry[]) => void;
    /**
     * Whether a fight is on, for what is drawn outside the map.
     *
     * The member sheet is rendered by `GameMap`, not here, and it has a *Use* button that
     * used to work in the middle of a fight as a free action outside the turn. It needs to
     * know, and this is how it finds out. Reported from an effect, as `onLog` is.
     */
    onCombatChange?: (inCombat: boolean) => void;
    /**
     * Whose character is acting — the one whose turn it is, or who is being steered out of a
     * fight — for what is drawn outside the map: Tab and I open their sheet (`GameMap`).
     * Reported from an effect, as `onCombatChange` is; null once this map is left.
     */
    onActorChange?: (characterId: string | null) => void;
    /**
     * A camp on the road (`useGameSession.openCamp`): the night's odds, and what to do once the
     * night has been slept — rest the party and put them back on the road. Absent everywhere
     * but a camp's map.
     */
    camp?: { terms: CampTerms; onRested: () => void };
    /** The log so far, carried into this map rather than begun again. See `usePlaySession`. */
    initialLog?: PlayLogEntry[];
    /** Whether that log is what a save kept. See `usePlaySession`. */
    resumed?: boolean;
    /** The kind of day it is in this town: what people say of it (`utils/Greeting.ts`). */
    moment?: Moment | null;
    /** Leads the way to somebody in this town, and says which way a place in the world is. */
    onLeadTo?: (goal: TownGoal) => void;
    wayTo?: (locationId: string) => string | null;
    /** Ring the reachable cells — see `DungeonView.showRange`. On unless told otherwise. */
    showRange?: boolean;
    /** How fast the enemy's turns are played out — see `EnemyPace`. */
    enemyPace?: EnemyPace;
    /**
     * A line to add to the arrival, when arriving is itself the news.
     *
     * Threaded through rather than worked out in the play session, because whether a town
     * has changed hands is a fact about the *world and the save*, and this hook knows
     * about neither.
     */
    arrivalNote?: string | null;
    /**
     * The party reached a new dungeon floor — credits "delve" tasks.
     *
     * Takes the session the descent produced and commits it. Passed straight through to
     * `usePlaySession`, so the second argument has to survive the trip: declaring it one
     * argument wide still compiles — a shorter function is assignable to a longer one — and
     * would quietly reintroduce the write it exists to prevent.
     */
    onDescend?: (depth: number, after: GameSession) => void;
    /** A piece of the story was found — records it in the Archive (§7.8). */
    onFragmentFound?: (fragmentId: string) => void;
    /** Leave for the overworld. Offered only when the party stands on a marked exit. */
    onLeave?: () => void;
    /**
     * Clearing a base's ground — see `bases/utils/Clearing.ts`. Passed only at a base.
     *
     * `canClear` names what stands on a tile the party could clear now, or answers `null`;
     * `nextTile` is the tile to work now to clear it — itself, or open ground between it and the
     * cleared (`Clearing.clearingRoute`); `work` puts one action of work into a tile and says
     * what came of it — `away` when nobody is standing beside the tile, `halted` when clearing it
     * opened a den or sprang a hazard.
     */
    clearing?: ClearingWork;
    /** What working on a tile looks like, for whoever is seen at it in the live world (`bases/utils/Motions.ts`). */
    motionOf?: (position: Position) => WorkKind;
    /** Open the base's store, from beside its chest. Passed only at a base. */
    onOpenStore?: () => void;
    /** At a base: sleep in a bed, clicked from beside it (`bases/utils/Rest.ts`). */
    onRest?: () => void;
    /** Open the base's build screen (`bases/components/BuildPanel`). Passed only at a base. */
    onOpenBuild?: () => void;
    /**
     * At a base, its planned tiles (`bases/utils/Blueprints.ts`): drawn as ghosts, and worked by
     * the party when one is clicked, as a clear is. `at` names what is planned on a tile, if
     * anything; `work` puts one action into it.
     */
    /**
     * A raid under way on this map: its raiders march on the base's core and break what stands in
     * the way (`bases/utils/RaiderObjectives.ts`). Passed only at a base under attack.
     */
    siege?: Siege | null;
    /** The place is played live, in three dimensions (`features/live-world`): no turns, no grid. */
    live?: boolean;
    /** The stage is needed elsewhere for a while (the mirror): the live place is taken down, and set up again after it. */
    away?: boolean;
    /** The spell each member throws in the live world, by character, and choosing one. */
    chosenSpells?: Record<string, string>;
    onChooseSpell?: (characterId: string, spellId: string) => void;
    /** The town's or the base's own clock, for where the live world's sun stands. */
    townClock?: number;
    weather?: string;
    /** Whether snow lies outside, for the live world. */
    snowy?: boolean;
    /** What the map has around the place, for the live world: it is seen beyond the last houses. */
    country?: Country;
    /** Its `broken` are the tiles raiders broke, by `"x,y"`: worked, they are mended (`bases/utils/Breaking.ts`). */
    planned?: PlannedWork;
    /**
     * At a base, its production tiles that build up something to gather by hand
     * (`bases/utils/Production.ts`): clicked from beside, gathered; from further, walked to.
     */
    gather?: {
        at: (position: Position) => string | null;
        take: (position: Position) => void;
    };
    /** At a base, what the house around the leader could be and is not yet (`bases/utils/Buildings.ts`): offered in the header. */
    calling?: {
        at: (position: Position) => { label: string; title: string } | null;
        take: (position: Position) => void;
    };
    /**
     * At a base, its ways between layers (`bases/utils/Layers.ts`): taken by clicking one from on
     * or beside it, and offered in the header while the leader stands there.
     */
    stairs?: {
        at: (position: Position) => string | null;
        take: (position: Position) => void;
    };
    /**
     * At a base, its waypoints (`bases/utils/Waypoints.ts`): where one clicked leads, and going
     * there. Clicked from beside one, or from the header while the leader stands there, it asks
     * where to.
     */
    waypoint?: {
        at: (position: Position) => WaypointChoice[];
        go: (choice: WaypointChoice) => void;
    };
    /** At a base, the hints of the hazards in tiles the party can see (`bases/utils/Hazards.ts`). */
    hazardHints?: Map<string, string>;
    /** Open the base's production screen (`bases/components/ProductionPanel`). */
    onOpenProduction?: () => void;
    /** Open the base's people: who stays and who goes on (`bases/components/PeoplePanel`). */
    onOpenPeople?: () => void;
    /**
     * At a base: the members stationed there (`bases/utils/Stationing.ts`), standing as figures
     * the way townsfolk do. Walking up to one offers to speak to them, and so does clicking one
     * from beside them: `onSpeak` opens their card.
     */
    stationed?: {
        people: Map<string, StationedFigure>;
        onSpeak: (characterId: string) => void;
    };
    /** At a base: its animals, and the party's horse and cart, to be seen in the live world. */
    stock?: Stock;
    /**
     * A tile chosen to build, while the map is in building: each click on the map builds one
     * there (`onPlace`), until `onStop`.
     */
    /*
     * Building is a job worked an action at a time. Taking down, planning a ghost and stamping a
     * template are one click each (`bases/utils/Blueprints.ts`). Its `aim` says the cells it would
     * take and whether it can go there, for the frame in the live world.
     */
    placing?: PlacingWork | null;
    /**
     * Break away from a random encounter without walking to the edge — see
     * `items/utils/ExplorationGear.ts`. Passed only on an ambush map: `chance` is the party's,
     * and `onEscaped` takes them back to the road.
     */
    escape?: { chance: number; onEscaped: () => void };
    /** Short status shown beside the map name, e.g. an ambush notice. */
    banner?: string | null;
    /**
     * Everything a conversation with a shopkeeper needs that the map does not know: the
     * purse, the catalogue, local prices, and the way to commit a trade.
     *
     * Passed as one bundle rather than a dozen props because it travels together and is
     * only ever used by one child.
     */
    town?: TownContext;
    /** Controls at the start of the title bar — the games menu. */
    titleStart?: React.ReactNode;
    /** Controls at the end of the title bar — help, and the minimap switch. */
    titleEnd?: React.ReactNode;
    /**
     * The layer over the map, supplied by `GameMap`. See `MapHud`. Absent, the minimap
     * keeps its own corner.
     */
    renderHud?: MapHudRenderer;
}

/** How long the night takes to play out, dusk to dawn, before the party is back on the road. */
const CAMP_NIGHT_MS = 3200;

/** How long each action of clearing takes to play out, so a clear is watched rather than skipped. */
const CLEAR_STEP_MS = 120;
/** How many looks in a row the party may be found standing before its way counts as blocked. */
const PATIENCE = 4;

const NO_SPELLS: Record<string, string> = {};

export const PlayView: React.FC<PlayViewProps> = ({
    arrivalNote,
    actionsSlot,
    titleStart,
    titleEnd,
    renderHud,
    session,
    templates,
    charactersById,
    items,
    onSessionChange,
    onCharacterChange,
    onRecruit,
    onEnemyDefeated,
    onInventoryChanged,
    onCoinFound,
    onBossPlaced,
    onLocationCleared,
    onItemMinted,
    onCaptainPlaced,
    onQuarterCleared,
    clearedQuarters,
    onLog,
    onCombatChange,
    onActorChange,
    camp,
    initialLog,
    resumed,
    moment,
    onLeadTo,
    wayTo,
    showRange = true,
    enemyPace = 'normal',
    onDescend,
    onFragmentFound,
    onLeave,
    clearing,
    motionOf,
    onOpenStore,
    onRest,
    onOpenBuild,
    onOpenPeople,
    gather,
    calling,
    onOpenProduction,
    stairs,
    waypoint,
    hazardHints,
    planned,
    stationed,
    stock,
    placing,
    escape,
    banner,
    town,
    siege,
    live = false,
    away = false,
    chosenSpells = NO_SPELLS,
    onChooseSpell,
    townClock,
    weather,
    snowy,
    country
}) => {
    const play = usePlaySession({
        session, templates, charactersById, items, onSessionChange, onCharacterChange,
        onRecruit, onEnemyDefeated, onInventoryChanged, onCoinFound, onDescend, onFragmentFound,
        onBossPlaced, onLocationCleared, onItemMinted, onCaptainPlaced, onQuarterCleared,
        arrivalNote, initialLog, resumed, moment, camp: camp?.terms, siege, live
    });

    useEffect(() => { onCombatChange?.(play.inCombat); }, [play.inCombat, onCombatChange]);
    /* And no fight survives leaving the map it was on. */
    useEffect(() => () => onCombatChange?.(false), [onCombatChange]);

    const activeEntity = play.map?.entities.find(e => e.id === play.activeEntityId) ?? null;

    const callingHere = calling && activeEntity && !play.inCombat ? calling.at(activeEntity.position) : null;

    /* A way between a base's layers on or beside the one leading, and where it goes. */
    const stairsNear = stairs && activeEntity && !play.inCombat
        ? [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: activeEntity.position.x + dx, y: activeEntity.position.y + dy })))
            .map(at => ({ at, label: stairs.at(at) }))
            .find(one => one.label !== null) ?? null
        : null;

    /* A waypoint beside the one leading, and where it leads — see the `waypoint` prop. */
    const waypointNear = waypoint && activeEntity && !play.inCombat
        ? [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: activeEntity.position.x + dx, y: activeEntity.position.y + dy })))
            .find(at => (at.x !== activeEntity.position.x || at.y !== activeEntity.position.y) && waypoint.at(at).length > 0) ?? null
        : null;
    /* The waypoint whose choices are open, if one is. */
    const [waypointOpen, setWaypointOpen] = useState<Position | null>(null);

    /* Somebody stationed at this base, beside the one leading — see the `stationed` prop. */
    const stationedNear = stationed && activeEntity && !play.inCombat
        ? [...stationed.people].find(([key]) => {
            const [x, y] = key.split(',').map(Number);
            return stride(activeEntity.position, { x, y }) <= 1;
        })?.[1] ?? null
        : null;

    /*
     * Who the actions belong to: the turn-holder in a fight, and out of one whoever was picked
     * on the card's *Acting* row — see `usePlaySession.actorEntityId`. The walking stays with
     * `activeEntity`.
     */
    const actor = play.map?.entities.find(e => e.id === play.actorEntityId) ?? activeEntity;
    const actorCharacterId = actor?.characterId ?? null;
    useEffect(() => { onActorChange?.(actorCharacterId); }, [actorCharacterId, onActorChange]);
    useEffect(() => () => onActorChange?.(null), [onActorChange]);

    /*
     * What to say about leaving, which depends on whether leaving is possible *here*.
     *
     * This used to be one fixed string — "stand on the red exit to leave" — and on any
     * dungeon floor below the first it was simply untrue: only the entrance floor carries
     * an exit, and the way out of floor seven is the stairway up. The player is told to
     * look for something that does not exist on the map they are on, concludes there is no
     * way out, and is right.
     */
    const wayOut = play.canLeaveHere
        ? 'Leave for the overworld'
        : play.atSea
            ? 'There is no escape at sea. Finish this, and then sail on.'
            : play.exitCount > 0
                ? 'Stand on a way out to leave'
                /*
                 * The core of a large city has quarters on every side and no edge of its own,
                 * so no gate — the way out of town is through a quarter that has one.
                 */
                : play.map?.connections.some(one => one.kind === 'district')
                    ? 'No way out of town from this quarter. Cross into an outer quarter and leave by its edge.'
                    : 'No way out on this floor. The way out is above: take the stairs up.';

    /*
     * Spelled out beside the button only where the way out is not on this map.
     *
     * Standing on the edge to leave is learned once, and the sentence saying so sat in the
     * header of every town and dungeon mouth for good; it was asked to go. It stays on the
     * button's tooltip. At sea and on a deep floor the answer is somewhere else entirely, and
     * a greyed button with no reason beside it is how "no way to leave" was first reported.
     */
    const wayOutSaid = !play.canLeaveHere && (play.atSea || play.exitCount === 0);


    /**
     * What the view follows.
     *
     * The active character when there is one, otherwise any party member — out of combat
     * there is no turn order, and the map should still be looking at the party rather than
     * at wherever the map happens to start.
     */
    const focus = useMemo(() => {
        if (activeEntity) return activeEntity.position;
        const anyMember = play.map?.entities.find(
            entity => entity.faction === 'party' && !entity.incapacitated
        );
        return anyMember?.position ?? null;
    }, [activeEntity, play.map]);

    /**
     * An enemy the active character could reach without moving.
     *
     * Both tactical options need a target, and offering them with nothing in range would be
     * a button that silently does nothing — which the charter's clarity rule rules out.
     */
    const adjacentEnemy = useMemo(() => {
        if (!play.map || !activeEntity) return null;
        return play.map.entities.find(candidate =>
            candidate.faction !== activeEntity.faction &&
            !candidate.incapacitated &&
            isAdjacent(activeEntity.position, candidate.position)) ?? null;
    }, [play.map, activeEntity]);

    /*
     * The spells worth offering here: every one in a fight, and out of one only the spells for
     * using rather than fighting — a heal, a light, a ward (`isUtilitySpell`).
     */
    const spellsHere = play.inCombat || live
        ? play.spells
        : play.spells.filter(({ spell }) => isUtilitySpell(spell));

    /* A shove is a fight's move, against something standing beside you. */
    const canShove = play.inCombat && adjacentEnemy !== null;

    /* The combined moves this character is part of, which keep a row of their own. */
    const techsHere = play.dualTechs
        .filter(available => available.entityIds.includes(play.activeEntityId ?? ''));

    // One key steps or attacks depending on what is in that direction.
    const handleStep = useCallback(
        (step: { x: number; y: number }) => play.stepOrAttack(step.x, step.y),
        [play]
    );


    const turnLabel = useMemo(() => {
        if (!play.turnState) return null;
        const current = activeCombatant(play.turnState);
        const character = current ? charactersById.get(current.characterId) : undefined;
        return character ? `${character.name}'s turn` : 'Turn';
    }, [play.turnState, charactersById]);

    /**
     * A click is an attack when it lands on an enemy the party member can reach, otherwise
     * a move. One input, context-dependent — the charter asks for contextual learning over
     * front-loaded explanation.
     *
     * "Can reach" used to mean *adjacent*, which was right while every weapon was swung.
     * An archer clicking the goblin across the room walked at it instead of shooting it,
     * so the bow only ever worked once the player had thrown away its whole advantage.
     */
    /**
     * The spell **or item** waiting for a target, if the player has picked one.
     *
     * One slot, not two, because only one thing can be aimed at a time and two pieces of state
     * for that would mean a case where both are set and the map has to guess.
     */
    /**
     * What is in hand, waiting for somewhere to point it.
     *
     * A skill joins the spells and the potions here rather than getting a mode of its
     * own, because it is the same gesture: choose the thing, then choose what it lands
     * on. `skill` carries which skill as well as which use, since most uses can be
     * attempted by more than one — a trap yields to steady hands or to understanding how
     * it was built.
     */
    const [armed, setArmed] = useState<
        | { kind: 'spell' | 'item'; id: string }
        | { kind: 'skill'; id: string; skillId: string }
        | null
    >(null);

    /** The cell the pointer is over, while a spell is armed. */
    const [aimed, setAimed] = useState<Position | null>(null);

    /* Whatever was in one person's hand is not in the next one's. */
    useEffect(() => { setArmed(null); }, [play.actorEntityId]);

    /*
     * Use what is underfoot.
     *
     * Harmless when there is nothing there — `searchHere` finds no marker and returns
     * — which is what lets the key be bound unconditionally rather than only while a
     * button happens to be on screen. A key that works only sometimes teaches the
     * player it does not work.
     */
    /**
     * And while a skill is waiting for a target, *you* are the target.
     *
     * `Pick what to try it on.` is true and unhelpful for the whole family of skills whose
     * answer is almost always the person holding them: Medicine on your own wounds, Survival
     * on your own footing, Athletics on the wall in front of you. The player arms the skill,
     * reads a sentence telling them to click, and has to go and find their own tile on the
     * map to click it — which is a mouse errand in the one part of the game that is
     * otherwise entirely keyboard-driven.
     *
     * Skills only, and deliberately not spells or potions. A spell aimed at whoever is
     * holding it by default is a fireball on your own square, and there is no undo for that;
     * the hint for those already says *pick a target* and will go on meaning it.
     */
    const aimingSkill = armed?.kind === 'skill' ? armed : null;

    /*
     * ---- Making camp --------------------------------------------------------------------
     *
     * By the tent or the fire, the night's odds are rolled (`makeCampHere`). A quiet night is
     * played out — dusk, the fire, sleep, dawn (`.camp-night`) — and then the party is rested
     * and put back on the road (`camp.onRested`). A night that is not quiet is a fight, begun
     * by the play session; nothing more to do here.
     */
    const [resting, setResting] = useState(false);
    const makeCamp = useCallback(() => {
        if (!camp || resting) return;
        if (play.makeCampHere() === 'rest') setResting(true);
        goOn();
    }, [camp, resting, play]);
    useEffect(() => {
        if (!resting || !camp) return;
        const morning = window.setTimeout(() => camp.onRested(), CAMP_NIGHT_MS);
        return () => window.clearTimeout(morning);
    }, [resting, camp]);

    /*
     * ---- Clearing a base's ground --------------------------------------------------------
     *
     * One click on a tile that can be cleared starts the job, and the party carries it out by
     * itself: it walks to the tile if it is not beside it, then works it an action at a time
     * until it is cleared. Anything the player does — another click, a key — stops it, and the
     * work done so far is kept on the tile. A fight stops it too, and a den opened by a clear is
     * the end of that clear's job, so its creatures meet a party standing still.
     */
    const [clearingJob, setClearingJob] = useState<{ at: Position; what: string; kind: 'clear' | 'build' | 'plan' | 'use' } | null>(null);
    /*
     * What a `use` job does once beside its tile: open the store, sleep, gather, choose a waypoint.
     * Walked to as a clear is, all the way (the Phase 1 playtest: a bed or chest clicked from afar
     * moved one step a click).
     */
    const useAct = useRef<(() => void) | null>(null);
    /* Where a walk set out from, for telling it was carried off before its first step. */
    const jobFrom = useRef<Position | null>(null);
    const [clearTick, setClearTick] = useState(0);
    /* The tile last worked, and when, for its dust; and the worker's swing (`figureActions`). */
    const [worked, setWorked] = useState<{ at: Position; tick: number; kind?: WorkKind } | null>(null);
    /* What kind of work the last stroke was. Asked before it: afterwards the tree may be gone. */
    const motion = useRef<WorkKind | undefined>(undefined);
    const motionNow = useRef(motionOf);
    motionNow.current = motionOf;
    const watched = useCallback(<T,>(work: (at: Position) => T) => (at: Position): T => {
        motion.current = motionNow.current?.(at);
        return work(at);
    }, []);
    const [workActions, setWorkActions] = useState<Record<string, FigureAction>>({});
    /* In the live world: marks, rows, plans built in passing, and the card that says what is there (`useBaseWork`). */
    /* Where what is placed would go, asked once for the frame, the card and the key (`live-world/utils/Aiming.ts`). */
    const feet = activeEntity?.position;
    const closes = useMemo(() => (live && play.map ? closesOn(buildMapGrid(play.map, templates)) : undefined), [live, play.map, templates]);
    /** Whether the party can work on a tile from where it stands, as the work itself asks. */
    const reaches = (at: Position): boolean => !!feet && inReach([feet], at, LIVE_REACH, closes);
    const aimHere = live && placing && feet ? (target: Position) => aimFrom({
        aimAt: placing.aim, feet, target, byHand: placing.mode === 'build', reaches
    }) : undefined;
    const baseWork = useBaseWork({
        live, map: play.map, inCombat: play.inCombat, job: clearingJob, placing, onOpenBuild, hazardHints,
        clearing: clearing && { ...clearing, work: watched(clearing.work) },
        planned: planned && { ...planned, work: watched(planned.work) },
        stopJob: () => setClearingJob(null),
        onStroke: at => setWorked({ at, tick: Date.now(), kind: motion.current }),
        aimHere,
        closes
    });
    /* What a clear gave, said over the leader in the live world as the tile comes down. */
    const [gave, setGave] = useState<{ text: string; tick: number } | null>(null);
    useEffect(() => {
        const text = live ? clearing?.found?.() : null;
        if (text) setGave({ text, tick: Date.now() });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once for each stroke
    }, [worked]);
    const clearingRef = useRef(clearing);
    clearingRef.current = clearing;
    const placingRef = useRef(placing);
    placingRef.current = placing;
    const plannedRef = useRef(planned);
    plannedRef.current = planned;
    const lastSpot = useRef<string | null>(null);
    /* How often in a row the party was found where it had been: see `PATIENCE`. */
    const stillFor = useRef(0);

    useEffect(() => {
        if (!clearingJob) return;
        /* A key held a moment too long repeats, and the key that began the work would end it. Marking more is no change of mind. */
        const stop = (event: KeyboardEvent) => { if (!event.repeat && !['Shift', 'g', 'G'].includes(event.key)) setClearingJob(null); };
        window.addEventListener('keydown', stop);
        return () => window.removeEventListener('keydown', stop);
    }, [clearingJob]);

    useEffect(() => {
        if (!clearingJob || (!clearingRef.current && clearingJob.kind !== 'use')) return;
        /* A choice on screen ends any walk: the party is about to go somewhere, or has gone. */
        if (waypointOpen) {
            setClearingJob(null);
            return;
        }
        if (play.inCombat) {
            setClearingJob(null);
            return;
        }
        const timer = window.setTimeout(() => {
            const use = (at: Position): string => {
                if (!activeEntity || stride(activeEntity.position, at) > 1) return 'away';
                useAct.current?.();
                useAct.current = null;
                jobFrom.current = null;
                return 'done';
            };
            const work: ((at: Position) => string) | undefined = clearingJob.kind === 'use' ? use
                : clearingJob.kind === 'build' ? placingRef.current?.work
                    : clearingJob.kind === 'plan' ? plannedRef.current?.work
                        : clearingRef.current?.work;
            if (!work) {
                setClearingJob(null);
                return;
            }
            /*
             * The tile worked now: a clear out past the base's edge clears the open ground between
             * first, a tile at a time (`Clearing.clearingRoute`), and walks to each.
             */
            const target = clearingJob.at;
            const at = (clearingJob.kind === 'clear' ? clearingRef.current?.nextTile?.(target) : null) ?? target;
            const result = watched(work)(at);
            setClearTick(tick => tick + 1);
            /*
             * Seen working: the worker swings at it, and dust comes off the tile — each action
             * of work a clear or a build puts in.
             */
            if (result === 'working' || result === 'cleared' || result === 'built' || result === 'halted') {
                const now = Date.now();
                setWorked({ at, tick: now, kind: clearingJob.kind === 'use' ? undefined : motion.current });
                if (activeEntity) setWorkActions({ [activeEntity.id]: { kind: 'skill', at: now } });
            }

            if (result !== 'away') {
                lastSpot.current = null;
                /* Ground on the way cleared: on to the next, until the tile clicked is. */
                const onTheWay = result === 'cleared' && (at.x !== target.x || at.y !== target.y);
                if (result !== 'working' && !onTheWay) setClearingJob(null);
                return;
            }

            /* Not beside it yet: a step toward the nearest open cell beside it, or give up. */
            const here = activeEntity?.position;
            const key = here ? `${here.x},${here.y}` : null;
            /*
             * Carried off since the last step (a waypoint, a stair): the job is over. A walk to a
             * waypoint clicked again as the party crossed by it walked the party back (2026-11-13).
             */
            const last = lastSpot.current?.split(',').map(Number);
            const was = last ? { x: last[0], y: last[1] } : clearingJob.kind === 'use' ? jobFrom.current : null;
            if (here && was && Math.max(Math.abs(here.x - was.x), Math.abs(here.y - was.y)) > 2) {
                lastSpot.current = null;
                jobFrom.current = null;
                setClearingJob(null);
                return;
            }
            /*
             * Where it was at the last look. The way may be blocked, or the step may only be late: on a
             * busy computer one look came before it, and the party left its work without a word.
             */
            stillFor.current = key === lastSpot.current ? stillFor.current + 1 : 0;
            if (!here || !play.map || stillFor.current > PATIENCE) {
                lastSpot.current = null;
                stillFor.current = 0;
                setClearingJob(null);
                return;
            }
            lastSpot.current = key;
            const grid = buildMapGrid(play.map, templates);
            const beside = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: at.x + dx, y: at.y + dy })))
                .filter(cell => (cell.x !== at.x || cell.y !== at.y) && grid.isEnterable(cell, activeEntity?.id))
                .sort((a, b) => stride(a, here) - stride(b, here))
                /*
                 * The nearest it can walk to, not the nearest as the crow flies. Standing on open ground that is
                 * itself to be cleared, with thicket on both sides of a corner, the cell past the corner is one
                 * step away and out of reach: the party stood still, and then left its work without a word.
                 */
                .find(cell => (findPath(grid, here, cell, undefined, activeEntity?.id)?.length ?? 0) > 0);
            if (!beside) {
                setClearingJob(null);
                return;
            }
            play.stepToward(beside);
        }, CLEAR_STEP_MS);
        return () => window.clearTimeout(timer);
    }, [clearingJob, clearTick, play, activeEntity, templates, waypointOpen, watched]);

    const handleInteract = useCallback(() => {
        if (aimingSkill && actor) {
            play.attemptSkill(aimingSkill.id, aimingSkill.skillId, actor.position);
            setArmed(null);
            return;
        }

        /* By the tent or the fire, Enter makes camp. */
        if (play.byCampfire) {
            makeCamp();
            return;
        }

        /*
         * On a way out, Enter takes it — the same as the *Leave* button, from the keyboard.
         * Anywhere else it searches the cell, as it always has.
         */
        if (onLeave && play.onExit && play.canLeaveHere) {
            onLeave();
            return;
        }

        play.searchHere();
    }, [aimingSkill, actor, play, onLeave, makeCamp]);

    /**
     * End the turn on Enter or Space, while it is somebody's turn to end.
     *
     * Passed only in combat, which is what makes those two keys mean this rather than
     * *use what you are standing on* — see `END_TURN_KEYS`. Out of a fight it is
     * `undefined` and nothing about the old bindings changes.
     */
    /*
     * Ending the turn with somebody yet to act, asked once — `docs/Combat-Experience.md`, 4b.
     *
     * The 2026-10-11 playtest ended three turns in a row with the action unused and two enemies
     * beside the paladin. Asked only when somebody on the side still has their action and an
     * enemy is in sight; with a way to stop being asked.
     */
    /* How near a foe in sight must be, in steps, for ending the turn with somebody still to act to be asked about. */
    const ASK_NEAR = 8;
    const [askBeforeEnding, setAskBeforeEnding] = useRemembered<boolean>('adventures.combat.askEnd', true);
    const [confirmingEnd, setConfirmingEnd] = useState<string[] | null>(null);
    /* Gone with the fight: the Phase 1 playtest walked about with it still asking after the last goblin fell. */
    useEffect(() => { if (!play.inCombat) setConfirmingEnd(null); }, [play.inCombat]);

    const handleEndTurn = useCallback(() => {
        if (askBeforeEnding && play.turnState && play.map) {
            const waiting = stillToAct(play.turnState, charactersById, items).filter(id => {
                const one = play.map?.entities.find(e => e.id === id);
                return !(one && (charactersById.get(one.characterId)?.fightsAlone || isDefender(one.id)));
            });
            /*
             * And near enough to matter this turn: within `ASK_NEAR` of somebody still to act. Raiders
             * marching from the edge asked every turn of the wait (the Phase 3 gate playtest).
             */
            const waitingAt = waiting
                .map(id => play.map?.entities.find(e => e.id === id)?.position)
                .filter((at): at is Position => at !== undefined);
            const foeInSight = play.map.entities.some(one => one.faction === 'hostile'
                && !one.incapacitated
                && (!play.inView || play.inView.has(`${one.position.x},${one.position.y}`))
                && waitingAt.some(at => stride(at, one.position) <= ASK_NEAR));
            if (waiting.length > 0 && foeInSight && activeCombatant(play.turnState)?.faction === 'party') {
                setConfirmingEnd(waiting.map(id => {
                    const entity = play.map?.entities.find(e => e.id === id);
                    return (entity && charactersById.get(entity.characterId)?.name) ?? 'Somebody';
                }));
                return;
            }
        }
        handOver();
    }, [play, askBeforeEnding, charactersById, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /* Whose face or token the pointer is on, so the strip and the board light each other. */
    const [hovered, setHovered] = useState<string | null>(null);

    /*
     * The sting as a fight begins: a word across the board for a moment, and the board itself
     * darkened at the edges for as long as the fight lasts (`docs/Combat-Experience.md`, 1e).
     */
    const [sting, setSting] = useState(false);
    useEffect(() => {
        if (!play.inCombat) return;
        setSting(true);
        const done = window.setTimeout(() => setSting(false), 1400);
        return () => window.clearTimeout(done);
    }, [play.inCombat]);

    /* Hostiles the party can see, for the strip. */
    const visibleIds = useMemo(() => new Set((play.map?.entities ?? [])
        .filter(one => one.faction === 'hostile'
            && (!play.inView || play.inView.has(`${one.position.x},${one.position.y}`)))
        .map(one => one.id)), [play.map, play.inView]);

    /*
     * The camera in a fight — `docs/Combat-Experience.md`, 6a to 6c.
     *
     * Everybody on the party's side who is standing and every enemy in sight is kept on screen,
     * clear of the turn strip above, the actions below and the portraits to the left; the view
     * holds still until somebody leaves that space. Zoomed out, the tiles are smaller and more
     * of the room shows, which a fight in a cave of six openings needs.
     */
    const fightFrame = useMemo(() => {
        if (!play.inCombat || !play.map) return undefined;
        return play.map.entities
            .filter(one => !one.incapacitated
                && (one.faction === 'party' || (one.faction === 'hostile' && visibleIds.has(one.id))))
            .map(one => one.position);
    }, [play.inCombat, play.map, visibleIds]);
    const [zoomedOut, setZoomedOut] = useRemembered<boolean>('adventures.combat.zoomOut', false);

    /*
     * A look at whatever noticed the party, as the fight starts — 1b. The view goes to it for a
     * moment and comes back; any key or click comes back sooner.
     */
    const [peekAt, setPeekAt] = useState<Position | null>(null);
    useEffect(() => {
        if (!play.noticed) return;
        setPeekAt(play.noticed.at);
        const back = () => setPeekAt(null);
        const done = window.setTimeout(back, PEEK_MS);
        window.addEventListener('keydown', back, { once: true, capture: true });
        window.addEventListener('pointerdown', back, { once: true, capture: true });
        return () => {
            window.clearTimeout(done);
            window.removeEventListener('keydown', back, { capture: true });
            window.removeEventListener('pointerdown', back, { capture: true });
        };
    }, [play.noticed?.key]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * The enemy's side, played back a step at a time — `docs/Combat-Experience.md`, 5a.
     *
     * The rules have already run (`usePlaySession.runHostileTurns`); what is shown is held back:
     * the map, health, flashes and log lines as they stood after each step, until the last.
     * Worked out in the render rather than an effect, so the first picture after End turn is
     * already the first step and never the end. Any key or click skips to the end, and nothing
     * else is taken while it plays.
     */
    const run = play.hostileRun;
    const [played, setPlayed] = useState<{ key: number; at: number } | null>(null);
    const step = !run || enemyPace === 'instant' ? null
        : played?.key === run.key ? played.at : 0;
    const frame = run && step !== null && step < run.frames.length ? run.frames[step] : null;
    const playing = frame !== null;

    /** The round an escape was last tried in. One try a round, for the whole party. */
    const [escapeTried, setEscapeTried] = useState<number | null>(null);

    const escapeRefusal: string | null = !escape || !play.turnState
        ? null
        : escape.chance <= 0
            ? 'There is no getting away from this one.'
            /* `playing`: the monsters' turn is being shown, though the state has moved past it. */
            : playing || activeCombatant(play.turnState)?.faction !== 'party'
                ? 'Wait for one of your own turns.'
                : escapeTried === play.turnState.round
                    ? 'You tried this round. They are watching for it — next round.'
                    : null;

    const tryEscape = (): void => {
        if (!escape || !play.turnState || escapeRefusal) return;
        setEscapeTried(play.turnState.round);

        if (Math.random() < escape.chance) {
            play.say('You find the gap and take it — away, and back to the road.', 'success');
            escape.onEscaped();
            return;
        }

        play.say('You break for it, and they cut you off. That turn is gone.', 'danger');
        play.finishTurn();
    };
    /*
     * A creature's blow or spell, started as its step is shown, so the monster is seen swinging,
     * biting or casting rather than only the flash where it lands — see `HostileFrame.actions`.
     */
    const [frameActions, setFrameActions] = useState<Record<string, FigureAction>>({});
    useEffect(() => {
        /* Played instantly, there are no steps to show: everything the side did starts at once. */
        const doing = enemyPace === 'instant'
            ? Object.assign({}, ...(run?.frames ?? []).map(one => one.actions ?? {})) as Record<string, 'melee' | 'cast'>
            : frame?.actions;
        if (!doing || Object.keys(doing).length === 0) return;
        const now = Date.now();
        setFrameActions(previous => ({
            ...previous,
            ...Object.fromEntries(Object.entries(doing).map(([id, kind]) => [id, { kind, at: now }]))
        }));
    }, [frame, run, enemyPace]);
    const figureActions = useMemo(
        () => ({ ...play.figureActions, ...frameActions, ...workActions }),
        [play.figureActions, frameActions, workActions]
    );
    useEffect(() => {
        if (!run || step === null || step >= run.frames.length) return;
        const next = window.setTimeout(
            () => setPlayed({ key: run.key, at: step + 1 }),
            step === 0 ? PACE_MS[enemyPace] / 2 : PACE_MS[enemyPace]);
        return () => window.clearTimeout(next);
    }, [run, step, enemyPace]);
    useEffect(() => {
        if (!playing || !run) return;
        const skip = (event: Event) => {
            event.stopPropagation();
            event.preventDefault();
            /* The click that follows a press would otherwise land on the map once it is over. */
            if (event.type === 'pointerdown') {
                const swallow = (click: Event) => { click.stopPropagation(); click.preventDefault(); };
                window.addEventListener('click', swallow, { capture: true, once: true });
                window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 600);
            }
            setPlayed({ key: run.key, at: run.frames.length });
        };
        window.addEventListener('keydown', skip, { capture: true });
        window.addEventListener('pointerdown', skip, { capture: true });
        return () => {
            window.removeEventListener('keydown', skip, { capture: true });
            window.removeEventListener('pointerdown', skip, { capture: true });
        };
    }, [playing, run]);
    const unsaid = useMemo(() => (frame && run ? new Set(run.entryIds.slice(frame.said)) : null),
        [frame, run]);
    const shownHealth = useMemo(() => (frame ? new Map(Object.entries(frame.health)) : undefined), [frame]);

    /*
     * Hand the log to whoever is drawing the tab strip — see `onLog`. Without the enemy's lines
     * not yet played out, which arrive with their step.
     */
    useEffect(() => {
        onLog?.(unsaid ? play.log.filter(line => !unsaid.has(line.id)) : play.log);
    }, [play.log, onLog, unsaid]);

    /* Companions playing their own turns — see `Character.fightsAlone`. */
    const autoIds = useMemo(() => new Set([...charactersById.values()]
        .filter(one => one.fightsAlone).map(one => one.id)), [charactersById]);
    const toggleAuto = useCallback((characterId: string) => {
        const who = charactersById.get(characterId);
        if (!who) return;
        onCharacterChange({ ...who, fightsAlone: !who.fightsAlone });
    }, [charactersById, onCharacterChange]);

    useDirectionalInput(
        handleStep,
        /* Not while the enemy's side is played back: a key held into it would walk on unseen. Nor while the night passes. */
        activeEntity !== null && !playing && !resting && !live,
        handleInteract,
        /*
         * Aiming beats ending the turn, on the one pair of keys that could mean either.
         *
         * In a fight `Enter` and `Space` end the turn — but a player who has just armed a
         * skill has said what they want to do next, and ending the turn instead would throw
         * the action away with no way to tell why. Withholding the handler while a skill is
         * in hand is the whole mechanism: the hook asks for `onEndTurn` first, so the only
         * way for interact to win the overlap is for there to be no end-turn to win against.
         */
        play.inCombat && !aimingSkill ? handleEndTurn : undefined
    );

    /*
     * What the armed spell would cover if the click landed where the pointer is.
     *
     * Empty unless a spell is armed, so the map is not quietly lighting up while the
     * player is only walking around.
     */
    /*
     * What the next blow or spell would do, before it is done — `docs/Combat-Experience.md`, 3c.
     *
     * Read off the cell under the pointer: an enemy in reach gives the blow's chance and damage;
     * one out of reach, the walk and then the blow (or that it cannot be reached this turn); an
     * armed spell, what it does to each it covers. And a line from the actor to the cell for
     * anything thrown or shot, so what is in the way is seen before it is found.
     */
    const forecast = useMemo((): { lines: string[]; line: Position[] } | null => {
        if (!play.inCombat || !aimed || !play.map || playing) return null;
        const mover = activeCombatant(play.turnState!);
        if (mover?.faction !== 'party') return null;
        const from = actor?.position;
        const lineTo = (to: Position): Position[] => (from && stride(from, to) > 1
            ? Object.keys(tracerFor(from, to)).map(cellKey => {
                const [x, y] = cellKey.split(',').map(Number);
                return { x, y };
            })
            : []);

        if (armed && armed.kind !== 'skill') {
            const spellId = armed.kind === 'spell' ? armed.id
                : play.usables.find(one => one.item.id === armed.id)?.item.magic?.spellId;
            if (!spellId) return null;
            const caught = play.forecastSpellAt(spellId, aimed);
            return {
                lines: caught.map(one => `${one.name}: ${describeForecast(one.forecast, 'land')}`),
                line: lineTo(aimed)
            };
        }
        if (armed || !play.turnState?.actionAvailable) return null;

        const foe = play.map.entities.find(one => !one.incapacitated && one.faction === 'hostile'
            && occupies(one, aimed));
        if (!foe) return null;
        const name = charactersById.get(foe.characterId)?.name ?? 'It';

        if (play.canStrikeAt(aimed)) {
            const blow = play.forecastAt(aimed);
            return blow ? { lines: [`Strike ${name}: ${describeForecast(blow)}`], line: lineTo(aimed) } : null;
        }
        const plan = play.planStrike(aimed);
        if (!plan) return { lines: [`${name}: no way to it this turn.`], line: [] };
        if (!plan.strikes) return { lines: [`${name} is out of reach this turn — you can get nearer.`], line: [] };
        const end = plan.route[plan.route.length - 1];
        const blow = play.forecastAt(aimed, end, plan.route.length);
        return blow
            ? { lines: [`Walk ${plan.route.length} and strike ${name}: ${describeForecast(blow)}`], line: [] }
            : null;
    }, [play, aimed, armed, actor, charactersById, playing]);

    const covered = useMemo(() => {
        if (!armed) return [];

        /*
         * A self-cast spell previews itself the moment it is armed.
         *
         * It goes off around the caster whatever is clicked, so waiting for the pointer to
         * cross a cell first would be asking for information the spell does not use — and
         * "Pick a target" with nothing lit is precisely how a burst was reported as broken.
         */
        const at = aimed ?? actor?.position;
        if (!at) return [];

        /*
         * An item previews the shape of the spell inside it, which is the whole point of
         * routing both through one delivery path: a scroll of Fireball covers exactly the
         * ground the spell does, and the preview did not have to be taught about items.
         */
        /* A skill lands on one cell. There is no shape to preview. */
        if (armed.kind === 'skill') return [at];
        if (armed.kind === 'spell') return play.coverageOf(armed.id, at);

        const carried = play.usables.find(one => one.item.id === armed.id);
        const spellId = carried?.item.magic?.spellId;
        return spellId ? play.coverageOf(spellId, at) : [];
    }, [armed, aimed, play, actor]);

    /**
     * Everything the active character could try a skill on from where they stand.
     *
     * Gathered over the cells within reach rather than asked of one, because the bar
     * has to have something in it *before* a target is chosen — the gesture is choose
     * the thing, then choose what it lands on, and a bar that only filled in after you
     * had already clicked the trap would be a bar for people who already knew.
     *
     * Keyed by use, so *Disarm it* appears once however many traps are to hand.
     */
    const skillOffers = useMemo(() => {
        if (!actor) return [];

        const around: Position[] = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                around.push({
                    x: actor.position.x + dx,
                    y: actor.position.y + dy
                });
            }
        }

        const byUse = new Map<string, {
            use: { id: string; name: string; reading: string };
            skills: Array<{ id: string; name: string; level: number }>;
        }>();

        around.forEach(at => play.skillOffersAt(at).forEach(offered => {
            if (byUse.has(offered.use.id)) return;
            byUse.set(offered.use.id, { use: offered.use, skills: offered.skills });
        }));

        /* In the catalogue's order, not the order found — see `inCatalogueOrder`. */
        return inCatalogueOrder([...byUse.values()]);
    }, [actor, play]);

    /* In the live world with keys of their own, because there the mouse is the world's: see `TryList`. */
    const tries = useMemo(() => (live ? triesOf(skillOffers, iconForUse) : []), [live, skillOffers]);
    const tryIt = (useId: string, skillId: string) => play.attemptSkill(useId, skillId, liveAhead.current ?? actor?.position ?? { x: 0, y: 0 });
    const trying = useTryList({ enabled: live, tries, onPick: one => tryIt(one.useId, one.skillId) });
    const tryKeyOf = (useId: string, skillId: string): number | undefined => {
        const at = tries.findIndex(one => one.useId === useId && one.skillId === skillId);
        return at >= 0 ? at + 1 : undefined;
    };

    /*
     * Companions who fight alone — `docs/Combat-Experience.md`, 4f, and `Character.fightsAlone`.
     *
     * When the player ends the side, each of them still standing takes their turn before it
     * passes: chosen, then moved, struck or cast for by the same mind the monsters use, through
     * the same actions a click would take — so what a blow earns, a trap costs or a step
     * provokes is the same either way. A few steps each at most, at the enemy's pace.
     */
    const [autoQueue, setAutoQueue] = useState<string[] | null>(null);
    const [autoTick, setAutoTick] = useState(0);
    const autoSteps = useRef(0);
    const handOver = () => {
        /*
         * Not again while the side's own turns are still being played: a second press restarted
         * them before the first had finished, and a defender's turn (`bases/utils/Defenders.ts`),
         * paced at the enemy's speed, never came round to ending the side.
         */
        if (autoQueue) return;
        const turn = play.turnState;
        const queue = turn && activeCombatant(turn)?.faction === 'party'
            ? turn.order.filter(one => one.faction === 'party'
                && (charactersById.get(one.characterId)?.fightsAlone || isDefender(one.entityId))
                && !play.map?.entities.find(e => e.id === one.entityId)?.incapacitated)
                .map(one => one.entityId)
            : [];
        if (queue.length === 0) {
            play.finishTurn();
            return;
        }
        autoSteps.current = 0;
        setAutoQueue(queue);
    };
    useEffect(() => {
        if (!autoQueue || playing) return;
        const turn = play.turnState;
        if (!turn || !play.map || activeCombatant(turn)?.faction !== 'party') {
            setAutoQueue(null);
            return;
        }
        const pause = window.setTimeout(() => {
            const [next, ...rest] = autoQueue;
            if (!next) {
                setAutoQueue(null);
                play.finishTurn();
                return;
            }
            if (activeCombatant(turn)?.entityId !== next) {
                autoSteps.current = 0;
                play.selectCombatant(next);
                setAutoTick(tick => tick + 1);
                return;
            }
            const self = play.map?.entities.find(one => one.id === next);
            if (!self || self.incapacitated || autoSteps.current >= AUTO_STEPS
                || (!turn.actionAvailable && turn.movementRemaining <= 0)) {
                setAutoQueue(rest);
                return;
            }
            autoSteps.current += 1;
            const action = decideHostileAction({
                self,
                /* Only what the party can see is worth going after, and never a bystander. */
                entities: play.map!.entities.filter(one => one.faction === 'party'
                    || (one.faction === 'hostile' && visibleIds.has(one.id))),
                charactersById,
                grid: buildMapGrid(play.map!, templates),
                movementBudget: turn.movementRemaining,
                actionAvailable: turn.actionAvailable,
                items,
                instance: play.map!,
                hasSummoned: true
            });
            if (action.type === 'attack') play.attackAt(action.targetPosition);
            else if (action.type === 'cast') play.castAt(action.spellId, action.targetPosition);
            else if (action.type === 'move') play.walkTo(action.destination);
            else {
                setAutoQueue(rest);
                return;
            }
            setAutoTick(tick => tick + 1);
        }, Math.max(120, PACE_MS[enemyPace]));
        return () => window.clearTimeout(pause);
    }, [autoQueue, autoTick, playing]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * Going after an enemy out of reach, in two clicks — `docs/Combat-Experience.md`, 4c.
     *
     * The first shows the walk and says whether a blow will follow; the second does both. It
     * used to walk on the first click and stop, and whether the blow would have landed from
     * there was something the player found out afterwards.
     */
    const [aimedStrike, setAimedStrike] = useState<{
        foe: Position; route: Position[]; strikes: boolean
    } | null>(null);
    useEffect(() => { setAimedStrike(null); }, [play.turnState]);

    /*
     * Number keys for the actions in a fight, in the order they are drawn — 4d. And U (or
     * Backspace) to take back a step — 4e.
     */
    const [skillsOpen, setSkillsOpen] = useState(false);

    /*
     * The live world has no cells to aim at. The number of a spell that is thrown throws it where the
     * leader looks, and F does so again; a click on its button only makes it ready for F, as the mouse
     * points at the button then; one for the party's own is cast on the spot, on whoever
     * needs it. A carried thing goes to the nearest foe, or to its bearer, and a skill is tried
     * on whatever is in front of them.
     */
    const liveCast = useRef<((spell: Spell) => string | null) | null>(null);
    const liveAhead = useRef<Position | null>(null);
    const readySpell = live && actorCharacterId
        ? chosenSpells[actorCharacterId] ?? spellToThrow(charactersById.get(actorCharacterId)!)?.id
        : undefined;
    const castNow = useCallback((spell: Spell, byKey: boolean) => {
        if (isThrown(spell)) {
            if (!actorCharacterId) return;
            /* The click only makes it ready, which nobody could know who waited for it to fly. */
            if (!byKey && readySpell !== spell.id) play.say(`${nameAtPower(spell)} is ready: F throws it where you look.`);
            onChooseSpell?.(actorCharacterId, spell.id);
            if (!byKey) return;
        }
        const refused = liveCast.current?.(spell);
        if (refused) play.say(refused);
    }, [actorCharacterId, onChooseSpell, play, readySpell]);
    const applyNow = useCallback((itemId: string) => {
        const item = play.usables.find(one => one.item.id === itemId)?.item;
        const spell = item ? spellOfItem(item) : undefined;
        if (!spell || !actor || !play.map) return;
        const foe = isThrown(spell) ? play.map.entities
            .filter(one => one.faction === 'hostile' && !one.incapacitated)
            .sort((a, b) => stride(actor.position, a.position) - stride(actor.position, b.position))[0] : undefined;
        play.useAt(itemId, foe?.position ?? actor.position);
    }, [play, actor]);
    const hotkeys = useMemo(() => {
        const list: Array<{ id: string; run: () => void }> = [];
        if (!play.inCombat && !live) return list;
        /*
         * A hand learns where a spell is, so its number stays: the spells come first, and one that cannot
         * be paid for now keeps its place and says why. They used to move up when the focus ran low, and
         * down when somebody picked up a flask, and the fourth key was a web, a prayer or a fireball.
         */
        spellsHere.forEach(({ spell, refusal }) => list.push({
            id: spell.id,
            run: () => {
                if (refusal !== null) play.say(refusal);
                else if (live) castNow(spell, true);
                else setArmed(now => (now?.id === spell.id ? null : { kind: 'spell', id: spell.id }));
            }
        }));
        play.usables.filter(one => one.refusal === null).forEach(({ item }) => list.push({
            id: item.id,
            run: () => (live ? applyNow(item.id) : setArmed(now => (now?.id === item.id ? null : { kind: 'item', id: item.id })))
        }));
        if (canShove && adjacentEnemy && play.turnState?.actionAvailable) {
            list.push({ id: 'shove', run: () => play.shoveAt(adjacentEnemy.position) });
        }
        if (play.turnState?.actionAvailable && play.inCombat) {
            list.push({ id: 'ready', run: () => play.readyStrike() });
            list.push({ id: 'brace', run: () => play.brace() });
        }
        return list.slice(0, 9);
    }, [play, spellsHere, canShove, adjacentEnemy, live, applyNow, castNow]);
    const hotkeyOf = (id: string): number | undefined => {
        const at = hotkeys.findIndex(one => one.id === id);
        return at >= 0 ? at + 1 : undefined;
    };
    useEffect(() => {
        if (!play.inCombat && !live) return;
        const onKey = (event: KeyboardEvent) => {
            if (isClaimedElsewhere(event) || playing || autoQueue) return;
            const key = event.key.toLowerCase();
            if (key === 'u' || key === 'backspace') {
                if (play.canUndoMove) {
                    event.preventDefault();
                    play.undoMove();
                }
                return;
            }
            if (/^[1-9]$/.test(key)) {
                const chosen = hotkeys[Number(key) - 1];
                if (chosen) {
                    event.preventDefault();
                    chosen.run();
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [play, hotkeys, playing, autoQueue, live]);

    /*
     * The handlers a walk calls when it arrives, as they are then: called as they were at the
     * click, a bed slept in with the session from before the walk, and the day it took was lost.
     */
    const arrivalHandlers = useRef({ onOpenStore, onRest, gather });
    arrivalHandlers.current = { onOpenStore, onRest, gather };

    /** Walk beside a tile, all the way, and then do something with it (`useAct`). */
    const walkThenUse = (at: Position, what: string, act: () => void) => {
        /* Already headed there: clicked again, the walk goes on as it was. */
        if (clearingJob?.kind === 'use' && clearingJob.at.x === at.x && clearingJob.at.y === at.y) return;
        useAct.current = act;
        lastSpot.current = null;
        jobFrom.current = activeEntity ? { ...activeEntity.position } : null;
        setClearingJob({ at, what, kind: 'use' });
    };

    const handleCellClick = (position: Position) => {
        if (!play.map || !activeEntity) return;
        /* Nothing is taken while the other side, or a companion, is being played out. */
        if (playing || autoQueue || resting) return;

        /*
         * At a base, a tile that can be cleared: one click, and the party sets to it. Any other
         * click stops a clear under way, and goes on to do what it would have done.
         */
        /* Building: a click is where the chosen tile goes. */
        if (placing && !play.inCombat) {
            /* A row begins where the last one went. */
            baseWork.placedAt(position);
            if (placing.mode !== 'build') {
                if (clearingJob) setClearingJob(null);
                placing.work(position);
                return;
            }
            lastSpot.current = null;
            setClearingJob({ at: position, what: placing.name, kind: 'build' });
            return;
        }

        /*
         * The base's chest, clicked: its store opens from beside it, or the party takes a step
         * towards it — the click-to-move rule, as at a camp's fire.
         */
        if (onOpenStore && !play.inCombat && !armed
            && buildMapGrid(play.map, templates).cellAt(position)?.type === 'chest') {
            if (clearingJob) setClearingJob(null);
            if (stride(activeEntity.position, position) <= 1) {
                onOpenStore();
                return;
            }
            walkThenUse(position, 'the store', () => arrivalHandlers.current.onOpenStore?.());
            return;
        }

        /* Somebody stationed at a base, from beside them: their card. From further off, walk on. */
        const standing = stationed && !play.inCombat && !armed ? stationed.people.get(`${position.x},${position.y}`) : undefined;
        if (standing && stride(activeEntity.position, position) <= 1) {
            if (clearingJob) setClearingJob(null);
            stationed!.onSpeak(standing.characterId);
            return;
        }

        /* A way between a base's layers: taken from on or beside it; from further off, walked to. */
        if (stairs && !play.inCombat && !armed && stairs.at(position)) {
            if (clearingJob) setClearingJob(null);
            if (stride(activeEntity.position, position) <= 1) {
                stairs.take(position);
                return;
            }
        }

        /* A waypoint: where it leads, asked from beside it; from further off, walked towards. */
        if (waypoint && !play.inCombat && !armed && waypoint.at(position).length > 0) {
            if (clearingJob) setClearingJob(null);
            if (stride(activeEntity.position, position) <= 1) {
                setWaypointOpen(position);
                return;
            }
            walkThenUse(position, 'the waypoint', () => setWaypointOpen(position));
            return;
        }

        /* A production tile at a base: gather by hand from beside it, or step towards it. */
        if (gather && !play.inCombat && !armed && gather.at(position)) {
            if (clearingJob) setClearingJob(null);
            if (stride(activeEntity.position, position) <= 1) {
                gather.take(position);
                return;
            }
            walkThenUse(position, 'the work there', () => arrivalHandlers.current.gather?.take(position));
            return;
        }

        /* A bed at a base, the same way: sleep from beside it, or step towards it. */
        if (onRest && !play.inCombat && !armed && isBedCell(buildMapGrid(play.map, templates).cellAt(position)?.type)) {
            if (clearingJob) setClearingJob(null);
            if (stride(activeEntity.position, position) <= 1) {
                onRest();
                return;
            }
            walkThenUse(position, 'a bed', () => arrivalHandlers.current.onRest?.());
            return;
        }

        /* A planned tile, clicked: the party works it, as it would a clear. */
        const ghost = planned && !play.inCombat && !armed ? planned.at(position) : null;
        if (ghost) {
            lastSpot.current = null;
            setClearingJob({ at: position, what: ghost, kind: 'plan' });
            /* In the live world the party goes on with the planned tiles it passes. */
            if (live && !planned?.site?.(position)?.site.refusal) baseWork.follow();
            return;
        }

        const clearable = clearing && !play.inCombat && !armed ? clearing.canClear(position) : null;
        if (clearable) {
            lastSpot.current = null;
            setClearingJob({ at: position, what: clearable, kind: 'clear' });
            return;
        }
        if (clearingJob) setClearingJob(null);

        /*
         * The tent or the fire, clicked: make camp from beside it, or step towards it — the
         * click-to-move rule, so the next click or Enter does it.
         */
        const clickedType = play.map && camp && !play.inCombat
            ? buildMapGrid(play.map, templates).cellAt(position)?.type : undefined;
        if (clickedType === 'tent' || clickedType === 'campfire') {
            if (play.byCampfire) makeCamp();
            else play.stepToward(position);
            return;
        }
        const strikeAimed = aimedStrike;
        if (aimedStrike) setAimedStrike(null);

        /*
         * A spell is chosen first and aimed second.
         *
         * Everything else on the map is one click because one click can only mean one thing —
         * a cell holds an enemy or it does not. A spell is different: the party member knows
         * several, and *which* is the decision. Arming turns the next click into the aim,
         * which keeps the choice on the button where it can be read and off the map where it
         * could only be guessed at.
         */
        if (armed) {
            if (armed.kind === 'skill') play.attemptSkill(armed.id, armed.skillId, position);
            else if (armed.kind === 'spell') play.castAt(armed.id, position);
            else play.useAt(armed.id, position);
            setArmed(null);
            return;
        }

        /* A notice board is read, not walked into. See `utils/NoticeBoard.ts`. */
        if (play.readBoardAt(position)) return;

        /*
         * Clicking the tile you are already on uses it.
         *
         * It used to fall through to `moveTo`, which refuses a step to where you
         * already stand — so the one cell on the map with something on it was the one
         * cell that did nothing when clicked. The chest is drawn right there; clicking
         * it is the first thing anybody tries.
         */
        if (position.x === activeEntity.position.x && position.y === activeEntity.position.y) {
            play.searchHere();
            return;
        }

        /* Any of a gargantuan creature's four cells is it (`Footprint`). */
        const occupant = play.map.entities.find(e => !e.incapacitated && occupies(e, position));

        /*
         * In a fight, an empty cell you can reach is somewhere to walk to.
         *
         * Clicking a distant cell used to do nothing — `moveTo` takes one step and
         * refuses anything further — so the only way across a room was to click the
         * adjacent cell repeatedly, and each of those steps traded places with whichever
         * companion was in the way. Six steps past three allies shuffled all three of
         * them backwards, which is what was reported.
         *
         * `walkTo` plans a route that **goes round** its own side and walks it, so the
         * file stays where it was put. Out of combat this does not apply: there is no
         * movement budget to spend and the party walks in single file, where each step
         * is supposed to drag the line along.
         */
        if (!occupant && play.inCombat) {
            const reachableHere = play.reachable.some(cell =>
                cell.position.x === position.x && cell.position.y === position.y);

            if (reachableHere) {
                play.walkTo(position);
                return;
            }
        }

        if (occupant && occupant.faction !== activeEntity.faction) {
            if (play.canStrikeAt(position)) {
                play.attackAt(position);
                return;
            }

            /* The second click on the same enemy: go, and strike if the walk gets there. */
            if (play.inCombat) {
                if (strikeAimed && strikeAimed.foe.x === position.x && strikeAimed.foe.y === position.y) {
                    play.closeOn(position, strikeAimed.strikes);
                    return;
                }
                const plan = play.planStrike(position);
                if (plan) {
                    setAimedStrike({ foe: position, ...plan });
                    return;
                }
            }

            /*
             * Too far to hit, so close the distance instead.
             *
             * Clicking an enemy two cells away used to do nothing at all: it fell through to
             * `moveTo`, which refuses a step that is not adjacent, and refused silently. The
             * charter rules out an input that appears to work and does not — and "go and hit
             * that" is the most obvious thing a player means by clicking a monster.
             *
             * `closeOn` does the closing: in a fight, a walk to where the weapon reaches (or
             * nearer); out of one, a step, matching the click-to-move rule beside it. That step
             * into rock was refused in silence too, so it now says when there is no way.
             */
            play.closeOn(position);
            return;
        }

        /*
         * And out of a fight, a ringed cell further than a step away is a step towards it.
         *
         * It was ringed as reachable and then ignored — `moveTo` refuses anything but a
         * neighbour. See `stepToward`: one step, so the one-step-at-a-time rule stands, and
         * the click is answered.
         */
        const far = Math.max(
            Math.abs(position.x - activeEntity.position.x),
            Math.abs(position.y - activeEntity.position.y)) > 1;
        if (far && !occupant && !play.inCombat && play.reachable.some(cell =>
            cell.position.x === position.x && cell.position.y === position.y)) {
            play.stepToward(position);
            return;
        }

        play.moveTo(position);
    };

    if (!play.map) {
        return <div className="game-status">This run has no map loaded.</div>;
    }

    /*
     * What to call this map on the minimap.
     *
     * A city quarter is named `Bleakmoor, the North Quarter` and a dungeon floor
     * `The Black Spire — level 3`. Both already say where you are, and the place's own name
     * is in the header two inches above — so the minimap wants only the part that tells this
     * map apart from the others. Null on a map that is the whole location, which needs no
     * qualifier at all.
     *
     * Below the `play.map` guard, because it reads the name off it.
     */
    const quarterLabel = partOf(play.map.name) ?? undefined;

    const marked = planned ? { planned: [...planned.ghosts.keys()], broken: [...(planned.broken?.keys() ?? [])], more: baseWork.more } : undefined;

    /** What clearing a tile is called on its key, or what stands in the way of it. */
    const clearingLabel = (at: Position): string => {
        const site = clearing?.site?.(at);
        if (!site) return `Clear the ${clearing!.canClear(at)!.toLowerCase()}`;
        return site.blocked ? `${site.title}: ${site.blocked}` : site.doing;
    };

    /** What the live world offers with the E key on a cell close by: whatever a click on it would do. */
    const offerAt = (at: Position, aim?: AimHere): Offer | null => {
        if (!play.map) return null;
        if (placing) {
            const name = placing.name.toLowerCase();
            /* Too far to build now: planned there, and the party builds it as it comes near. */
            if (aim?.far && placing.plan) {
                return { label: `Plan here: ${name}`, run: () => { if (placing.plan!(at)) { baseWork.placedAt(at); baseWork.follow(); } } };
            }
            const label = placing.mode === 'remove' ? 'Take this down'
                : placing.mode === 'plan' ? `Plan here: ${name}`
                    : placing.mode === 'stamp' ? `Stamp here: ${placing.name}` : `Build here: ${name}`;
            return { label, run: () => handleCellClick(at) };
        }
        const type = buildMapGrid(play.map, templates).cellAt(at)?.type;
        const run = () => handleCellClick(at);
        const somebody = stationed?.people.get(`${at.x},${at.y}`);
        /* Work further off than the party reaches is marked, or done as they come near. All else is done from beside it. */
        const off = activeEntity ? stride(activeEntity.position, at) : 0;
        if (off > 1 && !reaches(at)) {
            const plan = planned?.site?.(at)?.site;
            if (plan) return plan.refusal || baseWork.following ? null : { label: `${plan.doing} as you come near`, run: baseWork.follow };
            const site = clearing?.canClear(at) ? clearing.site?.(at) : null;
            return !site || site.refusal || baseWork.marks.includes(`${at.x},${at.y}`) ? null
                : { label: `Mark the ${site.title.toLowerCase()}`, run: () => baseWork.mark(at) };
        }
        if (off > 1) {
            const work = planned?.at(at) ? planned.site?.(at)?.site.doing ?? `Work on the ${planned.at(at)}` : clearing?.canClear(at) ? clearingLabel(at) : null;
            return work ? { label: work, run } : null;
        }
        const label = onOpenStore && type === 'chest' ? 'Open the store'
            : somebody ? null
                : stairs?.at(at) ?? (waypoint && waypoint.at(at).length > 0 ? 'Use the waypoint' : null)
                    ?? gather?.at(at)
                    ?? (onRest && isBedCell(type) ? 'Sleep until morning' : null)
                    ?? (camp && (type === 'tent' || type === 'campfire') ? 'Rest for the night' : null)
                    ?? (planned?.at(at) ? planned.site?.(at)?.site.doing ?? `Work on the ${planned.at(at)}` : null)
                    ?? (clearing?.canClear(at) ? clearingLabel(at) : null);
        return label ? { label, run } : null;
    };

    const localMap = play.inCombat ? null : (
        <div className="local-map-overlay">
            <LocalMap
                instance={play.map}
                templates={live ? withHomes([play.map], templates) : templates}
                label={quarterLabel}
                explored={play.explored}
            />
        </div>
    );

    return (
        <section className="play-view" aria-label="Location map">
            {/*
              * One row: the way out, where you are, and whatever you can do about it. This
              * was two stacked bars — a "Leave for the overworld" strip above the map and a
              * title row below it — which cost the map two lines of height for no gain.
              */}
            <header className="play-header">
                {titleStart}

                {onLeave && (
                    <Button
                        variant="secondary"
                        size="small"
                        disabled={!play.canLeaveHere}
                        onClick={onLeave}
                        title={wayOut}
                    >
                        ← Leave
                    </Button>
                )}

                {camp && play.byCampfire && (
                    <Button
                        variant="primary"
                        size="small"
                        disabled={resting}
                        onClick={makeCamp}
                        title={`Sleep here: some health, all of your focus, and a day. About ${Math.max(1, Math.round(camp.terms.odds * 100))} in 100 that something finds the fire first. (Enter)`}
                    >
                        ⛺ Rest for the night
                    </Button>
                )}

                {/* Building at a base: the build screen, or stopping once a tile is chosen. */}
                {placing ? (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={placing.onStop}
                        title="Each click on cleared ground builds one. Stop to go back to walking and clearing."
                    >
                        ✋ {placing.mode === 'remove' ? 'Stop taking down'
                            : placing.mode === 'plan' ? `Stop planning: ${placing.name.toLowerCase()}`
                                : placing.mode === 'stamp' ? `Stop stamping: ${placing.name}`
                                    : `Stop building: ${placing.name.toLowerCase()}`}
                    </Button>
                ) : onOpenBuild && !play.inCombat ? (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={onOpenBuild}
                        title="Build tiles on cleared ground, from the store and the party's packs. (B)"
                    >
                        🔨 Build
                    </Button>
                ) : null}

                {onOpenProduction && !play.inCombat && !placing && (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={onOpenProduction}
                        title="What the base's production tiles make, who works them, and what they are waiting for."
                    >
                        ⚙ Production
                    </Button>
                )}

                {onOpenPeople && !play.inCombat && !placing && (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={onOpenPeople}
                        title="Leave members here to work the base, or take back those stationed here."
                    >
                        👥 People
                    </Button>
                )}

                {/* The house they stand in has all that a tavern needs, and is only a house. */}
                {callingHere && (
                    <Button variant="primary" size="small" onClick={() => calling?.take(activeEntity!.position)} title={callingHere.title}>
                        {callingHere.label}
                    </Button>
                )}

                {/* A way between the base's layers, beside the one leading. */}
                {stairsNear && (
                    <Button
                        variant="primary"
                        size="small"
                        onClick={() => stairs?.take(stairsNear.at)}
                        title="Take the way between the base's layers. The whole party goes."
                    >
                        {stairsNear.label!.startsWith('Down') ? '⬇' : '⬆'} {stairsNear.label}
                    </Button>
                )}

                {/* A waypoint beside the one leading: where it leads. */}
                {waypointNear && (
                    <Button
                        variant="primary"
                        size="small"
                        onClick={() => setWaypointOpen(waypointNear)}
                        title="Step through the waypoint: to another here for an action, or to a linked base for a day."
                    >
                        ⍋ Waypoint
                    </Button>
                )}

                {/* Somebody stationed here, beside the one leading: speak to them, as to a townsperson. */}
                {stationedNear && (
                    <Button
                        variant="primary"
                        size="small"
                        onClick={() => stationed?.onSpeak(stationedNear.characterId)}
                        title={`${stationedNear.name}'s role, how they are, and whether they rejoin the party.`}
                    >
                        Speak to {stationedNear.speakAs ?? `${stationedNear.name}, ${stationedNear.title}`}
                    </Button>
                )}

                {/* A clear under way, said where it can be stopped. */}
                {clearingJob && (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={() => setClearingJob(null)}
                        title="The party is working this tile. Stop, and the work done so far is kept."
                    >
                        ✋ {clearingJob.kind === 'use' ? `Stop walking to ${clearingJob.what}` : `${clearingJob.kind === 'clear' ? 'Stop clearing the' : 'Stop work on the'} ${clearingJob.what.toLowerCase()}`}
                    </Button>
                )}

                {/*
                  * The same sentence again, where it does not have to be hovered for.
                  *
                  * A `title` is invisible until somebody suspects there is something to
                  * find, and a greyed-out button with no explanation reads as broken —
                  * which is precisely how "there is no way to leave the dungeon" was
                  * reported. The charter asks for in-game clarity; a tooltip is not it.
                  */}
                {/*
                  * Escape: a random encounter only, in the fight, on the party's turn, once a round.
                  *
                  * The chance is said on the button, so it is a decision rather than a gamble. A
                  * miss costs whoever tried their turn — otherwise it would be a free lottery
                  * ticket every round — and the round they tried in, so it cannot be spammed.
                  * Not at sea: there is nowhere to break away to, the rule the Leave button
                  * already keeps.
                  */}
                {escape && play.inCombat && !play.atSea && play.turnState && (
                    <Button
                        variant="secondary"
                        size="small"
                        className="escape-button"
                        disabled={escapeRefusal !== null}
                        title={escapeRefusal ?? `Break away and get back to the road. ${Math.round(escape.chance * 100)}% chance; a miss costs this turn.`}
                        onClick={tryEscape}
                    >
                        Escape · {Math.round(escape.chance * 100)}%
                    </Button>
                )}

                {onLeave && wayOutSaid && (
                    <span className="way-out-hint">{wayOut}</span>
                )}

                <h3>{play.map.name}</h3>

                {/*
                  * Where the party is actually standing.
                  *
                  * The map is a window onto a larger space (ADR-010) and scrolls to
                  * follow the party, so *up and to the left* is not a position — two
                  * corridors that look identical are identical on screen. Coordinates
                  * are the only thing that tells a player they have been here before,
                  * and they make a bug report possible: "the wall at 34,12" is a
                  * sentence somebody can act on.
                  *
                  * Of the **active** entity rather than the map centre, because the
                  * question is where *you* are, and the two differ the moment the view
                  * is following somebody else.
                  */}
                {activeEntity && (
                    <span className="play-coords" title="Where the party is standing">
                        {activeEntity.position.x}, {activeEntity.position.y}
                    </span>
                )}

                {banner && <span className="encounter-banner">{banner}</span>}

                {play.inCombat && (
                    <div className="turn-bar">
                        <span className="turn-label">{playing ? 'Their turn' : turnLabel}</span>
                        {/*
                          * What is left of this turn, as pips rather than a sentence: the action,
                          * and the movement (`docs/Combat-Experience.md`, 4a). Spent ones go dim,
                          * and End turn lights up when both are gone.
                          */}
                        {activeCombatant(play.turnState!)?.faction === 'party' && (
                            <span className="turn-pips" aria-label={
                                `${play.turnState?.actionAvailable ? 'Action ready' : 'Action spent'}, `
                                + `${Math.round((play.turnState?.movementRemaining ?? 0) * 10) / 10} cells of movement left`}>
                                <span
                                    className={`turn-pip action${play.turnState?.actionAvailable ? '' : ' spent'}`}
                                    title={play.turnState?.actionAvailable
                                        ? 'Action ready: a blow, a spell, a skill.'
                                        : 'Action spent this turn.'}
                                >
                                    Action
                                </span>
                                <span
                                    className="turn-pip move"
                                    title={`${Math.round((play.turnState?.movementRemaining ?? 0) * 10) / 10} cells of movement left`}
                                >
                                    {Array.from({ length: Math.min(12, (play.turnState?.movementRemaining ?? 0)
                                        + (play.turnState?.movedThisTurn ?? 0)) }, (_, at) => (
                                        <i
                                            key={at}
                                            className={at < (play.turnState?.movementRemaining ?? 0) ? 'left' : 'used'}
                                        />
                                    ))}
                                </span>
                            </span>
                        )}
                        <Button
                            variant={play.turnState && !play.turnState.actionAvailable
                                && play.turnState.movementRemaining <= 0 ? 'primary' : 'secondary'}
                            size="small"
                            title={END_TURN_HINT}
                            onClick={handleEndTurn}
                        >
                            End turn
                        </Button>
                        <Button
                            variant="secondary"
                            size="small"
                            disabled={!play.canUndoMove}
                            title="Take back the last step, while nothing has come of it. [U]"
                            onClick={event => {
                                event.currentTarget.blur();
                                play.undoMove();
                            }}
                        >
                            Undo move
                        </Button>
                        <Button
                            variant="secondary"
                            size="small"
                            aria-pressed={zoomedOut}
                            title={zoomedOut ? 'Draw the map at its usual size.' : 'Draw the map smaller, to see more of the fight.'}
                            onClick={event => {
                                event.currentTarget.blur();
                                setZoomedOut(!zoomedOut);
                            }}
                        >
                            {zoomedOut ? 'Zoom in' : 'Zoom out'}
                        </Button>
                    </div>
                )}

                {/*
                  * Picking your way, which is the only thing a player can *do* about
                  * being noticed.
                  *
                  * Out of combat only. Inside a fight everybody already knows where
                  * everybody is, so a stealth stance there would be a button that says
                  * it does something and does not — and the whole point of showing both
                  * ranges on it is that the trade is legible before it is taken.
                  */}
                {!play.inCombat && (
                    <Button
                        variant={play.careful ? 'primary' : 'secondary'}
                        size="small"
                        onClick={play.toggleCareful}
                        title={[
                            play.careful
                                ? `Walking normally: noticed at ${play.noticedAt.now} cells,`
                                    + ' and you keep all your movement.'
                                : `Move carefully: noticed at ${play.noticedAt.careful} cells`
                                    + ` rather than ${play.noticedAt.now}, at half movement.`,
                            play.noticedAt.covered
                                ? 'Everyone has something solid at their back, which is worth a cell.'
                                : 'Nobody is against a wall. A corner is worth a cell of it.'
                        ].join(' ')}
                    >
                        {/*
                          * The cover mark is on the button rather than on the map,
                          * because cover is only worth knowing about **while you are
                          * thinking about being seen** — a permanent icon on every
                          * wall-adjacent tile would be noise on nine cells in ten.
                          */}
                        {play.careful ? 'Creeping' : 'Walking'}
                        {play.noticedAt.covered ? ' · in cover' : ''}
                        {` · seen at ${play.noticedAt.now}`}
                    </Button>
                )}

                {play.searchableHere && (
                    <Button
                        variant="primary"
                        size="small"
                        onClick={() => play.searchHere()}
                        title={[
                            play.personHere ? SPEAKING_DOES : null,
                            /* What it is wired to, which the cell cannot say while stood on. */
                            play.leverSays,
                            /* In a fight, Enter and Space end the turn instead. */
                            play.inCombat ? END_TURN_HINT : INTERACT_HINT
                        ].filter(Boolean).join(' — ')}
                    >
                        {play.personHere
                            ? describePerson(play.personHere)
                            : SEARCH_LABELS[play.searchableHere] ?? 'Search'}
                    </Button>
                )}

                {titleEnd && <div className="titlebar-end">{titleEnd}</div>}
            </header>

            {/*
              * The map and whatever is pinned on top of it.
              *
              * This wrapper is the whole reason the overlay lands where it is meant to. An
              * absolutely positioned child is placed against its nearest *positioned*
              * ancestor, and `.play-view` is not one — so the first version escaped all the
              * way out to the viewport and sat in the corner of the browser window, above
              * the page header, which is exactly where it was found.
              *
              * It cannot go inside `.dungeon-view` either: that scrolls, and a minimap that
              * scrolls away with the map is a minimap you have to go and find.
              */}
            <div className={`play-stage${play.inCombat ? ' fighting' : ''}`}>
                {play.inCombat && play.turnState && play.map && (
                    <TurnRibbon
                        turnState={play.turnState}
                        entities={play.map.entities}
                        charactersById={charactersById}
                        visibleIds={visibleIds}
                        hoveredId={hovered}
                        onHover={setHovered}
                        /* Not a defender: they play their own turn (`bases/utils/Defenders.ts`). */
                        onSelect={entityId => { if (!isDefender(entityId)) play.selectCombatant(entityId); }}
                        autoIds={autoIds}
                        onToggleAuto={toggleAuto}
                        playingId={playing ? frame?.actorId ?? null : undefined}
                    />
                )}
                {sting && <div className="combat-sting" aria-hidden="true">Combat</div>}

                {/* Where a waypoint leads, to choose from (`bases/utils/Waypoints.ts`). */}
                {waypointOpen && waypoint && (
                    <Modal isOpen onClose={() => setWaypointOpen(null)} title="Through the waypoint" size="small">
                        <ul className="shop-list" aria-label="Where the waypoint leads">
                            {waypoint.at(waypointOpen).map(choice => (
                                <li key={choice.kind === 'base' ? choice.baseId : `${choice.depth}:${choice.position.x},${choice.position.y}`} className="shop-row">
                                    <Button variant="primary" size="small" onClick={() => {
                                        setWaypointOpen(null);
                                        waypoint.go(choice);
                                    }}>
                                        {choice.label}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </Modal>
                )}

                {confirmingEnd && play.inCombat && (
                    <div className="end-turn-ask" role="alertdialog" aria-label="End the turn?">
                        <p>
                            {listed(confirmingEnd)} {confirmingEnd.length === 1 ? 'has' : 'have'} not
                            acted yet, and there is an enemy in sight. End the turn anyway?
                        </p>
                        <div className="end-turn-ask-actions">
                            <Button variant="primary" size="small" onClick={() => {
                                setConfirmingEnd(null);
                                handOver();
                            }}>
                                End turn
                            </Button>
                            <Button variant="secondary" size="small" onClick={() => setConfirmingEnd(null)}>
                                Keep going
                            </Button>
                            <label className="end-turn-ask-never">
                                <input
                                    type="checkbox"
                                    checked={!askBeforeEnding}
                                    onChange={event => setAskBeforeEnding(!event.target.checked)}
                                />
                                Do not ask again
                            </label>
                        </div>
                    </div>
                )}

                {/*
                  * Pinned to the corner of the map rather than placed in the flow, exactly
                  * as the overworld’s is and for the same reason: the grid fills whatever
                  * space it is given, so a minimap in the flow takes that space from the
                  * thing it is a map of.
                  *
                  * Hidden during a fight. What matters then is the few tiles around the
                  * party, and a summary of the whole floor is the one thing nobody needs
                  * while deciding where to step — and it covers a corner of the board.
                  */}
                {renderHud ? renderHud({ minimap: localMap }) : localMap}

                {playing && (
                    <div className="enemy-turn-note" aria-live="polite">
                        Their turn — any key to skip
                    </div>
                )}
                {forecast && forecast.lines.length > 0 && !confirmingEnd && (
                    <div className="forecast-card" aria-live="polite">
                        {forecast.lines.map(one => <div key={one}>{one}</div>)}
                    </div>
                )}
                {!playing && aimedStrike && (
                    <div className="enemy-turn-note strike-note" aria-live="polite">
                        {aimedStrike.strikes
                            ? 'Click again to walk there and strike.'
                            : 'Out of reach this turn — click again to get as near as you can.'}
                    </div>
                )}
                {!playing && autoQueue && (
                    <div className="enemy-turn-note strike-note" aria-live="polite">
                        Your companions are acting…
                    </div>
                )}
                {live && away ? <div className="live-world" /> : live ? (
                    <LivePlace
                        play={play}
                        map={play.map}
                        templates={templates}
                        charactersById={charactersById}
                        items={items}
                        townClock={townClock}
                        weather={weather}
                        snowy={snowy}
                        country={country}
                        chosen={chosenSpells}
                        onChange={onCharacterChange}
                        onLeave={onLeave}
                        stationed={stationed?.people}
                        onSpeak={stationed?.onSpeak}
                        stock={stock}
                        offerAt={offerAt}
                        aimAt={aimHere}
                        workReach={LIVE_REACH}
                        marked={marked}
                        onAim={baseWork.onAim}
                        working={worked}
                        said={gave}
                        overlay={<>{baseWork.card && <WorkCard card={baseWork.card} />}{trying && <TryList tries={tries} />}</>}
                        castRef={liveCast}
                        aheadRef={liveAhead}
                        siege={siege}
                    />
                ) : <DungeonView
                    instance={frame?.map ?? play.map}
                    shownHealth={shownHealth}
                    actorId={frame?.actorId}
                    templates={templates}
                    charactersById={charactersById}
                    lights={play.lights}
                    night={play.night}
                    explored={play.explored}
                    inView={play.inView}
                    reachable={play.reachable}
                    activeEntityId={play.activeEntityId}
                    inCombat={play.inCombat}
                    onCellClick={handleCellClick}
                    centre={peekAt ?? focus}
                    frame={peekAt ? undefined : fightFrame}
                    safeInsets={play.inCombat ? FIGHT_INSETS : undefined}
                    zoom={play.inCombat && zoomedOut ? FIGHT_ZOOM : 1}
                    impacts={frame ? frame.impacts : play.impacts}
                    tracers={frame ? frame.tracers : play.tracers}
                    covered={covered}
                    cleared={clearedQuarters}
                    onCellHover={armed || play.inCombat ? setAimed : undefined}
                    lineOfFire={forecast?.line}
                    effects={play.effects}
                    peopleAt={play.peopleAt}
                    stationedAt={stationed?.people}
                    ghosts={planned?.ghosts}
                    broken={planned?.broken}
                    hints={hazardHints}
                    beingWorked={worked}
                    /* Always in a fight; out of one, as the setting says. */
                    showRange={play.inCombat || showRange}
                    alert={play.noticed}
                    route={aimedStrike?.route}
                    figureActions={figureActions}
                    highlightId={hovered}
                    onEntityHover={play.inCombat ? setHovered : undefined}
                />}
            </div>

            {/*
              * Everything you can do, over the lower-left corner of the map.
              *
              * It has been a footer under the map (every row added took height off the map,
              * and at five rows deep the map was a strip above a wall of buttons) and then a
              * column under the party (which cost the map a sidebar's width in every
              * context). Now the map has the whole window and the actions are laid on it:
              * a row of button groups from the bottom-left corner running right, wrapping
              * upward onto another row when there are more than fit. Laid *over* the map,
              * so however many rows there are, the map never changes size under the
              * pointer — the fault the first footer had.
              *
              * Rendered through a portal into a slot the HUD provides, so every closure
              * below still sees the play session it was written against. See `actionsSlot`.
              */}
            {actionsSlot && createPortal(
            <section className="panel actions-card" aria-label="Actions">
            <h3>Actions</h3>
            {/*
              * Who acts, out of a fight — see `usePlaySession.actorEntityId`.
              *
              * Asked for as *options from all characters, not just the leader*. A face for
              * each, and the cards to the right become that person's: their spells, what they
              * carry, what they could try. The leader still walks in front. In a fight the
              * turn decides, and this row is not drawn.
              */}
            {play.actors.length > 1 && (
                <div className="action-group acting-group">
                    <span className="bar-label">Acting</span>
                    <div className="action-grid">
                        {play.actors.map(({ entityId, character }) => (
                            <button
                                key={entityId}
                                type="button"
                                className={`acting-face${entityId === play.actorEntityId ? ' armed' : ''}`}
                                aria-pressed={entityId === play.actorEntityId}
                                aria-label={`${character.name} acts`}
                                title={entityId === play.actorEntityId
                                    ? `${character.name}: these are their spells, pack and skills`
                                    : `Act as ${character.name}`}
                                onClick={event => {
                                    event.currentTarget.blur();
                                    play.chooseActor(entityId);
                                }}
                            >
                                <TokenFace character={character} />
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/*
              * What is in your hand, and what else could be.
              *
              * The one thing this bar was asked for that the game could not do at all. A
              * swap is **free** — see `swapWeapon` — because the only thing it can buy is a
              * better match against what is in front of you: reach against something that
              * keeps its distance, or a bound element against something that burns. That is
              * a decision worth encouraging rather than taxing.
              *
              * Hidden when there is nothing to choose between. A row with one button in it
              * teaches the player that the row is not worth looking at.
              */}
            {/*
              * Shown once there is a choice of *anything* to hold, which now includes a
              * shield the party is carrying and nobody has raised. One weapon and one
              * buckler is a real decision and used to draw an empty bar.
              */}
            {/*
              * And in a fight only. Out of one there is nothing to hold a weapon against, and the
              * row was a card of its own on screen for the whole of every walk through town.
              */}
            {play.inCombat && (play.weapons.length > 1 || play.shields.length > 0) && (
                <div className="action-group">
                    <span className="bar-label">Hand</span>
                    <div className="action-grid">
                        {play.weapons.map(({ item, held, reach }) => (
                            <IconButton
                                key={item.id}
                                icon={iconForItem(item)}
                                name={item.name}
                                reading={held
                                    ? `in hand. ${item.damage ?? '\u2014'} damage, reach ${reach}`
                                    : `draw it. ${item.damage ?? '\u2014'} damage, reach ${reach}. Free`}
                                armed={held}
                                disabled={held}
                                onClick={() => play.swapWeapon(item.id)}
                            />
                        ))}

                        {/*
                          * And the off hand, on the same row because it is the same
                          * question: what are you holding when the next blow lands.
                          *
                          * Not disabled while up, unlike a weapon. An empty off hand is a
                          * real choice \u2014 it is the one a two-handed weapon needs \u2014 so the
                          * raised shield stays clickable and lowers itself. A row that
                          * could only ever raise would make the greatsword unreachable the
                          * first time somebody tried a buckler.
                          */}
                        {play.shields.map(({ item, held, armour }) => (
                            <IconButton
                                key={item.id}
                                icon={iconForItem(item)}
                                name={item.name}
                                reading={held
                                    ? `up. Armor +${armour} \u2014 click to lower it`
                                    : `raise it. Armor +${armour}, and the off hand is spoken`
                                        + ' for. Free'}
                                armed={held}
                                onClick={() => play.swapShield(item.id)}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/*
              * Tactical options, offered only when there is something adjacent to use them
              * on. Both are additive: a party without a combo pairing simply sees fewer
              * buttons, and nothing is balanced around having one (charter: no weak link).
              */}
            {/*
              * Spells, offered whenever the caster has any.
              *
              * Not gated on an adjacent enemy the way Shove and the combos are, because the
              * whole point of most of them is that they work at a distance — and a heal is
              * something you want most when nothing is next to you.
              */}
            {/*
              * Carried magic, on the same bar and to the same rules.
              *
              * A potion and a spell are armed the same way, aimed the same way and previewed
              * the same way, because underneath they *are* the same thing — which is the
              * property the whole plan was ordered around. If this bar had needed its own
              * aiming code, the facet model would have failed here.
              */}
            {play.usables.length > 0 && (
                <div className="action-group">
                    <span className="bar-label">Carried</span>
                    <div className="action-grid">
                        {play.usables.map(({ item, refusal, reading, charges }) => (
                            <IconButton
                                key={item.id}
                                icon={iconForItem(item)}
                                name={item.name}
                                reading={refusal ?? reading}
                                armed={armed?.id === item.id}
                                disabled={refusal !== null}
                                badge={charges !== null ? String(charges) : null}
                                hotkey={hotkeyOf(item.id)}
                                onClick={() => (live ? applyNow(item.id) : setArmed(armed?.id === item.id
                                    ? null
                                    : { kind: 'item', id: item.id }))}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* In a fight on the flat map the row above has every weapon; the key works there too. */}
            <SwapWeapons
                keyOnly={play.inCombat && !live}
                who={actorCharacterId ? charactersById.get(actorCharacterId) ?? null : null}
                items={items}
                onChange={onCharacterChange}
                onSay={play.say}
            />

            {spellsHere.length > 0 && (
                <div className="action-group">
                    {/*
                      * No focus gauge here any more — it is on the character card, beside
                      * the health bar and the experience, where the rest of *what this
                      * person currently is* already lives. See `PartyPanel`.
                      */}
                    <span className="bar-label">Spells</span>
                    {/*
                      * Above the buttons, not below: the bar sits on the bottom of the screen
                      * and grows upward, so a line underneath lifted every button out from
                      * under the pointer the moment one was pressed.
                      */}
                    {armed && armed.kind !== 'skill' && (
                        <span className="aiming-hint">
                            {covered.length > 1
                                ? `Pick where it lands — ${covered.length} cells.`
                                : 'Pick a target, or press it again.'}
                        </span>
                    )}
                    <div className="action-grid">
                        {spellsHere.map(({ spell, refusal, reading }) => (
                            <IconButton
                                key={spell.id}
                                icon={iconForSpell(spell)}
                                name={nameAtPower(spell)}
                                reading={refusal ?? reading}
                                armed={live ? readySpell === spell.id : armed?.id === spell.id}
                                disabled={refusal !== null}
                                badge={spell.focus > 0 ? String(spell.focus) : null}
                                hotkey={hotkeyOf(spell.id)}
                                onClick={() => (live ? castNow(spell, false) : setArmed(armed?.id === spell.id
                                    ? null
                                    : { kind: 'spell', id: spell.id }))}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/*
              * Skills, which is the one thing this bar was asked for and could not do.
              *
              * Every skill that can attempt a use is offered, not only the best one —
              * the charter asks for multiple solutions, and a party that brought
              * neither specialist is allowed to try with the worse of the two. What
              * they bring is in the tooltip rather than in the label, because the
              * label has to fit and the arithmetic is read once.
              */}
            {(skillOffers.length > 0 || canShove) && (
                <div className="action-group">
                    <span className="bar-label">
                        Try
                        {/* The corners said "T 1", and nobody could tell what that is. */}
                        {tries.length > 0 && <span className="key-first">press <kbd>{TRY_KEY.toUpperCase()}</kbd>, then the number</span>}
                    </span>
                    {/*
                      * Both halves of it, because the keyboard half is the one that is
                      * usually wanted and it is the one nothing could have told them. Above
                      * the buttons, for the reason given at the Spells hint.
                      */}
                    {armed?.kind === 'skill' && (
                        <span className="aiming-hint">
                            Pick what to try it on — or press Enter to try it on yourself.
                        </span>
                    )}
                    <div className="action-grid">

                    {/*
                      * Folded in a fight — 4d. Picking a lock is rarely what a round is for, and
                      * a row of eight skill squares pushed the blows off the bottom of the card.
                      */}
                    {play.inCombat && skillOffers.length > 0 && (
                        <button
                            type="button"
                            className={`action-icon skills-toggle${skillsOpen ? ' armed' : ''}`}
                            aria-expanded={skillsOpen}
                            title={skillsOpen ? 'Fold the skills away' : `Skills — ${skillOffers.length} to try`}
                            onClick={event => {
                                event.currentTarget.blur();
                                setSkillsOpen(!skillsOpen);
                            }}
                        >
                            <span className="action-glyph" aria-hidden="true">{skillsOpen ? '\u2013' : '\u2026'}</span>
                        </button>
                    )}

                    {(!play.inCombat || skillsOpen || armed?.kind === 'skill')
                        && skillOffers.flatMap(({ use, skills }) => skills.map(skill => (
                        <IconButton
                            key={`${use.id}:${skill.id}`}
                            icon={iconForUse(use, skill.name)}
                            name={`${use.name} \u00b7 ${skill.name}`}
                            reading={[
                                use.reading,
                                `${skill.name}, level ${skill.level}`,
                                ...play.circumstancesAt(
                                    actor?.position ?? { x: 0, y: 0 }, skill.id
                                ).map(one => `${one.because} ${one.by > 0 ? '+' : ''}${one.by}`)
                            ].join(' \u2014 ')}
                            armed={armed?.kind === 'skill' && armed.id === use.id
                                && armed.skillId === skill.id}
                            disabled={play.inCombat && !play.turnState?.actionAvailable}
                            hotkey={tryKeyOf(use.id, skill.id)}
                            first={TRY_KEY.toUpperCase()}
                            onClick={() => (live
                                ? tryIt(use.id, skill.id)
                                : setArmed(armed?.kind === 'skill'
                                    && armed.id === use.id && armed.skillId === skill.id
                                    ? null
                                    : { kind: 'skill', id: use.id, skillId: skill.id }))}
                        />
                    )))}

                    {/*
                      * Shove, with the other things done to whatever is beside you. It
                      * was a text button on a row of its own beside this card.
                      * Last, so the skill buttons keep their places as it comes and goes.
                      */}
                    {canShove && adjacentEnemy && (
                        <IconButton
                            icon={iconForShove()}
                            name="Shove"
                            /*
                             * Why not, when it is not — the refused button used to give what
                             * it does as its reason, which answers a question nobody asked.
                             */
                            reading={play.turnState?.actionAvailable
                                ? 'Push them back — into whatever is behind them.'
                                : 'Already acted this turn. Shove is an action; end the turn for another.'}
                            disabled={!play.turnState?.actionAvailable}
                            hotkey={hotkeyOf('shove')}
                            onClick={() => play.shoveAt(adjacentEnemy.position)}
                        />
                    )}
                    </div>
                </div>
            )}

            {/*
              * Spending the action without a blow — `docs/Combat-Experience.md`, 7b and 7c.
              * Ready holds one for whatever comes within reach first; Brace puts the guard up.
              * Both last until the party's side comes round again.
              */}
            {play.inCombat && activeCombatant(play.turnState!)?.faction === 'party' && (
                <div className="action-group">
                    <span className="bar-label">Hold</span>
                    <div className="action-grid">
                        <IconButton
                            icon={{ glyph: '⚔' }}
                            name="Ready"
                            reading={play.turnState?.actionAvailable
                                ? 'Hold a blow for the first enemy to come within reach before your next turn.'
                                : 'Already acted this turn.'}
                            disabled={!play.turnState?.actionAvailable}
                            hotkey={hotkeyOf('ready')}
                            onClick={() => play.readyStrike()}
                        />
                        <IconButton
                            icon={{ glyph: '⛨' }}
                            name="Brace"
                            reading={play.turnState?.actionAvailable
                                ? 'Guard up: harder to hit and to hurt until your next turn.'
                                : 'Already acted this turn.'}
                            disabled={!play.turnState?.actionAvailable}
                            hotkey={hotkeyOf('brace')}
                            onClick={() => play.brace()}
                        />
                    </div>
                </div>
            )}

            {/*
              * An attempt that is taking more than a round, and how it is going.
              *
              * Shown because the whole reason a contest exists is that the party can
              * *see* it moving — a gate that took three tries and said nothing until it
              * opened would be indistinguishable from three failures.
              */}
            {play.attempt && (
                <div className="action-group attempt-bar">
                    <span className="bar-label">{play.attempt.useName}</span>
                    <span className="attempt-gauge">
                        <span
                            className="attempt-made"
                            style={{
                                width: `${Math.min(100, Math.round(
                                    100 * play.attempt.made / Math.max(1, play.attempt.needed)
                                ))}%`
                            }}
                        />
                    </span>
                    <span className="attempt-left">
                        {play.attempt.left} more
                    </span>
                </div>
            )}

            {play.inCombat && adjacentEnemy && techsHere.length > 0 && (
                <div className="action-group">
                    {techsHere.map(available => (
                            <Button
                                key={available.tech.id}
                                variant="primary"
                                size="small"
                                disabled={!play.turnState?.actionAvailable}
                                title={describeTech(available)}
                                onClick={() => play.useDualTech(available.tech.id, adjacentEnemy.position)}
                            >
                                {available.tech.name}
                            </Button>
                        ))}
                </div>
            )}

            </section>,
            actionsSlot)}


            {/*
              * Somebody the party is talking to. Rendered over the map rather than beside
              * it: a conversation is a thing you finish and step away from, and giving it a
              * column would cost the map width in every other context.
              */}
            {resting && (
                <div className="camp-night" role="status" aria-label="The night passes">
                    <div className="camp-night-stars" />
                    <div className="camp-night-fire" />
                    <span className="camp-night-sleep" aria-hidden="true">Z z z</span>
                    <p className="camp-night-words">The night passes…</p>
                </div>
            )}

            {play.board && session && onLeadTo && (
                <NoticeBoardDialog
                    board={play.board}
                    session={session}
                    templates={templates}
                    onLead={onLeadTo}
                    wayTo={wayTo}
                    onClose={play.closeBoard}
                />
            )}

            {play.conversation && town && (
                <NpcPanel
                    conversation={play.conversation}
                    town={town}
                    onClose={play.endConversation}
                    onRecruit={play.acceptRecruit}
                />
            )}
        </section>
    );
};
