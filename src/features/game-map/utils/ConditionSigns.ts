/**
 * A small sign for each thing that is true about somebody for a few rounds, for their portrait.
 *
 * Poison was invisible: a cleric won his first fight and died of it seconds later, and the only word
 * of it had been a line in the log. The portrait is what the player looks at, so it says so there.
 *
 * By what a condition does as much as by its name, because conditions are data (`Condition.ts`) and
 * somebody may add one: whatever helps gets the arrow up, whatever takes health a drop.
 */

import { Character } from '../../character-builder/types/Character';
import { conditionById } from '../../magic/data/Conditions';
import { ActiveCondition } from '../../magic/types/Condition';
import { activeConditions, effectOf } from '../../magic/utils/Conditions';

export interface ConditionSign {
    id: string;
    /** One path in a square of 16. */
    path: string;
    color: string;
    /** Whether it takes health while it lasts: those come first, and beat. */
    hurts: boolean;
    /** What it is and does, how long it goes on, and what ends it. */
    says: string;
}

const DROP = 'M8 1.5c2.6 3.4 4.4 5.8 4.4 8.3a4.4 4.4 0 0 1-8.8 0C3.6 7.3 5.4 4.9 8 1.5Z';
const FLAME = 'M8.6 1c.4 2.6 4 4.4 4 8.3A4.6 4.6 0 0 1 8 14.5a4.6 4.6 0 0 1-4.6-4.8c0-2 1.2-3.3 2-4.6.4 1 .8 1.5 1.5 2C7.4 5 7.2 3 8.6 1Z';
const FLAKE = 'M7.2 1h1.6v3l2.1-1.3.8 1.4L9.6 5.4l0 1.6 1.4.8 2.6-1.5.8 1.4L11.8 9.2l2.6 1.5-.8 1.4L11 10.6l-1.4.8 0 .4 2.1 1.4-.8 1.4-2.1-1.3V15H7.2v-1.7l-2.1 1.3-.8-1.4 2.1-1.4v-.4L5 10.6l-2.6 1.5-.8-1.4 2.6-1.5-2.6-1.5.8-1.4L5 7.8 6.4 7V5.4L4.3 4.1l.8-1.4L7.2 4Z';
const KNOT = 'M8 1.8A6.2 6.2 0 1 0 8 14.2 6.2 6.2 0 0 0 8 1.8Zm0 2.4a3.8 3.8 0 0 1 3.6 2.6H4.4A3.8 3.8 0 0 1 8 4.2Zm-3.6 5h7.2a3.8 3.8 0 0 1-7.2 0Z';
const DOWN = 'M8 14 2.4 8.2h3.4V2h4.4v6.2h3.4Z';
const UP = 'M8 2 2.4 7.8h3.4V14h4.4V7.8h3.4Z';
const BANG = 'M6.6 1.5h2.8L9 9.8H7ZM8 11.2a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4Z';
const SHIELD = 'M8 1.4 13.4 3.4v4.4c0 3.2-2.2 5.6-5.4 6.8-3.2-1.2-5.4-3.6-5.4-6.8V3.4Z';

/** The first that fits by its name. */
const KNOWN: Array<[RegExp, string, string]> = [
    [/burn|fire/i, FLAME, '#ff8a3a'],
    [/poison|venom|disease/i, DROP, '#7fc96a'],
    [/bleed/i, DROP, '#ff5a4a'],
    [/corro|acid/i, DROP, '#c8d24a'],
    [/froz|chill/i, FLAKE, '#9adcff'],
    [/entangl|web|paralys|held|grapple/i, KNOT, '#c9b28a'],
    [/fright|fear|blind|charm|hex/i, BANG, '#c79aff'],
    [/steadied|ward/i, SHIELD, '#b8c4d8']
];

const signOf = (active: ActiveCondition): ConditionSign => {
    const effect = effectOf(active);
    const known = conditionById(active.id);
    const hurts = effect.tick !== undefined;
    const [, path, color] = KNOWN.find(([name]) => name.test(active.id))
        ?? [null, effect.boon ? UP : hurts ? DROP : DOWN, effect.boon ? '#8fe0a0' : hurts ? '#ff5a4a' : '#e0b060'];
    const says = [
        `${active.name}${known?.description ? `: ${known.description.replace(/\.$/, '')}` : ''}.`,
        effect.tick ? `Takes ${effect.tick.dice} health each round. After a fight it stops at 1.` : '',
        `${active.rounds} ${active.rounds === 1 ? 'round' : 'rounds'} more.`,
        known?.cure && !effect.boon ? known.cure : ''
    ].filter(Boolean).join(' ');
    return { id: active.id, path, color, hurts, says };
};

/** The signs on somebody's portrait: what hurts first, then what hinders, then what helps. */
export const conditionSigns = (who: Character): ConditionSign[] => {
    const rank = (one: ActiveCondition): number => (effectOf(one).tick ? 0 : effectOf(one).boon ? 2 : 1);
    return [...activeConditions(who)].sort((a, b) => rank(a) - rank(b)).map(signOf);
};
