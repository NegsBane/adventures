/**
 * The base overview — the plan's *Base overview screen* (`components/BaseOverview.tsx`): what
 * each base needs looked at, what it holds, and the totals across them all.
 *
 * Alerts are what a base would want the party to know before anything else. Those that exist
 * yet:
 *
 * - its Builders have stopped, and why;
 * - its store is over capacity, so production is slowed;
 * - a production tile makes nothing or less: nobody works it, it is too dark, it waits for
 *   something, its vein is worked out, it is out of season;
 * - somebody stationed there is down, or has no role, or no room to work in theirs;
 * - floodwater or lava still blocks ground there.
 *
 * Raid warnings, left-over raiders and broken tiles join them with *Raids* and *Broken tiles*.
 *
 * Pure.
 */

import { Character } from '../../character-builder/types/Character';
import { Item } from '../../items/types/Item';
import { Position } from '../../room-editor/types/Room';
import { Base } from '../types/Base';
import { capacityOf, goodsOf } from './Goods';
import { crewsOf, currentNote, producersOf } from './Production';
import { isIdle, roleOf, staffOf } from './Roles';
import { stationsAt } from './Stationing';
import { layersOf } from './BaseTiles';
import { raidAlert, workPaused } from './Raids';
import { brokenTiles, isBarrier } from './Breaking';

/** The longest name a base may have. */
export const BASE_NAME_LIMIT = 40;

/** Something a base needs looked at. */
export interface BaseAlert {
    /** How much it matters: a member down outranks an idle one. */
    weight: 1 | 2 | 3;
    text: string;
}

/** What a base needs looked at, the most pressing first. */
export const baseAlerts = (
    base: Base,
    people: Map<string, Character>,
    items: Item[],
    /** The calendar day, and whether random encounters are off: for a raid's warning. */
    context: { today?: number; encountersOff?: boolean } = {}
): BaseAlert[] => {
    const alerts: BaseAlert[] = [];
    const raid = raidAlert(base, context.today ?? 0, context.encountersOff, staffOf(base, 'watch', people).length > 0);
    if (raid) alerts.push(raid);
    stationsAt(base).forEach(station => {
        const who = people.get(station.characterId);
        if (!who) return;
        if (who.currentHealth <= 0) alerts.push({ weight: 3, text: `${who.name} is down.` });
        else if (!roleOf(station)) alerts.push({ weight: 1, text: `${who.name} has no role.` });
        else if (isIdle(base, who.id)) alerts.push({ weight: 2, text: `${who.name} has no room to work: their role's building is full or gone.` });
    });
    /* While raiders hold ground the raid's own alert says why nothing is worked. */
    if (base.workNote && !workPaused(base)) alerts.push({ weight: 2, text: `Builders: ${base.workNote}` });
    if (capacityOf(base, items, people).over) alerts.push({ weight: 2, text: 'The store is over capacity: production runs at half.' });
    const crews = crewsOf(base, people);
    producersOf(base).forEach(producer => {
        const note = currentNote(base, producer, crews.get(producer.key) ?? []);
        if (note) alerts.push({ weight: note.startsWith('Nobody') ? 1 : 2, text: `${producer.def.name}: ${note}` });
    });
    /* What raiders broke, until it is mended (`Breaking.ts`). */
    const broken = brokenTiles(base);
    if (broken.length > 0) {
        const names = [...new Set(broken.map(one => one.choice.name.toLowerCase()))];
        const open = broken.some(one => isBarrier(one.recipe));
        alerts.push({
            weight: 2,
            text: `${broken.length} broken tile${broken.length === 1 ? '' : 's'} to mend: ${names.join(', ')}.`
                + (open ? ' A broken wall, door or fence lets anybody through.' : '')
        });
    }
    const blocked = layersOf(base).reduce((sum, layer) => sum + Object.values(layer.chunks).reduce((count, chunk) =>
        count + Object.values(chunk.tiles ?? {}).filter(tile => tile.refill?.until !== undefined).length, 0), 0);
    if (blocked > 0) alerts.push({ weight: 1, text: `Floodwater or lava still blocks ${blocked} tile${blocked === 1 ? '' : 's'}.` });
    return alerts.sort((a, b) => b.weight - a.weight);
};

