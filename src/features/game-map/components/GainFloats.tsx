import React, { useEffect, useState } from 'react';
import { Position } from '../../room-editor/types/Room';
import { GAIN_MS, GAIN_STAGGER_MS, GainNews, listenForGains } from '../utils/Gains';

interface Shown { news: GainNews; until: number }

/**
 * What the party has gained a moment ago, for a flat map to show (`utils/Gains.ts`): each gain is
 * kept until its last line has been seen.
 */
export const useGainFloats = (): GainNews[] => {
    const [shown, setShown] = useState<Shown[]>([]);
    useEffect(() => listenForGains(news => {
        const until = Date.now() + GAIN_MS + (news.lines.length - 1) * GAIN_STAGGER_MS;
        setShown(before => [...before, { news, until }]);
    }), []);
    useEffect(() => {
        if (shown.length === 0) return undefined;
        const first = Math.min(...shown.map(one => one.until));
        const clear = window.setTimeout(
            () => setShown(before => before.filter(one => one.until > Date.now())), Math.max(0, first - Date.now()) + 20);
        return () => window.clearTimeout(clear);
    }, [shown]);
    return shown.map(one => one.news);
};

/** The gains that are shown over one cell or tile of a map. */
export interface GainsAt { at: Position; news: GainNews[] }

/** Gains gathered by the cell each of them is shown over, in the order they came. Those with no cell are left out. */
const gathered = (news: GainNews[], cellOf: (one: GainNews) => Position | null | undefined): GainsAt[] => {
    const byCell = new Map<string, GainsAt>();
    news.forEach(one => {
        const at = cellOf(one);
        if (!at) return;
        const key = `${at.x},${at.y}`;
        byCell.set(key, { at, news: [...(byCell.get(key)?.news ?? []), one] });
    });
    return [...byCell.values()];
};

/**
 * Where on a place's map each gain is shown: over the cell it names, over whoever it names
 * while they are on the map, and otherwise over whoever is led.
 */
export const gainsOnPlace = (
    news: GainNews[], whereIs: (entityId: string) => Position | null | undefined, leader: Position | null | undefined
): GainsAt[] => gathered(news, ({ where }) => where.cell ?? (where.over ? whereIs(where.over) : null) ?? leader);

/** The same on the overland: over the tile it names while that tile is on the map, and otherwise over the party. */
export const gainsOnLand = (news: GainNews[], party: Position, shownTile: (at: Position) => boolean): GainsAt[] =>
    gathered(news, ({ where }) => (where.tile && shownTile(where.tile) ? where.tile : party));

/**
 * The words themselves, over the slot they are put into: one line for each kind of thing, above
 * each other, one after the other, each rising a little and gone in about two seconds. Only for
 * the eye: the log has said it, and a click goes through them.
 */
const GainFloats: React.FC<{ news: GainNews[] }> = ({ news }) => (news.length === 0 ? null : (
    <span className="gain-floats" aria-hidden="true">
        {news.map(one => one.lines.map((line, index) => (
            <span
                key={`${one.key}:${index}`}
                className={`gain-float ${line.tone}`}
                style={{ animationDelay: `${index * GAIN_STAGGER_MS}ms`, animationDuration: `${GAIN_MS}ms` }}
            >
                {line.text}
            </span>
        )))}
    </span>
));

/**
 * All of them over a flat map: a layer of its own in the map's world, over the party's figures
 * (`FigureLayer`), with each gain in a slot the size of a cell at its cell. It takes no clicks.
 */
export const GainLayer: React.FC<{ tile: number; gains: GainsAt[] }> = ({ tile, gains }) => (gains.length === 0 ? null : (
    <div className="gain-layer" aria-hidden="true">
        {gains.map(({ at, news }) => (
            <span
                key={`${at.x},${at.y}`}
                className="gain-slot"
                style={{ transform: `translate(${at.x * tile}px, ${at.y * tile}px)`, width: tile, height: tile }}
            >
                <GainFloats news={news} />
            </span>
        ))}
    </div>
));
