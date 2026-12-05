/**
 * How a member's health is drawn: which colour the bar is, and how full.
 *
 * Shared by the roster card and the portraits on the map, so the two cannot disagree about
 * whether somebody is *wounded* or *critical*.
 */

import { Character } from '../../character-builder/types/Character';

export const healthTone = (current: number, max: number): string => {
    if (max <= 0) return 'unknown';
    const ratio = current / max;
    if (ratio <= 0) return 'down';
    if (ratio <= 0.34) return 'critical';
    if (ratio <= 0.67) return 'wounded';
    return 'healthy';
};

/**
 * How somebody looks, in a word — for a creature, whose numbers the party cannot see.
 *
 * Enemies showed no health at all, in the tooltip or on the map, so a bat swarm could take
 * thirty damage with no sign of how near it was to dropping — which is the one thing that
 * decides whether to press on, drink or run. Words rather than numbers: the party is
 * looking at it, not reading its sheet. The bands are `healthTone`'s.
 */
export const condition = (current: number, max: number): string => {
    const tone = healthTone(current, max);
    if (tone === 'healthy') return current >= max ? 'unhurt' : 'lightly hurt';
    if (tone === 'wounded') return 'wounded';
    if (tone === 'critical') return 'badly hurt';
    if (tone === 'down') return 'down';
    return 'unhurt';
};

/** Health as a percentage of the bar, clamped — a negative or overhealed number still draws. */
export const healthPercent = (member: Character): number =>
    member.maxHealth > 0
        ? Math.max(0, Math.min(100, (member.currentHealth / member.maxHealth) * 100))
        : 0;
