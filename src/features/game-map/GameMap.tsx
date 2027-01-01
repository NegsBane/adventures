/**
 * The game.
 *
 * Two views, chosen by where the party is:
 *   - **Overworld** — an unbounded, chunk-generated world with a scrolling viewport (ADR-010)
 *   - **Location** — the zoom-in tactical map, with movement, turns and combat
 *
 * `session.currentLocationId` decides which. Null means out travelling.
 *
 * ## Layout
 *
 * The map is the game, so it has the whole window in every context — overworld, town and
 * dungeon alike. There are no sidebars. The map's title bar carries the game's own
 * controls (the games menu on the left; the minimap switch and help on the right), and
 * everything else is laid over the map's corners by `MapHud`: the date and the party's
 * portraits top left, the minimap and the menu of cards top right, the actions bottom left
 * and the map's readout bottom right.
 *
 * It was three columns — the party left, the cards right — and before that the guild and
 * quest cards rendered *above* the map in a town, which pushed the map off-screen at
 * exactly the moment there was most to do. Each move has been towards the same thing: the
 * map never gives up space to what is drawn around it.
 */

import { withArticle } from '../../shared/utils/Words';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useGameSession, ENCOUNTER_LOCATION_ID, CAMP_LOCATION_ID } from './hooks/useGameSession';
import { useCampKey } from './hooks/useCampKey';
import { useOverworld, OVERWORLD_VIEW_WIDTH, OVERWORLD_VIEW_HEIGHT } from './hooks/useOverworld';
import { NewGameSetup } from './components/NewGameSetup';
import { GamesPanel } from './components/GamesPanel';
import { BackupDialog, useBackup } from '../backup';
import { StoryOverlay } from './components/StoryOverlay';
import { PartyPanel } from './components/PartyPanel';
import { PartyStrip } from './components/PartyStrip';
import { GamesMenu } from './components/GamesMenu';
import { SettingsDialog } from './components/SettingsDialog';
import { GameOverDialog } from './components/GameOverDialog';
import { HallOfFame } from './components/HallOfFame';
import { TitleGround, TitlePage } from './components/TitlePage';
import { founderOf, tallyRun, fellAt } from '../party/utils/HallOfFame';
import { MapHud, MapHudRenderer } from './components/MapHud';
import { MemberSheet } from './components/MemberSheet';
import { PlayView, type EnemyPace } from './components/PlayView';
import { usePlayLog } from './hooks/usePlayLog';
import { useGoal } from './hooks/useGoal';
import { GoalLine } from './components/GoalLine';
import { OverworldView } from './components/OverworldView';
import { RoadSpells } from './components/RoadSpells';
import { SwapWeapons } from './components/SwapWeapons';
import { castOnRoad } from './utils/RoadSpells';
import { Character } from '../character-builder/types/Character';
import { MANY_DAYS, PlayedBefore, goOn, stageOver, countryAround, LiveLand, showWork, snowLies, useLiveWorld, weatherWord, withHomes } from '../live-world';
import { packWorth } from '../live-world/utils/Packs';
import { spoilsOf } from './utils/Spoils';
import { PanelMenu, ContextTab } from './components/PanelMenu';
import { LogCard } from './components/LogCard';
import { BigMap } from './components/BigMap';
import { TownMapDialog } from './components/TownMapDialog';
import { WorldMapDialog } from './components/WorldMapDialog';
import { nextOf } from './utils/Goal';
import { FastTravelPanel } from './components/FastTravelPanel';
import { FloorsKnown } from './components/FloorsKnown';
import { knownFloors, travelToFloor } from './utils/FloorTravel';
import { useBeset } from '../live-world/hooks/useBeset';
import { isOnOverworld, getCurrentMap } from './types/GameSession';
import { Button, useRemembered, useTheme } from '../../shared';
import { isTypingTarget } from '../../shared/utils/KeyTargets';
import { formatDate } from '../world/types/Calendar';
import { seasonEffect, seasonForDay } from '../world/types/Weather';
import { isNightInTown, isUnderground } from './utils/Light';
import { clockAt, hourOnRoad } from './utils/RoadClock';
import { useTownTalk } from './hooks/useTownTalk';
import { JoinBanner } from '../party/components/JoinBanner';
import { useTownWay } from './hooks/useTownWay';
import { findPlacements, createCompanion } from './utils/Spawning';
import { createRng } from '../../shared/utils/Rng';
import { purposeAt, PURPOSES } from '../bases/utils/Buildings';
import { visitorSpots, VISITOR_NAMES } from '../bases/utils/Visitors';
import { recruitFor } from '../bases/utils/Recruits';
import { QuestPanel } from '../quests/components/QuestPanel';
import { FactionPanel } from '../factions/components/FactionPanel';
import { FactionId } from '../factions/types/Faction';
import { baseFactionAt } from '../factions/utils/Territory';
import { MarketPanel } from '../trade/components/MarketPanel';
import { ArchivePanel } from '../lore/components/ArchivePanel';
import { Biome } from '../world/types/Biome';
import { campChance } from '../world/utils/Danger';
import { monsterLevelAt } from '../world/utils/MonsterLevels';
import { focusAfterStep } from '../magic/utils/Casting';
import { Spell } from '../magic/types/Spell';
import { bestGatherer, gatherChance } from '../gathering/utils/Harvest';
import { announceGains } from './utils/Gains';
import { bestTamer, tameChance, tameableKind } from '../bases/utils/Taming';
import { isWintry, setCrest, setSeasonLook } from './utils/TerrainPictures';
import { harvestsLeft } from '../gathering/utils/Nodes';
import { BASE_CHARTER, charterHolder, foundingRefusal } from '../bases/utils/Founding';
import { capacityOf } from '../bases/utils/Goods';
import { cargoCapacity } from '../trade/utils/Cargo';
import { BaseStoragePanel } from '../bases/components/BaseStoragePanel';
import { BuildPanel } from '../bases/components/BuildPanel';
import { PeoplePanel } from '../bases/components/PeoplePanel';
import { hazardHints } from '../bases/utils/Hazards';
import { ProductionPanel } from '../bases/components/ProductionPanel';
import { BaseMapDialog } from '../bases/components/BaseMapDialog';
import { BaseOverview } from '../bases/components/BaseOverview';
import { FoundingDialog } from '../bases/components/FoundingDialog';
import { VisitorDialog } from '../bases/components/VisitorDialog';
import { prospectOf, townNear } from '../bases/utils/Prospect';
import { motionAt } from '../bases/utils/Motions';
import { roofLine } from '../bases/utils/Roofs';
import { groundLine } from '../bases/utils/Levels';
import { planKey, startedBuilds } from '../bases/utils/CatchUp';
import { brokenTiles, tileCellsAt } from '../bases/utils/Breaking';
import { isDefender } from '../bases/utils/Defenders';
import { footprintOf } from '../bases/utils/Construction';
import { awaitsClearing, brokenSite, builtSite, clearingSite, likeNearby, placingRefusal, placingSummary, plannedSite } from '../bases/utils/Sites';
import { claimedByOthers } from '../bases/utils/Overland';
import { layerOf, storedTile } from '../bases/utils/BaseTiles';
import { tileRecipe, materialChoice } from '../bases/data/TileRecipes';
import { CellType, Position } from '../room-editor/types/Room';
import { StationedFigure } from './components/DungeonView';
import type { Tracked } from '../gathering/utils/Tracking';
import { partyCamp } from '../items/utils/CampGear';
import { partyStealth, stealthAvoidance } from '../items/utils/StealthGear';
import { partyEscape } from '../items/utils/ExplorationGear';
import './GameMap.css';
import { toCopper } from '../trade/utils/Pricing';
import { PARTY_LIMITS } from '../party/types/Party';
import { seaWithinReach } from '../world/utils/ChunkGeneration';
import { stockOf } from '../live-world/utils/Livestock';
import { smithsStandIn } from '../trade/utils/Services';

interface GameMapProps {
    /**
     * Open the help panel. Owned by `App`, because F1 has to work on every screen; the
     * button for it is on the map's title bar, which is here.
     */
    onOpenHelp?: () => void;
    /** Begin on the title page (`TitlePage`), as the app does. Without it, on the game that goes on. */
    startAtTitle?: boolean;
}

/** Set once the title page has been left: a page loaded again in the same window is in the game at once. */
const TITLE_LEFT = 'adventures.title.left';

const titleWasLeft = (): boolean => {
    try {
        return Boolean(window.sessionStorage.getItem(TITLE_LEFT));
    } catch {
        return false;
    }
};

/** Before anybody has chosen a spell for the live world. */
const NO_SPELLS: Record<string, string> = {};

