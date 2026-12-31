/**
 * Work at a base in the live world: what the leader looks at, the tiles marked to be cleared,
 * the planned tiles the party builds as it passes, rows, and the keys for all of it.
 *
 * ## What it adds to one key
 *
 * `E` still does the one thing in front of the leader, and the party stays with it until it is
 * done (`PlayView`'s job). Around that:
 *
 * - **Marks.** `G` marks a tile to be cleared, and `Shift G` all like it close by. Marked tiles
 *   are cleared whenever somebody of the party stands beside one, first marked first, while the
 *   player walks on. Nobody waits beside a tree.
 * - **Plans as you pass.** `E` on a planned tile works it, and then every planned tile the party
 *   comes beside, until none is near or `X` is pressed.
 * - **Rows.** While something is placed, `G` plans it from the last one placed to the tile
 *   looked at, in a straight line. Building a row plans it and sets the party to it.
 * - **`X`** stops whatever is going on, innermost first: the job, building as you pass, placing,
 *   a plan looked at (cancelled), the marks. **`B`** opens the build window.
 *
 * ## How far
 *
 * All of it goes to the tile the player looks at, up to twelve meters off. The party works on what
 * is within two tiles and not behind a wall (`Sites.inReach`); what is further off is planned or marked with the same
 * key, and worked once the party comes near. So `E` always does something, and nobody has to stand
 * right before a tile to begin with it.
 *
 * The rules are untouched: every stroke is the same `work` a click would put in, an action of the
 * base's clock each.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CellType, Position } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { Closes, firstInReach, inReach, LIVE_REACH, REACH, rowBetween, Site, stride } from '../../bases/utils/Sites';
import { Aim, AimHere, dialogIsOpen, GroundMark, MARK_COLORS } from '../../live-world';
import { isClaimedElsewhere, markKeyUsed } from '../../../shared/utils/KeyTargets';
import { PlacingMode, workCard, WorkCardView } from '../utils/WorkCard';

export interface ClearingWork {
    canClear: (position: Position) => string | null;
    nextTile?: (position: Position) => Position | null;
    work: (position: Position) => 'working' | 'cleared' | 'refused' | 'away' | 'halted';
    /** What the party sees of a tile before it clears it (`bases/utils/Sites.ts`). */
    site?: (position: Position) => Site | null;
    /** The tiles like this one close by, itself first, for marking many at once. */
    like?: (position: Position) => Position[];
    /** Whether a tile is still to be cleared but cannot be yet: others stand between it and the cleared. */
    waits?: (position: Position) => boolean;
    /** What the clear that has just finished gave, said once: *+2 Timber*. */
    found?: () => string | null;
}

export interface PlannedWork {
    ghosts: Map<string, { cell: CellType; title: string }>;
    broken?: Map<string, string>;
    at: (position: Position) => string | null;
    work: (position: Position) => 'working' | 'built' | 'refused' | 'away';
    /** What the party sees of a planned or a broken tile (`bases/utils/Sites.ts`). */
    site?: (position: Position) => { kind: 'planned' | 'broken'; site: Site } | null;
    /** Cancels what is planned on a tile, from where the party stands. */
    cancel?: (position: Position) => void;
}

export interface PlacingWork {
    name: string;
    mode: PlacingMode;
    work: (position: Position) => 'working' | 'built' | 'removed' | 'refused' | 'away';
    /** What it would take there; `far`: only planned there for now, which asks less. */
    aim: (position: Position, far?: boolean) => Aim;
    /** What else to know of the tile looked at: what a roof takes, while walls and floors go down. */
    hint?: (position: Position) => string | null;
    onStop: () => void;
    /** Its cost, how many there is enough for, and its work. Not for taking down or stamping. */
    summary?: { cost: Array<{ text: string; short: boolean }>; enough: number | null; work: string };
    /** Plans one as a ghost, for a row: whether it went. Not for taking down or stamping. */
    plan?: (position: Position) => boolean;
    /** Taking down: what stands on a tile, and what comes back. */
    built?: (position: Position) => Site | null;
}

/** A walk or a job of `PlayView`'s, as much of it as this needs to know. */
export interface RunningJob { at: Position; what: string; kind: 'clear' | 'build' | 'plan' | 'use' }

