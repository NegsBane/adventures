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
    /** A body of their own (`character-builder/utils/Looks.bodyOf`). `folk` then only says what they wear. */
    custom?: { [key: string]: Json };
    /** How large, beside a grown human or a usual animal of the kind. */
    size: number;
}

export interface Arms {
    weapon: string;
    other?: string;
    /** Which thing it is (`utils/ArmsModels.ts`); `weapon` and `other` say how it is used. */
    model?: string;
    otherModel?: string;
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
    /** What `redress` asked for is seen now; `n` is the number it had. */
    | { say: 'dressed'; n: number }
    | { say: 'chunk'; x: number; y: number }
    | { say: 'cell'; id: string; x: number; y: number; led: boolean }
    | { say: 'pose'; x: number; y: number; yaw: number; pitch?: number; wind: number; fight: boolean; rides: boolean; wet: number }
    | { say: 'led'; id: string }
    /** Somebody of the party has gone from the stage (`on`), or has come back: only the one who is led is there while nothing threatens. */
    | { say: 'away'; id: string; on: boolean }
    | { say: 'strike'; by: string; to: string; heavy: boolean; behind: boolean; worth: number; shot: boolean; near?: boolean; shaft?: boolean; spell: string }
    | { say: 'cast'; by: string; to: string; spell: string }
    | { say: 'blocked' | 'parried'; by: string; id: string }
    | { say: 'fell' | 'gone' | 'wakes'; id: string }
    | { say: 'focus' | 'use'; what: string }
    | { say: 'sail'; on: boolean }
    | { say: 'sails'; on: boolean; why?: string }
    | { say: 'mouse'; on: boolean }
    /** Somebody has smashed the chest on a cell of the place: it counts as opened. Nothing else that breaks is told. */
    | { say: 'broke'; x: number; y: number; kind: string }
    /**
     * The cell of the place the middle of the view rests on, on the ground or on what stands there, up to 12 m from the leader:
     * beyond that the farthest one that way. -1, -1: the sky. Said when it changes, in places only.
     */
    | { say: 'aim'; x: number; y: number }
    /** The leader has got to where `guide` led them. The guide has ended by itself. */
    | { say: 'guided' }
    /** The leader pushes against the end of where one can go: once for each push. */
    | { say: 'edge'; of: 'sea' | 'land' };

/** What `work` can be, in an order of that name and in the field of `spawn` and `move`. */
export type WorkKind = 'chop' | 'mine' | 'dig' | 'cut' | 'build' | 'reap' | 'pick' | 'pluck' | 'fish' | 'kneel' | 'take';

/** Leads the way to a cell of the place, or a tile of open country; without `to` it ends. A new one takes the place of the old one. */
export interface GuideOrder extends Order {
    do: 'guide';
    to?: [number, number];
    /** Shown with the distance at the edge of the picture while the end is out of view. */
    label?: string;
    /** It is a building: whoever is in any room of it is there. */
    inside?: boolean;
}

/** Those of the party walk beside the leader for so many seconds, also while all is quiet. No ids, or 0 seconds: they go. */
export interface WalkAlongOrder extends Order {
    do: 'walkalong';
    ids: string[];
    seconds: number;
    /** Somebody on the stage who has just joined: the first of `ids` comes where they stand, and they go in the same moment. */
    instead?: string;
}

/** Fields of `spawn`, and of `move` for somebody who is there already. */
export interface Errand {
    /** Walks to this cell (a free one beside it, if nobody can stand there) and stays about. */
    goes?: [number, number];
    /** Keeps doing this work there, turned to the cell of `goes`. '' ends it. */
    work?: WorkKind | '';
}

/** Fields of `spawn` and `stats`. */
export interface Hunter {
    /** Goes after the party and whoever stands with it from anywhere in the place, on the way around walls, without having to notice them first. */
    hunts?: boolean;
    /** Of side 2: stands with the party. They fight its foes by themselves near where they stand, and are fought by them. */
    defends?: boolean;
}

/**
 * Fields of `place`, for ground that is not flat (`native/README.md`, "Heights"; the rules are `game-map/utils/Relief.ts`).
 * `steps` and `timber_steps` among its cells are flights of stairs, which turn to what there is to climb beside them.
 */
export interface Heights {
    /** How high each cell lies, in steps of half a meter, coded as `cells`: a level, or `[level, how often]`. */
    heights?: Array<number | [number, number]>;
    /** What holds higher ground: rock, as in the wild. Without it a wall of cut stone. */
    faces?: 'rock';
}

/** Field of `cell`. */
export interface Leveled {
    /** Somebody has dug its ground down or filled it up: how high it lies now, in the same steps. */
    level?: number;
}

/** Which side somebody is on. */
export const SIDE = { party: 0, foes: 1, others: 2 } as const;