/** How pressing a base's alerts are, all told: what the list of bases is sorted by. */
export const alertScore = (alerts: BaseAlert[]): number => alerts.reduce((sum, one) => sum + one.weight, 0);

/** A base's goods by catalogue category, each sorted by name, and its trade loads. */
export const storageByCategory = (base: Base, items: Item[]): { categories: Array<{ category: string; goods: Array<{ name: string; count: number }> }>; loads: Array<{ tag: string; count: number }> } => {
    const byId = new Map(items.map(item => [item.id, item]));
    const goods = goodsOf(base);
    const grouped = new Map<string, Array<{ name: string; count: number }>>();
    Object.entries(goods.items).forEach(([id, count]) => {
        const item = byId.get(id);
        if (!item || count <= 0) return;
        const list = grouped.get(item.category) ?? [];
        list.push({ name: item.name, count });
        grouped.set(item.category, list);
    });
    return {
        categories: [...grouped].sort((a, b) => a[0].localeCompare(b[0]))
            .map(([category, list]) => ({ category, goods: list.sort((a, b) => a.name.localeCompare(b.name)) })),
        loads: Object.entries(goods.loads).filter(([, count]) => count > 0).map(([tag, count]) => ({ tag, count }))
    };
};

/** Everything every base holds, added up by name, and loads by tag. */
export const combinedStorage = (bases: Base[], items: Item[]): { goods: Array<{ name: string; count: number; where: number }>; loads: Array<{ tag: string; count: number }> } => {
    const byId = new Map(items.map(item => [item.id, item]));
    const goods = new Map<string, { count: number; where: Set<string> }>();
    const loads = new Map<string, number>();
    bases.forEach(base => {
        const held = goodsOf(base);
        Object.entries(held.items).forEach(([id, count]) => {
            const name = byId.get(id)?.name;
            if (!name || count <= 0) return;
            const entry = goods.get(name) ?? { count: 0, where: new Set<string>() };
            entry.count += count;
            entry.where.add(base.id);
            goods.set(name, entry);
        });
        Object.entries(held.loads).forEach(([tag, count]) => { if (count > 0) loads.set(tag, (loads.get(tag) ?? 0) + count); });
    });
    return {
        goods: [...goods].map(([name, one]) => ({ name, count: one.count, where: one.where.size })).sort((a, b) => a.name.localeCompare(b.name)),
        loads: [...loads].map(([tag, count]) => ({ tag, count })).sort((a, b) => a.tag.localeCompare(b.tag))
    };
};

/** Everybody stationed at any base, with where. */
export const everyoneStationed = (bases: Base[], people: Map<string, Character>): Array<{ who: Character; base: Base; role: string | null }> =>
    bases.flatMap(base => stationsAt(base).flatMap(station => {
        const who = people.get(station.characterId);
        return who ? [{ who, base, role: roleOf(station) }] : [];
    })).sort((a, b) => a.base.name.localeCompare(b.base.name) || a.who.name.localeCompare(b.who.name));

/** Where a base lies from the party on the overland, in words: *12 tiles north-west*, or *here*. */
export const directionTo = (from: Position, to: Position): string => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    if (distance === 0) return 'here';
    const ns = dy < -Math.abs(dx) / 2 ? 'north' : dy > Math.abs(dx) / 2 ? 'south' : '';
    const ew = dx < -Math.abs(dy) / 2 ? 'west' : dx > Math.abs(dy) / 2 ? 'east' : '';
    return `${distance} tile${distance === 1 ? '' : 's'} ${[ns, ew].filter(Boolean).join('-')}`;
};