/** How long each stroke takes to play out: `PlayView`'s `CLEAR_STEP_MS`, for work done in passing too. */
export const STROKE_MS = 120;

/** How far from the party, in tiles, a planned tile may be for building in passing to go on. */
export const FOLLOW_REACH = 6;

const keyOf = (at: Position): string => `${at.x},${at.y}`;
const atKey = (key: string): Position => {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
};

/** The marks after one tile, or a group, is marked or unmarked: a marked tile unmarks the group. */
export const toggledMarks = (marks: string[], tiles: Position[]): string[] => {
    const keys = tiles.map(keyOf);
    if (keys.length === 0) return marks;
    return marks.includes(keys[0]) ? marks.filter(key => !keys.includes(key)) : [...marks, ...keys.filter(key => !marks.includes(key))];
};

/** How far from the party, in tiles, a marked tile is looked at for a stroke: itself beside somebody, or the ground on the way to it. */
export const MARK_REACH = 2;

/**
 * One stroke of work on the marked tiles: the first of them that somebody stands beside is
 * worked, or the open ground on the way to it. Says which tile it was and which marks are left;
 * `null` when there was nothing to do. Only marks close to the party are looked at, so a long
 * list costs nothing while the party is elsewhere.
 */
export const strokeOnMarks = (marks: string[], party: Position[], clearing: Pick<ClearingWork, 'canClear' | 'nextTile' | 'work' | 'waits'>, reach = REACH, closes?: Closes): {
    at: Position; marks: string[]; result: 'working' | 'cleared' | 'refused' | 'halted';
} | null => {
    const gone = new Set<string>();
    const left = () => marks.filter(key => !gone.has(key));
    for (const key of marks) {
        const target = atKey(key);
        if (!party.some(one => stride(one, target) <= MARK_REACH)) continue;
        if (clearing.canClear(target) === null) {
            /* No longer there to clear, cleared by hand or built over: the mark goes. What only waits its turn stays. */
            if (clearing.waits?.(target) !== true) gone.add(key);
            continue;
        }
        const at = clearing.nextTile?.(target) ?? target;
        if (!inReach(party, at, reach, closes)) continue;
        const result = clearing.work(at);
        if (result === 'away') continue;
        if (result === 'refused' || result === 'halted' || (result === 'cleared' && at.x === target.x && at.y === target.y)) gone.add(key);
        return { at, result, marks: left() };
    }
    return gone.size > 0 ? { at: atKey(marks[0]), marks: left(), result: 'refused' } : null;
};