export const GameMap: React.FC<GameMapProps> = ({ onOpenHelp, startAtTitle = false }) => {
    const [atTitle, setAtTitle] = useState(() => startAtTitle && !titleWasLeft());
    const leaveTitle = () => {
        setAtTitle(false);
        try {
            window.sessionStorage.setItem(TITLE_LEFT, '1');
        } catch {
            /* Then the title page comes again after a reload, and that is all. */
        }
    };
    const {
        party, session, world, members, charactersById, availableCharacters, noteNewCharacter,
        items, templates, loading, error, startNewGame, saveSession, saveCharacter,
        recruitCompanion, discoverLocation, enterLocation, leaveLocation, startEncounter, roadFoes, setRoadFoes, liveRoad,
        partyDefeated, recoverFromDefeat, defeatRule, setDefeatRule, endRun,
        woundedMembers, takeDowntime, hireCompanion,
        reserveMembers, benchPartyMember, swapPartyMember,
        purse, setPurse, addCoin, cargo, commitTrade, restParty,
        recordBossPlaced, recordLocationCleared, clearedLocationIds, mintItem,
        recordCaptain, recordQuarterCleared, clearedQuarters,
        quests, dispositions, acceptQuest, completeQuest, abandonQuest,
        captured, escapeCaptivity, recordQuestDefeat, recordQuestDepth, refreshCollectedProgress,
        fastTravelDestinations, canFastTravel, fastTravelTo,
        essences, salvageItem, salvageKnowledge, forgeItem,
        archive, recordFragmentFound, claimable, claimSettlement, holderAt, lamp, holderNews,
        awards, openCamp, restAtCamp, campTerms,
        attemptSkill, recordConversation, recallPartyMember,
        games, switchGame, removeGame, renameCurrentGame, foundingGame, setFoundingGame,
        flushSession, forgetUnsaved, gamesChanged,
        finishPrologue,
        movePartyMember,
        conveyances, buyConveyance, gainConveyance,
        harvestNode,
        bases, foundBase, workBaseTile, clearingRouteHere, baseHere, moveBaseGoods, craftingStore, workBuildTile, takeDownBaseTile, setBuildingPurpose, restAtBase,
        stationAtBase, rejoinFromBase, stationedHere, stationedMembers, setStationRole,
        planBaseTile, plannedAt, cancelBasePlan, moveBasePlan, saveBlueprint, forgetBlueprint, stampBlueprintAt,
        gatherableAt, gatherAtBase, setBaseKeep, stairsLabelAt, takeBaseStairs, renameBase,
        siegeHere, brokenHere, repairBaseTile, waypointChoicesAt, travelByWaypoint, addCourierRoute, removeCourierRoute, basesByWaypoint,
        assignBaseVehicle, releaseBaseVehicle, tameNode, buyAnimal, penPartyAnimal, setPartyCrest, dealWithVisitor, deliverContract, newRunId,
        noteInLog, keptLog, keepLog
    } = useGameSession();

    /* The party's colours, for its banners (`utils/TerrainPictures.setCrest`): set as the map is drawn, so the first render is right. */
    setCrest(party?.crest);

    /**
     * Viewport size in tiles, reported by the map once it has measured its own space.
     *
     * Held here because the chunk generator needs the tile count (it decides which chunks
     * to build) while only the rendered grid knows how many tiles fit.
     */
    const [viewport, setViewport] = useState({
        cols: OVERWORLD_VIEW_WIDTH,
        rows: OVERWORLD_VIEW_HEIGHT
    });

    /**
     * The node the Actions card is portalled into — the lower-left corner of the HUD.
     *
     * Up here with the other view state rather than beside the sidebar that renders it,
     * because everything between is conditional and a hook cannot be: this file returns
     * early several times before the layout, and a `useState` after one of those is called
     * on some renders and not others.
     *
     * State rather than a ref, because the child has to re-render once the node exists. A
     * ref assignment tells React nothing, so the card would be drawn a commit late or — on
     * a first mount with nothing else changing — not at all.
     */
    const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

    const handleViewportChange = useCallback((cols: number, rows: number) => {
        setViewport(previous =>
            previous.cols === cols && previous.rows === rows ? previous : { cols, rows }
        );
    }, []);

    /** The member whose full sheet is open, if any. Held by id so it tracks edits. */
    const [openMemberId, setOpenMemberId] = useState<string | null>(null);

    /**
     * Whose character is acting on the map, as `PlayView.onActorChange` reports it — null on the
     * overworld, where the party's leader is the one walking.
     */
    const actingId = useRef<string | null>(null);
    /* Only the leader is seen in the live world: work is told under their name (`bases/utils/Work.workedBy`). */
    const seenWorker = (): string | undefined => (live && actingId.current ? charactersById.get(actingId.current)?.name : undefined);
    const onActorChange = useCallback((characterId: string | null) => { actingId.current = characterId; }, []);
    const leaderId = useRef<string | null>(null);
    leaderId.current = members[0]?.id ?? null;

    /*
     * `Tab` or `I` opens the acting character's sheet; `I` closes it again. Tab only opens:
     * inside the open sheet it goes back to moving between its controls, which is what a
     * keyboard user needs it for there. Not while somebody is typing, not with a modifier held,
     * and not over another dialog — the town map, the settings, a conversation — whose keys
     * these are not to take.
     */
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const key = event.key.toLowerCase();
            if (key !== 'tab' && key !== 'i') return;
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            if (isTypingTarget(event.target)) return;
            const sheetOpen = document.querySelector('.member-sheet') !== null;
            if (!sheetOpen && document.querySelector('[role="dialog"], .town-map-dialog')) return;
            if (sheetOpen && key === 'tab') return;

            const who = actingId.current ?? leaderId.current;
            if (!who && !sheetOpen) return;
            event.preventDefault();
            setOpenMemberId(open => (open ? null : who));
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    /** Whether the list of saves is open. See `party/utils/Games.ts` — a party is a save. */
    const [gamesOpen, setGamesOpen] = useState(false);
    /** The settings, opened from the Games menu. See `SettingsDialog`. */
    const [settingsOpen, setSettingsOpen] = useState(false);
    /** The hall of fame, opened from the Games menu. See `HallOfFame`. */
    const [hallOpen, setHallOpen] = useState(false);
    /** The whole-town map, over the play area. Towns only — see `TownMapDialog`. */
    const [townMapOpen, setTownMapOpen] = useState(false);
    /* Who is marked on it when it opens: on the flat map nobody can be led, and is shown instead. */
    const [townMapMark, setTownMapMark] = useState<string | null>(null);
    /* The base's store, opened at its chest — see `bases/components/BaseStoragePanel`. */
    const [storeOpen, setStoreOpen] = useState(false);
    /* The build screen, and the tile chosen there while the map is in building. */
    const [buildOpen, setBuildOpen] = useState(false);
    /*
     * Who stays and who goes on at a base (`bases/components/PeoplePanel`): all of them from the
     * People button, or one stationed member, walked up to (the id).
     */
    const [peopleOpen, setPeopleOpen] = useState<{ only: string | null } | null>(null);
    /* The base's production screen — see `bases/components/ProductionPanel`. */
    const [productionOpen, setProductionOpen] = useState(false);
    /* The whole base, layer by layer — see `bases/components/BaseMapDialog`. At a base only. */
    const [baseMapOpen, setBaseMapOpen] = useState(false);
    /* Everywhere else, the minimap in large (`BigMap`). */
    const [bigMapOpen, setBigMapOpen] = useState(false);
    /* The whole world the party knows, from anywhere (`WorldMapDialog`). */
    const [worldMapOpen, setWorldMapOpen] = useState(false);
    /* Every base, from anywhere — see `bases/components/BaseOverview`. */
    const [overviewOpen, setOverviewOpen] = useState(false);
    /* The visitor at the base the party speaks to (`bases/components/VisitorDialog`), and the question before a base is founded. */
    const [speakingTo, setSpeakingTo] = useState<string | null>(null);
    const [foundingAsked, setFoundingAsked] = useState(false);
    /* A base marked on the overland minimap, from the overview. */
    const [beacon, setBeacon] = useState<{ at: { x: number; y: number }; label: string; baseId: string } | null>(null);
    /* Gone once the party is there. */
    useEffect(() => {
        if (beacon && session?.currentLocationId === beacon.baseId) setBeacon(null);
    }, [beacon, session?.currentLocationId]);
    /*
     * What a click on the map does while it is set: build a tile, take one down, plan a ghost, or
     * stamp a template (`blueprintId`) — see `bases/utils/Blueprints.ts`.
     */
    const [placing, setPlacing] = useState<{
        mode: 'build' | 'remove' | 'plan' | 'stamp'; recipeId: string; choiceId: string; name: string; blueprintId?: string
    } | null>(null);
    /* What the last clear at a base gave, until the live world has said it over whoever did it. */
    const lastFound = useRef<string | null>(null);

    /*
     * `M` opens the town map, and closes it again — in a town only (`townMapHere` is set where
     * that is known, further down, past the early returns a hook may not follow). Not while
     * somebody is typing into a field, not with a modifier held, so it never takes a browser
     * shortcut or a letter of a character's name, and not while another dialog is open.
     */
    const townMapHere = useRef(false);
    /* And at a base, the base map — set beside `townMapHere`. */
    const baseMapHere = useRef(false);
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'm' && event.key !== 'M') return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const target = event.target as HTMLElement | null;
            if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            /* With Shift the map of the whole world, wherever the party is; and away with it by either. */
            if (document.querySelector('.world-map')) {
                event.preventDefault();
                setWorldMapOpen(false);
                return;
            }
            if (event.shiftKey) {
                if (document.querySelector('.modal-overlay, [role="dialog"]')) return;
                event.preventDefault();
                setWorldMapOpen(true);
                return;
            }
            /* The same key puts the big map away again. */
            if (document.querySelector('.big-map')) {
                event.preventDefault();
                setBigMapOpen(false);
                return;
            }
            /* Not over another dialog (the Production screen, a conversation): the map would open behind it. */
            if (document.querySelector('.modal-overlay, [role="dialog"]:not(.town-map-dialog)')) return;
            if (baseMapHere.current) {
                event.preventDefault();
                setBaseMapOpen(open => !open);
                return;
            }
            event.preventDefault();
            if (townMapHere.current) setTownMapOpen(open => !open);
            else setBigMapOpen(open => !open);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    /** What N does: set where the camp's button is made. */
    const campHere = useRef<(() => void) | null>(null);
    useCampKey(campHere);

    /**
     * Whether the minimap is drawn. Remembered, because it is a preference about how the
     * game is shown rather than anything to do with the run — see `useRemembered`.
     */
    const [miniMapShown, setMiniMapShown] = useRemembered<boolean>('adventures.minimap.shown', true);
    /** The movement-range rings. Off by default — a setting, in `SettingsDialog`. */
    const [rangeShown, setRangeShown] = useRemembered<boolean>('adventures.range.shown', false);
    /** How fast the enemy's turns play out — a setting, in `SettingsDialog`. */
    const [enemyPace, setEnemyPace] = useRemembered<EnemyPace>('adventures.combat.pace', 'normal');
    /*
     * The resource marked on the overworld minimap — picked under it, or from a recipe's
     * *Gathered* badge while on the road. Remembered like the minimap itself: a player hunting
     * iron for a week of game days should not have to pick it again after a reload.
     */
    const [trackedResource, setTrackedResource] = useRemembered<Tracked | null>('adventures.minimap.tracked', null);
    /** Light or dark — a setting, in `SettingsDialog`; put on the page by `useTheme`. */
    const [theme, setTheme] = useTheme();

    /*
     * The log, lifted out of the map view so the Log card can show it. It is written from more than
     * one place — the map, the run, the road — and put in one order here. See `usePlayLog`.
     */
    const playLog = usePlayLog({ partyId: party?.id ?? null, kept: keptLog, awards, newRunId, keep: keepLog });

    /** Whether the map view has a fight on — the member sheet asks. See `PlayView.onCombatChange`. */
    const [inCombat, setInCombat] = useState(false);

    /* A tile walked on the overworld: a point of focus back for everybody standing. */
    const regainFocusOnStep = useCallback(() => {
        members.forEach(member => {
            const regained = focusAfterStep(member);
            if (regained !== null) saveCharacter({ ...member, focus: regained });
        });
    }, [members, saveCharacter]);

    /* ---- The live world: three dimensions, no turns (`features/live-world`) ---- */
    const { live, able: liveAble, settings: liveSettings, setSettings: setLiveSettings } = useLiveWorld();
    const beset = useBeset(live);
    /* Somebody of the party looks into the mirror, on the one stage there is: the world around them waits, and is set up again after it. */
    const [atMirror, setAtMirror] = useState(false);
    useEffect(() => { liveRoad.current = live; }, [live, liveRoad]);
    const [chosenSpells, setChosenSpells] = useRemembered<Record<string, string>>('adventures.live.spells', NO_SPELLS);
    const chooseSpell = useCallback((characterId: string, spellId: string) => {
        setChosenSpells({ ...chosenSpells, [characterId]: spellId });
    }, [chosenSpells, setChosenSpells]);
    /*
     * Spells on the road, without making camp: the live country casts them for whoever is led there
     * (`LiveLand.castRef`), and tells who that is. The Actions card offers theirs (`RoadSpells`).
     */
    const roadCast = useRef<((spell: Spell) => string | null) | null>(null);
    const [roadLed, setRoadLed] = useState<string | null>(null);
    const sayOnRoad = noteInLog;
    /** Somebody who lay in wait on the road is down: the spoils, and word of it. */
    const defeatOnRoad = useCallback((foe: Character, victor: Character | null) => {
        const taker = members.find(one => one.id === victor?.id) ?? members[0];
        sayOnRoad(`${foe.name} is down.`, 'success');
        if (taker && session) {
            const spoils = spoilsOf({ seed: session.seed, key: foe.id, fallen: foe, victor: taker, beside: members, items, worth: packWorth(roadFoes.length) });
            spoils.made.forEach(mintItem);
            [spoils.victor, ...spoils.beside].forEach(one => void saveCharacter(one));
            if (spoils.packed) refreshCollectedProgress();
            if (spoils.copper > 0) addCoin(spoils.copper);
            announceGains(spoils.gains, { over: foe.id });
            spoils.lines.forEach(line => sayOnRoad(line, 'success'));
        }
        recordQuestDefeat({ raceId: foe.race?.id, locationId: null, id: foe.id });
        if (roadFoes.every(one => one.currentHealth <= 0)) {
            sayOnRoad(overworld.landAt(overworld.partyPosition).tile.biome === Biome.Ocean ? 'The deck is clear.' : 'The road is clear.', 'success');
            /* Left lying a moment, so they fall rather than vanish. */
            window.setTimeout(() => setRoadFoes(all => all.filter(one => one.currentHealth > 0)), 9000);
        }
    }, [members, session, items, roadFoes, setRoadFoes, saveCharacter, refreshCollectedProgress, addCoin, mintItem, recordQuestDefeat, sayOnRoad]);
    const saveOnRoad = useCallback((character: Character) => {
        if (character.controlType !== 'monster') void saveCharacter(character);
    }, [saveCharacter]);
    useEffect(() => {
        if (roadFoes.length > 0) {
            const who = [...new Set(roadFoes.map(one => one.name))].join(', ');
            const atSea = overworld.landAt(overworld.partyPosition).tile.biome === Biome.Ocean;
            sayOnRoad(atSea ? `Over the rail: ${who}! E lets go of the wheel.` : `On the road: ${who}!`, 'danger');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- said once as they appear
    }, [roadFoes.length > 0]);

    const overworld = useOverworld({
        world,
        session,
        onSessionChange: saveSession,
        onDiscover: discoverLocation,
        onEncounter: startEncounter,
        viewWidth: viewport.cols,
        viewHeight: viewport.rows,
        followerCount: Math.max(0, members.length - 1),
        /* Boats and mounts belong to the party, not to anybody in it. */
        conveyances: party?.conveyances,
        /* Focus comes back a point a tile, as it does a step in a location. */
        onStep: regainFocusOnStep,
        /* The party's own bases, shown on the overland as places — see `features/bases`. */
        bases
    });
    /* What the map has around the tile where the party is: the live world shows it beyond a town's last houses. */
    const { landAt: landHere, partyPosition: placeHere } = overworld;
    const countryHere = useMemo(
        () => (live ? countryAround(placeHere, at => landHere(at).tile.biome) : undefined),
        [live, placeHere, landHere]
    );

    /* What people here talk about today, and what they answer when they are asked. */
    const townTalk = useTownTalk({
        session, templates, bases, weather: overworld.weather.id,
        biome: overworld.currentTile?.biome ?? Biome.Grassland, locationsInBounds: overworld.locationsInBounds
    });

    /* The way to somebody or something in this town, picked on its map or its notice board. */
    const townWay = useTownWay({
        locationId: session?.currentLocationId ?? null, mapId: session?.currentMapInstanceId ?? null, maps: session?.mapInstances ?? []
    });

    /* What to do next, which way it is, and the light that leads there. */
    const next = useGoal({ world, session, templates, live: live && !partyDefeated, errand: townWay });
    const [wantedCard, setWantedCard] = useState<{ id: string; at: number } | null>(null);

    /* A run that is over lets go of the mouse for good: the next page has buttons (`Stage.endRun`). */
    const runIsOver = party === null || foundingGame || session?.ended === true || partyDefeated;
    useEffect(() => { if (runIsOver) stageOver(); }, [runIsOver]);

    /* Games out to a file, and back in from one (`features/backup`). */
    const backup = useBackup({ currentPartyId: party?.id ?? null, flushSession, forgetUnsaved, gamesChanged });
    const openBackup = () => { setGamesOpen(false); setSettingsOpen(false); backup.open(); };
    const openGame = (partyId: string) => { setGamesOpen(false); leaveTitle(); switchGame(partyId); };

    /** The list of games. Another one opened is another game on the screen, so the list goes. */
    const gamesList = gamesOpen && (
        <GamesPanel
            games={games}
            currentPartyId={party?.id ?? null}
            onSwitch={openGame}
            onExport={backup.saveGame}
            onOpenBackup={openBackup}
            exported={backup.note?.text}
            onDelete={removeGame}
            onRename={renameCurrentGame}
            onNew={() => { setGamesOpen(false); leaveTitle(); setFoundingGame(true); }}
            onClose={() => setGamesOpen(false)}
        />
    );

    /** The settings: with what belongs to a game while there is one on the screen. */
    const settingsDialog = (inGame: boolean) => (
        <SettingsDialog
            isOpen={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            encountersOn={inGame && session ? overworld.encountersOn : undefined}
            onToggleEncounters={overworld.toggleEncounters}
            defeatRule={inGame && session ? defeatRule : undefined}
            onDefeatRule={setDefeatRule}
            showRange={rangeShown}
            onShowRange={setRangeShown}
            enemyPace={enemyPace}
            onEnemyPace={setEnemyPace}
            theme={theme}
            onTheme={setTheme}
            live={liveAble ? liveSettings : undefined}
            onLive={setLiveSettings}
            onOpenBackup={openBackup}
        />
    );
    const backupDialog = <BackupDialog flow={backup} games={games} onOpenGame={openGame} />;

    /* Asked once for a town: four hundred tiles of country are looked at. */
    const inTown = session?.currentLocation?.kind === 'city' ? session.worldPosition : null;
    const nearSea = useMemo(
        () => inTown !== null && world !== null && seaWithinReach(inTown, world.seed),
        [inTown?.x, inTown?.y, world?.seed] // eslint-disable-line react-hooks/exhaustive-deps
    );

    /* What the base keeps, for the eye: new only as the base or what the party owns is. */
    const stockHere = useMemo(
        () => (live && baseHere ? stockOf(baseHere, conveyances) : undefined),
        [live, baseHere, conveyances]
    );
    const storeHere = useMemo(() => (baseHere ? capacityOf(baseHere, items, charactersById) : null), [baseHere, items, charactersById]);

    /** Games that go on: the one that was played last comes first. */
    const goingOn = games.filter(game => game.session?.ended !== true);

    if (atTitle) {
        /* The list of games is read a moment after the game itself: until then nobody knows what there is to go on with. */
        if (loading || (party !== null && games.length === 0)) {
            return <TitleGround><div className="title-words"><h1>Adventures</h1><p role="status">One moment…</p></div></TitleGround>;
        }
        const current = goingOn.find(game => game.party.id === party?.id) ?? goingOn[0] ?? null;
        return (
            <>
                {error && <div className="game-error" role="alert">{error}</div>}
                <TitlePage
                    game={current}
                    onContinue={() => { leaveTitle(); if (current && current.party.id !== party?.id) switchGame(current.party.id); }}
                    onNewGame={() => { leaveTitle(); setFoundingGame(true); }}
                    onOpenGames={games.length > 0 ? () => setGamesOpen(true) : undefined}
                    onOpenHallOfFame={games.length > 0 ? () => setHallOpen(true) : undefined}
                    onOpenSettings={() => setSettingsOpen(true)}
                    onOpenBackup={openBackup}
                    onOpenHelp={onOpenHelp}
                />
                {hallOpen && <HallOfFame onClose={() => setHallOpen(false)} />}
                {gamesList}
                {settingsDialog(false)}
                {backupDialog}
            </>
        );
    }

    if (loading) {
        return (
            <div className="game-container">
                <div className="game-status">Loading your journey…</div>
            </div>
        );
    }

    /*
     * The new-game screen, either because there is nothing to resume or because the
     * player asked for it.
     *
     * It used to appear only when there was no party at all, which is why there was no
     * way to begin a second journey without deleting the first. With saves being a
     * list, *begin another one* is intent rather than a consequence of empty storage.
     */
    /*
     * Help, on the title bar's right-hand end. It was a round button floating in the corner
     * of the window, which sat over whatever happened to be drawn there.
     */
    const helpButton = onOpenHelp && (
        <button
            type="button"
            className="hud-button app-help-button"
            title="Help (F1)"
            aria-label="Help"
            onClick={onOpenHelp}
        >
            ?
        </button>
    );

    if (party === null || foundingGame) {
        /* A run that has ended is nothing to go back to: behind it is only the hall of fame. */
        const back = party !== null && !session?.ended ? () => setFoundingGame(false) : null;
        const toTitle = () => { setFoundingGame(false); setAtTitle(true); };
        return (
            <TitleGround className="title-page--choosing">
                <div className="title-choosing">
                    {error && <div className="game-error" role="alert">{error}</div>}

                    <div className="game-founding-bar">
                        <Button variant="secondary" size="small" onClick={back ?? toTitle}>
                            {back ? `Back to ${party?.name}` : 'Back to the title page'}
                        </Button>
                        {helpButton}
                    </div>

                    <NewGameSetup
                        characters={availableCharacters}
                        onBegin={startNewGame}
                        defeatRule={defeatRule}
                        onCharacterCreated={noteNewCharacter}
                        onBack={startAtTitle ? back ?? toTitle : undefined}
                    />
                </div>
            </TitleGround>
        );
    }

    /*
     * A run that has ended opens on the hall of fame, and only there.
     *
     * The party in it is down and will not get up, so the map would be a picture of the end
     * with nothing on it to do. The way on is a new game — or another save, when there is one
     * still going.
     */
    if (session?.ended) {
        return (
            <div className="game-container">
                {error && <div className="game-error" role="alert">{error}</div>}

                {/* One at a time: the hall is drawn over everything, the games list included. */}
                {!gamesOpen && (
                    <HallOfFame
                        latestId={party.id}
                        onNewGame={() => setFoundingGame(true)}
                        onOpenGames={goingOn.length > 0 ? () => setGamesOpen(true) : undefined}
                    />
                )}

                {gamesList}
                {backupDialog}
            </div>
        );
    }

    const onOverworld = session !== null && isOnOverworld(session);
    const inCity = session?.currentLocation?.kind === 'city';

    /* Whether there is sky overhead, and whether it is a town's night. See the date label. */
    const mapHere = session && !onOverworld ? getCurrentMap(session) : null;
    /*
     * The season's look on a base's surface (`utils/TerrainPictures.setSeasonLook`): the day's
     * season and the base's land, while the party stands on its surface, and nothing anywhere
     * else, where tiles draw as they always did. In the live world a town as well: it stands in
     * the snow, and its small map showed green lawns.
     */
    setSeasonLook(session && mapHere && (session.currentLocation?.kind === 'base' || (live && session.currentLocation?.kind === 'city')) && mapHere.level === 0
        ? { season: seasonForDay(session.dayNumber), biome: bases.find(one => one.id === session.currentLocation?.id)?.biome ?? '' }
        : null);
    /* Whether snow lies where the party is, for the live world. */
    const snowyHere = session !== null
        && ((session.currentLocation?.kind === 'base' && isWintry()) || snowLies(seasonForDay(session.dayNumber), overworld.landAt(overworld.partyPosition).tile.biome, weatherWord(overworld.weather.id)));
    const townStreet = inCity && mapHere !== null && !isUnderground(mapHere);
    /* A base's surface is under the sky too, with the town's day and night (`Light.TOWN_WATCH`). */
    const baseYard = session?.currentLocation?.kind === 'base' && mapHere !== null && !isUnderground(mapHere);
    const underSky = onOverworld || townStreet || baseYard;
    const nightInTown = (townStreet || baseYard) && isNightInTown(session?.townClock);
    townMapHere.current = townStreet;
    baseMapHere.current = Boolean(baseHere);
    /*
     * Visitors waiting at the base, standing in from the way out along the road
     * (`bases/utils/Visitors.visitorSpots`), each in a likeness of their own.
     */
    const visitorFigures = ((): Array<[string, StationedFigure]> => {
        const waiting = baseHere?.visitors ?? [];
        if (!baseHere || waiting.length === 0) return [];
        /* Off the tiles anybody on the map stands on. */
        const spots = visitorSpots(baseHere, waiting.length, new Set([
            ...(mapHere?.entities ?? []).map(one => one.position), ...stationedHere.flatMap(one => (one.at ? [one.at] : []))
        ].map(at => `${at.x},${at.y}`)));
        return waiting.flatMap((visitor, index): Array<[string, StationedFigure]> => {
            const at = spots[index];
            if (!at) return [];
            /* A recruit is seen as who would join (`bases/utils/Recruits.ts`); anybody else in a likeness of their own. */
            const character = visitor.kind === 'recruit'
                ? recruitFor(baseHere, visitor.id) : createCompanion(createRng(baseHere.seed).derive(visitor.id), 1);
            const name = visitor.kind === 'envoy' && visitor.faction
                ? `Envoy of the ${visitor.faction.charAt(0).toUpperCase()}${visitor.faction.slice(1)}`
                : VISITOR_NAMES[visitor.kind];
            /* Short on the Speak button: the full name squeezed the bar (the Phase 4 playtest). */
            const speakAs = `the ${{ trader: 'trader', specialist: 'merchant', envoy: 'envoy', wanderer: 'wanderer', recruit: 'recruit' }[visitor.kind]}`;
            return [[`${at.x},${at.y}`, { characterId: visitor.id, name, title: 'visiting', speakAs, character: { ...character, id: visitor.id, name } }]];
        });
    })();

    /**
     * Who holds the ground the party is standing on.
     *
     * Inside a location the answer was settled when its map was built, so the stored
     * snapshot is authoritative — recomputing could disagree if territory has since changed
     * hands. Out on the road it is derived from the region, like everything else (ADR-010).
     */
    const holderHere: FactionId =
        (session?.currentLocation?.factionId as FactionId | undefined)
        ?? (world ? baseFactionAt(world.seed, overworld.partyPosition) : FactionId.Crown);

    /**
     * Local prices, wherever the party is standing.
     *
     * The same context feeds the Market card and every shopkeeper in the town, so the
     * spread the panel quotes is the spread the trader actually deals at — a card that
     * advertised one price while the stall charged another would be worse than no card.
     */
    const pricing = {
        biome: overworld.currentTile?.biome ?? Biome.Grassland,
        faction: holderHere,
        standings: session?.standings ?? {}
    };

    /**
     * Everything a conversation in a town needs.
     *
     * Rebuilt each render rather than memoised: every field it reads is already derived
     * state, and the one expensive thing downstream (a shop's stock) is seeded, so
     * recomputing it produces the identical shelf.
     */

    /*
     * Whether this settlement has a guildhall, in any of its quarters. Without one the host
     * keeps word of who is looking for work — see `GuildPanel.hireOnly`. False rather than
     * absent once known, which is what tells the conversation to offer it.
     */
    const tradesHere = session && inCity
        ? new Set(session.mapInstances
            .filter(map => map.locationId === session.currentLocationId)
            .flatMap(map => findPlacements(map, templates))
            .map(marker => String(marker.properties?.role ?? '')))
        : undefined;
    const guildhallHere = tradesHere?.has('guildmaster');

    const townContext = session ? {
        guildhallHere,
        standsInForSmith: tradesHere ? smithsStandIn(tradesHere) : null,
        talk: townTalk.talk,
        isHere: townTalk.isHere,
        members,
        items,
        purse,
        setPurse,
        cargo,
        commitTrade,
        onCharacterChange: saveCharacter,
        restParty,
        pricing,
        day: session.dayNumber,
        difficulty: session.currentLocation?.difficulty ?? 1,
        /* Boats and mounts hang off the party, so the stable reads and writes them there. */
        conveyances,
        shore: session.currentLocation?.shore,
        nearSea,
        buyConveyance,
        /* Farm animals from a drover or a shepherd (`bases/data/Animals.ts`). */
        buyAnimal,
        /* Work is offered, taken and settled across a table. */
        locationId: session.currentLocationId,
        quests,
        acceptQuest,
        completeQuest,
        recordConversation,
        /*
         * The guild’s and the smith’s own business, handed over whole.
         *
         * Assembled here because this is where the party, the roster and the purse all
         * already are, and passed as the panels’ own props because that is what they
         * are — the two tabs that used to render them are gone.
         */
        guild: party && !partyDefeated && session.currentLocation ? {
            locationSeed: session.currentLocation.seed,
            locationName: session.currentLocation.name,
            day: session.dayNumber,
            party,
            members,
            wounded: woundedMembers,
            reserve: reserveMembers,
            onDowntime: takeDowntime,
            onHire: hireCompanion,
            hired: session.hiredOffers ?? [],
            onBench: benchPartyMember,
            onSwap: swapPartyMember,
            onRecall: recallPartyMember
        } : undefined,
        crafting: {
            members,
            items,
            essences,
            onSalvage: salvageItem,
            onForge: forgeItem,
            knowledge: salvageKnowledge
        }
    } : undefined;

    /**
     * Which part of the current location the party is standing in, if it has parts.
     *
     * A settlement is several maps since Step 8 of the town plan, and the quarter's name lives
     * on the `MapInstance` — `Bleakmoor, the North Quarter`. The *location* keeps the plain
     * name, which is what every list of places should show; the instance name is what answers
     * "whereabouts", and nothing was asking it.
     *
     * Null when the two agree, which is every settlement small enough to be one map and every
     * dungeon entrance floor. There is no quarter to name then, and "You are here — Millbrook"
     * says less than "You are here".
     */
    /* The floors of this dungeon that they know, to go to at once (`utils/FloorTravel.ts`). */
    const floorsHere = (close: () => void) => (
        <FloorsKnown
            floors={knownFloors(session)}
            refusal={partyDefeated ? 'Nobody is on their feet.' : beset || session?.turnState ? 'Not while somebody is after you.' : null}
            onGo={id => {
                const there = session && travelToFloor(session, id, templates);
                if (!there) return;
                void saveSession(there, session);
                close();
                goOn();
            }}
        />
    );
    const quarterHere = (() => {
        const here = session ? getCurrentMap(session) : null;
        const place = session?.currentLocation?.name;
        if (!here || !place || here.name === place) return null;

        // `Bleakmoor, the North Quarter` reads better in a list as just the quarter.
        return here.name.startsWith(`${place}, `)
            ? here.name.slice(place.length + 2)
            : here.name;
    })();

    const openMember = members.find(member => member.id === openMemberId) ?? null;

    /**
     * Whose face the end of the run is shown with — the founder, see `founderOf` — and its tally:
     * everybody, stationed at a base too, as the hall of fame's entry counts them (`endRun`).
     */
    const everybody = [...members, ...reserveMembers, ...stationedMembers];
    const gameOverHero = founderOf(everybody);

    /** Members named in the marching order that storage could not produce. */
    const lostMembers = party.marchingOrder.length - members.length;

    /**
     * Which cards the panel menu offers, in the order they matter. See `PanelMenu`.
     *
     * Availability is contextual rather than everything-always-on: a guild is a building in
     * a town, and setting off down a road is something you do from the road.
     */
    const contextTabs: ContextTab[] = [];


    if (session) {
        contextTabs.push({
            id: 'work',
            label: 'Work',
            /*
             * Counted on what is *in hand* rather than on what is offered.
             *
             * Nothing is offered here any more — work is taken in conversation — so a
             * badge counting offers would have sat at zero forever. What a player wants
             * to see at a glance is how much they have promised.
             */
            count: quests.filter(quest => quest.status === 'active').length,
            render: () => (
                <QuestPanel
                    quests={quests}
                    dispositions={dispositions}
                    currentLocationId={session.currentLocationId}
                    onAbandon={abandonQuest}
                    standing={next.standing}
                    wayTo={next.wayTo}
                    lead={next.lead}
                    onAttempt={attemptSkill}
                />
            )
        });
    }

    /*
     * There is no Guild tab and no Forge tab.
     *
     * Both were sidebar panels available from anywhere in the world, including the
     * middle of a field — so the guild was a screen rather than a building and the
     * guildmaster standing in front of you had nothing to do with it. They are in the
     * conversation with the person who runs them now; see `townContext` below, which is
     * where their props are assembled.
     */

    if (session && world) {
        contextTabs.push({
            id: 'archive',
            label: 'Archive',
            count: archive.length,
            render: () => <ArchivePanel archive={archive} lamp={lamp} />
        });


        contextTabs.push({
            id: 'market',
            label: 'Market',
            render: () => (
                <MarketPanel
                    biome={pricing.biome}
                    faction={holderHere}
                    standings={pricing.standings}
                    placeName={session.currentLocation?.name ?? world.name}
                    cargo={cargo}
                    conveyances={conveyances}
                    // Where the goods can actually change hands: a market trader or a
                    // warehouse factor, and both of those are inside a town.
                    dealerHere={inCity}
                />
            )
        });

        contextTabs.push({
            id: 'factions',
            label: 'Powers',
            render: () => (
                <FactionPanel
                    standings={session.standings ?? {}}
                    here={holderHere}
                    placeName={session.currentLocation?.name}
                    claimable={claimable}
                    onClaim={claimSettlement}
                    changedHands={Boolean(
                        session.currentLocation &&
                        (world.territoryOverrides ?? {})[session.currentLocation.id]
                    )}
                />
            )
        });

        /*
         * Camping is not a card any more: it is the ⛺ action at the foot of the map on the road
         * (`campAction`, below), which opens a camp's own map — and what the party can do for
         * each other there is that map's Try row.
         */

        contextTabs.push({
            id: 'travel',
            label: 'Travel',
            count: fastTravelDestinations.length,
            render: close => (<>
                {floorsHere(close)}
                <FastTravelPanel
                    destinations={fastTravelDestinations}
                    start={world?.origin}
                    enabled={canFastTravel}
                    onTravel={location => { fastTravelTo(location); close(); goOn(); }}
                    hereLabel={quarterHere}
                    cleared={clearedLocationIds}
                />
            </>)
        });

    }

    /*
     * The whole roster, as a card.
     *
     * The map's portraits say who is in the party and how they are; this says everything
     * the old left-hand column did that a portrait cannot — the marching order with its
     * arrows, what the party is travelling by, and whether there is room for another.
     */
    contextTabs.push({
        id: 'party',
        label: 'Party',
        render: () => (
            <PartyPanel
                members={members}
                items={items}
                onOpenMember={member => setOpenMemberId(member.id)}
                conveyances={conveyances}
                lostMembers={lostMembers}
                onMove={movePartyMember}
                purse={purse}
            />
        )
    });

    /*
     * The title bar's two ends, handed to whichever view is drawn — each has its own
     * header, and the header is the title bar.
     */
    const titleStart = (
        <GamesMenu
            gameName={party.name}
            onOpenGames={() => setGamesOpen(true)}
            onNewGame={() => setFoundingGame(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHallOfFame={() => setHallOpen(true)}
        />
    );

    const titleEnd = (
        <>
            {/* The whole world, wherever the party is: also where it cannot set out from, to look. */}
            {world && session && (
                <button
                    type="button"
                    className={`hud-button world-map-toggle ${worldMapOpen ? 'active' : ''}`}
                    aria-pressed={worldMapOpen}
                    aria-label="Show the world map"
                    title="World map: every town, ruin and base you know, and the way there (Shift M)"
                    onClick={() => setWorldMapOpen(true)}
                >
                    🌍
                </button>
            )}
            {/*
              * The whole town on one map, every quarter of it. In a town only: a dungeon is
              * found out by walking it, and a map of every floor would undo its fog.
              */}
            {/* Every base the party has, from anywhere, once it has one. */}
            {bases.length > 0 && (
                <button
                    type="button"
                    className={`hud-button bases-toggle ${overviewOpen ? 'active' : ''}`}
                    aria-pressed={overviewOpen}
                    aria-label="Show your bases"
                    title="Your bases: what each needs, holds and makes, and who is where"
                    onClick={() => setOverviewOpen(true)}
                >
                    🏰
                </button>
            )}
            {/* The whole base, layer by layer: at a base only. */}
            {baseHere && (
                <button
                    type="button"
                    className={`hud-button base-map-toggle ${baseMapOpen ? 'active' : ''}`}
                    aria-pressed={baseMapOpen}
                    aria-label="Show the base map"
                    title="Base map: the whole base, every layer, and what is where (M)"
                    onClick={() => setBaseMapOpen(true)}
                >
                    🧭
                </button>
            )}
            {townStreet && (
                <button
                    type="button"
                    className={`hud-button town-map-toggle ${townMapOpen ? 'active' : ''}`}
                    aria-pressed={townMapOpen}
                    aria-label="Show the town map"
                    title="Town map: the whole town, every quarter, and who is in it (M)"
                    onClick={() => setTownMapOpen(true)}
                >
                    🏘
                </button>
            )}
            <button
                type="button"
                className={`hud-button minimap-toggle ${miniMapShown ? 'active' : ''}`}
                aria-pressed={miniMapShown}
                aria-label={miniMapShown ? 'Hide the minimap' : 'Show the minimap'}
                title={miniMapShown ? 'Hide the minimap' : 'Show the minimap'}
                onClick={() => setMiniMapShown(!miniMapShown)}
            >
                🗺
            </button>
            {helpButton}
        </>
    );

    /** The layer over the map. See `MapHud` for what goes in which corner, and why. */
    const renderHud: MapHudRenderer = ({ minimap, readout }) => (
        <MapHud
            topLeft={
                <>
                    {/*
                      * The date, where it is visible from everywhere. Derived from
                      * `dayNumber` on every render, so it cannot go stale — see
                      * `Calendar.ts`. The class is the one the playtest reads.
                      */}
                    {/*
                      * And the season, the weather and the hour, on the one label.
                      *
                      * The weather was a second chip in the overworld's title bar reading
                      * *Autumn · Clear* beside this one reading *Autumn*; asked to be one.
                      * Under a sky only — on the road and in a town — since a dungeon has
                      * none, and *Night* only in a town, the one place that has it.
                      */}
                    {session && (
                        <p className="party-date hud-date" title={`Day ${Math.floor(session.dayNumber) + 1} of this run`}>
                            {formatDate(session.dayNumber)}
                            <span
                                className="party-season"
                                /*
                                  * What the season does and what the weather does, said where
                                  * they are named — the charter asks that neither need a wiki.
                                  */
                                title={[
                                    seasonEffect(seasonForDay(session.dayNumber)).description,
                                    underSky ? overworld.weather.description : null
                                ].filter(Boolean).join(' ')}
                            >
                                {underSky ? overworld.conditions : seasonForDay(session.dayNumber)}
                                {nightInTown ? ' · Night' : ''}
                            </span>
                        </p>
                    )}

                    {next.goal && !partyDefeated && (
                        <GoalLine text={next.goal.text} way={next.way} onOpen={() => setWantedCard({ id: 'work', at: Date.now() })} />
                    )}

                    {lostMembers > 0 && (
                        <p className="party-lost hud-alert" role="alert">
                            {lostMembers} member(s) of this party could not be read from storage.
                            Try <strong>Games &rarr; Switch games…</strong>
                        </p>
                    )}

                    <PartyStrip
                        members={members}
                        items={items}
                        onOpenMember={member => setOpenMemberId(member.id)}
                        onMove={movePartyMember}
                    />
                </>
            }
            topRight={<PanelMenu tabs={contextTabs} wanted={wantedCard} />}
            bottomLeft={<LogCard lines={playLog.full} />}
            minimap={!miniMapShown ? null : townStreet ? (
                /*
                 * In a town the minimap is a way into the whole-town map: the corner shows
                 * the quarter, and a click shows every quarter. The 🏘 button and `M` do the
                 * same; this is where a player reaching for *more map* actually clicks.
                 */
                <div
                    className="minimap-opens-town"
                    role="button"
                    tabIndex={0}
                    aria-label="Open the town map"
                    title="Town map: the whole town, every quarter (M)"
                    onClick={() => setTownMapOpen(true)}
                    onKeyDown={event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        setTownMapOpen(true);
                    }}
                >
                    {minimap}
                </div>
            ) : baseHere ? (
                /* At a base, the minimap opens the base map, as a town's opens the town map. */
                <div
                    className="minimap-opens-town"
                    role="button"
                    tabIndex={0}
                    aria-label="Open the base map"
                    title="Base map: the whole base, every layer (M)"
                    onClick={() => setBaseMapOpen(true)}
                    onKeyDown={event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        setBaseMapOpen(true);
                    }}
                >
                    {minimap}
                </div>
            ) : minimap && (
                <BigMap
                    minimap={minimap}
                    title={mapHere?.name ?? 'The Marches'}
                    open={bigMapOpen}
                    onOpen={setBigMapOpen}
                    above={knownFloors(session).length > 0 ? floorsHere(() => setBigMapOpen(false)) : undefined}
                />
            )}
            readout={readout}
            actionsRef={setActionsSlot}
        />
    );

    /*
     * Something to harvest underfoot, and who in the party would do it best — see
     * `features/gathering`. Said on the button before it is pressed.
     */
    const nodeHere = onOverworld ? overworld.nodeHere : null;
    const gatherer = nodeHere ? bestGatherer(members, nodeHere.kind, items) : null;
    /* A wild animal underfoot, and who would best tame it (`bases/utils/Taming.ts`). */
    const tameKind = tameableKind(nodeHere);
    const tamer = tameKind ? bestTamer(members, tameKind, items) : null;
    const tameHere = nodeHere && tameKind && tamer
        ? { node: nodeHere, who: tamer.name, chance: tameChance(tamer, tameKind, items) }
        : null;
    const harvestHere = nodeHere && gatherer && session
        ? {
            node: nodeHere,
            who: gatherer.name,
            chance: gatherChance(gatherer, nodeHere.kind, items),
            left: harvestsLeft(nodeHere, session.harvests)
        }
        : null;

    /*
     * ⛺ Make camp, at the foot of the map on the road — in the HUD's actions slot, where a
     * location's actions go. It opens a camp's map (`openCamp`); camp is made there, by the
     * tent or the fire, and that is where the night's odds are rolled.
     */
    const campRisk = session
        ? campChance(monsterLevelAt(session.worldPosition, world?.origin ?? { x: 0, y: 0 }))
            * (1 - partyCamp(members, items).watch)
            * (1 - stealthAvoidance(partyStealth(members, items)))
        : 0;
    /*
     * 🏕 Found a base, beside Make camp — offered only while somebody carries a Base Charter,
     * and said in full when the ground will not do (`bases/utils/Founding.ts`).
     */
    const foundingGround = { biomeAt: overworld.biomeAt, locationsInBounds: overworld.locationsInBounds };
    const charterCarrier = onOverworld ? charterHolder(members, items) : null;
    const foundingBlocked = charterCarrier && session && world
        ? foundingRefusal({
            position: session.worldPosition,
            ground: foundingGround,
            worldSeed: world.seed,
            harvests: session.harvests,
            discovered: world.discoveredLocationIds,
            bases
        })
        : null;

    /* Not by a key in the middle of a fight on the road: nobody means it there. */
    campHere.current = onOverworld && members.length > 0 && roadFoes.every(one => one.currentHealth <= 0)
        ? () => { openCamp(); goOn(); }
        : null;
    const campAction = onOverworld && actionsSlot && members.length > 0 ? createPortal(
        <section className="panel actions-card" aria-label="Actions">
            <h3>Actions</h3>
            <div className="action-group">
                <Button
                    variant="secondary"
                    size="small"
                    onClick={() => { openCamp(); goOn(); }}
                    title={`Stop here for the night: a day, some health, all of your focus. Pitch the tent and make camp by it. About ${Math.max(1, Math.round(campRisk * 100))} in 100 that something finds you. (N)`}
                    aria-keyshortcuts="N"
                >
                    ⛺ Make camp <kbd className="button-key" aria-hidden="true">N</kbd>
                </Button>
                {charterCarrier && (
                    /*
                     * Never disabled: pressed on ground that will not do, it says why in the
                     * log, so the button is never a control that silently does nothing.
                     */
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={() => (foundingBlocked ? foundBase(foundingGround) : setFoundingAsked(true))}
                        title={foundingBlocked
                            ?? `Look the ground over, and found a base on this tile. It costs a ${BASE_CHARTER}.`}
                    >
                        🏕 Found a base
                    </Button>
                )}
            </div>
            {live && !partyDefeated && (() => {
                const caster = members.find(one => one.id === roadLed) ?? members.find(one => one.currentHealth > 0) ?? null;
                return (<>
                    <SwapWeapons who={caster} items={items} onChange={saveOnRoad} onSay={text => sayOnRoad(text)} />
                    <RoadSpells
                        caster={caster}
                        fighting={roadFoes.some(one => one.currentHealth > 0)}
                        chosen={caster ? chosenSpells[caster.id] : undefined}
                        onChoose={chooseSpell}
                        onCast={spell => roadCast.current?.(spell) ?? null}
                        onSay={text => sayOnRoad(text)}
                    />
                </>);
            })()}
            {/* The flat map, with the live world off: a row for each member, by the rules alone (`castOnRoad`). */}
            {!live && !partyDefeated && members.filter(one => one.currentHealth > 0).map(member => (
                <RoadSpells
                    key={member.id}
                    flat
                    caster={member}
                    fighting={false}
                    chosen={undefined}
                    onChoose={chooseSpell}
                    onCast={spell => {
                        const cast = castOnRoad(member, spell, members, items);
                        cast.lines.forEach(line => sayOnRoad(line, 'success'));
                        cast.changed.forEach(one => saveOnRoad({ ...one }));
                        return cast.refusal;
                    }}
                    onSay={text => sayOnRoad(text)}
                />
            ))}
        </section>,
        actionsSlot
    ) : null;

    const stage = session && world && onOverworld ? (
        <OverworldView
            live={live && !partyDefeated ? atMirror ? <div className="live-world" /> : (
                <LiveLand
                    position={overworld.partyPosition}
                    members={members}
                    items={items}
                    foes={roadFoes}
                    landAt={overworld.landAt}
                    hour={hourOnRoad(session)}
                    day={session.dayNumber}
                    weather={weatherWord(overworld.weather.id)}
                    snowy={snowLies(seasonForDay(session.dayNumber), undefined)}
                    frosty={snowyHere}
                    boat={overworld.boat?.id ?? null}
                    noBoat={overworld.noBoat}
                    partyId={session.partyId}
                    mount={overworld.mount}
                    tows={conveyances.includes('covered_wagon') ? 'Works/Wagon' : conveyances.includes('hand_cart') ? 'Works/Cart' : null}
                    chosen={chosenSpells}
                    onArrive={overworld.arriveAt}
                    onChange={saveOnRoad}
                    onSay={sayOnRoad}
                    onDefeat={defeatOnRoad}
                    onEscaped={() => { setRoadFoes([]); sayOnRoad('The party has left them behind.', 'success'); }}
                    onEnter={location => { setRoadFoes([]); enterLocation(location); }}
                    onHarvest={harvestNode}
                    onLead={setRoadLed}
                    castRef={roadCast}
                />
            ) : undefined}
            world={world}
            rows={overworld.rows}
            partyPosition={overworld.partyPosition}
            leader={members[0] ?? null}
            // Marching order maps straight onto the line: members[1] walks directly behind.
            followers={overworld.followers.map((position, index) => ({
                position,
                character: members[index + 1] ?? null
            }))}
            travellingAs={overworld.travellingAs}
            currentTile={
                overworld.rows
                    .flat()
                    .find(tile =>
                        tile.position.x === overworld.partyPosition.x &&
                        tile.position.y === overworld.partyPosition.y) ?? null
            }
            locationHere={overworld.locationHere}
            conditions={overworld.conditions}
            weatherDescription={overworld.weather.description}
            onTravel={overworld.travelToward}
            onTravelBy={overworld.travelBy}
            onEnterLocation={enterLocation}
            harvestHere={harvestHere}
            partyStealth={partyStealth(members, items)}
            partyEscape={partyEscape(members, items)}
            onHarvest={node => { if (live && !partyDefeated) showWork(node); harvestNode(node); }}
            tameHere={tameHere}
            onTame={tameNode}
            miniMap={overworld.miniMap}
            tracked={trackedResource}
            beacon={beacon}
            onTrack={setTrackedResource}
            stranded={overworld.stranded}
            onRescue={overworld.rescue}
            onViewportChange={handleViewportChange}
            holderAt={holderAt}
            titleStart={titleStart}
            titleEnd={titleEnd}
            renderHud={renderHud}
        />
    ) : session ? (
        <div className="location-view">
            {/*
              * Only the exceptional states get their own bar. The ordinary "leave here"
              * control lives in the map's own header row, so nothing is stacked above the
              * map in the normal case.
              */}
            {/*
              * Three states, not two, and the third is the one that was missing.
              *
              * This read `partyDefeated && !captured ? <button> : <status>`, which is
              * exhaustive over the wrong pair. **Falling while already in the gaol** is
              * `partyDefeated && captured`, and it landed in the else — a status line with
              * no control on it, while `onLeave` below is withheld from a defeated party.
              * Everyone at nought health, in a cell, and nothing on screen that does
              * anything. Reported as: *dying in the gaol puts the game in a non-playable
              * state.* It did.
              *
              * ADR-009 is soft-setback death and it does not stop applying the second time.
              * Being put down in the gaol costs what being put down anywhere costs — an
              * injury each, and the escape to start again — and never the run.
              *
              * All of that is the `'gaol'` rule now, which a player chooses in Settings. Under
              * the default `'end'` rule a wipe is the end of the run, and `GameOverDialog`
              * below says so in place of this bar — in the gaol as anywhere else.
              */}
            {(partyDefeated ? defeatRule === 'gaol' : captured) && (
                <div className="location-bar">
                    {partyDefeated ? (
                        <div className="defeat-panel" role="alert">
                            <span className="defeat-text">
                                {captured
                                    ? 'Put down again, and dragged back to the same cell. '
                                        + 'Nothing is taken from you this time either.'
                                    : 'Your party has fallen. You are taken — but nothing '
                                        + 'is taken from you.'}
                            </span>
                            <Button variant="primary" onClick={recoverFromDefeat}>
                                {captured ? 'Come round again' : 'Wake in the gaol'}
                            </Button>
                        </div>
                    ) : (
                        <div className="defeat-panel" role="status">
                            <span className="defeat-text">
                                You wake in a cell with your gear piled carelessly beside
                                you. Find the way out — nothing between you and it is locked.
                            </span>
                        </div>
                    )}
                </div>
            )}

            <PlayView
                live={live}
                away={atMirror}
                chosenSpells={chosenSpells}
                onChooseSpell={chooseSpell}
                townClock={townStreet || baseYard
                    ? session.townClock
                    /* A camp on the road, or the first square: the hour the road has it, on the town's clock. */
                    : clockAt(hourOnRoad(session))}
                weather={weatherWord(overworld.weather.id)}
                snowy={snowyHere}
                country={countryHere}
                siege={siegeHere}
                actionsSlot={actionsSlot}
                titleStart={titleStart}
                titleEnd={titleEnd}
                renderHud={renderHud}
                arrivalNote={holderNews}
                session={session}
                templates={templates}
                charactersById={charactersById}
                items={items}
                onSessionChange={saveSession}
                onCharacterChange={saveCharacter}
                onRecruit={recruitCompanion}
                onEnemyDefeated={recordQuestDefeat}
                onInventoryChanged={refreshCollectedProgress}
                onCoinFound={addCoin}
                onBossPlaced={recordBossPlaced}
                onLocationCleared={recordLocationCleared}
                onItemMinted={mintItem}
                onCaptainPlaced={recordCaptain}
                onQuarterCleared={recordQuarterCleared}
                clearedQuarters={clearedQuarters}
                onLog={playLog.receive}
                initialLog={playLog.initial}
                resumed={playLog.resumed}
                moment={townTalk.moment}
                onLeadTo={live ? townWay.leadTo : goal => { setTownMapMark(goal.id); setTownMapOpen(true); }}
                wayTo={next.wayTo}
                onCombatChange={setInCombat}
                onActorChange={onActorChange}
                showRange={rangeShown}
                enemyPace={enemyPace}
                onDescend={recordQuestDepth}
                onFragmentFound={recordFragmentFound}
                // A wiped party has to be recovered before it can go anywhere; an escaping
                // one leaves through the gaol's own exit rather than back to the overworld.
                onLeave={partyDefeated ? undefined : (captured ? escapeCaptivity : leaveLocation)}
                /* At a base, its ground can be cleared — see `bases/utils/Clearing.ts`. */
                clearing={session.currentLocation?.kind === 'base' && !partyDefeated
                    ? {
                        /* Out past the edge, across open ground, too: that ground is cleared first (`Clearing.clearingRoute`). */
                        canClear: position => clearingRouteHere(position)?.kind.name ?? null,
                        nextTile: position => clearingRouteHere(position)?.route[0] ?? null,
                        work: position => {
                            const step = workBaseTile(position, seenWorker());
                            /* What it gave, for a word over whoever did it: the log has the whole sentence. */
                            if (step.status === 'cleared') {
                                /* What it gave rises over the tile, as every gain does (`utils/Gains.ts`); nothing is said over whoever did it. */
                                announceGains(step.found.map(one => ({ name: one.item.name, count: one.quantity })), { cell: position });
                                lastFound.current = step.found.length > 0 || ('uncovered' in step && step.uncovered) ? null : 'Nothing worth keeping';
                            }
                            return 'interrupted' in step && step.interrupted ? 'halted' : step.status;
                        },
                        found: () => {
                            const text = lastFound.current;
                            lastFound.current = null;
                            return text;
                        },
                        /* What the party sees of a tile before it clears it, and those like it close by (`bases/utils/Sites.ts`). */
                        ...(baseHere && mapHere ? {
                            site: position => clearingSite({
                                base: baseHere, depth: mapHere.level, position, members, items, seen: seenWorker(), claimed: claimedByOthers(bases, baseHere)
                            }),
                            like: position => likeNearby(baseHere, mapHere.level, position),
                            waits: position => awaitsClearing(baseHere, mapHere.level, position)
                        } : {})
                    }
                    : undefined}
                /*
                 * Breaking away from an ambush, on the road only — see `ExplorationGear.ts`. The
                 * way out is the same as walking off the edge: back to the road.
                 */
                escape={(session.currentLocationId === ENCOUNTER_LOCATION_ID
                    || session.currentLocationId === CAMP_LOCATION_ID) && !partyDefeated
                    ? { chance: partyEscape(members, items), onEscaped: leaveLocation }
                    : undefined}
                banner={session.currentLocationId === ENCOUNTER_LOCATION_ID
                    ? 'Ambushed while traveling'
                    : session.currentLocationId === CAMP_LOCATION_ID
                        ? 'Camped by the road'
                        : storeHere?.over
                            /* What is too much, and of what: "over capacity" sounded like too many people. */
                            ? `The store is ${storeHere.overBy} over what it holds: production runs at half`
                            /* Why the Builders have stopped, while they have (`bases/utils/CatchUp.ts`). */
                            : baseHere?.workNote ?? null}
                motionOf={baseHere && mapHere ? position => motionAt(baseHere, mapHere.level, position, placing?.mode === 'build' ? placing.recipeId : undefined) : undefined}
                onOpenStore={baseHere && !partyDefeated ? () => setStoreOpen(true) : undefined}
                onRest={baseHere && !partyDefeated ? () => { restAtBase(); } : undefined}
                onOpenBuild={baseHere && !partyDefeated ? () => setBuildOpen(true) : undefined}
                onOpenPeople={baseHere && !partyDefeated ? () => setPeopleOpen({ only: null }) : undefined}
                onOpenProduction={baseHere && !partyDefeated ? () => setProductionOpen(true) : undefined}
                gather={baseHere && !partyDefeated ? { at: gatherableAt, take: position => { gatherAtBase(position); } } : undefined}
                calling={baseHere && mapHere && !partyDefeated ? {
                    at: position => {
                        const found = purposeAt(baseHere, mapHere.level, position);
                        return found ? { label: `Make this ${withArticle(PURPOSES[found.purpose].name.toLowerCase())}`, title: PURPOSES[found.purpose].gives } : null;
                    },
                    take: position => {
                        const found = purposeAt(baseHere, mapHere.level, position);
                        if (found) setBuildingPurpose(found.building, found.purpose);
                    }
                } : undefined}
                stairs={baseHere && !partyDefeated ? { at: stairsLabelAt, take: position => { takeBaseStairs(position); } } : undefined}
                waypoint={baseHere && !partyDefeated ? { at: waypointChoicesAt, go: choice => { travelByWaypoint(choice); } } : undefined}
                hazardHints={baseHere && mapHere ? hazardHints(baseHere, mapHere.level) : undefined}
                stock={stockHere}
                stationed={baseHere && mapHere?.level === 0 ? {
                    /* Not while they defend: then they are on the map as fighters (`bases/utils/Defenders.ts`). */
                    people: new Map([
                        /* Visitors first: where one stands on a stationed member's tile, the member is drawn. */
                        ...visitorFigures.filter(([key]) => !mapHere.entities.some(one => `${one.position.x},${one.position.y}` === key)),
                        ...stationedHere.filter(({ character }) => !mapHere.entities.some(one => one.characterId === character.id && isDefender(one.id)))
                            .flatMap(({ character, at, place, work }): Array<[string, StationedFigure]> => at
                            ? [[`${at.x},${at.y}`, { characterId: character.id, name: character.name, title: 'stationed here', character, place, work }]]
                            : [])
                    ]),
                    /* A visitor has a window of their own; the base overview lists them all. */
                    onSpeak: characterId => characterId.startsWith('visitor_') ? setSpeakingTo(characterId) : setPeopleOpen({ only: characterId })
                } : undefined}
                planned={baseHere && mapHere ? {
                    ghosts: new Map(startedBuilds(baseHere).filter(job => job.depth === mapHere.level && !job.repair).flatMap(job => {
                        const done = Math.round((100 * job.progress) / job.needed);
                        const nextRecipe = job.next ? tileRecipe(job.next.recipe) : undefined;
                        const then = nextRecipe && job.next ? materialChoice(nextRecipe, job.next.variant)?.name : undefined;
                        const title = `Planned: ${job.choice.name.toLowerCase()}${then ? `, then ${withArticle(then.toLowerCase())}` : ''}`
                            + `${done > 0 ? ` (${done}% built)` : ''}. Click to work on it.`;
                        return footprintOf(job.recipe, job.position)
                            .map((at): [string, { cell: CellType; title: string }] => [`${at.x},${at.y}`, { cell: job.choice.cell, title }]);
                    })),
                    /* And what raiders broke: drawn cracked, and mended by working it (`bases/utils/Breaking.ts`). */
                    broken: new Map(brokenTiles(baseHere).filter(one => one.depth === mapHere.level).flatMap(one => {
                        const mend = brokenHere(one.position);
                        const title = `Broken: ${one.choice.name.toLowerCase()}. It does nothing until it is mended. Click to mend it`
                            + `${mend ? ` (${mend.cost})` : ''}.`;
                        return tileCellsAt(baseHere, one.depth, one.position).map((at): [string, string] => [`${at.x},${at.y}`, title]);
                    })),
                    at: position => plannedAt(position)?.name ?? (brokenHere(position) ? `mending the ${brokenHere(position)!.name.toLowerCase()}` : null),
                    work: position => {
                        const plan = plannedAt(position);
                        if (plan) return workBuildTile(position, plan.recipe, plan.variant, seenWorker()).status;
                        return brokenHere(position) ? repairBaseTile(position, seenWorker()) : 'refused';
                    },
                    /* What it still takes, said before the key is pressed (`bases/utils/Sites.ts`). */
                    site: position => {
                        const source = { base: baseHere, depth: mapHere.level, position, members, items, seen: seenWorker() };
                        const plan = plannedSite(source);
                        if (plan) return { kind: 'planned', site: plan };
                        const broken = brokenSite(source);
                        return broken ? { kind: 'broken', site: broken } : null;
                    },
                    cancel: position => { cancelBasePlan(planKey(mapHere.level, position)); }
                } : undefined}
                placing={baseHere && placing ? {
                    name: placing.name,
                    mode: placing.mode,
                    work: position => (placing.mode === 'remove'
                        /* A plan goes the same way as what is built: cancelled where it lies. */
                        ? (plannedAt(position) && !storedTile(layerOf(baseHere, mapHere!.level)!, position)?.built
                            ? (cancelBasePlan(planKey(mapHere!.level, position)), 'removed')
                            : takeDownBaseTile(position).ok ? 'removed' : 'refused')
                        : placing.mode === 'plan'
                            ? (planBaseTile(position, placing.recipeId, placing.choiceId) === 'planned' ? 'built' : 'refused')
                            : placing.mode === 'stamp'
                                ? (stampBlueprintAt(placing.blueprintId ?? '', position) === 'placed' ? 'built' : 'refused')
                                : workBuildTile(position, placing.recipeId, placing.choiceId, seenWorker()).status),
                    aim: (position, far = false) => {
                        const layer = layerOf(baseHere, mapHere!.level);
                        if (placing.mode === 'remove') {
                            const there = layer ? storedTile(layer, position) : undefined;
                            return { cells: [position], fits: Boolean(there?.built || there?.plan), why: 'Nothing is built or planned here.' };
                        }
                        const occupied = new Set(mapHere!.entities.filter(one => one.faction !== 'party').map(one => `${one.position.x},${one.position.y}`));
                        /* Why it cannot go there, or null: the same questions that the work itself asks, so green is a promise. */
                        const refusalAt = (at: Position, recipeId: string, choiceId: string): string | null => {
                            const recipe = tileRecipe(recipeId);
                            const choice = recipe && materialChoice(recipe, choiceId);
                            if (!recipe || !choice) return 'That can no longer be built.';
                            return placingRefusal({
                                base: baseHere, depth: mapHere!.level, position: at, recipe, choice, occupied, members, items, plan: placing.mode !== 'build' || far
                            });
                        };
                        const cellOf = (recipeId: string, choiceId: string): string | undefined => {
                            const recipe = tileRecipe(recipeId);
                            return recipe ? materialChoice(recipe, choiceId)?.cell : undefined;
                        };
                        if (placing.mode === 'stamp') {
                            const tiles = party?.blueprints?.find(one => one.id === placing.blueprintId)?.tiles ?? [];
                            const cells = tiles.map(one => ({ x: position.x + one.dx, y: position.y + one.dy }));
                            /* A stamp leaves out what cannot go: it fits where any of it does. */
                            return {
                                cells, fits: tiles.some((one, i) => !refusalAt(cells[i], one.recipe, one.variant)),
                                why: 'None of it can go here.', shows: tiles.map(one => cellOf(one.recipe, one.variant))
                            };
                        }
                        const cells = footprintOf(tileRecipe(placing.recipeId), position);
                        const why = refusalAt(position, placing.recipeId, placing.choiceId);
                        /* Something wider than a tile is one thing: it stands on the first of its tiles. */
                        return { cells, fits: !why, why, shows: cells.map((_, i) => (i === 0 ? cellOf(placing.recipeId, placing.choiceId) : undefined)) };
                    },
                    ...(() => {
                        const recipe = tileRecipe(placing.recipeId);
                        const choice = recipe && materialChoice(recipe, placing.choiceId);
                        if (!recipe || !choice || !mapHere || (placing.mode !== 'build' && placing.mode !== 'plan')) return {};
                        return {
                            summary: placingSummary({ base: baseHere, depth: mapHere.level, members, items, seen: seenWorker(), recipe, choice }),
                            /* Walls, doors and floors make a house, and nothing said what it takes to have a roof (`bases/utils/Roofs.ts`). */
                            ...(['walls', 'doors', 'floors'].includes(recipe.category) ? { hint: (position: Position) => groundLine(baseHere, mapHere.level, position, recipe) ?? roofLine(baseHere, mapHere.level, position) } : {}),
                            plan: (position: Position) => planBaseTile(position, placing.recipeId, placing.choiceId) === 'planned'
                        };
                    })(),
                    built: position => (mapHere ? builtSite(baseHere, mapHere.level, position) ?? plannedSite({ base: baseHere, depth: mapHere.level, position, members, items }) : null),
                    onStop: () => setPlacing(null)
                } : null}
                camp={session.currentLocationId === CAMP_LOCATION_ID && campTerms
                    ? { terms: campTerms, onRested: restAtCamp }
                    : undefined}
                town={townContext}
            />
        </div>
    ) : (
        <div className="game-status">This run has no world loaded.</div>
    );

    return (
        <div className="game-container game-container--map">
            {error && <div className="game-error" role="alert">{error}</div>}
            <JoinBanner />

            {/*
              * Why you are here, before anything else.
              *
              * Shown once a run, and the run remembers — see `prologueRead`. It is the
              * answer to the first thing playing the game from a cold start showed:
              * no quest, no destination and no line of narration, so the whole first
              * move was *pick a direction*.
              */}
            {session && !session.prologueRead && (
                <StoryOverlay onClose={finishPrologue} />
            )}

            {/*
              * The end of the run, under the default rule. Closing it ends the run for good
              * (`endRun`), which turns this view into the hall of fame — see `session.ended`.
              */}
            {session && partyDefeated && defeatRule === 'end' && gameOverHero && (
                <GameOverDialog
                    partyName={party.name}
                    hero={gameOverHero}
                    fellAt={fellAt(session)}
                    stats={tallyRun({
                        session,
                        world,
                        party,
                        people: everybody
                    })}
                    onContinue={() => { void endRun(); }}
                />
            )}

            {hallOpen && <HallOfFame onClose={() => setHallOpen(false)} />}

            {gamesList}

            <main className="game-stage" aria-label="Map">
                <PlayedBefore.Provider value={bases.length > 0 || (session?.dayNumber ?? 0) >= MANY_DAYS}>
                    {stage}
                </PlayedBefore.Provider>
                {campAction}
            </main>

            {worldMapOpen && world && session && (
                <WorldMapDialog
                    world={world}
                    explored={session.exploredChunks ?? []}
                    party={session.worldPosition}
                    destinations={fastTravelDestinations}
                    jobs={(quests ?? []).filter(quest => quest.status === 'active')
                        .flatMap(quest => {
                            const { locationId } = nextOf(quest);
                            return locationId ? [{ title: quest.title, locationId }] : [];
                        })}
                    cleared={clearedLocationIds}
                    enabled={canFastTravel}
                    onTravel={location => { fastTravelTo(location); setWorldMapOpen(false); goOn(); }}
                    onClose={() => setWorldMapOpen(false)}
                />
            )}

            {townMapOpen && townStreet && session && (
                <TownMapDialog
                    townName={session.currentLocation?.name ?? 'Town'}
                    quarters={session.mapInstances
                        .filter(map => map.locationId === session.currentLocationId)
                        .sort((a, b) => a.level - b.level)}
                    templates={live ? withHomes(session.mapInstances, templates) : templates}
                    currentMapId={session.currentMapInstanceId}
                    seed={session.seed}
                    onClose={() => setTownMapOpen(false)}
                    marked={townMapMark}
                    onLead={live ? townWay.leadTo : undefined}
                    leadingTo={townWay.goal?.id ?? null}
                    onStopLeading={townWay.stop}
                />
            )}

            {openMember && (
                <MemberSheet
                    member={openMember}
                    party={members}
                    items={items}
                    purse={party.gold}
                    onCharacterChange={saveCharacter}
                    onCoinFound={addCoin}
                    inCombat={inCombat}
                    conveyances={conveyances}
                    onConveyance={gainConveyance}
                    trackedResource={onOverworld ? trackedResource : undefined}
                    onTrackResource={onOverworld ? setTrackedResource : undefined}
                    craftingStore={craftingStore ?? undefined}
                    onSay={(text, succeeded) => noteInLog(text, succeeded ? 'success' : 'info')}
                    onMirror={setAtMirror}
                    onClose={() => setOpenMemberId(null)}
                />
            )}

            {buildOpen && baseHere && (
                <BuildPanel
                    isOpen
                    onClose={() => setBuildOpen(false)}
                    base={baseHere}
                    members={members}
                    items={items}
                    standings={session?.standings ?? {}}
                    knownRecipes={party?.knownRecipes ?? []}
                    onChoose={(recipe, choice) => {
                        setPlacing({ mode: 'build', recipeId: recipe.id, choiceId: choice.id, name: choice.name });
                        setBuildOpen(false);
                    }}
                    onPlan={(recipe, choice) => {
                        setPlacing({ mode: 'plan', recipeId: recipe.id, choiceId: choice.id, name: choice.name });
                        setBuildOpen(false);
                    }}
                    onAssign={setBuildingPurpose}
                    onTakeDown={() => {
                        setPlacing({ mode: 'remove', recipeId: '', choiceId: '', name: 'Take down' });
                        setBuildOpen(false);
                    }}
                    blueprints={party?.blueprints ?? []}
                    onSaveBlueprint={saveBlueprint}
                    onStamp={blueprint => {
                        setPlacing({ mode: 'stamp', recipeId: '', choiceId: '', name: blueprint.name, blueprintId: blueprint.id });
                        setBuildOpen(false);
                    }}
                    onForgetBlueprint={forgetBlueprint}
                    onMovePlan={moveBasePlan}
                    onCancelPlan={cancelBasePlan}
                />
            )}

            {baseMapOpen && baseHere && session && (
                <BaseMapDialog
                    base={baseHere}
                    depth={mapHere?.level ?? 0}
                    entities={mapHere?.entities ?? []}
                    people={charactersById}
                    night={nightInTown}
                    onClose={() => setBaseMapOpen(false)}
                />
            )}

            {speakingTo && baseHere && session && (
                <VisitorDialog
                    key={speakingTo}
                    visitorId={speakingTo}
                    base={baseHere}
                    people={charactersById}
                    items={items}
                    day={session.dayNumber}
                    knownRecipes={party?.knownRecipes ?? []}
                    purse={party ? toCopper(party.gold) : 0}
                    partyFull={(party?.memberIds.length ?? 0) >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS}
                    onDeal={(visitorId, deal) => dealWithVisitor(baseHere.id, visitorId, deal)}
                    onClose={() => setSpeakingTo(null)}
                />
            )}

            {foundingAsked && charterCarrier && !foundingBlocked && session && world && party && (
                <FoundingDialog
                    prospect={prospectOf({ position: session.worldPosition, ground: foundingGround, worldSeed: world.seed, partyId: party.id, bases, day: session.dayNumber })}
                    holder={charterCarrier.name}
                    charters={members.reduce((sum, one) => sum + (one.inventory?.items ?? []).filter(entry => items.find(item => item.id === entry.itemId)?.name === BASE_CHARTER)
                        .reduce((count, entry) => count + entry.quantity, 0), 0)}
                    town={townNear(world.seed, world.discoveredLocationIds, session.worldPosition)}
                    onFound={name => { setFoundingAsked(false); foundBase(foundingGround, name); }}
                    onClose={() => setFoundingAsked(false)}
                />
            )}

            {overviewOpen && session && (
                <BaseOverview
                    isOpen
                    onClose={() => setOverviewOpen(false)}
                    bases={bases}
                    people={charactersById}
                    items={items}
                    day={session.dayNumber}
                    encountersOff={session.encountersOff === true}
                    partyPosition={session.worldPosition}
                    hereId={baseHere?.id ?? null}
                    canFastTravel={canFastTravel}
                    daysTo={one => fastTravelDestinations.find(dest => dest.location.id === one.id)?.days ?? null}
                    onRename={renameBase}
                    onSetRole={(characterId, role, baseId) => setStationRole(characterId, role, baseId)}
                    onMovePlan={(key, by, baseId) => moveBasePlan(key, by, baseId)}
                    onCancelPlan={(key, baseId) => cancelBasePlan(key, baseId)}
                    onFastTravel={one => {
                        const destination = fastTravelDestinations.find(dest => dest.location.id === one.id);
                        if (!destination) return;
                        setOverviewOpen(false);
                        fastTravelTo(destination.location);
                    }}
                    onShowOnOverland={one => {
                        setBeacon({ at: one.position, label: one.name, baseId: one.id });
                        setOverviewOpen(false);
                    }}
                    /* Couriers' routes, from anywhere; and a linked base, from beside a base waypoint (`bases/utils/Couriers.ts`, `Waypoints.ts`). */
                    onAddRoute={addCourierRoute}
                    onRemoveRoute={removeCourierRoute}
                    byWaypoint={basesByWaypoint()}
                    onWaypointTravel={one => {
                        setOverviewOpen(false);
                        travelByWaypoint({ kind: 'base', baseId: one.id, label: one.name });
                    }}
                    /* Horses and carts given to a base's tasks, at the base (`bases/utils/Vehicles.ts`). */
                    owned={party?.conveyances ?? []}
                    onAssignVehicle={assignBaseVehicle}
                    onReleaseVehicle={releaseBaseVehicle}
                    /* Farm animals the party has, penned at a base it is in (`bases/utils/Animals.ts`). */
                    partyAnimals={party?.animals ?? []}
                    onPenAnimal={penPartyAnimal}
                    /* The party's colours, picked once (`party/types/Party.ts`). */
                    crest={party?.crest ?? null}
                    onSetCrest={setPartyCrest}
                    knownRecipes={party?.knownRecipes ?? []}
                    purse={party ? toCopper(party.gold) : 0}
                    onDealWithVisitor={dealWithVisitor}
                    standings={session?.standings ?? {}}
                    quests={quests}
                    onAcceptContract={acceptQuest}
                    onDeliverContract={deliverContract}
                    partyFull={(party?.memberIds.length ?? 0) >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS}
                />
            )}

            {productionOpen && baseHere && session && (
                <ProductionPanel
                    isOpen
                    onClose={() => setProductionOpen(false)}
                    base={baseHere}
                    people={charactersById}
                    items={items}
                    day={session.dayNumber}
                    onKeep={setBaseKeep}
                />
            )}

            {peopleOpen && baseHere && party && session && (
                <PeoplePanel
                    isOpen
                    onClose={() => setPeopleOpen(null)}
                    base={baseHere}
                    party={party}
                    members={members}
                    stationed={stationedHere}
                    day={session.dayNumber}
                    only={peopleOpen.only}
                    onStation={stationAtBase}
                    onRejoin={rejoinFromBase}
                    onSetRole={(characterId, role) => setStationRole(characterId, role)}
                    onRename={name => renameBase(baseHere.id, name)}
                />
            )}

            {storeOpen && baseHere && (
                <BaseStoragePanel
                    isOpen
                    onClose={() => setStoreOpen(false)}
                    base={baseHere}
                    members={members}
                    items={items}
                    cargo={cargo}
                    cargoCapacity={cargoCapacity(conveyances)}
                    onMove={moveBaseGoods}
                    people={charactersById}
                />
            )}

            {settingsDialog(true)}
            {backupDialog}
        </div>
    );
};
