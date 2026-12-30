/**
 * What the game and the live world say to one another — `native/README.md` has every message.
 *
 * The world is a stage. The game says what is there (`{ do: … }`), the engine lets it live, and
 * tells what happened (`{ say: … }`). Who can hit how hard, what is in a chest and what a quest
 * wants stay here, in the rules the game has always had; the engine knows only where everybody
 * stands and what they are doing.
 */

export type Json = string | number | boolean | null | undefined | Json[] | { [key: string]: Json };

/** An order for the stage. */
export interface Order { do: string; [key: string]: Json }

/** What a body looks like: a person of any kind, or an animal or monster. */
export interface Look {
    /** The same key, the same body: the engine makes each only once. */
    look: string;
    folk?: { [key: string]: Json };
    creature?: { [key: string]: Json };
    /** How large, beside a grown human or a usual animal of the kind. */
    size: number;
}

export interface Arms {
    weapon: string;
    other?: string;
    magic?: string;
    shield?: string;
    [key: string]: Json;
}

/** What a caster throws when they cast. */
export interface Bolt {
    key: string;
    color: string;
    speed?: number;
    /** Meters around where it lands. */
    blast?: number;
    /** For oneself or one's friends: nothing flies. */
    own?: boolean;
    /** What kind of magic it is to look at: fire, frost … (`utils/SpellLooks.ts`). */
    kind?: string;
    [key: string]: Json;
}

export type Report =
    | { say: 'ready' }
    /** How many models of a new place are still on their way; 0: all are there. */
    | { say: 'loading'; left: number }
    | { say: 'stands' }
    | { say: 'chunk'; x: number; y: number }
    | { say: 'cell'; id: string; x: number; y: number; led: boolean }
    | { say: 'pose'; x: number; y: number; yaw: number; wind: number; fight: boolean; rides: boolean; wet: number }
    | { say: 'led'; id: string }
    /** Somebody of the party has gone from the stage (`on`), or has come back: only the one who is led is there while nothing threatens. */
    | { say: 'away'; id: string; on: boolean }
    | { say: 'strike'; by: string; to: string; heavy: boolean; behind: boolean; worth: number; shot: boolean; spell: string }
    | { say: 'cast'; by: string; to: string; spell: string }
    | { say: 'blocked' | 'parried'; by: string; id: string }
    | { say: 'fell' | 'gone' | 'wakes'; id: string }
    | { say: 'focus' | 'use'; what: string }
    | { say: 'sail'; on: boolean }
    | { say: 'sails'; on: boolean; why?: string }
    | { say: 'mouse'; on: boolean }
    /** Somebody has smashed the chest on a cell of the place: it counts as opened. Nothing else that breaks is told. */
    | { say: 'broke'; x: number; y: number; kind: string };

/** Which side somebody is on. */
export const SIDE = { party: 0, foes: 1, others: 2 } as const;
