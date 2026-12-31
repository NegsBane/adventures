/**
 * Drives an active run: movement, turn order, attacks and map transitions.
 *
 * Deliberately free-roam until an encounter starts. The turn loop only engages when
 * hostiles are present, so the charter's "contextual learning" rule holds — a player walks
 * around a safe town before ever meeting the turn bar.
 */

import { Siege, marchPlan, RAIDER_TURN_RANGE } from '../../bases/utils/RaiderObjectives';
import { isDefender } from '../../bases/utils/Defenders';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Position, Room, PlacementType } from '../../room-editor/types/Room';
import { Character } from '../../character-builder/types/Character';
import { Item, formatPrice } from '../../items/types/Item';
import {
    findConnectionAt, traverseConnection, MapInstance, MapEntity, samePosition
} from '../../world/types/World';
import { GameSession, getCurrentMap, updateMapInstance } from '../types/GameSession';
import { buildMapGrid } from '../utils/MapGrid';
import {
    getMovementBudget, getReachableCells, isAdjacent, canStepTo, findPath, pathCost, stepCostAt, canAfford
} from '../utils/Movement';
import {
    carefulBudget, partyConcealment, MINIMUM_NOTICE, inCover
} from '../utils/Stealth';
import { withOtherDrawn } from '../../character-builder/utils/Hands';
import { resolveAttack, AttackResult, isDowned, getEquippedWeapon } from '../utils/Combat';
import {
    TurnState,
    beginEncounter,
    endTurn,
    activeCombatant,
    spendMovement,
    spendAction,
    spendPartnerAction,
    getEncounterOutcome,
    engaged,
    lostInterest,
    LOSE_INTEREST_ROUNDS,
    endSide,
    selectCombatant as chooseCombatant,
    Side,
    HeldTurn
} from '../utils/TurnManager';
import { decideHostileAction, approachCell, retreatCell } from '../utils/HostileAi';
import { reactToWalk, shouldFlee } from '../utils/Reactions';
import { forecastBlow, forecastSpell, Forecast } from '../utils/Forecast';
import { FigureAction } from '../../sprites/hooks/useFigureMotion';
import {
    spawnHostiles,
    markPlacementsConsumed, markTrapsDisarmed,
    findPlacementAt,
    findPlacements,
    hasBeenResolved,
    markPlacementsDeparted,
    placeQuarry,
} from '../utils/Spawning';
import {
    rollChestContents, rollChestCoin, rollFloorItem
} from '../utils/Loot';
import {
    addToInventory, equipItem, unequipSlot, getValidSlotsForItem
} from '../../character-builder/utils/EquipmentManager';
import { toolBonusFor } from '../../items/utils/Tools';
import { socialWornBy } from '../../items/utils/SocialItems';
import { COMBAT_EXPERIENCE_BASE, spoilsOf } from '../utils/Spoils';
import { announceGains, gainsOf } from '../utils/Gains';
import { ROUND } from '../../live-world/utils/LiveCombat';
import { packEntities, packFor, packWorth } from '../../live-world/utils/Packs';
import { partitionCoin, asPrice } from '../../items/utils/Coin';
import {
    awardExperience,
    calculateMonsterExperienceReward
} from '../../character-builder/utils/ExperienceSystem';
import { createRng } from '../../../shared/utils/Rng';
import { currentStep } from '../../quests/types/Quest';
import { advanceTrail } from '../utils/PartyFormation';
import {
    combatantsFor, isEngaged, isAwareOfParty, hasBrokenAway, SIGHT_RANGE
} from '../utils/Awareness';
import {
    reachOf, canStrike, isRanged, tracerFor, stride, engagedWith, flankedFrom
} from '../utils/Reach';
import { distinctEntities, nearestCellOf, occupies, spanOf } from '../utils/Footprint';
import { goalFor, bossTitle, relicItemFor, startingWith, carriesRelic, guardianTitle } from '../../world/utils/DungeonGoals';
import { placeBoss, isDeepestFloor, placeCaptains, bossKey } from '../utils/Bosses';
import { levelOnFloor } from '../utils/FloorLevels';
import { unlisted } from '../../items/utils/Tiers';
import { monsterRoster } from '../../character-builder/data/Roster';
import { layGround, burnDown, groundAt } from '../../magic/utils/Ground';
import {
    Spell, isRangedSpell, canAim, aimFor
} from '../../magic/types/Spell';
import {
    castSpell, refusalFor, focusOf, maxFocusOf, focusAfterStep, CastTarget, CastResult,
    elementMultiplier
} from '../../magic/utils/Casting';
import { isUsable, refusalForItem, applyItem } from '../../magic/utils/MagicalItems';
import { chargesOf } from '../../magic/utils/Gear';
import { cellsCovered } from '../../magic/utils/Areas';
import {
    tickConditions, activeConditions, applyCondition, cleanse
} from '../../magic/utils/Conditions';
import { marksFor, elementOf, SpellMark } from '../../magic/utils/Glyphs';
import { spellById } from '../../magic/data/Spellbook';
import { describeSpell } from '../../magic/utils/Describe';
import { resolveShove, isHazard, HAZARD_DAMAGE } from '../utils/Hazards';
import { availableTechs, techDamage, describeTech, AvailableTech } from '../utils/DualTechs';
import { fragmentAt } from '../../lore/utils/Archive';
import { personAt } from '../utils/Strangers';
import { greetingsOf, Moment } from '../utils/Greeting';
import { counted, withArticle } from '../../../shared/utils/Words';
import { formatDay } from '../../world/types/Calendar';
import { townsfolkNames } from '../utils/Townsfolk';
import { castableSpellsFor, spellOfItem } from '../../magic/utils/Power';
import { noticeSecrets, noticeUnderfoot, recordFound, foundSecrets, secretsOn } from '../utils/Secrets';
import { mendWith } from '../utils/Attempts';
import { portalsOn, describeWay } from '../utils/Portals';
import {
    workCircuit, circuitOf, describeCircuit, isLocked, workedCircuits
} from '../utils/Mechanisms';
import {
    layGlow, dimGlows, lightsOn, lampsOn, isDark, isUnderground, keepsHours, isNightInTown, partyNightSight, morningsBetween
} from '../utils/Light';
import { inSight, explored as exploredOn, recordSeen, fogApplies, roomAround } from '../utils/Fog';
import {
    summonBeside, joinEncounter, hasSummoned, recordSummon
} from '../utils/Summoning';
import { traitsOf } from '../../character-builder/utils/Abilities';
import {
    SKILL_USES, skillUseById, usesAgainst, targetAt, circuitAt, Offered, SkillTarget
} from '../utils/SkillUses';
import { aimSkill, nothingFor, offersAt } from '../utils/SkillAim';
import {
    modifiersFor, groupAttempt, beginContest, pressOn, contestState, Contest, Surroundings
} from '../../character-builder/utils/Circumstance';
import {
    performDifficultyCheck, createEnhancedCharacterParticipant, CHECK_STEP, describeRoll
} from '../../character-builder/utils/SkillCheckSystem';
import { SKILLS } from '../../character-builder/types/Skills';
import { activeInjuries } from '../../character-builder/utils/Injuries';
import { weatherAt } from '../../world/types/Weather';
import { Biome } from '../../world/types/Biome';
import { isDeckRoom, createBiomeMonster, campAmbushSpots } from '../data/WildernessMaps';
import { encounterSize } from '../../world/utils/EncounterTables';
import type { CampTerms } from './useGameSession';
import { serviceFor, TownService } from '../../trade/utils/Services';
import { overlandOffsetAt } from '../../bases/utils/Overland';

/**
 * How a cell flashes when a blow is struck there.
 *
 * `strike` marks whoever swung, `hit` and `miss` whoever they swung at — so a player can
 * read both halves of an exchange off the map at a glance.
 */
export type ImpactKind = 'strike' | 'hit' | 'miss';

/** Long enough to notice, short enough not to lag the next action. */
export const IMPACT_FLASH_MS = 450;

/**
 * One moment of the hostiles' side, as the map looked when it had happened.
 *
 * The hostiles resolve in one go, and their whole side used to arrive at once: tokens jumped,
 * health fell and six lines landed in the log in the time it takes to let go of End turn
 * (`docs/Combat-Experience.md`, 5a). The rules still resolve in one go; these are what the
 * view plays back afterwards, one creature's move or blow at a time. Health is kept because
 * characters are changed in place, so by the time anything is drawn only the end is left.
 */
export interface HostileFrame {
    map: MapInstance;
    /** How many of the run's log lines had been said by this point. */
    said: number;
    impacts: Record<string, ImpactKind>;
    tracers: Record<string, string>;
    /** Current health by character id. */
    health: Record<string, number>;
    /** Whose doing this was. */
    actorId?: string;
    /**
     * What each creature in it did that a figure shows — a blow, a spell — so the monster is seen
     * swinging or casting as its frame plays, not only the marks where it landed.
     */
    actions?: Record<string, 'melee' | 'cast'>;
}

/** The hostiles' last side, for the view to play back — see `HostileFrame`. */
export interface HostileRun {
    key: number;
    frames: HostileFrame[];
    /** The run's log lines, by id, in order. */
    entryIds: string[];
}

/**
 * A spell flashes a little longer than a blow.
 *
 * Not for drama: an area covers several cells and blooms outward from its centre, so the
 * far edge does not start until the near edge has been alight for a moment. 450ms would
 * clear the middle before the rim had arrived. Still well inside the charter’s 90/10 rule —
 * this is a flash, not a cutscene, and nothing waits on it.
 */
export const SPELL_FLASH_MS = 650;

/** What a step in the live world is of one on the flat map: feet are quicker there than turns were. */
const LIVE_TICK = 0.25;

/** As many hostiles as a floor holds in the live world, however large its packs would be. */
const PACKED_FLOOR = 48;


/** Markers the party can act on by standing on them. */
/**
 * How near a portal has to be before the log mentions it.
 *
 * Three cells, which is close enough that the party can see the thing and far enough
 * that the line arrives before the step rather than with it. A portal is not a secret,
 * so this is not a check — it is the party noticing a large violet ring in the floor.
 */
const PORTAL_NOTICE = 3;

/**
 * How far a skill reaches.
 *
 * One cell, which is arm’s length. Everything in the vocabulary is something you do
 * **to** a thing — lever it, disarm it, bandage it, shout at it — and a Medicine check
 * on somebody across the room is a different game. The one that looks like it wants
 * range is `cow`, and shouting at somebody you cannot reach is exactly the sort of
 * thing that should not work.
 */
const SKILL_REACH = 1;

const INTERACTIVE_PLACEMENTS: PlacementType[] = [
    'treasure_chest', 'fixed_item', 'random_item_spot', 'npc_location', 'lore_fragment',
    /*
     * And the one marker that is not about the cell it stands on.
     *
     * A lever holds nothing and hides nothing. What it has is a circuit, and
     * whatever else on the floor carries the same one answers when it is pulled —
     * see `utils/Mechanisms.ts`.
     */
    'lever',
    /*
     * A cache is a chest that has to be found first.
     *
     * Interactive in the same way and gated separately: `markerHere` refuses one the
     * party has not noticed, so standing on an unfound cache offers nothing and
     * standing on a found one offers what a chest offers.
     */
    'hidden_cache'
];

export interface PlayLogEntry {
    id: string;
    text: string;
    tone: 'info' | 'combat' | 'danger' | 'success';
    /** Days that passed on the road: such lines are joined into one that counts on (`utils/LogLines.ts`). */
    road?: { days: number; date: string; atSea?: boolean };
}

/**
 * Somebody the party is talking to.
 *
 * Held as state rather than shouted into the log because a conversation with a shopkeeper
 * has to stay open while the player decides. The marker id is carried so the panel can
 * derive a stable stream for whatever the shop has on its shelves — the shelf belongs to
 * the shop, not to the run.
 */
export interface Conversation {
    markerId: string;
    name: string;
    title: string;
    line: string;
    /** The trade they ply, when they have one. */
    role?: string;
    /** What they will do for you, if anything. */
    service: TownService | null;
    /**
     * Who would come with the party if asked: offered here, taken by `acceptRecruit`.
     * Absent for nearly everybody — see the note where it is set.
     */
    recruit?: { name: string; race: string; className: string; character: Character };
    /** The cell they stand on: what the way to somebody else is told from. */
    at?: Position;
}

export interface PlaySessionState {
    map: MapInstance | null;
    reachable: ReturnType<typeof getReachableCells>;
    activeEntityId: string | null;
    /**
     * Who does things: the turn-holder in a fight, and out of one whoever was picked, else the
     * leader. The spells, carried magic, skills and hand on offer are theirs.
     */
    actorEntityId: string | null;
    /** The party members who could be picked to act. Empty in a fight. */
    actors: Array<{ entityId: string; character: Character }>;
    /** Pick who acts, out of a fight. Null goes back to the leader. */
    chooseActor: (entityId: string | null) => void;
    turnState: TurnState | null;
    log: PlayLogEntry[];
    /** Write a line to this map's log — for something the view decided, like an escape. */
    say: (text: string, tone?: PlayLogEntry['tone']) => void;
    inCombat: boolean;
    /** Whether the party is picking its way. */
    careful: boolean;
    toggleCareful: () => void;
    /**
     * Walk to a reachable cell in one go. Combat only; ignored otherwise.
     *
     * Routes **around** companions rather than trading places with each one on the way,
     * which is what `moveTo` does for a single deliberate step.
     */
    walkTo: (target: Position) => void;
    /**
     * Outside a fight: the first step of the way to a cell further than one step off. See
     * the note where it is defined.
     */
    stepToward: (target: Position) => void;
    /** Weapons carried by whoever is acting, the held one first. */
    weapons: Array<{ item: Item; held: boolean; reach: number }>;
    swapWeapon: (itemId: string) => void;
    /** Shields the active character carries, and which one is up. */
    shields: Array<{ item: Item; held: boolean; armour: number }>;
    /** Raise one, or lower the one already up. Free, like drawing a weapon. */
    swapShield: (itemId: string) => void;
    /**
     * How close something gets before it notices the party, as things stand.
     *
     * Both numbers, so the player can see what the stance is buying before they pay for
     * it — a toggle whose effect you can only infer from not being attacked is a toggle
     * nobody presses twice.
     */
    noticedAt: { now: number; careful: number; covered: boolean };
    /** The interactive marker under the party, if any. */
    searchableHere: PlacementType | null;
    /**
     * What the active character could try a skill on, at a given cell.
     *
     * The thing the action bar was asked for and could not do. `SkillCheckSystem` has
     * only ever been called **at** the player — a marker is searched, a lock is picked,
     * somebody is spoken to — and there was no *I would like to try Athletics on that*
     * anywhere. See `utils/SkillUses.ts` for what a check may be aimed at.
     */
    skillOffersAt: (at: Position) => Offered[];
    /** Try one. The skill is named because several can attempt most of them. */
    attemptSkill: (useId: string, skillId: string, at: Position) => void;
    /** An attempt that takes more than a round, and how it is going. */
    attempt: {
        useName: string;
        skillName: string;
        made: number;
        needed: number;
        left: number;
    } | null;
    /** What the surroundings are doing to a check here, in the words to show. */
    circumstancesAt: (at: Position, skillId: string) =>
        Array<{ because: string; by: number }>;
    /** How far the party can see by what it is carrying. Nought above ground. */
    lightHere: number;
    /**
     * Where the lights are, so the map can draw the dark.
     *
     * The positions as well as the radii, because *dim the cells nobody can see by* is a
     * question about every cell rather than about the party — and the renderer must not be
     * the thing that reads inventories to work it out.
     */
    lights: Array<{ at: Position; radius: number }>;
    /**
     * Whether it is night here, which only a town has — see `Light.isNightInTown`. The town's
     * lamps are in `lights` while it is.
     */
    night: boolean;
    /**
     * Cells the party has seen on this floor, keyed `"x,y"`, or `null` where there is
     * no fog at all.
     *
     * `null` rather than a set holding everything, so a town costs nothing: *there is
     * no fog here* and *the fog happens to cover every cell* are different facts and
     * only one of them needs a set built for it. See `utils/Fog.ts`.
     */
    explored: Set<string> | null;
    /**
     * Cells the party can see from where they stand right now, or `null` where there is
     * no fog. Every one of them is also in `explored`; the rest of `explored` is ground
     * they remember, which the map draws dimmer.
     */
    inView: Set<string> | null;
    /**
     * Who is standing on the party’s cell, when the marker underfoot is a person.
     *
     * The action used to read "Speak to them", which asks the player to walk up to a
     * stranger before being told anything about them — not even whether they are the
     * smith or a passer-by. Everything needed to answer that is already decided
     * (seeded off the marker, ADR-005), so it can simply be said.
     *
     * Drawn from a fresh stream each time rather than remembered, which is what makes
     * it safe: `describeNpc` is pure in the seed it is handed, so reading a name for
     * the label cannot change the person the conversation then produces.
     */
    personHere: { name: string; title: string } | null;
    /**
     * What the lever underfoot is wired to, if the party is standing on one.
     *
     * On the button rather than only on the cell, because the cell is underneath the
     * party: a character standing on a marker takes the tooltip, so the one moment the
     * player can act on a lever is the one moment the map will not tell them what it
     * does. Knowing before pulling is the charter rule (in-game clarity), and a pull
     * cannot be taken back.
     */
    leverSays: string | null;
    /**
     * Everybody on this map, by the cell they are standing on. With the `companion` that somebody
     * would be in the party, who is drawn as that (`utils/Strangers.ts`).
     *
     * The same answer `personHere` gives, asked of every marker rather than only of
     * the one under the party. The map is the only place a player can find out who is
     * over there before walking across a town to them, and until now hovering one said
     * "NPC Location on Paving" — the name of the *marker type*, which is a fact about
     * the level format rather than about the person.
     *
     * Built once per map rather than per cell: `findPlacementAt` re-enumerates every
     * placement in the instance on each call, and a city quarter has hundreds.
     */
    peopleAt: Map<string, { name: string; title: string; role?: string; companion?: Character }>;
    /**
     * True when the party may leave for the overworld from where they stand.
     *
     * Leaving used to be a button available anywhere on the map, which made the marked exit
     * decorative. Now the red `←` tile is the way out and has to be walked to.
     */
    canLeaveHere: boolean;
    /**
     * Whether the acting character is standing on a marked way out (`exit`) — which is what
     * makes Enter leave rather than search. Not `canLeaveHere`, which is also true anywhere on a
     * map with no way out at all, where Enter should go on searching.
     */
    onExit: boolean;
    /**
     * In a camp, out of a fight: whether the acting character is standing by the tent or the fire,
     * which is where camp is made (`makeCampHere`).
     */
    byCampfire: boolean;
    /**
     * Make camp by the tent or the fire: the night's odds rolled (`CampTerms.odds`). `'rest'`
     * when nothing comes — the caller plays the night out and rests the party. `'ambush'` when
     * something does: they come in from the edges of the map and the fight begins. Null when
     * this is not a camp, or the acting character is not by the tent or the fire.
     */
    makeCampHere: () => 'rest' | 'ambush' | null;
    /**
     * True when this map is a deck with open water round it.
     *
     * Exposed so the view can say *why* there is no way out, rather than falling
     * through to the dungeon wording and telling a party at sea to take the stairs up.
     */
    atSea: boolean;
    /** Number of marked exits on this map, for the "which way out" hint. */
    exitCount: number;
    /** Entities flashing from a blow just struck, keyed by entity id. */
    impacts: Record<string, ImpactKind>;
    /** Cells a shot is passing through, keyed by `"x,y"`. See `utils/Reach.ts`. */
    tracers: Record<string, string>;
    /** Cells a spell is filling, keyed by `"x,y"`. See `magic/utils/Glyphs.ts`. */
    effects: Record<string, SpellMark>;
    /** Who the party is speaking to, if anyone. Drives the conversation panel. */
    conversation: Conversation | null;
    /** Walk away. */
    endConversation: () => void;
    /** Take up the offer in `conversation.recruit`: they join the party, and leave the map. */
    acceptRecruit: () => void;
    searchHere: (at?: Position) => void;
    /**
     * Somebody has smashed the chest at `at` (the live world): it counts as opened. Its contents
     * are the party's, once, lock or no lock; a chest that was opened before gives nothing more.
     */
    breakOpen: (at: Position) => void;
    /**
     * Read a notice board, if that is what is at `position` and the party is beside it.
     * Returns whether there was a board there, so a click on one is not also a step.
     */
    readBoardAt: (position: Position) => boolean;
    /** The board that is being read, by its cell, or null. Shown by `NoticeBoardDialog`. */
    board: Position | null;
    closeBoard: () => void;
    /** One step. Live, `others` is where everybody else has got to meanwhile. */
    moveTo: (position: Position, others?: Map<string, Position>) => void;
    /** The live world: goes down a stair, or up it. There, stepping onto one is only a step (`moveTo`). */
    takeWay: (position: Position, others?: Map<string, Position>) => void;
    /** The live world: raiders have broken through at these cells (`bases/utils/Breaking.ts`). */
    breach: (cells: Position[]) => void;
    /** The live world: whom the player leads now. */
    lead: (entityId: string) => void;
    /** The live world: somebody hostile went down, by whose hand. Takes the spoils and tells of it. */
    defeat: (entityId: string, victorId: string | null) => void;
    /** The live world: calls the rest of every pack whose first is on the map. */
    reinforce: () => void;
    /** The live world: who of the party lies on the ground now, by entity. */
    setDown: (down: Set<string>) => void;
    moveBy: (dx: number, dy: number) => void;
    stepOrAttack: (dx: number, dy: number) => void;
    attackAt: (position: Position) => void;
    /**
     * Spells the active character knows, each with the reason it cannot be cast right now.
     *
     * The reason travels with the spell rather than being recomputed by the view, because a
     * greyed-out button with no explanation reads as broken — which is exactly how the dungeon
     * exit was reported. A disabled spell says why.
     */
    spells: Array<{ spell: Spell; refusal: string | null; reading: string }>;
    /** Focus in hand for the active character, and the most they could have. */
    focus: { now: number; most: number } | null;
    castAt: (spellId: string, position: Position) => void;
    /**
     * The cells a spell would cover if aimed here — for the preview.
     *
     * Same function the cast resolves against, so what is lit is what will be hit. A preview
     * computed a second way would eventually disagree with the resolver, and a preview that
     * can lie is worse than none: the player would stop trusting it exactly when an area spell
     * is about to land on their own front rank.
     */
    coverageOf: (spellId: string, position: Position) => Position[];
    /**
     * Magical items the active character is carrying, each with why it cannot be used.
     *
     * Offered during a fight because a healing potion you can only drink from a menu is a
     * healing potion you forget you have — and the moment it matters is the moment you are
     * least likely to go hunting through a pack for it.
     */
    usables: Array<{
        item: Item;
        refusal: string | null;
        reading: string;
        /** Null for a consumed item, which has no count to show. */
        charges: number | null;
    }>;
    /** Use a carried item on a cell. Shares every rule a cast follows. */
    useAt: (itemId: string, position: Position) => void;
    /**
     * Whether the active character's weapon could reach this cell from where they stand.
     *
     * Exposed because the *view* needs the answer before the player commits: a click on a
     * distant enemy means "shoot it" to an archer and "walk towards it" to a swordsman, and
     * only the session knows which weapon is in hand.
     */
    canStrikeAt: (position: Position) => boolean;
    /**
     * Go after an enemy that cannot be hit from here: in a fight, walk to where it can be (or
     * nearer); out of one, a step towards it. Says so when there is nowhere better.
     */
    closeOn: (position: Position, strike?: boolean) => void;
    /**
     * Where `closeOn` would walk in a fight, and whether a blow would follow — for the map to
     * show before it is done (`docs/Combat-Experience.md`, 4c). Null when there is no way.
     */
    planStrike: (position: Position) => { route: Position[]; strikes: boolean } | null;
    /**
     * Spend the action holding a blow for the first enemy to come within reach this round
     * (`docs/Combat-Experience.md`, 7b).
     */
    readyStrike: () => void;
    /** Spend the action on guard: more armour until the party's side comes round again (7c). */
    brace: () => void;
    /**
     * What a blow at `target` would do — `utils/Forecast.ts`. From where the active member
     * stands, or from `from` after walking `moved` cells there (a planned strike). Null when
     * there is nothing there to strike.
     */
    forecastAt: (target: Position, from?: Position, moved?: number) => Forecast | null;
    /** What a spell aimed at `at` would do to each of those it covers. */
    forecastSpellAt: (spellId: string, at: Position) => Array<{ entityId: string; name: string; forecast: Forecast }>;
    /** Whether the last step in a fight can be taken back — see `undoMove`. */
    canUndoMove: boolean;
    /**
     * Take back the last step in a fight, if nothing came of it: no blow, no line in the log,
     * nothing new in sight (`docs/Combat-Experience.md`, 4e).
     */
    undoMove: () => void;
    /** Shove an adjacent enemy back, into whatever is behind them (§7.2). */
    shoveAt: (position: Position) => void;
    /** Combos this party could perform right now (§7.1). */
    dualTechs: AvailableTech[];
    /** Perform a combo against an adjacent enemy. Spends both partners' actions. */
    useDualTech: (techId: string, target: Position) => void;
    finishTurn: () => void;
    /** Hand the party's turn to another member of it — see `TurnManager.selectCombatant`. */
    selectCombatant: (entityId: string) => void;
    /**
     * What noticed the party, and where, when a fight began or something began following
     * them out of sight. For the camera to look at and the map to mark.
     */
    noticed: { at: Position; entityId: string; seen: boolean; key: number } | null;
    /** The hostiles' last side, step by step — see `HostileFrame`. */
    hostileRun: HostileRun | null;
    /**
     * What each party member last did that a figure shows — a blow, a spell, a skill — by entity
     * id, with when. See `sprites/hooks/useFigureMotion`.
     */
    figureActions: Record<string, FigureAction>;
}

/**
 * How much of the run the log remembers.
 *
 * Fifty while it was eight visible lines under the map — there was no way to see more,
 * so keeping more was dead weight. Now that it has a tab of its own and scrolls, the
 * question is different: how far back does a player want to look when a fight went
 * wrong. Two hundred and fifty is several fights, and still a fixed ceiling — an
 * unbounded log grows for the length of a run and is the easiest memory leak to write.
 */
export const LOG_LIMIT = 250;

/** Cells something following the party out of sight closes for each of the party's steps. */
export const STALK_STEP = 1;

let logCounter = 0;

/**
 * One line of log, with an id that orders it against every other line.
 *
 * Exported because the play session is no longer the only thing that writes to the log —
 * experience is awarded by `useGameSession`, which owns the party and has no map. Sharing
 * this counter is what lets two sources be merged back into one list in the right order,
 * and a second factory with a second counter would produce two interleaved sequences that
 * happen to collide.
 *
 * Never less than the clock, in thousandths of a millisecond. The counter began at nought,
 * and a module reload (the dev server's, on every edit) began it at nought again while the
 * game kept the lines it already had — so new lines took small ids, `GameMap` sorted them in
 * among the old ones, and *"You come to Millbrook"* or a Perception roll landed in the middle
 * of the log rather than at the top. The clock carries on through a reload; a counter alone
 * does not. Still a counter within one millisecond, so a batch keeps its own order.
 */
export const entry = (text: string, tone: PlayLogEntry['tone'] = 'info'): PlayLogEntry => {
    logCounter = Math.max(logCounter + 1, Date.now() * 1000);
    return { id: `log_${logCounter}`, text, tone };
};

/**
 * What a creature’s traits did to that blow, said out loud.
 *
 * Without this the traits are real and invisible: damage is quietly lower, the monster
 * quietly heals, and the player concludes the numbers are noise. The charter’s clarity
 * rule is the whole reason this function exists — a mechanic nobody can see is a mechanic
 * that may as well not be there, which is the state the roster was already in.
 *
 * Silent when nothing happened, so an ordinary exchange stays one line.
 */
/**
 * What a creature does on its way down.
 *
 * The first thing in the game that happens **because something died** rather than
 * because somebody acted. Four abilities in the roster describe it — `Final Blaze`,
 * and by extension anything that goes off — and none of them could be written while the
 * only hooks were *a turn began* and *a blow landed*.
 *
 * Everything adjacent, friend and foe, including whoever killed it. That is the whole
 * point of it: finishing one of these becomes a question about where you are standing,
 * which turns the last blow of a fight into a decision rather than a formality.
 *
 * **Mutates** the characters it hurts, like every other resolution path here, and leaves
 * persisting them to the caller.
 */
const resolveDeathBurst = (
    fallen: MapEntity,
    who: Character,
    entities: MapEntity[],
    charactersById: Map<string, Character>,
    items: Item[]
): { entries: PlayLogEntry[]; struck: Record<string, ImpactKind> } => {
    const force = traitsOf(who).burstsOnDeath;
    if (force <= 0) return { entries: [], struck: {} };

    const entries: PlayLogEntry[] = [
        entry(`${who.name} comes apart — everything beside it is caught.`, 'danger')
    ];
    const struck: Record<string, ImpactKind> = {};

    entities.forEach(entity => {
        if (entity.id === fallen.id || entity.incapacitated) return;
        if (stride(entity.position, fallen.position) > 1) return;

        const victim = charactersById.get(entity.characterId);
        if (!victim || victim.currentHealth <= 0) return;

        /*
         * Elemental resistance applies, through the same function a spell uses. A fire
         * elemental standing beside an exploding one should not care.
         */
        const multiplier = elementMultiplier(victim, 'force', items);
        const damage = Math.max(1, Math.round(force * multiplier));

        victim.currentHealth = Math.max(0, victim.currentHealth - damage);
        struck[entity.id] = 'hit';
        entries.push(entry(`${victim.name} takes ${damage} from the blast.`, 'danger'));
        if (victim.currentHealth <= 0) {
            entries.push(entry(`${victim.name} is down.`, 'danger'));
        }
    });

    return { entries, struck };
};

const traitLines = (
    result: AttackResult,
    tone: PlayLogEntry['tone'] = 'info',
    /** Who was struck, so a condition reads *Wren is poisoned* rather than *Poisoned sets in*. */
    who?: string
): PlayLogEntry[] => {
    const lines: PlayLogEntry[] = [];

    if (result.hideAbsorbed > 0) {
        lines.push(entry(`Its hide turns ${result.hideAbsorbed} of it.`, tone));
    }
    if (result.drained > 0) {
        lines.push(entry(`It feeds — ${result.drained} health back.`, tone));
    }
    if (result.afflicted) {
        lines.push(entry(who
            ? `${who} is ${result.afflicted.toLowerCase()}.`
            : `${result.afflicted} sets in.`, tone));
    }
    /*
     * Said out loud, because a bonus nobody can see is a bonus nobody plays for.
     *
     * On a hit **and** on a miss: the second is the one that teaches the rule, since a
     * player who only ever heard about flanking when it worked would read it as flavour
     * on a good roll rather than as a reason to walk round.
     */
    if (result.flanked) {
        lines.push(entry(`Caught between two of you.`, tone));
    }

    return lines;
};

