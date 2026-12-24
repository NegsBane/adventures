/**
 * Keyboard movement, shared by the overworld and the tactical map.
 *
 * Three layouts are supported at once so the player never has to learn a scheme:
 *
 * | Direction | WASD | Arrows / navigation cluster |
 * |-----------|------|-----------------------------|
 * | N  | `W` | `↑`        |
 * | S  | `S` | `↓`        |
 * | W  | `A` | `←`        |
 * | E  | `D` | `→`        |
 * | NW | `Q` | `Home`     |
 * | NE | `E` | `PageUp`   |
 * | SW | `Z` | `End`      |
 * | SE | `C` | `PageDown` |
 *
 * The arrow + navigation-cluster set exists so a left-handed player can drive the whole
 * game from the right of the keyboard, mirroring the WASD/QEZC block on the left.
 */

import { useEffect } from 'react';
import { Position } from '../../room-editor/types/Room';
import { isTypingTarget, isActivationTarget } from '../../../shared/utils/KeyTargets';
import { useHeldSteps } from './useHeldSteps';
import { WALK_STEP_MS } from '../../sprites/data/Animations';

export interface DirectionalStep extends Position {
    /** Human-readable name, for logs and tooltips. */
    label: string;
}

/** Every recognised key, mapped to its step. Keys are matched case-insensitively. */
export const MOVEMENT_KEYS: Record<string, DirectionalStep> = {
    // Cardinals — WASD
    w: { x: 0, y: -1, label: 'north' },
    s: { x: 0, y: 1, label: 'south' },
    a: { x: -1, y: 0, label: 'west' },
    d: { x: 1, y: 0, label: 'east' },
    // Diagonals — QEZC
    q: { x: -1, y: -1, label: 'north-west' },
    e: { x: 1, y: -1, label: 'north-east' },
    z: { x: -1, y: 1, label: 'south-west' },
    c: { x: 1, y: 1, label: 'south-east' },
    // Cardinals — arrows
    arrowup: { x: 0, y: -1, label: 'north' },
    arrowdown: { x: 0, y: 1, label: 'south' },
    arrowleft: { x: -1, y: 0, label: 'west' },
    arrowright: { x: 1, y: 0, label: 'east' },
    // Diagonals — navigation cluster
    home: { x: -1, y: -1, label: 'north-west' },
    pageup: { x: 1, y: -1, label: 'north-east' },
    end: { x: -1, y: 1, label: 'south-west' },
    pagedown: { x: 1, y: 1, label: 'south-east' }
};

/**
 * Keys that act on the tile the party is standing on.
 *
 * Four of them, because every player already believes one of them is the answer.
 * `F` is the modern convention, `Enter` and `Space` are what anyone reaches for
 * without thinking, and `Insert` belongs to the same right-hand navigation cluster
 * that already drives the diagonals — so a left-handed player can interact without
 * crossing the keyboard.
 */
export const INTERACT_KEYS = ['f', 'enter', ' ', 'insert'];

/**
 * Keys that end the turn, and only while a fight is on.
 *
 * A deliberate **overlap** with `INTERACT_KEYS`, and it is the point rather than an
 * oversight. Ending the turn is the one thing a player does every single round, and
 * `Enter` and `Space` are what anybody reaches for without thinking — which is exactly
 * why they are already the interact keys. They cannot be both at once.
 *
 * So in a fight the pair everybody reaches for does the thing everybody does, and `F` and
 * `Insert` go on meaning *use what you are standing on*. Two keys each, nothing lost, and
 * the mode is not a subtle one: there is a turn bar across the top saying whose go it is,
 * and the minimap is gone from the corner.
 *
 * The alternative — keeping Space as interact and putting End turn somewhere else — was
 * rejected for the reason this list exists at all: a key nobody guesses is a key nobody
 * presses.
 */
export const END_TURN_KEYS = ['enter', ' '];

/**
 * Bind directional keys to a move handler, and the interact keys to an action.
 *
 * @param onStep     Called with the direction, in tile deltas.
 * @param enabled    When false, keys are ignored entirely.
 * @param onInteract Called for `F` or `Insert`, and for `Enter`/`Space` outside a fight.
 *                   Optional — the overworld has nothing to interact *with*, only places
 *                   to walk.
 * @param onEndTurn  Called for `Enter` or `Space`, and only while it is given. Passing it
 *                   is what says *a fight is on*; see `END_TURN_KEYS`.
 */
export const useDirectionalInput = (
    onStep: (step: DirectionalStep) => void,
    enabled = true,
    onInteract?: () => void,
    onEndTurn?: () => void
): void => {
    /*
     * Walking: a step at once, then one every `STEP_INTERVAL_MS` while a key is held — see
     * `useHeldSteps`. It stepped on each key press, which left the pace to the operating system's
     * key repeat: a step, a pause of half a second, then a scurry at thirty a second, and the same
     * pause on every change of direction.
     */
    useHeldSteps({
        onStep: (dx, dy) => {
            const step = Object.values(MOVEMENT_KEYS).find(one => one.x === dx && one.y === dy);
            if (step) onStep(step);
        },
        interval: STEP_INTERVAL_MS,
        enabled,
        /* Nor walk the party about behind the town map, which covers the whole view. */
        refuse: () => document.querySelector('.town-map-dialog') !== null
    });

    useEffect(() => {
        if (!enabled) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            // Never steal keys from a form field, and leave shortcuts alone.
            if (isTypingTarget(event.target)) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            /* Nor walk the party about behind the town map, which covers the whole view. */
            if (document.querySelector('.town-map-dialog')) return;

            const key = event.key.toLowerCase();

            /*
             * Ending the turn wins the overlap, and is asked first for that reason.
             *
             * `isActivationTarget` still guards it: after clicking the End turn button the
             * button has focus, the browser activates it on Space by itself, and firing
             * here as well would end two turns on one press. That is the same trap the
             * note on that function records, and it applies twice over now.
             */
            if (onEndTurn && END_TURN_KEYS.includes(key)) {
                if (isActivationTarget(event.target)) return;
                event.preventDefault();
                onEndTurn();
                return;
            }

            if (onInteract && INTERACT_KEYS.includes(key)) {
                if (isActivationTarget(event.target)) return;
                event.preventDefault();
                onInteract();
                return;
            }

            /* Movement keys are `useHeldSteps`'s, above. */
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enabled, onInteract, onEndTurn]);
};

/**
 * The pace of walking while a direction is held: one step's length (`WALK_STEP_MS`), which is
 * also how long the map takes to slide a cell (`useGlide`) and the figures' feet take to make a
 * step — so walking held is one steady glide with no stop between steps.
 */
export const STEP_INTERVAL_MS = WALK_STEP_MS;

/** The key hints shown in the UI. */
export const MOVEMENT_HINT = 'Move with WASD + QEZC, or arrows + Home/End/PgUp/PgDn';

export const INTERACT_HINT = 'F, Enter, Space or Insert to use what you are standing on';

/** What the two keys mean once a fight has started. See `END_TURN_KEYS`. */
export const END_TURN_HINT = 'Enter or Space to end your turn — F or Insert to use this tile';