export const useBaseWork = (options: {
    live: boolean;
    map: MapInstance | null;
    inCombat: boolean;
    job: RunningJob | null;
    clearing?: ClearingWork;
    planned?: PlannedWork;
    placing?: PlacingWork | null;
    onOpenBuild?: () => void;
    /** What is wrong with a tile the party can see, by `x,y`: said on the card before it is cleared (`bases/utils/Hazards.ts`). */
    hazardHints?: Map<string, string>;
    stopJob: () => void;
    /** A stroke was put into a tile: for the swing and the dust. */
    onStroke: (at: Position) => void;
    /** Where what is being placed would go, as the frame on the ground has it (`live-world/utils/Aiming.ts`). */
    aimHere?: (target: Position) => AimHere;
    /** What nobody works through (`Sites.closesOn`). */
    closes?: Closes;
}) => {
    const { live, map, inCombat, job, clearing, planned, placing, onOpenBuild, hazardHints, stopJob, onStroke, aimHere, closes } = options;
    const [aimed, setAimed] = useState<Position | null>(null);
    const [marks, setMarks] = useState<string[]>([]);
    const [following, setFollowing] = useState(false);
    const [rowFrom, setRowFrom] = useState<Position | null>(null);
    const [tick, setTick] = useState(0);
    /* The tile last worked in passing, for its bar. */
    const [struck, setStruck] = useState<Position | null>(null);
    /* Planned tiles that refused the work: said once in the log, and passed over after that. */
    const skipped = useRef(new Set<string>());
    const active = live && !!map && !!clearing && !inCombat;

    /* Marks belong to one map; a row to what is being placed. */
    const mapId = map?.id;
    useEffect(() => { setMarks([]); setFollowing(false); setAimed(null); }, [mapId]);
    const placingKey = placing ? `${placing.mode}:${placing.name}` : '';
    useEffect(() => { setRowFrom(null); }, [placingKey]);

    const party = useMemo(() => (map?.entities ?? []).filter(one => one.faction === 'party' && !one.incapacitated).map(one => one.position), [map]);

    const latest = useRef({ clearing, planned, placing, party, marks, following, aimed, job, rowFrom, onOpenBuild, stopJob, onStroke, closes });
    latest.current = { clearing, planned, placing, party, marks, following, aimed, job, rowFrom, onOpenBuild, stopJob, onStroke, closes };

    const follow = useCallback(() => {
        skipped.current.clear();
        setFollowing(true);
    }, []);

    /* ---- Work in passing: marked ground first, then the plans ---- */
    const busy = job !== null;
    const waiting = marks.length > 0 || following;
    useEffect(() => {
        if (!active || busy || !waiting) return undefined;
        const timer = window.setTimeout(() => {
            const now = latest.current;
            setTick(count => count + 1);
            if (dialogIsOpen() || !now.clearing) return;

            const cleared = strokeOnMarks(now.marks, now.party, now.clearing, LIVE_REACH, now.closes);
            if (cleared) {
                if (cleared.marks.length !== now.marks.length) setMarks(cleared.marks);
                if (cleared.result !== 'refused') now.onStroke(cleared.at);
                setStruck(cleared.result === 'working' ? cleared.at : null);
                return;
            }
            if (!now.following || !now.planned) return;
            const plans = [...now.planned.ghosts.keys(), ...(now.planned.broken?.keys() ?? [])]
                .filter(key => !skipped.current.has(key) && now.planned!.at(atKey(key)) !== null).map(atKey);
            /* Walked away from all of them, or all done: the party stops looking for more. */
            if (!plans.some(at => now.party.some(one => stride(one, at) <= FOLLOW_REACH))) {
                setFollowing(false);
                return;
            }
            const at = firstInReach(plans, now.party, LIVE_REACH, now.closes);
            if (!at) return;
            const result = now.planned.work(at);
            if (result === 'refused') skipped.current.add(keyOf(at));
            else if (result !== 'away') now.onStroke(at);
            setStruck(result === 'working' ? at : null);
        }, STROKE_MS);
        return () => window.clearTimeout(timer);
    }, [active, busy, waiting, tick]);

    /** Marks one tile to be cleared, by the key that would have cleared it from near by. */
    const mark = useCallback((at: Position) => {
        setMarks(before => (before.includes(keyOf(at)) ? before : [...before, keyOf(at)]));
    }, []);

    /* ---- Rows ---- */
    const row = useMemo((): Position[] => {
        if (!placing?.plan || !rowFrom || !aimed) return [];
        return (rowBetween(rowFrom, aimed) ?? []).slice(1);
    }, [placing, rowFrom, aimed]);

    /* ---- Keys ---- */
    useEffect(() => {
        if (!active) return undefined;
        const onKey = (event: KeyboardEvent) => {
            if (isClaimedElsewhere(event) || event.repeat || dialogIsOpen()) return;
            const now = latest.current;
            const key = event.key.toLowerCase();
            if (key === 'b' && now.onOpenBuild) {
                event.preventDefault();
                now.onOpenBuild();
            } else if (key === 'x') {
                /* With nothing to stop, X is for the weapons (`SwapWeapons`). */
                if (now.job || now.following || now.placing || now.marks.length > 0
                    || (now.aimed && now.planned?.cancel && now.planned.ghosts.has(keyOf(now.aimed)))) markKeyUsed(event);
                event.preventDefault();
                if (now.job) now.stopJob();
                else if (now.following) setFollowing(false);
                else if (now.placing) now.placing.onStop();
                else if (now.aimed && now.planned?.cancel && now.planned.at(now.aimed) && now.planned.ghosts.has(keyOf(now.aimed))) now.planned.cancel(now.aimed);
                else if (now.marks.length > 0) setMarks([]);
            } else if (key === 'g' && now.aimed) {
                event.preventDefault();
                if (now.placing) {
                    /* A row from the last one placed to here: planned, and built in passing if it was being built. */
                    const cells = now.placing.plan && now.rowFrom ? (rowBetween(now.rowFrom, now.aimed) ?? []).slice(1) : [];
                    if (cells.length === 0) return;
                    const went = cells.filter(at => now.placing!.plan!(at)).length;
                    setRowFrom(now.aimed);
                    if (went > 0 && now.placing.mode === 'build') follow();
                } else if (now.clearing?.canClear(now.aimed)) {
                    const tiles = event.shiftKey ? now.clearing.like?.(now.aimed) ?? [now.aimed] : [now.aimed];
                    /* Not what can never be cleared, nor what the party has no tool for. */
                    const able = tiles.filter(at => (now.clearing!.canClear(at) !== null
                        ? !now.clearing!.site?.(at)?.refusal : now.clearing!.waits?.(at) === true));
                    setMarks(before => toggledMarks(before, before.includes(keyOf(now.aimed!)) ? tiles : able));
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [active, follow]);

    /* ---- What the world shows ---- */
    const jobAt = job && job.kind !== 'use' ? job.at : null;
    const more = useMemo((): GroundMark[] => {
        if (!active) return [];
        const out: GroundMark[] = [];
        /* How far the work is, on what is worked now and on what is looked at. First, so that a mark keeps its color. */
        const bar = (at: Position | null) => {
            if (!at) return;
            const site = planned?.site?.(at)?.site ?? clearing?.site?.(at) ?? null;
            if (site && site.done > 0 && site.done < 1) out.push({ key: keyOf(at), color: MARK_COLORS.working, done: site.done });
        };
        bar(aimed);
        bar(waiting ? struck : null);
        bar(jobAt);
        /* What is planned stands on its tile; something wider than a tile stands on the first of them. */
        planned?.ghosts.forEach((ghost, key) => out.push({ key, color: MARK_COLORS.planned, ...(planned.at(atKey(key)) !== null ? { shows: ghost.cell } : {}) }));
        marks.forEach(key => out.push({ key, color: MARK_COLORS.wanted }));
        row.forEach(at => {
            const aim = placing?.aim(at, true);
            if (aim) out.push({ key: keyOf(at), color: aim.fits ? MARK_COLORS.rowFits : MARK_COLORS.rowRefused });
        });
        return out;
    }, [active, planned, clearing, placing, marks, aimed, jobAt, row, struck, waiting]);

    /* ---- What the card says ---- */
    const card = useMemo((): WorkCardView | null => {
        if (!active) return null;
        const site = aimed && !placing
            ? planned?.site?.(aimed) ?? (clearing?.site?.(aimed) ? { kind: 'clear' as const, site: clearing.site(aimed)! } : null)
            : null;
        const aim: (Aim & { far?: boolean }) | null = aimed && placing ? aimHere?.(aimed) ?? placing.aim(aimed) : null;
        const far = !!aimed && !inReach(party, aimed, LIVE_REACH, closes) && !party.some(one => stride(one, aimed) === 0);
        return workCard({
            placing: placing ? {
                name: placing.name, mode: placing.mode, summary: placing.summary,
                aim: aim ? { fits: aim.fits, why: aim.why, far: aim.far } : null,
                hint: aimed ? placing.hint?.(aimed) ?? null : null,
                built: aimed ? placing.built?.(aimed) ?? null : null
            } : null,
            job: job ? { what: job.what, kind: job.kind, site: jobAt ? planned?.site?.(jobAt)?.site ?? clearing?.site?.(jobAt) ?? null : null } : null,
            site: site ? { ...site, far } : null,
            warning: aimed && site?.kind === 'clear' ? hazardHints?.get(keyOf(aimed)) : undefined,
            marked: !!aimed && marks.includes(keyOf(aimed)),
            like: aimed && site?.kind === 'clear' ? clearing?.like?.(aimed).length ?? 1 : 1,
            wanted: marks.length,
            following,
            row: row.length > 0 ? row.length : 0,
            canBuild: !!onOpenBuild
        });
    }, [active, aimed, placing, planned, clearing, job, jobAt, marks, following, row, onOpenBuild, hazardHints, aimHere, party, closes]);

    return {
        /** For `LivePlace`: told the tile the leader looks at. */
        onAim: setAimed,
        aimed,
        more,
        card,
        marks,
        following,
        mark,
        /** `E` was pressed on a tile while something is placed: a row starts from here. */
        placedAt: setRowFrom,
        /** `E` was pressed on a planned tile: the party goes on with those it passes. */
        follow
    };
};