export const usePlaySession = (options: {
    session: GameSession | null;
    templates: Map<string, Room>;
    charactersById: Map<string, Character>;
    items: Item[];
    /** Save the run. `from` is the copy it was made from, so nothing saved since is lost (`Rebase`). */
    onSessionChange: (session: GameSession, from?: GameSession) => void;
    onCharacterChange: (character: Character) => void;
    /**
     * Recruit a found companion. Returns false when the party is full.
     *
     * `alongside` is a change to make in the **same** save that puts them on the map — the
     * person leaving their cell. Saved separately, one of the two writes was made from a copy
     * that did not have the other, and lost it.
     */
    onRecruit?: (companion: Character, alongside?: (session: GameSession) => GameSession) => boolean;
    /**
     * A dungeon boss was put on the floor, or taken off it.
     *
     * Two callbacks rather than one, because they are two different facts and the
     * session stores them separately: *this floor has had its boss placed* has to
     * survive the party fleeing and coming back, and *this place is finished* is what
     * the Travel list reads.
     */
    onBossPlaced?: (key: string) => void;
    onLocationCleared?: (locationId: string) => void;
    /** A quarter captain was placed: remember which creature holds which quarter. */
    onCaptainPlaced?: (characterId: string, quarter: string) => void;
    /** A quarter captain fell. */
    onQuarterCleared?: (quarter: string) => void;
    /** A line to add to the arrival, when arriving is itself the news. See `PlayView`. */
    arrivalNote?: string | null;
    /**
     * An item that did not exist until now.
     *
     * A relic is built from the dungeon rather than drawn from the catalogue, so the
     * catalogue has to be told: an inventory holds **ids**, and an id nothing can
     * resolve is a row in the pack that draws as nothing. The same arrangement crafting
     * uses — persist first, hand over second.
     */
    onItemMinted?: (item: Item) => void;
    /**
     * Something hostile went down.
     *
     * Carries **what** and **where**, because a `defeat` task now names both — a job to
     * kill four goblins outside a named ruin should not be advanced by a rat in a town
     * cellar, and until the words were read that is exactly what happened.
     */
    onEnemyDefeated?: (what?: { raceId?: string; locationId?: string | null; id?: string }) => void;
    /**
     * Coin found on something, in copper.
     *
     * A callback rather than a write, because the purse lives on the **party** and this
     * hook owns the map and the fight. The same arrangement `onCharacterChange` is
     * under, and for the same reason: whoever will persist a change makes it.
     */
    onCoinFound?: (copper: number) => void;
    onInventoryChanged?: () => void;
    /**
     * The party reached a new dungeon floor — credits quest "delve" tasks.
     *
     * Handed the session the descent produced, and **owns the commit**: it is called
     * instead of `onSessionChange`, not after it. The two cannot both write.
     *
     * This is the same shape as the overworld's `onEncounter`, and for the same
     * reason — it is the identical bug. A handler that spreads its own `session`
     * closure is working from a snapshot taken before the move, and since both
     * writes land in one tick the handler wins and the move is silently undone.
     * Here it meant stepping onto a district street logged "You cross into the North
     * Quarter" and left the party exactly where they were standing.
     */
    onDescend?: (depth: number, after: GameSession) => void;
    /** A piece of the story was found — records it in the Archive (§7.8). */
    onFragmentFound?: (fragmentId: string) => void;
    /**
     * The log as it stood when this map was left for the last one — carried on rather than
     * begun again. See the `log` state below.
     */
    initialLog?: PlayLogEntry[];
    /** Whether that log is what a save kept: the party was here already when the game was opened. */
    resumed?: boolean;
    /** The kind of day it is in the town the party is in: what people say of it (`utils/Greeting.ts`). */
    moment?: Moment | null;
    /** A camp on the road: the night's odds and who would come — see `makeCampHere`. */
    camp?: CampTerms;
    /**
     * A raid under way on this map (`bases/utils/RaiderObjectives.ts`): its raiders march on the
     * base's core and break what stands in the way, and its fight begins as they come.
     */
    siege?: Siege | null;
    /**
     * The place is played live, in three dimensions (`features/live-world`). Nobody takes turns:
     * steps, blows and whom the player leads come from the stage, and no fight is ever opened here.
     */
    live?: boolean;
}): PlaySessionState => {
    const {
        session, templates, charactersById, items,
        onSessionChange, onCharacterChange, onRecruit, onEnemyDefeated, onInventoryChanged,
        onCoinFound, onBossPlaced, onLocationCleared, onItemMinted,
        onCaptainPlaced, onQuarterCleared, arrivalNote,
        onDescend, onFragmentFound, initialLog, resumed = false, moment = null, camp, siege, live = false
    } = options;
    /** Whom the player leads, in the live world — the first who can stand, until they choose. */
    const [ledId, setLedId] = useState<string | null>(null);
    /* Read inside the turn loop, which is built once and must see the raid as it is now. */
    const siegeRef = useRef<Siege | null>(siege ?? null);
    siegeRef.current = siege ?? null;

    /*
     * Whether the party is picking its way rather than walking.
     *
     * Session state rather than anything persisted: it is a stance the player holds, and
     * a save that remembered you were creeping three days ago would be answering a
     * question nobody asked. See `utils/Stealth.ts`.
     */
    const [careful, setCareful] = useState(false);

    /*
     * Carried on from the last place, not begun again.
     *
     * This hook lives inside the map view, which is remounted for every location — so the
     * log started over at *"Your journey begins."* on every doorway, and entering a dungeon
     * wiped the fight, the chest and the conversations that came before it. The line itself
     * read as though a new game had started. It opens a run now, and nothing else.
     */
    /* A log handed in is carried on, even an empty one; none at all is a new run's first map. */
    const [log, setLog] = useState<PlayLogEntry[]>(() =>
        initialLog !== undefined ? initialLog : [entry('Your journey begins.')]);
    const [turnState, setTurnState] = useState<TurnState | null>(null);

    /**
     * Entities to flash, and how.
     *
     * An exchange of blows was only ever reported in the log, so the map itself gave no
     * sign that anything had happened — the player had to read to find out they had been
     * hit. This is cleared on a timer rather than on the next action, because a miss
     * produces no state change of its own to hang the clear off.
     */
    const [impacts, setImpacts] = useState<Record<string, ImpactKind>>({});
    const impactTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    /** Portal ends the log has already pointed out, so it says each one once. */
    const announcedPortals = useRef<Set<string>>(new Set());

    /**
     * How many times each person has been spoken to on this visit, so a second word with
     * somebody is not the first one again — see `turn` on `describeNpc`.
     */
    const spokenTo = useRef<Map<string, number>>(new Map());

    /**
     * A shot in flight, as a glyph per cell it passes through.
     *
     * Separate from `impacts` because it is about *cells* rather than *entities*, and because
     * it has to be cleared on its own timer: an arrow crosses the room in one commit, so there
     * is no later state change to hang the clear off. Keyed by position, which is what the view
     * asks — it draws cells and wants to know whether anything is passing through this one.
     */
    const [tracers, setTracers] = useState<Record<string, string>>({});
    const tracerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const flashTracer = useCallback((marks: Record<string, string>) => {
        if (Object.keys(marks).length === 0) return;
        if (tracerTimer.current) clearTimeout(tracerTimer.current);

        setTracers(marks);
        tracerTimer.current = setTimeout(() => setTracers({}), 420);
    }, []);

    /**
     * Cells a spell is passing over or filling, keyed by position.
     *
     * The third flash channel, after impacts and tracers, and shaped like them for the same
     * reason: a short-lived record, set and cleared on a timer, because there is no later
     * state change to hang the clear off.
     *
     * Separate from tracers rather than folded into them because the two answer different
     * questions. A tracer says *it came from over there*; a spell mark says *this ground is
     * on fire*. They can legitimately appear on the same cell in the same instant, when a
     * bolt crosses the blast it is about to cause.
     */
    const [effects, setEffects] = useState<Record<string, SpellMark>>({});
    const effectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const flashEffects = useCallback((marks: Record<string, SpellMark>) => {
        if (Object.keys(marks).length === 0) return;
        if (effectTimer.current) clearTimeout(effectTimer.current);

        setEffects(marks);
        effectTimer.current = setTimeout(() => setEffects({}), SPELL_FLASH_MS);
    }, []);

    const [conversation, setConversation] = useState<Conversation | null>(null);
    /** The companion behind `conversation.recruit`, made when the offer is. */
    const recruitOffer = useRef<{ markerId: string; companion: Character } | null>(null);
    const endConversation = useCallback(() => {
        recruitOffer.current = null;
        setConversation(null);
    }, []);

    const flashImpacts = useCallback((next: Record<string, ImpactKind>) => {
        if (Object.keys(next).length === 0) return;
        if (impactTimer.current) clearTimeout(impactTimer.current);

        setImpacts(next);
        impactTimer.current = setTimeout(() => setImpacts({}), IMPACT_FLASH_MS);
    }, []);

    /*
     * A timer outliving the component would set state on an unmounted tree.
     *
     * All three flash channels, not just the impacts. The tracer timer has been missing from
     * here since tracers were added — harmless in practice, because leaving a map unmounts
     * the whole session and React only warns, but it is the kind of omission that is true
     * until the day something is remounted quickly.
     */
    useEffect(() => () => {
        if (impactTimer.current) clearTimeout(impactTimer.current);
        if (tracerTimer.current) clearTimeout(tracerTimer.current);
        if (effectTimer.current) clearTimeout(effectTimer.current);
    }, []);

    const map = session ? getCurrentMap(session) : null;
    const grid = useMemo(
        () => (map ? buildMapGrid(map, templates) : null),
        [map, templates]
    );

    /*
     * A fight belongs to one map, and ends when the party leaves it.
     *
     * `turnState` is the whole of combat: `inCombat` is `turnState !== null`, and that drives
     * the initiative order, the action bar and the movement budget. It was
     * cleared in every place a fight could *end* — a killing blow, a rout, the last hostile
     * down — and in none of the places the party could simply stop being there.
     *
     * Which is how a wiped party woke in the gaol still in tactical mode, initiative held by a
     * character standing on a different map: `recoverFromDefeat` builds the gaol, swaps the
     * session's current map and never touches this hook's state, because it is in a different
     * hook entirely. The same hole was open for a rescue, a fast travel and a reload.
     *
     * Keyed on the map's **id** rather than the map object, which changes identity on every
     * commit — including the commits made mid-fight. The guard against a fresh encounter being
     * wiped by its own first commit is that starting one never changes the id.
     *
     * `moveTo` also clears this explicitly when the party crosses a connection. That call is
     * kept: it lands in the same commit as the move, where this effect necessarily runs a
     * frame later, and a frame of combat UI on a floor the party has just left is exactly the
     * kind of flicker that reads as a bug.
     */
    const mapId = map?.id ?? null;
    /*
     * Only when the map really changed — not when this runs twice for the same one.
     *
     * React's StrictMode, which the dev build uses, runs every effect a second time on mount.
     * The ambush effect below starts its fight once per map and remembers that it did; the
     * second run of this one then cleared the fight it had just started, and the ambush, having
     * already happened, did not start it again. Reported as an ambush that landed a free blow
     * and then stood beside the party while the header read *Walking*. A goblin got its fight
     * back the moment it noticed the party; anything hard to see never did.
     */
    /**
     * What noticed the party, and where, at the moment a fight began or something started
     * following them out of sight — for the camera to look at and the map to mark.
     * `key` changes each time, so the same creature noticing twice is two events.
     */
    const [hostileRun, setHostileRun] = useState<HostileRun | null>(null);

    /* What a figure shows somebody doing — see `figureActions`. */
    const [figureActions, setFigureActions] = useState<Record<string, FigureAction>>({});
    const showAction = useCallback((entityId: string, kind: FigureAction['kind']) => {
        setFigureActions(previous => ({ ...previous, [entityId]: { kind, at: Date.now() } }));
    }, []);
    const [noticed, setNoticed] = useState<{
        at: Position; entityId: string; seen: boolean; key: number;
    } | null>(null);

    /** Hostiles following the party out of sight, before any fight — see `maybeBeginEncounter`. */
    const stalking = useRef<Set<string>>(new Set());

    const resetFor = useRef<string | null>(null);
    useEffect(() => {
        if (resetFor.current === mapId) return;
        resetFor.current = mapId;
        setTurnState(null);
    }, [mapId]);

    const append = useCallback((...entries: PlayLogEntry[]) => {
        setLog(previous => [...previous, ...entries].slice(-LOG_LIMIT));
    }, []);

    /** The log as it stands, for the arrival effect, which must not re-run on every line. */
    const logNow = useRef(log);
    logNow.current = log;

    /** The log as a save had it, until something is added to it. */
    const reopenedLog = useRef(resumed ? initialLog : undefined);

    /** Maps this run has already been announced for, so re-entry is not re-narrated. */
    const announcedMaps = useRef<Set<string>>(new Set());

    /**
     * What is waiting on a floor you have just stepped onto, said after the floor is.
     *
     * The stairway knows who spawned before the arrival effect has named the room, and it
     * used to say so at once — *"Kobold lurks here."* and then *"You come to Town Square —
     * Undercroft."*, the monster arriving before the place did. So the stairway queues its
     * lines here and the arrival effect says them last.
     *
     * Kept as words rather than entries: an entry's id is its place in the log, and one
     * made now would sort ahead of the arrival it is meant to follow.
     */
    const arrivalLines = useRef<Array<{ text: string; tone: PlayLogEntry['tone'] }>>([]);

    /**
     * A sentence on arriving somewhere.
     *
     * Walking into a place produced an **empty log** — reported after entering the Gilded
     * Cloister and finding nothing written at all. Arriving is the moment a player most
     * wants a line: it is the only point at which the game can tell them what kind of
     * place this is before they have walked it.
     *
     * The description is the one the generator already wrote and nothing ever showed. A
     * dungeon floor carries who holds it, how it was built, what the rock is doing and
     * how old it all is (`DungeonGeneration`, where `description` is assembled) — six
     * clauses of authored reading that existed only on the template.
     *
     * Once per map per run. Coming back up a stair to a floor you have already crossed
     * should not read like arriving there for the first time, and the log is short.
     */
    useEffect(() => {
        if (!mapId || !map) return;

        const waiting = arrivalLines.current;
        arrivalLines.current = [];
        const sayWaiting = () => waiting.forEach(line => append(entry(line.text, line.tone)));

        if (announcedMaps.current.has(mapId)) {
            sayWaiting();
            return;
        }
        announcedMaps.current.add(mapId);

        const template = templates.get(map.rooms[0]?.roomTemplateId ?? '');
        const where = session?.currentLocation?.name;

        /*
         * The place, then the floor, and never the same words twice.
         *
         * A town is one map named after itself, so *You come to Millbrook — Millbrook*
         * is the shape this takes if the two are printed without asking. Compared without
         * case, because a dungeon's location is *the Drowned Reliquary* and its only floor
         * *The Drowned Reliquary*, and those are the same words twice.
         */
        /*
         * And not when the floor's name already starts with the place's: *"You come to the
         * Black Bastion — The Black Bastion — level 1"* was the same words twice with a level on.
         */
        const title = where && !map.name.toLowerCase().startsWith(where.toLowerCase())
            ? `${where} — ${map.name}`
            : (where && map.name.toLowerCase() === where.toLowerCase() ? where : map.name);
        const arrival = `You come to ${title}.`;

        /*
         * Not twice running. The set above is this view's, and the view can be remounted with
         * the log carried over (`initialLog`) while the party has not moved — the opening map
         * said *"You come to Town Square."* twice in the 2026-10-07 playtest after a card was
         * opened. A genuine re-entry always has a *"You leave …"* or a day on the road between.
         */
        /*
         * Nor when a save is opened: the party stands where it stood, and the log that was kept with
         * the save says that it came here, with no leaving since.
         */
        const lines = logNow.current;
        const reopened = lines === reopenedLog.current
            && lines.map(line => line.text).lastIndexOf(arrival) > lines.map(line => /^You leave /.test(line.text)).lastIndexOf(true);
        if (reopened || lines.slice(-4).some(line => line.text === arrival)) {
            sayWaiting();
            return;
        }

        /* Nor after a stair or a street has just said where it leads: "You descend into the Undercroft" is an arrival. */
        const walkedIn = lines.slice(-3).some(line => /^You (climb up to|descend into|cross into) /.test(line.text) && line.text.endsWith(`${map.name}.`));
        if (!walkedIn) append(entry(arrival, 'success'));
        if (template?.description) append(entry(template.description));

        /*
         * And if the place is not being run by the people who ran it last time, that is
         * the most important thing about arriving and goes immediately after the name.
         */
        if (arrivalNote) append(entry(arrivalNote, 'success'));
        sayWaiting();
    }, [mapId, map, templates, session?.currentLocation?.name, arrivalNote, append]);

    /** Outside combat the first party member acts; inside it, whoever holds initiative. */
    const activeEntityId = useMemo(() => {
        if (turnState) return activeCombatant(turnState)?.entityId ?? null;
        /*
         * Never somebody at no health, whatever the map says. The token and the character
         * are two records, and every way the first was left standing while the second fell
         * produced the same fault — a fallen party still walking — so this does not trust
         * the flag alone. It is also what repairs a save already in that state.
         */
        const stands = (e: MapEntity) => {
            if (e.faction !== 'party' || e.incapacitated) return false;
            const who = charactersById.get(e.characterId);
            return !who || !isDowned(who);
        };
        return map?.entities.find(e => e.id === ledId && stands(e))?.id
            ?? map?.entities.find(stands)?.id ?? null;
    }, [turnState, map, charactersById, ledId]);

    const activeEntity = map?.entities.find(e => e.id === activeEntityId) ?? null;
    const activeCharacter = activeEntity ? charactersById.get(activeEntity.characterId) ?? null : null;

    /**
     * Who does things, as against who walks: the spells, the carried magic, the skills and the
     * hand all belong to this one.
     *
     * In a fight it is whoever holds the turn, as it always was. Out of one it was always the
     * leader too, so a cleric second in line could not heal anybody until a fight started —
     * reported as *Try, Spells and Carried should have options from all characters*. Out of a
     * fight the player now picks (`chooseActor`), and the leader stays in front: picking the
     * cleric to heal does not reorder the line.
     *
     * Falls back to the leader when the one picked is down or gone, so the choice can never
     * leave the actions card empty.
     */
    const [chosenActorId, setChosenActorId] = useState<string | null>(null);
    const actorEntity = useMemo(() => {
        if (turnState || !chosenActorId || !map) return activeEntity;
        const chosen = map.entities.find(e =>
            e.id === chosenActorId && e.faction === 'party' && !e.incapacitated && !isDefender(e.id));
        const who = chosen ? charactersById.get(chosen.characterId) : undefined;
        return chosen && who && !isDowned(who) ? chosen : activeEntity;
    }, [turnState, chosenActorId, map, activeEntity, charactersById]);
    const actorCharacter = actorEntity ? charactersById.get(actorEntity.characterId) ?? null : null;

    /*
     * Every townsperson's name in this place, settled for the whole of it so no two are the
     * same — see `utils/Townsfolk.ts`. Every quarter, not only this map.
     */
    const namesHere = useMemo(
        () => (session && map
            ? townsfolkNames(
                session.mapInstances.filter(one => one.locationId === map.locationId),
                templates,
                session.seed)
            : new Map<string, string>()),
        [session, map, templates]
    );

    /*
     * What everybody on this map has to say today: worked out when somebody is first spoken to, and
     * again when the day is another kind of day.
     */
    const greetingsKey = moment && map && session ? `${map.id}|${JSON.stringify([moment.season, moment.weather, moment.hour, moment.faction, moment.lately])}` : '';
    const greetingsKept = useRef<{ key: string; lines: Map<string, string[]> }>({ key: '', lines: new Map() });
    const greetingsHere = useRef<() => Map<string, string[]>>(() => new Map());
    greetingsHere.current = () => {
        if (!moment || !map || !session) return new Map();
        if (greetingsKept.current.key !== greetingsKey) {
            greetingsKept.current = {
                key: greetingsKey,
                lines: greetingsOf(findPlacements(map, templates).filter(one => one.placement === 'npc_location').map(marker => {
                    const person = personAt({ seed: session.seed, map, marker, name: namesHere.get(marker.id) });
                    return { id: marker.id, name: person.name, role: person.role, traveler: person.companion !== null };
                }), moment, session.seed)
            };
        }
        return greetingsKept.current.lines;
    };

    /* Whoever the player leads in the live world is also who acts. */
    useEffect(() => { if (live && ledId) setChosenActorId(ledId); }, [live, ledId]);

    /** Everybody who could be picked to act, leader first. Out of a fight only. */
    const actors = useMemo(() => (turnState || !map ? [] : map.entities
        .filter(e => e.faction === 'party' && !e.incapacitated && !isDefender(e.id))
        .map(e => ({ entityId: e.id, character: charactersById.get(e.characterId) }))
        .filter((one): one is { entityId: string; character: Character } =>
            one.character !== undefined && !isDowned(one.character))),
    [turnState, map, charactersById]);

    const movementBudget = useMemo(() => {
        if (!activeCharacter) return 0;
        if (turnState) return turnState.movementRemaining;
        /*
         * Half, rounded up, when picking your way — the cost half of the trade.
         *
         * Rounded **up** and floored at one so that a slowed, injured, overloaded
         * character can still take a step: a stance that could immobilise somebody
         * would be a way to lock yourself in place, which is the hard-fail state the
         * charter has no room for.
         */
        const cells = getMovementBudget(activeCharacter, items);
        return careful ? carefulBudget(cells) : cells;
    }, [activeCharacter, turnState, items, careful]);

    /**
     * The grid the party walks on.
     *
     * Companions are never obstacles to each other. Outside combat that is the single-file
     * shuffle; inside it, stepping into an ally swaps the two. Either way the destination
     * ends up occupied by exactly one character, so the "no two in a cell" rule holds
     * without allies being able to wall one another into a corridor.
     *
     * Hostiles are left in: an enemy in the way is an enemy in the way, and walking through
     * one is not a thing a character may do.
     */
    const movementGrid = useMemo(() => {
        if (!map) return null;
        return buildMapGrid(
            { ...map, entities: map.entities.filter(e => e.faction !== 'party') },
            templates
        );
    }, [map, templates]);

    /**
     * Where the active character may end up.
     *
     * `movementGrid` hides the party so a companion is never a wall, which is what lets
     * somebody **move past** an ally in a corridor. It also meant every tile an ally was
     * standing on came back as somewhere to *stop*, and stopping there traded places
     * with them.
     *
     * In a fight that is a genuine deadlock. Reported: the party is strung out in a
     * hallway, the one at the back steps forward and pushes everybody back a tile; the
     * next to act is now the one at the back, who does the same; with an unlucky
     * initiative order the line shuffles on the spot for ever and **the party can never
     * advance**.
     *
     * So a fight offers only free ground. Passing through an ally is still fine — the
     * grid is unchanged — and a character with nowhere free in reach simply does not
     * move, which is a readable answer rather than a shove.
     *
     * Outside a fight the old rule stands, because there it is doing something else
     * entirely: the party walks in single file and a *backward* step along the line has
     * to be a trade, or two characters land on one cell.
     */
    const reachable = useMemo(() => {
        if (!movementGrid || !activeEntity || movementBudget <= 0) return [];

        const all = getReachableCells(
            movementGrid, activeEntity.position, movementBudget, activeEntity.id);

        if (!turnState || !map) return all;

        const taken = new Set(map.entities
            .filter(one => !one.incapacitated && one.id !== activeEntity.id)
            .map(one => `${one.position.x},${one.position.y}`));

        return all.filter(cell => !taken.has(`${cell.position.x},${cell.position.y}`));
    }, [movementGrid, activeEntity, movementBudget, turnState, map]);

    /**
     * The map a **route** is planned on: friends passable, enemies solid.
     *
     * This used to have everybody solid, and the reason was sound at the time: a step
     * onto an ally traded places with them, so a six-cell route past three companions
     * shuffled all three of them backwards — reported as *moving through another
     * character’s space pushes them back*. Routing round them was the fix.
     *
     * Removing the swap in combat removes the reason. Nothing is displaced by anybody
     * else’s move now, so going round is no longer protecting anything — and in a
     * one-wide hallway there **is** no way round, so a character with a companion in
     * front of them could not plan a route at all. That is the other half of the
     * deadlock reported in the corridor.
     *
     * Friends are walked past, enemies are not, and where a route *ends* is settled
     * separately: `reachable` offers only free ground, and `walkTo` refuses an occupied
     * destination outright.
     */
    const routingGrid = useMemo(
        () => (map
            ? buildMapGrid(
                { ...map, entities: map.entities.filter(e => e.faction !== 'party') },
                templates)
            : null),
        [map, templates]
    );

    /**
     * Save a change to the floor — and whatever the party can see of it from there.
     *
     * Every route that changes the map runs through here, which is why the fog is
     * recorded here rather than in an effect: an effect watching `map` would close over
     * the render *before* the move, so the cell the party had just stepped onto would be
     * written a tick late and a corridor would reveal one step behind them.
     *
     * Built from `updated` for the same reason `maybeBeginEncounter` builds its grid
     * from the map it was handed. `recordSeen` returns the instance unchanged when
     * there is nothing new, so a turn where nobody moved does not re-render the floor.
     */
    /** A round goes by for spells that shine and ground that burns. */
    const burnLower = useCallback((at: MapInstance): MapInstance => {
        let updated = at;
        if ((updated.glows?.length ?? 0) > 0) {
            const dimmed = dimGlows(updated);
            updated = dimmed.instance;
            dimmed.guttered.forEach(entityId => {
                const who = charactersById.get(updated.entities.find(one => one.id === entityId)?.characterId ?? '');
                append(entry(`${who?.name ?? 'The light'} is out of light.`, 'info'));
            });
        }
        if ((updated.ground?.length ?? 0) > 0) {
            const burnt = burnDown(updated, charactersById, items);
            updated = burnt.instance;
            if (burnt.entries.length > 0) {
                append(...burnt.entries.map(line => entry(line, 'danger')));
                updated.entities.forEach(e => {
                    const who = charactersById.get(e.characterId);
                    if (who) onCharacterChange(who);
                });
            }
        }
        return updated;
    }, [charactersById, items, append, onCharacterChange]);

    const commitMap = useCallback((updated: MapInstance) => {
        if (!session) return;

        const seen = fogApplies(updated, session.currentLocation?.kind)
            ? (() => {
                const floor = buildMapGrid(updated, templates);
                return recordSeen(recordSeen(updated, templates, inSight(updated, floor, charactersById, items)), templates, roomAround(updated, floor));
            })()
            : updated;

        /*
         * And in a town, the clock: every change to the street is an action, and a hundred
         * of them turn the day — see `Light.isNightInTown`. Counted here because every route
         * that changes the map comes through here, so nothing can act without it ticking.
         */
        if (session.currentLocation?.kind === 'city' && !isUnderground(updated)) {
            const before = session.townClock ?? 0;
            const after = before + (live ? LIVE_TICK : 1);
            const days = morningsBetween(before, after);
            const today = Number.isFinite(session.dayNumber) ? session.dayNumber : 0;

            if (isNightInTown(after) !== isNightInTown(before)) {
                append(entry(isNightInTown(after)
                    ? 'Dusk. The lamps are lit along the streets, and the dark comes in between them.'
                    : `Dawn. The lamps are put out, and the town wakes up. It is ${formatDay(today + days)}.`, 'info'));
            }

            /*
             * And a morning in a town is a new day, as it is at a base. The calendar stood still
             * here: several dusks and dawns went by in a market and it was the same date still.
             */
            onSessionChange({
                ...updateMapInstance(session, seen),
                townClock: after,
                ...(days > 0 ? { dayNumber: today + days } : {})
            }, session);
            return;
        }

        /*
         * And at a base, on every layer, the same clock — and the calendar with it. A base is
         * the one place where steps are time: each morning the clock reaches while the party
         * is there is a day gone, so workers, crops and raids move on while the party stays
         * home (see the base plan's *Time at a base*). Dusk and dawn are said on the surface,
         * where there is a sky to see them in.
         */
        if (session.currentLocation?.kind === 'base') {
            const before = session.townClock ?? 0;
            /*
             * A step costs what the ground does (`MapInstance.stepCosts`): less than an action
             * along a road. The party goes at its slowest: the dearest cell any of it stepped onto.
             */
            const was = session.mapInstances.find(one => one.id === updated.id);
            const stepped = updated.entities
                .filter(one => one.faction === 'party')
                .filter(one => {
                    const then = was?.entities.find(other => other.id === one.id)?.position;
                    return then !== undefined && (then.x !== one.position.x || then.y !== one.position.y);
                })
                .map(one => updated.stepCosts?.[`${one.position.x},${one.position.y}`] ?? 1);
            const after = before + (stepped.length > 0 ? Math.max(...stepped) : 1) * (live ? LIVE_TICK : 1);
            const days = morningsBetween(before, after);
            const name = session.currentLocation.name;

            if (!isUnderground(updated) && isNightInTown(after) !== isNightInTown(before)) {
                append(entry(isNightInTown(after)
                    ? `Dusk over ${name}. The fire is the only light, and the dark comes in past it.`
                    : `Dawn over ${name}. A new day.`, 'info'));
            }

            onSessionChange({
                ...updateMapInstance(session, seen),
                townClock: after,
                ...(days > 0 ? { dayNumber: (Number.isFinite(session.dayNumber) ? session.dayNumber : 0) + days } : {})
            }, session);
            return;
        }

        onSessionChange(updateMapInstance(session, seen), session);
    }, [session, onSessionChange, templates, charactersById, items, append, live]);

    /* In the live world nobody takes turns and everybody walks all the time: there a round is a time, as it is for wounds. */
    const burnRound = useRef(() => {});
    burnRound.current = () => {
        if (map && (map.glows?.length ?? 0) + (map.ground?.length ?? 0) > 0) commitMap(burnLower(map));
    };
    useEffect(() => {
        if (!live) return undefined;
        const clock = window.setInterval(() => burnRound.current(), ROUND * 1000);
        return () => window.clearInterval(clock);
    }, [live]);
    const toldOfDark = useRef<string | null>(null);

    /*
     * The party's last step in a fight, to take back — `docs/Combat-Experience.md`, 4e.
     *
     * A misclick spent movement for good, and with turns taken a side at a time a step in the
     * wrong direction could cost the whole plan. Taken back only while nothing came of it —
     * see `canUndoMove` — so it undoes a slip of the hand and not a look round the corner.
     */
    const [lastMove, setLastMove] = useState<{
        map: MapInstance;
        turnState: TurnState;
        lastLogId: string | undefined;
        entityId: string;
        /** Hostiles in sight before the step, by entity id. */
        seen: string[];
    } | null>(null);
    const rememberMove = useCallback(() => {
        if (!map || !turnState) return;
        const mover = activeCombatant(turnState);
        if (!mover || mover.faction !== 'party') return;
        const sight = inSight(map, buildMapGrid(map, templates), charactersById, items);
        setLastMove({
            map,
            turnState,
            lastLogId: log[log.length - 1]?.id,
            entityId: mover.entityId,
            seen: map.entities
                .filter(one => one.faction === 'hostile' && !one.incapacitated
                    && sight.has(`${one.position.x},${one.position.y}`))
                .map(one => one.id)
        });
    }, [map, turnState, templates, charactersById, items, log]);

    /**
     * Make sure the bottom of a dungeon can finish it.
     *
     * Reported: *"I cleared the dungeon but there was no quest update ... no monsters left to
     * kill and no chests left to open."* Each goal was settled only by **walking down a
     * stair** onto the bottom floor, where the stairway placed the boss or recorded the seal.
     * Measured over the generated world:
     *
     * - **12 of 28 dungeons have one floor.** The party enters it rather than descending, so a
     *   boss was never placed and a seal never closed. Those dungeons could not be finished.
     * - **1 in 7 relic dungeons has no chest on its bottom floor**, and the relic was only
     *   ever in a chest there.
     * - A save that lost its boss to the old stacking repair, or killed it before its death
     *   was recorded, had nothing left to kill and no way to finish.
     *
     * So this runs whenever the party is on a dungeon's bottom floor, however they got there,
     * once per floor per visit, and only while the place is unfinished:
     *
     * - **Slay or cleanse.** The boss lying dead here finishes it. A boss standing here is left
     *   alone. A boss never placed is placed now, on a cell nobody is standing on. A boss
     *   placed and since gone without its death being recorded finishes it too: there is
     *   nothing left to fight, and putting it back would be the respawn that was reported.
     * - **Seal.** Being here finishes it, as arriving by the stair always did.
     * - **Relic.** With a chest still unopened down here, the relic waits in it. With none,
     *   it is found lying among what is left, unless somebody is already carrying it.
     */
    const settledFloors = useRef<Set<string>>(new Set());
    useEffect(() => {
        const here = session?.currentLocation;
        if (!map || !session || !here || here.kind !== 'dungeon') return;
        if (settledFloors.current.has(map.id)) return;

        /*
         * Not while anybody on the floor is still unknown. A creature the stairway has just
         * placed can be on the map a render before its record is in `charactersById`, and
         * counting from that would read a boss as gone or a job's quarry as missing. Asked
         * again when the records arrive.
         */
        if (map.entities.some(one => !charactersById.has(one.characterId))) return;
        settledFloors.current.add(map.id);

        /* Everything this visit adds to the floor, committed once at the end. */
        const added: MapEntity[] = [];
        const difficulty = levelOnFloor(here, map) ?? templates.get(mapRoomTemplateId(map))?.difficulty ?? map.level + 1;
        const party = map.entities.find(one => one.faction === 'party');

        /*
         * The creatures a job sent the party here for.
         *
         * A job names its quarry from what this place can field, but the place draws its
         * monsters from whoever holds each part of it, so they may never turn up — and a kill
         * only counts here. So on any floor of the named place, if the party is short of what
         * the job still wants, the rest are put down on this floor. Once per job and floor
         * (`bossesPlaced` holds the key, as it does for bosses), so leaving and coming back does
         * not breed more.
         */
        (session.quests ?? []).forEach(quest => {
            const step = quest.status === 'active' ? currentStep(quest) : null;
            if (step?.kind !== 'defeat' || step.locationId !== here.id || !step.targetRaceId) return;

            const key = `quarry:${quest.id}:${map.id}`;
            if ((session.bossesPlaced ?? []).includes(key)) return;

            const race = monsterRoster().find(one => one.id === step.targetRaceId);
            if (!race) return;

            const living = session.mapInstances
                .filter(floor => floor.locationId === here.id)
                .flatMap(floor => floor.id === map.id ? map.entities : floor.entities)
                .filter(one => {
                    const who = charactersById.get(one.characterId);
                    return one.faction === 'hostile' && !one.incapacitated
                        && who?.race?.id === race.id && !isDowned(who);
                }).length;

            const short = step.required - step.progress - living;
            onBossPlaced?.(key);
            if (short <= 0) return;

            const placed = placeQuarry({
                instance: { ...map, entities: [...map.entities, ...added] },
                templates,
                race,
                count: short,
                difficulty,
                rng: createRng(session.seed).derive(key),
                from: party?.position ?? { x: 0, y: 0 }
            });
            placed.monsters.forEach(onCharacterChange);
            added.push(...placed.entities);
            if (placed.entities.length > 0) {
                append(entry(
                    `${race.name}: ${placed.entities.length === 1 ? 'one is' : `${placed.entities.length} are`} `
                    + `about on this floor — what ${quest.giver.name} sent you for.`,
                    'info'
                ));
            }
        });

        const commit = () => {
            if (added.length > 0) commitMap({ ...map, entities: [...map.entities, ...added] });
        };

        if (!isDeepestFloor(map, session.mapInstances)
            || (session.clearedLocationIds ?? []).includes(here.id)) {
            commit();
            return;
        }

        const goal = goalFor(here, monsterRoster());
        if (!goal) {
            commit();
            return;
        }

        const finish = (line: string) => {
            onLocationCleared?.(here.id);
            append(entry(line, 'success'));
        };

        if (goal.kind === 'seal') {
            finish(`${startingWith(here.name)} — the bottom, and the way is shut.`);
            commit();
            return;
        }

        if (goal.kind === 'relic') {
            const relic = relicItemFor(here, goal);
            const unopened = findPlacements(map, templates).some(marker =>
                marker.placement === 'treasure_chest' && !hasBeenResolved(map, marker.id));

            if (relic) {
                const members = map.entities
                    .filter(one => one.faction === 'party')
                    .map(one => charactersById.get(one.characterId))
                    .filter((who): who is Character => who !== undefined);
                const carried = members.some(who =>
                    who.inventory.items.some(held => held.itemId === relic.id));
                const finder = members.find(who => !isDowned(who));

                /*
                 * Found is not finished: *"Find it and come back up."* The place is finished when
                 * the party leaves it carrying this — see `useGameSession.leaveLocation`.
                 */
                /*
                 * And somebody guards it. It used to be handed over in the moment the party came in,
                 * so a dungeon of one floor was finished by turning around in its door. Whoever
                 * puts the guardian down has it (`freeRelic`); one who is dead or gone guards nothing.
                 */
                const title = guardianTitle(goal);
                const guards = title === null ? [] : map.entities.filter(one => charactersById.get(one.characterId)?.name === title);
                const key = bossKey(here.id, map.level);
                const placed = title !== null && !carried && guards.length === 0 && !(session.bossesPlaced ?? []).includes(key)
                    ? placeBoss({
                        location: { id: here.id, kind: here.kind },
                        goal: { ...goal, boss: goal.guardian },
                        instance: map,
                        siblings: session.mapInstances,
                        templates,
                        rng: createRng(session.seed).derive(`boss:${map.id}`),
                        difficulty,
                        alreadyPlaced: session.bossesPlaced,
                        occupied: [...map.entities, ...added].map(one => one.position)
                    })
                    : null;
                if (placed) {
                    onCharacterChange(placed.monster);
                    onBossPlaced?.(placed.key);
                    added.push(placed.entity);
                    append(entry(`What you came for is down here, and it is guarded: ${placed.monster.name}.`, 'danger'));
                }
                const guarded = placed !== null || guards.some(one =>
                    !one.incapacitated && !isDowned(charactersById.get(one.characterId)!));

                /* In a chest it waits for whoever opens that, or puts the guardian down: past them unseen is a way too. */
                if (!carried && finder && !guarded && !unopened) {
                    onItemMinted?.(relic);
                    onCharacterChange(addToInventory(finder, relic.id, 1));
                    onInventoryChanged?.();
                    announceGains(gainsOf([relic]));
                    append(entry(
                        `Among what is left down here: ${relic.name}. Now to carry it out of ${here.name}.`,
                        'success'));
                }
            }
            commit();
            return;
        }

        /* Slay or cleanse: a boss. */
        const title = bossTitle(goal);
        const bosses = map.entities.filter(one =>
            charactersById.get(one.characterId)?.name === title);
        const fallen = bosses.some(one =>
            one.incapacitated === true || isDowned(charactersById.get(one.characterId)!));

        if (fallen) {
            finish(`${title} is dead. ${startingWith(here.name)} is finished.`);
        } else if (bosses.length === 0) {
            const key = bossKey(here.id, map.level);
            if ((session.bossesPlaced ?? []).includes(key)) {
                finish(`Nothing of ${title} is left down here. ${startingWith(here.name)} is finished.`);
            } else {
                const boss = placeBoss({
                    location: { id: here.id, kind: here.kind },
                    goal,
                    instance: map,
                    siblings: session.mapInstances,
                    templates,
                    rng: createRng(session.seed).derive(`boss:${map.id}`),
                    difficulty,
                    alreadyPlaced: session.bossesPlaced,
                    occupied: [...map.entities, ...added].map(one => one.position)
                });
                if (boss) {
                    onCharacterChange(boss.monster);
                    onBossPlaced?.(boss.key);
                    added.push(boss.entity);
                    append(entry(`${boss.monster.name} is down here. This is the bottom.`, 'danger'));
                }
            }
        }
        commit();
    }, [map, session, templates, charactersById, commitMap, append, onLocationCleared,
        onBossPlaced, onCharacterChange, onItemMinted, onInventoryChanged]);

    /**
     * Move everyone a cast pushed or pulled, one cell at a time.
     *
     * Each step is re-resolved through `resolveShove` against the **current** map, which is
     * what makes a multi-cell push honest: it stops against a wall or another body instead
     * of teleporting through, and it stops *on* the first hazard it reaches rather than
     * skimming over it. A push of three into a corridor one cell wide moves one cell.
     *
     * Hazard damage is applied where it lands, by the same `HAZARD_DAMAGE` the Shove action
     * uses — there is one answer to "what does standing on spikes cost".
     */
    const updatedPositions = useCallback((
        start: MapInstance,
        startGrid: ReturnType<typeof buildMapGrid>,
        from: Position,
        outcomes: CastResult['outcomes'],
        people: Map<string, Character>,
        log: PlayLogEntry[]
    ): MapInstance => {
        let current = start;
        let working = startGrid;

        outcomes.forEach(outcome => {
            if (!outcome.shift) return;

            const who = people.get(outcome.targetId);
            if (!who) return;

            for (let step = 0; step < outcome.shift.cells; step++) {
                const entity = current.entities.find(e => e.characterId === outcome.targetId);
                if (!entity || entity.incapacitated) break;

                /*
                 * A pull is a push from the far side.
                 *
                 * `resolveShove` moves a target *away* from a point, so dragging somebody
                 * in is the same call with the origin mirrored through them. One function,
                 * both directions, and no second idea of what blocks a move.
                 */
                const origin = outcome.shift.away
                    ? from
                    : {
                        x: entity.position.x + (entity.position.x - from.x),
                        y: entity.position.y + (entity.position.y - from.y)
                    };

                const push = resolveShove({
                    grid: working,
                    from: origin,
                    target: entity,
                    targetName: who.name
                });

                if (!push.moved) break;

                current = {
                    ...current,
                    entities: current.entities.map(e => (e.id === entity.id
                        ? { ...e, position: push.destination }
                        : e))
                };
                working = buildMapGrid(current, templates);

                if (push.ontoHazard) {
                    who.currentHealth = Math.max(0, who.currentHealth - push.damage);
                    onCharacterChange(who);
                    log.push(entry(push.description, 'danger'));
                    break;
                }
            }
        });

        return current;
    }, [templates, onCharacterChange]);

    /**
     * Take up a turn: burn, bleed, thaw.
     *
     * Conditions advance at the **start** of the afflicted character’s own turn, which is the
     * only arrangement where "2 rounds" of burning burns twice. Ticking at the end would count
     * a round down past the last tick, so a two-round burn would burn once — a discrepancy
     * nobody could see and everybody would feel.
     *
     * Called wherever a new combatant comes up rather than inside `endTurn`, deliberately.
     * `endTurn` is a pure function over turn order in `game-map`, and a tick damages a
     * character, writes to the log and can end a fight. Giving it those powers would mean
     * `TurnManager` importing the magic feature to advance an index.
     */
    const takeUpTurn = useCallback((state: TurnState): {
        state: TurnState;
        entries: PlayLogEntry[];
        impacts: Record<string, ImpactKind>;
    } => {
        const combatant = activeCombatant(state);
        const character = combatant ? charactersById.get(combatant.characterId) : undefined;
        if (!combatant || !character) return { state, entries: [], impacts: {} };

        /*
         * It closes.
         *
         * `Regeneration`, and the reason a troll is a different problem from an ogre with
         * the same numbers: damage that is not followed up does not stay done. Here
         * rather than in `tickConditions` because it is not a condition — it is what the
         * creature *is*, and a creature under no conditions at all still heals.
         *
         * Fire and acid stop it, which is the oldest answer in the genre and a good one
         * by the charter’s lights: it is a *solution* rather than a requirement. A party
         * with no fire still wins by hitting harder than it heals — two points a turn is
         * deliberately small — and a party with fire gets to feel clever.
         */
        const traits = traitsOf(character);
        const stopped = activeConditions(character)
            .some(one => one.id === 'burning' || one.id === 'corroded');

        const regained = traits.regenerates > 0 && !stopped && character.currentHealth > 0
            ? Math.min(traits.regenerates, character.maxHealth - character.currentHealth)
            : 0;

        if (regained > 0) character.currentHealth += regained;

        const mending: PlayLogEntry[] = regained > 0
            ? [entry(`${character.name}’s wounds close — ${regained} back.`, 'info')]
            : [];

        if (activeConditions(character).length === 0) {
            if (regained > 0) onCharacterChange(character);
            return { state, entries: mending, impacts: {} };
        }

        const report = tickConditions(character);
        onCharacterChange(character);

        const entries = [...mending, ...report.entries.map(line => entry(
            line, report.damage > 0 ? 'combat' : 'info'
        ))];

        const impacts: Record<string, ImpactKind> = report.damage > 0
            ? { [combatant.entityId]: 'hit' }
            : {};

        /*
         * Held is spent, not skipped.
         *
         * Zeroing the movement and the action leaves the turn in the order — the player still
         * presses End turn, and still sees whose turn it was. Silently jumping past somebody
         * would read as the game losing track of them, and the charter’s clarity rule bites
         * hardest when the thing being hidden is *why you cannot act*.
         */
        const held = report.prevented
            ? { ...state, movementRemaining: 0, actionAvailable: false }
            : state;

        if (report.prevented) {
            entries.push(entry(`${character.name} cannot act this turn.`, 'danger'));
        }

        return { state: held, entries, impacts };
    }, [charactersById, onCharacterChange]);

    /**
     * Whatever must not run from a fight: the floor's boss, and a quarter's captain. Running
     * off the map would take the quest, or the quarter, with it — see `Reactions.shouldFlee`.
     */
    const holdsGround = useCallback((who: Character): boolean => {
        if (session?.captains?.[who.id]) return true;
        const here = session?.currentLocation;
        if (here?.kind !== 'dungeon') return false;
        const goal = goalFor(here, monsterRoster());
        return goal !== null && goal !== undefined && (bossTitle(goal) === who.name || guardianTitle(goal) === who.name);
    }, [session?.captains, session?.currentLocation]);

    /** The guardian of a relic is down: what it guarded is the party's, to be carried out. Says so, if that is who it was. */
    const freeRelic = useCallback((who: Character): PlayLogEntry[] => {
        const here = session?.currentLocation;
        const goal = here?.kind === 'dungeon' ? goalFor(here, monsterRoster()) : null;
        const relic = here && goal && guardianTitle(goal) === who.name ? relicItemFor(here, goal) : null;
        const members = (map?.entities ?? []).filter(one => one.faction === 'party' && !isDefender(one.id))
            .flatMap(one => charactersById.get(one.characterId) ?? []);
        const finder = members.find(one => !isDowned(one)) ?? members[0];
        if (!here || !relic || !finder || carriesRelic(members, relic)) return [];
        onItemMinted?.(relic);
        /* In place: the spoils of the same blow are shared out next, from these same people. */
        finder.inventory = addToInventory(finder, relic.id, 1).inventory;
        onCharacterChange(finder);
        onInventoryChanged?.();
        announceGains(gainsOf([relic]));
        return [entry(`${who.name} guarded it: ${relic.name}. ${finder.name} takes it. Now to carry it out of ${here.name}.`, 'success')];
    }, [session?.currentLocation, map, charactersById, onItemMinted, onCharacterChange, onInventoryChanged]);

    /*
     * An enemy put down out of the party's own turn — by a blow for walking away, or a readied
     * one. Counted as any other kill: the experience, and the quarter or the floor if it was
     * what held them.
     */
    const creditDefeat = useCallback((who: Character): PlayLogEntry[] => {
        const said: PlayLogEntry[] = [];
        onEnemyDefeated?.({ raceId: who.race?.id, locationId: session?.currentLocationId, id: who.id });
        const quarter = session?.captains?.[who.id];
        if (quarter) {
            onQuarterCleared?.(quarter);
            said.push(entry('Their quarter of this floor is yours.', 'success'));
        }
        const here = session?.currentLocation;
        if (here?.kind === 'dungeon') {
            const goal = goalFor(here, monsterRoster());
            if (goal && bossTitle(goal) === who.name) {
                onLocationCleared?.(here.id);
                said.push(entry(`${startingWith(here.name)} is finished. ${goal.title} — done.`, 'success'));
            }
        }
        said.push(...freeRelic(who));
        return said;
    }, [onEnemyDefeated, onQuarterCleared, onLocationCleared, freeRelic, session?.captains,
        session?.currentLocation, session?.currentLocationId]);

    /**
     * What a kill brings whoever struck it: loot, coin and experience — see `utils/Spoils.ts`.
     * Hands back what to say of it.
     */
    const takeSpoils = useCallback((key: string, fallen: Character, victor: Character, worth = 1): PlayLogEntry[] => {
        const beside = (map?.entities ?? []).filter(one => one.faction === 'party' && !isDefender(one.id))
            .flatMap(one => charactersById.get(one.characterId) ?? []);
        const spoils = spoilsOf({ seed: session?.seed ?? 0, key, fallen, victor, beside, items, worth });
        spoils.made.forEach(item => onItemMinted?.(item));
        [spoils.victor, ...spoils.beside].forEach(onCharacterChange);
        if (spoils.packed) onInventoryChanged?.();
        if (spoils.copper > 0) onCoinFound?.(spoils.copper);
        /* Over the one who fell, by the id they have on the map: the same as their key. */
        announceGains(spoils.gains, { over: key });
        return spoils.lines.map(line => entry(line, 'success'));
    }, [session?.seed, map, charactersById, items, onCharacterChange, onInventoryChanged, onCoinFound, onItemMinted]);

    /**
     * Run hostile turns until it is a party member's turn again, or the fight ends.
     *
     * Hostiles resolve synchronously rather than on a timer: the log tells the player what
     * happened, and an artificial delay would only add watching time, which the charter's
     * 90/10 decision-to-watching ratio argues against.
     */
    const runHostileTurns = useCallback((
        startState: TurnState,
        startMap: MapInstance
    ): {
        state: TurnState;
        map: MapInstance;
        entries: PlayLogEntry[];
        impacts: Record<string, ImpactKind>;
        /** Cells a shot passed through this round, keyed by position. */
        tracers: Record<string, string>;
        /** The side step by step, for the view to play back — see `HostileFrame`. */
        frames: HostileFrame[];
    } => {
        let state = startState;
        let current = startMap;
        const entries: PlayLogEntry[] = [];
        /* This creature's marks, moved into the totals as each of its frames is taken. */
        const struck: Record<string, ImpactKind> = {};
        const flights: Record<string, string> = {};
        const allStruck: Record<string, ImpactKind> = {};
        const allFlights: Record<string, string> = {};
        /* And what each did, for its figure: see `HostileFrame.actions`. */
        const doing: Record<string, 'melee' | 'cast'> = {};
        const frames: HostileFrame[] = [];
        const snap = (actorId?: string) => {
            const last = frames[frames.length - 1];
            if (last && last.map === current && last.said === entries.length
                && Object.keys(struck).length === 0 && Object.keys(flights).length === 0
                && Object.keys(doing).length === 0) return;
            frames.push({
                map: current,
                said: entries.length,
                impacts: { ...struck },
                tracers: { ...flights },
                health: Object.fromEntries(current.entities.map(one =>
                    [one.characterId, charactersById.get(one.characterId)?.currentHealth ?? 0])),
                actorId,
                actions: Object.keys(doing).length > 0 ? { ...doing } : undefined
            });
            Object.keys(doing).forEach(key => { delete doing[key]; });
            Object.assign(allStruck, struck);
            Object.assign(allFlights, flights);
            Object.keys(struck).forEach(key => { delete struck[key]; });
            Object.keys(flights).forEach(key => { delete flights[key]; });
        };
        /* How it stood before anything moved. */
        snap();
        let lastActor: string | undefined;

        // Bounded so a pathological state can never hang the UI.
        for (let guard = 0; guard < 50; guard++) {
            /* Whatever the last creature did, as one frame; a move and a blow are two. */
            if (lastActor) snap(lastActor);
            const combatant = activeCombatant(state);
            lastActor = combatant?.entityId;
            if (!combatant || combatant.faction === 'party') break;
            if (getEncounterOutcome(state, charactersById).over) break;

            /*
             * Whatever is on it burns first.
             *
             * Before it decides anything, so a creature that burns to death does not get a
             * swing on the way down — and so a held one is held rather than merely slowed.
             */
            const opened = takeUpTurn(state);
            state = opened.state;
            entries.push(...opened.entries);
            Object.assign(struck, opened.impacts);

            const self = current.entities.find(e => e.id === combatant.entityId);
            const selfCharacter = self ? charactersById.get(self.characterId) : undefined;
            if (!self || !selfCharacter || selfCharacter.currentHealth <= 0) {
                current = {
                    ...current,
                    entities: current.entities.map(e => (e.id === combatant.entityId
                        ? { ...e, incapacitated: true }
                        : e))
                };
                state = endTurn(state, charactersById, items);
                continue;
            }

            /* Held: the turn passes without a decision — still in plain sight, if it is. */
            if (!state.actionAvailable && state.movementRemaining <= 0) {
                const heldGrid = buildMapGrid(current, templates);
                if (inSight(current, heldGrid, charactersById, items)
                    .has(`${self.position.x},${self.position.y}`)) {
                    state = engaged(state);
                }
                state = endTurn(state, charactersById, items);
                continue;
            }

            const hostileGrid = buildMapGrid(current, templates);

            /*
             * A monster that cannot see anyone holds its ground.
             *
             * Without this every hostile on the level walks toward the party the moment a
             * fight starts anywhere on it, which turns a dungeon into one large arena and
             * makes each round wait on creatures crossing empty rooms.
             *
             * **Except on an ambush's battlefield**, where they were waiting for the party and
             * know where it is. The ambush effect below puts every hostile in the fight from
             * the start, and this then sat each one down again if it could not see anybody:
             * a goblin sapper behind two boulders passed twelve rounds in a playtest, and the
             * fight could not end until the player walked round to it. Measured over 300
             * generated ambushes a biome, no hostile could see the party at the start in 28%
             * of mountain ambushes, 26% in forest and 22% in swamp. A wilderness map is only
             * ever an encounter, so the tag is the test.
             */
            const ambushGround = templates.get(current.rooms[0]?.roomTemplateId ?? '')
                ?.tags?.includes('wilderness') === true;
            /* Who is looking and who is being looked at both matter now — `Stealth.ts`. */
            const sees = ambushGround || isAwareOfParty(
                self, current.entities, hostileGrid, undefined,
                { charactersById, items, careful, cover: hostileGrid }
            );

            /*
             * Somebody on either side has sight of the other: the fight is still a fight.
             * Either way round counts — a party shooting at something that cannot see them is
             * not a fight that has gone quiet. See `TurnManager.lostInterest`.
             */
            /*
             * Being sensed through rock is not, on its own, a fight going on: a bat swarm that
             * hears the party through a wall and has no way to them waits for ever, and the
             * 2026-10-11 playtest sat four rounds beside two of them. So the party seeing it
             * counts here, and a hostile that knows where they are counts only once it does
             * something about it (below).
             */
            const partyMembers = current.entities.filter(one =>
                one.faction === 'party' && !one.incapacitated);
            const seenBefore = inSight(current, hostileGrid, charactersById, items)
                .has(`${self.position.x},${self.position.y}`);
            if (seenBefore) state = engaged(state);

            /*
             * Something stepping out of the dark is said, not just drawn — `docs/Combat-Experience.md`,
             * 5c. A token appearing at the edge of the light is easy to miss, and what it is
             * matters more than where.
             */
            const comesIntoView = (to: Position) => {
                if (seenBefore) return;
                const after = buildMapGrid(current, templates);
                if (inSight(current, after, charactersById, items).has(`${to.x},${to.y}`)) {
                    entries.push(entry(`${selfCharacter.name} comes into view.`, 'danger'));
                }
            };

            /*
             * Every step a hostile takes, taken past the party: a blow from whoever it walks
             * away from, and from whoever was waiting for it (`utils/Reactions.ts`).
             */
            const walkAlong = (path: Position[]): { landed: Position; downed: boolean } => {
                const walk = reactToWalk({
                    mover: self, path, entities: current.entities, charactersById, items,
                    grid: hostileGrid, reacted: state.reacted, readied: state.readied
                });
                const landed = walk.walked > 0 ? path[walk.walked - 1] : self.position;
                current = {
                    ...current,
                    entities: current.entities.map(e => (e.id === self.id
                        ? { ...e, position: landed, incapacitated: walk.downed ? true : e.incapacitated }
                        : e))
                };
                state = { ...spendMovement(state, pathCost(hostileGrid, path.slice(0, walk.walked))), reacted: walk.reacted, readied: walk.readied };
                walk.lines.forEach(line => entries.push(entry(line.text, line.tone)));
                Object.assign(struck, walk.struck);
                if (walk.reactors.length > 0) onCharacterChange(selfCharacter);
                if (walk.downed) entries.push(...creditDefeat(selfCharacter));
                else comesIntoView(landed);
                return { landed, downed: walk.downed };
            };

            /*
             * A side losing badly breaks — `docs/Combat-Experience.md`, 7e. Hurt, with half its
             * friends down or none left, a creature runs from the nearest of the party and does
             * nothing else; cornered, it fights. See `Reactions.shouldFlee`.
             */
            if (!(state.fleeing ?? []).includes(self.id)
                /*
                 * Its side is who is in this fight — not every body on the floor, which made a
                 * rat that came alone break because forty others lay dead in other rooms.
                 */
                && shouldFlee(self, current.entities.filter(one =>
                    state.order.some(c => c.entityId === one.id)), charactersById, holdsGround)) {
                state = { ...state, fleeing: [...(state.fleeing ?? []), self.id] };
                entries.push(entry(`${selfCharacter.name} breaks and runs!`, 'success'));
            }
            if ((state.fleeing ?? []).includes(self.id)) {
                const threat = partyMembers.reduce<MapEntity | null>((best, one) =>
                    best === null || stride(one.position, self.position) < stride(best.position, self.position)
                        ? one : best, null);
                const away: Position[] = [];
                let at = self.position;
                for (let step = 0; threat && step < state.movementRemaining; step++) {
                    const next = retreatCell(hostileGrid, { ...self, position: at }, threat.position);
                    if (!next || away.some(cell => cell.x === next.x && cell.y === next.y)) break;
                    away.push(next);
                    at = next;
                }
                if (away.length > 0) {
                    walkAlong(away);
                    state = endTurn(state, charactersById, items);
                    continue;
                }
            }

            /*
             * A raider on the march (`bases/utils/RaiderObjectives.ts`): unless somebody it can see
             * is close enough to turn on, it makes for the base's core, walking what it can and
             * striking what stands in the way. Raiders left over from a raid have no siege: idle.
             */
            const raid = siegeRef.current;
            const turnsOn = sees && partyMembers.some(one => stride(one.position, self.position) <= RAIDER_TURN_RANGE);
            if (raid && raid.marching && raid.raiders.includes(self.characterId) && !turnsOn) {
                state = engaged(state);
                const march = marchPlan({
                    grid: hostileGrid, from: self.position, core: raid.core,
                    budget: state.movementRemaining, selfId: self.id, breakable: raid.breakable
                });
                /* Up to the first armed trap on the way, if any (`bases/utils/Traps.ts`). */
                const trapIndex = march.path.findIndex(cell => raid.trapAt(cell));
                const walkPath = trapIndex >= 0 ? march.path.slice(0, trapIndex + 1) : march.path;
                let standing = self.position;
                let caught = false;
                if (walkPath.length > 0) {
                    const walked = walkAlong(walkPath);
                    if (walked.downed) {
                        state = endTurn(state, charactersById, items);
                        continue;
                    }
                    standing = walked.landed;
                    const trapCell = trapIndex >= 0 ? walkPath[walkPath.length - 1] : null;
                    const sprung = trapCell && standing.x === trapCell.x && standing.y === trapCell.y ? raid.spring(trapCell) : null;
                    if (sprung) {
                        if (sprung.damage > 0) {
                            selfCharacter.currentHealth = Math.max(0, selfCharacter.currentHealth - sprung.damage);
                            onCharacterChange(selfCharacter);
                        }
                        entries.push(entry(sprung.holds
                            ? `${selfCharacter.name} is caught in ${withArticle(sprung.name.toLowerCase())}!`
                            : `${selfCharacter.name} falls into ${withArticle(sprung.name.toLowerCase())} for ${sprung.damage} damage!`, 'success'));
                        if (selfCharacter.currentHealth <= 0) {
                            current = { ...current, entities: current.entities.map(e => (e.id === self.id ? { ...e, incapacitated: true } : e)) };
                            entries.push(...creditDefeat(selfCharacter));
                            state = endTurn(state, charactersById, items);
                            continue;
                        }
                        caught = sprung.holds;
                    }
                }
                const target = march.strike;
                if (target && !caught && state.actionAvailable && stride(standing, target) <= 1) {
                    const blow = raid.strike(target);
                    if (blow) {
                        state = spendAction(state);
                        if (blow.broke) {
                            const opened = blow.cells.map(cell => `${cell.x},${cell.y}`);
                            current = { ...current, breached: [...new Set([...(current.breached ?? []), ...opened])] };
                            entries.push(entry(`${selfCharacter.name} breaks the ${blow.name.toLowerCase()}!`, 'danger'));
                        } else {
                            entries.push(entry(`${selfCharacter.name} strikes the ${blow.name.toLowerCase()}.`, 'danger'));
                        }
                    }
                }
                state = endTurn(state, charactersById, items);
                continue;
            }

            if (sees) {
                /* Where the nearest of them is, for when it loses sight of them. */
                const nearest = partyMembers.reduce<MapEntity | null>((best, one) =>
                    best === null
                        || Math.max(Math.abs(one.position.x - self.position.x), Math.abs(one.position.y - self.position.y))
                        < Math.max(Math.abs(best.position.x - self.position.x), Math.abs(best.position.y - self.position.y))
                        ? one : best, null);
                if (nearest) {
                    state = { ...state, lastSeen: { ...(state.lastSeen ?? {}), [self.id]: nearest.position } };
                }
            } else {
                /*
                 * Lost them: go to where they were last seen, and stop there.
                 *
                 * It used to hold its ground whatever, which is right for something that never
                 * noticed the party and wrong for something that had and then lost sight of it
                 * round a corner — that stood still for the rest of the fight.
                 */
                const trail = state.lastSeen?.[self.id];
                const path = trail && state.movementRemaining > 0
                    ? approachCell(hostileGrid, self, trail, state.movementRemaining)
                    : null;
                const forget = (from: TurnState): TurnState => {
                    if (!from.lastSeen?.[self.id]) return from;
                    const { [self.id]: _gone, ...rest } = from.lastSeen;
                    void _gone;
                    return { ...from, lastSeen: rest };
                };

                if (!trail || !path || path.length === 0) {
                    state = endTurn(forget(state), charactersById, items);
                    continue;
                }

                const { landed: destination, downed } = walkAlong(path);
                if (downed) {
                    state = endTurn(state, charactersById, items);
                    continue;
                }
                const arrived = Math.max(
                    Math.abs(destination.x - trail.x), Math.abs(destination.y - trail.y)) <= 1;
                state = endTurn(arrived ? forget(state) : state, charactersById, items);
                continue;
            }

            const action = decideHostileAction({
                self,
                entities: current.entities,
                charactersById,
                grid: hostileGrid,
                movementBudget: state.movementRemaining,
                actionAvailable: state.actionAvailable,
                // So a creature knows whether it is holding a bow or a club.
                items,
                // And whether the floor between it and you is on fire.
                instance: current,
                // Once a fight, which is a fact about the fight rather than the creature.
                hasSummoned: hasSummoned(state, self.id),
                // And whether it withdrew last turn: it does not fade twice running.
                fadedLastTurn: (state.faded ?? []).includes(self.id)
            });

            /* Remember a fade for its next turn, and forget it after a turn without one. */
            const fadedNow = action.type === 'move' && action.withdrawing === true;
            if (fadedNow || (state.faded ?? []).includes(self.id)) {
                state = { ...state, faded: [...(state.faded ?? []).filter(id => id !== self.id), ...(fadedNow ? [self.id] : [])] };
            }

            /* It knows where they are and is doing something about it: still a fight. */
            if (action.type !== 'wait') state = engaged(state);

            /*
             * Something else arrives, and acts last.
             *
             * Four abilities in the roster have meant this since they were written and
             * nothing in the game could add an entity to a map after it was generated.
             * Where a new arrival goes in a fixed turn order was the interesting half:
             * **the end of the round**, because a summon that acted immediately would
             * be a free extra turn for the price of an action.
             */
            if (action.type === 'summon') {
                const calls = traitsOf(selfCharacter).summons;

                const called = calls
                    ? summonBeside({
                        instance: current,
                        grid: hostileGrid,
                        summoner: self,
                        summoning: calls,
                        level: selfCharacter.level ?? 1,
                        summonerRace: selfCharacter.race,
                        rng: createRng(session?.seed ?? 0)
                            .derive(`summon:${current.id}:${self.id}:${state.round}`)
                    })
                    : null;

                /* Recorded whether or not anything came: it has spent its call. */
                state = recordSummon(state, self.id);

                if (called && called.arrivals.length > 0) {
                    called.arrivals.forEach(one => onCharacterChange(one));
                    current = called.instance;
                    state = joinEncounter(state, called.entities, charactersById);

                    entries.push(entry(
                        `${selfCharacter.name} calls, and ${called.lines.join(' ')}`,
                        'danger'
                    ));
                } else {
                    entries.push(entry(
                        `${selfCharacter.name} calls, and nothing comes.`,
                        'info'
                    ));
                }

                state = endTurn(spendAction(state), charactersById, items);
                continue;
            }

            if (action.type === 'attack') {
                const targetEntity = current.entities.find(e => e.id === action.targetEntityId);
                const target = targetEntity ? charactersById.get(targetEntity.characterId) : undefined;
                if (target && targetEntity) {
                    const result = resolveAttack({
                        attacker: selfCharacter,
                        defender: target,
                        items,
                        alliesEngaged: engagedWith(
                            current.entities, targetEntity.position, self.faction, self.id
                        ),
                        /*
                         * And the roster belongs to both sides, as it does two lines
                         * below for the riposte. A rule the party can use to surround a
                         * troll is a rule two wolves can use to surround the healer, and
                         * the second is what makes the first worth respecting.
                         */
                        flanked: flankedFrom(
                            current.entities, self.position, targetEntity.position,
                            self.faction, self.id
                        ),
                        movedCells: state.movedThisTurn ?? 0,
                        /* A shot is Dexterity and `ranged_weapons` — see `attackSkillOf`. */
                        distance: stride(self.position, targetEntity.position),
                        braced: (state.braced ?? []).includes(targetEntity.id),
                        /* A Militia member defending the base (`bases/utils/Defenders.militiaArmour`). */
                        extraArmour: siegeRef.current?.armour(targetEntity.characterId) ?? 0
                    });
                    entries.push(entry(result.description, result.hit ? 'danger' : 'info'));
                    traitLines(result, 'danger', target.name).forEach(line => entries.push(line));

                    /*
                     * A party member who parries answers a monster exactly as a monster
                     * answers them. The roster belongs to both sides.
                     */
                    if (result.riposte && !result.hit
                        && stride(self.position, targetEntity.position) <= 1) {
                        const answer = resolveAttack({
                            attacker: target, defender: selfCharacter, items
                        });
                        entries.push(entry(`${target.name} answers — ${answer.description}.`, 'success'));
                        onCharacterChange(selfCharacter);
                        /* An answer that puts it down is a kill like any other. */
                        if (answer.defenderDowned) {
                            entries.push(entry(`${selfCharacter.name} is down.`, 'success'));
                            entries.push(...creditDefeat(selfCharacter));
                            current = {
                                ...current,
                                entities: current.entities.map(e =>
                                    e.id === self.id ? { ...e, incapacitated: true } : e)
                            };
                        }
                    }

                    /*
                     * And whatever swings more than once, swings again.
                     *
                     * Straight after the first blow rather than later in the turn, so a
                     * hydra reads as *a hydra* — several heads arriving at once — rather
                     * than as a creature that gets an extra go at some unrelated moment.
                     * Capped at one by `TRAIT_LIMITS.EXTRA_ATTACKS`.
                     */
                    const again = traitsOf(selfCharacter).extraAttacks;
                    for (let swing = 0; swing < again && target.currentHealth > 0; swing += 1) {
                        const extra = resolveAttack({
                            attacker: selfCharacter, defender: target, items,
                            distance: stride(self.position, targetEntity.position)
                        });
                        entries.push(entry(`And again — ${extra.description}.`, extra.hit ? 'danger' : 'info'));
                        traitLines(extra, 'danger', target.name).forEach(line => entries.push(line));
                    }
                    if (result.defenderDowned) {
                        entries.push(entry(`${target.name} is down!`, 'danger'));

                        const burst = resolveDeathBurst(
                            targetEntity, target, current.entities, charactersById, items
                        );
                        if (burst.entries.length > 0) {
                            entries.push(...burst.entries);
                            Object.assign(struck, burst.struck);
                            current.entities.forEach(e => {
                                const hurt = charactersById.get(e.characterId);
                                if (hurt) onCharacterChange(hurt);
                            });
                        }
                    }

                    // A blow the player did not order still needs to be seen landing.
                    struck[self.id] = 'strike';
                    doing[self.id] = 'melee';
                    struck[targetEntity.id] = result.hit ? 'hit' : 'miss';

                    /*
                     * And a shot the player did not order needs it more, not less.
                     *
                     * A melee blow is self-explanatory: the thing next to you hit you. An
                     * arrow out of the dark is the one event in a fight that is genuinely
                     * unreadable without being drawn — damage arrives and nothing on screen
                     * says where it came from. The tracer is the whole answer to "what hit me".
                     */
                    if (action.ranged) {
                        Object.assign(flights, tracerFor(self.position, targetEntity.position));
                    }

                    onCharacterChange(target);
                    current = {
                        ...current,
                        entities: current.entities.map(e =>
                            e.id === targetEntity.id ? { ...e, incapacitated: isDowned(target) } : e)
                    };
                }
                state = spendAction(state);
            } else if (action.type === 'cast') {
                /*
                 * A monster casting is the party’s cast run backwards, and it goes through
                 * the **same** `cellsCovered` and `castSpell` rather than a second
                 * resolution path. That is not tidiness: a shaman whose fireball covered
                 * different cells than the party’s would be an unfair fight that nobody
                 * could point at, and the asymmetry would live in whichever copy was
                 * changed second.
                 */
                const spell = spellById(action.spellId);

                /*
                 * From its edge nearest the aim, for something four cells big — the cell
                 * `gargantuanAction` chose the spell from. Its corner would breathe a cone out
                 * of the wrong side of it. One cell for everybody else, as ever.
                 */
                const castFrom = spanOf(self) > 1 ? nearestCellOf(self, action.targetPosition) : self.position;

                if (spell) {
                    const covered = cellsCovered(
                        spell.shape, castFrom, action.targetPosition, hostileGrid
                    );

                    const caught = distinctEntities(covered
                        .map(cell => hostileGrid.entityAt(cell))
                        .filter((entity): entity is MapEntity =>
                            entity !== null && !entity.incapacitated));

                    const targets: CastTarget[] = caught
                        .map((entity): CastTarget | null => {
                            const who = charactersById.get(entity.characterId);
                            return who
                                ? {
                                    character: who,
                                    friendly: entity.faction === self.faction,
                                    self: entity.id === self.id
                                }
                                : null;
                        })
                        .filter((target): target is CastTarget => target !== null);

                    const result = castSpell({
                        caster: selfCharacter, spell, targets, items
                    });

                    if (result.ok) {
                        result.entries.forEach(line => entries.push(entry(line, 'danger')));

                        /* Focus is spent by the caller, here as for the party. */
                        selfCharacter.focus = focusOf(selfCharacter) - result.focusSpent;
                        onCharacterChange(selfCharacter);

                        struck[self.id] = 'strike';
                        doing[self.id] = 'cast';
                        caught.forEach(entity => {
                            const hit = result.outcomes.some(outcome =>
                                outcome.targetId === entity.characterId
                                && (outcome.damage > 0 || outcome.healed > 0 || outcome.applied));
                            struck[entity.id] = hit ? 'hit' : 'miss';
                        });

                        /*
                         * The same marks the party’s casts draw, which is the whole point of
                         * a monster having spells: a fireball out of the dark has to be
                         * readable, and it is the one event in a fight with nothing else to
                         * look at.
                         */
                        Object.assign(flights, isRangedSpell(spell)
                            ? tracerFor(castFrom, action.targetPosition)
                            : {});

                        targets.forEach(({ character }) => onCharacterChange(character));

                        const downedIds = new Set(targets
                            .filter(({ character }) => isDowned(character))
                            .map(({ character }) => character.id));
                        const touchedIds = new Set(targets.map(({ character }) => character.id));

                        current = {
                            ...current,
                            entities: current.entities.map(e => (touchedIds.has(e.characterId)
                                ? { ...e, incapacitated: downedIds.has(e.characterId) }
                                : e))
                        };
                    }
                }

                state = spendAction(state);
            } else if (action.type === 'move') {
                const { downed } = walkAlong(action.path);
                if (downed) {
                    state = endTurn(state, charactersById, items);
                    continue;
                }
                // Moving may bring the target into reach, so loop again before ending the
                // turn rather than assuming a move consumes the whole turn.
                if (state.actionAvailable) continue;
            }

            state = endTurn(state, charactersById, items);
        }

        snap(lastActor);
        return { state, map: current, entries, impacts: allStruck, tracers: allFlights, frames };
    }, [charactersById, items, templates, onCharacterChange, takeUpTurn, careful, holdsGround, creditDefeat,
        session?.seed]);

    /**
     * The party's side begins: everybody on it feels what is on them, all at once.
     *
     * The sides take their turns whole (`TurnManager`), and the player chooses who acts, so a
     * poison ticking only when its victim was chosen would be a poison you could dodge by never
     * choosing them. Each party member's conditions tick here, in order, and what each has left
     * is set aside (`held`) for when they are chosen; the first who can act is up.
     *
     * Not when the side was already the party's before (`from`), which is the opening of a
     * fight the party leads: nothing has had a turn yet, so nothing ticks.
     */
    const openPartySide = useCallback((
        state: TurnState,
        instance: MapInstance,
        from?: TurnState
    ): { state: TurnState; map: MapInstance; entries: PlayLogEntry[]; impacts: Record<string, ImpactKind> } => {
        const up = activeCombatant(state);
        if (!up || up.faction !== 'party' || (from && activeCombatant(from)?.faction === 'party')) {
            return { state, map: instance, entries: [], impacts: {} };
        }

        /* A guard held and a blow held both last until the side comes round — 7b, 7c. */
        let working: TurnState = { ...state, braced: [], readied: [] };
        let current = instance;
        const entries: PlayLogEntry[] = [];
        const impacts: Record<string, ImpactKind> = {};
        const held: Record<string, HeldTurn> = {};

        state.order.forEach((combatant, index) => {
            if (combatant.faction !== 'party') return;
            const who = charactersById.get(combatant.characterId);
            if (!who || isDowned(who)) return;

            const opened = takeUpTurn({
                ...working,
                activeIndex: index,
                movementRemaining: getMovementBudget(who, items),
                actionAvailable: !(working.spentActions ?? []).includes(combatant.entityId),
                movedThisTurn: 0
            });
            entries.push(...opened.entries);
            Object.assign(impacts, opened.impacts);
            working = opened.state;

            /* Put down by what they felt: down on the map, and nothing left to do. */
            if (isDowned(who)) {
                current = {
                    ...current,
                    entities: current.entities.map(e =>
                        e.id === combatant.entityId ? { ...e, incapacitated: true } : e)
                };
                working = { ...working, movementRemaining: 0, actionAvailable: false };
            }

            held[combatant.entityId] = {
                movementRemaining: working.movementRemaining,
                actionAvailable: working.actionAvailable,
                movedThisTurn: 0
            };
        });

        /* The first standing in the party's block takes the turn. */
        const firstIndex = state.order.findIndex(one => one.faction === 'party' && !isDefender(one.entityId)
            && !isDowned(charactersById.get(one.characterId) ?? { currentHealth: 0 } as Character));
        const index = firstIndex === -1 ? state.activeIndex : firstIndex;
        const first = state.order[index];
        const mine = held[first.entityId];
        const { [first.entityId]: _taken, ...rest } = held;
        void _taken;

        return {
            state: {
                ...working,
                activeIndex: index,
                movementRemaining: mine?.movementRemaining ?? 0,
                actionAvailable: mine?.actionAvailable ?? false,
                movedThisTurn: 0,
                held: rest
            },
            map: current,
            entries,
            impacts
        };
    }, [charactersById, items, takeUpTurn]);

    /**
     * Start the turn loop once something has actually closed with the party.
     *
     * This used to fire the moment *any* hostile existed on the level, so walking through a
     * dungeon door put the party into turn-based combat against a creature four rooms away
     * that they had not seen. Now a level is explored freely, in single file, until
     * something reaches them — see `Awareness.isEngaged`.
     *
     * `provoked` is the other way a fight starts: the party swung first. Noticing is a
     * thing the **monsters** do, so a party that opened a dungeon door onto a room with a
     * goblin in line of sight — close enough to shoot, too far to be noticed — could hit
     * it, and hit it again, and go on hitting it until it died, because `isEngaged` was
     * never satisfied and the creature therefore never got a turn. Reported exactly so.
     *
     * A blow is not a thing that needs noticing. Anything the party attacks is in a fight
     * with them from that moment, and the swing that started it was the attacker’s action
     * for the round.
     */
    const maybeBeginEncounter = useCallback((
        current: MapInstance,
        provoked?: { by: MapEntity; on: MapEntity },
        /**
         * They were waiting. Everything hostile on the map is in the fight from the first
         * moment, whether or not it can see the party — see the arrival effect below. `'raid'`
         * is the same for raiders come to a base (`bases/utils/Raids.ts`), said as a raid.
         */
        ambush: boolean | 'raid' = false
    ): MapInstance => {
        /* In the live world a fight is no state of the map's: whoever sees somebody goes for them. */
        if (turnState || live) return current;

        /*
         * The grid is built from `current` rather than from `map`, for the reason the
         * comment below repeats: `current` is the map the caller has just built.
         */
        const seen = buildMapGrid(current, templates);

        /*
         * And whether the party is worth noticing at this distance.
         *
         * This is the line that makes stealth a thing a player can feel: a fight starts
         * when something *notices* the leader, and a quiet party is noticed later. The
         * party half and the monster half of the mechanic meet here — see `Stealth.ts`.
         */
        if (!provoked && !ambush && !isEngaged(
            current.entities, seen, { charactersById, items, careful, cover: seen }
        )) {
            /* Whatever was following has lost them. Said once, and the mark goes. */
            if (stalking.current.size > 0) {
                stalking.current.clear();
                setNoticed(null);
                append(entry('Whatever was following you has lost you.', 'info'));
            }
            return current;
        }

        /*
         * Only what can see the party, not everything on the floor. See `combatantsFor`.
         *
         * The grid is built from `current` rather than from `map`, because `current` is the
         * map the caller has just built and `map` is the one this render closed over — the
         * same distinction the hostile turns below depend on.
         */
        let aware = ambush
            ? current.entities.filter(one => !one.incapacitated)
            : combatantsFor(
                current.entities, seen, undefined,
                { charactersById, items, careful, cover: seen }
            );

        /* What the party can see, on a given map. */
        const partySees = (instance: MapInstance) =>
            inSight(instance, buildMapGrid(instance, templates), charactersById, items);
        const keyOf = (at: Position) => `${at.x},${at.y}`;
        const partyNow = current.entities.filter(one => one.faction === 'party' && !one.incapacitated);
        const nearestTo = (at: Position) => partyNow.reduce<MapEntity | null>((best, one) =>
            best === null || stride(one.position, at) < stride(best.position, at) ? one : best, null);

        /*
         * Out of sight, it hunts rather than fights.
         *
         * A fight used to begin the moment anything noticed the party, and swarms and bats
         * notice through rock: the 2026-10-11 playtest opened two fights with nothing on
         * screen and passed *End turn* for two rounds, then four, before anything arrived.
         * Now, while nothing that has noticed them can be seen, the party keeps walking and what
         * noticed them closes in — a step for each of theirs. The fight begins when it comes into
         * view, and it has the jump. `docs/Combat-Experience.md`, 1c.
         */
        /*
         * The hostiles among them. `combatantsFor` hands back the party and any bystanders too,
         * since the turn order wants everybody — and the party can always see itself, which
         * once made every question below answer "yes, in sight".
         */
        const hunters = () => aware.filter(one => one.faction === 'hostile');

        let working = current;
        if (!provoked && !ambush && hunters().length > 0) {
            let sight = partySees(working);
            if (!hunters().some(one => sight.has(keyOf(one.position)))) {
                hunters().forEach(one => {
                    const self = working.entities.find(e => e.id === one.id);
                    const quarry = self ? nearestTo(self.position) : null;
                    if (!self || !quarry) return;
                    const path = approachCell(buildMapGrid(working, templates), self, quarry.position, STALK_STEP);
                    if (!path || path.length === 0) return;
                    const to = path[path.length - 1];
                    working = {
                        ...working,
                        entities: working.entities.map(e => (e.id === one.id ? { ...e, position: to } : e))
                    };
                });
                aware = aware.map(one => working.entities.find(e => e.id === one.id) ?? one);
                sight = partySees(working);

                if (!hunters().some(one => sight.has(keyOf(one.position)))) {
                    const nearest = hunters().reduce((best, one) => {
                        const near = nearestTo(one.position);
                        const bestNear = nearestTo(best.position);
                        return near && bestNear && stride(near.position, one.position)
                            < stride(bestNear.position, best.position) ? one : best;
                    }, hunters()[0]);
                    const fresh = hunters().some(one => !stalking.current.has(one.id));
                    hunters().forEach(one => stalking.current.add(one.id));
                    const from = nearestTo(nearest.position);
                    if (fresh && from) {
                        append(entry(
                            `Something knows you are here — ${describeWay(from.position, nearest.position)}, out of sight.`,
                            'danger'));
                        setNoticed({ at: nearest.position, entityId: nearest.id, seen: false, key: Date.now() });
                    }
                    return working;
                }
            }
        }

        /*
         * Whoever was hit is in the fight whether or not they had noticed anybody.
         *
         * `combatantsFor` enrols the hostiles that can see the party, which is right for a
         * fight the monsters start and wrong for one the party starts at range: the thing
         * with an arrow in it would have been left out of its own encounter.
         */
        const roster = provoked && !aware.some(one => one.id === provoked.on.id)
            ? [...aware, provoked.on]
            : aware;

        /*
         * Who has the jump. The party, when it struck first; the other side, when it was
         * waiting, or when it found the party before the party saw it — out of the dark, or
         * after following them. Otherwise the better initiative. `docs/Combat-Experience.md`, 1d.
         */
        const before = map ? partySees(map) : new Set<string>();
        const sawItComing = roster.filter(one => one.faction === 'hostile').some(one => {
            const was = map?.entities.find(e => e.id === one.id);
            return was !== undefined && before.has(keyOf(was.position));
        });
        const hunted = roster.some(one => stalking.current.has(one.id));
        const leads: Side | undefined = provoked
            ? 'party'
            : ambush || hunted || !sawItComing ? 'hostile' : undefined;
        stalking.current.clear();

        const rolled = beginEncounter(roster, charactersById, items, Math.random, leads);

        /*
         * A blow that finished the only thing standing does not open a fight.
         *
         * Otherwise a single rat, killed by the first swing, would put the party into the
         * turn loop with nothing to fight and one press of *End turn* to get out of it.
         */
        if (provoked && getEncounterOutcome(rolled, charactersById).over) return current;

        /*
         * And the blow that started it was their action.
         *
         * Two cases, because `actionAvailable` and `spentActions` are two different
         * mechanisms: the first covers the attacker winning initiative and being up right
         * now, the second covers their slot coming round later in the round. Both are
         * cleared when the round wraps — see `endTurn`.
         */
        const opened = !provoked
            ? rolled
            : spendPartnerAction(
                activeCombatant(rolled)?.entityId === provoked.by.id
                    ? spendAction(rolled)
                    : rolled,
                provoked.by.id);

        /*
         * And what started it, by name and by where. *"Hostiles! Combat begins."* said neither,
         * and twice in a playtest there was nothing on screen to say it for it.
         */
        const noticer = provoked ? provoked.on : roster.filter(one => one.faction === 'hostile').reduce<MapEntity | null>((best, one) => {
            const near = nearestTo(one.position);
            const bestNear = best ? nearestTo(best.position) : null;
            return best === null || (near && bestNear
                && stride(near.position, one.position) < stride(bestNear.position, best.position))
                ? one : best;
        }, null);
        const noticerName = noticer ? charactersById.get(noticer.characterId)?.name : undefined;
        const fromWhom = noticer ? nearestTo(noticer.position) : null;
        const where = noticer && fromWhom ? describeWay(fromWhom.position, noticer.position) : null;
        const jump = leads === 'party'
            ? ' You have the jump on them.'
            : leads === 'hostile' && !ambush ? ' It has the jump on you.' : '';

        append(entry(
            provoked
                ? `You strike first — combat begins.${jump}`
                : ambush === 'raid'
                    ? 'The raiders come on! Combat begins.'
                    : ambush
                    ? 'Ambush! They were waiting for you.'
                    : noticerName && where
                        ? `${noticerName} has seen you — ${where}. Combat begins.${jump}`
                        : `Hostiles! Combat begins.${jump}`,
            'danger'));

        if (noticer) {
            setNoticed({ at: noticer.position, entityId: noticer.id, seen: true, key: Date.now() });
        }

        /*
         * If a monster won initiative it takes its turn now, rather than waiting for the
         * player to press "End turn" on its behalf.
         *
         * Run here, with the map the caller has just built, rather than from an effect
         * watching the turn state: an effect would close over whatever `map` was rendered
         * with, which during the same tick as a move is the map from *before* it — and
         * committing that would silently undo the step that started the fight.
         */
        const resolved = runHostileTurns(opened, working);
        const party = openPartySide(resolved.state, resolved.map, opened);

        setTurnState(party.state);
        if (resolved.frames.length > 1) {
            setHostileRun({ key: Date.now(), frames: resolved.frames, entryIds: [...resolved.entries, ...party.entries].map(one => one.id) });
        }
        const said = [...resolved.entries, ...party.entries];
        if (said.length > 0) append(...said);
        flashImpacts({ ...resolved.impacts, ...party.impacts });
        flashTracer(resolved.tracers);

        return party.map;
    }, [
        turnState, live, charactersById, items, append, runHostileTurns, flashImpacts, flashTracer,
        templates, careful, map, openPartySide
    ]);

    /**
     * An ambush starts with the ambush.
     *
     * A night's camp on the road rolls a small chance of being found, and when it came up
     * the party woke on a forest map beside an Insect Swarm that never moved: a fight only
     * starts when a hostile *notices* the party, and in close timber it could not see
     * them. Wren walked six cells to the edge and left. So on a wilderness battlefield —
     * which only an encounter ever builds — everything hostile is in the fight from the
     * first moment. Once per map per visit; the edge is still the way out, but it is now
     * a way out *of a fight*.
     */
    const ambushed = useRef<Set<string>>(new Set());
    /* The trap somebody has just been warned of, in the live world: they stand on it, and it holds until they step off. */
    const warnedOf = useRef<string | null>(null);
    useEffect(() => {
        if (!map || turnState) return;
        if (ambushed.current.has(map.id)) return;

        const template = templates.get(map.rooms[0]?.roomTemplateId ?? '');
        if (!template?.tags?.includes('wilderness')) return;
        ambushed.current.add(map.id);

        if (!map.entities.some(one => one.faction === 'hostile' && !one.incapacitated)) return;
        commitMap(maybeBeginEncounter(map, undefined, true));
    }, [map, turnState, templates, commitMap, maybeBeginEncounter]);

    /*
     * A den opened at a base (`bases/utils/Dens.ts`) puts its creatures on the map beside a party
     * that has stopped to clear, so nothing would ask whether they notice until the party next
     * moved. So whenever new hostiles appear on a base's map, once they are known, that is asked
     * — the ordinary way, so a quiet party may still be unseen for a moment.
     */
    const foesKnown = useRef<{ mapId: string; ids: Set<string> } | null>(null);
    useEffect(() => {
        if (!map || turnState || session?.currentLocation?.kind !== 'base') return;
        const foes = map.entities.filter(one => one.faction === 'hostile' && !one.incapacitated);
        const before = foesKnown.current?.mapId === map.id ? foesKnown.current.ids : null;
        if (!foes.some(one => !before?.has(one.id))) return;
        if (!foes.every(one => charactersById.has(one.characterId))) return;
        /* Raiders come with their own fight, everyone in (the raid's effect below). */
        if (siege && foes.some(one => siege.raiders.includes(one.characterId))) return;
        foesKnown.current = { mapId: map.id, ids: new Set(foes.map(one => one.id)) };
        const after = maybeBeginEncounter(map);
        if (after !== map) commitMap(after);
    }, [map, turnState, session?.currentLocation?.kind, charactersById, commitMap, maybeBeginEncounter, siege]);

    /*
     * A raid under way begins its fight as its raiders are on the map (`bases/utils/Raids.ts`):
     * they are coming for the base, seen or not, so everyone on the map is in it from the start
     * and the raiders march on the core in their turns. Once a visit, for the raiders that came.
     */
    const besieged = useRef<string | null>(null);
    useEffect(() => {
        if (!map || turnState || !siege) return;
        const raiders = map.entities.filter(one => one.faction === 'hostile' && !one.incapacitated
            && siege.raiders.includes(one.characterId));
        if (raiders.length === 0 || !raiders.every(one => charactersById.has(one.characterId))) return;
        const defenders = map.entities.filter(one => isDefender(one.id) && !one.incapacitated).length;
        const key = `${map.id}:${siege.marching}:${siege.raiders.join(',')}:${defenders}`;
        if (besieged.current === key) return;
        besieged.current = key;
        if (siege.marching) {
            commitMap(maybeBeginEncounter(map, undefined, 'raid'));
            return;
        }
        /* Left over, they stand idle — but turn on defenders, or the party, they can see. */
        const after = maybeBeginEncounter(map);
        if (after !== map) commitMap(after);
    }, [map, turnState, siege, charactersById, commitMap, maybeBeginEncounter]);

    /*
     * Defenders who take up arms while a fight is already on (the party walked straight into
     * raiders left over at the gate) join it at the end of the order, as summoned things do
     * (`bases/utils/Defenders.ts`).
     */
    useEffect(() => {
        if (!map || !turnState) return;
        const joining = map.entities.filter(one => isDefender(one.id) && !one.incapacitated
            && !turnState.order.some(c => c.entityId === one.id) && charactersById.has(one.characterId));
        if (joining.length > 0) setTurnState(joinEncounter(turnState, joining, charactersById));
    }, [map, turnState, charactersById]);

    const walkOnto = useCallback((target: Position, others?: Map<string, Position>, byWay = false) => {
        if (!session || !map || !grid || !activeEntity) return;
        if (turnState && activeCombatant(turnState)?.faction !== 'party') return;

        // One step at a time, like the overworld. Clicking a distant cell used to walk a
        // whole path at once, which made the two views feel like different games and gave
        // the player no chance to react partway.
        if (!live && !isAdjacent(activeEntity.position, target)) return;
        if (!live && movementBudget <= 0) return;
        if (!movementGrid) return;
        /* Along a base's road a step costs less; off it, a share of a cell left is not a step. */
        if (turnState && !canAfford(movementGrid, target, movementBudget)) return;
        /* In the live world the step has been taken: walls and doors have already had their say. */
        if (!live && !movementGrid.isEnterable(target, activeEntity.id)) return;
        if (!live && !canStepTo(movementGrid, activeEntity.position, target, activeEntity.id)) return;

        /*
         * A last look before stepping onto a trap nobody has seen — see `noticeUnderfoot`.
         * Seen, the step is not taken: the trap is marked, and the party stops short of it.
         */
        const cell = `${map.id}:${target.x},${target.y}`;
        if (warnedOf.current !== cell) warnedOf.current = null;
        if (isHazard(grid, target, map) && warnedOf.current === null) {
            const spotted = noticeUnderfoot({
                instance: map,
                templates,
                party: map.entities
                    .filter(one => one.faction === 'party' && !one.incapacitated)
                    .map(one => charactersById.get(one.characterId))
                    .filter((who): who is Character => who !== undefined),
                at: target,
                depth: map.level,
                seed: session.seed,
                day: session.dayNumber,
                items
            });

            if (spotted) {
                append(entry(
                    `${spotted.who} ${live ? 'cries a warning' : 'stops short'} — the floor ahead is wrong. A trap`
                    + ` (${describeRoll(spotted.check)}).`,
                    'danger'
                ));
                const found = recordFound(map, templates, [target]);
                /* The step has been taken there, so a warning can only stop the foot from coming down hard. */
                if (live) warnedOf.current = cell;
                commitMap(live ? {
                    ...found,
                    entities: found.entities.map(e => (e.id === activeEntity.id ? { ...e, position: target } : e))
                } : found);
                return;
            }
        }

        const destination = target;

        /*
         * Outside combat the party walks in single file: each follower steps into the tile
         * the one ahead has just left. Inside combat nobody is dragged along — a turn moves
         * exactly one combatant.
         *
         * This is also what re-forms the line after a fight. Combat scatters everyone; the
         * first step afterwards pulls the nearest companion onto the leader's tile and the
         * queue rebuilds from wherever they happened to end up.
         */
        /*
         * An ally standing on the destination is traded places with, never walked around.
         *
         * This is one rule serving two purposes. In combat it stops a companion in a
         * corridor being a wall — a character with movement left always has somewhere to
         * spend it. Out of combat it is what makes stepping *backwards* along the line
         * work: without it the leader moved onto the companion behind them while the line
         * also shifted up, landing two characters on the same cell.
         *
         * Either way exactly one character ends on each tile, which is the rule that
         * actually matters.
         */
        /* In a fight too, for a movement — `docs/Combat-Experience.md`, 7d. */
        const swapWith = live ? null : map.entities.find(e =>
            e.faction === activeEntity.faction &&
            !e.incapacitated &&
            e.id !== activeEntity.id &&
            e.position.x === destination.x &&
            e.position.y === destination.y) ?? null;

        /*
         * In a fight, a cell somebody is standing on is not somewhere to go.
         *
         * The highlight already leaves those out, so this is the backstop rather than
         * the rule — and it is worth having, because the alternative to refusing is
         * moving somebody who is not taking their turn.
         */
        if (turnState && !swapWith && map.entities.some(one =>
            !one.incapacitated
            && one.id !== activeEntity.id
            && one.position.x === destination.x
            && one.position.y === destination.y)) {
            return;
        }

        // The line only closes up when the leader walks into open ground. A swap is a
        // rearrangement within the file, not a step forward for everyone behind.
        const followers = turnState || swapWith || live
            ? []
            : map.entities.filter(e =>
                e.faction === 'party' && !e.incapacitated && e.id !== activeEntity.id && !isDefender(e.id));

        const followerMoves = new Map(
            advanceTrail(activeEntity.position, followers.map(e => e.position))
                .map((position, index) => [followers[index].id, position] as const)
        );

        /* `let`, because the fire on the floor may edit it on the way out. */
        let updated: MapInstance = {
            ...map,
            entities: map.entities.map(e => {
                if (e.id === activeEntity.id) return { ...e, position: destination };
                if (swapWith && e.id === swapWith.id) {
                    return { ...e, position: activeEntity.position };
                }
                /* Live, everybody has walked for themselves, and the stage says where they are. */
                const moved = others?.get(e.id) ?? followerMoves.get(e.id);
                return moved ? { ...e, position: moved } : e;
            })
        };

        /*
         * A dungeon's shortcut home, shut from the entrance until its floor has been reached.
         *
         * `returnOnly` (`World.ts`): the lift up from a deep floor works from below at once and
         * from above only once the party has seen that floor. Reached means it has explored
         * cells, which every floor the party has stood on has.
         */
        const here = mapRoomTemplateId(map);
        const reached = (roomId: string): boolean => session.mapInstances.some(candidate =>
            mapRoomTemplateId(candidate) === roomId
            && candidate.rooms.some(room => (room.exploredCells?.length ?? 0) > 0));
        const chained = (one: { returnOnly?: boolean; fromRoomId: string }): boolean =>
            one.returnOnly === true && one.fromRoomId !== here && !reached(one.fromRoomId);

        // Stepping onto a connection cell moves between maps.
        const found = findConnectionAt(
            map.connections.filter(one => !chained(one)), /* roomId */ here, destination);
        /*
         * Live, a stair is asked for with the key that opens gates. There one walks across a room as one
         * likes, and a few steps back in the first square dropped a new party into the cellar. A street
         * from one quarter to the next goes on being a street, a ring in the floor takes whoever steps
         * into it, and warns of itself, and so does a hole: there is no way out of it but down.
         */
        const asks = live && !byWay && found?.kind !== 'district' && found?.fromRoomId !== found?.toRoomId
            && grid.cellAt(destination)?.type !== 'pit_down';
        const connection = asks ? null : found;

        /*
         * And it says so, rather than being a lift that does nothing. The cell is drawn as a
         * way down, and a way down that silently stays put is the greyed-button fault.
         */
        if (!found && (!live || byWay) && map.connections.some(one =>
            chained(one) && one.toRoomId === here && samePosition(one.toCell, destination))) {
            append(entry(
                'The cage hangs on its chain, its winch somewhere far below. It will come up'
                + ' for you once you have been down there on foot.',
                'info'
            ));
        }

        if (connection) {
            const exit = traverseConnection(connection, mapRoomTemplateId(map), destination);

            /*
             * A way across this floor rather than off it.
             *
             * Everything below assumes the far side is a different map, and for a stair
             * or a street it is. A **portal** joins two cells of one floor, which the
             * connection model has always been able to express — `traverseConnection`
             * never asked whether the far side was somewhere else — and which the
             * arrival machinery would have answered by spawning this floor's monsters a
             * second time and looking for a boss on it.
             *
             * So it is handled first and handled plainly: the party steps through
             * together, the leader onto the far cell and the rest around it. No day
             * passes and nothing is spent — a portal is a fact about the floor, not a
             * service.
             */
            if (exit.roomId === mapRoomTemplateId(map)) {
                const through = stepThrough(updated, grid, activeEntity.id, exit.cell);

                /*
                 * And it says where, both times.
                 *
                 * `The floor folds, and you are somewhere else on it` is true and
                 * useless: the party is standing on a map they cannot orient on
                 * because they did not walk there. The way back is the other half —
                 * a portal is two-way and nothing said so.
                 */
                append(entry(
                    `The floor folds. You are ${describeWay(destination, exit.cell)}`
                    + ' of the ring you stepped into, and the way back is under your feet.',
                    'info'
                ));
                commitMap(maybeBeginEncounter(through));
                return;
            }
            const targetMap = session.mapInstances.find(
                candidate => mapRoomTemplateId(candidate) === exit.roomId
            );
            if (targetMap) {
                // Populate the destination from its authored markers the first time the
                // party arrives. Seeded per map, so the same run always finds the same
                // monsters (ADR-005), and `consumedPlacements` stops a cleared room
                // repopulating on re-entry.
                /*
                 * The level's own difficulty, taken from its template.
                 *
                 * This was `targetMap.level + 1`, which rises with depth but knows nothing
                 * about *where* the dungeon is — so the second floor of a frontier ruin was
                 * no worse than the second floor of one outside the starting town. The
                 * generator already worked the right number out (`difficultyAtDepth` over
                 * the location's difficulty) and recorded it on the template. In a dungeon the
                 * rule for monsters' levels goes before it (`MonsterLevels.ts`).
                 */
                const targetRoom = templates.get(mapRoomTemplateId(targetMap));
                const levelBelow = levelOnFloor(session.currentLocation, targetMap) ?? targetRoom?.difficulty ?? targetMap.level + 1;

                /*
                 * ---- Who is on this floor, in the order they choose where to stand -----
                 *
                 * The **named** creatures go first and the anonymous draws fill what is
                 * left, which is both the fix for a real fault and the right order in the
                 * fiction — the thing the dungeon is about does not queue behind a rat.
                 *
                 * It used to be the other way round. `spawnHostiles` fills *every*
                 * unconsumed spawn point, and the boss then chose from the same list, so
                 * the two ended up on one cell: measured at **27 of 27 bosses and 829 of
                 * 829 captains**. Whichever the entity lookup reached first is who the
                 * party met, and the other was invisible underneath — reported as *I
                 * cleared the dungeon and did not find that entity; the room had a rat
                 * swarm instead.*
                 */

                /*
                 * The thing the dungeon is *about*, if this is the bottom.
                 *
                 * Here rather than in `spawnHostiles`, which draws by threat against a
                 * ceiling and knows nothing about the world: a boss is a **named**
                 * creature the Travel card has already promised the player. See
                 * `utils/Bosses.ts`.
                 */
                const goal = session.currentLocation?.kind === 'dungeon'
                    ? goalFor(session.currentLocation, monsterRoster())
                    : null;

                /*
                 * Already standing here — alive or fallen — whatever the record says.
                 *
                 * The record could be lost (see `keepGrowOnly`), and a save from before that
                 * was fixed has a boss on the floor and no record of placing it, so every
                 * return stacked another on top: a fresh Keeper over the one the party had
                 * nearly killed. Matched on the name, which is how the boss is recognised
                 * when it falls, too; its id is drawn fresh each time it is made.
                 */
                const title = goal ? bossTitle(goal) : null;
                const standing = title !== null && targetMap.entities.some(one =>
                    charactersById.get(one.characterId)?.name === title);
                if (standing && session.currentLocation) {
                    onBossPlaced?.(bossKey(session.currentLocation.id, targetMap.level));
                }

                const boss = session.currentLocation && goal && !standing
                    ? placeBoss({
                        location: {
                            id: session.currentLocation.id,
                            kind: session.currentLocation.kind
                        },
                        goal,
                        instance: targetMap,
                        siblings: session.mapInstances,
                        templates,
                        rng: createRng(session.seed).derive(`boss:${targetMap.id}`),
                        difficulty: levelBelow,
                        alreadyPlaced: session.bossesPlaced
                    })
                    : null;

                if (boss) {
                    onCharacterChange(boss.monster);
                    onBossPlaced?.(boss.key);
                    append(entry(
                        `${boss.monster.name} is down here. This is the bottom.`,
                        'danger'
                    ));
                }

                /*
                 * And a named defender for each quarter of the floor.
                 *
                 * `bossesPlaced` holds these too, under a different key shape — one list
                 * because the question is the same for both (*has this already been put
                 * here*) and two lists would be two chances to forget one.
                 */
                const captains = placeCaptains({
                    instance: targetMap,
                    siblings: session.mapInstances,
                    templates,
                    rng: createRng(session.seed).derive(`captains:${targetMap.id}`),
                    difficulty: levelBelow,
                    alreadyPlaced: session.bossesPlaced
                });

                captains.forEach(captain => {
                    onCharacterChange(captain.monster);
                    onBossPlaced?.(captain.key);
                    /* Who holds what, so the quarter can fall when they do. */
                    onCaptainPlaced?.(captain.monster.id, captain.key);
                });

                /*
                 * And now the rest of the floor, keeping off whatever has been claimed.
                 *
                 * `claimed` rather than `consumedPlacements`, which is saved and means *this
                 * will never happen again*: a claim is about this one call, and a marker a
                 * boss is standing on is still a marker.
                 */
                const spawn = spawnHostiles({
                    instance: targetMap,
                    templates,
                    fill: session.currentLocation?.kind === 'dungeon',
                    rng: createRng(session.seed).derive(`map:${targetMap.id}`),
                    difficulty: levelBelow,
                    claimed: [
                        ...(boss ? [boss.markerId] : []),
                        ...captains.map(captain => captain.markerId)
                    ]
                });

                spawn.monsters.forEach(onCharacterChange);
                if (boss) spawn.entities.push(boss.entity);
                captains.forEach(captain => spawn.entities.push(captain.entity));

                if (captains.length > 0) {
                    arrivalLines.current.push({
                        text: captains.length === 1
                            ? `${captains[0].monster.name} holds part of this floor.`
                            : `This floor is divided: ${captains.length} of them hold a part each.`,
                        tone: 'info'
                    });
                }

                /*
                 * A place you *close* is finished by getting there.
                 *
                 * Without this, only the two goal kinds with a boss could ever be
                 * completed — measured while checking the goal spread, and it would
                 * have left half the dungeons in the world permanently unfinished with
                 * a Travel card promising otherwise.
                 *
                 * `seal` exists precisely so that a party who cannot win the fight at
                 * the bottom still has a dungeon they can finish. Arriving is the whole
                 * task, and arriving at the bottom of a deep place is not nothing.
                 */
                if (session.currentLocation && goal?.kind === 'seal'
                    && isDeepestFloor(targetMap, session.mapInstances)) {
                    onLocationCleared?.(session.currentLocation.id);
                    arrivalLines.current.push({
                        text: `${startingWith(session.currentLocation.name)} — the bottom, and the way is shut.`,
                        tone: 'success'
                    });
                }

                /*
                 * And one of each named creature, if a save already has more.
                 *
                 * The lost record stacked a fresh boss — and fresh captains — on every return,
                 * so a floor visited before that was fixed can hold several copies of each on
                 * one cell, and killing one uncovers the next: which reads exactly like a
                 * respawn. Grouped by name (a boss is "Name, Epithet", a captain "Name, Rank",
                 * and their ids are drawn fresh each time). A fallen copy is kept if there is
                 * one — the party won that fight — and otherwise one still standing.
                 */
                const isFallen = (one: MapEntity): boolean => {
                    const who = charactersById.get(one.characterId);
                    return one.incapacitated === true || (who !== undefined && isDowned(who));
                };
                const byName = new Map<string, MapEntity[]>();
                targetMap.entities
                    .filter(one => one.faction === 'hostile')
                    .forEach(one => {
                        const name = charactersById.get(one.characterId)?.name ?? '';
                        if (!name.includes(', ')) return;
                        byName.set(name, [...(byName.get(name) ?? []), one]);
                    });

                const dropped = new Set<string>();
                byName.forEach((copies, name) => {
                    if (copies.length < 2) return;
                    const keep = copies.find(isFallen) ?? copies[0];
                    copies.forEach(one => { if (one !== keep) dropped.add(one.id); });

                    /*
                     * A fallen one kept means that fight was won — and its record could have
                     * been lost the same way. Both are idempotent.
                     */
                    if (!isFallen(keep)) return;
                    if (name === title && session.currentLocation) {
                        onLocationCleared?.(session.currentLocation.id);
                    }
                    const quarter = session.captains?.[keep.characterId];
                    if (quarter) onQuarterCleared?.(quarter);
                });

                const unstacked: MapInstance = dropped.size > 0
                    ? { ...targetMap, entities: targetMap.entities.filter(one => !dropped.has(one.id)) }
                    : targetMap;

                const populated = markPlacementsConsumed(unstacked, spawn.consumed);

                /*
                 * The whole party crosses, not only whoever is being steered.
                 *
                 * This moved `activeEntity` alone, which stranded every companion on the
                 * far side of the doorway. On a stairway it was survivable — the party
                 * were on a floor you could walk back to. A city district made it plain:
                 * five of six members stayed in the quarter you had just left, and there
                 * was nothing on screen to say so.
                 *
                 * They arrive stacked on the leader and the file unspools as they walk,
                 * which is exactly what `placePartyOnMap` does on first entry and what
                 * the overworld does after a rescue.
                 *
                 * Downed members come too. Leaving one behind because they could not
                 * walk would be the hardest fail in the game to recover from.
                 */
                const crossing = updated.entities.filter(e => e.faction === 'party' && !isDefender(e.id));
                const crossed = new Set(crossing.map(e => e.id));

                const arriving = {
                    ...populated,
                    entities: [
                        ...populated.entities.filter(e => !crossed.has(e.id)),
                        ...spawn.entities,
                        ...crossing.map(e => ({
                            ...e,
                            position: exit.cell,
                            roomInstanceId: populated.rooms[0].instanceId
                        }))
                    ]
                };
                const departing = {
                    ...updated,
                    entities: updated.entities.filter(e => !crossed.has(e.id))
                };

                let next: GameSession = updateMapInstance(session, departing);
                next = updateMapInstance(next, arriving);
                next = { ...next, currentMapInstanceId: arriving.id };

                setTurnState(null);
                /*
                 * A street is not a stairway, and saying so is most of what makes a
                 * district boundary legible. Both read "You descend into Bleakmoor",
                 * which — since every quarter of a settlement carried the settlement's
                 * own name — was indistinguishable from nothing happening at all.
                 *
                 * And a stair goes both ways. Every one of them said *descend*, so coming
                 * back up out of the undercroft read "You descend into Town Square".
                 */
                append(entry(connection.kind === 'district'
                    ? `You cross into ${arriving.name}.`
                    : arriving.level < map.level
                        ? `You climb up to ${arriving.name}.`
                        : `You descend into ${arriving.name}.`, 'success'));
                if (spawn.monsters.length > 0) {
                    arrivalLines.current.push({
                        text: `${spawn.monsters.map(m => m.name).join(', ')} ${spawn.monsters.length === 1 ? 'lurks' : 'lurk'} here.`,
                        tone: 'danger'
                    });
                }
                /*
                 * Going *down* is progress; going sideways is not.
                 *
                 * A city quarter is a `level` in the data only because districts are
                 * built on the machinery that carries dungeon floors (Step 8 of the
                 * town plan). Crediting it as depth would have a nine-quarter city
                 * finish a quest to delve eight floors, which is worth catching for
                 * its own sake as well as for the commit below.
                 */
                const descended = connection.kind !== 'district' && arriving.level > map.level;

                if (descended && onDescend) onDescend(arriving.level, next);
                else onSessionChange(next, session);
                return;
            }
        }

        if (turnState) {
            rememberMove();

            /*
             * Stepping away from an enemy gives it a blow — `utils/Reactions.ts`. Not for
             * trading places with a friend, which is a shuffle within the line, not a step out
             * of it.
             */
            const walk = swapWith || !activeCharacter ? null : reactToWalk({
                mover: activeEntity, path: [destination], entities: map.entities, charactersById,
                items, grid, reacted: turnState.reacted, readied: turnState.readied
            });
            setTurnState({
                ...spendMovement(turnState, walk && walk.walked === 0 ? 0 : stepCostAt(movementGrid, destination)),
                ...(walk ? { reacted: walk.reacted } : {})
            });
            if (walk && walk.lines.length > 0) {
                append(...walk.lines.map(line => entry(line.text, line.tone)));
                flashImpacts(walk.struck);
                onCharacterChange(activeCharacter!);
            }
            if (walk?.downed) {
                commitMap({
                    ...map,
                    entities: map.entities.map(e => (e.id === activeEntity.id
                        ? { ...e, incapacitated: true, position: walk.walked > 0 ? destination : e.position }
                        : e))
                });
                return;
            }
        }

        /*
         * A trap is a thing you can walk onto.
         *
         * `isHazard` has existed since the Shove action and had **one** caller: the shove.
         * So a spike pit hurt you only if something pushed you into it, and walking over one
         * did nothing at all — reported as "trap did not appear to trigger in dungeon", and
         * it never had.
         *
         * On **entering**, not on standing: a hazard that ticked every turn you stayed on it
         * would be terrain that has to be fled rather than terrain to fight around, and the
         * charter wants the map to be usable rather than avoided. The same `HAZARD_DAMAGE` a
         * shove deals, because there is one answer to what standing on spikes costs.
         */
        if (activeCharacter
            && isHazard(grid, target, map)
            && warnedOf.current !== cell
            && !traitsOf(activeCharacter).ignoresTerrain) {
            activeCharacter.currentHealth = Math.max(
                0, activeCharacter.currentHealth - HAZARD_DAMAGE
            );
            onCharacterChange(activeCharacter);
            flashImpacts({ [activeEntity.id]: 'hit' });
            append(entry(
                `${activeCharacter.name} steps onto it — ${HAZARD_DAMAGE} damage. `
                + 'The mechanism is spent.',
                'danger'
            ));

            /*
             * And it is spent.
             *
             * A trap fires once. Marked consumed on the **instance**, which is the same
             * record an emptied chest uses — the authored floor plan is read-only
             * (ADR-004), so the spikes stay drawn on the template and stop being drawn
             * on the map. Without it a spike pit charged the party on every crossing,
             * which is a toll rather than a trap.
             */
            const roomHere = grid.roomAt(target);
            if (roomHere) {
                updated = markPlacementsConsumed(
                    updated, [`${roomHere.instanceId}:${target.x},${target.y}`]
                );
            }
        }

        /*
         * And whatever is burning, burns down.
         *
         * Conditions tick on **turns**, which is right in a fight and left a hole out of
         * one: a fight ends, the turn loop stops, and a burning party member burns for ever.
         * Reported as exactly that — "did not go away after moving around for a while".
         *
         * Walking is the clock out of combat. It keeps the property that mattered — nothing
         * decays while nobody is playing, so a poison cannot kill a party left standing in a
         * town overnight — while making "move around for a while" the answer it looks like
         * it should be.
         *
         * The whole party, not only whoever is being steered: they are all walking.
         */
        if (!turnState && !live) {
            const walked: PlayLogEntry[] = [];

            updated.entities
                .filter(e => e.faction === 'party')
                .forEach(member => {
                    const who = charactersById.get(member.characterId);
                    if (!who || isDowned(who) || activeConditions(who).length === 0) return;

                    /* The fight is over: what is left of it hurts, and puts nobody down. */
                    const report = tickConditions(who, undefined, 1);
                    onCharacterChange(who);
                    report.entries.forEach(line => walked.push(entry(
                        line, report.damage > 0 ? 'danger' : 'info'
                    )));
                });

            if (walked.length > 0) append(...walked);

            /* And focus comes back, a point a step, on the same clock — see `focusAfterStep`. */
            updated.entities
                .filter(e => e.faction === 'party' && !e.incapacitated)
                .forEach(member => {
                    const who = charactersById.get(member.characterId);
                    const regained = who ? focusAfterStep(who) : null;
                    if (!who || regained === null) return;

                    who.focus = regained;
                    onCharacterChange(who);
                });
        }

        /*
         * And the fire burns down as the party walks past it.
         *
         * The same clock the conditions use out of combat, for the same reason: a fight
         * ends, the turn loop stops, and without this a wall of flame would sit in a
         * corridor for ever. Walking is what time is made of outside a fight.
         */
        /*
         * Lights burn down with the fires, and for the same reason: a step is what
         * time is made of outside a fight, so anything counted in rounds has to be
         * counted here or it never runs down at all.
         */
        if (!turnState && !live) {
            updated = burnLower(updated);
        }

        /*
         * And a look at the walls on the way past.
         *
         * Here rather than behind a Search button, and the charter decides that: a door
         * that could only be found by standing on the right cell and pressing the right
         * thing is a wall made of knowing the interface. The party notices as they walk,
         * or they do not and the rock is still there tomorrow — a missed roll is not
         * spent, because the seed includes the day rather than the attempt.
         */
        if (session && activeEntity) {
            const spotted = noticeSecrets({
                instance: updated,
                templates,
                party: updated.entities
                    .filter(one => one.faction === 'party')
                    .map(one => charactersById.get(one.characterId))
                    .filter((who): who is Character => who !== undefined),
                from: activeEntity.position,
                depth: map?.level ?? 0,
                seed: session.seed,
                day: session.dayNumber,
                items
            });

            if (spotted.length > 0) {
                updated = recordFound(updated, templates, spotted.map(one => one.at));
                /* Three things can be noticed now, and they are worth telling apart. */
                const NOTICED: Record<string, string> = {
                    cache: 'notices something stowed where nothing should be',
                    trap: 'sees the floor for what it is',
                    door: 'notices a door that was not a door'
                };

                append(...spotted.map(one => entry(
                    `${one.who} ${NOTICED[one.what] ?? NOTICED.door} —`
                    + ` ${describeRoll(one.check)}.`,
                    one.what === 'trap' ? 'danger' : 'success'
                )));
            }
        }

        /*
         * And a word about the ring in the floor ahead.
         *
         * A portal is not hidden — it draws in violet and its tooltip says where it
         * goes — but a tooltip is a thing you have to already suspect is worth asking
         * for. A ruin that swallows you and puts you somewhere unexpected is good once
         * and tiresome the fourth time, and the charter asks for clarity *before* the
         * move rather than an explanation after it.
         *
         * Once per portal per session, at the range a party would see one from. Kept in
         * a ref rather than on the map: it is a fact about what has been said, not
         * about the floor, and a save that carried it would mean reloading silently
         * skipped the warning.
         */
        if (activeEntity) {
            const near = portalsOn(updated).filter(end => {
                const said = `${updated.id}:${end.id}:${end.at.x},${end.at.y}`;
                if (announcedPortals.current.has(said)) return false;

                const away = Math.max(
                    Math.abs(end.at.x - activeEntity.position.x),
                    Math.abs(end.at.y - activeEntity.position.y)
                );
                if (away > PORTAL_NOTICE) return false;

                announcedPortals.current.add(said);
                return true;
            });

            append(...near.map(end => entry(
                'A ring of worked stone stands in the floor ahead. Step into it and you'
                + ` are ${describeWay(end.at, end.to)} of it`
                + (end.returns ? ', and stepping back returns you.' : ' — one way only.'),
                'info'
            )));
        }

        // One commit: the step, plus whatever a monster did in response to it.
        commitMap(maybeBeginEncounter(updated));
    }, [session, map, grid, movementGrid, activeEntity, activeCharacter, turnState,
        movementBudget, commitMap, append, charactersById, flashImpacts, items, onBossPlaced,
        onLocationCleared, onCaptainPlaced, onQuarterCleared,
        maybeBeginEncounter, onSessionChange, onCharacterChange, onDescend, templates, rememberMove, live]);

    const moveTo = useCallback((target: Position, others?: Map<string, Position>) => walkOnto(target, others), [walkOnto]);
    const takeWay = useCallback((target: Position, others?: Map<string, Position>) => walkOnto(target, others, true), [walkOnto]);

    /**
     * Combos this party could perform right now.
     *
     * Recomputed per render rather than cached: it depends on who is upright and who has
     * already acted, both of which change constantly during a fight. A stale list would
     * offer a combo with a downed partner.
     */
    const dualTechs = useMemo(() => {
        if (!map || !turnState) return [];
        return availableTechs({
            entities: map.entities,
            charactersById,
            spentActions: turnState.spentActions ?? []
        });
    }, [map, turnState, charactersById]);

    /**
     * Two members strike as one (§7.1).
     *
     * Spends *both* partners' actions — the one whose turn it is, and the other's, recorded
     * so their own turn comes up with movement but no attack. Without that a combo would be
     * a free extra action rather than two people committing to one.
     *
     * Strictly additive, per the charter's "weak link" rule: a party without the pairing
     * loses an option and nothing else. Nothing is balanced around having one.
     */
    const useDualTech = useCallback((techId: string, target: Position) => {
        if (!map || !grid || !activeEntity || !turnState) return;
        if (!turnState.actionAvailable) return;

        const available = dualTechs.find(candidate =>
            candidate.tech.id === techId &&
            candidate.entityIds.includes(activeEntity.id));
        if (!available) return;

        const partnerId = available.entityIds.find(id => id !== activeEntity.id);
        if (!partnerId) return;

        const defenderEntity = grid.entityAt(target);
        if (!defenderEntity || defenderEntity.faction === activeEntity.faction) return;
        if (!isAdjacent(activeEntity.position, target)) return;

        const defender = charactersById.get(defenderEntity.characterId);
        if (!defender) return;

        const [leadCharacter] = available.characters;
        showAction(activeEntity.id, 'melee');
        showAction(partnerId, 'melee');

        // The combined strike is built on an ordinary attack, so it scales with the gear and
        // skills of whoever performs it rather than being a flat number bolted on.
        const result = resolveAttack({ attacker: leadCharacter, defender, items });

        const entries: PlayLogEntry[] = [entry(
            `${available.tech.name}! ${describeTech(available)}`,
            'combat'
        )];

        if (result.hit) {
            // `resolveAttack` already applied its own damage; top it up to the combo total.
            const extra = techDamage(available.tech, result.damage) - result.damage;
            defender.currentHealth = Math.max(0, defender.currentHealth - extra);
            entries.push(entry(
                `${defender.name} takes ${result.damage + extra} from the combined strike.`,
                'combat'
            ));
        } else {
            entries.push(entry('The timing is off, and it comes to nothing.', 'info'));
        }

        if (isDowned(defender)) {
            entries.push(entry(`${defender.name} is down.`, 'success'));
            /* The quarter and the floor as well as the experience — see `creditDefeat`. */
            entries.push(...creditDefeat(defender));
        }

        onCharacterChange(defender);

        const updated: MapInstance = {
            ...map,
            entities: map.entities.map(e => e.id === defenderEntity.id
                ? { ...e, incapacitated: isDowned(defender) }
                : e)
        };

        flashImpacts({
            [activeEntity.id]: 'strike',
            [partnerId]: 'strike',
            [defenderEntity.id]: result.hit ? 'hit' : 'miss'
        });

        append(...entries);
        commitMap(updated);

        // Both partners have now acted.
        const afterPartner = spendPartnerAction(spendAction(turnState), partnerId);

        const outcome = getEncounterOutcome(afterPartner, charactersById);
        if (outcome.over) {
            setTurnState(null);
            append(entry(
                outcome.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                outcome.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        setTurnState(afterPartner);
    }, [showAction, creditDefeat, map, grid, activeEntity, turnState, dualTechs, charactersById, items, append,
        commitMap, flashImpacts, onCharacterChange]);

    /**
     * Shove an adjacent enemy away, and into whatever is behind them (§7.2).
     *
     * Costs the action but deals no damage of its own — the whole value is in where they
     * end up. That is the charter's "multiple solutions" rule made concrete: an encounter
     * the party is losing on damage can still be won on position.
     */
    const shoveAt = useCallback((target: Position) => {
        if (!map || !grid || !activeEntity || !activeCharacter) return;
        if (turnState && !turnState.actionAvailable) return;

        const victim = grid.entityAt(target);
        if (!victim || victim.faction === activeEntity.faction) return;
        if (!isAdjacent(activeEntity.position, target)) return;

        const victimCharacter = charactersById.get(victim.characterId);
        if (!victimCharacter) return;

        showAction(activeEntity.id, 'melee');
        const outcome = resolveShove({
            grid,
            from: activeEntity.position,
            target: victim,
            targetName: victimCharacter.name,
            ignoresTerrain: traitsOf(victimCharacter).ignoresTerrain
        });

        const entries = [entry(outcome.description, outcome.ontoHazard ? 'combat' : 'info')];

        // A shove with nowhere to go costs nothing. Spending a turn on a silent no-op is
        // the kind of dead end the charter rules out.
        if (!outcome.moved) {
            append(...entries);
            return;
        }

        if (outcome.damage > 0) {
            victimCharacter.currentHealth = Math.max(0, victimCharacter.currentHealth - outcome.damage);
            onCharacterChange(victimCharacter);
            entries.push(entry(
                `${victimCharacter.name} takes ${outcome.damage} from the fall.`,
                'combat'
            ));
            if (isDowned(victimCharacter)) {
                entries.push(entry(`${victimCharacter.name} is down.`, 'success'));
                entries.push(...creditDefeat(victimCharacter));
            }
        }

        const updated: MapInstance = {
            ...map,
            entities: map.entities.map(e => e.id === victim.id
                ? { ...e, position: outcome.destination, incapacitated: isDowned(victimCharacter) }
                : e)
        };

        flashImpacts({
            [activeEntity.id]: 'strike',
            [victim.id]: outcome.ontoHazard ? 'hit' : 'miss'
        });

        append(...entries);

        /* Shoving somebody down a stair is a hostile act, and it starts the fight. */
        commitMap(turnState
            ? updated
            : maybeBeginEncounter(updated, { by: activeEntity, on: victim }));

        if (!turnState) return;

        const outcomeAfter = getEncounterOutcome(spendAction(turnState), charactersById);
        if (outcomeAfter.over) {
            setTurnState(null);
            append(entry(
                outcomeAfter.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                outcomeAfter.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        setTurnState(spendAction(turnState));
    }, [showAction, creditDefeat, map, grid, activeEntity, activeCharacter, turnState, charactersById, append,
        commitMap, flashImpacts, onCharacterChange,
        maybeBeginEncounter]);

    const canStrikeAt = useCallback((clicked: Position): boolean => {
        if (!grid || !activeEntity || !activeCharacter) return false;
        /* At whatever part of it is nearest — a gargantuan creature is four cells (`Footprint`). */
        const who = grid.entityAt(clicked);
        const target = who ? nearestCellOf(who, activeEntity.position) : clicked;
        return canStrike(
            grid, activeEntity.position, target, reachOf(getEquippedWeapon(activeCharacter, items))
        );
    }, [grid, activeEntity, activeCharacter, items]);

    const attackAt = useCallback((clicked: Position) => {
        if (!map || !grid || !activeEntity || !activeCharacter) return;
        if (turnState && !turnState.actionAvailable) return;

        const defenderEntity = grid.entityAt(clicked);
        if (!defenderEntity || defenderEntity.faction === activeEntity.faction) return;

        /*
         * Aimed at the part of it nearest the attacker, wherever it was clicked. One cell for
         * nearly everything; for a gargantuan creature, its flank is in reach even when the
         * cell clicked was its far shoulder (`Footprint.nearestCellOf`).
         */
        const target = nearestCellOf(defenderEntity, activeEntity.position);

        /*
         * As far as the weapon reaches, along a line something could actually travel.
         *
         * This was `isAdjacent`, which is the right rule for a sword and the reason a bow was
         * a stick with a better damage die. `canStrike` is adjacency for a melee weapon and
         * the **same unobstructed line that decides what can be seen** for anything else — so
         * a wall the party is hiding behind stops their arrows too, and one rule covers both
         * halves of a fight.
         */
        const weapon = getEquippedWeapon(activeCharacter, items);
        const reach = reachOf(weapon);
        if (!canStrike(grid, activeEntity.position, target, reach)) return;

        const defender = charactersById.get(defenderEntity.characterId);
        if (!defender) return;

        showAction(activeEntity.id, 'melee');
        const result: AttackResult = resolveAttack({
            attacker: activeCharacter,
            defender,
            items,
            /* Who else is already on them — see `engagedWith`. */
            alliesEngaged: engagedWith(
                map.entities, target, activeEntity.faction, activeEntity.id
            ),
            /* And whether the thing is between two of you — see `flankedFrom`. */
            flanked: flankedFrom(
                map.entities, activeEntity.position, target,
                activeEntity.faction, activeEntity.id
            ),
            /* And how far they came to swing — see `TurnState.movedThisTurn`. */
            movedCells: turnState?.movedThisTurn ?? 0,
            /* And whether it is a swing or a shot — see `attackSkillOf`. */
            distance: stride(activeEntity.position, target)
        });

        const entries = [entry(result.description, result.hit ? 'combat' : 'info'), ...traitLines(result, 'info', defender.name)];

        /*
         * And the thing that parries answers.
         *
         * Resolved here rather than inside `resolveAttack`, which would have to call
         * itself — and a riposte that can riposte a riposte is a loop with a fight in
         * it. One counter-blow, and it is not asked again.
         *
         * Melee only, which is checked here because this is where the positions are: a
         * creature cannot answer an arrow it never reached.
         */
        if (result.riposte && !result.hit && stride(activeEntity.position, target) <= 1) {
            const answer = resolveAttack({ attacker: defender, defender: activeCharacter, items });
            entries.push(entry(`${defender.name} answers — ${answer.description}.`, 'danger'));
            onCharacterChange(activeCharacter);
        }

        // Both ends of the exchange flash: who swung, and what came of it.
        flashImpacts({
            [activeEntity.id]: 'strike',
            [defenderEntity.id]: result.hit ? 'hit' : 'miss'
        });

        /*
         * And a shot draws its flight, so the player can see where it came from.
         *
         * Only for a ranged blow: a sword has nothing to draw between two cells that touch,
         * and a stroke on the one cell in between would be a stroke on the attacker.
         */
        if (isRanged(weapon) && stride(activeEntity.position, target) > 1) {
            flashTracer(tracerFor(activeEntity.position, target));
        }

        if (result.defenderDowned) {
            entries.push(entry(`${defender.name} is down.`, 'success'));
            onEnemyDefeated?.({
                raceId: defender.race?.id,
                locationId: session?.currentLocationId,
                id: defender.id
            });

            /*
             * And if that was what the place was about, the place is done.
             *
             * Matched on the **name**, which is the one thing a boss has that nothing
             * else on the floor does — `placeBoss` writes `"{name}, {epithet}"` and
             * `bossTitle` builds the same string from the same goal, so the comparison
             * is between two readings of one record rather than between two guesses.
             */
            /*
             * And if they held a quarter, the quarter is yours.
             *
             * Before the boss check rather than after, because they are different scales
             * of the same event and a captain is the commoner one — putting the rarer
             * case first would read as the special case being the rule.
             */
            const quarter = session?.captains?.[defender.id];
            if (quarter) {
                onQuarterCleared?.(quarter);
                entries.push(entry(
                    `Their quarter of this floor is yours.`,
                    'success'
                ));
            }

            const here = session?.currentLocation;
            if (here?.kind === 'dungeon') {
                const goal = goalFor(here, monsterRoster());
                if (goal && bossTitle(goal) === defender.name) {
                    onLocationCleared?.(here.id);
                    entries.push(entry(`${startingWith(here.name)} is finished. ${goal.title} — done.`, 'success'));
                }
            }
            entries.push(...freeRelic(defender));

            /* And whatever it does on the way down — see `resolveDeathBurst`. */
            const burst = resolveDeathBurst(
                defenderEntity, defender, map.entities, charactersById, items
            );
            if (burst.entries.length > 0) {
                entries.push(...burst.entries);
                flashImpacts(burst.struck);
                map.entities.forEach(e => {
                    const hurt = charactersById.get(e.characterId);
                    if (hurt) onCharacterChange(hurt);
                });
            }

            entries.push(...takeSpoils(defenderEntity.id, defender, activeCharacter));
        }

        const updated: MapInstance = {
            ...map,
            entities: map.entities.map(e =>
                e.id === defenderEntity.id ? { ...e, incapacitated: isDowned(defender) } : e
            )
        };

        onCharacterChange(defender);
        append(...entries);

        /*
         * And if there was no fight, there is one now.
         *
         * This is the whole of the reported bug: outside the turn loop the guard two
         * hundred lines up — `turnState && !turnState.actionAvailable` — checks nothing,
         * because there is no turn to have spent. So the swing was free, and so was the
         * next one, and the creature died without ever acting.
         */
        commitMap(turnState
            ? updated
            : maybeBeginEncounter(updated, { by: activeEntity, on: defenderEntity }));

        if (!turnState) return;

        /*
         * A killing blow ends the fight here, rather than waiting for "End turn".
         *
         * Only `finishTurn` used to test for an outcome, so downing the last monster left
         * the turn state standing until the player passed a turn they had no reason to
         * pass — and everything keyed off being in combat, the tactical zoom included,
         * stayed on with nothing left to fight.
         */
        const outcome = getEncounterOutcome(spendAction(turnState), charactersById);
        if (outcome.over) {
            setTurnState(null);
            append(entry(
                outcome.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                outcome.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        setTurnState(spendAction(turnState));
    }, [showAction, map, grid, activeEntity, activeCharacter, turnState, charactersById, items, append,
        commitMap, flashImpacts, flashTracer, onCharacterChange, takeSpoils, onEnemyDefeated, session?.currentLocationId,
        onLocationCleared, session?.currentLocation,
        onQuarterCleared, session?.captains, maybeBeginEncounter]);


    /**
     * Spells the active character could cast, and why they could not.
     *
     * Read from the catalogue by id rather than from the character, because a spell is an
     * authored asset the player may have edited since the character learnt it — `knownSpells`
     * holds ids for exactly this reason.
     */
    const spells = useMemo(() => {
        if (!actorCharacter) return [];
        return castableSpellsFor(actorCharacter).map(spell => ({
            spell,
            refusal: turnState && !turnState.actionAvailable
                ? 'Already acted this turn.'
                : refusalFor(actorCharacter, spell),
            reading: describeSpell(spell)
        }));
        /* A fight changes the person and does not make another: only the list of all is new each time.
           Without it the card said "has 0" for minutes to somebody whose focus had come back. */
    }, [actorCharacter, charactersById, turnState]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Weapons the active character is carrying, and which one is in their hand.
     *
     * Read from the **pack** as well as the hand, because swapping is the point: the
     * question a player is asking is *what else could I be holding*, and a list of one
     * does not answer it.
     */
    const weapons = useMemo(() => {
        if (!actorCharacter) return [];

        const held = getEquippedWeapon(actorCharacter, items);
        const carried = (actorCharacter.inventory?.items ?? [])
            .map(slot => items.find(item => item.id === slot.itemId))
            .filter((item): item is Item => item?.category === 'Weapon');

        /* And the one at the back or the belt: a bow while the sword is drawn, and the other way round. */
        const slung = [actorCharacter.equipment?.main_hand, actorCharacter.equipment?.ranged]
            .map(id => items.find(item => item.id === id))
            .filter((item): item is Item => item?.category === 'Weapon');
        const all = [...new Map([...(held ? [held] : []), ...slung, ...carried].map(one => [one.id, one])).values()];

        return all.map(item => ({
            item,
            held: item.id === held?.id,
            reach: reachOf(item)
        }));
    }, [actorCharacter, items]);

    /**
     * Put a different weapon in their hand.
     *
     * **Free**, and deliberately. The only thing a swap could buy is a better match
     * against what is in front of you — reach, or a bound element — and that is a
     * decision worth encouraging rather than taxing. It cannot be used to attack twice,
     * because the action is spent on the attack and not on the drawing.
     *
     * Goes through `equipItem`, so whatever was in the hand goes back to the pack rather
     * than vanishing, and a refusal comes back with a reason.
     */
    const swapWeapon = useCallback((itemId: string) => {
        if (!actorCharacter) return;

        const weapon = items.find(item => item.id === itemId);
        if (!weapon) return;

        const worn = [actorCharacter.equipment?.main_hand, actorCharacter.equipment?.ranged].includes(itemId);
        const other = worn ? withOtherDrawn(actorCharacter) : null;
        const result = other ? { ok: true, character: other, reason: undefined } : equipItem(actorCharacter, weapon);
        if (!result.ok) {
            append(entry(result.reason ?? `${weapon.name} cannot be drawn.`, 'info'));
            return;
        }

        onCharacterChange(result.character);
        append(entry(`${actorCharacter.name} takes up the ${weapon.name}.`, 'info'));
    }, [actorCharacter, items, append, onCharacterChange]);

    /**
     * Shields the active character is carrying, and whether one is up.
     *
     * A shield is filed as `Armor` and routed to `off_hand` by name — `buckler`, `pavise`,
     * `targe`, and the rest of `ARMOR_SLOT_RULES` — so it competes with a second weapon for
     * the same hand, which is the whole of the decision. `armourOf` sums `armorValue` over
     * everything worn, so raising one already changes what a blow does; nothing in play
     * could raise one.
     *
     * Asked by slot rather than by name, because the name rule already lives in one place
     * and a second copy of a keyword list is a second copy that goes stale.
     */
    const shields = useMemo(() => {
        if (!actorCharacter) return [];

        const inHand = actorCharacter.equipment?.off_hand;
        const up = inHand ? items.find(item => item.id === inHand) : undefined;

        const carried = (actorCharacter.inventory?.items ?? [])
            .map(slot => items.find(item => item.id === slot.itemId))
            .filter((item): item is Item =>
                item !== undefined
                && item.category !== 'Weapon'
                && getValidSlotsForItem(item).includes('off_hand'));

        const all = up && up.category !== 'Weapon'
            ? [up, ...carried.filter(one => one.id !== up.id)]
            : carried;

        return all.map(item => ({
            item,
            held: item.id === up?.id,
            armour: item.armorValue ?? 0
        }));
    }, [actorCharacter, items]);

    /**
     * Raise a shield, or lower the one that is up.
     *
     * **Free**, like drawing a weapon and for the same reason: what it buys is a better
     * match against what is in front of you, and taxing that only teaches the player to
     * pick one loadout and stop thinking.
     *
     * A tap on the shield already up **lowers** it, which is where this differs from the
     * weapon row. A weapon row can disable what is in hand because there is no useful state
     * with nothing held — but a free off hand is a real choice, and it is the one a
     * two-handed weapon needs. Without a way back the row would be a trap: raise a buckler
     * once and the greatsword is unreachable for the rest of the run.
     */
    const swapShield = useCallback((itemId: string) => {
        if (!actorCharacter) return;

        const shield = items.find(item => item.id === itemId);
        if (!shield) return;

        if (actorCharacter.equipment?.off_hand === itemId) {
            const lowered = unequipSlot(actorCharacter, 'off_hand');
            if (!lowered.ok) return;

            onCharacterChange(lowered.character);
            append(entry(`${actorCharacter.name} lowers the ${shield.name}.`, 'info'));
            return;
        }

        const raised = equipItem(actorCharacter, shield, 'off_hand');
        /* It is of no use on the back: with a bow in hand, raising it means the blade as well. */
        const result = raised.ok ? { ...raised, character: { ...raised.character, drawn: 'melee' as const } } : raised;
        if (!result.ok) {
            append(entry(result.reason ?? `${shield.name} cannot be raised.`, 'info'));
            return;
        }

        onCharacterChange(result.character);
        append(entry(`${actorCharacter.name} raises the ${shield.name}.`, 'info'));
    }, [actorCharacter, items, append, onCharacterChange]);

    const focus = useMemo(() => (actorCharacter
        ? { now: focusOf(actorCharacter), most: maxFocusOf(actorCharacter) }
        : null), [actorCharacter, charactersById]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * Cast a known spell at a cell.
     *
     * Deliberately shaped like `attackAt`, because from the turn loop’s point of view it *is*
     * an attack: it costs the action, it can down its target, and it ends the fight if that was
     * the last one standing. What differs is what decides the outcome, and that lives in
     * `Casting.ts` rather than here.
     *
     * Single-target only. Shapes are Step 3, and a step that reaches into the next one is a
     * step that cannot be the place we stop.
     */
    const coverageOf = useCallback((spellId: string, at: Position): Position[] => {
        if (!grid || !actorEntity || !actorCharacter) return [];

        const spell = castableSpellsFor(actorCharacter).find(candidate => candidate.id === spellId);
        if (!spell) return [];
        if (!canAim(grid, actorEntity.position, at, spell)) return [];

        return cellsCovered(
            spell.shape,
            actorEntity.position,
            aimFor(spell, actorEntity.position, at),
            grid
        );
    }, [grid, actorEntity, actorCharacter]);

    /*
     * The forecasts — `docs/Combat-Experience.md`, 3c. Built from exactly what `attackAt` and
     * `deliverSpell` hand the rules, so the numbers are the rules' own.
     */
    const forecastAt = useCallback((target: Position, from?: Position, moved = 0): Forecast | null => {
        if (!map || !grid || !activeEntity || !activeCharacter) return null;
        const foe = grid.entityAt(target);
        if (!foe || foe.incapacitated || foe.faction === activeEntity.faction || foe.faction === 'neutral') return null;
        const defender = charactersById.get(foe.characterId);
        if (!defender) return null;

        const at = from ?? activeEntity.position;
        const placed = map.entities.map(e => (e.id === activeEntity.id ? { ...e, position: at } : e));
        return forecastBlow({
            attacker: activeCharacter,
            defender,
            items,
            alliesEngaged: engagedWith(placed, target, activeEntity.faction, activeEntity.id),
            flanked: flankedFrom(placed, at, target, activeEntity.faction, activeEntity.id),
            movedCells: (turnState?.movedThisTurn ?? 0) + moved,
            distance: stride(at, target)
        });
    }, [map, grid, activeEntity, activeCharacter, charactersById, items, turnState?.movedThisTurn]);

    const forecastSpellAt = useCallback((spellId: string, at: Position) => {
        if (!grid || !actorEntity || !actorCharacter) return [];
        const spell = castableSpellsFor(actorCharacter).find(candidate => candidate.id === spellId)
            ?? spellById(spellId);
        if (!spell) return [];
        return distinctEntities(coverageOf(spell.id, at)
            .map(cell => grid.entityAt(cell))
            .filter((one): one is MapEntity => one !== null && !one.incapacitated))
            .flatMap(one => {
                const character = charactersById.get(one.characterId);
                if (!character) return [];
                const forecast = forecastSpell({
                    caster: actorCharacter,
                    spell,
                    target: {
                        character,
                        friendly: one.faction === actorEntity.faction,
                        self: one.id === actorEntity.id
                    },
                    items
                });
                return forecast ? [{ entityId: one.id, name: character.name, forecast }] : [];
            });
    }, [grid, actorEntity, actorCharacter, charactersById, items, coverageOf]);

    /**
     * Everything that happens once something magical is aimed at a cell.
     *
     * Shared by `castAt` and `useAt`, because a spell and a potion differ in **what is
     * spent** and in nothing else: the same shape covers the same ground, the same saves are
     * rolled, the same people fall over and the same fight ends. A second copy of this would
     * be a hundred lines to keep in step for ever, and the first thing to drift would be
     * something nobody notices — an area spell from a scroll not downing a second goblin.
     *
     * `deliver` is handed the targets and returns what happened, which is the one line that
     * differs: `castSpell` for a caster, `useItem` for a wand.
     */
    const deliverSpell = useCallback((
        spell: Spell,
        target: Position,
        deliver: (targets: CastTarget[]) => CastResult
    ) => {
        if (!map || !grid || !actorEntity || !actorCharacter) return;

        /*
         * The same line a bow needs — unless it is cast on yourself.
         *
         * `canAim` is adjacency for a touch spell, an unobstructed line for anything thrown,
         * and *always true* for a `self` spell, whose click is a direction rather than a
         * target. A wall that stops an arrow still stops a bolt: one rule, and no second
         * notion of reach to keep in step with the first.
         */
        if (!canAim(grid, actorEntity.position, target, spell)) return;

        /* `Lamplit Eyes` clicked on a goblin is still cast on yourself. */
        const aim = aimFor(spell, actorEntity.position, target);

        /*
         * Aiming is checked on the cell the player picked; the shape decides the rest.
         *
         * A single-target spell still refuses a wrong-sided target — pointing a cure at a
         * goblin is a slip, not a tactic. An **area** spell is aimed at ground and may legally
         * be aimed at an empty cell, so it asks nothing about who is standing where. That is
         * the whole difference between the two, and it is one `if`.
         */
        const aimedAt = grid.entityAt(aim);
        if (spell.shape.kind === 'single') {
            if (!aimedAt) return;
            const friendly = aimedAt.faction === actorEntity.faction;
            if (spell.targets === 'enemies' && friendly) return;
            if (spell.targets === 'allies' && !friendly) return;
        }

        const covered = cellsCovered(spell.shape, actorEntity.position, aim, grid);

        /*
         * Everyone standing on covered ground, the caster and the party included.
         *
         * `castSpell` decides what each of them catches: fire burns whoever is in it, a
         * blessing goes to your own. Downed members are skipped — a fireball over a body is
         * not an event, and it would end the fight by finishing off your own fallen.
         */
        /* Each creature once, however many of a gargantuan's cells the area covers. */
        const struckEntities = distinctEntities(covered
            .map(cell => grid.entityAt(cell))
            .filter((entity): entity is MapEntity => entity !== null && !entity.incapacitated));

        const targets: CastTarget[] = struckEntities
            .map((entity): CastTarget | null => {
                const character = charactersById.get(entity.characterId);
                return character
                    ? {
                        character,
                        friendly: entity.faction === actorEntity.faction,
                        self: entity.id === actorEntity.id
                    }
                    : null;
            })
            .filter((target): target is CastTarget => target !== null);

        const result = deliver(targets);

        /*
         * A refusal costs nothing.
         *
         * No focus, no action, no turn — the rule `Hazards.ts` already follows for a shove
         * with nowhere to push. A cast that appeared to work and did not would be worse than
         * one that says plainly why it cannot.
         */
        if (!result.ok) {
            append(entry(result.refusal ?? 'Nothing happens.', 'info'));
            return;
        }

        showAction(actorEntity.id, 'cast');
        const entries = result.entries.map(line => entry(line, 'combat'));

        /* Every tile the spell touched flashes, so an area reads as an area. */
        const flashes: Record<string, ImpactKind> = { [actorEntity.id]: 'strike' };
        struckEntities.forEach(entity => {
            const hit = result.outcomes.some(outcome =>
                outcome.targetId === entity.characterId
                && (outcome.damage > 0 || outcome.healed > 0 || outcome.applied));
            flashes[entity.id] = hit ? 'hit' : 'miss';
        });
        flashImpacts(flashes);

        // A thrown spell draws its flight, for the reason an arrow does: damage that arrives
        // from nine cells away in the dark is otherwise unreadable.
        if (isRangedSpell(spell) && stride(actorEntity.position, aim) > 1) {
            flashTracer(tracerFor(actorEntity.position, aim));
        }

        /*
         * And the ground it covered lights up.
         *
         * Built from `covered` — the cells the cast **actually resolved against** — rather
         * than recomputed from the shape. Two ways of working out the same thing eventually
         * disagree, and an animation that disagrees with the resolver is a lie about what
         * just happened.
         */
        flashEffects({
            ...marksFor(
                covered, spell.shape, actorEntity.position, aim, elementOf(spell.payloads)
            ),
            /*
             * And a mark on the caster, which an area spell badly needs: a fireball fills
             * six cells and says nothing at all about who threw it.
             */
            [`${actorEntity.position.x},${actorEntity.position.y}`]: {
                glyph: '✧',
                element: elementOf(spell.payloads),
                ring: 0,
                shape: 'single'
            }
        });

        /*
         * Focus is spent here rather than in `castSpell`, which owns resolution and not the
         * character record. The caller that will persist a change is the caller that makes it.
         */
        actorCharacter.focus = focusOf(actorCharacter) - result.focusSpent;
        onCharacterChange(actorCharacter);
        targets.forEach(({ character }) => onCharacterChange(character));

        /*
         * Experience for anything the spell put down, and only for enemies.
         *
         * An area spell can down several at once, which is the first thing in the game that
         * can — so this loops where `attackAt` did not have to.
         */
        let felled = 0;
        targets.forEach(({ character, friendly: onOurSide }) => {
            if (onOurSide || !isDowned(character)) return;
            felled += 1;
            entries.push(entry(`${character.name} is down.`, 'success'));
            entries.push(...creditDefeat(character));

            const reward = calculateMonsterExperienceReward(
                actorCharacter.level,
                character.level,
                COMBAT_EXPERIENCE_BASE
            );
            const levelUp = awardExperience(actorCharacter, reward);
            entries.push(entry(`${actorCharacter.name} gains ${reward} XP.`, 'success'));
            if (levelUp.levelsGained > 0) {
                entries.push(entry(
                    `${actorCharacter.name} reaches level ${levelUp.newLevel}!`,
                    'success'
                ));
            }
        });
        if (felled > 0) onCharacterChange(actorCharacter);

        /*
         * And anything the spell pushed or pulled actually moves.
         *
         * The vision asked for terrain that matters — *kick an enemy into a spike trap* —
         * and `Hazards.resolveShove` has done exactly that for the Shove action since it was
         * written. Routing a `shift` payload through it means `Concussion` throws people
         * onto the spikes, using the code that already knows what a spike is. Until now the
         * payload reported success and moved nobody: a lie in the log.
         *
         * One cell per point of `cells`, re-resolved each step, so a push of three stops
         * dead against a wall at one rather than teleporting through it — and lands on the
         * first hazard it meets rather than skipping over it.
         */
        const shoved: PlayLogEntry[] = [];
        const ground = updatedPositions(map, grid, actorEntity.position, result.outcomes,
            charactersById, shoved);
        entries.push(...shoved);

        /*
         * `incapacitated` is **recomputed** for everyone the spell touched rather than only
         * ever set, because healing can put somebody back on their feet. Before this the only
         * way off the floor was the guild.
         */
        const downedIds = new Set(targets
            .filter(({ character }) => isDowned(character))
            .map(({ character }) => character.id));
        const touchedIds = new Set(targets.map(({ character }) => character.id));

        const updated: MapInstance = layGround(
            {
                ...ground,
                entities: ground.entities.map(e => (touchedIds.has(e.characterId)
                    ? { ...e, incapacitated: downedIds.has(e.characterId) }
                    : e))
            },
            /*
             * The cells the cast **resolved against**, not the shape recomputed.
             *
             * The same rule the blast animation follows, and for the same reason: two
             * ways of working out the same thing eventually disagree, and a fire
             * somewhere other than the fireball is a lie about what just happened.
             */
            covered,
            result.laid ?? []
        );

        /*
         * And anything the spell lit is now lit.
         *
         * `Guiding Light` is a shipped, at-will, zero-focus spell whose entire
         * resolution was the sentence *the dark gives ground*, read by nobody: the
         * `light` payload reported success and did nothing at all. A spell that does
         * nothing is worse than one that does not exist, because the player spends a
         * turn on it.
         *
         * Laid on the **entity** rather than on the ground, because that is what the
         * spell says it is — a steady glow at shoulder height, and it follows.
         */
        const lit = spell.payloads.filter(
            (payload): payload is Extract<typeof payload, { kind: 'light' }> =>
                payload.kind === 'light');

        const glowing = lit.length === 0 ? updated : result.outcomes
            .filter(outcome => outcome.applied === 'light')
            .reduce((instance, outcome) => {
                const entity = instance.entities.find(
                    one => one.characterId === outcome.targetId);
                if (!entity) return instance;

                return lit.reduce(
                    (so, payload) => layGlow(so, entity.id, payload.radius, payload.rounds),
                    instance);
            }, updated);

        append(...entries);

        /*
         * A spell that caught something hostile starts a fight; one that did not, does not.
         *
         * The distinction is the reason this is not simply *casting starts a fight*: a heal
         * on a hurt companion between rooms, or a light cast down a corridor, are the two
         * commonest things anybody casts out of combat and neither is a provocation.
         */
        const provokedBy = turnState
            ? null
            : struckEntities.find(one => one.faction !== actorEntity.faction) ?? null;

        commitMap(provokedBy
            ? maybeBeginEncounter(glowing, { by: actorEntity, on: provokedBy })
            : glowing);

        if (!turnState) return;

        const outcome = getEncounterOutcome(spendAction(turnState), charactersById);
        if (outcome.over) {
            setTurnState(null);
            append(entry(
                outcome.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                outcome.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        setTurnState(spendAction(turnState));
    }, [showAction, creditDefeat, map, grid, actorEntity, actorCharacter, turnState, charactersById, append,
        commitMap, flashImpacts, flashTracer, flashEffects, onCharacterChange,
        updatedPositions, maybeBeginEncounter]);

    const castAt = useCallback((spellId: string, target: Position) => {
        if (!actorCharacter) return;
        if (turnState && !turnState.actionAvailable) return;

        const spell = castableSpellsFor(actorCharacter)
            .find(candidate => candidate.id === spellId);
        if (!spell) return;

        deliverSpell(spell, target, targets =>
            castSpell({ caster: actorCharacter, spell, targets, items }));
    }, [actorCharacter, turnState, items, deliverSpell]);

    /**
     * Magical items the active character is carrying, each with why it cannot be used.
     *
     * Read from the pack rather than from what is equipped: a wand is used out of the hand it
     * is already in, and requiring a slot would mean unequipping a shield to drink a potion.
     */
    const usables = useMemo(() => {
        if (!actorCharacter) return [];

        return (actorCharacter.inventory?.items ?? [])
            .map(entry => items.find(candidate => candidate.id === entry.itemId))
            .filter((item): item is Item => item !== undefined && isUsable(item))
            .map(item => {
                const spell = spellOfItem(item);
                return {
                    item,
                    refusal: turnState && !turnState.actionAvailable
                        ? 'Already acted this turn.'
                        : refusalForItem(actorCharacter, item),
                    reading: spell ? describeSpell(spell) : 'Nothing happens.',
                    charges: item.magic?.use === 'charges'
                        ? chargesOf(actorCharacter, item)
                        : null
                };
            });
    }, [actorCharacter, items, turnState]);

    const useAt = useCallback((itemId: string, target: Position) => {
        if (!actorCharacter) return;
        if (turnState && !turnState.actionAvailable) return;

        const item = items.find(candidate => candidate.id === itemId);
        if (!item?.magic?.spellId) return;

        const spell = spellOfItem(item);
        if (!spell) return;

        /*
         * At no focus cost, whatever the spell normally asks.
         *
         * The item is the cost. A scroll of Fireball that also wanted five focus would be
         * worth less than the spell inside it, and the point of a scroll is that somebody who
         * cannot cast Fireball can use one. `useItem` does the same thing internally; this
         * copy is what the *reach and shape* are read from.
         */
        deliverSpell({ ...spell, focus: 0 }, target, targets =>
            applyItem({ user: actorCharacter, item, targets, items }));
    }, [actorCharacter, turnState, items, deliverSpell]);

    /**
     * Resolve an interactive marker on the party's own cell: open a chest, pick up an item,
     * or recruit a companion found in the world (ADR-009).
     *
     * Contextual by design — there is no "interact mode", the action simply appears when
     * the party is standing on something (charter: contextual learning).
     */
    const searchHere = useCallback((at?: Position, broken = false) => {
        if (!session || !map || !activeEntity || !activeCharacter) return;

        /* What they stand on; in the live world, what they reached for. */
        const marker = findPlacementAt(map, templates, at ?? activeEntity.position);
        if (!marker) return;

        /*
         * A chest that was smashed (`breakOpen`) is a chest that was opened: the same contents, to
         * the same pack, and the same marker spent, so it is found once however it came open. One
         * that was opened before it broke has nothing left to give.
         */
        if (broken && (marker.placement !== 'treasure_chest' || hasBeenResolved(map, marker.id))) return;

        /*
         * A locked thing is shut, and says so rather than doing nothing.
         *
         * Asked before everything below, because everything below is about what the cell
         * gives up and a locked chest gives up nothing. The refusal names both roads out —
         * the pins and the shoulders — because a control that declines without saying what
         * would work is the greyed-button-with-no-explanation fault this project keeps
         * finding, and a chest that simply ignored a click would be worse still: there is
         * nothing on the tile to suggest the game even noticed.
         */
        /* Not asked of one that lies in pieces: breaking it is the second of the two roads, taken with a blade. */
        if (!broken && isLocked(marker, workedCircuits(map))) {
            append(entry(
                'It is locked. Pick it, or put your backs into it.',
                'info'
            ));
            return;
        }

        /*
         * Whether this one has been dealt with before.
         *
         * Only a person can be here twice — everything else stops being found once it is
         * spent. For them it is the difference between saying hello again, which is free,
         * and joining the party again, which is not.
         */
        const already = hasBeenResolved(map, marker.id);

        const markerRng = createRng(session.seed).derive(`marker:${marker.id}`);
        const entries: PlayLogEntry[] = [];

        if (marker.placement === 'lever') {
            /*
             * The one action in the game that does nothing where it is performed.
             *
             * Handled before everything below because everything below is about the
             * cell the party is standing on — what it holds, who is on it, what they
             * find. A lever holds nothing; the whole of it is somewhere else.
             */
            const circuit = circuitOf(marker);
            const answered = circuit ? workCircuit(map, templates, circuit) : null;

            if (!answered || answered.lines.length === 0) {
                entries.push(entry('The lever gives, and nothing on this floor answers.'));
            } else {
                entries.push(entry('The lever gives, heavily.', 'success'));
                answered.lines.forEach(line => entries.push(entry(line, 'success')));
            }

            append(...entries);

            /*
             * Spent, and still drawn.
             *
             * One way on purpose: a lever that could be pulled back is a way to shut a
             * portcullis with the party on the far side of it, which is the hard-fail
             * state the charter has no room for. `DungeonView` keeps a worked lever on
             * the map rather than rubbing it off, because it is the only record there
             * of what the party did to the floor.
             */
            commitMap(markPlacementsConsumed(
                answered ? answered.instance : map,
                [marker.id]
            ));
            return;
        }

        if (marker.placement === 'lore_fragment') {
            /*
             * A piece of the story rather than loot (§7.8).
             *
             * Which fragment this marker holds is a function of where it is, so it is the
             * same on every visit — but fragments already held are skipped, so exploring
             * keeps yielding new story instead of repeating itself.
             */
            const fragment = fragmentAt({
                worldSeed: session.seed,
                locationId: map.locationId,
                depth: map.level,
                position: activeEntity.position,
                archive: session.archive ?? []
            });

            if (!fragment) {
                entries.push(entry('Another scrap of the same story. You have it already.'));
            } else {
                onFragmentFound?.(fragment.id);
                entries.push(entry(`${fragment.title}: ${fragment.text}`, 'success'));
            }
        } else if (marker.placement === 'npc_location') {
            /*
             * Somebody to talk to — and almost never somebody who joins.
             *
             * This used to hand over a companion every single time, which made a town a
             * queue of free party members and filling a roster the work of one afternoon.
             * A companion should be an event you remember. Everyone says something; about
             * one in twenty-five will come with you, and who will is fixed per marker
             * (ADR-005), so it cannot be re-rolled by walking out and back in.
             */
            const role = typeof marker.properties?.role === 'string'
                ? marker.properties.role
                : undefined;

            const turn = spokenTo.current.get(marker.id) ?? 0;
            spokenTo.current.set(marker.id, turn + 1);

            /* Who they are, and who they would be in the party: the same one everybody has seen (`utils/Strangers.ts`). */
            const npc = personAt({
                seed: session.seed, map, marker, turn, name: namesHere.get(marker.id), fresh: { level: activeCharacter.level }
            });
            /* What they say today, and not what a neighbor says (`utils/Greeting.ts`). The woman with the basket has her own four. */
            const greetings = role === 'witness' ? undefined : greetingsHere.current().get(marker.id);
            if (greetings && greetings.length > 0) npc.line = greetings[turn % greetings.length];

            entries.push(entry(`${npc.name}, ${npc.title}: "${npc.line}"`));

            /*
             * Asked, never assumed — and never somebody with a trade to keep.
             *
             * This handed the companion over the moment the conversation ended. Reported as
             * *"Hild, keeper of the chapel, joined the party — I did not invite him. I spoke
             * to him again and another Hild joined."* Two faults:
             *
             * - **Nobody was asked.** Now the panel says they would come, and they join only
             *   if the player takes them up on it (`acceptRecruit`).
             * - **The guard against twice was the marker being spent**, and somebody with a
             *   trade never spends theirs — the chapel has to still have a keeper tomorrow,
             *   see `keeps` below. So every conversation handed over another. Somebody minding
             *   a service now never offers: they have a reason to stay, and taking them would
             *   take the chapel with them. Anybody else offers until they have **left the
             *   map** with the party, which is saved, rather than until first spoken to.
             */
            const service = serviceFor(role);
            const { companion } = npc;
            recruitOffer.current = companion ? { markerId: marker.id, companion } : null;

            /*
             * A shopkeeper is a conversation, not a log line.
             *
             * The innkeeper offered you the room at the back and there was no room; the
             * smith offered to look at your edges and there was nothing to hand him. Where
             * the trade actually does something, the exchange opens a panel and stays open
             * while the player decides.
             */
            setConversation({
                markerId: marker.id,
                name: npc.name,
                title: npc.title,
                line: npc.line,
                role,
                service,
                at: marker.position,
                recruit: companion
                    ? {
                        character: companion,
                        name: companion.name,
                        race: companion.race.name,
                        className: companion.characterClass.name
                    }
                    : undefined
            });

            if (companion && !already) {
                entries.push(entry(`${npc.name} would come with you, if you asked.`, 'success'));
            }
        } else {
            /* As dangerous as the place is, and not as deep as its floor: the first floor of a hard place is no cellar. */
            const below = session.currentLocation?.kind === 'dungeon';
            const danger = levelOnFloor(session.currentLocation, map)
                ?? (below ? templates.get(mapRoomTemplateId(map))?.difficulty : undefined) ?? map.level + 1;
            const inside = below && marker.placement === 'treasure_chest' ? rollChestCoin({ rng: markerRng, difficulty: danger }) : 0;
            const found = marker.placement === 'treasure_chest'
                ? rollChestContents({ rng: markerRng, catalog: items, difficulty: danger })
                : marker.itemId
                    ? items.filter(candidate => candidate.id === marker.itemId)
                    : [rollFloorItem({ rng: markerRng, catalog: items, difficulty: danger })].filter(Boolean) as typeof items;
            unlisted(items, found).forEach(item => onItemMinted?.(item));

            /*
             * And the thing the place was about, if this is where it was.
             *
             * The bottom floor of a `relic` dungeon, in a chest. Not on the floor and not
             * carried by the boss: a chest is the one marker a player *chooses* to open,
             * so the last act of the dungeon is a decision rather than something that
             * happens to them on the way past.
             *
             * Finding it does not finish the place: the goal says *find it and come back
             * up*, and the place is finished when the party walks out carrying it
             * (`useGameSession.leaveLocation`). It used to finish on the chest, with the
             * way back up left undone and unrewarded.
             */
            const here = session.currentLocation;
            const goal = here ? goalFor(here, monsterRoster()) : null;

            const relic = here
                && goal?.kind === 'relic'
                && marker.placement === 'treasure_chest'
                && isDeepestFloor(map, session.mapInstances)
                && !(session.clearedLocationIds ?? []).includes(here.id)
                ? relicItemFor(here, goal)
                : null;
            /* One of it: a second chest down here is a second chest, not a second relic. */
            const party = map.entities
                .filter(one => one.faction === 'party')
                .map(one => charactersById.get(one.characterId))
                .filter((who): who is Character => who !== undefined);

            if (relic && !carriesRelic(party, relic)) {
                found.push(relic);
                onItemMinted?.(relic);
                entries.push(entry(
                    `${relic.name}. Now to carry it up and out of ${here!.name}.`,
                    'success'
                ));
            }

            if (broken) entries.push(entry('The chest breaks open.', 'info'));

            if (found.length === 0 && inside === 0) {
                entries.push(entry('You find nothing of use.'));
            } else {
                /* The same split a body gets — see `items/utils/Coin.ts`. */
                const split = partitionCoin(found);
                const haul = { goods: split.goods, copper: split.copper + inside };

                /* And said over the chest, or the spot where it lay — see `utils/Gains.ts`. */
                announceGains(gainsOf(haul.goods, haul.copper), { cell: marker.position });

                if (haul.goods.length > 0) {
                    let looter = activeCharacter;
                    haul.goods.forEach(item => { looter = addToInventory(looter, item.id, 1); });
                    onCharacterChange(looter);
                    onInventoryChanged?.();
                }

                if (haul.copper > 0) onCoinFound?.(haul.copper);

                entries.push(entry(
                    [
                        haul.goods.length > 0 ? `You find: ${haul.goods.map(item => item.name).join(', ')}.` : '',
                        haul.copper > 0 ? `${formatPrice(asPrice(haul.copper))} ${haul.goods.length > 0 ? 'goes in the purse.' : 'lies in it, and goes in the purse.'}` : ''
                    ].filter(Boolean).join(' '),
                    'success'));
            }
        }

        append(...entries);

        /*
         * Somebody with a trade stays where they are.
         *
         * A marker is consumed when there is nothing left to get from it: a chest is empty,
         * a fragment is read, a stranger in the street has said their piece. A shopkeeper is
         * none of those — the inn has to still be an inn tomorrow, or the town loses its
         * only reason to be revisited. Their stock turns over weekly instead, which is the
         * same answer the guild roster arrived at.
         */
        const keeps = marker.placement === 'npc_location' && serviceFor(
            typeof marker.properties?.role === 'string' ? marker.properties.role : undefined
        ) !== null;

        // `already` short-circuits a commit that would change nothing: a person spoken to twice
        // is spent either way, and writing the map again would persist the session for nothing.
        if (!keeps && !already) {
            commitMap(markPlacementsConsumed(map, [marker.id]));
        }
    }, [session, map, activeEntity, activeCharacter, templates, items, append, commitMap,
        onCharacterChange, onInventoryChanged, onFragmentFound,
        onItemMinted, onCoinFound, namesHere, charactersById]);

    const breakOpen = useCallback((at: Position) => searchHere(at, true), [searchHere]);

    /**
     * Take somebody up on their offer to come along.
     *
     * The one case where a person leaves the cell they were drawn on: the marker is marked
     * departed, which is saved, and that is what stops the same person offering — and joining
     * — again. A party that is full says so and leaves the offer standing; they have not gone
     * anywhere and can be asked again later.
     */
    const acceptRecruit = useCallback(() => {
        const offer = recruitOffer.current;
        if (!offer || !map || !onRecruit) return;

        /* Gone from their cell, in the save that puts them in the party. */
        const leaves = (saved: GameSession): GameSession => {
            const floor = saved.mapInstances.find(one => one.id === map.id);
            return floor
                ? updateMapInstance(saved, markPlacementsDeparted(
                    markPlacementsConsumed(floor, [offer.markerId]), [offer.markerId]))
                : saved;
        };

        /* Written first, so that it stands before what they say as they join (`party/utils/Joining.ts`). */
        const joins = entry(
            `${offer.companion.name} the ${offer.companion.race.name} `
            + `${offer.companion.characterClass.name} joins you.`,
            'success'
        );
        /* `recruitCompanion` saves the record itself, as one of the party. */
        if (!onRecruit(offer.companion, leaves)) {
            append(entry(`${offer.companion.name} would come with you, but your party is full.`, 'info'));
            return;
        }

        append(joins);
        recruitOffer.current = null;
        setConversation(null);
    }, [map, onRecruit, append]);


    /**
     * Read the board at `position` — see `utils/NoticeBoard.ts`.
     *
     * Beside it, or it is too far off to read; either way the click is answered, because a
     * board that ignored being clicked is exactly what it was before.
     */
    const [board, setBoard] = useState<Position | null>(null);
    const closeBoard = useCallback(() => setBoard(null), []);
    const readBoardAt = useCallback((position: Position): boolean => {
        if (!session || !map || !grid || !activeEntity) return false;
        if (grid.cellAt(position)?.type !== 'sign') return false;

        if (stride(activeEntity.position, position) > 1) {
            append(entry('A notice board. Too far off to read — walk up to it.'));
            return true;
        }

        setBoard(position);
        return true;
    }, [session, map, grid, activeEntity, append]);

    const markerHere = useMemo(() => {
        if (!map || !activeEntity) return null;
        const marker = findPlacementAt(map, templates, activeEntity.position);
        if (!marker) return null;
        if (!INTERACTIVE_PLACEMENTS.includes(marker.placement)) return null;

        /* Something nobody has noticed is not something the party can act on. */
        if (marker.placement === 'hidden_cache'
            && !foundSecrets(map).has(`${activeEntity.position.x},${activeEntity.position.y}`)) {
            return null;
        }

        return marker;
    }, [map, activeEntity, templates]);

    const searchableHere = markerHere?.placement ?? null;

    /* ---- Trying a skill on something -------------------------------------- */

    /**
     * What the party can see by.
     *
     * Gear first and magic second, which is the whole reason darkness is allowed to
     * cost anything: a party without a caster would otherwise take the penalty on every
     * check in every dungeon for ever, and torches are three copper.
     */
    /*
     * Night, which a town and a base's surface have: underground it is always dark, and on
     * the road the day is the calendar's. See `Light.isNightInTown` and `Light.keepsHours`.
     */
    const night = map ? keepsHours(map) && isNightInTown(session?.townClock) : false;

    /* And at night the town's own lamps join what the party carries. */
    const lights = useMemo(
        () => (map
            ? [
                /*
                 * And at night, whoever sees best in the dark sees for everyone — see
                 * `partyNightSight`. Underground the eyes go to the fog instead (`Fog.ts`).
                 */
                ...lightsOn(map, charactersById, items,
                    night ? partyNightSight(map, charactersById) : 0),
                /*
                 * The fixed lights: at night under the sky, and always on a layer that says it
                 * is underground — a base's (`MapInstance.underground`), where the party's own
                 * lights are the only thing pushing back the dark.
                 */
                ...(night || map.underground === true ? lampsOn(map, templates) : [])
            ]
            : []),
        [map, charactersById, items, night, templates]
    );

    /**
     * The floor as the party knows it: everywhere they have been, plus what is in
     * front of them right now.
     *
     * The union rather than the stored set alone, and that is not belt-and-braces. The
     * stored set is written by `commitMap`, so on the tick the party *arrives* on a
     * floor — before anybody has moved and before anything has been committed — there
     * is nothing stored at all, and a party would land on a stair in a black screen.
     * Unioning here means the light around them is never a tick behind.
     *
     * `null` above ground: there is no fog in a town, and a set of every cell in a
     * settlement would be a large object rebuilt on every render to say *all of it*.
     *
     * What is in front of them is kept as its own set as well, because the map draws it
     * differently: ground in sight is lit, ground only remembered is dimmed.
     */
    const inView = useMemo(() => {
        if (!map || !grid) return null;
        if (!fogApplies(map, session?.currentLocation?.kind)) return null;
        return inSight(map, grid, charactersById, items);
    }, [map, grid, charactersById, items, session?.currentLocation?.kind]);

    const explored = useMemo(() => {
        if (!map || !inView) return null;

        const known = exploredOn(map);
        inView.forEach(one => known.add(one));
        if (grid) roomAround(map, grid).forEach(one => known.add(one));
        return known;
    }, [map, inView, grid]);

    const lightHere = useMemo(() => {
        if (!map || !isUnderground(map)) return 0;
        return lights.reduce((most, one) => Math.max(most, one.radius), 0);
    }, [map, lights]);

    /**
     * An attempt that takes more than one round — see `force_way`.
     *
     * Held here rather than on the map, because it is a fact about what somebody is
     * *doing*, not about the floor: walking away from a gate you were levering at ends
     * the attempt, which is what it should do and what a saved copy would prevent.
     */
    const [attempt, setAttempt] = useState<{
        useId: string;
        skillId: string;
        at: Position;
        contest: Contest;
    } | null>(null);

    /**
     * What is true around a check at a given cell.
     *
     * `performEnhancedSkillCheck` has taken a `situationalBonus` since it was written
     * and nothing ever supplied one: every check in the game resolved as though the
     * character were standing in a lit, dry, empty room with nobody swinging at them.
     * This is the caller that has a map, so this is where the facts come from.
     */
    /**
     * What is on a belt, if it bears on this particular check.
     *
     * Resolved here rather than in Circumstance, which may not depend on the item
     * catalogue, and asked of **whoever is actually rolling** rather than of whoever is
     * selected. A group attempt hands the roll to the best of them, and it is that
     * character whose lockpicks are in the lock.
     */
    const toolWornBy = useCallback((
        who: Character | null | undefined,
        skillId: string | undefined,
        /** The use being tried, so a trap tool counts at a trap whatever the skill. */
        useId?: string
    ): Surroundings['tool'] => {
        if (!who || !skillId) return undefined;

        const worn = items.find(item => item.id === who.equipment?.utility);
        /*
         * Finding or disarming a trap is helped by a pole or bearings (`traps` in `Tools.ts`)
         * as well as by whatever helps the skill — the better of the two, never both.
         */
        const atTraps = useId === 'disarm_trap' || useId === 'search';
        const by = Math.max(toolBonusFor(worn, skillId), atTraps ? toolBonusFor(worn, 'traps') : 0);

        return worn && by !== 0 ? { name: worn.name, by } : undefined;
    }, [items]);

    const surroundingsAt = useCallback((
        at: Position,
        together: boolean,
        forCheck?: { who: Character | null; skillId: string; useId?: string }
    ): Surroundings => {
        if (!map || !actorCharacter || !actorEntity) return {};

        const helpers = together
            ? map.entities.filter(one =>
                one.faction === 'party'
                && !one.incapacitated
                && one.id !== actorEntity.id
                && stride(one.position, at) <= 1).length
            : 0;

        const outdoors = !isUnderground(map);

        return {
            dark: isDark(map, lights, at, night),
            /*
             * `groundAt` answers `undefined` for bare ground, and this asked `!== null` — true for
             * every cell in the game, so every skill attempt anywhere took the −2 for burning
             * ground. Seen in a playtest as Medicine in a gaol cell *"on ground that is trying to
             * hurt you"*, failing by one.
             */
            hazardous: groundAt(map, actorEntity.position) !== undefined
                || groundAt(map, at) !== undefined,
            engaged: engagedWith(map.entities, actorEntity.position, 'hostile') > 0,
            covered: grid !== null && inCover(grid, actorEntity.position),
            outdoors,
            /*
             * Only where there is a sky, and only where the save knows where it is.
             *
             * A settlement written before the snapshot carried its position simply has no
             * weather in its streets, which is the right way for this to be absent: no
             * modifier at all, rather than a guessed one.
             */
            weather: outdoors && session?.currentLocation?.position
                ? weatherAt({
                    worldSeed: session.seed,
                    day: session.dayNumber ?? 1,
                    position: session.currentLocation.position,
                    biome: (session.currentLocation.biome ?? 'plains') as Biome
                }).id
                : undefined,
            wounded: activeInjuries(actorCharacter).length > 0,
            helpers,
            tool: toolWornBy(forCheck?.who, forCheck?.skillId, forCheck?.useId),
            /* And their social item, asked of the same person — see `SocialItems.ts`. */
            social: socialWornBy(forCheck?.who, forCheck?.skillId, items)
        };
    }, [map, actorCharacter, actorEntity, lights, night, grid, session, toolWornBy, items]);

    /** What a target at this cell is, for the table to look at. */
    const targetFor = useCallback((at: Position): SkillTarget | null => {
        if (!map) return null;

        const entity = map.entities.find(one =>
            one.position.x === at.x && one.position.y === at.y);

        return targetAt({
            at,
            marker: findPlacementAt(map, templates, at),
            entity: entity ?? null,
            who: entity ? charactersById.get(entity.characterId) ?? null : null
        });
    }, [map, templates, charactersById]);

    const skillOffersAt = useCallback((at: Position): Offered[] => {
        if (!map || !actorCharacter || !actorEntity) return [];

        /* Out of reach is out of the question: a skill is used on something to hand. */
        if (stride(actorEntity.position, at) > SKILL_REACH) return [];
        /* Live, a whole party can stand on one cell: see `SkillAim.ts`. */
        if (live) return offersAt({ map, templates, charactersById, actor: actorCharacter, self: actorEntity }, at);

        const target = targetFor(at);
        if (!target) return [];

        const entity = map.entities.find(one =>
            one.position.x === at.x && one.position.y === at.y);

        return usesAgainst(target, {
            map,
            templates,
            actor: actorCharacter,
            from: actorEntity.position,
            friendly: entity ? entity.faction === 'party' : undefined
        });
    }, [map, templates, charactersById, actorCharacter, actorEntity, targetFor, live]);

    const circumstancesAt = useCallback((at: Position, skillId: string) => {
        if (!actorCharacter) return [];
        const use = SKILL_USES.find(one => one.skills.includes(skillId));
        return modifiersFor({
            character: actorCharacter,
            skillId,
            around: surroundingsAt(at, use?.together === true, { who: actorCharacter, skillId, useId: use?.id })
        }).reasons;
    }, [actorCharacter, surroundingsAt]);

    /**
     * Try a skill on something.
     *
     * One roll, or one round of several — a `force_way` is a contest, because one die
     * deciding whether six people can lift a gate is a die pretending to be a decision.
     *
     * What a success *does* is a word from the table (`SkillUses.ts`) and every one of
     * those words is a mechanism the game already has: a trap is spent the way a
     * searched chest is spent, a gate is lifted the way a lever lifts it, a secret is
     * found the way walking past finds it. Nothing here is a second system.
     *
     * In the live world `pointed` is only where they look, and what is meant is found from there
     * (`SkillAim.ts`). Where it cannot be tried, that is said: a button that does nothing and says
     * nothing looks broken.
     */
    const attemptSkill = useCallback((useId: string, skillId: string, pointed: Position) => {
        const use = skillUseById(useId);
        const skill = SKILLS[skillId];
        if (!session || !map || !actorEntity || !actorCharacter || !grid || !use || !skill) return;
        if (turnState && !turnState.actionAvailable) {
            append(entry(`${actorCharacter.name} has already acted this turn.`, 'info'));
            return;
        }

        const entity = map.entities.find(one =>
            one.position.x === pointed.x && one.position.y === pointed.y);
        const field = { map, templates, charactersById, actor: actorCharacter, self: actorEntity };
        const clicked = live ? null : targetFor(pointed);
        const aimed = live ? aimSkill(use, field, pointed) : clicked && {
            target: clicked,
            context: {
                map,
                templates,
                actor: actorCharacter,
                from: actorEntity.position,
                friendly: entity ? entity.faction === 'party' : undefined
            }
        };

        if (!aimed || !use.applies(aimed.target, aimed.context)) {
            append(entry(live ? nothingFor(use, field) : `${use.name}: there is nothing to try that on there.`, 'info'));
            return;
        }
        const { target, context } = aimed;
        const at = target.at;

        /*
         * Who makes the roll.
         *
         * For something the party does together, the best of them at it leads and the
         * others hold the rope — see `groupAttempt`. The alternative, everyone rolling
         * and successes counted, makes a party’s worst member the reason it fails,
         * which is the weak-link rule the charter rules out.
         */
        const standing = map.entities
            .filter(one => one.faction === 'party' && !one.incapacitated)
            .map(one => charactersById.get(one.characterId))
            .filter((who): who is Character => who !== undefined);

        const group = use.together ? groupAttempt(standing, skillId) : null;
        const roller = group?.leader ?? actorCharacter;

        const around = surroundingsAt(at, use.together === true, { who: roller, skillId, useId: use.id });
        const modifiers = modifiersFor({ character: roller, skillId, around });
        const unlit = around.dark === true && lights.length === 0;

        showAction(actorEntity.id, 'skill');

        /* Against the use's difficulty, on the one scale every check uses — see `rollAgainst`. */
        const check = performDifficultyCheck({
            checker: createEnhancedCharacterParticipant(
                roller, skill.attribute, skillId, 0, modifiers.total, items),
            difficulty: use.difficulty(target, context),
            description: use.name,
            character: roller
        });

        const entries: PlayLogEntry[] = [];

        /*
         * The arithmetic, out loud.
         *
         * A modifier the player cannot see is indistinguishable from the dice being
         * unkind, which is the charter’s clarity rule — and it is the whole reason
         * every circumstance carries a sentence rather than only a number.
         */
        /* In points on the die, as the total is, so the sentence adds up. */
        const said = modifiers.reasons.length > 0
            ? ` (${modifiers.reasons.map(one =>
                `${one.because} ${one.by > 0 ? '+' : '−'}${Math.abs(one.by) * CHECK_STEP}`).join(', ')})`
            : '';

        entries.push(entry(
            `${roller.name} tries ${skill.name} — ${describeRoll(check.rolled)}${said}.`,
            'info'
        ));

        /*
         * Only when something happened.
         *
         * `formatSkillProgressionMessage` produces a line either way, and the other line is
         * **`Medicine did not level up (22.0% chance, rolled 90.5)`** — a debugging readout,
         * shown to players, after every check in the game. Eight attempts at a wound put
         * eight of them in the log around three sentences that mattered, which is how a log
         * teaches somebody to stop reading it.
         *
         * Filtered here rather than in the formatter, which is a formatter: a caller that
         * genuinely wants the near-misses can still ask for them.
         */
        if (check.skillProgression?.skillUsed?.leveledUp) {
            (check.skillProgression.progressionMessages ?? [])
                .forEach(line => entries.push(entry(line, 'success')));
        }

        /* The picture of a dungeon is never black, so somebody has to say why their hands are in the dark. Once a floor. */
        if (unlit && toldOfDark.current !== map.id) {
            toldOfDark.current = map.id;
            entries.push(entry('Nobody here carries a light. A torch or a lantern in anybody’s pack would help, or a spell that shines.', 'info'));
        }

        /* ---- a contest, where it takes more than a moment ---------------- */
        if (use.rounds) {
            const same = attempt
                && attempt.useId === useId
                && attempt.at.x === at.x && attempt.at.y === at.y;

            const running = same && attempt
                ? attempt.contest
                : beginContest(use.difficulty(target, context), use.rounds);

            const pressed = pressOn(running, check.margin, use.name);
            const state = contestState(pressed);

            if (state === 'going') {
                entries.push(entry(
                    /* "It shifts. 0 of 17" was said of a lock that had not moved. */
                    `${pressed.made > 0 ? `It shifts. ${pressed.made} of ${pressed.needed},` : 'It does not give yet,'}`
                    + ` ${pressed.left} more ${pressed.left === 1 ? 'try' : 'tries'} in you.`,
                    'info'
                ));
                setAttempt({ useId, skillId, at, contest: pressed });
                append(...entries);
                /* A round of effort is a round: it costs the action like anything else. */
                if (turnState) setTurnState(spendAction(turnState));
                return;
            }

            setAttempt(null);

            if (state === 'lost') {
                entries.push(entry(use.lost, 'danger'));
                append(...entries);
                if (turnState) setTurnState(spendAction(turnState));
                return;
            }
        } else if (!check.success) {
            setAttempt(null);
            entries.push(entry(use.lost, 'info'));

            /*
             * And what failing cost, where it costs anything.
             *
             * Not every use has a price. Searching a wall and finding a wall is a wall;
             * a failure that always hurt would make trying things the wrong move, which
             * is the opposite of what this whole action is for.
             */
            if (use.risky && target.kind === 'marker') {
                entries.push(entry(
                    `${roller.name} sets it off.`,
                    'danger'
                ));
                append(...entries);
                commitMap(markPlacementsConsumed(map, [target.marker.id]));
                if (turnState) setTurnState(spendAction(turnState));
                return;
            }

            append(...entries);
            if (turnState) setTurnState(spendAction(turnState));
            return;
        }

        /* ---- it worked ---------------------------------------------------- */
        entries.push(entry(use.won, 'success'));

        let updated = map;

        if (use.outcome.kind === 'disarm' && target.kind === 'marker') {
            updated = markTrapsDisarmed(updated, [target.marker.id]);
        }

        if (use.outcome.kind === 'reveal') {
            const radius = use.outcome.radius;
            const near = secretsOn(updated, templates).filter(one =>
                Math.max(Math.abs(one.x - at.x), Math.abs(one.y - at.y)) <= radius
                && !foundSecrets(updated).has(`${one.x},${one.y}`));

            if (near.length === 0) {
                entries.push(entry('Nothing here was hiding anything.', 'info'));
            } else {
                updated = recordFound(updated, templates, near);
                entries.push(entry(
                    `${near.length} thing(s) that were not there a moment ago.`,
                    'success'
                ));
            }
        }

        if (use.outcome.kind === 'work') {
            const circuit = circuitAt(updated, templates, at);
            if (circuit) {
                const worked = workCircuit(updated, templates, circuit);
                updated = worked.instance;
                worked.lines.forEach(line => entries.push(entry(line, 'success')));
            }
        }

        if (use.outcome.kind === 'afflict' && target.kind === 'creature') {
            const laid = applyCondition(target.who, {
                id: use.outcome.conditionId,
                name: use.outcome.conditionId,
                rounds: use.outcome.rounds
            });
            entries.push(entry(laid.reason, laid.applied ? 'success' : 'info'));
            onCharacterChange(target.who);
        }

        if (use.outcome.kind === 'mend' && target.kind === 'creature') {
            /* Health, injuries and a poison, said by name — see `mendWith`. */
            entries.push(entry(mendWith(target.who, use.outcome), 'success'));
            onCharacterChange(target.who);

            /*
             * And somebody who was down and has health again is up — on the map too.
             *
             * The 2026-10-10 playtest tended a fallen companion to 58% and she stayed down: not
             * drawn, not able to act, left behind when the party walked, because the token's
             * `incapacitated` was set when she fell and nothing here cleared it.
             */
            const mended = target.who;
            updated = {
                ...updated,
                entities: updated.entities.map(one => one.characterId === mended.id
                    ? { ...one, incapacitated: isDowned(mended) }
                    : one)
            };
        }

        if (use.outcome.kind === 'scout') {
            const radius = use.outcome.radius;

            const near = updated.entities
                .filter(one => one.faction !== 'party'
                    && !one.incapacitated
                    && Math.max(Math.abs(one.position.x - at.x),
                        Math.abs(one.position.y - at.y)) <= radius)
                .map(one => charactersById.get(one.characterId))
                .filter((one): one is Character => one !== undefined);

            /*
             * Counted by what they are rather than listed by name.
             *
             * *Two goblins and something larger* is what reading ground gives you. A list of
             * proper nouns would be the map telling you what it holds, which is what walking
             * into the room is for.
             */
            const byRace = new Map<string, number>();
            near.forEach(one => {
                const race = one.race?.name ?? 'something';
                byRace.set(race, (byRace.get(race) ?? 0) + 1);
            });

            entries.push(entry(
                byRace.size === 0
                    ? 'Nothing has come this way in a long time.'
                    : `Within four paces: ${[...byRace.entries()]
                        .map(([race, count]) => (count === 1 ? withArticle(race) : counted(count, race)))
                        .join(', ')}.`,
                'success'
            ));
        }

        if (use.outcome.kind === 'cleanse' && target.kind === 'creature') {
            const lifted = cleanse(target.who, use.outcome.only);
            entries.push(entry(
                lifted.length > 0
                    ? `${target.who.name} is clear of ${lifted.join(', ')}.`
                    : `${target.who.name} had nothing on them after all.`,
                'success'
            ));
            onCharacterChange(target.who);
        }

        append(...entries);
        commitMap(updated);
        if (turnState) setTurnState(spendAction(turnState));
    }, [showAction, session, map, grid, actorEntity, actorCharacter, turnState, templates, items,
        charactersById, targetFor, surroundingsAt, attempt, append, commitMap,
        onCharacterChange, live]);

    /**
     * Who is standing where, for the map.
     *
     * Deterministic from the session seed and the marker id, exactly as `personHere`
     * is — so the name on the tooltip is the name in the conversation panel, and both
     * survive a reload (ADR-005). Nothing is stored.
     */
    const peopleAt = useMemo(() => {
        const found = new Map<string, { name: string; title: string; role?: string; companion?: Character }>();
        if (!session || !map) return found;

        findPlacements(map, templates).forEach(marker => {
            if (marker.placement !== 'npc_location') return;

            const role = typeof marker.properties?.role === 'string'
                ? marker.properties.role
                : undefined;

            const npc = personAt({ seed: session.seed, map, marker, name: namesHere.get(marker.id) });
            found.set(`${marker.position.x},${marker.position.y}`,
                { name: npc.name, title: npc.title, role, ...(npc.companion ? { companion: npc.companion } : {}) });
        });

        return found;
    }, [session, map, templates, namesHere]);

    const leverSays = useMemo(() => {
        if (!map || markerHere?.placement !== 'lever') return null;
        const circuit = circuitOf(markerHere);
        return circuit ? describeCircuit(map, templates, circuit) : null;
    }, [map, markerHere, templates]);

    const personHere = useMemo(() => {
        if (!session || markerHere?.placement !== 'npc_location') return null;

        if (!map) return null;
        const npc = personAt({ seed: session.seed, map, marker: markerHere, name: namesHere.get(markerHere.id) });

        return { name: npc.name, title: npc.title };
    }, [session, map, markerHere, namesHere]);

    /**
     * Where the party may leave from.
     *
     * Counted across the whole map so the UI can say whether there is a marked way out at
     * all — which matters for the safety valve below.
     */
    const exitCount = useMemo(() => {
        if (!map) return 0;
        let found = 0;
        for (const room of map.rooms) {
            const template = templates.get(room.roomTemplateId);
            if (!template) continue;
            template.cells.forEach(row => row.forEach(cell => {
                if (cell.type === 'exit') found++;
            }));
        }
        return found;
    }, [map, templates]);

    /**
     * Whether this fight is happening on a deck, with the sea on every side.
     *
     * Asked of the *map* rather than of the world tile underneath it, because the rule
     * belongs to the ground the party is standing on — see `DECK_TAG`.
     */
    const atSea = useMemo(
        () => map?.rooms.some(room => isDeckRoom(templates.get(room.roomTemplateId))) === true,
        [map, templates]
    );

    const canLeaveHere = useMemo(() => {
        if (!grid || !activeEntity) return false;

        /*
         * At sea there is nowhere to go until the deck is yours.
         *
         * A deck carries no marked exit and no connection, which would otherwise fall
         * through to the safety valve below and light the Leave button on every cell —
         * so a boarding action could be ended by clicking away from it. Once the fight
         * is over the valve is exactly right: the party sails on from wherever they
         * are standing.
         */
        if (atSea) {
            return live
                ? !map?.entities.some(one => one.faction === 'hostile' && !one.incapacitated)
                : turnState === null;
        }

        /*
         * A map with no marked exit must not trap the party — the charter forbids a
         * hard-fail state, and an older save or a hand-authored room may well have none.
         * Where there is no way marked, any cell will do.
         *
         * **And no way marked means no way at all**, which is the part this got wrong.
         *
         * Only a dungeon's *entrance* floor carries an `exit`; every floor below it is left
         * by the stairway up. Measured when it was reported: 871 of 911 generated floors have
         * no `exit` cell, so this returned `true` on essentially every floor of every dungeon
         * in the game — the Leave button lit up wherever the party happened to be standing,
         * and walking out of floor nine was a click.
         *
         * A floor with a stairway is not a floor with no way out, so the escape hatch now asks
         * the honest question: is there *anything* here to leave by? A connection is a way out.
         * If there is one, the party uses it.
         */
        if (exitCount === 0 && (map?.connections.length ?? 0) === 0) return true;

        if (grid.cellAt(activeEntity.position)?.type === 'exit') return true;

        /*
         * And from anywhere on the land that a base has taken in beyond its first tile. That is open
         * country, a hundred cells from the one way out by the camp; the party comes out where it is.
         */
        const place = session?.currentLocation;
        if (place?.kind === 'base' && map?.level === 0 && place.seed !== undefined) {
            const { x, y } = overlandOffsetAt({ seed: place.seed }, activeEntity.position);
            return (x !== 0 || y !== 0) && !turnState && !map.entities.some(one => one.faction === 'hostile' && !one.incapacitated);
        }

        /*
         * And from anywhere in a dungeon whose way up is clear: nobody stands on this floor or on
         * one above it. All there is to do then is to walk, three or four minutes of empty halls.
         */
        return !turnState && session?.currentLocation?.kind === 'dungeon' && map !== null
            && session.mapInstances.every(floor => floor.locationId !== map.locationId || floor.level > map.level
                || !(floor.id === map.id ? map : floor).entities.some(one => one.faction === 'hostile' && !one.incapacitated));
    }, [grid, activeEntity, exitCount, map, atSea, turnState, live, session?.currentLocation, session?.mapInstances]);

    const onExit = useMemo(() => !!grid && !!activeEntity
        && grid.cellAt(activeEntity.position)?.type === 'exit', [grid, activeEntity]);

    /* ---- A camp on the road ------------------------------------------------------------- */

    /** Whoever is acting, beside the tent or the fire — and not in a fight. */
    const byCampfire = useMemo(() => {
        if (!camp || turnState || !grid || !actorEntity) return false;
        return [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => {
            const type = grid.cellAt({ x: actorEntity.position.x + dx, y: actorEntity.position.y + dy })?.type;
            return type === 'tent' || type === 'campfire';
        }));
    }, [camp, turnState, grid, actorEntity]);

    /**
     * Creatures that have just found the camp, waiting to be known before the fight is begun —
     * `onCharacterChange` adds them to `charactersById` on the next render, and a turn order
     * drawn before then would leave them out of it.
     */
    const ambushing = useRef<string[] | null>(null);

    /**
     * Make camp: roll the night.
     *
     * Rolled from the camp's own map and how many have stood on it, so the same camp rolls the
     * same night on a reload (ADR-005) and a camp made again after a fight is a new night.
     *
     * When something comes, it comes **from the edges** — one cell in from the border, spread
     * round it (`campAmbushSpots`) — as many as an ambush on the road would bring, of the
     * kinds that walk this ground at this time of year, and the tag that says they found a
     * camp. The fight begins once they are known; see `ambushing`.
     */
    const makeCampHere = useCallback((): 'rest' | 'ambush' | null => {
        if (!camp || !map || !byCampfire) return null;
        const rng = createRng(`${map.id}:camp:${map.entities.length}`);
        if (!rng.bool(camp.odds)) return 'rest';

        const room = templates.get(map.rooms[0]?.roomTemplateId ?? '');
        if (!room) return 'rest';
        const party = map.entities.filter(one => one.faction === 'party');
        const count = encounterSize(rng.derive('size'), Math.max(1, party.length));
        const spots = campAmbushSpots(room, map.entities.map(one => one.position), count, rng.derive('spots'));

        const arrivals = spots.map((position, index) => {
            const monster = createBiomeMonster(
                rng.derive(`monster:${index}`), camp.biome, camp.difficulty, ['camp'], camp.season);
            return {
                monster,
                entity: {
                    id: `entity_${monster.id}`,
                    characterId: monster.id,
                    position,
                    roomInstanceId: map.rooms[0].instanceId,
                    faction: 'hostile' as const
                }
            };
        });
        if (arrivals.length === 0) return 'rest';

        arrivals.forEach(({ monster }) => onCharacterChange(monster));
        ambushing.current = arrivals.map(({ monster }) => monster.id);
        commitMap({ ...map, entities: [...map.entities, ...arrivals.map(({ entity }) => entity)] });
        /* Live, each kind brings as many as it is used to (`reinforce`), so nobody is counted here. */
        append(entry(live
            ? `Something has seen the fire: ${[...new Set(arrivals.map(one => one.monster.name))].join(', ')}. They come in out of the dark.`
            : arrivals.length === 1
            ? `Something has seen the fire. ${arrivals[0].monster.name} comes in out of the dark.`
            : `Something has seen the fire. ${arrivals.length} of them come in out of the dark, from every side.`,
        'danger'));
        return 'ambush';
    }, [camp, map, byCampfire, templates, onCharacterChange, commitMap, append, live]);

    /* And once they are known, the fight. */
    useEffect(() => {
        const waiting = ambushing.current;
        if (!waiting || !map || turnState) return;
        if (!waiting.every(id => charactersById.has(id))) return;
        ambushing.current = null;
        commitMap(maybeBeginEncounter(map, undefined, true));
    }, [charactersById, map, turnState, commitMap, maybeBeginEncounter]);

    const defeat = useCallback((entityId: string, victorId: string | null) => {
        if (!session || !map) return;
        const fallen = map.entities.find(one => one.id === entityId);
        const who = fallen ? charactersById.get(fallen.characterId) : undefined;
        if (!fallen || !who || fallen.incapacitated) return;

        const victor = charactersById.get(map.entities.find(one => one.id === victorId)?.characterId ?? '') ?? activeCharacter;
        const said = [entry(`${who.name} is down.`, 'success'), ...creditDefeat(who)];
        if (victor && victor.controlType !== 'monster') said.push(...takeSpoils(fallen.id, who, victor, packWorth(fallen.pack)));
        append(...said);
        onCharacterChange(who);
        /* From the newest save: crediting a kill may just have written to it. */
        commitMap({ ...map, entities: map.entities.map(e => (e.id === entityId ? { ...e, incapacitated: true } : e)) });
    }, [session, map, charactersById, activeCharacter, creditDefeat, takeSpoils, append, onCharacterChange, commitMap]);

    const reinforce = useCallback(() => {
        if (!session || !map) return;
        /* Raiders are as many as the watch counted, whatever their kind is used to (`Raids.raidStrength`). */
        const alone = map.entities.filter(one => one.faction === 'hostile' && one.pack === undefined
            && !siegeRef.current?.raiders.includes(one.characterId));
        if (alone.length === 0 || !alone.every(one => charactersById.has(one.characterId))) return;

        let room = Math.max(0, PACKED_FLOOR - map.entities.filter(one => one.faction === 'hostile').length);
        const packed = new Map(alone.map(one => {
            const first = charactersById.get(one.characterId)!;
            const pack = one.incapacitated ? { count: 1, others: [] }
                : packFor(first, createRng(session.seed).derive(`pack:${one.id}`), room + 1);
            room -= pack.others.length;
            if (pack.others.length > 0) [first, ...pack.others].forEach(onCharacterChange);
            return [one.id, packEntities(one, pack)] as const;
        }));
        onSessionChange(updateMapInstance(session, {
            ...map, entities: map.entities.flatMap(one => packed.get(one.id) ?? [one])
        }), session);
    }, [session, map, charactersById, onCharacterChange, onSessionChange]);

    const breach = useCallback((cells: Position[]) => {
        if (!map || cells.length === 0) return;
        commitMap({ ...map, breached: [...new Set([...(map.breached ?? []), ...cells.map(cell => `${cell.x},${cell.y}`)])] });
    }, [map, commitMap]);

    const setDown = useCallback((down: Set<string>) => {
        if (!map) return;
        const changed = map.entities.some(e => e.faction === 'party' && !!e.incapacitated !== down.has(e.id));
        if (!changed) return;
        commitMap({
            ...map,
            entities: map.entities.map(e => (e.faction === 'party' ? { ...e, incapacitated: down.has(e.id) } : e))
        });
    }, [map, commitMap]);

    /** Move one cell in a direction. Used by the keyboard bindings. */
    const toggleCareful = useCallback(() => {
        setCareful(was => {
            append(entry(was
                ? 'You pick up the pace.'
                : 'You slow down and start watching your footing.', 'info'));
            return !was;
        });
    }, [append]);

    /**
     * The range at which the party is noticed, walking and creeping.
     *
     * Computed from the **whole party** rather than the leader, because that is the rule
     * the awareness path uses: a file moves as quietly as its noisiest member.
     */
    const noticedAt = useMemo(() => {
        const standing = (map?.entities ?? [])
            .filter(e => e.faction === 'party' && !e.incapacitated);

        const party = standing
            .map(e => charactersById.get(e.characterId))
            .filter((who): who is Character => who !== undefined);

        /*
         * In cover only when **all** of them are, which follows the worst-member rule
         * the rest of party concealment uses: one companion out in the open is the one
         * that gets noticed, and the file is noticed with them.
         */
        const covered = grid !== null
            && standing.length > 0
            && standing.every(e => inCover(grid, e.position));

        const range = (quiet: boolean): number => Math.max(
            MINIMUM_NOTICE,
            SIGHT_RANGE - Math.max(0, partyConcealment(party, items, quiet, covered))
        );

        return { now: range(careful), careful: range(true), covered };
    }, [map?.entities, charactersById, items, careful, grid]);

    /**
     * Walk to a chosen cell, one commit, spending a point of movement per step.
     *
     * Combat only. Out of a fight the party walks in single file and each step drags the
     * line along (`advanceTrail`); running six of those in one go would collapse the
     * file into a heap and there is nothing to spend, since movement is unlimited
     * outside a turn. Single-stepping out of combat is also the older deliberate
     * decision — it keeps the overworld and the local map feeling like one game.
     *
     * ## It stops rather than pressing on
     *
     * A route is planned to the cell, then walked **cell by cell**, and it stops early
     * on anything that would matter: a trap springing, or a fight starting. Teleporting
     * to the far end and applying the consequences afterwards would let a character walk
     * through three spike pits and arrive, which is not a move anybody chose.
     */
    /**
     * One step along the way to a cell the party could reach, outside a fight.
     *
     * The map rings every cell within the party's movement as reachable, and clicking one
     * more than a step away did nothing — no step, no line, no refusal — because
     * `moveTo` takes one step at a time on purpose, so that nothing is walked past without
     * a chance to react. This keeps that rule and answers the click: the first step of the
     * route, and the next click takes the next. Clicking a distant enemy already worked
     * this way.
     */
    const stepToward = useCallback((target: Position) => {
        if (!activeEntity || !routingGrid || turnState) return;
        const path = findPath(routingGrid, activeEntity.position, target, undefined, activeEntity.id);
        if (path && path.length > 0) moveTo(path[0]);
    }, [activeEntity, routingGrid, turnState, moveTo]);

    const walkTo = useCallback((target: Position) => {
        if (!session || !map || !grid || !activeEntity || !activeCharacter) return;
        if (!turnState || !routingGrid) return;
        if (activeCombatant(turnState)?.faction !== 'party') return;
        if (movementBudget <= 0) return;

        /*
         * Never onto somebody. A route may pass a companion; it may not end on one.
         *
         * The highlight already leaves occupied cells out, so this is the backstop —
         * and it is the line that makes routing *through* friends safe to allow.
         */
        if (map.entities.some(one =>
            !one.incapacitated
            && one.id !== activeEntity.id
            && one.position.x === target.x
            && one.position.y === target.y)) {
            return;
        }

        const path = findPath(
            routingGrid, activeEntity.position, target, movementBudget, activeEntity.id
        );
        if (!path || path.length === 0) return;

        const entries: PlayLogEntry[] = [];
        let walked = 0;
        let at = activeEntity.position;
        let stopped = false;

        /*
         * Every enemy walked away from gets its blow — `utils/Reactions.ts`. Worked out over
         * the walk up to the first trap, which stops it anyway; a blow that puts the walker
         * down stops it where they fell.
         */
        const trapAt = traitsOf(activeCharacter).ignoresTerrain ? -1
            : path.findIndex(step => isHazard(grid, step, map));
        const stretch = trapAt === -1 ? path : path.slice(0, trapAt + 1);
        const blows = reactToWalk({
            mover: activeEntity, path: stretch, entities: map.entities, charactersById, items,
            grid, reacted: turnState.reacted, readied: turnState.readied
        });
        blows.lines.forEach(line => entries.push(entry(line.text, line.tone)));
        if (blows.lines.length > 0) {
            flashImpacts(blows.struck);
            onCharacterChange(activeCharacter);
        }
        const taken = blows.downed ? stretch.slice(0, blows.walked) : path;

        for (const step of taken) {
            at = step;
            walked += 1;

            /*
             * A trap under a foot stops the walk.
             *
             * The remaining movement is kept — the character has not spent it, they have
             * stopped using it — which is what makes the interruption a cost rather than
             * a punishment.
             */
            if (isHazard(grid, at, map) && !traitsOf(activeCharacter).ignoresTerrain) {
                activeCharacter.currentHealth = Math.max(
                    0, activeCharacter.currentHealth - HAZARD_DAMAGE
                );
                onCharacterChange(activeCharacter);
                flashImpacts({ [activeEntity.id]: 'hit' });
                entries.push(entry(
                    `${activeCharacter.name} steps onto it — ${HAZARD_DAMAGE} damage. `
                    + 'The mechanism is spent.',
                    'danger'
                ));
                stopped = true;
                break;
            }
        }

        if (walked === 0 && !blows.downed) return;

        let updated: MapInstance = {
            ...map,
            entities: map.entities.map(e => (e.id === activeEntity.id
                ? { ...e, position: at, incapacitated: blows.downed ? true : e.incapacitated }
                : e))
        };

        /* A sprung trap is spent — see `isHazard`. */
        if (stopped) {
            const roomHere = grid.roomAt(at);
            if (roomHere) {
                updated = markPlacementsConsumed(
                    updated, [`${roomHere.instanceId}:${at.x},${at.y}`]
                );
            }
        }

        rememberMove();
        setTurnState({ ...spendMovement(turnState, pathCost(grid, taken.slice(0, walked))), reacted: blows.reacted });
        if (entries.length > 0) append(...entries);
        commitMap(maybeBeginEncounter(updated));
    }, [session, map, grid, routingGrid, activeEntity, activeCharacter, turnState,
        movementBudget, commitMap, append, flashImpacts, maybeBeginEncounter,
        onCharacterChange, rememberMove, charactersById, items]);

    const moveBy = useCallback((dx: number, dy: number) => {
        if (!activeEntity) return;
        moveTo({ x: activeEntity.position.x + dx, y: activeEntity.position.y + dy });
    }, [activeEntity, moveTo]);

    /**
     * Step in a direction, attacking instead if an enemy is there.
     * One key does both, which is the roguelike convention and needs no mode switch.
     */
    const stepOrAttack = useCallback((dx: number, dy: number) => {
        if (!map || !activeEntity) return;
        const target = { x: activeEntity.position.x + dx, y: activeEntity.position.y + dy };
        const occupant = map.entities.find(e => !e.incapacitated && occupies(e, target));

        if (occupant && occupant.faction !== activeEntity.faction) attackAt(target);
        else moveTo(target);
    }, [map, activeEntity, attackAt, moveTo]);

    /*
     * Go after an enemy the party cannot hit from where it stands.
     *
     * A click on such an enemy used to become one step towards it, and when that step was into
     * rock, nothing happened and nothing was said: twelve rounds of a playtest passed clicking a
     * goblin behind two boulders. Now, in a fight, the party walks to the cell this turn reaches
     * that has a clear shot, or failing that the one that gets nearest. Out of a fight it is
     * still one step, the click-to-move rule. And when there is nowhere better, it says so.
     */
    /** Where to walk, in a fight, to get at `foe`: a cell with a blow, or failing that nearer. */
    const closingGoal = useCallback((foe: Position): { goal: Position; withShot: boolean } | null => {
        if (!grid || !activeEntity || !activeCharacter) return null;
        const reach = reachOf(getEquippedWeapon(activeCharacter, items));
        /* Its nearest part from each cell weighed: a gargantuan creature is four (`Footprint`). */
        const occupant = grid.entityAt(foe);
        const aim = (from: Position): Position => (occupant ? nearestCellOf(occupant, from) : foe);
        const now = stride(activeEntity.position, aim(activeEntity.position));
        const withShot = reachable
            .filter(cell => canStrike(grid, cell.position, aim(cell.position), reach))
            .sort((a, b) => a.cost - b.cost)[0];
        const nearer = reachable
            .filter(cell => stride(cell.position, aim(cell.position)) < now)
            .sort((a, b) => stride(a.position, aim(a.position)) - stride(b.position, aim(b.position))
                || a.cost - b.cost)[0];
        const goal = withShot ?? nearer;
        return goal ? { goal: goal.position, withShot: withShot !== undefined } : null;
    }, [grid, activeEntity, activeCharacter, items, reachable]);

    const planStrike = useCallback((foe: Position) => {
        if (!turnState || !routingGrid || !activeEntity) return null;
        if (activeCombatant(turnState)?.faction !== 'party') return null;
        const plan = closingGoal(foe);
        if (!plan) return null;
        const route = findPath(routingGrid, activeEntity.position, plan.goal, movementBudget, activeEntity.id);
        return {
            route: route && route.length > 0 ? route : [plan.goal],
            strikes: plan.withShot && turnState.actionAvailable
        };
    }, [turnState, routingGrid, activeEntity, closingGoal, movementBudget]);

    /*
     * The blow at the end of a walk, struck once the walk has been drawn — 4c. A ref rather than
     * a call straight after `walkTo`, which would swing from where the walk began.
     */
    const strikeAfterWalk = useRef<{ foe: Position; goal: Position; at: number } | null>(null);

    const closeOn = useCallback((foe: Position, strike = false) => {
        if (!map || !grid || !activeEntity || !activeCharacter) return;

        const name = charactersById.get(
            map.entities.find(e => occupies(e, foe))?.characterId ?? ''
        )?.name ?? 'it';

        if (turnState) {
            const plan = closingGoal(foe);

            if (plan) {
                if (strike && plan.withShot) {
                    strikeAfterWalk.current = { foe, goal: plan.goal, at: Date.now() };
                }
                walkTo(plan.goal);
                return;
            }

            append(entry(`No clear line to ${name} from here, and no way nearer this turn.`, 'info'));
            return;
        }

        const step = {
            x: activeEntity.position.x + Math.sign(foe.x - activeEntity.position.x),
            y: activeEntity.position.y + Math.sign(foe.y - activeEntity.position.y)
        };
        if (movementGrid && movementGrid.isEnterable(step, activeEntity.id)
            && canStepTo(movementGrid, activeEntity.position, step, activeEntity.id)) {
            stepOrAttack(step.x - activeEntity.position.x, step.y - activeEntity.position.y);
            return;
        }

        append(entry(`No clear line to ${name} from here. Find a way round.`, 'info'));
    }, [map, grid, activeEntity, activeCharacter, charactersById, turnState, closingGoal,
        walkTo, movementGrid, stepOrAttack, append]);

    useEffect(() => {
        const pending = strikeAfterWalk.current;
        if (!pending) return;
        strikeAfterWalk.current = null;
        if (Date.now() - pending.at > 2000 || !activeEntity) return;
        if (activeEntity.position.x !== pending.goal.x || activeEntity.position.y !== pending.goal.y) return;
        if (canStrikeAt(pending.foe)) attackAt(pending.foe);
    }, [map]); // eslint-disable-line react-hooks/exhaustive-deps

    const canUndoMove = useMemo(() => {
        if (!lastMove || !turnState || !map) return false;
        if (map.id !== lastMove.map.id) return false;
        if (activeCombatant(turnState)?.entityId !== lastMove.entityId) return false;
        if (turnState.round !== lastMove.turnState.round) return false;
        if (turnState.actionAvailable !== lastMove.turnState.actionAvailable) return false;
        if (log[log.length - 1]?.id !== lastMove.lastLogId) return false;
        /* Nothing new in sight: a step back is not a way to look and then unlook. */
        const before = new Set(lastMove.seen);
        return !map.entities.some(one => one.faction === 'hostile' && !one.incapacitated
            && !before.has(one.id)
            && (inView?.has(`${one.position.x},${one.position.y}`) ?? false));
    }, [lastMove, turnState, map, log, inView]);

    const undoMove = useCallback(() => {
        if (!canUndoMove || !lastMove) return;
        setTurnState(lastMove.turnState);
        commitMap(lastMove.map);
        setLastMove(null);
    }, [canUndoMove, lastMove, commitMap]);

    /*
     * Two ways to spend the action without swinging — `docs/Combat-Experience.md`, 7b and 7c.
     * Ready holds a blow for the first enemy to come within reach before the party's side comes
     * round again; Brace puts `BRACE_ARMOUR` on until then.
     */
    const readyStrike = useCallback(() => {
        if (!turnState || !activeEntity || !activeCharacter || !turnState.actionAvailable) return;
        if (activeCombatant(turnState)?.faction !== 'party') return;
        setTurnState({
            ...spendAction(turnState),
            readied: [...(turnState.readied ?? []).filter(id => id !== activeEntity.id), activeEntity.id]
        });
        append(entry(`${activeCharacter.name} readies a blow for the first thing to come within reach.`, 'info'));
    }, [turnState, activeEntity, activeCharacter, append]);

    const brace = useCallback(() => {
        if (!turnState || !activeEntity || !activeCharacter || !turnState.actionAvailable) return;
        if (activeCombatant(turnState)?.faction !== 'party') return;
        setTurnState({
            ...spendAction(turnState),
            braced: [...(turnState.braced ?? []).filter(id => id !== activeEntity.id), activeEntity.id]
        });
        append(entry(`${activeCharacter.name} braces, guard up.`, 'info'));
    }, [turnState, activeEntity, activeCharacter, append]);

    /** Hand the party's turn to somebody else on it, keeping what the one left had. */
    const selectCombatant = useCallback((entityId: string) => {
        if (!turnState) return;
        setTurnState(chooseCombatant(turnState, entityId, charactersById, items));
    }, [turnState, charactersById, items]);

    const finishTurn = useCallback(() => {
        if (!turnState || !map || !session) return;

        const outcome = getEncounterOutcome(turnState, charactersById);
        if (outcome.over) {
            setTurnState(null);
            append(entry(
                outcome.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                outcome.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        /* The party's whole side ends — see `TurnManager.endSide`. */
        const advanced = endSide(turnState, charactersById, items);

        /*
         * The fire takes its turn, and it is nobody’s.
         *
         * On the **round** rather than on a combatant, which is the whole distinction
         * between terrain and a condition — see `magic/utils/Ground.ts`. Detected here
         * because `endTurn` is where the round number moves, and burning inside it would
         * mean `TurnManager` — a pure function over turn order — damaging characters and
         * writing to the log.
         *
         * Before the hostiles act, so a goblin standing in a fire feels it and then
         * decides what to do about it.
         */
        const burnt = advanced.round !== turnState.round
            ? burnDown(map, charactersById, items)
            : { instance: map, entries: [] as string[], struck: [] as string[] };

        if (burnt.entries.length > 0) {
            append(...burnt.entries.map(line => entry(line, 'danger')));
            burnt.instance.entities.forEach(e => {
                const who = charactersById.get(e.characterId);
                if (who) onCharacterChange(who);
            });
            flashImpacts(Object.fromEntries(
                burnt.struck.map(id => [id, 'hit' as ImpactKind])
            ));
        }

        const hostile = runHostileTurns(advanced, burnt.instance);

        /*
         * And whoever the turn has come back to.
         *
         * After the hostiles, because the order is the order: a party member poisoned by the
         * goblin that just acted feels it at the start of their own turn, not before it.
         */
        /*
         * And the party's side, everybody's conditions at once — see `openPartySide`. What
         * put somebody down puts them down on the map as well as in the log: a poison tick that
         * logged "goes down" and left the token standing once let a fallen character walk on.
         */
        const opened = openPartySide(hostile.state, hostile.map);
        const afterOpening = opened.map;
        const openedState = opened.state;

        setTurnState(openedState);
        if (hostile.frames.length > 1) {
            setHostileRun({ key: Date.now(), frames: hostile.frames, entryIds: [...hostile.entries, ...opened.entries].map(one => one.id) });
        }
        const opening = [...hostile.entries, ...opened.entries];
        if (opening.length > 0) append(...opening);
        flashImpacts({ ...hostile.impacts, ...opened.impacts });
        flashTracer(hostile.tracers);
        commitMap(afterOpening);

        const afterOutcome = getEncounterOutcome(openedState, charactersById);
        if (afterOutcome.over) {
            setTurnState(null);
            append(entry(
                afterOutcome.victor === 'party' ? 'The way is clear.' : 'Your party falls…',
                afterOutcome.victor === 'party' ? 'success' : 'danger'
            ));
            return;
        }

        /*
         * Or they have broken — `docs/Combat-Experience.md`, 7e. Everything still standing on
         * their side is running and none of it is within arm's reach: they are gone, and so is
         * the fight. Taken off the map, since a creature that fled would only be a fight that
         * starts again round the next corner.
         */
        const standingFoes = afterOpening.entities.filter(one => one.faction === 'hostile'
            && !one.incapacitated
            && openedState.order.some(c => c.entityId === one.id)
            && (charactersById.get(one.characterId)?.currentHealth ?? 0) > 0);
        const partyUp = afterOpening.entities.filter(one => one.faction === 'party' && !one.incapacitated);
        if (standingFoes.length > 0
            && standingFoes.every(one => (openedState.fleeing ?? []).includes(one.id))
            && !standingFoes.some(one => partyUp.some(p => stride(p.position, one.position) <= 1))) {
            const names = standingFoes.map(one => charactersById.get(one.characterId)?.name ?? 'It');
            setTurnState(null);
            commitMap({
                ...afterOpening,
                entities: afterOpening.entities.filter(one => !standingFoes.includes(one))
            });
            append(entry(
                `${names.join(' and ')} ${names.length === 1 ? 'flees and is' : 'flee and are'} gone. The way is clear.`,
                'success'
            ));
            return;
        }

        /*
         * Or nobody can find anybody.
         *
         * Whole rounds in which no hostile has the party in sight and no member of the party
         * has a hostile in theirs — see `TurnManager.lostInterest`. Whatever is out there keeps
         * its place on the map and can start it again by noticing them.
         */
        if (lostInterest(openedState)) {
            setTurnState(null);
            append(entry(
                `Nobody has seen anybody for ${LOSE_INTEREST_ROUNDS} rounds. Whatever it was has lost interest.`,
                'info'
            ));
            return;
        }

        /*
         * Or the party simply left.
         *
         * Until now a fight could only end with one side on the floor, so a party that met
         * something it could not beat had no move except to lose — which is the hard fail the
         * charter rules out, arriving through the one door nobody had checked.
         *
         * Checked **after** the hostiles have moved, which is what makes it a contest rather
         * than a button. Running costs the party their turn and the things chasing them get
         * theirs; whether the gap opens depends on what is faster, which is a fact about the
         * two sides rather than a die roll. A creature that outruns you cannot be escaped, and
         * that is the correct answer.
         */
        const enrolled = new Set<string>(hostile.state.order.map(combatant => combatant.entityId));

        /*
         * Except at sea, where breaking away is not a thing that can happen.
         *
         * Running works on land because there is somewhere to run to. On a deck the
         * far rail is twenty feet away and the next step is the water, so a fight that
         * starts at sea is a fight that finishes — which is the trade the party made
         * when they took the fast road across the map instead of walking round it.
         */
        if (atSea) return;

        if (hasBrokenAway(hostile.map.entities, buildMapGrid(hostile.map, templates), enrolled)) {
            setTurnState(null);
            append(entry('You have lost them.', 'success'));
        }
    }, [
        turnState, map, session, charactersById, items, append, runHostileTurns, commitMap,
        flashImpacts, flashTracer, templates, onCharacterChange, atSea, openPartySide
    ]);

    return {
        map,
        reachable,
        activeEntityId,
        actorEntityId: actorEntity?.id ?? null,
        actors,
        chooseActor: setChosenActorId,
        turnState,
        log,
        inCombat: turnState !== null,
        careful,
        peopleAt,
        atSea,
        toggleCareful,
        noticedAt,
        weapons,
        swapWeapon,
        shields,
        swapShield,
        walkTo,
        stepToward,
        searchableHere,
        personHere,
        leverSays,
        canLeaveHere,
        onExit,
        byCampfire,
        makeCampHere,
        exitCount,
        impacts,
        tracers,
        effects,
        conversation,
        endConversation,
        acceptRecruit,
        searchHere,
        breakOpen,
        readBoardAt,
        board,
        closeBoard,
        moveTo,
        takeWay,
        breach,
        lead: setLedId,
        defeat,
        reinforce,
        setDown,
        moveBy,
        stepOrAttack,
        attackAt,
        canStrikeAt,
        closeOn,
        spells,
        focus,
        castAt,
        coverageOf,
        usables,
        useAt,
        shoveAt,
        dualTechs,
        useDualTech,
        finishTurn,
        say: (text: string, tone: PlayLogEntry['tone'] = 'info') => append(entry(text, tone)),
        selectCombatant,
        noticed,
        hostileRun,
        figureActions,
        planStrike,
        forecastAt,
        forecastSpellAt,
        canUndoMove,
        undoMove,
        readyStrike,
        brace,
        skillOffersAt,
        attemptSkill,
        attempt: attempt
            ? {
                useName: skillUseById(attempt.useId)?.name ?? attempt.useId,
                skillName: SKILLS[attempt.skillId]?.name ?? attempt.skillId,
                made: attempt.contest.made,
                needed: attempt.contest.needed,
                left: attempt.contest.left
            }
            : null,
        circumstancesAt,
        lightHere,
        lights,
        night,
        explored,
        inView
    };
};

/**
 * Slice 1 maps hold exactly one room, so the connection endpoints reference the room
 * template id directly. Slice 3's multi-room maps will resolve this per room instance.
 */
/**
 * Put the whole party down round a cell, for stepping through a portal.
 *
 * The leader lands on the cell itself and everyone else on the nearest free ground,
 * searched outward a ring at a time. A party that arrived strung out behind the leader
 * would be a party the far side of a portal ambushes one at a time, and the whole
 * argument for a portal is that it is *one step*.
 *
 * Anybody the search cannot place stays where they were, which is the honest failure: a
 * portal opening into a cupboard leaves the back of the file behind, and they can walk.
 */
const stepThrough = (
    instance: MapInstance,
    grid: ReturnType<typeof buildMapGrid>,
    leaderId: string,
    to: Position
): MapInstance => {
    const taken = new Set<string>([`${to.x},${to.y}`]);

    const spotNear = (): Position | null => {
        for (let ring = 1; ring <= 4; ring += 1) {
            for (let dy = -ring; dy <= ring; dy += 1) {
                for (let dx = -ring; dx <= ring; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
                    const at = { x: to.x + dx, y: to.y + dy };
                    const key = `${at.x},${at.y}`;
                    if (taken.has(key) || !grid.isWalkable(at)) continue;
                    taken.add(key);
                    return at;
                }
            }
        }
        return null;
    };

    return {
        ...instance,
        entities: instance.entities.map(one => {
            if (one.faction !== 'party') return one;
            if (one.id === leaderId) return { ...one, position: to };

            const spot = spotNear();
            return spot ? { ...one, position: spot } : one;
        })
    };
};

const mapRoomTemplateId = (instance: MapInstance): string =>
    instance.rooms[0]?.roomTemplateId ?? '';
