/**
 * Loads everything the game view needs: the active party, its members, the item catalog
 * (required for encumbrance, ADR-001), the authored room templates, and the run in progress.
 *
 * ## Active party resolution
 *
 * The most recently updated party is the active one. That is correct for the single-run
 * case the game supports today; a multi-run selector belongs with the world layer (Slice 3).
 */

import { withArticle } from '../../../shared/utils/Words';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Character } from '../../character-builder/types/Character';
import { CharacterStorage } from '../../character-builder/utils/CharacterStorage';
import {
    Party, createSoloParty, addMember, benchMember, swapMember, setMarchingOrder,
    PARTY_LIMITS
} from '../../party/types/Party';
import { PartyStorage } from '../../party/utils/PartyStorage';
import {
    belongingTo, canFound, listGames, switchTo, deleteGame, renameGame, SavedGame
} from '../../party/utils/Games';
import {
    ScoreStorage, tallyRun, founderOf, likenessOf, fellAt
} from '../../party/utils/HallOfFame';
import { toCopper, fromCopper } from '../../trade/utils/Pricing';
import { conveyanceById, avoidanceFor } from '../../party/types/Conveyance';
import { absorbStartingGold } from '../../party/utils/Purse';
import { EnhancedItemStorage } from '../../items/utils/EnhancedItemStorage';
import { Item, Price, formatPrice } from '../../items/types/Item';
import { Room, Position } from '../../room-editor/types/Room';
import { ElementLibrary, buildElementLibrary } from '../../room-editor/utils/Elements';
import { allBuiltIns } from '../data/town/BuiltInElements';
import { BUILT_IN_DUNGEON_ELEMENTS } from '../data/dungeon/BuiltInDungeonElements';
import {
    GameSession, getCurrentMap, updateMapInstance, keepGrowOnly, DefeatRule, defeatRuleOf
} from '../types/GameSession';
import { SessionStorage } from '../utils/SessionStorage';
import { STARTER_ROOMS, buildStarterSession, starterMapIdForLocationKind } from '../data/StarterMaps';
import { hashSeed, createRng, deriveSeed } from '../../../shared/utils/Rng';
import { World, WorldLocation, MapInstance, MapEntity } from '../../world/types/World';
import { Biome } from '../../world/types/Biome';
import { buildEncounter, rebuildEncounterRoom, buildCamp, rebuildCampRoom, isCampInstance } from '../data/WildernessMaps';
import { buildDungeonInstance } from '../data/DungeonGeneration';
import { buildCityInstance } from '../data/CityGeneration';
import { SettlementTraits } from '../../world/utils/SettlementTraits';
import { buildPrisonInstance, buildAllPrisonRooms } from '../data/PrisonMaps';
import { formatDate } from '../../world/types/Calendar';
import { entry as logEntry, PlayLogEntry, LOG_LIMIT } from './usePlaySession';
import { useStateOf } from './useStateOf';
import { LOG_KEPT, roadLine } from '../utils/LogLines';
import { skillUseById } from '../utils/SkillUses';
import { attemptAtCamp } from '../utils/Attempts';
import { ResourceNode, harvestsLeft, HARVESTS_PER_NODE, withRemoved } from '../../gathering/utils/Nodes';
import { tame, tameableKind } from '../../bases/utils/Taming';
import { penAnimal, penRefusal } from '../../bases/utils/Animals';
import { ANIMALS, AnimalKind } from '../../bases/data/Animals';
import { bestGatherer, harvest } from '../../gathering/utils/Harvest';
import { announceGains } from '../utils/Gains';
import { Base, VehicleTask } from '../../bases/types/Base';
import { withWaterways } from '../../world/utils/RiverTowns';
import { adoptWorld, overlandTileAt, tilesOf } from '../../bases/utils/Overland';
import { assignRefusal, assignVehicle, releaseRefusal, releaseVehicle, TASK_NAMES } from '../../bases/utils/Vehicles';
import { BaseStorage } from '../../bases/utils/BaseStorage';
import { foundBase as foundBaseHere, FoundingGround, FoundingResult } from '../../bases/utils/Founding';
import { FIRST_TOOLS } from '../../bases/data/Tools';
import { baseLocation } from '../../bases/utils/BaseLocation';
import { buildBaseMap, baseMapId, isBaseMapInstance, refreshBaseMap } from '../../bases/data/BaseMap';
import { discover, chunkOf, startingLayout, layerOf, storedTile } from '../../bases/utils/BaseTiles';
import { openDens, settleDens, denName, listFound, DenOpening } from '../../bases/utils/Dens';
import { restRefusal, BASE_REST_DAYS, isBedCell, restInBed } from '../../bases/utils/Rest';
import { postsOf } from '../../bases/utils/Posts';
import { closesOn, inReach, LIVE_REACH, REACH } from '../../bases/utils/Sites';
import { roofNews } from '../../bases/utils/Roofs';
import { workedBy } from '../../bases/utils/Work';
import { restBuffFor, bedroomComfortAt } from '../../bases/utils/Comfort';
import { decorRefusal, aChoice } from '../../bases/utils/Construction';
import { recruitFor, tavernOf } from '../../bases/utils/Recruits';
import { contractsPosted, contractFor, deliverContract as deliverContractIn, holderOf, SUPPLY_STANDING, DEN_STANDING } from '../../bases/utils/Contracts';
import { eveningFor, markDrawn, TAVERN_EVENT_NAMES } from '../../bases/utils/Tavern';
import {
    arrivalsOver, arrivalLine, sendOn, waresOf, buyingPrice, recipesOffered, hearWanderer, hearEnvoy, RECIPE_PRICE, ENVOY_WARMTH, visitorSpots,
    VisitorDeal
} from '../../bases/utils/Visitors';
import { decorDef, BANNER_WARMTH } from '../../bases/data/Decor';
import { STANDING_MAX } from '../../factions/types/Faction';
import { describeBonuses } from '../../crafting/utils/Fed';
import { stairsAt, layerName } from '../../bases/utils/Layers';
import { hazardAt, springHazard, hurtBy, FLAME_REACH } from '../../bases/utils/Hazards';
import { HAZARD_TYPES } from '../../bases/data/Hazards';
import {
    stationRefusal, stationMember, rejoinRefusal, rejoinMember, stationsAt, stationedIds,
    reconcileStations, StationedHere
} from '../../bases/utils/Stationing';
import { clearStep, clearableAt, clearingRoute, workPerAction, ClearingStep } from '../../bases/utils/Clearing';
import { catchUp, reportLines } from '../../bases/utils/CatchUp';
import { withNews } from '../../bases/utils/News';
import { withdrawRaiders, raidingFaction, raidIsDue, startRaid, raidEntrances, settleRaid, leaveRaid, announcement, forceName, raidWhere, layerCore, entranceRng } from '../../bases/utils/Raids';
import { brokenAt, brokenTiles, breakableAt, repairChoice, repairStep, strikeTile, tileCellsAt } from '../../bases/utils/Breaking';
import { Siege } from '../../bases/utils/RaiderObjectives';
import { withSettledHands } from '../../character-builder/utils/Hands';
import { wornItem } from '../../sprites/utils/Figures';
import { musterDefenders, defenderEntityId, isDefender, militiaArmour, armForTower, returnTowerBow, tendAfterRaid } from '../../bases/utils/Defenders';
import { trapAt, springTrap, rearmTraps } from '../../bases/utils/Traps';
import { addRoute, removeRoute, goodsSaid } from '../../bases/utils/Couriers';
import { localWaypoints, localWaypointAt, baseWaypointAt, baseWaypointOf, linkedBases, waypointName, waypointBeside, LOCAL_WAYPOINT_ACTIONS, BASE_WAYPOINT_DAYS, WaypointChoice } from '../../bases/utils/Waypoints';
import { departureFor } from '../../bases/utils/Departure';
import { assignRole, roleRefusal, staffOf, MINING_TEAM_SHARES } from '../../bases/utils/Roles';
import { ROLES, RoleId } from '../../bases/data/Roles';
import { BASE_NAME_LIMIT } from '../../bases/utils/Overview';
import { planRefusal, planTile, cancelPlan, moveInQueue, blueprintFrom, stampBlueprint, fromPlanKey } from '../../bases/utils/Blueprints';
import { TileKind } from '../../bases/data/TileKinds';
import { arrivalFor, gatherAt } from '../../bases/utils/Arrival';
import { buildMapGrid } from '../utils/MapGrid';
import { claimedByOthers } from '../../bases/utils/Overland';
import { storeItems, takeItems, storeLoads, takeLoads, breakLoad, bundleLoad, GoodsMove } from '../../bases/utils/Goods';
import { detectBuildings, purposeRefusal, assignPurpose, hasPurpose, PURPOSES, PurposeId } from '../../bases/utils/Buildings';
import { gatherAt as gatherAtProducer, producerAt, countsSaid } from '../../bases/utils/Production';
import { storeHolder, withStoreFrom } from '../../bases/utils/StoreHolder';
import { buildStep, footprintOf, buildWorkPerAction, takeDownTile, BuildStep, TakeDown } from '../../bases/utils/Construction';
import { tileRecipe, materialChoice } from '../../bases/data/TileRecipes';
import { COMMODITY_BY_TAG, cargoSpace, cargoCapacity, loadsOf } from '../../trade/utils/Cargo';
import { partyCamp } from '../../items/utils/CampGear';
import { partyStealth, stealthAvoidance } from '../../items/utils/StealthGear';
import { Quest, DispositionRecord, currentStep, describeTaken, placeOfStep } from '../../quests/types/Quest';
import { SKILLS } from '../../character-builder/types/Skills';
import {
    generateQuestsForLocation, generateCompanionQuest, QuestSite
} from '../../quests/utils/QuestGeneration';
import { createChunkManager } from '../../world/utils/ChunkManager';
import { monsterRoster } from '../../character-builder/data/Roster';
import {
    acceptQuest as acceptQuestIn,
    completeQuest as completeQuestIn,
    abandonQuest as abandonQuestIn,
    mergeOffers,
    recountCollected,
    recordDefeat,
    recordCleared,
    creditCleared,
    recordQuarterTaken,
    recordSale,
    recordHire,
    recountStanding,
    recordArrival,
    recordDepth,
    recordSpoken,
    recordSkillUse,
    recordForged
} from '../../quests/utils/QuestProgress';
import { settleGivers, tradesHeld } from '../utils/Townsfolk';
import { clockOnArriving, turnOnLeaving } from '../utils/RoadClock';
import { announceJoining, joiningWords } from '../../party/utils/Joining';
import { relicBroughtOut } from '../../world/utils/DungeonGoals';
import { questCheckBonus } from '../../quests/utils/QuestChecks';
import { rebaseSession } from '../utils/Rebase';
import { givenSaid, handOver, inPacks } from '../../quests/utils/HandOver';
import { rollAgainst, describeRoll } from '../../character-builder/utils/SkillCheckSystem';
import { reviveCharacter } from '../utils/Combat';
import { morningAfter, morningsBetween, isNightInTown, carriedRadius } from '../utils/Light';
import { maxFocusOf } from '../../magic/utils/Casting';
import { clearConditions } from '../../magic/utils/Conditions';
import { rechargeOvernight } from '../../magic/utils/Gear';
import {
    awardExperience, relevelled
} from '../../character-builder/utils/ExperienceSystem';
import { applyDownedInjury, healInjuries, needsDowntime } from '../../character-builder/utils/Injuries';
import { spawnHostiles, markPlacementsConsumed, findPlacements } from '../utils/Spawning';
import { packFor } from '../../live-world/utils/Packs';
import {
    placePartyOnMap, approachFrom, addPartyMemberToMap, conformPartyOnMap, partyAsItIs, freeStranded,
    unshareConnections, refreshConnections, dropLostQuarters
} from '../utils/MapEntry';
import {
    FastTravelDestination,
    fastTravelDestinations as computeFastTravelDestinations,
    fastTravelDays,
    canFastTravel as fastTravelAllowed
} from '../utils/FastTravel';
import { WorldStorage } from '../../world/utils/WorldStorage';
import { createWorld, callingHouseAt, locationById, tileAtWorld } from '../../world/utils/ChunkGeneration';
import { loadCatalogue } from '../../../shared/utils/Assets';
import { bearingFrom } from '../utils/Portals';
import { quarryNear, QUARRY_CHANCE } from '../../quests/utils/Quarry';
import { MAX_ENCOUNTER_CHANCE, encounterChance, campChance } from '../../world/utils/Danger';
import { knowStart, monsterLevelAt } from '../../world/utils/MonsterLevels';
import { landLevelOf, levelOnFloor, withLandLevel } from '../utils/FloorLevels';
import { FactionId, FACTIONS, adjustStanding, standingWith, standingLabel } from '../../factions/types/Faction';
import {
    factionForLocation, baseFactionAt, setTerritory, TerritoryOverrides
} from '../../factions/utils/Territory';
import {
    recordFragment, understandsTheLedger, knowsTheOldWork, readsTheGround, answersTheLamp
} from '../../lore/utils/Archive';
import { canAfford, deduct } from '../../guild/utils/HireGeneration';
import { uniqueSeedFor } from '../utils/RunRng';
import { addToInventory, removeFromInventory, getInventoryQuantity } from '../../character-builder/utils/EquipmentManager';
import {
    addEssence, spendEssences, salvageYield, SalvageKnowledge
} from '../../crafting/types/Essence';
import { forge, ForgeResult } from '../../crafting/utils/Forge';
import { Season, seasonEffect, seasonForDay } from '../../world/types/Weather';

/** Sentinel `currentLocationId` marking a wilderness ambush rather than a real location. */
export const ENCOUNTER_LOCATION_ID = '__encounter__';

/**
 * Where the party is while camped on the road: the camp's own map (`WildernessMaps.buildCamp`),
 * opened from the road and left back onto it. Like an ambush, it happens at no place.
 */
export const CAMP_LOCATION_ID = '__camp__';

/** Sentinel `currentLocationId` marking the gaol the party wakes in after a defeat. */
export const CAPTURED_LOCATION_ID = '__captured__';

const NO_FOES: Character[] = [];

/**
 * Standing earned for finishing a job, and half that lost with the holder's rival.
 *
 * Small on purpose: a handful of quests should shift a relationship noticeably, but the
 * ceiling in `Faction.ts` should take real commitment to reach.
 */
export const QUEST_STANDING_REWARD = 6;

/**
 * Standing with a faction needed before they will accept a town from you — and how far the
 * current holder must have fallen.
 *
 * High enough that taking a settlement is the end of a relationship you built, not a thing
 * that happens by accident on a first visit.
 */
export const CLAIM_STANDING = 25;

/** Standing earned for handing someone a town. The loudest favour there is. */
export const CLAIM_STANDING_REWARD = 15;

/**
 * Experience for finishing a dungeon, per point of its difficulty.
 *
 * Deliberately large. Clearing a place is the single biggest thing a party does and the
 * one the rest of the game is arranged around — a reward that reads as *another few
 * kills* would say the opposite. A level-one character needs 1,000 to reach level two,
 * so a difficulty-3 ruin is most of a level for everybody.
 */
export const CLEAR_EXPERIENCE = 250;

/**
 * What a night in the open gives back, as a share of a character's whole.
 *
 * A quarter. Enough that stopping is worth the day, and nowhere near enough to make a bed
 * pointless — an inn is *whole again and the injuries closed*, and this is deliberately
 * neither. A camp that healed everything would turn every settlement in the world into a
 * shop, which is the opposite of what a settlement is for.
 *
 * A share of the **maximum** rather than of what is missing, so the night matters most to
 * whoever needs it most.
 */
export const CAMP_HEALTH = 0.25;

/** What each of the party learns as their base grows onto another tile of the land. */
const GROWTH_EXPERIENCE = 40;

/**
 * What a day on the road or at sea gives back by itself, and how far.
 *
 * Thirteen days under sail left everybody with the wounds they had put out with. Slow, and never
 * the whole of it: a camp is quicker, and the last of a hurt still wants a bed.
 */
export const ROAD_HEALTH = 0.08;
export const ROAD_HEALTH_UP_TO = 0.75;

/** What a party member wakes with in the gaol after a defeat — see `recoverFromDefeat`. */
export const GAOL_WAKE_HEALTH = 0.5;

/** A night is a night. The day is the whole of what a camp costs. */
export const CAMP_DAYS = 1;

/** How far a job is willing to send the party, in overworld tiles. */
export const QUEST_RADIUS = 24;

/** How many places a board draws from. More would mostly repeat. */
export const QUEST_SITES = 6;

/**
 * And for walking into somewhere nobody had been.
 *
 * Small, and per **place** rather than per tile: it exists so that exploring is not
 * strictly worse than fighting, not so that a player can farm the map. The charter asks
 * for multiple routes through the game, and until now experience had exactly one.
 */
export const DISCOVERY_EXPERIENCE = 60;

/**
 * And for taking one quarter of one floor.
 *
 * A fifth of clearing a whole dungeon at the same difficulty, which is roughly the
 * ratio between the fights: a captain is half a boss and there are up to four of them
 * per floor. Enough to be worth going after, nowhere near enough to make grinding
 * floors better than finishing the place.
 */
export const QUARTER_EXPERIENCE = 90;

/** What a night in camp risks, for the camp's map to roll (`PlayView.camp`). */
export interface CampTerms {
    /** The chance something finds the camp: the night's own, less the watch and the party's stealth. */
    odds: number;
    biome: Biome;
    /** The level of whatever comes: that of the land around (`MonsterLevels.ts`). */
    difficulty: number;
    season: Season;
}

export interface GameSessionState {
    party: Party | null;
    session: GameSession | null;
    world: World | null;
    members: Character[];
    charactersById: Map<string, Character>;
    availableCharacters: Character[];
    /**
     * Somebody the new-game screen has just made.
     *
     * The creator saves them itself, so this only has to put them where the chooser can
     * see them — without it the character a player just made is invisible until a reload,
     * which is exactly the context switch moving creation here was meant to end.
     */
    noteNewCharacter: (character: Character) => void;
    items: Item[];
    templates: Map<string, Room>;
    loading: boolean;
    error: string | null;
    /** A new run with this character, played under this rule for a fallen party (`GameSession.onDefeat`). */
    startNewGame: (characterId: string, onDefeat?: DefeatRule) => Promise<void>;
    /**
     * The opening story has been read, however it ended.
     *
     * Skipping and sitting through it are the same fact to the run: it has been offered.
     */
    finishPrologue: () => void;
    /**
     * Every game in storage, most recently played first.
     *
     * A party **is** a save — it has one session, that session names one world, and the
     * world is seeded from the party’s own id, so every party has always had its own
     * world. See `party/utils/Games.ts`.
     */
    games: SavedGame[];
    /** Put a different game in front of the player. */
    switchGame: (partyId: string) => void;
    /** Delete one: the party, its world, its session, and the people who were only in it. */
    removeGame: (partyId: string) => void;
    /** Rename one. A party’s name is its save’s name. */
    renameCurrentGame: (partyId: string, name: string) => void;
    /** Write what waits to be saved now; done when it is written. Before a backup is made (`features/backup`). */
    flushSession: () => Promise<void>;
    /** Let go of what waits to be saved: the game it is of has just been replaced by a backup. */
    forgetUnsaved: () => void;
    /** Games were added underneath, by a backup: the list is read again, and with `running` the game that is open too. */
    gamesChanged: (running: boolean) => Promise<void>;
    /** Put the new-game screen in front of the player without leaving the current run. */
    foundingGame: boolean;
    setFoundingGame: (founding: boolean) => void;
    /** `from` is the copy the save was made from, when it may be older than the newest — see `Rebase`. */
    saveSession: (session: GameSession, from?: GameSession) => Promise<void>;
    saveCharacter: (character: Character) => Promise<void>;
    /** Add found coin, in copper, to the shared purse. */
    addCoin: (copper: number) => void;
    /** Experience for something the whole party did. */
    awardParty: (amount: number, why: string) => void;
    /** Remember that a floor has had its boss placed. */
    recordBossPlaced: (key: string) => void;
    /** Remember that a dungeon has been finished. */
    recordLocationCleared: (locationId: string) => void;
    /** Put a newly minted item — a relic, a crafted piece — into the catalogue. */
    mintItem: (item: Item) => void;
    /** Boats and mounts the party owns, by id. */
    conveyances: string[];
    /** Buy one. False when the purse cannot cover it, or they already have it. */
    buyConveyance: (id: string) => boolean;
    /** Remember which creature holds which quarter of a floor. */
    recordCaptain: (characterId: string, quarter: string) => void;
    /** Remember that a quarter has been taken. */
    recordQuarterCleared: (quarter: string) => void;
    /** Quarters this party has taken. */
    clearedQuarters: string[];
    /** Dungeons this party has finished. */
    clearedLocationIds: string[];
    recruitCompanion: (companion: Character, alongside?: (session: GameSession) => GameSession) => boolean;
    discoverLocation: (location: WorldLocation) => void;
    /**
     * Go into a place. A base can be handed in with its record, for the moment of founding,
     * before the new base has reached the list of bases.
     */
    enterLocation: (location: WorldLocation, knownBase?: Base) => void;
    leaveLocation: () => void;
    /** In the live world: who has set upon the party on the open road, and whether they may at all. */
    roadFoes: Character[];
    setRoadFoes: React.Dispatch<React.SetStateAction<Character[]>>;
    liveRoad: React.MutableRefObject<boolean>;
    startEncounter: (
        biome: Biome,
        position: Position,
        travelled: GameSession,
        extraTags?: string[]
    ) => void;
    /** Characters benched at the guild. */
    reserveMembers: Character[];
    /** Move an active member to the reserve roster. */
    benchPartyMember: (characterId: string) => void;
    /** Swap an active member for one in reserve, keeping the formation slot. */
    swapPartyMember: (activeId: string, reserveId: string) => void;
    /**
     * Move somebody up or down the marching order.
     *
     * `-1` is towards the front. The order decides who walks at the head of the file,
     * where everybody stands when a fight begins, and therefore who is in reach of what
     * — so it is a tactical decision and there was no way to make it. `setMarchingOrder`
     * has existed and been tested since the party landed, and nothing had ever called
     * it.
     */
    movePartyMember: (characterId: string, by: -1 | 1) => void;
    /**
     * Bring somebody off the bench into a party that has room for them.
     *
     * The move the guild was missing. Benching and swapping were both there, and between
     * them they could not express *put them back*: a party of five with one on the bench
     * had to trade somebody out to get anybody in, so the only way to undo a bench was to
     * bench somebody else. That is not a rule anybody chose, it is a gap between two
     * functions.
     */
    recallPartyMember: (characterId: string) => void;
    /** Members carrying injuries that guild downtime would clear. */
    woundedMembers: Character[];
    /** Rest at the guild: clears injuries and restores health. Free (charter: no gold sink). */
    takeDowntime: () => void;
    /** The party's shared purse. */
    purse: Price;
    /** Commit a change to it — the one seam, so nothing writes `party.gold` directly. */
    setPurse: (purse: Price) => void;
    /** Bulk commodities the party is hauling, in loads, keyed by trade tag. */
    cargo: Record<string, number>;
    /** Commit a commodity trade: the load and the coin in one write. */
    commitTrade: (next: { cargo: Record<string, number>; purse: Price }) => void;
    /**
     * Take a room or have wounds tended: full recovery, at the cost of days and possibly
     * coin. False only when the purse cannot cover it.
     */
    restParty: (options: { days: number; cost?: Price }) => boolean;
    /** Add a hired mercenary, charging their fee. False if the party is full or broke. */
    hireCompanion: (hire: Character, cost?: Price, offerKey?: string) => boolean;
    /** Every active member is down. */
    partyDefeated: boolean;
    /** Wake in the gaol and escape — under the `'gaol'` rule only; see `GameSession.onDefeat`. */
    recoverFromDefeat: () => void;
    /** What a wipe costs in this run: the end of it, or the gaol. */
    defeatRule: DefeatRule;
    setDefeatRule: (rule: DefeatRule) => void;
    /**
     * Close a run whose party has fallen under the `'end'` rule: into the hall of fame, and
     * marked ended so it opens there from now on.
     */
    endRun: () => Promise<void>;
    /**
     * Work a node on the overland map once — see `features/gathering`. The party member with
     * the best chance does it; success or failure, it uses one of the node's harvests.
     */
    harvestNode: (node: ResourceNode) => void;
    /** The party's bases, oldest first — see `features/bases`. */
    bases: Base[];
    /**
     * Found a base where the party stands, spending a Base Charter. The ground is the
     * overland's, which only the overland hook holds. Says why not, when it cannot.
     */
    foundBase: (ground: FoundingGround, name?: string) => FoundingResult;
    /**
     * Save a changed base — a tile cleared or built — and recompile whichever of its maps the
     * session holds, changed chunks only.
     */
    updateBase: (base: Base) => void;
    /** One action of clearing on a tile of the base the party is in. `away` if nobody is beside it. */
    workBaseTile: (position: Position, seen?: string) => (ClearingStep & { interrupted?: boolean; uncovered?: boolean }) | { status: 'away' };
    /** What a tile of the base the party is in is, if it can be cleared now. */
    clearableHere: (position: Position) => TileKind | null;
    /** The tiles to clear, in order, to clear this one: across open ground from the cleared (`Clearing.clearingRoute`). */
    clearingRouteHere: (position: Position) => { route: Position[]; kind: TileKind } | null;
    /** One action of building a tile at the base the party is in. `away` if nobody is beside it. */
    workBuildTile: (position: Position, recipeId: string, choiceId: string, seen?: string) => BuildStep | { status: 'away' };
    /** Take a built tile down at the base the party is in. */
    takeDownBaseTile: (position: Position) => TakeDown;
    /** Give a building at the base the party is in a purpose, or take it away. Says what happened. */
    setBuildingPurpose: (buildingId: string, purpose: PurposeId | null) => string;
    /** Sleep in a bed at the base the party is in, for nothing. Says what happened. */
    restAtBase: () => string;
    /** Leave a member at the base the party is in (`bases/utils/Stationing.ts`). Says what happened. */
    stationAtBase: (characterId: string) => string;
    /** Take a member stationed at the base the party is in back into the party. Says what happened. */
    rejoinFromBase: (characterId: string) => string;
    /** Give a stationed member a role, or none: at the base the party is in, or any base by id. Says what happened. */
    setStationRole: (characterId: string, role: RoleId | null, baseId?: string) => string;
    /** Where a way between a base's layers at a place leads, in words (*Down to the first layer down*), if any. */
    stairsLabelAt: (position: Position) => string | null;
    /** Take a way between a base's layers. Says what happened. */
    takeBaseStairs: (position: Position) => string;
    /** The production tile at a place on the base's map that can be gathered by hand, by name, if any. */
    gatherableAt: (position: Position) => string | null;
    /** Gather by hand at a production tile, into the store. Says what happened. */
    gatherAtBase: (position: Position) => string;
    /** How much of a material the base's workshops leave in its store; `null` for no limit. */
    setBaseKeep: (itemName: string, count: number | null) => void;
    /** Plan a ghost at the base the party is in (`bases/utils/Blueprints.ts`). A refusal is logged. */
    planBaseTile: (position: Position, recipeId: string, choiceId: string) => 'planned' | 'refused';
    /** The tile planned at a place on the current map, if any: its recipe, material and name. */
    plannedAt: (position: Position) => { recipe: string; variant: string; name: string } | null;
    /** The raid under way on the layer the party is on, for its fight (`bases/utils/RaiderObjectives.ts`). */
    siegeHere: Siege | null;
    /** A tile raiders broke at a place on this map, with what mending it uses (`bases/utils/Breaking.ts`). */
    brokenHere: (position: Position) => { name: string; cost: string } | null;
    /** One action of the party's work mending a broken tile, from beside it. */
    repairBaseTile: (position: Position, seen?: string) => 'working' | 'built' | 'refused' | 'away';
    /** Where a clicked waypoint can take the party (`bases/utils/Waypoints.ts`). */
    waypointChoicesAt: (position: Position) => WaypointChoice[];
    /** Through a waypoint, from beside it: an action within the base, a day to another. */
    travelByWaypoint: (choice: WaypointChoice) => string;
    /** A courier route from a base, or another good on it, from anywhere (`bases/utils/Couriers.ts`). */
    addCourierRoute: (baseId: string, toBaseId: string, itemId: string, keep: number, by?: 'couriers' | 'ship') => string;
    /** A courier route, or one good on it, taken off a base. */
    removeCourierRoute: (baseId: string, routeId: string, itemId?: string) => string;
    /** The bases the party could go to now by the base waypoint it stands beside. */
    basesByWaypoint: () => Base[];
    /** A conveyance of the party's given to the base it is in, for a task (`bases/utils/Vehicles.ts`). Says what happened. */
    assignBaseVehicle: (baseId: string, conveyanceId: string, task: VehicleTask, routeId?: string) => string;
    /** A vehicle at the base the party is in, taken back into the party's set. */
    releaseBaseVehicle: (baseId: string, conveyanceId: string) => string;
    /** Try to tame the wild animal the party stands on (`bases/utils/Taming.ts`). */
    tameNode: (node: ResourceNode) => void;
    /** A farm animal bought from a drover or a shepherd, for its price. Says what happened. */
    buyAnimal: (kind: AnimalKind) => string;
    /** One of the party's animals penned at the base it is in (`bases/utils/Animals.ts`). Says what happened. */
    penPartyAnimal: (baseId: string, animalId: string) => string;
    /** The party's crest, picked once: its colours for its banners (`Party.crest`). Says what happened. */
    setPartyCrest: (colour: string, secondary: string) => string;
    /** The party id of a run started in this sitting, whose first map opens with *"Your journey begins."*. */
    newRunId: string | null;
    /** Deliver a supply contract from the store of the base the party is in (`bases/utils/Contracts.ts`). Says what happened. */
    deliverContract: (baseId: string, questId: string) => string;
    /** Deal with a visitor waiting at the base the party is in (`bases/utils/Visitors.ts`). Says what happened. */
    dealWithVisitor: (baseId: string, visitorId: string, deal: VisitorDeal) => string;
    /** Cancel a planned tile, by its queue key, at the base the party is in or any base by id. Says what happened. */
    cancelBasePlan: (key: string, baseId?: string) => string;
    /** Move a planned tile up (-1) or down (1) the queue, at the base the party is in or any base by id. */
    moveBasePlan: (key: string, by: -1 | 1, baseId?: string) => void;
    /** Give a base a new name. Says what happened. */
    renameBase: (baseId: string, name: string) => string;
    /** Save a building at the base the party is in as a template. Says what happened. */
    saveBlueprint: (buildingId: string) => string;
    /** Forget a template. */
    forgetBlueprint: (blueprintId: string) => void;
    /** Stamp a template down as ghosts at the base the party is in, its corner at `origin`. */
    stampBlueprintAt: (blueprintId: string, origin: Position) => 'placed' | 'refused';
    /** Who is stationed at the base the party is in, and where each stands (`null`: nowhere free). */
    stationedHere: StationedHere[];
    /** Everybody stationed at any of the party's bases. */
    stationedMembers: Character[];
    /** The base the party is standing in, if any. */
    baseHere: Base | null;
    /** Goods into or out of the base's store. Says what happened. */
    moveBaseGoods: (move: GoodsMove) => string;
    /** The base's store as one more pack for the Crafting tab, while at the base. */
    craftingStore: { holder: Character; onChange: (holder: Character) => void } | null;
    /** A conveyance the party has made rather than bought — a cart from the Crafting tab. */
    gainConveyance: (id: string) => void;
    /** True while escaping after a defeat. */
    captured: boolean;
    escapeCaptivity: () => void;
    /** Quests offered, taken and resolved. */
    quests: Quest[];
    dispositions: DispositionRecord;
    acceptQuest: (questId: string) => void;
    /**
     * Credit a kill against `defeat` tasks.
     *
     * Takes **what** was killed and **where**, because a task now names both — see
     * `recordDefeat`. Absent means *something, somewhere*, which credits every open
     * kill task and is the old behaviour.
     */
    recordQuestDefeat: (what?: { raceId?: string; locationId?: string | null; id?: string }) => void;
    /** Credit reaching a dungeon floor against "delve" tasks. */
    recordQuestDepth: (depth: number, after?: GameSession) => void;
    /** Pieces of the story the party has found (§7.8). */
    archive: string[];
    /** File a fragment just read. */
    recordFragmentFound: (fragmentId: string) => void;
    /** Set when this town could be taken, and for whom (§7.7). Null otherwise. */
    claimable: { holder: FactionId; claimant: FactionId } | null;
    /** Hand the settlement to the holder's rival. */
    claimSettlement: () => void;
    /** That this settlement has changed hands since the party last left it. */
    holderNews: string | null;
    /** Where the lamp is lit, once the party knows there is one. */
    lamp: { name: string; where: string } | null;
    /** Leave the road for a camp's map, where the party makes camp by the tent or the fire. */
    openCamp: () => void;
    /**
     * The night, slept: some health, all the focus, a day — then back to the road. Called once
     * the camp's map has rolled the night's odds and found it quiet (`PlayView`).
     */
    restAtCamp: () => void;
    /** While camped: the night's odds and who would come, for the camp's map to roll. */
    campTerms: CampTerms | null;
    /** Try a skill on a companion, out on the road. Nothing is spent. */
    tryAtCamp: (options: {
        useId: string; skillId: string; actorId: string; whoId: string;
    }) => void;
    /** Whose ground a tile is, or null while the party still cannot tell. */
    holderAt: (position: Position, locationId?: string | null) => string | null;
    /** Experience the party has been given, as log lines. Merged with the play log. */
    awards: PlayLogEntry[];
    /** Writes a line of the run's own into the log: what happens on the road, and in a sheet that is closed. */
    noteInLog: (text: string, tone?: PlayLogEntry['tone']) => void;
    /** The log as the save had it, when the game was opened (`usePlayLog`). */
    keptLog: PlayLogEntry[];
    /** Keeps the last lines of the log with the save. */
    keepLog: (partyId: string, lines: PlayLogEntry[]) => void;
    /** Essences the party holds, drawn from melted-down loot (§7.6). */
    essences: Record<string, number>;
    /** Melt an item down. False when the holder is not carrying it. */
    salvageItem: (holder: Character, item: Item) => boolean;
    /** What the Archive has taught them about what a thing can be melted into. */
    salvageKnowledge: SalvageKnowledge;
    /** Bind essences into gear. Null when the pouch cannot cover the recipe. */
    forgeItem: (crafter: Character, base: Item, recipe: Record<string, number>) => ForgeResult | null;
    refreshCollectedProgress: () => void;
    /**
     * Hand a finished job back, to whoever is standing in front of the party.
     *
     * `here` is what the caller can see — the settlement, and the trade of the person
     * being spoken to. Supplying it is what stops a quest closing itself in an empty
     * field; the conversation panel always can, and nothing else calls this.
     */
    completeQuest: (questId: string, here?: { locationId?: string | null; roles?: string[] }) => void;
    abandonQuest: (questId: string) => void;
    /**
     * Try a `skill` step with whoever in the party is best at it.
     *
     * Returns what happened so the caller can say it out loud. A failure costs a day
     * and nothing else: the charter rules out dead ends, and a step that could be
     * *spent* by failing would be one.
     */
    attemptSkill: (questId: string) => {
        who: string; skill: string; rolled: number; needed: number; passed: boolean;
        /** The arithmetic, ready to say: *"47 + 35 = 82 against 65"*. */
        said: string
    } | null;
    /** Credit talking to somebody of a given trade against a `speak` step. */
    recordConversation: (role?: string) => void;
    /** Discovered places the party can return to directly, nearest first (§7.11). */
    fastTravelDestinations: FastTravelDestination[];
    /** False inside a location or mid-encounter — leave first, then travel. */
    canFastTravel: boolean;
    /** Set out for a discovered location. Costs days, never fails. */
    fastTravelTo: (location: WorldLocation) => void;
    reload: () => Promise<void>;
}

