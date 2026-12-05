/**
 * A colour a shade darker or lighter — for the shadow side of a coat or the shine on hair, where
 * the base colour is somebody's own rather than one picked by hand (`Races.humanIn`, and the
 * townsfolk's clothes in `game-map/utils/NpcFigures.ts`).
 */

/** `#rrggbb` moved towards black (negative) or white (positive) by `amount`, 0 to 1. */
export const tint = (hex: string, amount: number): string => {
    const value = parseInt(hex.replace('#', ''), 16);
    const channel = (shift: number) => {
        const c = (value >> shift) & 0xff;
        const moved = amount < 0 ? c * (1 + amount) : c + (255 - c) * amount;
        return Math.max(0, Math.min(255, Math.round(moved))).toString(16).padStart(2, '0');
    };
    return `#${channel(16)}${channel(8)}${channel(0)}`;
};
