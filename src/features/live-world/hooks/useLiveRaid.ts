/**
 * A raid on a base in the live world: what the turns of its raiders were on the flat map
 * (`usePlaySession`, `bases/utils/RaiderObjectives.ts`), for a stage where everybody moves at once.
 *
 * The stage lets them hunt: they come from the edge of the cleared ground after the party and whoever
 * stands with it, on the way around walls. What the base does to them on that way, and they to it, is
 * the rules' and stays here:
 *
 * - whoever steps on an armed trap springs it. Stakes hurt, and a snare holds;
 * - where no way is open they go to what stands in it and strike that, a blow in each round, until it
 *   breaks. So a wall buys time, and an open gate is still where they come through.
 */

import { withArticle } from '../../../shared/utils/Words';
import { useCallback, useEffect, useRef } from 'react';
import { Position, Room } from '../../room-editor/types/Room';
import { MapInstance } from '../../world/types/World';
import { marchPlan, Siege } from '../../bases/utils/RaiderObjectives';
import { buildMapGrid } from '../../game-map/utils/MapGrid';
import { findPath } from '../../game-map/utils/Movement';
import { ROUND } from '../utils/LiveCombat';
import { stage } from '../utils/Stage';

/** How long a snare holds somebody, in ms: about what the rest of a turn was. */
export const SNARED = 4000;
/** Slower than anybody walks: held, and not turned to stone. In m/s. */
const HELD = 0.05;
/** More steps than any base is wide: how far they would go in a round does not matter, only where the way ends. */
const ANY_WAY = 999;

const stride = (a: Position, b: Position): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** A raider on the map, and where it stands now. */
interface Raider { id: string; name: string; at: Position; swift: number }

/**
 * What a raider does about a wall. Null: a way is open, and the stage's own hunt will do. Else the cell to go to first, and what to strike from there.
 */
export const breakIn = (map: MapInstance, templates: Map<string, Room>, siege: Pick<Siege, 'breakable'>, from: Position, others: Position[]): { to: Position | null; strike: Position | null } | null => {
    const nearest = [...others].sort((a, b) => stride(a, from) - stride(b, from))[0];
    if (!nearest) return null;
    /* Nobody is in the way of anybody here: they are where the stage has them, and it lets them pass. */
    const grid = buildMapGrid({ ...map, entities: [] }, templates);
    if (others.some(at => (findPath(grid, from, at)?.length ?? 0) > 0)) return null;
    const march = marchPlan({ grid, from, core: nearest, budget: ANY_WAY, selfId: '', breakable: siege.breakable });
    const end = march.path[march.path.length - 1];
    return end ? { to: end, strike: null } : march.strike ? { to: null, strike: march.strike } : null;
};

export const useLiveRaid = (options: {
    standing: boolean;
    paused: boolean;
    map: MapInstance;
    templates: Map<string, Room>;
    siege?: Siege | null;
    /** The raiders on their feet, by their names on the stage, and how fast they go. */
    raiders: Array<Omit<Raider, 'at'>>;
    /** Where everybody is, on the map, as the stage last said. */
    cells: React.MutableRefObject<Map<string, Position>>;
    /** Whom they are after: the party and its defenders, who stand. */
    against: string[];
    toStage: (at: Position) => [number, number];
    harm: (id: string, damage: number, note: string) => void;
    onSay: (text: string, tone: 'success' | 'danger') => void;
    /** A way has been opened through these cells. */
    onBreach: (cells: Position[]) => void;
}) => {
    const now = useRef(options);
    now.current = options;
    const { standing, siege } = options;
    const marching = standing && siege?.marching === true;
    /** Who has been sent to a wall, and hunts nobody until it is down. */
    const sent = useRef(new Set<string>());
    const held = useRef(new Map<string, ReturnType<typeof setTimeout>>());

    /** Somebody has set foot on another cell: a raider may have found a trap. */
    const steps = useCallback((id: string, at: Position) => {
        const { siege: raid, raiders, harm, onSay } = now.current;
        const raider = raiders.find(one => one.id === id);
        if (!raid?.marching || !raider || !raid.trapAt(at)) return;
        const sprung = raid.spring(at);
        if (!sprung) return;
        const trap = sprung.name.toLowerCase();
        onSay(sprung.holds ? `${raider.name} is caught in ${withArticle(trap)}!` : `${raider.name} falls into ${withArticle(trap)} for ${sprung.damage} damage!`, 'success');
        if (sprung.holds) {
            clearTimeout(held.current.get(id));
            stage.tell({ do: 'stats', id, swift: HELD }, { do: 'note', id, note: 'Caught!', color: '#ffe28a' });
            held.current.set(id, setTimeout(() => {
                held.current.delete(id);
                stage.tell({ do: 'stats', id, swift: raider.swift });
            }, SNARED));
        }
        if (sprung.damage > 0) harm(id, sprung.damage, `${sprung.damage}`);
    }, []);

    useEffect(() => {
        if (!marching) return undefined;
        const holding = held.current;
        const away = sent.current;
        const round = setInterval(() => {
            const { siege: raid, paused, raiders, cells, against, map, templates, toStage, onSay, onBreach } = now.current;
            if (paused || !raid) return;
            const others = against.flatMap(id => cells.current.get(id) ?? []);
            raiders.forEach(raider => {
                const at = cells.current.get(raider.id);
                if (!at || holding.has(raider.id)) return;
                const plan = breakIn(map, templates, raid, at, others);
                if (!plan) {
                    if (sent.current.delete(raider.id)) stage.tell({ do: 'stats', id: raider.id, hunts: true });
                    return;
                }
                if (plan.to) {
                    sent.current.add(raider.id);
                    stage.tell({ do: 'stats', id: raider.id, hunts: false }, { do: 'move', id: raider.id, goes: toStage(plan.to) });
                    return;
                }
                const blow = plan.strike ? raid.strike(plan.strike) : null;
                if (!blow) return;
                stage.tell({ do: 'note', id: raider.id, note: blow.broke ? 'Broken!' : 'Bash!', color: '#ff9a3d' });
                onSay(`${raider.name} ${blow.broke ? 'breaks' : 'strikes'} the ${blow.name.toLowerCase()}${blow.broke ? '!' : '.'}`, 'danger');
                if (blow.broke) onBreach(blow.cells);
            });
        }, ROUND * 1000);
        return () => {
            clearInterval(round);
            holding.forEach(clearTimeout);
            holding.clear();
            away.clear();
        };
    }, [marching]);

    return { steps };
};