/** The layout a town was made with when the party first came there: the first one, if its map does not say. Nothing for a new town. */
const layoutOfTown = (session: GameSession, locationId: string): number | undefined => {
    const map = (session.mapInstances ?? []).find(one => one.locationId === locationId && one.id.startsWith('city_'));
    return map ? map.layout ?? 1 : undefined;
};

/**
 * The version each floor of a dungeon is drawn by. One that somebody has been on keeps that it was made with: the
 * first, if its map does not say. Every other one, and every floor of a dungeon nobody has been in, gets the newest.
 */
const layoutOfFloors = (session: GameSession, locationId: string) => {
    const floors = new Map((session.mapInstances ?? []).filter(one => one.locationId === locationId).map(one => [one.id, one]));
    return (mapId: string): number | undefined => {
        const map = floors.get(mapId);
        if (!map) return undefined;
        const seen = map.id === session.currentMapInstanceId || map.entities.length > 0
            || map.rooms.some(room => room.exploredCells.length > 0 || room.consumedPlacements.length > 0);
        return map.layout ?? (seen ? 1 : undefined);
    };
};

/**
 * Rebuild the Room template behind a generated map.
 *
 * Generated maps have two halves that live in different places: the `MapInstance` is
 * runtime state saved with the session (ADR-004), while the `Room` template it points at
 * was only ever held in React state. A reload therefore restored the instance but not its
 * template — and `buildMapGrid` drops a room whose template is missing, so every cell
 * resolved to null and the whole map rendered as void. A black rectangle where a town
 * should be.
 *
 * Regenerating is the right repair rather than persisting the template: generation is pure
 * in the location's seed (ADR-005), so this reproduces the identical room, id and all.
 * Storing it as well would add a second source of truth that could drift from the seed.
 */
const generateLocationMap = (location: {
    id: string;
    name: string;
    kind: string;
    seed: number;
    difficulty: number;
    factionId?: string;
    biome?: string;
    traits?: SettlementTraits;
    population?: number;
    shore?: 'on' | 'beside';
    river?: 'on' | 'beside';
},
    library?: ElementLibrary,
    underground?: ElementLibrary,
    /** The party's bases, for a base — whose map is built from its record. */
    bases?: Base[],
    /** For a town the party has been in: the layout it was made with (`MapInstance.layout`). */
    layout?: number,
    /** And for a dungeon, that of each of its floors. */
    floorLayouts?: (mapId: string) => number | undefined
): { room: Room; instance: MapInstance; rooms: Room[]; instances: MapInstance[] } | null => {
    /*
     * A point of interest is built as a ruin.
     *
     * `poi` was a declared `LocationKind` with nothing in the codebase producing one and
     * nothing handling one, so this branch returned null and the caller quietly did
     * nothing — which is to say the Enter button on a point of interest would have been
     * dead. The calling-house is the first thing in the game to actually be one, and a
     * story's destination that cannot be walked into is worse than no destination.
     *
     * Underground rather than a town, and the fiction is the argument as much as the
     * machinery is: *a low building with no windows and a great many chimneys, and one of
     * them is not a chimney.* You go down. Its difficulty is `MAX_DANGER` wherever the
     * world put it, so it builds as the hardest ruin in the game and gets a boss on the
     * bottom floor like any other — which is the vision's *"the next major story boss"*
     * arriving through machinery that already exists rather than through a special case.
     */
    /*
     * A base is built from its own seed and biome, not from the element library: it is the
     * party's ground, not a place the world put there. See `bases/data/BaseMap.ts`.
     */
    if (location.kind === 'base') {
        /* Built from the record — what the party has changed, too. Without one, nothing. */
        const base = bases?.find(one => one.id === location.id);
        return base ? buildBaseMap(base) : null;
    }

    const asDungeon = location.kind === 'dungeon' || location.kind === 'poi';
    if (location.kind !== 'city' && !asDungeon) return null;

    const shared = {
        rng: createRng(location.seed).derive(location.kind),
        locationId: location.id,
        name: location.name.replace(/^the /i, 'The '),
        difficulty: location.difficulty
    };

    // A dungeon comes back as several levels joined by stairways; a town is a single map.
    // Normalising both to a list here keeps the caller from caring which it asked for.
    /*
     * The biome goes down with it, exactly as it does for a town.
     *
     * What is above decides what the rock is doing (§9): a dungeon under a swamp floods, one
     * under a mountain has crystal and heat in it. And it has to be an *input* rather than
     * something looked up later, for the same reason the town's is — a reload that could not
     * see it would rebuild a different place on the same seed.
     */
    if (asDungeon) {
        return buildDungeonInstance({
            /*
             * A point of interest is stacked like a mine, and the lore is the argument.
             *
             * The Deep Works chapter opens *"the workings under the hills were not mines"*,
             * and its inventory — chain, lamp oil, ninety days of bread — ends *"nothing on
             * this list is for digging."* Something built to look like a mine and used for
             * keeping is exactly what the calling-house is, and a mine is the narrowest
             * constructed origin in the table, so the same room count falls into more
             * storeys: measured over thirty worlds the median depth goes from 2 floors to
             * 6, and the worlds where the whole ending is a single floor from 9 in 30 to 5.
             *
             * Not to zero, and that is honest rather than ignored — the room count itself is
             * drawn, and a world that draws a small one gets a short, very hard ending. It
             * is at `MAX_DANGER` wherever it stands, so short is not the same as easy.
             */
            ...(location.kind === 'poi' ? { stackAs: 'mine' } : {}),
            ...shared,
            biome: location.biome as Biome | undefined,
            library: underground,
            layout: floorLayouts
        });
    }

    /*
     * Everything a town's shape depends on has to be an input here, or a reload rebuilds a
     * different settlement than the one that was saved: who holds it, what land it stands on,
     * and — since the buildings are the player's own library now — which elements exist.
     */
    const city = buildCityInstance({
        ...shared,
        faction: location.factionId as FactionId | undefined,
        biome: location.biome,
        traits: location.traits,
        population: location.population,
        shore: location.shore,
        river: location.river,
        library,
        layout
    });
    /*
     * A settlement is several maps now, exactly as a dungeon is (Step 8 of the town plan).
     *
     * `buildCityInstance` already returns them the way `buildDungeonInstance` does, so there is
     * nothing to normalise here any more — which is the whole reason districts were built on the
     * machinery that was already carrying multi-floor dungeons.
     */
    return city;
};

/**
 * Every `Room` template a stored session needs, rebuilt from scratch.
 *
 * This is the one place `templates` is built wholesale, so whatever it misses is a map that
 * draws as a single black tile — `buildMapGrid` drops a room whose template is missing, the
 * bounds collapse to one cell, and the party is left staring at a void rectangle.
 *
 * It used to restore the starter rooms plus whatever `currentLocation` named, which covers a
 * town and a dungeon and nothing else. Two maps in the game are not locations:
 *
 * - **The gaol** (`CAPTURED_LOCATION_ID`), which the party wakes in after a wipe. Worse,
 *   `recoverFromDefeat` deliberately sets `currentLocation: null`, so there was nothing to
 *   rebuild from even in principle. Losing a fight and then losing the escape map is exactly
 *   the hard-fail the charter forbids.
 * - **An ambush** (`ENCOUNTER_LOCATION_ID`), which happens on the open road rather than at a
 *   place, and had the same gap.
 *
 * Both are recovered here. Nothing is persisted to do it: the gaol is a hand-authored
 * set-piece and an ambush map is pure in the seed on its own instance (ADR-005), so
 * regenerating reproduces them exactly rather than adding a second source of truth.
 */
/**
 * Rebuild every room the run needs, and hand back the instances that came with them.
 *
 * The instances used to be thrown away, and that discarded half was the bug behind three
 * separate reports. A generated location is rebuilt from its seed here; its `MapInstance` is
 * loaded from the save. Keeping the rebuilt **rooms** and the saved **connections** means the
 * floor plan moves and the stairway coordinates do not — so the staircase you can see does
 * nothing and a patch of bare floor four tiles away takes you down. Both are behaving
 * correctly; they are answering to different maps.
 *
 * See `refreshConnections`, which is what the caller does with these.
 */
const restoreTemplates = (
    session: GameSession | null,
    library?: ElementLibrary,
    underground?: ElementLibrary,
    bases?: Base[]
): { rooms: Room[]; instances: MapInstance[] } => {
    const rooms: Room[] = [...STARTER_ROOMS];
    const instances: MapInstance[] = [];

    /*
     * The gaol, unconditionally.
     *
     * Set-pieces with no inputs, so this costs three small array builds and removes a whole
     * class of failure — including the awkward one where the party is captured *while* the
     * page is reloading and the map they need does not exist yet.
     */
    rooms.push(...buildAllPrisonRooms());

    if (!session) return { rooms, instances };

    // Every level of the current location, not only the floor the party is standing on: a
    // reload part-way down a dungeon still has to be able to walk back up.
    if (session.currentLocation) {
        const built = generateLocationMap(session.currentLocation, library, underground, bases,
            layoutOfTown(session, session.currentLocation.id), layoutOfFloors(session, session.currentLocation.id));
        rooms.push(...(built?.rooms ?? []));
        instances.push(...(built?.instances ?? []));

        /*
         * And at a base, every layer below the surface the run has been down to: a reload part
         * way down a mine has to be able to climb back up (`bases/utils/Layers.ts`).
         */
        const here = session.currentLocation;
        const base = here.kind === 'base' ? bases?.find(one => one.id === here.id) : undefined;
        if (base) {
            (session.mapInstances ?? [])
                .filter(one => one.locationId === base.id && isBaseMapInstance(one) && one.level > 0)
                .forEach(one => {
                    const layer = buildBaseMap(base, one.level);
                    rooms.push(...layer.rooms);
                    instances.push(layer.instance);
                });
        }
    }

    // Any ambush map the run is carrying. Usually none, occasionally the one the party is
    // standing in the middle of.
    (session.mapInstances ?? []).forEach(instance => {
        const room = rebuildEncounterRoom(instance) ?? rebuildCampRoom(instance);
        if (room) rooms.push(room);
    });

    return { rooms, instances };
};

/**
 * Give a newly joined member a token on whichever map the party is standing on.
 *
 * Without this a recruit or a hire existed only in the roster: no entity, so no marker on
 * the map and no place in the single file the party walks in.
 */
const withMemberOnMap = (session: GameSession, characterId: string): GameSession => {
    const current = getCurrentMap(session);
    if (!current) return session;
    return updateMapInstance(session, addPartyMemberToMap(current, characterId));
};

const orderMembers = (party: Party, charactersById: Map<string, Character>): Character[] =>
    party.marchingOrder
        .map(id => charactersById.get(id))
        .filter((character): character is Character => character !== undefined);

export const useGameSession = (): GameSessionState => {
    const [party, setParty] = useState<Party | null>(null);
    const [session, setSession] = useState<GameSession | null>(null);
    /** The last session saved or loaded, ahead of the render — see `saveSession`. */
    const latestSession = useRef<GameSession | null>(null);
    /*
     * Before any effect of the play view inside: what the view saves on arrival is newer than what was
     * just drawn. As a plain effect this came after it and put the older copy back, and the next save
     * was made on top of that: a job's quarry was announced on a floor and never there.
     */
    useLayoutEffect(() => { latestSession.current = session; }, [session]);
    /** Every list of floors that a later save has replaced, so an older copy cannot bring one back. */
    const replacedFloors = useRef<WeakSet<object>>(new WeakSet());
    const [world, setWorld] = useState<World | null>(null);
    const [members, setMembers] = useState<Character[]>([]);
    const [charactersById, setCharactersById] = useState<Map<string, Character>>(new Map());
    /* The latest, for what a fight asks in the middle of a turn (`siegeHere`). */
    const charactersByIdRef = useRef(charactersById);
    charactersByIdRef.current = charactersById;
    const [availableCharacters, setAvailableCharacters] = useState<Character[]>([]);

    /**
     * Put somebody the new-game screen just made into the list it is showing.
     *
     * Idempotent on id, because the creator saves them and this is only the copy on screen
     * — running it twice must not produce two of somebody.
     */
    const noteNewCharacter = useCallback((character: Character) => {
        setAvailableCharacters(previous => previous.some(one => one.id === character.id)
            ? previous
            : [...previous, character]);

        setCharactersById(previous => new Map(previous).set(character.id, character));
    }, []);
    const [items, setItems] = useState<Item[]>([]);
    /**
     * Experience the party has been given, as lines for the log.
     *
     * Kept here rather than pushed at the play log, which belongs to another hook. See the
     * note in `awardParty`.
     */
    const [awards, setAwards] = useState<PlayLogEntry[]>([]);
    /* One run's awards are not another's — switching games starts the list again. */
    useEffect(() => { setAwards([]); }, [party?.id]);
    const noteInLog = useCallback((text: string, tone: PlayLogEntry['tone'] = 'info') => {
        setAwards(previous => [...previous, logEntry(text, tone)].slice(-LOG_LIMIT));
    }, []);
    const [keptLog, setKeptLog] = useState<PlayLogEntry[]>([]);
    /* What is to be written with the next save, by run: a save of one run may still wait while another is opened. */
    const logToKeep = useRef(new Map<string, PlayLogEntry[]>());

    /*
     * The party's bases, from their own store — see `bases/utils/BaseStorage.ts`. Read
     * whenever the game changes; a game whose bases cannot be read plays on without them.
     */
    const [bases, setBases] = useState<Base[]>([]);
    useEffect(() => {
        if (!party?.id) {
            setBases([]);
            return;
        }
        let live = true;
        BaseStorage.getBasesForParty(party.id)
            .then(found => { if (live) setBases(found); })
            .catch(loadError => {
                console.error('Failed to read bases:', loadError);
                if (live) setBases([]);
            });
        return () => { live = false; };
    }, [party?.id]);

    /**
     * Keep a base's record: in the list, in place, and in its store. Every change to a base —
     * a chunk discovered, a tile cleared or built — goes through here, so each is saved as
     * it happens.
     */
    /*
     * The bases as they are this moment, ahead of the render — clearing works a tile an action
     * at a time, faster than state settles, and each action has to build on the last.
     */
    const basesRef = useRef<Base[]>([]);
    useEffect(() => { basesRef.current = bases; }, [bases]);

    const persistBase = useCallback((base: Base) => {
        basesRef.current = basesRef.current.some(one => one.id === base.id)
            ? basesRef.current.map(one => (one.id === base.id ? base : one))
            : [...basesRef.current, base];
        setBases(previous => previous.some(one => one.id === base.id)
            ? previous.map(one => (one.id === base.id ? base : one))
            : [...previous, base]);
        void BaseStorage.saveBase(base).catch(saveError =>
            console.error('Failed to save the base:', saveError));
    }, []);
    /*
     * A base founded before bases knew their world is given it, once both are read: ground it
     * uncovers from now on follows the overland, and the overland shows the tiles its cleared
     * ground reaches (`bases/utils/Overland.adoptWorld`). What it has drawn already is kept.
     */
    useEffect(() => {
        if (!world) return;
        basesRef.current.filter(one => one.worldSeed === undefined).forEach(one => {
            persistBase(adoptWorld(one, world.seed, basesRef.current));
        });
    }, [world?.seed, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    const [templates, setTemplates] = useState<Map<string, Room>>(new Map());

    /**
     * The building blocks towns are generated from, read out of the room catalogue.
     *
     * Held in state rather than imported, because the whole point is that it is the *player's*
     * library: a design edited there changes the next town generated from it.
     */
    /**
     * Every building block in the player's library, as rooms.
     *
     * Held as rooms rather than as a built library because there are two libraries over the
     * same set — a settlement may not build a crypt and a dungeon may not build an inn — and
     * keeping one source with two views is the only arrangement in which they cannot disagree.
     */
    const [elementRooms, setElementRooms] = useState<Room[]>([]);

    const elements = useMemo(() => buildElementLibrary(elementRooms, 'town'), [elementRooms]);
    const dungeonElements = useMemo(
        () => buildElementLibrary(elementRooms, 'dungeon'),
        [elementRooms]
    );
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    /** Quests and dispositions live on the session — runtime state (ADR-004). */
    const quests = useMemo(() => session?.quests ?? [], [session]);
    const dispositions = useMemo(() => session?.dispositions ?? {}, [session]);


    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [characters, parties, scores, catalog, designs] = await Promise.all([
                CharacterStorage.getAllCharacters(),
                PartyStorage.getAllParties(),
                /*
                 * Only to say who has fallen — see `canFound`. A hall that cannot be read
                 * costs nobody their game, so a failure reads as nobody fallen.
                 */
                ScoreStorage.getAllScores().catch(scoreError => {
                    console.error('Failed to read the hall of fame:', scoreError);
                    return [];
                }),
                EnhancedItemStorage.loadItemsWithValidation(),
                /*
                 * The building blocks towns and dungeons are made of, read from the asset
                 * file, `rooms.json`.
                 *
                 * This used to read its own IndexedDB store and seed it with
                 * whatever designs were missing — additively, on id, so an edited inn stayed
                 * edited. That merge existed because storage owned the library and the
                 * in-app screens wrote into it. Nothing in the game writes designs now, so there is
                 * nothing to merge: the file is the library.
                 */
                loadCatalogue<Room>('rooms.json', () => [
                    ...allBuiltIns(),
                    ...BUILT_IN_DUNGEON_ELEMENTS
                ])
            ]);

            setElementRooms(designs);

            const library = buildElementLibrary(designs, 'town');
            const underground = buildElementLibrary(designs, 'dungeon');

            const byId = new Map(characters.map(character => [character.id, character]));

            const activeParty = parties
                .slice()
                .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] ?? null;

            const activeSession = activeParty
                ? await SessionStorage.getSessionForParty(activeParty.id)
                : null;
            const activeWorld = activeSession
                ? await WorldStorage.getWorldById(activeSession.worldId)
                : null;

            /*
             * Anybody left inside a wall by a change to a generator is put back on the floor.
             *
             * Here rather than only on entering a location, because a party that is *already*
             * inside one cannot leave: `canLeaveHere` wants them standing on the exit, and a
             * party walled in cannot walk to it. A run in that state is unrecoverable, which
             * is the one thing the charter does not allow.
             *
             * The templates have to be rebuilt before the check, because the whole question is
             * "where are the walls *now*" — see `freeStranded`.
             */
            /*
             * The party's bases, before anything is rebuilt: a party standing in a base needs its
             * record to rebuild the ground under it. Bases that cannot be read cost nobody the game.
             */
            const activeBases = activeParty
                ? await BaseStorage.getBasesForParty(activeParty.id).catch(baseError => {
                    console.error('Failed to read bases:', baseError);
                    return [] as Base[];
                })
                : [];
            /*
             * And a member both in the party and stationed — a change of station half saved —
             * is in the party: see `Stationing.reconcileStations`.
             */
            const reconciled = activeParty ? reconcileStations(activeParty, activeBases) : [];
            reconciled.forEach(fixed => {
                void BaseStorage.saveBase(fixed).catch(baseError =>
                    console.error('Failed to put a base’s stations right:', baseError));
            });
            const loadedBases = activeBases.map(base => reconciled.find(one => one.id === base.id) ?? base);
            setBases(loadedBases);

            const restored = restoreTemplates(activeSession, library, underground, loadedBases);
            const byTemplate = new Map(restored.rooms.map(room => [room.id, room]));

            /*
             * A base's map is rebuilt from its record, chunk by chunk, so the rooms a save
             * remembers are replaced by the ones the record makes now. Done first, so the
             * repairs below see the real ground. A base's map is many rooms, and the stranding
             * repair reads only the first, so a base is left out of it: its cleared ground is
             * always walkable.
             */
            const freshBases = new Map(restored.instances
                .filter(isBaseMapInstance).map(instance => [instance.id, instance]));
            const withBases = activeSession ? {
                ...activeSession,
                mapInstances: activeSession.mapInstances.map(instance => {
                    const fresh = freshBases.get(instance.id);
                    return fresh ? refreshBaseMap(instance, fresh) : instance;
                })
            } : null;

            /*
             * Three repairs, in the order one depends on the next.
             *
             * A `MapInstance` is persisted runtime state and the map under it is rebuilt from
             * its seed, so a save and its geometry drift apart every time either generator
             * changes. Fixing a generator fixes every map built from now on and not one the
             * player is standing in; these three are what close that gap.
             *
             * 1. `refreshConnections` — the **ways through** come from the rebuilt map, so a
             *    stairway is where the floor plan says it is rather than where it used to be.
             * 2. `freeStranded` — the **entities** are moved onto ground that exists.
             * 3. `unshareConnections` — a backstop for a map with no rebuilt counterpart,
             *    which refreshing cannot help and which must still not double-book a cell.
             */
            const refreshed = withBases ? {
                ...withBases,
                mapInstances: unshareConnections(
                    refreshConnections(withBases.mapInstances, restored.instances)
                        .map(instance => (isBaseMapInstance(instance) ? instance : freeStranded(instance, byTemplate)))
                )
            } : null;

            /*
             * 4. And a party standing in a town quarter that no longer exists is brought to the
             *    middle of town.
             *
             * A large settlement is divided into quarters by the extent it covers, and a change
             * to that division (2026-10-09: even tiles, thin ones folded in) can leave a town
             * with fewer quarters than a save remembers. A party saved inside one of the ones
             * that went would be on a map with nothing under it. They arrive at the core, the
             * way they would walking in.
             */
            const current = refreshed
                ? refreshed.mapInstances.find(map => map.id === refreshed.currentMapInstanceId)
                : undefined;
            const lostQuarter = refreshed && current && activeParty
                && refreshed.currentLocation?.kind === 'city'
                && !byTemplate.has(current.rooms[0]?.roomTemplateId ?? '');
            const core = lostQuarter
                ? refreshed.mapInstances.find(map =>
                    map.locationId === current.locationId && map.level === 0
                    && byTemplate.has(map.rooms[0]?.roomTemplateId ?? ''))
                : undefined;

            const relocated = refreshed && current && core && activeParty ? {
                ...refreshed,
                currentMapInstanceId: core.id,
                mapInstances: refreshed.mapInstances.map(map => {
                    if (map.id === core.id) return placePartyOnMap(map, byTemplate, activeParty.marchingOrder);
                    if (map.id === current.id) {
                        return { ...map, entities: map.entities.filter(one => one.faction !== 'party') };
                    }
                    return map;
                })
            } : refreshed;

            /* 5. And the quarters the town no longer has are forgotten — see `dropLostQuarters`. */
            const repaired = relocated ? {
                ...relocated,
                /* Jobs from before their givers were real people get the people of their towns. */
                quests: settleGivers(relocated.quests ?? [], relocated.mapInstances, byTemplate, relocated.seed),
                mapInstances: dropLostQuarters(
                    relocated.mapInstances, restored.instances, relocated.currentMapInstanceId)
            } : relocated;

            /*
             * Coin a member walked in with joins the shared purse.
             *
             * Here because this is the one seam every route into a party passes through —
             * founding, hiring, recruiting, swapping in from the reserve. See
             * `party/utils/Purse.ts` for why it is absorbed on load rather than at each.
             */
            const absorbed = activeParty ? absorbStartingGold(activeParty, byId) : null;
            const withPurse = absorbed ? absorbed.party : null;

            /*
             * And anybody who joined with a level they never had.
             *
             * Hires and road companions were made at level 1 and labelled with their level —
             * a level-5 gnome sorcerer with a level-1 body and spells. Worse, their experience
             * stayed at nothing, and the level is worked out from experience whenever some is
             * awarded, so the first fight would have dropped them to level 1. A member whose
             * experience is short of their level is levelled properly to it now (see
             * `advanceToLevel`), once, and saved.
             */
            [...(withPurse?.memberIds ?? []), ...(withPurse?.reserveIds ?? [])].forEach(id => {
                const member = byId.get(id);
                const fixed = member ? relevelled(member) : null;
                if (!fixed) return;

                byId.set(id, fixed);
                void CharacterStorage.saveCharacter(fixed).catch(saveError =>
                    console.error('Failed to save a relevelled member:', saveError));
            });

            /* And whoever holds a bow in the hand, or a trident in the off hand, from before those had rules (`Hands.ts`). */
            [...(withPurse?.memberIds ?? []), ...(withPurse?.reserveIds ?? [])].forEach(id => {
                const member = byId.get(id);
                const moved = member ? withSettledHands(member, wornItem) : null;
                if (!moved) return;
                byId.set(id, moved);
                void CharacterStorage.saveCharacter(moved).catch(saveError => console.error('Failed to save a member with their hands settled:', saveError));
            });

            /* And a party whose tokens on the map no longer say who is there, or who is on their feet. */
            const mapNow = repaired && !repaired.turnState ? getCurrentMap(repaired) : null;
            const agreed = mapNow && withPurse ? partyAsItIs(mapNow, withPurse.marchingOrder.filter(id => byId.has(id)), byId) : null;
            if (activeWorld) knowStart(activeWorld);
            const standing = repaired && agreed && agreed !== mapNow ? updateMapInstance(repaired, agreed) : repaired;
            const settled = standing && withLandLevel(standing, activeWorld?.origin);

            setParty(withPurse);
            latestSession.current = settled;
            setSession(settled);
            setKeptLog(settled?.log ?? []);
            setWorld(activeWorld);
            setCharactersById(byId);
            setMembers(withPurse ? orderMembers(withPurse, byId) : []);
            /*
             * Who could found a new game: the library, minus anybody already out.
             *
             * This was every non-monster character in storage, which was right while
             * there could only be one run. With several, it listed the other games’
             * companions as people you could set out as.
             *
             * And minus anybody in the hall of fame, for good: a founder whose party fell
             * under the `'end'` rule is dead, and stays so after their game is deleted.
             */
            setAvailableCharacters(canFound(characters, parties, scores.map(score => score.hero.id)));
            setItems(catalog);

            setTemplates(byTemplate);

            /* Persist the repair, so it is done once rather than on every load. */
            if (settled && settled !== activeSession) {
                void SessionStorage.saveSession(settled).catch(saveError =>
                    console.error('Failed to save repaired session:', saveError));
            }

            /*
             * Persist the transfer, purse first.
             *
             * The order matters if only one write lands: a saved purse and an uncleared
             * character gives the player the money twice, a cleared character and an
             * unsaved purse loses it. Neither is good and the second is worse — the
             * charter would rather be generous than quietly take something away.
             */
            if (absorbed && absorbed.carriers.length > 0 && withPurse) {
                void PartyStorage.saveParty(withPurse)
                    .then(() => Promise.all(
                        absorbed.carriers.map(carrier => CharacterStorage.saveCharacter(carrier))
                    ))
                    .catch(saveError => console.error('Failed to bank starting gold:', saveError));
            }
        } catch (loadError) {
            console.error('Failed to load game session:', loadError);
            setError('Could not load your saved game. Check the console for details.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    /* ---- More than one game ------------------------------------------- */

    const [games, setGames] = useState<SavedGame[]>([]);

    /**
     * Whether the player has asked for the new-game screen.
     *
     * Needed because the screen used to appear only when there was no party at all. With
     * several saves, *begin another one* is a thing you ask for while a run is loaded,
     * so it is a piece of intent rather than a consequence of the data being empty.
     */
    const [foundingGame, setFoundingGame] = useState(false);

    /** The list, rebuilt whenever the run changes — which is when it can have changed. */
    const refreshGames = useCallback(async () => {
        try {
            setGames(await listGames());
        } catch (listError) {
            console.error('Failed to list games:', listError);
        }
    }, []);

    useEffect(() => { void refreshGames(); }, [refreshGames, party?.id, session?.dayNumber]);

    /**
     * Put a different game in front of the player.
     *
     * A save of the chosen party, then a reload. The save is the switch: *most recently
     * played* is what the load path has always meant by active, so choosing to play a
     * game and playing it are the same fact — and a second "current game" pointer would
     * be a second thing to keep in step with this one.
     */
    const switchGame = useCallback((partyId: string) => {
        const chosen = games.find(one => one.party.id === partyId);
        if (!chosen) return;

        setFoundingGame(false);

        void (async () => {
            try {
                await switchTo(chosen.party);
                await load();
                await refreshGames();
            } catch (switchError) {
                console.error('Failed to switch game:', switchError);
                setError('Could not open that game. Check the console for details.');
            }
        })();
    }, [games, load, refreshGames]);

    const removeGame = useCallback((partyId: string) => {
        const doomed = games.find(one => one.party.id === partyId);
        if (!doomed) return;

        void (async () => {
            try {
                await deleteGame(doomed);
                /*
                 * Reloaded rather than spliced out of the list.
                 *
                 * Deleting the game you are *in* has to put you somewhere, and the load
                 * path already knows where: the next most recently played, or the
                 * new-game screen if that was the last one.
                 */
                await load();
                await refreshGames();
            } catch (deleteError) {
                console.error('Failed to delete game:', deleteError);
                setError('Could not delete that game. Check the console for details.');
            }
        })();
    }, [games, load, refreshGames]);

    const renameCurrentGame = useCallback((partyId: string, name: string) => {
        const chosen = games.find(one => one.party.id === partyId);
        if (!chosen) return;

        void (async () => {
            try {
                await renameGame(chosen.party, name);
                if (party?.id === partyId) {
                    setParty(current => (current ? { ...current, name: name.trim() || current.name } : current));
                }
                await refreshGames();
            } catch (renameError) {
                console.error('Failed to rename game:', renameError);
            }
        })();
    }, [games, party?.id, refreshGames]);

    /*
     * The run started in this sitting, if one was: only its first map opens with *"Your journey
     * begins."* (`usePlaySession`). Every other map, a reload's included, carries the log on or
     * starts it empty (the Phase 1 playtest read the line on founding a base).
     */
    const [newRunId, setNewRunId] = useState<string | null>(null);

    const startNewGame = useCallback(async (characterId: string, onDefeat?: DefeatRule) => {
        const character = availableCharacters.find(c => c.id === characterId);
        if (!character) {
            setError('That character could not be found.');
            return;
        }
        try {
            const newParty = createSoloParty(characterId, `${character.name}'s Journey`);
            await PartyStorage.saveParty(newParty);

            // Every run gets its own unbounded world, seeded from the party (ADR-010).
            const newWorld = createWorld({ seed: hashSeed(newParty.id) });
            await WorldStorage.saveWorld(newWorld);

            await SessionStorage.saveSession({
                ...buildStarterSession({
                    partyId: newParty.id,
                    seed: hashSeed(newParty.id),
                    memberIds: newParty.memberIds,
                    worldId: newWorld.id,
                    worldPosition: newWorld.origin
                }),
                ...(onDefeat ? { onDefeat } : {})
            });
            setFoundingGame(false);
            setNewRunId(newParty.id);
            await load();
            await refreshGames();
        } catch (saveError) {
            console.error('Failed to start a new game:', saveError);
            setError('Could not start a new game. Check the console for details.');
        }
    }, [availableCharacters, load, refreshGames]);

    /** Optimistic: update local state immediately, persist in the background. */
    /**
     * ---- Writing the run to disk, coalesced -------------------------------------
     *
     * Every change to the session used to be its own awaited write, and that is not a
     * theoretical cost. Measured: a roadside ambush wrote the session **twenty-one**
     * times, once per action, and a ten-floor dungeon the party has fully explored
     * serialises to 146 kB of map instances — so one fight was three megabytes through
     * the structured clone, on the main thread, between swings.
     *
     * It grew that way honestly: untouched, those same ten floors are 6.9 kB. The fog of
     * war is 95% of the difference, because remembering where the party has walked is
     * remembering **a floor’s worth of cells**. The write pattern was fine until
     * something made the payload large, which is the usual way this goes wrong.
     *
     * So: React state still changes on the instant — nothing about how the game reads or
     * behaves is deferred — and the **disk** write waits for a short lull. A fight
     * lands one write instead of twenty-one.
     */

    /** How long the run has to be quiet before it is written. */
    const SAVE_QUIET = 400;

    /**
     * And the longest it may go unwritten regardless.
     *
     * The bound on what a crash costs. Three seconds is a swing and a step; without it,
     * a player holding a movement key could keep the run out of storage indefinitely,
     * which is the failure mode a plain trailing debounce has and nobody notices until
     * it matters.
     */
    const SAVE_LATEST = 3000;

    const pendingSave = useRef<GameSession | null>(null);
    const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastSaved = useRef<number>(0);

    const flushSession = useCallback(async (): Promise<void> => {
        if (saveTimer.current) {
            clearTimeout(saveTimer.current);
            saveTimer.current = null;
        }

        const waiting = pendingSave.current;
        pendingSave.current = null;
        if (!waiting) return;
        const log = logToKeep.current.get(waiting.partyId);
        const due = log ? { ...waiting, log } : waiting;

        lastSaved.current = Date.now();
        await SessionStorage.saveSession(due).catch(saveError =>
            console.error('Failed to save session:', saveError));
    }, []);

    const forgetUnsaved = useCallback(() => {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = null;
        pendingSave.current = null;
    }, []);

    const gamesChanged = useCallback(async (running: boolean): Promise<void> => {
        if (running) {
            /* Most recently played is what opens, and a game brought back may have been played since this one. */
            const mine = party && await PartyStorage.getPartyById(party.id);
            if (mine) await switchTo(mine);
            await load();
        }
        await refreshGames();
    }, [party, load, refreshGames]);

    /*
     * Nothing in flight is ever dropped.
     *
     * Unmount covers leaving the map for the character sheet or the guild; the page
     * events cover closing the tab and switching away on a phone. `pagehide` rather than
     * `beforeunload` alone, because the latter does not fire on mobile Safari at all.
     */
    useEffect(() => {
        const onHide = () => flushSession();
        window.addEventListener('pagehide', onHide);
        window.addEventListener('beforeunload', onHide);

        return () => {
            window.removeEventListener('pagehide', onHide);
            window.removeEventListener('beforeunload', onHide);
            flushSession();
        };
    }, [flushSession]);

    const saveSession = useCallback(async (made: GameSession, from?: GameSession) => {
        const newest = latestSession.current;
        /*
         * What it was made from may have been saved over since: see `Rebase`. A save that does not
         * say (`{ ...session, quests }`) meant nothing by the floors it carries, so if those have
         * been replaced the newest stand.
         */
        const rebased = from ? rebaseSession(from, newest, made) : made;
        const incoming = newest && newest.id === rebased.id && replacedFloors.current.has(rebased.mapInstances)
            ? { ...rebased, mapInstances: newest.mapInstances }
            : rebased;
        /*
         * Merged with the last save, not the last render: two saves in one tick — a
         * `record…` call and the play session's own — both happen before React re-renders,
         * so only a ref sees the first when the second arrives. See `keepGrowOnly`.
         */
        const merged = keepGrowOnly(latestSession.current, incoming);

        /* And no job left waiting on a place already finished — see `creditCleared`. */
        const credited = merged.quests
            ? creditCleared(merged.quests, merged.clearedLocationIds ?? [])
            : undefined;
        const updated = credited && credited !== merged.quests
            ? { ...merged, quests: credited }
            : merged;

        if (newest && newest.mapInstances !== updated.mapInstances) replacedFloors.current.add(newest.mapInstances);
        latestSession.current = updated;
        setSession(updated);
        pendingSave.current = updated;

        if (Date.now() - lastSaved.current >= SAVE_LATEST) {
            flushSession();
            return;
        }

        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(flushSession, SAVE_QUIET);
    }, [flushSession]);

    /* With whatever is saved next, or with a save of its own: what was only said is no change of the run. */
    const keepLog = useCallback((partyId: string, lines: PlayLogEntry[]) => {
        logToKeep.current.set(partyId, lines.slice(-LOG_KEPT));
        if (pendingSave.current || latestSession.current?.partyId !== partyId) return;
        pendingSave.current = latestSession.current;
        if (!saveTimer.current) saveTimer.current = setTimeout(flushSession, SAVE_QUIET);
    }, [flushSession]);

    /**
     * Somebody has joined: what they carried goes into the purse at once, and it is said, with what
     * they have to say themselves. The purse used to get it only on the next load (`Purse.ts`), so
     * three companions brought 175 gold that nobody saw until the game was opened again.
     */
    const welcome = useCallback((joined: Party, who: Character): Party => {
        const pooled = absorbStartingGold(joined, new Map([[who.id, who]])).party;
        const copper = toCopper(pooled.gold) - toCopper(joined.gold);
        const says = joiningWords(who);
        setAwards(previous => [
            ...previous,
            logEntry(`${who.name}: “${says}”`),
            ...(copper > 0 ? [logEntry(`${who.name} puts ${formatPrice(fromCopper(copper))} into the purse.`, 'success')] : [])
        ].slice(-LOG_LIMIT));
        announceJoining({ character: who, says, copper });
        return pooled;
    }, []);

    /**
     * Add a companion found in the world to the party (ADR-009 — the primary growth loop).
     * Returns false when the party is already at its ceiling.
     */
    const recruitCompanion = useCallback((
        rawCompanion: Character,
        /** Anything else that has to land in the same save — see `PlayView.onRecruit`. */
        alongside?: (session: GameSession) => GameSession
    ): boolean => {
        if (!party) return false;
        if (party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS) return false;

        /*
         * Stamped with the run they joined.
         *
         * Here because this is the moment somebody stops being a stranger in a street
         * and becomes part of a particular game. With more than one save in storage and
         * no stamp, this companion would have been offered as the **founder** of the
         * next new game — putting one person in two parties at once. See
         * `party/utils/Games.ts`.
         */
        const companion = belongingTo(rawCompanion, party.id);

        const updated = welcome(addMember(party, companion.id), companion);
        setParty(updated);
        setCharactersById(previous => new Map(previous).set(companion.id, companion));
        setMembers(previous => [...previous, companion]);

        // "Intertwined backstories": a companion's Life Event becomes a quest with a place
        // attached, giving the party a reason to go there.
        /*
         * From the last save rather than the last render, so a save made a moment ago in the
         * same tick is built on rather than written over.
         */
        const base = latestSession.current ?? session;
        if (base) {
            const personal = generateCompanionQuest({
                rng: createRng(base.seed).derive(`companion-quest:${companion.id}`),
                companion,
                partyLevel: members[0]?.level ?? 1
            });

            const joined: GameSession = {
                ...withMemberOnMap(base, companion.id),
                quests: personal ? mergeOffers(base.quests ?? [], [personal]) : base.quests
            };
            void saveSession(alongside ? alongside(joined) : joined);
        }

        // Persist both halves; the companion must exist before the party references it.
        void (async () => {
            try {
                await CharacterStorage.saveCharacter(companion);
                await PartyStorage.saveParty(updated);
            } catch (saveError) {
                console.error('Failed to save recruited companion:', saveError);
            }
        })();

        return true;
    }, [party, session, quests, members]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Record a found location permanently (charter: permanent milestones). */
    /**
     * Experience for something the **party** did, to all of them.
     *
     * Quest completion awarded `members[0]` and nobody else, which is a quiet way of
     * saying that only the person at the front of the file learns anything. Everything
     * that is not a blow struck by one character belongs to the group: a dungeon
     * finished, a place found, a job handed in.
     *
     * Not split between them, either. Splitting would mean a big party levels more
     * slowly than a small one, which is a tax on recruiting companions — and the
     * charter’s no-weak-link rule wants the sixth member to be worth having rather than
     * something the other five pay for.
     */
    const awardParty = useCallback((amount: number, why: string) => {
        if (amount <= 0 || members.length === 0) return;

        /*
         * Said out loud, which it was not.
         *
         * `why` arrived on every one of these four calls and the last line of this function
         * was `void why;` — the reason was accepted, carried the whole way here, and thrown
         * away. So a party finished a dungeon, every member gained two hundred and fifty
         * experience times its difficulty, and **nothing on screen mentioned it**: reported
         * as experience not being awarded for clearing a dungeon, which it was, invisibly.
         *
         * Awards accumulate here rather than being pushed into the play log directly,
         * because that log belongs to `usePlaySession` and a hook cannot write into
         * another's state without a setter threaded between them. `GameMap` merges the two
         * by id when it draws the tab — a derived read, so there is nothing here that can
         * loop.
         */
        setAwards(previous => [
            ...previous,
            logEntry(
                `Everyone gains ${amount} experience — ${why}.`,
                'success'
            )
        ].slice(-LOG_LIMIT));

        members.forEach(member => {
            awardExperience(member, amount);            /*
             * Straight to storage rather than through `saveCharacter`, which is declared
             * further down this hook. Reordering the two would work and would put a
             * reward function in the middle of the loading code; this keeps the file in
             * the order somebody reads it in.
             */
            setCharactersById(previous => new Map(previous).set(member.id, member));
            void CharacterStorage.saveCharacter(member).catch(saveError =>
                console.error('Failed to save experience:', saveError));
        });

    }, [members]);

    /**
     * Dungeons within a few days of somewhere, nearest first.
     *
     * The world has no list of locations — they are generated per chunk from the world
     * seed (ADR-010) — so "nearby" means *in the chunks around this tile*, which is what
     * `locationsInBounds` answers. `QUEST_RADIUS` is deliberately modest: a job that
     * sends the party a month’s walk away is a job they will not take.
     */
    const placesNear = useCallback((
        from: WorldLocation,
        kind: string
    ): QuestSite[] => {
        if (!world) return [];

        const chunks = createChunkManager(world.seed);
        const found = chunks.locationsInBounds({
            minX: from.position.x - QUEST_RADIUS,
            maxX: from.position.x + QUEST_RADIUS,
            minY: from.position.y - QUEST_RADIUS,
            maxY: from.position.y + QUEST_RADIUS
        });

        return found
            .filter(one => one.kind === kind && one.id !== from.id)
            .sort((a, b) =>
                Math.abs(a.position.x - from.position.x) + Math.abs(a.position.y - from.position.y)
                - (Math.abs(b.position.x - from.position.x) + Math.abs(b.position.y - from.position.y)))
            .slice(0, QUEST_SITES)
            .map(one => ({
                id: one.id,
                name: one.name,
                kind: one.kind,
                difficulty: one.difficulty,
                /* What grows there, and what it pays over the odds for. */
                biome: one.biome
            }));
    }, [world]);

    /** The ruins around a settlement, for the jobs that send people into them. */
    const sitesNear = useCallback(
        (from: WorldLocation) => placesNear(from, 'dungeon'),
        [placesNear]
    );

    /**
     * And the other settlements, for the jobs that ask somebody to carry something.
     *
     * The same radius: a job that sends a party a month away is a job they will not take,
     * and that is as true of a cargo as of a ruin.
     */
    const townsNear = useCallback(
        (from: WorldLocation) => placesNear(from, 'city'),
        [placesNear]
    );

    /**
     * Locations whose board has already been brought up to date this session.
     *
     * A ref rather than state: it is a fact about what this run of the app has done,
     * and writing it into the save would mean a reload never checked again.
     */
    const toppedUp = useRef<Set<string>>(new Set());

    /**
     * The board of the settlement the party is **already standing in**.
     *
     * Work is generated when a party *enters* a place, which is the right moment and
     * was the only one. Two things follow from that being the only one, and the second
     * is what was reported:
     *
     *   - A run that was inside a town when the generator changed keeps its old board
     *     for ever. The guildmaster fix landed and the guildmaster went on having
     *     nothing, because nobody had walked back in.
     *   - A board generated before the world had any ruins near it stays thin, since a
     *     board is pure in its seed and so does not improve by being looked at again.
     *
     * Merging is additive and replaces only what is still **offered**, so work the
     * party has taken, finished or abandoned is untouched — see `mergeOffers`. Once per
     * location per session, because the answer cannot change until something else does.
     */
    useEffect(() => {
        if (!session || !world) return;

        const here = session.currentLocation;
        if (!here || here.kind !== 'city' || !here.position) return;
        if (toppedUp.current.has(here.id)) return;

        toppedUp.current.add(here.id);

        /*
         * Who is standing about, read off the maps this settlement was built with.
         *
         * Every quarter of it, not only the one the party is in: a city is several maps
         * and its guildhall is wherever it is, while the board is a statement about the
         * whole place.
         */
        const rolesHere = [...new Set(
            session.mapInstances
                .filter(map => map.locationId === here.id)
                .flatMap(map => findPlacements(map, templates))
                .map(marker => marker.properties?.role)
                .filter((role): role is string => typeof role === 'string')
        )];

        if (rolesHere.length === 0) return;

        const where: WorldLocation = {
            id: here.id,
            name: here.name,
            kind: here.kind as WorldLocation['kind'],
            position: here.position,
            seed: here.seed,
            difficulty: here.difficulty,
            discovered: true,
            factionId: here.factionId,
            biome: here.biome
        } as WorldLocation;

        const fresh = generateQuestsForLocation({
            rng: createRng(here.seed).derive('quests'),
            locationId: here.id,
            locationName: here.name,
            partyLevel: members[0]?.level ?? 1,
            landLevel: here.position ? monsterLevelAt(here.position, world.origin) : 1,
            faction: here.factionId,
            sites: sitesNear(where),
            towns: townsNear(where),
            roster: monsterRoster(),
            roles: rolesHere,
            holders: tradesHeld(session.mapInstances.filter(map => map.locationId === here.id), templates, session.seed),
            avoidNames: members.map(member => member.name)
        });

        const merged = mergeOffers(session.quests ?? [], fresh);
        if (merged.length === (session.quests ?? []).length
            && merged.every((quest, at) => quest === (session.quests ?? [])[at])) {
            return;
        }

        void saveSession({ ...session, quests: merged });
    }, [session, world, templates, members, sitesNear, townsNear, saveSession]);

    const discoverLocation = useCallback((location: WorldLocation) => {
        if (!world) return;

        /*
         * Finding somewhere is worth something.
         *
         * Checked **before** the list is written, because the list is the only record of
         * whether this is the first time — and paying for a place twice would make
         * walking in and out of a gate an experience tap.
         *
         * Experience had exactly one source until now, which quietly said that the only
         * way to get better is to kill things. The charter asks for several routes
         * through the game; this is the cheapest one to give it.
         */
        const known = world.discoveredLocationIds.includes(location.id);
        if (!known) awardParty(DISCOVERY_EXPERIENCE, `for finding ${location.name}`);

        setWorld(previous => previous && previous.discoveredLocationIds.includes(location.id)
            ? previous
            : previous && {
                ...previous,
                discoveredLocationIds: [...previous.discoveredLocationIds, location.id]
            });

        void WorldStorage.discoverLocation(world, location.id).catch(error =>
            console.error('Failed to record discovery:', error));
    }, [world, awardParty]);

    /**
     * Descend from the overworld into a location's zoom-in map.
     *
     * Cities and dungeons are both generated per location now (§7.4, §7.5), seeded from the
     * location so a place is always itself. A map already in the session is reused rather
     * than regenerated, which is what preserves cleared rooms and opened chests across
     * visits. Only a `poi` still falls back to a hand-authored starter map.
     */
    const enterLocation = useCallback((found: WorldLocation, knownBase?: Base) => {
        if (!session || !party) return;
        /* A river town, with its traits from the real rivers and roads, in a world that has them (`RiverTowns.ts`). */
        const location = world ? withWaterways(found, world) : found;

        // Generated maps are keyed by kind and location, so the two generators never
        // collide and re-entry finds the map built on the first visit.
        const generatedId = location.kind === 'city'
            ? `city_${location.id}`
            : location.kind === 'base'
                ? baseMapId(location.id)
                : `dungeon_${location.id}`;

        // Who holds the place — conquest first, then the geography of the region (ADR-010).
        const holder = world
            ? factionForLocation(
                world.seed,
                location,
                (world.territoryOverrides ?? {}) as TerritoryOverrides
            )
            : undefined;

        const stored = session.mapInstances.find(map => map.id === generatedId);

        let target = stored
            ?? session.mapInstances.find(map => map.id === starterMapIdForLocationKind(location.kind));

        // Every level a dungeon has, so the stairways between them resolve. A town is one.
        let generatedRooms: Room[] = [];
        let generatedInstances: MapInstance[] = [];

        // Generate when the map is new — and also when the map exists but its template does
        // not, which is every visit after a reload. Regenerating is safe because it is pure
        // in the location's seed; without it the map draws as void.
        /*
         * A base is always rebuilt from its record, because its ground is whatever the party has
         * made of it since the last visit. Its record is the one handed in by a founding that
         * has not reached state yet, or else the party's own. Any chunk newly in view is
         * recorded as discovered, and saved.
         */
        const isBase = location.kind === 'base';
        const record = isBase
            ? knownBase ?? bases.find(one => one.id === location.id)
            : undefined;
        const known = record ? discover(record) : null;
        if (known?.changed) persistBase(known.base);
        const basesNow = known
            ? [...bases.filter(one => one.id !== known.base.id), known.base]
            : bases;

        const templateMissing = isBase || !stored || !templates.has(stored.rooms[0]?.roomTemplateId ?? '');

        if (templateMissing) {
            const built = generateLocationMap({ ...location, factionId: holder }, elements, dungeonElements, basesNow,
                layoutOfTown(session, location.id), layoutOfFloors(session, location.id));
            if (built) {
                generatedRooms = built.rooms;
                generatedInstances = built.instances;
                // Keep the stored instance when there is one: it carries explored cells,
                // opened chests and surviving monsters. Only the template was missing.
                // A base's stored map keeps who is on it and takes its rooms from the record.
                target = stored
                    ? (isBase ? refreshBaseMap(stored, built.instance) : stored)
                    : built.instance;
            }
        }

        if (!target) return;
        const mapId = target.id;

        // The generated levels are templates like any other (ADR-004).
        if (generatedRooms.length > 0) {
            setTemplates(previous => {
                const next = new Map(previous);
                generatedRooms.forEach(room => next.set(room.id, room));
                return next;
            });
        }

        // Populate from authored markers on first entry. Seeded per location, so the same
        // place always holds the same monsters (ADR-005); `consumedPlacements` stops a
        // cleared map repopulating.
        // Include the levels generated moments ago: React state has not updated yet.
        const templatesForEntry = generatedRooms.length > 0
            ? generatedRooms.reduce(
                (map, room) => map.set(room.id, room),
                new Map(templates))
            : templates;

        /*
         * Who is actually standing about in this settlement.
         *
         * Every quarter, not only the one being entered: a city is several maps and its
         * guildhall is wherever it is, while the board is a statement about the whole
         * place. `generatedInstances` holds the lot on the entry that built them.
         */
        const rolesPresent = [...new Set(
            [target, ...generatedInstances]
                .filter((map, at, all) => all.findIndex(one => one.id === map.id) === at)
                .flatMap(map => findPlacements(map, templatesForEntry))
                .map(marker => marker.properties?.role)
                .filter((role): role is string => typeof role === 'string')
        )];

        /*
         * Who holds each trade here, by name — the person the street names, so a job given here
         * names them too (`nameGivers`). Every quarter, as the people list counts them.
         */
        const settlementMaps = [target, ...generatedInstances,
            ...(session.mapInstances ?? []).filter(one => one.locationId === location.id)]
            .filter((map, at, all) => all.findIndex(one => one.id === map.id) === at);
        const holders = tradesHeld(settlementMaps, templatesForEntry, session.seed);

        const spawn = spawnHostiles({
            instance: target,
            templates: templatesForEntry,
            rng: createRng(session.seed).derive(`location:${location.id}`),
            difficulty: levelOnFloor({ ...location, ...landLevelOf(location, world?.origin) }, { level: 1 }) ?? location.difficulty,
            fill: location.kind === 'dungeon'
        });
        spawn.monsters.forEach(monster => {
            setCharactersById(previous => new Map(previous).set(monster.id, monster));
            void CharacterStorage.saveCharacter(monster).catch(saveError =>
                console.error('Failed to save location monster:', saveError));
        });

        const populated = markPlacementsConsumed(
            { ...target, entities: [...target.entities, ...spawn.entities] },
            spawn.consumed
        );

        // Without this the destination map has no party entity at all, so there is no
        // active character and movement silently does nothing.
        /*
         * On a way out, on the side they walked up from — see `findEntryCell`. A town only:
         * a dungeon has one mouth, and the gaol is entered some other way.
         */
        const placed = placePartyOnMap(
            populated, templatesForEntry, party.marchingOrder,
            location.kind === 'city'
                ? approachFrom(session.worldPosition, session.cameFrom ?? session.partyTrail?.[0])
                : undefined);
        /*
         * A base entered by a tile it has absorbed: the party arrives at the nearest cleared ground
         * on that part of the base, not back by the camp — see `bases/utils/Arrival.ts`.
         */
        const enteredBy = known?.base && isBase
            ? (() => {
                const grid = buildMapGrid(placed, templatesForEntry);
                const at = arrivalFor(known.base, session.worldPosition, grid);
                return at ? gatherAt(placed, grid, at) : null;
            })()
            : null;
        const withParty = enteredBy ?? placed;

        void saveSession({
            ...session,
            /*
             * Rebuilt maps bring their names and ways through with them, and a town's quarters
             * that no longer exist are forgotten — the same two repairs a load makes, for a
             * place first entered since the page was opened. See `dropLostQuarters`.
             */
            mapInstances: dropLostQuarters(refreshConnections([
                ...session.mapInstances.filter(map =>
                    map.id !== withParty.id &&
                    !generatedInstances.some(level => level.id === map.id)),
                withParty,
                // The lower levels, so a stairway has somewhere to lead. They carry no
                // party and no monsters yet — those are spawned on first arrival, by the
                // same path that populates any map the party walks into.
                ...generatedInstances.filter(level => level.id !== withParty.id)
            ], generatedInstances), generatedInstances, withParty.id),
            // A settlement's board is pure in its seed, so the same work is waiting on
            // every visit; merging leaves anything already taken or resolved alone.
            /*
             * Arriving credits any "carry word elsewhere" task, then the settlement's own
             * board is merged in.
             *
             * `recordArrival` was written and tested when quests landed, and never called —
             * so every `reach` task was permanently uncompletable. They are a fifth of the
             * board, and the charter's fail-forward rule means a quest the player cannot
             * finish should not be offered at all.
             */
            quests: location.kind === 'city'
                ? settleGivers(mergeOffers(
                    recordArrival(quests, location.id),
                    generateQuestsForLocation({
                        rng: createRng(location.seed).derive('quests'),
                        locationId: location.id,
                        locationName: location.name,
                        partyLevel: members[0]?.level ?? 1,
                        landLevel: world ? monsterLevelAt(location.position, world.origin) : 1,
                        faction: holder,
                        /*
                         * The dungeons actually out there, so a job can name one.
                         *
                         * Whether the party has **found** them is not asked, and
                         * deliberately: a quest that can only name somewhere you have
                         * already been is a quest that can never send you anywhere. The
                         * job is the reason to go looking.
                         */
                        sites: sitesNear(location),
                        towns: townsNear(location),
                        roster: monsterRoster(),
                        /*
                         * Only trades this settlement actually has.
                         *
                         * Work is taken in conversation now, so a job posted by a
                         * guildmaster in a village with no guildhall is a job nobody can
                         * ever be offered — it would sit in the log as permanent clutter,
                         * which is the same fault as the `reach` tasks that were
                         * generated for months and could never be finished.
                         *
                         * Read off the markers the town was just built with, which is
                         * the only honest source: the catalogue says what a settlement
                         * *may* contain and the map says what it does.
                         */
                        roles: rolesPresent,
                        holders,
                        avoidNames: members.map(member => member.name)
                    })), settlementMaps, templatesForEntry, session.seed)
                : recordArrival(quests, location.id),
            /* At the hour the road had when they walked in. */
            ...(location.kind === 'city' || location.kind === 'base' ? { townClock: clockOnArriving(session) } : {}),
            currentLocationId: location.id,
            currentLocation: {
                id: location.id,
                name: location.name,
                kind: location.kind,
                seed: location.seed,
                difficulty: location.difficulty,
                ...landLevelOf(location, world?.origin),
                // Where it stands, so the weather over it can be worked out inside it.
                position: location.position,
                factionId: holder,
                // Carried for the same reason as the holder: the land a town stands on
                // changes its ground and what gets built on it, so a reload that did not
                // know the biome would rebuild a different settlement.
                biome: location.biome,
                // And the same again for its character: the traits are what decided
                // which buildings went up, so losing them on reload rebuilds a
                // differently-minded town on the same ground.
                traits: location.traits,
                population: location.population,
                // Whether a boatwright stands here, which a reload has to rebuild the same.
                shore: location.shore,
                ...(location.river ? { river: location.river } : {})
            },
            currentMapInstanceId: mapId
        });
    }, [session, party, templates, world, elements, dungeonElements, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Characters on the bench, resolved from the party's reserve list. */
    const reserveMembers = useMemo(
        () => (party?.reserveIds ?? [])
            .map(id => charactersById.get(id))
            .filter((character): character is Character => character !== undefined),
        [party, charactersById]
    );

    /**
     * Everybody stationed at one of the party's bases (`bases/utils/Stationing.ts`): out of the
     * party and off the guild's bench, but still the party's people, for the hall of fame.
     */
    const stationedMembers = useMemo(
        () => stationedIds(bases)
            .map(id => charactersById.get(id))
            .filter((character): character is Character => character !== undefined),
        [bases, charactersById]
    );

    /** Persist a roster change. Both halves of the party live in one record. */
    const commitParty = useCallback((updated: Party) => {
        setParty(updated);
        setMembers(updated.marchingOrder
            .map(id => charactersById.get(id))
            .filter((character): character is Character => character !== undefined));

        /*
         * And the ground they are standing on, where there is any.
         *
         * A roster change is two facts, not one: who is in the party, and who has a
         * token on the map. Only the first was being written, so benching somebody at
         * the guild left them walking in the line outside it. This is the one seam
         * every roster change goes through, so it is the only place the second fact
         * can be kept without two functions being able to disagree.
         */
        const current = session ? getCurrentMap(session) : null;
        if (session && current) {
            const conformed = conformPartyOnMap(current, updated.marchingOrder, Boolean(session.turnState));
            if (conformed !== current) {
                void saveSession(updateMapInstance(session, conformed));
            }
        }

        void PartyStorage.saveParty(updated).catch(saveError =>
            console.error('Failed to save party roster:', saveError));
    }, [charactersById, session, saveSession]);

    const benchPartyMember = useCallback((characterId: string) => {
        if (!party) return;
        // Never bench the last member: a party of zero has nobody to act.
        if (party.memberIds.length <= 1) return;
        commitParty(benchMember(party, characterId));
    }, [party, commitParty]);

    const movePartyMember = useCallback((characterId: string, by: -1 | 1) => {
        if (!party) return;

        const order = [...party.marchingOrder];
        const at = order.indexOf(characterId);
        const to = at + by;

        /* Off either end is not a move. The ends are the ends. */
        if (at < 0 || to < 0 || to >= order.length) return;

        [order[at], order[to]] = [order[to], order[at]];

        try {
            commitParty(setMarchingOrder(party, order));
        } catch (orderError) {
            console.error('Failed to reorder the party:', orderError);
        }
    }, [party, commitParty]);

    const swapPartyMember = useCallback((activeId: string, reserveId: string) => {
        if (!party) return;
        try {
            commitParty(swapMember(party, activeId, reserveId));
        } catch (swapError) {
            console.error('Failed to swap party member:', swapError);
        }
    }, [party, commitParty]);

    /**
     * Take somebody off the bench, where there is room.
     *
     * `addMember` already does the whole of it — it appends to the roster and the
     * marching order and takes the id out of the reserve — so this is the seam that was
     * missing rather than the rule. It throws on a full party, which is the honest
     * answer and is why the guild only offers this when there is a place.
     */
    const recallPartyMember = useCallback((characterId: string) => {
        if (!party) return;
        try {
            commitParty(addMember(party, characterId));
        } catch (recallError) {
            console.error('Failed to bring a companion back:', recallError);
        }
    }, [party, commitParty]);

    /** Members with injuries guild downtime would clear. */
    const woundedMembers = useMemo(
        () => members.filter(needsDowntime),
        [members]
    );

    /**
     * Rest at the guild.
     *
     * Free by design: the charter says gold is for luxury, never for the right to keep
     * playing. Injuries become scars — the penalty lifts, the history stays.
     */
    const takeDowntime = useCallback(() => {
        members.forEach(member => {
            healInjuries(member);
            member.currentHealth = member.maxHealth;
            /*
             * Focus comes back with everything else, at both places that restore anything.
             *
             * Free, like the rest of it: the charter is firm that gold is never the price of
             * surviving, and `Services.ts` refuses to sell healing for the same reason. A
             * caster who had to pay before they could cast again would be that rule with a
             * hat on.
             */
            member.focus = maxFocusOf(member);
            // And their wounds can be tended again — see `Character.tendedSinceRest`.
            member.tendedSinceRest = undefined;
            // Nothing survives a night. A burn that outlasted the fight would be a timer
            // running while nobody is playing, which is what ticking on turns avoids.
            clearConditions(member);
            /*
             * And one charge back into every wand and staff they carry.
             *
             * One, not all: a staff that refilled overnight would make charges a formality,
             * and the interesting question — *is this worth spending now* — needs the answer
             * to be scarce. Free, like the rest of recovery.
             */
            rechargeOvernight(member, items);
            void saveCharacter(member);
        });
        setMembers(previous => [...previous]);
    }, [members]); // eslint-disable-line react-hooks/exhaustive-deps

    /* ---- Coin, cargo and a night's rest (town services) -------------------- */

    const purse: Price = party?.gold ?? { gold: 0, silver: 0, copper: 0 };

    /** Commit a change to the shared purse. One seam, so nothing writes `gold` directly. */
    const setPurse = useCallback((next: Price) => {
        if (!party) return;
        const updated = { ...party, gold: next, updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError =>
            console.error('Failed to save the purse:', saveError));
    }, [party]);

    /**
     * Put found coin in the purse.
     *
     * Copper in, because that is what a monster’s pockets are counted in and because
     * `fromCopper` is the one place that decides how many of them make a silver. Goes
     * through `setPurse` like everything else — nothing writes `gold` directly.
     */
    const addCoin = useCallback((copper: number) => {
        if (!party || copper <= 0) return;
        setPurse(fromCopper(toCopper(party.gold) + copper));
    }, [party, setPurse]);

    /**
     * A boss has been put on a floor. Remember it, so it is put there once.
     *
     * Deliberately additive and idempotent: the play session asks on every arrival and
     * `placeBoss` is the thing that decides, so this only ever records an answer.
     */
    const recordBossPlaced = useCallback((key: string) => {
        if (!session) return;
        const already = session.bossesPlaced ?? [];
        if (already.includes(key)) return;
        void saveSession({ ...session, bossesPlaced: [...already, key] });
    }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * A dungeon is finished.
     *
     * Experience for it, to **everybody** — see `awardParty`. Clearing a place is the
     * biggest single thing a party does and the one most likely to happen to a member
     * who did not strike the last blow.
     */
    const recordLocationCleared = useCallback((locationId: string) => {
        if (!session) return;
        const already = session.clearedLocationIds ?? [];
        if (already.includes(locationId)) return;

        /*
         * One write, both facts.
         *
         * The place is finished **and** any job that asked for it is satisfied. Two
         * saves would leave a window in which the dungeon was cleared and the quest was
         * not, which a reload landing in between would make permanent.
         */
        void saveSession({
            ...session,
            clearedLocationIds: [...already, locationId],
            quests: recordCleared(quests, locationId)
        });

        /*
         * Scaled by the place rather than flat.
         *
         * A frontier ruin is a bigger achievement than the barrow outside the starting
         * town, and difficulty is the number that already says so. Read off the
         * **session snapshot** rather than from the world: locations are
         * position-addressed and regenerated from a seed (ADR-010), so there is no list
         * to look one up in — but the party is standing in this one, so the snapshot is
         * exactly the record wanted.
         */
        const difficulty = session.currentLocation?.id === locationId
            ? Math.max(session.currentLocation.difficulty, session.currentLocation.landLevel ?? 1)
            : 1;

        awardParty(
            CLEAR_EXPERIENCE * Math.max(1, difficulty),
            'for finishing a dungeon'
        );
    }, [session, awardParty]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Add an item the world has just invented to the catalogue.
     *
     * An inventory holds ids, so an item that exists only in a pack is a row that draws
     * as nothing and a price that cannot be looked up. Persisted **before** anybody is
     * handed it, which is the order crafting already uses and the reason a reload finds
     * the thing the pack names.
     *
     * Idempotent: a relic found, dropped and found again is one entry.
     */
    /* With those that are being added: the same find may be told twice before the next render. */
    const allItems = useRef(items);
    useLayoutEffect(() => { allItems.current = items; }, [items]);
    const mintItem = useCallback((item: Item) => {
        if (allItems.current.some(known => known.id === item.id)) return;
        allItems.current = [...allItems.current, item];

        void (async () => {
            try {
                await EnhancedItemStorage.keepItem(item);
                setItems(previous => previous.some(known => known.id === item.id)
                    ? previous
                    : [...previous, item]);
            } catch (saveError) {
                console.error('Failed to save a found item:', saveError);
            }
        })();
    }, []);

    /**
     * Try a skill on a companion, out on the road.
     *
     * The overworld has no map, so none of the tactical machinery applies — and none of it
     * is needed: the two outcomes that are about a **person** rather than about a floor are
     * resolved by `utils/Attempts.ts`, which is a pure function over a character and a use.
     * This is the part that cannot be pure: saving whoever was mended, and saying so.
     *
     * Nothing is spent. There is no turn out here to cost an action, and failing a check at
     * a camp costs the attempt — which is the whole of what makes stopping worth doing.
     */
    const tryAtCamp = useCallback((options: {
        useId: string;
        skillId: string;
        actorId: string;
        whoId: string;
    }) => {
        const use = skillUseById(options.useId);
        const actor = members.find(one => one.id === options.actorId);
        const who = members.find(one => one.id === options.whoId);
        if (!use || !actor || !who) return;

        const result = attemptAtCamp({ use, skillId: options.skillId, actor, who, items });

        setAwards(previous => [
            ...previous,
            ...result.lines.map((line: string, at: number) =>
                logEntry(line, at === result.lines.length - 1 && result.won ? 'success' : 'info'))
        ].slice(-LOG_LIMIT));

        /*
         * Both of them, because a check moves the roller as well as the rolled-on: skill
         * progression is written onto whoever made the attempt.
         */
        void saveCharacter(result.who);
        if (actor.id !== result.who.id) void saveCharacter(actor);
    }, [members, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /** A captain has been placed. Note who they are, so the quarter can fall with them. */
    const recordCaptain = useCallback((characterId: string, quarter: string) => {
        if (!session) return;
        if (session.captains?.[characterId] === quarter) return;

        void saveSession({
            ...session,
            captains: { ...(session.captains ?? {}), [characterId]: quarter }
        });
    }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * A quarter has fallen.
     *
     * Worth experience, and worth less than a whole dungeon by about the margin a
     * captain is easier than a boss — a floor with four quarters should not be worth
     * four dungeons.
     */
    const recordQuarterCleared = useCallback((quarter: string) => {
        if (!session) return;
        const already = session.clearedQuarters ?? [];
        if (already.includes(quarter)) return;

        void saveSession({
            ...session,
            clearedQuarters: [...already, quarter],
            quests: recordQuarterTaken(quests, quarter)
        });

        awardParty(QUARTER_EXPERIENCE, 'for taking a quarter');
    }, [session, quests, awardParty]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Buy a boat or a mount for the **party**.
     *
     * Onto the party rather than into anybody’s pack, which is the whole of what makes a
     * conveyance different from every other purchase in the game — see `Conveyance.ts`.
     *
     * Refused rather than half-applied when the purse is short, and refused when they
     * already own one: a second identical boat is a second identical boat.
     */

    /** A farm animal bought from a drover or a shepherd (`bases/data/Animals.ts`), for its price. */
    const buyAnimal = useCallback((kind: AnimalKind): string => {
        const current = latestSession.current ?? session;
        if (!party || !current) return 'There is nobody to buy for.';
        const def = ANIMALS[kind];
        const have = toCopper(party.gold);
        if (have < def.price) return `${def.one.replace(/^a /, 'A ')} costs more than the party has.`;
        const day = Number.isFinite(current.dayNumber) ? current.dayNumber : 0;
        const updated = {
            ...party,
            gold: fromCopper(have - def.price),
            animals: [...(party.animals ?? []), { id: `animal_${Date.now()}`, kind, since: day }],
            updatedAt: new Date()
        };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the purchase:', saveError));
        return `The party buys ${def.one}. Pen it at a base with room for it.`;
    }, [party, session]); // eslint-disable-line react-hooks/exhaustive-deps

    /** One of the party's animals penned at the base it is in, where there is room. */
    const penPartyAnimal = useCallback((baseId: string, animalId: string): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        const animal = party?.animals?.find(one => one.id === animalId);
        if (!party || !current || !base || !animal) return 'There is no such animal.';
        const here = current.currentLocation?.kind === 'base' && current.currentLocation.id === base.id;
        const refused = penRefusal(base, animal.kind, here);
        if (refused) return refused;
        const day = Number.isFinite(current.dayNumber) ? current.dayNumber : 0;
        persistBase(penAnimal(base, animal, day));
        const updated = { ...party, animals: (party.animals ?? []).filter(one => one.id !== animalId), updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the party:', saveError));
        return `${ANIMALS[animal.kind].one.replace(/^a /, 'A ')} is penned at ${base.name}.`;
    }, [party, session, persistBase]); // eslint-disable-line react-hooks/exhaustive-deps

    const buyConveyance = useCallback((id: string): boolean => {
        if (!party) return false;

        const what = conveyanceById(id);
        if (!what) return false;

        const owned = party.conveyances ?? [];
        if (owned.includes(id)) return false;

        const have = toCopper(party.gold);
        if (have < what.price) return false;

        const updated = {
            ...party,
            gold: fromCopper(have - what.price),
            conveyances: [...owned, id],
            updatedAt: new Date()
        };

        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError =>
            console.error('Failed to save the purchase:', saveError));

        return true;
    }, [party]);

    /*
     * A cart, built rather than bought: the same write `buyConveyance` makes, without the purse.
     * Ignored when the party has one already, so building a second is never a second write.
     */
    const gainConveyance = useCallback((id: string) => {
        if (!party || !conveyanceById(id)) return;
        const owned = party.conveyances ?? [];
        if (owned.includes(id)) return;

        const updated = { ...party, conveyances: [...owned, id], updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError =>
            console.error('Failed to save the cart:', saveError));
    }, [party]);

    const cargo = useMemo(() => session?.cargo ?? {}, [session]);

    /**
     * Commit a commodity trade: the load and the coin, together.
     *
     * Deliberately one call. Cargo lives on the session and coin on the party, and two
     * separate commits would leave a window in which the party had paid and not yet been
     * given the goods — which a reload landing in between would make permanent.
     */
    const commitTrade = useCallback((next: { cargo: Record<string, number>; purse: Price }) => {
        if (!session) return;

        /*
         * What left the hold, and therefore what was sold.
         *
         * Derived by **comparing the two cargo maps** rather than being reported by the
         * market panel. The panel already computes the trade and one seam already
         * commits it; asking it to also describe what it did would be a second account
         * of the same event, and the two would drift the first time a sale was made
         * anywhere else.
         *
         * A negative delta is a sale, a positive one is a purchase, and only sales
         * count: a `deliver` job wants the goods in somebody’s hands at the far end.
         */
        const sold = Object.keys({ ...cargo, ...next.cargo })
            .map(tag => ({ tag, units: (cargo[tag] ?? 0) - (next.cargo[tag] ?? 0) }))
            .filter(entry => entry.units > 0);

        const credited = sold.reduce(
            (list, entry) => recordSale(list, {
                commodityId: entry.tag,
                units: entry.units,
                locationId: session.currentLocationId
            }),
            quests
        );

        void saveSession({ ...session, cargo: next.cargo, quests: credited });
        setPurse(next.purse);
    }, [session, setPurse, cargo, quests]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Take a room, or let a keeper tend the party's wounds.
     *
     * Both roads end in the same place — everyone whole, injuries mended — and they differ
     * only in what they cost. The inn wants coin and one night; the chapel wants nothing and
     * three days. Gold buys *time* here, never the right to keep playing, which is what
     * keeps the charter's rule about survival taxes intact.
     *
     * Returns false only when the party cannot pay, so the panel can say so rather than
     * appearing to do nothing.
     */
    const restParty = useCallback((options: { days: number; cost?: Price }): boolean => {
        if (!session) return false;
        if (options.cost && !canAfford(purse, options.cost)) return false;

        members.forEach(member => {
            healInjuries(member);
            member.currentHealth = member.maxHealth;
            /*
             * Focus comes back with everything else, at both places that restore anything.
             *
             * Free, like the rest of it: the charter is firm that gold is never the price of
             * surviving, and `Services.ts` refuses to sell healing for the same reason. A
             * caster who had to pay before they could cast again would be that rule with a
             * hat on.
             */
            member.focus = maxFocusOf(member);
            // And their wounds can be tended again — see `Character.tendedSinceRest`.
            member.tendedSinceRest = undefined;
            // Nothing survives a night. A burn that outlasted the fight would be a timer
            // running while nobody is playing, which is what ticking on turns avoids.
            clearConditions(member);
            /*
             * And one charge back into every wand and staff they carry.
             *
             * One, not all: a staff that refilled overnight would make charges a formality,
             * and the interesting question — *is this worth spending now* — needs the answer
             * to be scarce. Free, like the rest of recovery.
             */
            rechargeOvernight(member, items);
            void saveCharacter(member);
        });
        setMembers(previous => [...previous]);

        if (options.cost) setPurse(deduct(purse, options.cost));

        /* Whoever lay on the ground is up on the map as well, not only on their sheet. */
        const map = session.turnState ? null : getCurrentMap(session);
        const awake = map && party ? partyAsItIs(map, party.marchingOrder, new Map(members.map(one => [one.id, one]))) : null;

        // Time passes, which is the actual price of both. Quest boards, guild rosters and
        // shop shelves all turn over on the calendar.
        void saveSession({
            ...(awake ? updateMapInstance(session, awake) : session),
            dayNumber: (Number.isFinite(session.dayNumber) ? session.dayNumber : 0) + options.days,
            // And they wake to morning in the street, or at their base — see `Light.morningAfter`.
            ...(session.currentLocation?.kind === 'city' || session.currentLocation?.kind === 'base'
                ? { townClock: morningAfter(session.townClock) }
                : {})
        });

        return true;
    }, [session, members, purse, setPurse, party]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Hiring shares the recruitment seam with discovery; only the source differs. */
    const hireCompanion = useCallback((rawHire: Character, cost?: Price, offerKey?: string): boolean => {
        if (!party) return false;
        /* An offer is taken once, whatever a panel still on screen thinks. */
        const taken = (latestSession.current ?? session)?.hiredOffers ?? [];
        if (offerKey && taken.includes(offerKey)) return false;
        if (party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS) return false;

        /* The same stamp a recruit gets, for the same reason. */
        const hire = belongingTo(rawHire, party.id);
        /* A hired hand keeps their own coin: one who cost ten gold used to put eighty-five into the purse. */
        if (cost) delete hire.gold;

        /*
         * Hiring is where gold finally leaves the purse.
         *
         * The charter is firm that gold is never a survival tax — healing and escape stay
         * free — but a mercenary is a luxury, and quest rewards now give the party an
         * income, so there is finally something to spend it on. The panel already refused
         * an unaffordable hire; charging here is what makes that refusal mean anything.
         */
        if (cost && !canAfford(party.gold, cost)) return false;

        const withMember = addMember(party, hire.id);
        const updated = welcome(cost
            ? { ...withMember, gold: deduct(party.gold, cost) }
            : withMember, hire);

        setParty(updated);
        setCharactersById(previous => new Map(previous).set(hire.id, hire));
        setMembers(previous => [...previous, hire]);

        /*
         * A hire needs a token on the map too, or they join the roster and nothing else.
         *
         * And any job that asked for somebody to be taken on is satisfied here, in the
         * same write — the guild has always been able to supply a companion and nothing
         * had ever asked it to.
         */
        if (session) {
            const onMap = withMemberOnMap(session, hire.id);
            void saveSession({
                ...onMap,
                quests: recordHire(quests),
                /* The offer is taken, for good — see `GameSession.hiredOffers`. */
                hiredOffers: offerKey
                    ? [...new Set([...(onMap.hiredOffers ?? []), offerKey])]
                    : onMap.hiredOffers
            });
        }

        void (async () => {
            try {
                await CharacterStorage.saveCharacter(hire);
                await PartyStorage.saveParty(updated);
            } catch (saveError) {
                console.error('Failed to save hired companion:', saveError);
            }
        })();

        return true;
    }, [party, session]); // eslint-disable-line react-hooks/exhaustive-deps

    // ---- The Archive, and taking a town (§7.7, §7.8) -------------------------

    const archive = useMemo(() => session?.archive ?? [], [session]);

    /** File a piece of the story the party just read. */
    const recordFragmentFound = useCallback((fragmentId: string) => {
        if (!session) return;
        void saveSession({ ...session, archive: recordFragment(archive, fragmentId) });
    }, [session, archive]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * That this place is not being run by the people who were running it last time.
     *
     * The vision asks that *"if a dark cult takes over a city, the zoomed-in map should
     * change to reflect that — new NPCs, darker lighting, corrupted crafting stations"*.
     * Measured before writing any of this, the map **already does**: two holders of the same
     * settlement share its plots, its nucleus, its district centres and its size, and differ
     * in about a third of the buildings on them. A Crown town has a courthouse and a town
     * hall; the Consortium's has a bank, an auction house and a weights office, and the
     * people in those buildings are different people because the buildings are.
     *
     * So the generator was never the gap. The gap was that **nobody said anything** — the
     * party walked back into a town they knew, every third building was something else, and
     * the game did not remark on it. A change you have to notice is a change that mostly
     * does not land.
     *
     * Null on a first visit, which is correct and not a missing case: a place cannot have
     * changed for somebody who has never seen it.
     */
    const holderNews = useMemo((): string | null => {
        const here = session?.currentLocation;
        if (!here || !world || here.kind !== 'city') return null;

        const remembered = session?.knownHolders?.[here.id];
        if (!remembered) return null;

        /* The party is standing in it, so their tile is its tile — as `claimSettlement` does. */
        const where = { id: here.id, position: here.position ?? session!.worldPosition };
        const holder = factionForLocation(
            world.seed, where, (world.territoryOverrides ?? {}) as TerritoryOverrides);
        if (holder === remembered) return null;

        const was = FACTIONS[remembered as FactionId]?.adjective ?? 'other';
        const now = FACTIONS[holder];

        return `${here.name} is under ${now.name} now — ${now.adjective} colors over the `
            + `gate where the ${was} ones were, and a good deal behind them has changed `
            + 'hands with it.';
    }, [session, world]);

    /**
     * Where the lamp is lit, once the party has worked out that there is one.
     *
     * The calling-house is generated into every world from the first tick — a party who
     * walks four hundred tiles in the right direction finds it having read nothing. What
     * the fourth chapter buys is **being told**, which is the difference between a
     * continent-sized search and a journey, and is the vision's word for it: *reveal*.
     *
     * Measured from where the party is standing rather than from the origin, because a
     * bearing from a place they left forty hours ago is a number rather than a direction.
     */
    const lamp = useMemo(() => {
        if (!world || !session || !answersTheLamp(archive)) return null;

        const house = callingHouseAt(world.seed);
        if (!house) return null;

        const here = session.worldPosition;
        const bearing = bearingFrom(here, house.position);
        const tiles = Math.max(
            Math.abs(house.position.x - here.x),
            Math.abs(house.position.y - here.y)
        );

        return {
            name: house.name,
            where: bearing
                ? `${tiles} tiles ${bearing} of you, at ${house.position.x}, ${house.position.y}`
                : 'the ground you are standing on'
        };
    }, [world, session, archive]);

    /**
     * Whose country a tile is, for a party that can read the map.
     *
     * The Archive's first chapter (§7.8) is about an administration that split over what
     * was to be written down, and this is what it buys: borders you can see. Null before
     * that — not "unknown", but *nothing shown at all*, because a label saying `unknown` on
     * every tile is worse than no label and teaches the player to stop reading them.
     *
     * Bare ground answers from the region (`baseFactionAt`); a settlement answers through
     * the override table, so an enclave the party created reads as the enclave it is rather
     * than as the country around it.
     */
    const holderAt = useCallback((
        position: Position,
        locationId?: string | null
    ): string | null => {
        if (!world || !readsTheGround(archive)) return null;

        const holder = locationId
            ? factionForLocation(
                world.seed,
                { id: locationId, position },
                (world.territoryOverrides ?? {}) as TerritoryOverrides)
            : baseFactionAt(world.seed, position);

        const { adjective } = FACTIONS[holder];
        return locationId ? `${adjective}-held` : `${adjective} land`;
    }, [world, archive]);

    /**
     * Whether this town could be taken, and for whom.
     *
     * Three things have to line up, and all three are things the player did:
     *
     * 1. They understand *why* a town is worth holding — the Archive's third chapter is the
     *    one that explains the ledger. Knowing is the unlock, which is the whole point of
     *    §7.8 feeding §7.7.
     * 2. The current holder has no use for them.
     * 3. The holder's rival does.
     *
     * Territory has been changeable since Slice 6 (`setTerritory`) with nothing in play that
     * triggered it. This is that trigger.
     */
    const claimable = useMemo(() => {
        if (!session?.currentLocation || !world) return null;
        if (session.currentLocation.kind !== 'city') return null;

        const holder = session.currentLocation.factionId as FactionId | undefined;
        if (!holder) return null;
        if (!understandsTheLedger(archive)) return null;

        const rival = FACTIONS[holder].rivalId;
        const standings = session.standings ?? {};

        const welcomeHere = standingWith(standings, holder);
        const welcomeThere = standingWith(standings, rival);

        if (welcomeThere < CLAIM_STANDING || welcomeHere > -CLAIM_STANDING / 2) return null;

        return { holder, claimant: rival };
    }, [session, world, archive]);

    /**
     * Hand a settlement to the holder's rival.
     *
     * The map is discarded so it regenerates under its new holder — which is what makes
     * "city maps visibly reflect control" pay off: a town the Consortium takes from the
     * Crown loses its walled keep and gains storefronts, and the party walks back into a
     * visibly different place.
     */
    const claimSettlement = useCallback(() => {
        if (!session?.currentLocation || !world || !claimable) return;

        const location = {
            id: session.currentLocation.id,
            position: session.worldPosition
        };

        const overrides = setTerritory(
            (world.territoryOverrides ?? {}) as TerritoryOverrides,
            world.seed,
            location,
            claimable.claimant
        );

        const updatedWorld: World = { ...world, territoryOverrides: overrides };
        setWorld(updatedWorld);
        void WorldStorage.saveWorld(updatedWorld).catch(saveError =>
            console.error('Failed to record the change of control:', saveError));

        const claimed = adjustStanding(
            session.standings ?? {}, claimable.claimant, CLAIM_STANDING_REWARD);

        void saveSession({
            ...session,
            // Drop the old map so re-entry rebuilds it under the new holder.
            mapInstances: session.mapInstances.filter(
                map => map.id !== `city_${session.currentLocation!.id}`),
            currentLocationId: null,
            currentLocation: null,
            // Taking a town for someone is the loudest favour there is.
            standings: claimed,
            /*
             * And any job that asked for good standing notices, in the same write.
             *
             * Recounted rather than incremented: standing falls as well as rises, and a
             * task that only counted upward would let a party bank progress and then
             * side with the rival. See `recountStanding`.
             */
            quests: recountStanding(quests, claimed)
        });
    }, [session, world, claimable]); // eslint-disable-line react-hooks/exhaustive-deps

    // ---- Crafting (§7.6) ----------------------------------------------------

    const essences = useMemo(() => session?.essences ?? {}, [session]);

    /**
     * What the Archive has taught the party about melting things down.
     *
     * The second chapter's payout (§7.8): before it, a magical thing gives up what was
     * bound into it and the rest is scrap. After it, the party knows the old work's trick
     * and gets the metal as well.
     */
    const salvageKnowledge = useMemo(
        (): SalvageKnowledge => ({ knowsTheOldWork: knowsTheOldWork(archive) }),
        [archive]
    );

    /**
     * Melt an item down for what it is made of.
     *
     * Destroys the item, which is why the panel states the yield first. The yield is a pure
     * function of the item and what the party knows (`salvageYield`), so nobody reloads
     * hoping for a better one — and the figure the panel showed is the figure they get,
     * because both ask the same question the same way.
     */
    const salvageItem = useCallback((holder: Character, item: Item): boolean => {
        if (!session) return false;

        const carried = holder.inventory.items.find(entry => entry.itemId === item.id);
        if (!carried || carried.quantity <= 0) return false;

        const updatedHolder = removeFromInventory(holder, item.id, 1);
        void saveCharacter(updatedHolder);

        const gained = Object.entries(salvageYield(item, salvageKnowledge)).reduce(
            (pouch, [id, count]) => addEssence(pouch, id, count),
            essences
        );

        void saveSession({ ...session, essences: gained });
        return true;
    }, [session, essences, salvageKnowledge]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Bind essences into a piece of gear.
     *
     * The crafted item is saved to the catalogue and handed to the crafter. Nothing is
     * consumed unless the whole recipe can be paid for — a half-applied recipe would leave
     * the player short with nothing to show, which is exactly the crafting misery the
     * vision's avoid-list names.
     */
    const forgeItem = useCallback((
        crafter: Character,
        base: Item,
        recipe: Record<string, number>
    ): ForgeResult | null => {
        if (!session) return null;

        const remaining = spendEssences(essences, recipe);
        if (!remaining) return null;

        const result = forge({ base, essences: recipe, crafter, day: session.dayNumber });
        if (!result) return null;

        // Persist before handing it over, so a reload finds the item the inventory names.
        void (async () => {
            try {
                await EnhancedItemStorage.saveItems([...items, result.item]);
                setItems(previous => [...previous, result.item]);
            } catch (saveError) {
                console.error('Failed to save crafted item:', saveError);
            }
        })();

        void saveCharacter(addToInventory(crafter, result.item.id, 1));

        /*
         * And the job that wanted it made knows it was made.
         *
         * Crafting has existed for a while and nothing in the world ever wanted its
         * output; a `forge` step is the first thing that does, which makes this the
         * seam. Matched on the **category** rather than the item, for the reason a
         * `collect` step matches one: the catalogue is the player’s and an id can be
         * deleted, while "a weapon" is a promise the game can keep.
         */
        void saveSession({
            ...session,
            essences: remaining,
            quests: recordForged(quests, { category: result.item.category })
        });

        return result;
    }, [session, essences, items, quests]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Credit talking to somebody against a `speak` step.
     *
     * Fired by the conversation panel when it opens, which is the honest moment: the
     * step says *speak to the reeve of Bleakmoor* and the party has done exactly that.
     * Nothing has to be said back — this is a game about arriving, and an errand that
     * also required a dialogue tree would be a different game.
     */
    const recordConversation = useCallback((role?: string) => {
        if (!session || !role) return;
        const credited = recordSpoken(quests, {
            role,
            locationId: session.currentLocationId
        });
        if (credited === quests) return;
        void saveSession({ ...session, quests: credited });
    }, [session, quests]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Attempt the skill a job is asking for.
     *
     * The party’s **best** member at that skill makes the try, which is the whole point
     * of having a party: the job wants a lock picked and somebody in the group picks
     * locks. Nobody has to be selected, because there is only one sensible answer and
     * asking the player to find it themselves is a menu rather than a decision.
     *
     * A day per attempt, pass or fail. Time is this game’s real currency — healing
     * costs days, the guild’s books turn over weekly — and it is the only price that
     * cannot lock a party out of their own quest log.
     */
    const attemptSkill = useCallback((questId: string) => {
        if (!session) return null;

        const quest = quests.find(one => one.id === questId);
        const step = quest ? currentStep(quest) : null;
        if (!quest || quest.status !== 'active' || step?.kind !== 'skill') return null;

        /* Only where it is about — see `placeOfStep`. The panel says so before anybody clicks. */
        const place = placeOfStep(quest);
        if (place && session.currentLocationId !== place.id) return null;

        const skillId = step.skillId ?? '';
        /* Whoever brings the most to it, attribute and skill together — see `questCheckBonus`. */
        const best = members.reduce<Character | null>((leader, member) =>
            leader === null || questCheckBonus(member, skillId, items) > questCheckBonus(leader, skillId, items)
                ? member
                : leader, null);

        if (!best) return null;

        /*
         * Seeded on the quest, the step and the day.
         *
         * So a failed attempt cannot be re-rolled by clicking again — the day is what
         * changes, and it changes because the attempt happened (ADR-005).
         */
        const roll = createRng(
            deriveSeed(session.seed, `attempt:${questId}:${quest.at}:${session.dayNumber}`)
        );

        /* The one check the game has — see `rollAgainst`. It was a d20 here and a d100 on the map. */
        const check = rollAgainst(questCheckBonus(best, skillId, items), step.difficulty ?? 12, () => roll.next());
        const passed = check.passed;

        /* Said, with the day it cost: the date in the corner moved, and nobody saw why. */
        setAwards(previous => [...previous, logEntry(
            `${best.name} takes a day over it. ${step.description}: ${describeRoll(check)}. `
            + (passed ? 'It is done.' : 'It did not work. It can be tried again, for another day.')
            + ` It is ${formatDate(session.dayNumber + 1)}.`,
            passed ? 'success' : 'info'
        )].slice(-LOG_LIMIT));

        void saveSession({
            ...session,
            dayNumber: session.dayNumber + 1,
            quests: recordSkillUse(quests, { skillId, passed })
        });

        return {
            who: best.name,
            skill: step.skillName ?? SKILLS[skillId]?.name ?? skillId,
            rolled: check.total,
            needed: check.needed,
            passed,
            said: describeRoll(check)
        };
    }, [session, quests, members, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Credit reaching a dungeon floor against every active "delve" task. */
    /**
     * Credit a "delve to depth N" task, on the session the descent produced.
     *
     * `after` is not optional decoration. This spread its own `session` closure,
     * which is the state as it was *before* the party moved — and it is called in
     * the same tick as the move, so it committed second and reverted the descent.
     * The map changed and changed straight back, with no error anywhere.
     *
     * Falling back to `session` keeps any caller that has nothing better to offer
     * working, but the one that matters passes the moved session through.
     */
    const recordQuestDepth = useCallback((depth: number, after?: GameSession) => {
        const base = after ?? session;
        if (!base) return;
        void saveSession({ ...base, quests: recordDepth(quests, depth) });
    }, [session, quests]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Credit a kill against every active "deal with" task — and to the run's own tally, which
     * the end of a run reads (`HallOfFame.tallyRun`).
     */
    const recordQuestDefeat = useCallback((
        what?: { raceId?: string; locationId?: string | null; id?: string }
    ) => {
        if (!session) return;
        const defeated = what?.id && !(session.defeated ?? []).includes(what.id)
            ? [...(session.defeated ?? []), what.id]
            : session.defeated;
        void saveSession({ ...session, quests: recordDefeat(quests, what), defeated });
    }, [session, quests]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Recount collect tasks from what the party actually carries.
     *
     * Recomputed rather than incremented on pickup, so selling or dropping the goods
     * correctly un-completes the task.
     */
    const refreshCollectedProgress = useCallback(() => {
        if (!session) return;
        void saveSession({ ...session, quests: recountCollected(quests, inPacks(members), items) });
    }, [session, quests, members, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * The same whenever the packs change, whoever changed them. Loot asked for the count above; what was
     * gathered on the road, bought, cooked or found at a base did not, and "Gather 3 wild food" stood at
     * nothing with forty wild greens in the packs. Only a count that moves is saved.
     */
    useEffect(() => {
        const current = latestSession.current;
        if (!current || members.length === 0) return;
        const known = current.quests ?? [];
        const counted = recountCollected(known, inPacks(members), items);
        if (counted !== known) void saveSession({ ...current, quests: counted });
    }, [members, items, session?.quests]); // eslint-disable-line react-hooks/exhaustive-deps

    const acceptQuest = useCallback((questId: string) => {
        if (!session) return;
        /* What is in the packs counts from the first moment, so that whoever asked can be given it right there. */
        const accepted = acceptQuestIn(quests, questId, session.dayNumber);
        const next = recountCollected(accepted, inPacks(members), items);
        const taken = accepted === quests ? undefined : next.find(quest => quest.id === questId);
        if (taken) setAwards(previous => [...previous, logEntry(describeTaken(taken), 'success')].slice(-LOG_LIMIT));
        void saveSession({ ...session, quests: next });
    }, [session, quests, members, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Hand in a finished quest: reward the party, and move the giver's world on. */
    const completeQuest = useCallback((
        questId: string,
        here?: { locationId?: string | null; roles?: string[] }
    ) => {
        if (!session || !party) return;
        const result = completeQuestIn({
            /* Counted once more: nothing is paid for things that have left the packs since. */
            quests: recountCollected(quests, inPacks(members), items), dispositions, questId, day: session.dayNumber, here
        });
        if (!result) return;

        /*
         * Everybody, not the person at the front of the file.
         *
         * This was `members[0]` alone — so a companion could walk a quest from one end
         * to the other and learn nothing from handing it in, while the leader levelled
         * for work the party did together. See `awardParty`.
         */
        awardParty(result.experienceAwarded, 'for a job finished');
        /* What they asked for is theirs now (`HandOver.ts`). After the award, which changes the same people. */
        const over = handOver(quests.find(one => one.id === questId)!, members, items);
        over.changed.forEach(one => void saveCharacter(one));
        if (over.given.length > 0) noteInLog(`You hand over ${givenSaid(over.given)}.`);
        if (result.goldAwarded > 0) announceGains([{ copper: result.goldAwarded * 100 }]);

        const updatedParty = {
            ...party,
            gold: { ...party.gold, gold: party.gold.gold + result.goldAwarded }
        };
        setParty(updatedParty);
        void PartyStorage.saveParty(updatedParty).catch(saveError =>
            console.error('Failed to save quest reward:', saveError));

        /*
         * Work done for a place earns standing with whoever holds it — and costs it with
         * their rival, which `adjustStanding` applies so no caller can take the credit
         * without the consequence. This is the "helping one angers another" rule made real:
         * clearing the Crown's roads is not free where the Freeholders are concerned.
         */
        const holder = world && session.currentLocation?.factionId
            ? (session.currentLocation.factionId as FactionId)
            : null;

        const earned = holder
            ? adjustStanding(session.standings ?? {}, holder, QUEST_STANDING_REWARD)
            : session.standings ?? {};

        void saveSession({
            ...session,
            /*
             * Recounted **after** the quest is resolved and the standing has moved.
             *
             * This is the main route by which a `standing` task advances: a job asking
             * the party to make themselves welcome is satisfied by doing the other jobs
             * on the same board, which is the shape it was written for — a reason to take
             * the rest of the work rather than a separate errand.
             */
            quests: recountStanding(result.quests, earned),
            dispositions: result.dispositions,
            standings: earned
        });
    }, [session, party, quests, dispositions, members, items, world]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Abandon a quest. A real outcome, not a cancel: the failure consequence fires and the
     * giver remembers. That is what gives the motivator weight (charter: fail forward).
     */
    const abandonQuest = useCallback((questId: string) => {
        if (!session) return;
        const result = abandonQuestIn({ quests, dispositions, questId, day: session.dayNumber });
        if (!result) return;
        void saveSession({ ...session, quests: result.quests, dispositions: result.dispositions });
    }, [session, quests, dispositions]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Every active member is at 0 HP — the party has been defeated. */
    const partyDefeated = useMemo(
        () => members.length > 0 && members.every(member => member.currentHealth <= 0),
        [members]
    );

    const defeatRule = defeatRuleOf(session);

    const setDefeatRule = useCallback((rule: DefeatRule) => {
        if (!session) return;
        void saveSession({ ...session, onDefeat: rule });
    }, [session, saveSession]);

    /**
     * The end of a run.
     *
     * The score first and the session after, and the session written straight through rather
     * than left to the coalesced save: a run marked ended with no entry in the hall would be a
     * run that vanished, and one with an entry but not marked ended only shows the tally again
     * on the next load — which writes the same entry over itself, since it is keyed by party.
     */
    const endRun = useCallback(async () => {
        /* The last save rather than the last render, so the final blow's kill is counted. */
        const last = latestSession.current ?? session;
        if (!last || !party) return;
        const people = [...members, ...reserveMembers, ...stationedMembers];
        const hero = founderOf(people);
        if (!hero) return;

        try {
            await ScoreStorage.saveScore({
                id: party.id,
                partyName: party.name,
                hero: likenessOf(hero),
                fellAt: fellAt(last),
                stats: tallyRun({ session: last, world, party, people }),
                endedAt: new Date()
            });
        } catch (scoreError) {
            console.error('Failed to record the run:', scoreError);
        }

        await saveSession({ ...last, ended: true, turnState: null });
        flushSession();
        await refreshGames();
    }, [session, party, members, reserveMembers, stationedMembers, world, saveSession, flushSession, refreshGames]);

    /** Return to the overworld. */
    const finishPrologue = useCallback(() => {
        if (!session || session.prologueRead) return;

        void saveSession({ ...session, prologueRead: true });
    }, [session, saveSession]);

    const leaveLocation = useCallback(() => {
        if (!session) return;

        /*
         * Note whose colours were flying as the party walks out.
         *
         * This is the whole of the memory the change-of-hands notice needs, and taking it
         * on the way out rather than on the way in is deliberate: recorded at the door,
         * the comparison would be equal by the time anything asked it, and a town could
         * change hands under the party's nose without a word being said.
         */
        const here = session.currentLocation;
        const seen = here && world
            ? {
                ...(session.knownHolders ?? {}),
                [here.id]: factionForLocation(
                    world.seed,
                    { id: here.id, position: here.position ?? session.worldPosition },
                    (world.territoryOverrides ?? {}) as TerritoryOverrides)
            }
            : session.knownHolders;

        /*
         * And say so. Walking out of a place wrote nothing, so the log went from the last
         * thing that happened inside straight to whatever happened on the road.
         */
        const leaving = here
            ? `You leave ${here.name}.`
            : session.currentLocationId === ENCOUNTER_LOCATION_ID
                ? 'You get clear, and back to the road.'
                : session.currentLocationId === CAMP_LOCATION_ID
                    ? 'You break camp and take to the road again.'
                    : null;
        if (leaving) setAwards(previous => [...previous, logEntry(leaving)].slice(-LOG_LIMIT));

        /*
         * And out of a base, its Healers and Cooking team see the party off — see
         * `bases/utils/Departure.ts`. Saved here rather than through `saveCharacter`, which this
         * hook declares further down.
         */
        const leftBase = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (leftBase) {
            const seenOff = departureFor({ base: leftBase, members, people: charactersById, items });
            if (seenOff.changed.length > 0) {
                const byId = new Map(seenOff.changed.map(one => [one.id, one]));
                setCharactersById(previous => {
                    const next = new Map(previous);
                    seenOff.changed.forEach(one => next.set(one.id, one));
                    return next;
                });
                setMembers(previous => previous.map(one => byId.get(one.id) ?? one));
                seenOff.changed.forEach(one => void CharacterStorage.saveCharacter(one).catch(saveError =>
                    console.error('Failed to save a member seen off from a base:', saveError)));
            }
            if (seenOff.base !== leftBase) persistBase(seenOff.base);
            if (seenOff.entries.length > 0) {
                setAwards(previous => [...previous, ...seenOff.entries.map(line => logEntry(line, 'success'))].slice(-LOG_LIMIT));
            }
        }

        /*
         * And out of a relic dungeon with the relic, the place is finished.
         *
         * *"Find it and come back up."* Finding it used to be the end, with the way back up
         * left as an afterthought. Settled here, on the way out by any way out, in the same
         * save as the leaving, so a reload cannot land between them.
         */
        /* Out of a base on the tile of the land that the party stands on, where the base has more than one. */
        const floor = leftBase ? getCurrentMap(session) : null;
        const standsAt = floor?.level === 0 ? floor.entities.find(one => one.faction === 'party' && !isDefender(one.id))?.position : undefined;
        const cameOut = leftBase && standsAt ? overlandTileAt(leftBase, standsAt) : null;

        const already = session.clearedLocationIds ?? [];
        const relic = relicBroughtOut(here, already, members, monsterRoster());
        const broughtOut = relic !== null;

        if (broughtOut && here && relic) {
            setAwards(previous => [...previous,
                logEntry(`You bring ${relic.name} up out of ${here.name}.`, 'success')].slice(-LOG_LIMIT));
        }

        void saveSession({
            ...session,
            currentLocationId: null,
            currentLocation: null,
            ...(cameOut ? { worldPosition: cameOut } : {}),
            /* The sun over the road goes on from where it stood over the town (`utils/RoadClock.ts`). */
            ...(here?.kind === 'city' || here?.kind === 'base' ? { roadTurn: turnOnLeaving(session) } : {}),
            knownHolders: seen,
            /* A camp is struck when it is left: its map goes with it. */
            mapInstances: session.mapInstances.filter(instance => !isCampInstance(instance)),
            ...(broughtOut && here ? {
                clearedLocationIds: [...already, here.id],
                quests: recordCleared(quests, here.id)
            } : {})
        });

        if (broughtOut && here) {
            awardParty(CLEAR_EXPERIENCE * Math.max(1, here.difficulty, here.landLevel ?? 1), 'for finishing a dungeon');
        }
    }, [session, world, members, quests, awardParty, charactersById, items, persistBase]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * The days that pass on the road, one line for each stretch of them.
     *
     * The date in the corner moved and the log said nothing, so six tiles through a forest
     * could take three days without a word. Only on the road: inside a place, whatever took
     * the time — a healer, a bed — says so itself. Remembered per run, so switching games
     * is not mistaken for a journey.
     */
    const lastDay = useRef<{ partyId: string; day: number } | null>(null);
    useEffect(() => {
        if (!session || !party) return;
        const day = Math.floor(session.dayNumber);
        const before = lastDay.current;
        lastDay.current = { partyId: party.id, day };

        if (!before || before.partyId !== party.id || day <= before.day) return;
        if (session.currentLocationId) return;

        const days = day - before.day;
        const date = formatDate(day);
        const atSea = world !== null && tileAtWorld(session.worldPosition.x, session.worldPosition.y, world.seed).biome === Biome.Ocean;
        setAwards(previous => [
            ...previous,
            { ...logEntry(roadLine(days, date, atSea)), road: { days, date, ...(atSea ? { atSea } : {}) } }
        ].slice(-LOG_LIMIT));

        const mending = members.filter(one => one.currentHealth > 0 && one.currentHealth < one.maxHealth * ROAD_HEALTH_UP_TO);
        if (mending.length === 0) return;
        mending.forEach(one => {
            const back = Math.max(1, Math.round(one.maxHealth * ROAD_HEALTH)) * days;
            one.currentHealth = Math.min(Math.ceil(one.maxHealth * ROAD_HEALTH_UP_TO), one.currentHealth + back);
            void saveCharacter(one);
        });
        setMembers(previous => [...previous]);
    }, [session?.dayNumber, session?.currentLocationId, party?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    // ---- Fast travel (§7.11) ------------------------------------------------

    const canFastTravel = fastTravelAllowed(session, world);

    /* The party's bases are on the list too, as the plan asks: always known, never seeded. */
    const baseLocations = useMemo(() => bases.map(base => baseLocation(base)), [bases]);

    const fastTravelDestinations = useMemo(
        () => computeFastTravelDestinations(world, session?.worldPosition ?? { x: 0, y: 0 }, baseLocations),
        [world, session?.worldPosition, baseLocations]
    );

    /**
     * Set out for somewhere already found.
     *
     * The journey is skipped but not free: the calendar advances by the distance, so the
     * party can arrive in a different season and different weather than they left in. No
     * encounter is rolled — buying safety with time is the point of the feature.
     */
    const fastTravelTo = useCallback((location: WorldLocation) => {
        if (!session || !world || !fastTravelAllowed(session, world)) return;
        // Only somewhere already discovered. Travelling to an unvisited place would make
        // exploration optional, which is the opposite of what the world is for.
        /* Or one of the party's own bases, which it knows by having made it. */
        const own = location.kind === 'base' && bases.some(base => base.id === location.id);
        if (!own && !world.discoveredLocationIds.includes(location.id)) return;

        void saveSession({
            ...session,
            worldPosition: location.position,
            // The party arrives together, so the line collapses onto the leader and unspools
            // again from here rather than trailing back across the continent.
            partyTrail: [],
            // Arriving is arriving: the accumulated encounter clock does not carry over.
            travelProgress: 0,
            dayNumber: session.dayNumber + fastTravelDays(session.worldPosition, location.position)
        });
    }, [session, world, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Captured — under the `'gaol'` rule, which a player chooses in Settings. The default is
     * `'end'`, where a wipe ends the run instead; see `endRun` and `GameSession.onDefeat`.
     *
     * The gaol forbids losing gear, so a wipe puts the party in a cell with everything they
     * were carrying. Getting out is the setback. Members wake
     * at half health and carry whatever injuries the fight left them. (A quarter, until a
     * playtest woke at 4 of 16 beside a gaoler that noticed it, and fell again on the way out.)
     */
    const clearRoad = useRef(() => {});
    const recoverFromDefeat = useCallback(() => {
        if (!session || !party) return;
        clearRoad.current(); // whoever took them on the road is not standing there still when they get out

        members.forEach(member => {
            if (member.currentHealth > 0) return;
            applyDownedInjury(member, createRng(session.seed).derive(`injury:${member.id}:${session.dayNumber}`));
            reviveCharacter(member, Math.max(1, Math.floor(member.maxHealth * GAOL_WAKE_HEALTH)));
            member.tendedSinceRest = undefined;
            void saveCharacter(member);
        });

        const built = buildPrisonInstance({
            rng: createRng(session.seed).derive('gaol'),
            worldPosition: session.worldPosition
        });

        const room = built.room;
        setTemplates(previous => new Map(previous).set(room.id, room));

        const templatesForGaol = new Map(templates).set(room.id, room);
        const spawn = spawnHostiles({
            instance: built.instance,
            templates: templatesForGaol,
            rng: createRng(session.seed).derive('gaol-guards'),
            difficulty: Math.max(1, members[0]?.level ?? 1)
        });
        spawn.monsters.forEach(monster => {
            setCharactersById(previous => new Map(previous).set(monster.id, monster));
            void CharacterStorage.saveCharacter(monster).catch(saveError =>
                console.error('Failed to save gaoler:', saveError));
        });

        const populated = markPlacementsConsumed(
            { ...built.instance, entities: [...built.instance.entities, ...spawn.entities] },
            spawn.consumed
        );

        /*
         * The party wakes together in the cell, not scattered across the gaol.
         *
         * Through `placePartyOnMap` rather than by hand. The hand-rolled version stepped a
         * fixed 2×n block out from `PRISON_ENTRY`, which walks straight into the cell block's
         * south wall: in a party of five or six, the last two members were placed *inside*
         * masonry, unable to move and invisible under the wall tile. It could drop somebody
         * on a guard, too. `placePartyOnMap` spreads from the entry cell over walkable,
         * unoccupied ground, which is what every other map already uses.
         */
        const withParty = placePartyOnMap(populated, templatesForGaol, party.marchingOrder);

        void saveSession({
            ...session,
            captured: true,
            currentLocationId: CAPTURED_LOCATION_ID,
            currentLocation: null,
            mapInstances: [
                ...session.mapInstances.filter(map => map.id !== withParty.id),
                withParty
            ],
            currentMapInstanceId: withParty.id,
            travelProgress: 0
        });
    }, [session, party, members, templates]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Drop the party into a wilderness ambush generated from the biome they were crossing.
     *
     * Built on the *travelled* session so the move and the encounter compose into one
     * update rather than racing each other.
     */
    /** Who has set upon the party on the open road, in the live world. See below. */
    const [roadFoes, setRoadFoes] = useStateOf<Character[]>(session?.id ?? null, NO_FOES);
    clearRoad.current = () => setRoadFoes(NO_FOES);
    const liveRoad = useRef(false);

    const startEncounter = useCallback((
        biome: Biome,
        position: Position,
        travelled: GameSession,
        extraTags: string[] = [],
        /**
         * The odds, where the caller knows better than the road does.
         *
         * Travelling is the default and answers for itself. A night in camp is the other
         * caller and carries a fifth of the risk — and **no mount bonus**, because a horse
         * carries you past trouble and there is no past when you have stopped and lit a
         * fire. Passing the number rather than a flag keeps the reason with the caller who
         * has it.
         */
        odds?: number
    ) => {
        if (!party) return;

        /*
         * Drawn from the run's advancing stream rather than derived from the tile alone.
         *
         * Keyed only to the position, re-crossing a tile produced a carbon copy of the same
         * ambush every time — same monster, same place, forever. The draw is spent here and
         * its new position committed with the session below, so an encounter is a one-off
         * within a run while still being exactly reproducible from a save.
         */
        const draw = uniqueSeedFor(travelled, `encounter:${position.x},${position.y}`);
        const rng = createRng(draw.seed);

        /* What lives here, by how far from the start it is. The party's own level has no part in it (`MonsterLevels.ts`). */
        const danger = monsterLevelAt(position, world?.origin ?? { x: 0, y: 0 });

        /*
         * Enough ground covered to roll — but the roll can come up empty, and mostly does.
         *
         * The check is spent from the run's own stream either way, so a quiet stretch of
         * road costs a draw exactly as a fight does and reloading cannot turn one into the
         * other. Settled country is quiet; the frontier is not.
         */
        /*
         * What the party is riding, and whether it helps *here*.
         *
         * Worked out from the biome already in hand rather than passed down from the
         * overworld, because it is the same question that hook asks — a mount counts on
         * land and a boat at sea, and nobody rides a horse across the water.
         */
        /*
         * And how quietly they go. Party stealth (`StealthGear.ts`) takes its share off what is
         * left after the mount, rather than adding to it, so the two together can never reach
         * all of it — a horse and a hood make a party hard to find, not impossible.
         */
        const avoids = 1 - (1 - avoidanceFor(party.conveyances, biome === Biome.Ocean, members.length))
            * (1 - stealthAvoidance(partyStealth(members, items)));

        /*
         * Live, a foe on the road is seen coming, and a rider can go around it or leave it behind; so
         * more of them come, and a horse hides less of the party. Forty tiles on horseback without a
         * living soul was the ride before.
         */
        const live3d = liveRoad.current && odds === undefined && biome !== Biome.Ocean;
        const onRoad = live3d
            ? Math.min(MAX_ENCOUNTER_CHANCE, encounterChance(danger, avoids / 2) * 2)
            : encounterChance(danger, avoids);

        /* And what somebody here is paying to be rid of turns up when it is looked for. */
        const sought = odds === undefined && biome !== Biome.Ocean
            ? quarryNear(travelled.quests ?? [], position, id => (world ? locationById(world.seed, id)?.position ?? null : null))
            : null;
        if (!rng.bool(odds ?? (sought ? Math.max(onRoad, QUARRY_CHANCE) : onRoad))) {
            void saveSession({ ...travelled, rngState: draw.rngState });
            return;
        }

        const build = buildEncounter({
            biome,
            rng,
            memberIds: party.marchingOrder,
            worldPosition: position,
            // Walking into the frontier should be felt, and so should coming home.
            difficulty: danger,
            /*
             * And the season, here where every ambush comes through — the road's and a
             * night in camp alike: its own tag, and which seasonal creatures are about.
             * See `Weather.SEASONS`.
             */
            extraTags: [...extraTags, ...seasonEffect(seasonForDay(travelled.dayNumber)).extraEncounterTags],
            season: seasonForDay(travelled.dayNumber),
            sought: sought ? monsterRoster().find(one => one.id === sought) : undefined
        });

        /*
         * Live, they meet the party where it walks: no other map, no curtain. They are not saved —
         * a road reloaded is a quiet road. At sea they come over the rail of the party's own ship,
         * where there used to be a bare raft of planks to fight on; and a night's camp (`odds`) is
         * a place of its own.
         */
        if (liveRoad.current && odds === undefined) {
            const packed = build.monsters.flatMap(monster => [
                monster, ...packFor(monster, rng.derive(`pack:${monster.id}`), 6).others
            ]).slice(0, biome === Biome.Ocean ? 6 : 12); // a deck has room for so many
            setRoadFoes(previous => [...previous.filter(one => one.currentHealth > 0), ...packed].slice(0, 16));
            void saveSession({ ...travelled, rngState: draw.rngState });
            return;
        }

        build.monsters.forEach(monster => {
            setCharactersById(previous => new Map(previous).set(monster.id, monster));
            void CharacterStorage.saveCharacter(monster).catch(saveError =>
                console.error('Failed to save encounter monster:', saveError));
        });

        const room = build.room;
        setTemplates(previous => new Map(previous).set(room.id, room));

        void saveSession({
            ...travelled,
            mapInstances: [
                ...travelled.mapInstances.filter(map => map.id !== build.instance.id),
                build.instance
            ],
            currentMapInstanceId: build.instance.id,
            currentLocationId: ENCOUNTER_LOCATION_ID,
            // Commit the spent draw with the encounter it paid for.
            rngState: draw.rngState
        });
    }, [party, members, items, world]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Stop for the night, out on the road.
     *
     * ## What it is *not*
     *
     * An inn and a chapel put the party back together: full health, injuries healed, for coin
     * or for days. A camp deliberately does neither of those two things. It returns a share
     * of health, gives back **all** the focus, and leaves every injury exactly where it was —
     * so a party that has been badly used still has a reason to walk to a bed, and the
     * decision *push on or stop here* stays a decision.
     *
     * Focus in full rather than in part, and that is the point of the feature rather than
     * generosity: a caster out of focus is a party member who cannot do their job, and the
     * charter's no-weak-link line is louder than any argument for rationing it. Health is
     * what a night in the open is bad at, not casting.
     *
     * ## Free, and therefore risky
     *
     * Nothing is charged, because the charter is firm that gold is never the price of
     * surviving. What a camp costs instead is a **day** and a small chance of being found —
     * a fifth of the road's, so six nights in ten thousand near home and fifteen in a hundred
     * on the frontier. A risk you accept rather than a toll you pay.
     */
    /**
     * Leave the road for a camp's map.
     *
     * Nothing is rolled here and nothing is healed. The party stands round a fire on the ground
     * the road runs over, and makes camp by going to the tent or the fire — which is where the
     * night's odds are rolled (`PlayView`, `campTerms`). Until then they can tend each other
     * with the map's own Try row, or walk off the edge back to the road.
     */
    const openCamp = useCallback(() => {
        if (!session || !world || !party || members.length === 0) return;
        const biome = createChunkManager(world.seed).biomeAt(session.worldPosition);
        const draw = uniqueSeedFor(session, `camp:${session.worldPosition.x},${session.worldPosition.y}`);
        const build = buildCamp({
            biome, seed: draw.seed, memberIds: party.marchingOrder, worldPosition: session.worldPosition
        });

        setTemplates(previous => new Map(previous).set(build.room.id, build.room));
        setAwards(previous => [...previous,
            logEntry('You leave the road and find somewhere to stop. Rest by the tent or the fire.')
        ].slice(-LOG_LIMIT));

        void saveSession({
            ...session,
            mapInstances: [
                ...session.mapInstances.filter(map => !isCampInstance(map)),
                build.instance
            ],
            currentMapInstanceId: build.instance.id,
            currentLocationId: CAMP_LOCATION_ID,
            rngState: draw.rngState
        });
    }, [session, world, party, members]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * The night's odds and who would come, while camped: the night's own chance, less what the
     * watch and the party's stealth take off — see `partyCamp` and `stealthAvoidance`. Both are
     * capped at half, so a night in camp stays a risk the party accepts.
     */
    const campTerms = useMemo((): CampTerms | null => {
        if (!session || !world || session.currentLocationId !== CAMP_LOCATION_ID) return null;
        const camp = partyCamp(members, items);
        const danger = monsterLevelAt(session.worldPosition, world.origin);
        return {
            odds: campChance(danger) * (1 - camp.watch) * (1 - stealthAvoidance(partyStealth(members, items))),
            biome: createChunkManager(world.seed).biomeAt(session.worldPosition),
            difficulty: danger,
            season: seasonForDay(session.dayNumber)
        };
    }, [session, world, members, items]);

    /**
     * The night, slept: the camp's map rolled the odds and nothing came.
     *
     * ## What it is *not*
     *
     * An inn and a chapel put the party back together: full health, injuries healed, for coin
     * or for days. A camp deliberately does neither of those two things. It returns a share
     * of health, gives back **all** the focus, and leaves every injury exactly where it was —
     * so a party that has been badly used still has a reason to walk to a bed, and the
     * decision *push on or stop here* stays a decision.
     *
     * Focus in full rather than in part, and that is the point of the feature rather than
     * generosity: a caster out of focus is a party member who cannot do their job, and the
     * charter's no-weak-link line is louder than any argument for rationing it. Health is
     * what a night in the open is bad at, not casting.
     *
     * ## Free, and therefore risky
     *
     * Nothing is charged, because the charter is firm that gold is never the price of
     * surviving. What a camp costs instead is a **day** and a chance of being found before
     * the night is had — rolled by the camp's map when the party goes to the tent or the fire,
     * and answered there with a fight rather than here with a rest.
     *
     * Then back to the road, the camp struck behind them, in the one write.
     */
    /** The hour a camp is broken at. */
    const FIRST_LIGHT = 7;
    const restAtCamp = useCallback(() => {
        if (!session || !party || members.length === 0) return;

        /* What the party has in its camping slots: more rest, and a better watch. */
        const camp = partyCamp(members, items);

        members.forEach(member => {
            /*
             * A share of the whole rather than a share of what is missing.
             *
             * The second reading heals a nearly-dead party barely at all, which is exactly
             * backwards: the night matters most to whoever needs it most. Floored at one, so
             * a camp is never a day spent for nothing.
             */
            const back = Math.max(1, Math.round(member.maxHealth * (CAMP_HEALTH + camp.rest)));
            member.currentHealth = Math.min(member.maxHealth, member.currentHealth + back);

            member.focus = maxFocusOf(member);
            // And their wounds can be tended again — see `Character.tendedSinceRest`.
            member.tendedSinceRest = undefined;

            /* Nothing survives a night — the same rule a bed follows, for the same reason. */
            clearConditions(member);
            rechargeOvernight(member, items);
            void saveCharacter(member);
        });
        setMembers(previous => [...previous]);

        const dayNumber = (Number.isFinite(session.dayNumber) ? session.dayNumber : 0) + CAMP_DAYS;

        /* The night is its own line, below — not "a day on the road" as well. See `lastDay`. */
        lastDay.current = { partyId: party.id, day: Math.floor(dayNumber) };

        setAwards(previous => [
            ...previous,
            logEntry(
                /* A quarter back (`CAMP_HEALTH`), not the wounds: those want a bed (the Phase 2 playtest read "the hurt stays hurt" while it healed). */
                'A quiet night. Watches are kept, focus comes back, and the hurt are a little better for it; wounds want a bed.',
                'success'
            ),
            logEntry('You break camp at first light and take to the road again.')
        ].slice(-LOG_LIMIT));

        void saveSession({
            ...session,
            dayNumber,
            /* First light, as the log says: the sun over the road goes on from there. */
            roadTurn: turnOnLeaving({ ...session, dayNumber }, FIRST_LIGHT),
            currentLocationId: null,
            currentLocation: null,
            mapInstances: session.mapInstances.filter(instance => !isCampInstance(instance))
        });
    }, [session, party, members, items]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Escape the gaol and return to the overworld. */
    const escapeCaptivity = useCallback(() => {
        if (!session) return;
        void saveSession({
            ...session,
            captured: false,
            currentLocationId: null,
            currentLocation: null
        });
    }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

    const saveCharacter = useCallback(async (updated: Character) => {
        setCharactersById(previous => new Map(previous).set(updated.id, updated));
        setMembers(previous => previous.map(m => (m.id === updated.id ? updated : m)));
        try {
            await CharacterStorage.saveCharacter(updated);
        } catch (saveError) {
            console.error('Failed to save character:', saveError);
        }
    }, []);

    const harvestNode = useCallback((node: ResourceNode) => {
        const current = latestSession.current ?? session;
        if (!current || harvestsLeft(node, current.harvests) <= 0) return;

        const who = bestGatherer(members, node.kind, items);
        if (!who) return;

        const result = harvest({ who, node, items });
        void saveCharacter(result.who);
        /* Over the node, on the overland: what it gave (`utils/Gains.ts`). */
        if (result.item && result.quantity > 0) announceGains([{ name: result.item.name, count: result.quantity }], { tile: node.position });

        const used = (current.harvests?.[node.id] ?? 0) + 1;
        void saveSession({ ...current, harvests: { ...(current.harvests ?? {}), [node.id]: used } });

        const left = HARVESTS_PER_NODE - used;
        setAwards(previous => [
            ...previous,
            logEntry(result.entry, result.succeeded ? 'success' : 'info'),
            ...result.progress.map(line => logEntry(line, 'success')),
            logEntry(left > 0
                ? `The ${node.kind.name} has ${left} more to give.`
                : `The ${node.kind.name} has nothing more to give.`, 'info')
        ].slice(-LOG_LIMIT));
    }, [session, members, items, saveCharacter]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * Taming a wild animal (`bases/utils/Taming.ts`): up to three tries, two to settle it. Tamed,
     * it joins the party; either way the node is gone from the world for good.
     */
    const tameNode = useCallback((node: ResourceNode) => {
        const current = latestSession.current ?? session;
        if (!current || !party || !world || !tameableKind(node)) return;
        if ((world.removedNodes ?? []).includes(node.id)) return;
        const day = Number.isFinite(current.dayNumber) ? current.dayNumber : 0;
        const result = tame({ node, members, items, day, id: `animal_${Date.now()}` });
        result.members.forEach(one => {
            const before = members.find(m => m.id === one.id);
            if (before && JSON.stringify(before.skills) !== JSON.stringify(one.skills)) void saveCharacter(one);
        });
        const updatedWorld = { ...world, removedNodes: [...(world.removedNodes ?? []), node.id], updatedAt: new Date() };
        setWorld(updatedWorld);
        void WorldStorage.saveWorld(updatedWorld).catch(saveError => console.error('Failed to save the world:', saveError));
        if (result.animal) {
            const updated = { ...party, animals: [...(party.animals ?? []), result.animal], updatedAt: new Date() };
            setParty(updated);
            void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the party:', saveError));
        }
        setAwards(previous => [...previous, ...result.lines.map((line, index) =>
            logEntry(line, index === result.lines.length - 1 ? (result.tamed ? 'success' : 'info') : 'info'))].slice(-LOG_LIMIT));
    }, [session, party, world, members, items, saveCharacter]); // eslint-disable-line react-hooks/exhaustive-deps

    const foundBase = useCallback((ground: FoundingGround, name?: string): FoundingResult => {
        const current = latestSession.current ?? session;
        if (!current || !party || !world) return { ok: false, reason: 'There is nowhere to found a base yet.' };

        const result = foundBaseHere({
            partyId: party.id,
            position: current.worldPosition,
            ground,
            worldSeed: world.seed,
            day: Number.isFinite(current.dayNumber) ? current.dayNumber : 0,
            members,
            items,
            bases,
            harvests: withRemoved(current.harvests, world.removedNodes),
            discovered: world.discoveredLocationIds,
            name
        });

        if (!result.ok) {
            setAwards(previous => [...previous, logEntry(result.reason, 'info')].slice(-LOG_LIMIT));
            return result;
        }

        persistBase(result.base);
        void saveCharacter(result.holder);

        setAwards(previous => [
            ...previous,
            logEntry(`${result.holder.name} sets the charter's seal on the ground. ${result.base.name} is founded here.`, 'success'),
            ...(bases.length === 0 ? [logEntry(FIRST_TOOLS, 'info')] : [])
        ].slice(-LOG_LIMIT));

        /* And the party walks straight onto its new ground (see the plan's *Founding a base*). */
        enterLocation(baseLocation(result.base), result.base);
        return result;
    }, [session, party, world, members, items, bases, saveCharacter, enterLocation, persistBase]);

    /**
     * A base has changed — a tile cleared or built (`BaseTiles.setTile`). It is saved at once,
     * and any of its maps the session holds is recompiled: only the chunks whose cells came out
     * different get new rooms, and the rest keep the ones they had, so the party walks on the
     * new ground straight away and pathfinding sees it.
     */
    /** The session's maps with every map of this base recompiled from it, its new rooms kept. */
    const withBaseMaps = useCallback((current: GameSession, base: Base): MapInstance[] => {
        const held = current.mapInstances.filter(map => map.locationId === base.id && isBaseMapInstance(map));
        if (held.length === 0) return current.mapInstances;

        const rebuilt = held.map(map => {
            const built = buildBaseMap(base, map.level, templates);
            return { map: refreshBaseMap(map, built.instance), rooms: built.rooms };
        });
        setTemplates(previous => {
            const next = new Map(previous);
            rebuilt.forEach(one => one.rooms.forEach(room => next.set(room.id, room)));
            return next;
        });
        return current.mapInstances.map(map => rebuilt.find(one => one.map.id === map.id)?.map ?? map);
    }, [templates]);

    const updateBase = useCallback((changed: Base) => {
        const base = discover(changed).base;
        persistBase(base);

        const current = latestSession.current ?? session;
        if (!current) return;
        const mapInstances = withBaseMaps(current, base);
        if (mapInstances !== current.mapInstances) void saveSession({ ...current, mapInstances });
    }, [session, persistBase, withBaseMaps]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Whether somebody of the party is near enough to work on a tile (`bases/utils/Sites.REACH`). */
    const canReach = (map: MapInstance, at: Position): boolean => inReach(
        /* Not through a wall, where the reach is longer than a step. */
        map.entities.filter(one => one.faction === 'party' && !one.incapacitated).map(one => one.position), at,
        liveRoad.current ? LIVE_REACH : REACH, liveRoad.current ? closesOn(buildMapGrid(map, templates)) : undefined);

    /**
     * One action of clearing on a tile of the base the party is in — see `bases/utils/Clearing.ts`.
     *
     * Somebody in the party has to be standing next to the tile, or it says so (`away`) and
     * nothing happens. Otherwise it is an action like a step: it ticks the shared clock, and a
     * morning passes the calendar. The work is kept on the tile and saved as it happens, so a
     * clear left half done is still half done. When the tile is cleared, the map under the party
     * is recompiled, the worker's pack and skill are saved, and the log says what came of it.
     */
    const workBaseTile = useCallback((position: Position, seen?: string): (ClearingStep & { interrupted?: boolean; uncovered?: boolean }) | { status: 'away' } => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (!current || here?.kind !== 'base') return { status: 'refused', reason: 'This is not a base.' };
        const base = basesRef.current.find(one => one.id === here.id);
        const map = getCurrentMap(current);
        if (!base || !map) return { status: 'refused', reason: 'This base cannot be read.' };

        if (!canReach(map, position)) return { status: 'away' };

        /* A base with a Mining team working gets more from the party's own mining clears. */
        const kind = clearableAt(base, map.level, position);
        const extraShares = kind?.skill === 'mining' && staffOf(base, 'miner', charactersById).length > 0 ? MINING_TEAM_SHARES : 0;
        const step = clearStep({
            base, depth: map.level, position, members, items, claimed: claimedByOthers(basesRef.current, base), extraShares, seen
        });
        /* A refusal ends the job, so it is said once: most often, the tool it takes. */
        if (step.status === 'refused') {
            setAwards(previous => [...previous, logEntry(step.reason, 'info')].slice(-LOG_LIMIT));
            return step;
        }

        /*
         * A cleared tile may reach a hidden den (`bases/utils/Dens.ts`): its ground opens, and what
         * lives there is put on the map beside the party, or an event is settled on the spot.
         */
        const opening = step.status === 'cleared'
            ? openDens({
                base: step.base, depth: map.level, position, items,
                level: Math.max(1, ...members.map(one => one.level ?? 1))
            , hour: isNightInTown(current.townClock) ? 'night' : 'day' })
            : null;
        const opened_ = opening?.base ?? step.base;

        /*
         * And a hazard in the tile springs (`bases/utils/Hazards.ts`): only ever as the party
         * clears. A flame is one of the party near it carrying a light.
         */
        const site = step.status === 'cleared' ? hazardAt(opened_, map.level, position) : null;
        const standingParty = map.entities.filter(one => one.faction === 'party' && !one.incapacitated);
        const sprung = site ? springHazard({
            base: opened_,
            site,
            party: standingParty.map(one => ({ id: one.characterId, position: one.position })),
            flame: standingParty.some(one => {
                const who = charactersById.get(one.characterId);
                return !!who && carriedRadius(who, items) > 0
                    && Math.max(Math.abs(one.position.x - position.x), Math.abs(one.position.y - position.y)) <= FLAME_REACH;
            }),
            today: current.dayNumber
        }) : null;
        const saved = sprung?.base ?? opened_;
        persistBase(saved);
        const before = current.townClock ?? 0;
        const after = before + 1;
        const days = morningsBetween(before, after);
        const lines: PlayLogEntry[] = [];
        if (step.status === 'working' && step.progress <= workPerAction(step.worker, step.kind)) {
            const by = workedBy(step.worker.name, seen);
            lines.push(logEntry(`${by.name} sets to work on the ${step.kind.name}${by.advice}.`));
            /* And what is wrong with it, if anything is: the hazard's hint, said again. */
            const warned = hazardAt(base, map.level, position);
            if (warned) lines.push(logEntry(HAZARD_TYPES[warned.type].hint, 'info'));
        }
        if (!map.underground && isNightInTown(after) !== isNightInTown(before)) {
            lines.push(logEntry(isNightInTown(after)
                ? `Dusk over ${base.name}. The fire is the only light, and the dark comes in past it.`
                : `Dawn over ${base.name}. A new day.`));
        }
        if (step.status === 'cleared') {
            /* The worker's sheet, with the clear's roll on it, and any hurt from a hazard below. */
            if (!sprung?.hurt.some(one => one.id === step.worker.id)) void saveCharacter(step.worker);
            /* And whoever's crude tool did the work, worn by it (`items/utils/Wear.ts`). */
            const holder = step.toolHolder;
            if (holder && !sprung?.hurt.some(one => one.id === holder.id)) void saveCharacter(holder);
            lines.push(logEntry(step.entry, step.succeeded ? 'success' : 'info'),
                ...step.progress.map(line => logEntry(line, 'success')));
        }

        /* What came out of the ground: creatures to fight, or a find. */
        const opened: DenOpening[] = opening?.opened ?? [];
        const arrivals: MapEntity[] = [];
        opened.forEach(one => {
            const what = step.status === 'cleared' ? step.kind.name.toLowerCase() : 'ground';
            if (one.creatures.length > 0) {
                const monsters = one.creatures.map(({ monster }) => monster);
                lines.push(logEntry(`Clearing the ${what} breaks into ${denName(one.site, monsters)}: `
                    + `${monsters.map(monster => monster.name).join(', ')}.`, 'danger'));
                one.creatures.forEach(({ monster, at }) => {
                    setCharactersById(previous => new Map(previous).set(monster.id, monster));
                    void CharacterStorage.saveCharacter(monster).catch(saveError =>
                        console.error('Failed to save a den creature:', saveError));
                    const { cx, cy } = chunkOf(at);
                    arrivals.push({
                        id: `entity_${monster.id}`, characterId: monster.id, position: at,
                        roomInstanceId: `${map.id}_c${cx}_${cy}`, faction: 'hostile',
                        /* All of them have just been named: nobody else is in there (`Packs.ts`). */
                        pack: 1
                    });
                });
                return;
            }
            if (one.traveller) {
                const thanks = one.found.length > 0 ? ` They give ${listFound(one.found)} for the store.` : '';
                announceGains(one.found.map(got => ({ name: got.item.name, count: got.quantity })), { cell: position });
                lines.push(logEntry(`Behind the ${what} is ${denName(one.site)}: ${one.traveller.name} the `
                    + `${one.traveller.race.name} ${one.traveller.characterClass.name}, freed.${thanks}`, 'success'));
                return;
            }
            announceGains(one.found.map(got => ({ name: got.item.name, count: got.quantity })), { cell: position });
            lines.push(logEntry(`Behind the ${what} is ${denName(one.site)}: `
                + `${one.found.length > 0 ? listFound(one.found) : 'nothing worth keeping'}, into the store.`, 'success'));
        });
        /*
         * Who a hazard hurt — after the worker's own sheet, so the clear's roll is not lost and the
         * hurt is not undone. Never past 1 health (`Hazards.hurtBy`).
         */
        sprung?.hurt.forEach(({ id, damage }) => {
            const who = step.status === 'cleared' && step.worker.id === id ? step.worker
                : step.status === 'cleared' && step.toolHolder?.id === id ? step.toolHolder
                    : members.find(one => one.id === id);
            if (who) void saveCharacter({ ...who, currentHealth: hurtBy(who.currentHealth, damage) });
        });
        if (sprung) lines.push(logEntry(sprung.entry, sprung.tone));
        if (lines.length > 0) setAwards(previous => [...previous, ...lines].slice(-LOG_LIMIT));

        const rebuilt = step.status === 'cleared' ? withBaseMaps(current, saved) : current.mapInstances;
        void saveSession({
            ...current,
            townClock: after,
            ...(days > 0 ? { dayNumber: (Number.isFinite(current.dayNumber) ? current.dayNumber : 0) + days } : {}),
            mapInstances: arrivals.length > 0
                ? rebuilt.map(one => (one.id === map.id ? { ...one, entities: [...one.entities, ...arrivals] } : one))
                : rebuilt
        });

        /* A floor that gave way: the party falls through, to the rope back up below. */
        if (sprung?.fall) takeStairsRef.current?.(position);

        /* A freed traveller offers to come along, and does if there is room. */
        opened.forEach(one => {
            const traveller = one.traveller;
            if (!traveller) return;
            const joined = recruitCompanion(traveller);
            setAwards(previous => [...previous, logEntry(joined
                ? `${traveller.name} joins you.`
                : `${traveller.name} would come with you, but your party is full, and goes on their way.`,
            joined ? 'success' : 'info')].slice(-LOG_LIMIT));
        });
        /* A den or a hazard is the end of a clear's job, even one with more tiles to go (`Clearing.clearingRoute`). */
        return opened.length > 0 || sprung ? { ...step, interrupted: true, uncovered: opened.some(one => one.found.length > 0) } : step;
    }, [session, members, items, persistBase, withBaseMaps, saveCharacter, recruitCompanion]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * A held den whose creatures are all gone from the base's map — downed, or fled for good — is
     * cleared: its ground becomes the base's, and what it held goes into the store. Checked
     * whenever the map changes, which is every blow struck, so it lands the moment the last one
     * falls. See `bases/utils/Dens.settleDens`.
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (!current || here?.kind !== 'base') return;
        const base = basesRef.current.find(one => one.id === here.id);
        if (!base?.dens) return;
        const map = getCurrentMap(current);
        if (!map || !isBaseMapInstance(map)) return;

        const standing = new Set(map.entities
            .filter(one => one.faction === 'hostile' && !one.incapacitated)
            .map(one => one.characterId));
        const result = settleDens({ base, depth: map.level, standing, items });
        if (result.settled.length === 0) return;

        persistBase(result.base);
        result.settled.forEach(one => announceGains(one.found.map(got => ({ name: got.item.name, count: got.quantity }))));
        /* Clearing a den in a faction's land earns its standing, and costs the rival half (`bases/utils/Contracts.ts`). */
        const holder = holderOf(result.base);
        const earned = holder ? adjustStanding(current.standings ?? {}, holder, DEN_STANDING * result.settled.length) : current.standings ?? {};
        setAwards(previous => [...previous, ...result.settled.map(one => logEntry(
            `${denName(one.site).replace(/^a /, 'The ')} is cleared, and its ground is yours.`
            + (one.found.length > 0 ? ` Found there, into the store: ${listFound(one.found)}.` : '')
            + (holder ? ` ${FACTIONS[holder].name} think the better of the party for it.` : ''),
            'success'))].slice(-LOG_LIMIT));
        void saveSession({ ...current, mapInstances: withBaseMaps(current, result.base), standings: earned });
    }, [session?.mapInstances]); // eslint-disable-line react-hooks/exhaustive-deps

    /** The base the party is standing in, if it is in one. */
    const baseHere = useMemo(() => {
        const here = session?.currentLocation;
        return here?.kind === 'base' ? bases.find(one => one.id === here.id) ?? null : null;
    }, [session?.currentLocation, bases]);

    /** A base that has grown onto another tile of the land says so: it used to happen without a word. */
    const landOf = useRef<{ id: string; tiles: number } | null>(null);
    useEffect(() => {
        const tiles = baseHere ? tilesOf(baseHere).length : 0;
        const before = landOf.current;
        landOf.current = baseHere ? { id: baseHere.id, tiles } : null;
        if (!baseHere || before?.id !== baseHere.id || tiles <= before.tiles) return;
        const newest = (baseHere.absorbed ?? [])[(baseHere.absorbed ?? []).length - 1];
        const way = newest ? bearingFrom(baseHere.position, newest) : null;
        setAwards(previous => [...previous, logEntry(
            `${baseHere.name} reaches onto new land${way ? ` to the ${way}` : ''}: ${tiles} tiles of the country are its own now. The party can leave from there, and come in there.`,
            'success')].slice(-LOG_LIMIT));
        awardParty(GROWTH_EXPERIENCE, 'for new land');
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each new tile
    }, [baseHere?.id, baseHere?.absorbed]);

    /*
     * The bases' workers, caught up to the calendar — see `bases/utils/CatchUp.ts`.
     *
     * On load, and whenever a day passes anywhere, every base behind the calendar works out the
     * days since. What happens at the base the party is in is said at once, and its map rebuilt
     * if anything was finished. Anywhere else it waits as the base's news, said when the party
     * next comes in.
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        if (loading || !current) return;
        const today = Math.floor(Number.isFinite(current.dayNumber) ? current.dayNumber : 0);
        const due = basesRef.current.filter(one => Math.floor(one.workedDay ?? one.foundedDay) < today);
        if (due.length === 0) return;

        const hereId = current.currentLocation?.kind === 'base' ? current.currentLocation.id : null;
        const map = hereId ? getCurrentMap(current) : null;
        const occupied = new Set((map?.level === 0 ? map.entities : []).map(one => `${one.position.x},${one.position.y}`));
        const people = new Map(charactersById);
        const tended: Character[] = [];
        let rebuilt: Base | null = null;
        const said: string[] = [];

        const warned: string[] = [];
        /* What Couriers carried, by base: put in once every base is caught up (`bases/utils/Couriers.ts`). */
        const arriving: Array<{ toId: string; fromName: string; counts: Record<string, number>; by?: 'ship' }> = [];
        /* Supply contracts the holders post over these days (`bases/utils/Contracts.ts`). */
        const posted: Quest[] = [];
        due.forEach(before => {
            const result = catchUp({
                base: before, today, people, items, occupied: before.id === hereId ? occupied : undefined,
                encountersOff: current.encountersOff === true,
                raider: raidingFaction({ base: before, worldSeed: world?.seed, standings: current.standings ?? {} }),
                bases: basesRef.current
            });
            /* Visitors who came over those days, waiting to be seen (`bases/utils/Visitors.ts`). */
            const visiting = arrivalsOver({
                base: result.base, from: Math.floor(before.workedDay ?? before.foundedDay), to: today, standings: current.standings ?? {}
            });
            let after = visiting.base;
            const offers = contractsPosted({
                base: after, from: Math.floor(before.workedDay ?? before.foundedDay), to: today,
                standings: current.standings ?? {}, quests: [...(current.quests ?? []), ...posted], items
            });
            posted.push(...offers);
            const lines = [
                ...(result.report ? reportLines(after, result.report, items, basesRef.current) : []),
                ...visiting.came.map(one => arrivalLine(after, one)),
                ...offers.map(one => `${one.giver.name} post a contract at ${after.name}: ${one.steps[0].description.replace(/^Deliver /, '')}.`)
            ];
            result.report?.deliveries.forEach((counts, toId) => arriving.push({ toId, fromName: before.name, counts }));
            result.report?.shipped?.forEach((counts, toId) => arriving.push({ toId, fromName: before.name, counts, by: 'ship' }));
            if (before.id === hereId) {
                said.push(...lines);
                if (result.report && (result.report.built.length > 0 || result.report.settled > 0)) rebuilt = after;
            } else if (lines.length > 0) {
                after = { ...after, news: withNews(after.news, lines) };
                /* A raid's warning cannot wait for the party to come in: it is said now, too. */
                if (result.report?.announced) warned.push(announcement(after, result.report.announced, result.report.watched));
            }
            result.changed.forEach(one => { people.set(one.id, one); tended.push(one); });
            persistBase(after);
        });

        /* The Couriers' loads, into the far stores: always, even over capacity. */
        arriving.forEach(({ toId, fromName, counts, by }) => {
            const to = basesRef.current.find(one => one.id === toId);
            if (!to) return;
            let filled = to;
            Object.entries(counts).forEach(([itemId, count]) => { filled = storeItems(filled, itemId, count); });
            const line = by === 'ship'
                ? `A ship from ${fromName} puts in at ${to.name} and unloads ${goodsSaid(counts, items)}.`
                : `Couriers from ${fromName} arrive at ${to.name} with ${goodsSaid(counts, items)}.`;
            if (to.id === hereId) said.push(line);
            else filled = { ...filled, news: withNews(filled.news, [line]) };
            persistBase(filled);
        });

        if (tended.length > 0) {
            setCharactersById(people);
            tended.forEach(one => void CharacterStorage.saveCharacter(one).catch(saveError =>
                console.error('Failed to save a member tended at a base:', saveError)));
        }
        if (said.length > 0) setAwards(previous => [...previous, ...said.map(line => logEntry(line, 'success'))].slice(-LOG_LIMIT));
        if (warned.length > 0) setAwards(previous => [...previous, ...warned.map(line => logEntry(line, 'danger'))].slice(-LOG_LIMIT));
        if (rebuilt || posted.length > 0) {
            void saveSession({
                ...current,
                ...(rebuilt ? { mapInstances: withBaseMaps(current, rebuilt) } : {}),
                ...(posted.length > 0 ? { quests: [...(current.quests ?? []), ...posted] } : {})
            });
        }
    }, [loading, session?.dayNumber, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * The stationed onto a base's map as defenders (`bases/utils/Defenders.ts`): each at their
     * post, round the rally point, or where they are; whoever is in a watchtower lent its bow.
     * Anyone already defending stays as they are. Hands back the map, the base (its loans) and
     * what to say.
     */
    const musterOnto = (base: Base, map: MapInstance, rooms: Map<string, Room>): { map: MapInstance; base: Base; line: string | null } => {
        const people = charactersByIdRef.current;
        const already = new Set(map.entities.filter(one => isDefender(one.id)).map(one => one.characterId));
        const grid = buildMapGrid(map, rooms);
        const musters = musterDefenders({ base, depth: map.level, grid, people }).filter(one => !already.has(one.characterId));
        if (musters.length === 0) return { map, base, line: null };
        const loans = { ...(base.towerLoans ?? {}) };
        const said: string[] = [];
        const entities: MapEntity[] = musters.map(one => {
            const who = people.get(one.characterId);
            if (who && one.post === 'watchtower') {
                const armed = armForTower(who, items);
                if (armed.lent) loans[who.id] = armed.held;
                if (armed.who !== who) void saveCharacter(armed.who);
            }
            const name = who?.name ?? 'Somebody';
            said.push(one.post === 'watchtower' ? `${name} takes the watchtower`
                : one.post === 'guard_post' ? `${name} the guard post`
                    : one.post === 'rally_point' ? `${name} runs to the rally point` : `${name} takes up arms`);
            return {
                id: defenderEntityId(one.characterId), characterId: one.characterId, position: one.position,
                roomInstanceId: grid.roomAt(one.position)?.instanceId ?? `${map.id}_c0_0`, faction: 'party'
            };
        });
        return {
            map: { ...map, entities: [...map.entities, ...entities] },
            base: { ...base, towerLoans: loans },
            line: `To arms! ${said.join(', ')}.`
        };
    };

    /**
     * The defenders off a base's maps and figures again: the tower's bow back on its rack, and,
     * after a raid won, the downed revived and the hurt tended by a Healer working there.
     */
    const disbandFrom = (base: Base, maps: MapInstance[], won: boolean): { maps: MapInstance[]; base: Base; line: string | null } => {
        const people = charactersByIdRef.current;
        Object.entries(base.towerLoans ?? {}).forEach(([id, held]) => {
            const who = people.get(id);
            if (who) void saveCharacter(returnTowerBow(who, held));
        });
        const cleared = maps.map(one => (one.locationId === base.id && isBaseMapInstance(one) && one.entities.some(e => isDefender(e.id))
            ? { ...one, entities: one.entities.filter(e => !isDefender(e.id)) }
            : one));
        const tended = won ? tendAfterRaid(base, people) : [];
        tended.forEach(one => { void saveCharacter(one); });
        const { towerLoans: _loans, ...rest } = base;
        void _loans;
        return {
            maps: cleared,
            base: rest,
            line: tended.length > 0 ? `The healers at ${base.name} tend the wounded: ${tended.map(one => one.name).join(', ')}.` : null
        };
    };

    /*
     * A raid that is due starts the moment the party is at the base — as it arrives, or at once
     * if it is there when the day comes (`bases/utils/Raids.ts`). Its raiders are put on the
     * layer it comes to, at the edge of the cleared ground or up the tunnels, away from the party.
     * Held while random encounters are off.
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (loading || !current || here?.kind !== 'base') return;
        const base = basesRef.current.find(one => one.id === here.id);
        const today = Math.floor(Number.isFinite(current.dayNumber) ? current.dayNumber : 0);
        if (!base || !raidIsDue(base, today, current.encountersOff === true)) return;
        /* Only once the party stands on one of its maps: entering saves the map as it arrives. */
        const standingOn = getCurrentMap(current);
        if (!standingOn || !isBaseMapInstance(standingOn) || standingOn.locationId !== base.id
            || !standingOn.entities.some(one => one.faction === 'party')) return;
        /* On the surface, the hour's creatures: the night's after dark (`bases/utils/Raids.ts`). */
        /* Who can fight it: the party's up, and the stationed up (`Raids.startRaid` sends the leader alone against one). */
        const fighters = members.filter(one => one.currentHealth > 0).length
            + (base.stationed ?? []).filter(one => (charactersById.get(one.characterId)?.currentHealth ?? 0) > 0).length;
        const started = startRaid(base, today, standingOn.level === 0 ? (isNightInTown(current.townClock) ? 'night' : 'day') : undefined, fighters);
        const raid = started?.base.raid;
        if (!started || !raid) return;

        /* The layer it comes to: the map the party is on, one stored, or one built for it. */
        const targetId = baseMapId(base.id, raid.depth);
        const stored = current.mapInstances.find(one => one.id === targetId);
        const built = stored ? null : buildBaseMap(started.base, raid.depth, templates);
        const target = stored ?? built!.instance;
        const rooms = new Map(templates);
        built?.rooms.forEach(room => rooms.set(room.id, room));
        if (built) setTemplates(rooms);

        const grid = buildMapGrid(target, rooms);
        const spots = raidEntrances({
            base: started.base, depth: raid.depth, grid, count: started.raiders.length,
            rng: entranceRng(base, raid),
            party: target.entities.filter(one => one.faction === 'party').map(one => one.position)
        });
        if (spots.length === 0) return;
        const come = started.raiders.slice(0, spots.length);
        come.forEach(monster => {
            setCharactersById(previous => new Map(previous).set(monster.id, monster));
            void CharacterStorage.saveCharacter(monster).catch(saveError =>
                console.error('Failed to save a raider:', saveError));
        });
        const arrivals: MapEntity[] = come.map((monster, index) => ({
            id: `entity_${monster.id}`, characterId: monster.id, position: spots[index],
            roomInstanceId: grid.roomAt(spots[index])?.instanceId ?? `${target.id}_c0_0`, faction: 'hostile',
            /* As many as the watch counted, in the live world too: none of them brings a pack (`Packs.ts`). */
            pack: 1
        }));
        const raidedBase = { ...started.base, raid: { ...raid, raiders: come.map(one => one.id) } };
        /* And the stationed to arms, on the surface where they are (`bases/utils/Defenders.ts`). */
        const mustered = musterOnto(raidedBase, { ...target, entities: [...target.entities, ...arrivals] }, rooms);
        persistBase(mustered.base);
        setAwards(previous => [...previous, logEntry(
            `${base.name} is raided! ${forceName(raid.force).replace(/^a /, 'A ')} come ${raidWhere(raid)}: `
            + `${come.map(one => one.name).join(', ')}.`, 'danger'),
        ...(mustered.line ? [logEntry(mustered.line, 'info')] : [])].slice(-LOG_LIMIT));
        const withRaiders = mustered.map;
        void saveSession({
            ...current,
            mapInstances: stored
                ? current.mapInstances.map(one => (one.id === targetId ? withRaiders : one))
                : [...current.mapInstances, withRaiders]
        });
    }, [loading, session?.dayNumber, session?.currentLocation, session?.currentMapInstanceId, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * A raid none of whose raiders stands is won: what they carried goes into the store
     * (`Raids.settleRaid`). Checked whenever a map changes, as a den is.
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (!current || here?.kind !== 'base') return;
        const base = basesRef.current.find(one => one.id === here.id);
        const raid = base?.raid;
        if (!base || !raid || raid.status === 'announced') return;
        const map = current.mapInstances.find(one => one.id === baseMapId(base.id, raid.depth));
        if (!map) return;
        const standing = new Set(map.entities
            .filter(one => one.faction === 'hostile' && !one.incapacitated)
            .map(one => one.characterId));
        const today = Math.floor(Number.isFinite(current.dayNumber) ? current.dayNumber : 0);
        const won = settleRaid({ base, standing, items, today });
        if (!won) return;
        const disbanded = disbandFrom(rearmTraps(won.base), current.mapInstances, true);
        persistBase(disbanded.base);
        announceGains(won.found.map(got => ({ name: got.item.name, count: got.quantity })));
        setAwards(previous => [...previous, logEntry(
            `The raid on ${base.name} is beaten off.`
            + (won.found.length > 0 ? ` What the raiders carried, into the store: ${listFound(won.found)}.` : ''),
            'success'), ...(disbanded.line ? [logEntry(disbanded.line, 'success')] : [])].slice(-LOG_LIMIT));
        if (disbanded.maps !== current.mapInstances) void saveSession({ ...current, mapInstances: disbanded.maps });
    }, [session?.mapInstances]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * Raiders left over when the party comes back: the stationed take up arms again, and turn on
     * them (`bases/utils/Defenders.ts`). Only on the layer the raiders hold, and only once a visit.
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (loading || !current || here?.kind !== 'base') return;
        const base = basesRef.current.find(one => one.id === here.id);
        const map = getCurrentMap(current);
        const raid = base?.raid;
        if (!base || !map || !isBaseMapInstance(map) || raid?.status !== 'left_over' || raid.depth !== map.level) return;
        if (!map.entities.some(one => one.faction === 'party' && !isDefender(one.id))) return;
        if (map.entities.some(one => isDefender(one.id))) return;
        if (!map.entities.some(one => raid.raiders.includes(one.characterId) && !one.incapacitated)) return;
        const mustered = musterOnto(base, map, templates);
        if (!mustered.line) return;
        persistBase(mustered.base);
        setAwards(previous => [...previous, logEntry(mustered.line!, 'info')].slice(-LOG_LIMIT));
        void saveSession({ ...current, mapInstances: current.mapInstances.map(one => (one.id === map.id ? mustered.map : one)) });
    }, [loading, session?.currentLocation, session?.currentMapInstanceId, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * The party has left a base with raiders still standing: they stay where they are, idle, and
     * the base's work stops until they are cleared (`Raids.leaveRaid`).
     */
    useEffect(() => {
        const current = latestSession.current ?? session;
        const hereId = session?.currentLocation?.kind === 'base' ? session.currentLocation.id : null;
        let maps = current?.mapInstances ?? [];
        basesRef.current.filter(one => one.id !== hereId).forEach(one => {
            const defending = maps.some(map => map.locationId === one.id && map.entities.some(e => isDefender(e.id)));
            if (one.raid?.status !== 'under_way' && !defending) return;
            const disbanded = defending ? disbandFrom(one, maps, false) : { maps, base: one, line: null };
            maps = disbanded.maps;
            /* Back to the edge they came by, off the way in (`Raids.withdrawRaiders`). */
            const raidMapId = one.raid ? baseMapId(one.id, one.raid.depth) : null;
            maps = maps.map(map => (map.id === raidMapId
                ? withdrawRaiders({ base: disbanded.base, map, grid: buildMapGrid(map, templates) })
                : map));
            persistBase(leaveRaid(disbanded.base));
        });
        if (current && maps !== current.mapInstances) void saveSession({ ...current, mapInstances: maps });
    }, [session?.currentLocation, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /* And a base's news, said as the party comes in, once. */
    useEffect(() => {
        if (!baseHere || !baseHere.news || baseHere.news.length === 0) return;
        const news = baseHere.news;
        setAwards(previous => [...previous, ...news.map(line => logEntry(line, 'info'))].slice(-LOG_LIMIT));
        /*
         * Cleared on the latest record, not on `baseHere`: that is the render's copy, and a raid
         * starting as the party comes in has moved the record on since. Saving the copy put the
         * raid back to announced, and it started again: two bands of raiders (found in play).
         */
        const latest = basesRef.current.find(one => one.id === baseHere.id) ?? baseHere;
        persistBase({ ...latest, news: [] });
    }, [baseHere?.id, baseHere?.news]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Plan a ghost at the base the party is in — see `bases/utils/Blueprints.ts`. From anywhere on
     * the map: a ghost is a promise, worked later by Builders or the party. A refusal is logged.
     */
    /** Cells somebody stands on, where nothing can be built. In the live world the party steps aside for it. */
    const standingOn = (map: MapInstance): Set<string> => new Set(map.entities
        .filter(one => !one.incapacitated && !(liveRoad.current && one.faction === 'party'))
        .map(one => `${one.position.x},${one.position.y}`));

    const planBaseTile = useCallback((position: Position, recipeId: string, choiceId: string): 'planned' | 'refused' => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const recipe = tileRecipe(recipeId);
        const choice = recipe ? materialChoice(recipe, choiceId) : undefined;
        if (!current || !base || !map || !recipe || !choice) return 'refused';
        const occupied = standingOn(map);
        const refused = planRefusal({ base, depth: map.level, position, recipe, choice, occupied });
        if (refused) {
            setAwards(previous => [...previous, logEntry(refused, 'info')].slice(-LOG_LIMIT));
            return 'refused';
        }
        persistBase(planTile({ base, depth: map.level, position, recipe, choice }));
        return 'planned';
    }, [session, persistBase]);

    /** The ghost or started tile planned at a place on the map the party is on, if there is one. */
    const plannedAt = useCallback((position: Position): { recipe: string; variant: string; name: string } | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!base || !map) return null;
        const plan = layerOf(base, map.level) ? storedTile(layerOf(base, map.level)!, position)?.plan : undefined;
        const recipe = plan ? tileRecipe(plan.recipe) : undefined;
        const choice = recipe && plan ? materialChoice(recipe, plan.variant) : undefined;
        return plan && choice ? { recipe: plan.recipe, variant: plan.variant, name: choice.name } : null;
    }, [session]);

    /** Cancel a planned tile at the base the party is in, by its place in the queue. */
    const cancelBasePlan = useCallback((key: string, baseId?: string): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = baseId
            ? basesRef.current.find(one => one.id === baseId)
            : here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (!base) return 'There is no base here.';
        const { depth, position } = fromPlanKey(key);
        const changed = cancelPlan(base, depth, position);
        persistBase(changed);
        /* At the base the party is in, the ghost goes from the map too. */
        if (current && here?.kind === 'base' && here.id === base.id) void saveSession({ ...current, mapInstances: withBaseMaps(current, changed) });
        return 'Cancelled, and any work in it with it.';
    }, [session, persistBase, withBaseMaps]); // eslint-disable-line react-hooks/exhaustive-deps

    /** Move a planned tile at the base the party is in up or down the queue. */
    const moveBasePlan = useCallback((key: string, by: -1 | 1, baseId?: string): void => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = baseId
            ? basesRef.current.find(one => one.id === baseId)
            : here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (base) persistBase(moveInQueue(base, key, by));
    }, [session, persistBase]);

    /**
     * Give a base a new name, from anywhere. The overland, the fast-travel list and the base's
     * own maps all read the name from the record, so they follow. Says what happened.
     */
    /**
     * A new courier route from a base, from anywhere (`bases/utils/Couriers.ts`): to another of the
     * party's bases, one good, keeping at least so many. Said back; a route to the same place
     * gains the good instead.
     */
    const addCourierRoute = useCallback((baseId: string, toBaseId: string, itemId: string, keep: number, by: 'couriers' | 'ship' = 'couriers'): string => {
        const base = basesRef.current.find(one => one.id === baseId);
        const to = basesRef.current.find(one => one.id === toBaseId);
        const item = items.find(one => one.id === itemId);
        if (!base || !to || !item || base.id === to.id) return 'That route goes nowhere.';
        const kept = Math.max(0, Math.floor(keep));
        const ship = by === 'ship';
        const same = (base.routes ?? []).find(one => one.toBaseId === to.id && (one.by === 'ship') === ship);
        const changed = same
            ? { ...base, routes: (base.routes ?? []).map(one => (one.id === same.id
                ? { ...one, goods: [...one.goods.filter(good => good.itemId !== item.id), { itemId: item.id, keep: kept }] }
                : one)) }
            : addRoute(base, { toBaseId: to.id, goods: [{ itemId: item.id, keep: kept }], ...(ship ? { by: 'ship' as const } : {}) }, `route_${Date.now()}`);
        persistBase(changed);
        return ship
            ? `Ships will carry ${item.name} from ${base.name} to ${to.name}, keeping ${kept} at ${base.name}.`
            : `Couriers will carry ${item.name} from ${base.name} to ${to.name}, keeping ${kept} at ${base.name}.`;
    }, [items, persistBase]);

    /*
     * A vehicle given to a base, or taken back (`bases/utils/Vehicles.ts`): out of the party's
     * set and into the base's, or home again. Only at the base, where the vehicle is.
     */
    const assignBaseVehicle = useCallback((baseId: string, conveyanceId: string, task: VehicleTask, routeId?: string): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        if (!party || !base || !current) return 'There is no such base.';
        const owned = party.conveyances ?? [];
        const here = current.currentLocation?.kind === 'base' && current.currentLocation.id === base.id;
        const refused = assignRefusal({ base, owned, conveyanceId, task, here, routeId });
        if (refused) return refused;
        const what = conveyanceById(conveyanceId)!;
        const day = Number.isFinite(current.dayNumber) ? current.dayNumber : 0;
        persistBase(assignVehicle(base, conveyanceId, task, day, routeId));
        const updated = { ...party, conveyances: owned.filter(one => one !== conveyanceId), updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the party:', saveError));
        return `${what.name} stay${what.name.endsWith('s') ? '' : 's'} at ${base.name}, for ${TASK_NAMES[task]}. The party can buy or build another.`;
    }, [party, session, persistBase]); // eslint-disable-line react-hooks/exhaustive-deps

    const releaseBaseVehicle = useCallback((baseId: string, conveyanceId: string): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        if (!party || !base || !current) return 'There is no such base.';
        const owned = party.conveyances ?? [];
        const here = current.currentLocation?.kind === 'base' && current.currentLocation.id === base.id;
        const refused = releaseRefusal({ base, owned, conveyanceId, here });
        if (refused) return refused;
        persistBase(releaseVehicle(base, conveyanceId));
        const updated = { ...party, conveyances: [...owned, conveyanceId], updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the party:', saveError));
        return `The party takes the ${conveyanceById(conveyanceId)!.name.toLowerCase()} back from ${base.name}.`;
    }, [party, session, persistBase]); // eslint-disable-line react-hooks/exhaustive-deps

    /** A courier route taken off a base, or one good off it, from anywhere. */
    const removeCourierRoute = useCallback((baseId: string, routeId: string, itemId?: string): string => {
        const base = basesRef.current.find(one => one.id === baseId);
        const route = base?.routes?.find(one => one.id === routeId);
        if (!base || !route) return 'There is no such route.';
        const goods = itemId ? route.goods.filter(good => good.itemId !== itemId) : [];
        persistBase(goods.length > 0
            ? { ...base, routes: (base.routes ?? []).map(one => (one.id === routeId ? { ...one, goods } : one)) }
            : removeRoute(base, routeId));
        return 'The route is changed.';
    }, [persistBase]);

    /** The bases the party could go to now by the base waypoint it stands beside, if it stands beside one. */
    const basesByWaypoint = useCallback((): Base[] => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!current || !base || !map || current.turnState) return [];
        const party = map.entities.filter(one => one.faction === 'party' && !one.incapacitated && !isDefender(one.id)).map(one => one.position);
        return waypointBeside(base, map.level, party, 'base') ? linkedBases(basesRef.current, base) : [];
    }, [session]);

    const renameBase = useCallback((baseId: string, name: string): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        const wanted = name.replace(/\s+/g, ' ').trim();
        if (!base) return 'There is no such base.';
        if (wanted.length === 0) return 'A base needs a name.';
        if (wanted.length > BASE_NAME_LIMIT) return `A name of ${BASE_NAME_LIMIT} letters at most.`;
        if (wanted === base.name) return `It is ${wanted} already.`;
        if (basesRef.current.some(one => one.id !== baseId && one.name.toLowerCase() === wanted.toLowerCase())) {
            return `Another of your bases is called ${wanted}.`;
        }
        const renamed = { ...base, name: wanted, updatedAt: new Date() };
        persistBase(renamed);
        const here = current?.currentLocation;
        if (current && here?.kind === 'base' && here.id === baseId) {
            void saveSession({ ...current, currentLocation: { ...here, name: wanted }, mapInstances: withBaseMaps(current, renamed) });
        }
        const said = `${base.name} is now called ${wanted}.`;
        setAwards(previous => [...previous, logEntry(said, 'success')].slice(-LOG_LIMIT));
        return said;
    }, [session, persistBase, withBaseMaps]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Save a building at the base the party is in as a template, on the party, to stamp down at
     * any of its bases. Named by its purpose and size. Says what happened.
     */
    const saveBlueprint = useCallback((buildingId: string): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const building = base ? detectBuildings(base, map?.level ?? 0).find(one => one.id === buildingId) : undefined;
        if (!party || !base || !building) return 'There is no such building here.';
        const purpose = base.purposes?.[buildingId];
        const draft = blueprintFrom({ base, depth: map?.level ?? 0, building, name: '', id: `bp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}` });
        const kind = purpose ? PURPOSES[purpose].name : 'Building';
        const taken = new Set((party.blueprints ?? []).map(one => one.name));
        const plain = `${kind}, ${draft.width}×${draft.height}`;
        let name = plain;
        for (let n = 2; taken.has(name); n++) name = `${plain} (${n})`;
        commitParty({ ...party, blueprints: [...(party.blueprints ?? []), { ...draft, name }], updatedAt: new Date() });
        const said = `Saved as a template: ${name}, ${draft.tiles.length} tiles.`;
        setAwards(previous => [...previous, logEntry(said, 'success')].slice(-LOG_LIMIT));
        return said;
    }, [session, party, commitParty]);

    /** Forget a template. */
    const forgetBlueprint = useCallback((blueprintId: string): void => {
        if (!party) return;
        commitParty({ ...party, blueprints: (party.blueprints ?? []).filter(one => one.id !== blueprintId), updatedAt: new Date() });
    }, [party, commitParty]);

    /** Stamp a template down as ghosts at the base the party is in, its corner at `origin`. Says what happened. */
    const stampBlueprintAt = useCallback((blueprintId: string, origin: Position): 'placed' | 'refused' => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const blueprint = party?.blueprints?.find(one => one.id === blueprintId);
        if (!base || !map || !blueprint) return 'refused';
        const occupied = standingOn(map);
        const stamped = stampBlueprint({ base, depth: map.level, origin, blueprint, occupied });
        if (stamped.placed > 0) persistBase(stamped.base);
        const parts = [
            stamped.placed > 0 ? `${blueprint.name} marked out: ${stamped.placed} tile${stamped.placed === 1 ? '' : 's'} planned` : `Nothing of ${blueprint.name} could be planned there`,
            stamped.already > 0 ? `${stamped.already} already built` : null,
            stamped.skipped.length > 0 ? `${stamped.skipped.length} could not go (${stamped.skipped[0]})` : null
        ].filter(Boolean);
        setAwards(previous => [...previous, logEntry(`${parts.join('; ')}.`, stamped.placed > 0 ? 'success' : 'info')].slice(-LOG_LIMIT));
        return stamped.placed > 0 ? 'placed' : 'refused';
    }, [session, party, persistBase]);

    /** Where a way between a base's layers at a place leads, in words, if there is one there. */
    const stairsLabelAt = useCallback((position: Position): string | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const way = base && map ? stairsAt(base, map.level, position) : null;
        if (!way) return null;
        return way.goes === 'down' ? `Down to ${layerName(way.to)}` : `Up to ${layerName(way.to)}`;
    }, [session]);

    /* The way between layers, for a clear that falls through a floor — declared further down. */
    const takeStairsRef = useRef<((position: Position) => string) | null>(null);

    /**
     * Take a way between a base's layers — see `bases/utils/Layers.ts`. The layer it leads to is
     * built, or brought up to date, and the party arrives round the foot of it there. Says what
     * happened.
     */
    /**
     * The party from the map it is on to a layer of a base, gathered round a place there: by the
     * stairs, or a waypoint, within one base or into another. The layer is built from the record
     * now, keeping whoever stands on it. The party goes with any light it has on it; defenders
     * stay where they are (`bases/utils/Defenders.ts`). Hands back what to save.
     */
    const partyToBaseMap = (
        current: GameSession,
        from: MapInstance,
        base: Base,
        depth: number,
        at: Position
    ): Pick<GameSession, 'currentMapInstanceId' | 'mapInstances'> => {
        const built = buildBaseMap(base, depth, templates);
        const targetId = baseMapId(base.id, depth);
        const stored = current.mapInstances.find(one => one.id === targetId);
        const fresh = stored ? refreshBaseMap(stored, built.instance) : built.instance;
        const nextTemplates = new Map(templates);
        built.rooms.forEach(room => nextTemplates.set(room.id, room));
        setTemplates(nextTemplates);

        const goers = from.entities.filter(one => one.faction === 'party' && !isDefender(one.id));
        const ids = new Set(goers.map(one => one.id));
        /* Across the same layer, by a local waypoint: one map, the party moved within it. */
        if (from.id === targetId) {
            const moved = gatherAt(fresh, buildMapGrid({ ...fresh, entities: [] }, nextTemplates), at);
            return {
                currentMapInstanceId: targetId,
                mapInstances: [...current.mapInstances.filter(one => one.id !== targetId), moved]
            };
        }
        const left: MapInstance = {
            ...from,
            entities: from.entities.filter(one => !ids.has(one.id)),
            glows: (from.glows ?? []).filter(glow => !ids.has(glow.entityId))
        };
        const arrived = gatherAt({
            ...fresh,
            entities: [...fresh.entities.filter(one => !ids.has(one.id)), ...goers],
            glows: [...(fresh.glows ?? []), ...(from.glows ?? []).filter(glow => ids.has(glow.entityId))]
        }, buildMapGrid({ ...fresh, entities: [] }, nextTemplates), at);
        return {
            currentMapInstanceId: targetId,
            mapInstances: [
                ...current.mapInstances.filter(one => one.id !== from.id && one.id !== targetId),
                left,
                arrived
            ]
        };
    };

    /**
     * Where the party can go by a waypoint it has clicked at the base it is in (`bases/utils/Waypoints.ts`):
     * the other local waypoints, or the bases a base waypoint is linked to. Empty for anything else.
     */
    const waypointChoicesAt = useCallback((position: Position): WaypointChoice[] => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!base || !map) return [];
        if (localWaypointAt(base, map.level, position)) {
            return localWaypoints(base)
                .filter(one => one.depth !== map.level || one.position.x !== position.x || one.position.y !== position.y)
                .map(one => ({ kind: 'local', depth: one.depth, position: one.position, label: `To the waypoint ${waypointName(one)}` }));
        }
        if (baseWaypointAt(base, map.level, position)) {
            return linkedBases(basesRef.current, base)
                .map(one => ({ kind: 'base', baseId: one.id, label: `To ${one.name}: a day` }));
        }
        return [];
    }, [session]);

    /**
     * Through a waypoint from beside it: to another local waypoint at this base for one action, or
     * to a linked base for a day, at any distance. Not in a fight. Said in the log.
     */
    const travelByWaypoint = useCallback((choice: WaypointChoice): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const say = (said: string, tone: 'info' | 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!current || !base || !map) return 'There is no waypoint here.';
        if (current.turnState) return say('Not in the middle of a fight.', 'info');
        const party = map.entities.filter(one => one.faction === 'party' && !one.incapacitated && !isDefender(one.id)).map(one => one.position);
        const day = Number.isFinite(current.dayNumber) ? current.dayNumber : 0;

        if (choice.kind === 'local') {
            if (!waypointBeside(base, map.level, party, 'local')) return say('Stand beside the waypoint to use it.', 'info');
            const before = current.townClock ?? 0;
            const after = before + LOCAL_WAYPOINT_ACTIONS;
            const days = morningsBetween(before, after);
            void saveSession({
                ...current,
                ...partyToBaseMap(current, map, base, choice.depth, choice.position),
                townClock: after,
                ...(days > 0 ? { dayNumber: day + days } : {})
            });
            return say(`The party steps through the waypoint and out ${waypointName(choice)}.`, 'info');
        }

        const to = basesRef.current.find(one => one.id === choice.baseId);
        const there = to ? baseWaypointOf(to) : null;
        if (!to || !there || !linkedBases(basesRef.current, base).some(one => one.id === to.id)) {
            return say('That base has no base waypoint to come out of.', 'info');
        }
        if (!waypointBeside(base, map.level, party, 'base')) return say('Stand beside the base waypoint to use it.', 'info');

        /* Seen off as on any way out: the Healers and the Cooking team (`bases/utils/Departure.ts`). */
        const seenOff = departureFor({ base, members, people: charactersById, items });
        seenOff.changed.forEach(one => { void saveCharacter(one); });
        if (seenOff.base !== base) persistBase(seenOff.base);
        if (seenOff.entries.length > 0) setAwards(previous => [...previous, ...seenOff.entries.map(line => logEntry(line, 'success'))].slice(-LOG_LIMIT));

        /* And in at the other base, by its waypoint, a day later. */
        const known = discover(to);
        if (known.changed) persistBase(known.base);
        const location = baseLocation(known.base);
        void saveSession({
            ...current,
            ...partyToBaseMap(current, map, known.base, there.depth, there.position),
            worldPosition: { ...known.base.position },
            currentLocationId: known.base.id,
            currentLocation: {
                id: location.id, name: location.name, kind: location.kind, seed: location.seed,
                difficulty: location.difficulty, position: location.position, biome: location.biome
            },
            dayNumber: day + BASE_WAYPOINT_DAYS
        });
        return say(`The party steps through the base waypoint at ${base.name}, and out at ${known.base.name} a day later.`, 'success');
    }, [session, members, items, charactersById]); // eslint-disable-line react-hooks/exhaustive-deps

    const takeBaseStairs = useCallback((position: Position): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const say = (said: string, tone: 'info' | 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!current || !base || !map) return 'There is no way between layers here.';
        if (current.turnState) return say('Not in the middle of a fight.', 'info');
        const way = stairsAt(base, map.level, position);
        if (!way) return say('There is no way between layers here.', 'info');

        void saveSession({ ...current, ...partyToBaseMap(current, map, base, way.to, position) });
        return say(way.goes === 'down'
            ? `The party goes down to ${layerName(way.to)} of ${base.name}. It is dark down here.`
            : `The party climbs back up to ${layerName(way.to)}.`, 'info');
    }, [session, templates, saveSession]); // eslint-disable-line react-hooks/exhaustive-deps
    takeStairsRef.current = takeBaseStairs;

    /** What can be gathered by hand at a place on the base's map: the production tile's name, if any. */
    const gatherableAt = useCallback((position: Position): string | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const producer = base && map ? producerAt(base, map.level, position) : null;
        return producer?.def.regrowDays ? producer.def.name : null;
    }, [session]);

    /**
     * Gather by hand what has built up at a production tile, into the store — see
     * `bases/utils/Production.ts`. Says what happened.
     */
    const gatherAtBase = useCallback((position: Position): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!base || !map) return 'There is nothing here to gather.';
        const result = gatherAtProducer({ base, position, depth: map.level, items });
        const said = 'refused' in result
            ? result.refused
            : `Gathered into the store: ${countsSaid(result.found)}.`;
        if (!('refused' in result)) {
            persistBase(result.base);
            announceGains([...result.found].map(([name, count]) => ({ name, count })), { cell: position });
        }
        setAwards(previous => [...previous, logEntry(said, 'refused' in result ? 'info' : 'success')].slice(-LOG_LIMIT));
        return said;
    }, [session, items, persistBase]);

    /** How much of a material the base's workshops leave in its store; `null` or 0 for no limit. */
    const setBaseKeep = useCallback((itemName: string, count: number | null): void => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (!base) return;
        const keep = { ...(base.keep ?? {}) };
        if (count && count > 0) keep[itemName] = Math.floor(count);
        else delete keep[itemName];
        persistBase({ ...base, keep, updatedAt: new Date() });
    }, [session, persistBase]);

    /**
     * Give a member stationed at the base the party is in a role, or none — see
     * `bases/utils/Roles.ts`. One role each. Says what happened.
     */
    const setStationRole = useCallback((characterId: string, role: RoleId | null, baseId?: string): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        /* At the base the party is in, or any base by its id: the overview sets roles from afar. */
        const base = baseId
            ? basesRef.current.find(one => one.id === baseId)
            : here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (!current || !base) return 'There is no base here.';
        const name = charactersById.get(characterId)?.name ?? 'They';
        const refused = role ? roleRefusal({ base, characterId, role, name }) : null;
        const said = refused
            ?? (role ? `${name} is now one of ${base.name}'s ${ROLES[role].plural.toLowerCase()}.` : `${name} has no role at ${base.name} now.`);
        if (!refused) persistBase(assignRole(base, characterId, role));
        setAwards(previous => [...previous, logEntry(said, refused ? 'info' : 'success')].slice(-LOG_LIMIT));
        return said;
    }, [session, charactersById, persistBase]);

    /**
     * Goods into or out of the base the party is in — see `bases/utils/Goods.ts`.
     *
     * Into the base always works, from a member's pack or the party's cargo: storage capacity is
     * soft. Out of it is as much as there is, and for loads as much as the party can carry.
     * Says what happened, for the panel to show.
     */
    const moveBaseGoods = useCallback((move: GoodsMove): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (!current || !base) return 'There is no store here.';

        if (move.kind === 'store-item' || move.kind === 'take-item') {
            const member = members.find(one => one.id === move.memberId);
            const item = items.find(one => one.id === move.itemId);
            if (!member || !item) return 'Nobody to carry it.';
            if (move.kind === 'store-item') {
                const carried = getInventoryQuantity(member, item.id);
                const count = Math.min(move.count, carried);
                if (count <= 0) return `${member.name} has no ${item.name}.`;
                void saveCharacter(removeFromInventory(member, item.id, count));
                persistBase(storeItems(base, item.id, count));
                return `${member.name} puts ${count > 1 ? `${count} × ` : ''}${item.name} in the store.`;
            }
            const out = takeItems(base, item.id, move.count);
            if (out.taken === 0) return `There is no ${item.name} in the store.`;
            void saveCharacter(addToInventory(member, item.id, out.taken));
            persistBase(out.base);
            return `${member.name} takes ${out.taken > 1 ? `${out.taken} × ` : ''}${item.name} from the store.`;
        }

        const name = COMMODITY_BY_TAG.get(move.tag)?.name ?? move.tag;

        /* Loads and items change places only at a working storehouse. */
        if (move.kind === 'break-load' || move.kind === 'bundle-load') {
            if (!hasPurpose(base, 'storehouse')) return 'Loads are broken down and bundled at a storehouse.';
            const done = move.kind === 'break-load' ? breakLoad(base, move.tag, items) : bundleLoad(base, move.tag, items);
            if (!done.ok) return done.reason;
            persistBase(done.base);
            return move.kind === 'break-load'
                ? `A load of ${name} is broken down into the store.`
                : `A load of ${name} is bundled up.`;
        }
        const cargoNow = current.cargo ?? {};
        if (move.kind === 'store-load') {
            const count = Math.min(move.count, loadsOf(cargoNow, move.tag));
            if (count <= 0) return `The party carries no ${name}.`;
            persistBase(storeLoads(base, move.tag, count));
            void saveSession({ ...current, cargo: { ...cargoNow, [move.tag]: loadsOf(cargoNow, move.tag) - count } });
            return `${count} load${count > 1 ? 's' : ''} of ${name} into the store.`;
        }
        const room = cargoSpace(cargoNow, cargoCapacity(party?.conveyances));
        if (room <= 0) return 'The party cannot carry another load.';
        const out = takeLoads(base, move.tag, Math.min(move.count, room));
        if (out.taken === 0) return `There is no ${name} in the store.`;
        persistBase(out.base);
        void saveSession({ ...current, cargo: { ...cargoNow, [move.tag]: loadsOf(cargoNow, move.tag) + out.taken } });
        return `${out.taken} load${out.taken > 1 ? 's' : ''} of ${name} taken from the store.`;
    }, [session, members, items, party, persistBase, saveCharacter]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * The base's store as one more pack for the Crafting tab, while the party is at the base —
     * see `bases/utils/StoreHolder.ts`. Its change is written back to the base.
     */
    const craftingStore = useMemo(() => (baseHere && members[0]
        ? {
            holder: storeHolder(baseHere, members[0]),
            onChange: (holder: Character) => {
                const base = basesRef.current.find(one => one.id === baseHere.id) ?? baseHere;
                persistBase(withStoreFrom(base, holder));
            }
        }
        : null), [baseHere, members, persistBase]);

    /**
     * One action of building on a tile of the base the party is in — see
     * `bases/utils/Construction.ts`. Somebody has to be standing beside the tile, or it says so
     * (`away`). Otherwise it is an action like a step, ticking the shared clock; the work is kept
     * on the tile and saved as it happens. When the tile is finished, its materials are used up
     * (the store first, then the packs), the map under the party is recompiled, every member
     * drawn on is saved, and the log says so. A refusal is logged once, and ends the job.
     */
    const workBuildTile = useCallback((position: Position, recipeId: string, choiceId: string, seen?: string): BuildStep | { status: 'away' } => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const recipe = tileRecipe(recipeId);
        const choice = recipe ? materialChoice(recipe, choiceId) : undefined;
        if (!current || !base || !map || !recipe || !choice) return { status: 'refused', reason: 'There is nothing to build here.' };

        /* From beside any tile of it, for what is wider than one. */
        if (!footprintOf(recipe, position).some(at => canReach(map, at))) return { status: 'away' };

        const occupied = standingOn(map);
        /* Decor some of which is unlocked (`bases/data/Decor.ts`). */
        const locked = decorRefusal(base, recipe, current.standings ?? {}, party?.knownRecipes ?? []);
        const step: BuildStep = locked ? { status: 'refused', reason: locked } : buildStep({ base, depth: map.level, position, recipe, choice, members, items, occupied, seen });
        if (step.status === 'refused') {
            setAwards(previous => [...previous, logEntry(step.reason, 'info')].slice(-LOG_LIMIT));
            return step;
        }

        persistBase(step.base);
        const before = current.townClock ?? 0;
        const after = before + 1;
        const days = morningsBetween(before, after);
        const lines: PlayLogEntry[] = [];
        if (step.status === 'working' && step.progress <= buildWorkPerAction(step.builder, choice)) {
            const by = workedBy(step.builder.name, seen);
            lines.push(logEntry(`${by.name} starts on ${aChoice(choice.name)}${by.advice}.`));
        }
        /* A faction's banner set up warms the standing with it, a little, once (`data/Decor.ts`). */
        let standings = current.standings;
        if (step.status === 'built') {
            step.changed.forEach(member => { void saveCharacter(member); });
            lines.push(logEntry(step.entry, 'success'));
            /* Four walls and still snow inside: what the roof waits for, said as the last one closes the room (`bases/utils/Roofs.ts`). */
            const roof = liveRoad.current ? roofNews(base, step.base, map.level, position) : null;
            if (roof) lines.push(logEntry(roof, 'info'));
            const faction = decorDef(recipe.id)?.faction;
            if (faction) {
                const was = current.standings?.[faction] ?? 0;
                standings = { ...(current.standings ?? {}), [faction]: Math.min(STANDING_MAX, was + BANNER_WARMTH) };
                lines.push(logEntry(`The ${recipe.name} flies over ${base.name}: the ${faction.charAt(0).toUpperCase()}${faction.slice(1)} think a little better of the party.`, 'info'));
            }
        }
        if (lines.length > 0) setAwards(previous => [...previous, ...lines].slice(-LOG_LIMIT));

        void saveSession({
            ...current,
            standings,
            townClock: after,
            ...(days > 0 ? { dayNumber: (Number.isFinite(current.dayNumber) ? current.dayNumber : 0) + days } : {}),
            mapInstances: step.status === 'built' ? withBaseMaps(current, step.base) : current.mapInstances
        });
        return step;
    }, [session, members, items, persistBase, saveCharacter, withBaseMaps, party]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * The raid under way on the layer the party is on, for its fight — `bases/utils/RaiderObjectives.ts`.
     * Its raiders march on the core and break what stands in the way; each blow is the base's at
     * once, so the next raider's blow lands on it. `null` when no raid is under way here: left-over
     * raiders stand idle.
     */
    const siegeHere = useMemo((): Siege | null => {
        const here = session?.currentLocation;
        const base = here?.kind === 'base' ? bases.find(one => one.id === here.id) : undefined;
        const map = session ? getCurrentMap(session) : null;
        const raid = base?.raid;
        if (!base || !map || !isBaseMapInstance(map) || !raid || raid.status === 'announced' || raid.depth !== map.level) return null;
        const id = base.id;
        const depth = map.level;
        const now = () => basesRef.current.find(one => one.id === id);
        return {
            raiders: raid.raiders,
            marching: raid.status === 'under_way',
            core: layerCore(base, depth),
            /* A Militia member's armour at their own base (`bases/utils/Defenders.ts`). */
            armour: characterId => militiaArmour(now() ?? base, characterId, charactersByIdRef.current),
            trapAt: at => trapAt(now() ?? base, depth, at)?.armed === true,
            spring: at => {
                const before = now();
                const out = before ? springTrap(before, depth, at) : null;
                if (!out) return null;
                persistBase(out.base);
                return { damage: out.damage, holds: out.holds, name: out.name };
            },
            breakable: at => {
                const one = now() ? breakableAt(now()!, depth, at) : null;
                return one ? { left: one.left, barrier: one.barrier } : null;
            },
            strike: at => {
                const before = now();
                if (!before) return null;
                const cells = tileCellsAt(before, depth, at);
                const out = strikeTile(before, depth, at);
                if (!out) return null;
                persistBase(out.base);
                return { broke: out.broke, name: out.name, cells };
            }
        };
    }, [session?.currentLocation, session?.currentMapInstanceId, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * A tile broken in the fight is drawn as what it is now — rubble where a wall stood, a crack on
     * anything else — once the blows of that turn are in: the map is drawn again from the base.
     */
    const brokenCount = useMemo(() => (baseHere ? brokenTiles(baseHere).length : 0), [baseHere]);
    const brokenSeen = useRef<{ baseId: string; count: number } | null>(null);
    useEffect(() => {
        const current = latestSession.current ?? session;
        if (!baseHere || !current) return;
        const seen = brokenSeen.current;
        brokenSeen.current = { baseId: baseHere.id, count: brokenCount };
        if (!seen || seen.baseId !== baseHere.id || seen.count === brokenCount) return;
        const mapInstances = withBaseMaps(current, baseHere);
        if (mapInstances !== current.mapInstances) void saveSession({ ...current, mapInstances });
    }, [baseHere?.id, brokenCount]); // eslint-disable-line react-hooks/exhaustive-deps

    /** A tile raiders broke at a place on the map the party is on, if there is one (`bases/utils/Breaking.ts`). */
    const brokenHere = useCallback((position: Position): { name: string; cost: string } | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        const broken = base && map ? brokenAt(base, map.level, position) : null;
        if (!broken) return null;
        const cost = repairChoice(broken.choice).consumes.map(one => `${one.count} ${one.item}`).join(', ');
        return { name: broken.choice.name, cost: cost || 'nothing' };
    }, [session]);

    /**
     * One action of the party's work mending a broken tile — see `bases/utils/Breaking.repairStep`.
     * From beside it, as building is; a quarter of its materials and work. Mended, the map is drawn
     * again and the gap raiders made is closed.
     */
    const repairBaseTile = useCallback((position: Position, seen?: string): 'working' | 'built' | 'refused' | 'away' => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!current || !base || !map) return 'refused';
        if (!canReach(map, position)) return 'away';

        const step = repairStep({ base, depth: map.level, position, members, items, seen });
        if (step.status === 'refused') {
            setAwards(previous => [...previous, logEntry(step.reason, 'info')].slice(-LOG_LIMIT));
            return 'refused';
        }
        persistBase(step.base);
        const before = current.townClock ?? 0;
        const after = before + 1;
        const days = morningsBetween(before, after);
        if (step.status === 'repaired') {
            step.changed.forEach(member => { void saveCharacter(member); });
            setAwards(previous => [...previous, logEntry(step.entry, 'success')].slice(-LOG_LIMIT));
        }
        /* Mended: drawn whole again, and the gap it was in a fight closed. */
        const gap = new Set(tileCellsAt(base, map.level, position).map(at => `${at.x},${at.y}`));
        const mended = step.status === 'repaired'
            ? withBaseMaps(current, step.base).map(one => (one.id === map.id && one.breached
                ? { ...one, breached: one.breached.filter(key => !gap.has(key)) }
                : one))
            : current.mapInstances;
        void saveSession({
            ...current,
            townClock: after,
            ...(days > 0 ? { dayNumber: (Number.isFinite(current.dayNumber) ? current.dayNumber : 0) + days } : {}),
            mapInstances: mended
        });
        return step.status === 'repaired' ? 'built' : 'working';
    }, [session, members, items, persistBase, saveCharacter, withBaseMaps]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Take a built tile down at the base the party is in: part of its materials back into the
     * store — all of them for decor — and the floor under it back. Logged, and the map recompiled.
     */
    const takeDownBaseTile = useCallback((position: Position): TakeDown => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const map = current ? getCurrentMap(current) : null;
        if (!current || !base || !map) return { ok: false, reason: 'There is nothing to take down here.' };

        const result = takeDownTile({ base, depth: map.level, position, items });
        setAwards(previous => [...previous, logEntry(result.ok ? result.entry : result.reason, 'info')].slice(-LOG_LIMIT));
        if (!result.ok) return result;

        persistBase(result.base);
        void saveSession({ ...current, mapInstances: withBaseMaps(current, result.base) });
        return result;
    }, [session, items, persistBase, withBaseMaps]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Give one of the base's buildings a purpose, or take it away with `null` — see
     * `bases/utils/Buildings.ts`. Refused, and said, when the building lacks the tiles for it.
     */
    const setBuildingPurpose = useCallback((buildingId: string, purpose: PurposeId | null): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        if (!base) return 'There is no base here.';
        const building = detectBuildings(base).find(one => one.id === buildingId);
        if (!building) return 'That building is no longer standing.';
        if (purpose) {
            const refused = purposeRefusal(base, 0, building, purpose);
            if (refused) return refused;
        }
        persistBase(assignPurpose(base, buildingId, purpose));
        const said = purpose ? `The building is now ${withArticle(PURPOSES[purpose].name.toLowerCase())}.` : 'The building is left without a purpose.';
        setAwards(previous => [...previous, logEntry(said, 'info')].slice(-LOG_LIMIT));
        return said;
    }, [session, persistBase]);

    /**
     * Sleep in a bed at the base the party is in — see `bases/utils/Rest.ts`. The inn's rest, for
     * nothing: everyone whole, those stationed there too, a day gone, and morning. Refused, and said, with enemies close.
     * The view checks the party is beside a bed.
     */
    const restAtBase = useCallback((): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const map = current ? getCurrentMap(current) : null;
        if (!current || here?.kind !== 'base' || !map) return 'There is no bed here.';

        const refused = restRefusal(map);
        /* The bedroom the bed beside the party is in, and how comfortable: a better night in a good one (`Comfort.ts`). */
        const base = basesRef.current.find(one => one.id === here.id);
        const bed = map.entities.filter(one => one.faction === 'party').flatMap(one =>
            [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ x: one.position.x + dx, y: one.position.y + dy }))))
            .find(at => isBedCell(buildMapGrid(map, templates).cellAt(at)?.type));
        const buff = base && bed ? restBuffFor(base, bedroomComfortAt(base, map.level, bed)) : null;
        /* A party of one is named: *Tamsin sleeps*, not *the party* (the Phase 1 playtest). */
        const alone = members.length === 1 ? members[0].name : null;
        const sleepers = alone ?? 'The party';
        const said = refused ?? (buff
            ? `${sleepers} sleeps well at ${here.name}, in a ${buff.tier > 1 ? 'fine' : 'comfortable'} room, and wakes the better for it: ${describeBonuses(buff.bonuses)} until the next night.`
            : `${sleepers} sleeps at ${here.name}, and wakes to the morning, rested.`);
        if (!refused) {
            restParty({ days: BASE_REST_DAYS });
            members.forEach(member => {
                member.rested = buff ?? undefined;
                void saveCharacter(member);
            });
        }
        /* Everybody at the base slept too, and whoever lay on the ground is up again. */
        const up: string[] = [];
        if (!refused && base) {
            stationsAt(base).forEach(({ characterId }) => {
                const who = charactersByIdRef.current.get(characterId);
                if (!who) return;
                if (who.currentHealth <= 0) up.push(who.name);
                void saveCharacter(restInBed(who, items));
            });
        }
        setAwards(previous => [
            ...previous, logEntry(said, refused ? 'info' : 'success'),
            ...(up.length > 0 ? [logEntry(`${up.length > 1 ? `${up.slice(0, -1).join(', ')} and ${up[up.length - 1]} are` : `${up[0]} is`} back on their feet.`, 'success')] : [])
        ].slice(-LOG_LIMIT));
        return said;
    }, [session, restParty, members, items, templates, saveCharacter]); // eslint-disable-line react-hooks/exhaustive-deps

    /** The party's crest, picked once (`Party.crest`): its colours, for its banners. */
    /**
     * Deal with a visitor waiting at the base the party is in (`bases/utils/Visitors.ts`): buy one
     * of their wares into the store, sell them one from it, buy a decor recipe, hear them out, or
     * send them on. Visitors are seen in person. Says what happened.
     */
    const dealWithVisitor = useCallback((baseId: string, visitorId: string, deal: VisitorDeal): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        const visitor = base?.visitors?.find(one => one.id === visitorId);
        const say = (said: string, tone: 'info' | 'success' = 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!party || !current || !base || !visitor) return 'Nobody is waiting to be seen.';
        if (current.currentLocation?.kind !== 'base' || current.currentLocation.id !== base.id) {
            return `The visitor waits at ${base.name}, to be seen there.`;
        }
        const today = Number.isFinite(current.dayNumber) ? Math.floor(current.dayNumber) : 0;
        const people = new Map(charactersById);
        const have = toCopper(party.gold);
        const pay = (copper: number, extra: Partial<Party> = {}) => {
            const updated = { ...party, ...extra, gold: fromCopper(have + copper), updatedAt: new Date() };
            setParty(updated);
            void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the purse:', saveError));
        };

        switch (deal.kind) {
            case 'buy': {
                const ware = waresOf(base, visitor, items, people).find(one => one.item.id === deal.itemId);
                if (!ware) return 'They have none of that.';
                if (have < ware.price) return say(`${ware.item.name} costs more than the party has.`, 'info');
                pay(-ware.price);
                persistBase(storeItems(base, ware.item.id, 1));
                return say(`The party buys ${ware.item.name} into ${base.name}'s store.`);
            }
            case 'sell': {
                if (visitor.kind !== 'trader' && visitor.kind !== 'specialist') return 'They are not buying.';
                const item = items.find(one => one.id === deal.itemId);
                const taken = item ? takeItems(base, item.id, 1) : null;
                if (!item || !taken || taken.taken === 0) return 'The store has none of that.';
                const price = buyingPrice(base, item, people);
                pay(price);
                persistBase(taken.base);
                return say(`The party sells ${item.name} from the store, for ${formatPrice(fromCopper(price))}.`);
            }
            case 'recipe': {
                if (!recipesOffered(visitor, party.knownRecipes).includes(deal.recipeId)) return 'They have no such making to sell.';
                if (have < RECIPE_PRICE) return say('The making costs more than the party has.', 'info');
                pay(-RECIPE_PRICE, { knownRecipes: [...(party.knownRecipes ?? []), deal.recipeId] });
                return say(`The party learns the making of ${withArticle(deal.recipeId.replace(/_/g, ' '))}: it can be built at any base now.`);
            }
            case 'hear': {
                if (visitor.kind === 'wanderer') {
                    const heard = hearWanderer(base, visitor.id, world?.seed ?? 0, world?.discoveredLocationIds ?? [], today);
                    persistBase(heard.base);
                    return say(heard.said, 'info');
                }
                if (visitor.kind === 'envoy') {
                    const heard = hearEnvoy(base, visitor.id);
                    persistBase(heard.base);
                    if (heard.faction) {
                        const faction = heard.faction;
                        const was = current.standings?.[faction] ?? 0;
                        /* From a faction the party is Warm or Trusted with, a contract besides (`bases/utils/Contracts.ts`). */
                        const label = standingLabel(was);
                        const brought = label === 'warm' || label === 'trusted' ? contractFor(heard.base, today, faction, items, `envoy_${visitor.id}`) : null;
                        void saveSession({
                            ...current,
                            standings: { ...(current.standings ?? {}), [faction]: Math.min(STANDING_MAX, was + ENVOY_WARMTH) },
                            ...(brought ? { quests: [...(current.quests ?? []), brought] } : {})
                        });
                        if (brought) return say(`${heard.said} They leave a contract: ${brought.steps[0].description.replace(/^Deliver /, '')}.`, 'info');
                    }
                    return say(heard.said, 'info');
                }
                return 'They have come to trade.';
            }
            case 'join': {
                /* A recruit's answer was fixed when they came (`bases/utils/Recruits.ts`). */
                if (visitor.kind !== 'recruit' || !visitor.joins) return 'They have not come to join.';
                const recruit = belongingTo(recruitFor(base, visitor.id), party.id);
                if (deal.where === 'party') {
                    if (party.memberIds.length >= PARTY_LIMITS.MAX_ACTIVE_MEMBERS) {
                        return say(`The party is full: ${recruit.name} can be stationed at ${base.name} instead.`, 'info');
                    }
                    if (!recruitCompanion(recruit)) return say(`${recruit.name} cannot join the party now.`, 'info');
                    persistBase(sendOn(base, visitor.id));
                    return say(`${recruit.name} the ${recruit.race.name} ${recruit.characterClass.name} joins the party.`);
                }
                /*
                 * Stationed here instead: out of the party, so even with six in it. Where the
                 * recruit stands, or the nearest free tile to it (`Stationing.standingSpots`).
                 */
                const index = (base.visitors ?? []).findIndex(one => one.id === visitor.id);
                const at = visitorSpots(base, index + 1)[index] ?? visitorSpots(base, 1)[0];
                const stationed = { ...sendOn(base, visitor.id), stationed: [...(base.stationed ?? []), { characterId: recruit.id, since: today, at, role: null }] };
                setCharactersById(previous => new Map(previous).set(recruit.id, recruit));
                void CharacterStorage.saveCharacter(recruit).catch(saveError => console.error('Failed to save a recruit:', saveError));
                persistBase(stationed);
                return say(`${recruit.name} the ${recruit.race.name} ${recruit.characterClass.name} stays at ${base.name}, one of the party's people. Give them a role there.`);
            }
            case 'send':
                persistBase(sendOn(base, visitor.id));
                return say(`The ${visitor.kind === 'specialist' ? 'merchant' : visitor.kind} goes on from ${base.name}.`, 'info');
        }
    }, [party, session, world, items, charactersById, persistBase, recruitCompanion]); // eslint-disable-line react-hooks/exhaustive-deps

    /*
     * An evening at the tavern (`bases/utils/Tavern.ts`): drawn once a day, as night falls at the
     * base the party is in, from the base's seed and the day. A quiet night is marked drawn too,
     * so it is not drawn again; one that cannot be supplied is a quiet night, and nothing is lost.
     */
    const nightAtBase = Boolean(session && session.currentLocation?.kind === 'base' && isNightInTown(session.townClock));
    useEffect(() => {
        const current = latestSession.current ?? session;
        if (loading || !current || !party || !nightAtBase || current.currentLocation?.kind !== 'base') return;
        const base = basesRef.current.find(one => one.id === current.currentLocation?.id);
        const today = Math.floor(Number.isFinite(current.dayNumber) ? current.dayNumber : 0);
        if (!base || !tavernOf(base) || base.tavern?.drawnDay === today) return;
        const evening = eveningFor({
            base, day: today, party: members, items, worldSeed: world?.seed ?? 0, discovered: world?.discoveredLocationIds ?? []
        });
        if (!evening) {
            persistBase(markDrawn(base, today));
            return;
        }
        persistBase(evening.base);
        const { rested, experience, copper, bruises } = evening.party;
        if (rested || bruises) {
            members.forEach(member => {
                if (rested) member.rested = rested;
                if (bruises) member.currentHealth = Math.max(1, member.currentHealth - bruises);
                void saveCharacter(member);
            });
        }
        if (copper) {
            const updated = { ...party, gold: fromCopper(toCopper(party.gold) + copper), updatedAt: new Date() };
            setParty(updated);
            void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the purse:', saveError));
        }
        setAwards(previous => [...previous, logEntry(evening.said, evening.party.bruises ? 'info' : 'success')].slice(-LOG_LIMIT));
        if (experience) awardParty(experience, `for ${TAVERN_EVENT_NAMES[evening.event].replace(/^A /, 'a ').toLowerCase()} at ${base.name}`);
    }, [loading, nightAtBase, session?.dayNumber, session?.currentLocation?.id, bases]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Deliver a supply contract from the store of the base the party is in (`bases/utils/Contracts.ts`):
     * the goods out, the quest handed in as any quest is (gold and experience), and standing
     * with the faction that asked, the rival losing half. Says what happened.
     */
    const deliverContract = useCallback((baseId: string, questId: string): string => {
        const current = latestSession.current ?? session;
        const base = basesRef.current.find(one => one.id === baseId);
        const quest = (current?.quests ?? []).find(one => one.id === questId);
        const say = (said: string, tone: 'info' | 'success' = 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!current || !party || !base || !quest) return 'There is no such contract.';
        if (current.currentLocation?.kind !== 'base' || current.currentLocation.id !== base.id) return `The contract is delivered from ${base.name}, at ${base.name}.`;
        const done = deliverContractIn(base, quest, items);
        if (typeof done === 'string') return say(done, 'info');
        const handed = completeQuestIn({ quests: (current.quests ?? []).map(one => (one.id === quest.id ? done.quest : one)), dispositions, questId, day: current.dayNumber });
        if (!handed) return say('The contract cannot be handed in yet.', 'info');
        persistBase(done.base);
        awardParty(handed.experienceAwarded, 'for a contract delivered');
        if (handed.goldAwarded > 0) announceGains([{ copper: handed.goldAwarded * 100 }]);
        const updated = { ...party, gold: { ...party.gold, gold: party.gold.gold + handed.goldAwarded }, updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the contract reward:', saveError));
        const faction = quest.giver.faction as FactionId | undefined;
        const earned = faction ? adjustStanding(current.standings ?? {}, faction, SUPPLY_STANDING) : current.standings ?? {};
        void saveSession({ ...current, quests: recountStanding(handed.quests, earned), dispositions: handed.dispositions, standings: earned });
        return say(`${quest.steps[0].description.replace(/^Deliver/, 'Delivered:')}, for ${handed.goldAwarded} gold. ${handed.outcomeText}`);
    }, [session, party, items, dispositions, persistBase, awardParty]); // eslint-disable-line react-hooks/exhaustive-deps

    const setPartyCrest = useCallback((colour: string, secondary: string): string => {
        if (!party) return 'There is no party to give a crest.';
        if (party.crest) return 'The party has its crest, and keeps it.';
        const updated = { ...party, crest: { colour, secondary }, updatedAt: new Date() };
        setParty(updated);
        void PartyStorage.saveParty(updated).catch(saveError => console.error('Failed to save the crest:', saveError));
        return 'The party takes its colors. Its banners fly in them.';
    }, [party]);

    /**
     * Leave a member at the base the party is in — see `bases/utils/Stationing.ts`. They stay
     * where they stand, out of the party and off the guild's bench. Says what happened.
     *
     * The base is saved before the party: if only the first were saved, the member would be in
     * both, and `reconcileStations` keeps them in the party on the next load.
     */
    const stationAtBase = useCallback((characterId: string): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const say = (said: string, tone: 'info' | 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!current || !party || !base) return 'There is no base here.';
        if (current.turnState) return say('Not in the middle of a fight.', 'info');

        const name = charactersById.get(characterId)?.name ?? 'They';
        const refused = stationRefusal({ party, bases: basesRef.current, characterId, name });
        if (refused) return say(refused, 'info');

        /* Where they stand now, on the surface; the way in, if they are anywhere else. */
        const map = getCurrentMap(current);
        const standing = map && map.level === 0
            ? map.entities.find(one => one.faction === 'party' && one.characterId === characterId)?.position
            : undefined;
        const result = stationMember({
            party, base, characterId, day: current.dayNumber, at: standing ?? startingLayout().exit
        });
        persistBase(result.base);
        commitParty(result.party);
        return say(`${name} stays at ${base.name}.`, 'success');
    }, [session, party, charactersById, persistBase, commitParty]);

    /** Take a member stationed at the base the party is in back into the party. Says what happened. */
    const rejoinFromBase = useCallback((characterId: string): string => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        const base = here?.kind === 'base' ? basesRef.current.find(one => one.id === here.id) : undefined;
        const say = (said: string, tone: 'info' | 'success') => {
            setAwards(previous => [...previous, logEntry(said, tone)].slice(-LOG_LIMIT));
            return said;
        };
        if (!current || !party || !base) return 'There is no base here.';
        if (current.turnState) return say('Not in the middle of a fight.', 'info');

        const name = charactersById.get(characterId)?.name ?? 'They';
        const refused = rejoinRefusal({ party, base, characterId, name });
        if (refused) return say(refused, 'info');

        /* The party first, this way round: see `stationAtBase`. */
        const result = rejoinMember({ party, base, characterId });
        commitParty(result.party);
        persistBase(result.base);
        return say(`${name} rejoins the party.`, 'success');
    }, [session, party, charactersById, persistBase, commitParty]);

    /** Who is stationed at the base the party is in, and where each stands at this hour (`bases/utils/Posts.ts`). */
    const stationedHere = useMemo((): StationedHere[] => {
        if (!baseHere) return [];
        const posts = postsOf(baseHere, { people: charactersById, night: nightAtBase });
        return stationsAt(baseHere).flatMap(station => {
            const character = charactersById.get(station.characterId);
            const post = posts.get(station.characterId);
            return character ? [{ character, station, at: post?.at ?? null, place: post?.place, work: post?.work }] : [];
        });
    }, [baseHere, charactersById, nightAtBase]);

    /** What a tile of the base the party is in is, if it can be cleared now. */
    const clearableHere = useCallback((position: Position): TileKind | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (!current || here?.kind !== 'base') return null;
        const base = basesRef.current.find(one => one.id === here.id);
        const map = getCurrentMap(current);
        return base && map ? clearableAt(base, map.level, position) : null;
    }, [session]);

    /** The tiles to clear, in order, to clear this one at the base the party is in (`Clearing.clearingRoute`). */
    const clearingRouteHere = useCallback((position: Position): { route: Position[]; kind: TileKind } | null => {
        const current = latestSession.current ?? session;
        const here = current?.currentLocation;
        if (!current || here?.kind !== 'base') return null;
        const base = basesRef.current.find(one => one.id === here.id);
        const map = getCurrentMap(current);
        return base && map ? clearingRoute(base, map.level, position) : null;
    }, [session]);

    return {
        party,
        session,
        world,
        members,
        charactersById,
        availableCharacters,
        noteNewCharacter,
        items,
        templates,
        loading,
        error,
        startNewGame,
        finishPrologue,
        games,
        switchGame,
        removeGame,
        renameCurrentGame,
        flushSession,
        forgetUnsaved,
        gamesChanged,
        foundingGame,
        setFoundingGame,
        saveSession,
        saveCharacter,
        addCoin,
        awardParty,
        recordBossPlaced,
        recordLocationCleared,
        mintItem,
        recordCaptain,
        recordQuarterCleared,
        conveyances: party?.conveyances ?? [],
        buyConveyance,
        clearedQuarters: session?.clearedQuarters ?? [],
        clearedLocationIds: session?.clearedLocationIds ?? [],
        recruitCompanion,
        discoverLocation,
        enterLocation,
        leaveLocation,
        startEncounter, roadFoes, setRoadFoes, liveRoad,
        reserveMembers,
        benchPartyMember,
        swapPartyMember,
        movePartyMember,
        recallPartyMember,
        woundedMembers,
        takeDowntime,
        purse,
        setPurse,
        cargo,
        commitTrade,
        restParty,
        hireCompanion,
        partyDefeated,
        recoverFromDefeat,
        defeatRule,
        setDefeatRule,
        endRun,
        harvestNode,
        bases,
        foundBase,
        updateBase,
        workBaseTile,
        clearableHere,
        clearingRouteHere,
        workBuildTile,
        takeDownBaseTile,
        setBuildingPurpose,
        restAtBase,
        stationAtBase,
        setStationRole,
        planBaseTile,
        stairsLabelAt,
        takeBaseStairs,
        gatherableAt,
        gatherAtBase,
        setBaseKeep,
        plannedAt,
        cancelBasePlan,
        renameBase,
        moveBasePlan,
        saveBlueprint,
        forgetBlueprint,
        stampBlueprintAt,
        rejoinFromBase,
        stationedHere,
        stationedMembers,
        baseHere,
        siegeHere,
        brokenHere,
        repairBaseTile,
        waypointChoicesAt,
        travelByWaypoint,
        addCourierRoute,
        assignBaseVehicle,
        releaseBaseVehicle,
        tameNode,
        buyAnimal,
        penPartyAnimal,
        setPartyCrest,
        dealWithVisitor,
        deliverContract,
        newRunId,
        noteInLog,
        keptLog,
        keepLog,
        removeCourierRoute,
        basesByWaypoint,
        moveBaseGoods,
        craftingStore,
        gainConveyance,
        captured: session?.captured === true,
        escapeCaptivity,
        quests,
        dispositions,
        acceptQuest,
        recordQuestDefeat,
        recordQuestDepth,
        archive,
        recordFragmentFound,
        claimable,
        claimSettlement,
        holderAt,
        lamp,
        holderNews,
        tryAtCamp,
        openCamp,
        restAtCamp,
        campTerms,
        awards,
        essences,
        salvageItem,
        salvageKnowledge,
        forgeItem,
        refreshCollectedProgress,
        completeQuest,
        abandonQuest,
        attemptSkill,
        recordConversation,
        fastTravelDestinations,
        canFastTravel,
        fastTravelTo,
        reload: load
    };
};
