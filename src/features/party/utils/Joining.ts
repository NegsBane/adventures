/**
 * The moment somebody joins the party.
 *
 * They used to vanish on the spot: while nothing threatens, only the leader is seen, so a companion
 * who had taken days to find was a new portrait at the edge of the screen and nothing else. Now they
 * say something of their own, a banner shows who they are (`components/JoinBanner.tsx`), and in the
 * live world they walk along for a while (`WALK_ALONG` seconds; `LivePlace`, `LiveLand`).
 *
 * Every way into the party ends in `announceJoining`, once: in the street, at a guild, at a base.
 */

import { Character } from '../../character-builder/types/Character';
import { hashSeed } from '../../../shared/utils/Rng';
import { temperOf } from '../../game-map/utils/Greeting';
import { Temper } from '../../game-map/data/Greetings';

/** How long they walk beside the leader after joining, in seconds. */
export const WALK_ALONG = 90;

/** What they say about what they do. */
const BY_CLASS: Record<string, string[]> = {
    fighter: ['I will take the left. I always take the left. Do not ask.', 'Point me at it. I am not proud about which end.'],
    rogue: ['I walk quietly and I count things. You will get used to both.', 'If a door is shut, let me say hello to it first.'],
    wizard: ['I have read about most of what is out there. I should like to see whether they got it right.', 'Stand behind me when I start to mumble. Well behind.'],
    cleric: ['I will mend what gets broken. Try to break it one at a time.', 'I pray before breakfast. You need not, but you may keep the noise down.'],
    ranger: ['I go ahead, I come back, I tell you what is there. It is not complicated.', 'You walk loudly. We shall work on it.'],
    barbarian: ['When I start shouting, that is good. When I stop, come and look.', 'I do not do quiet. I say so now, so that nobody is disappointed.'],
    bard: ['Somebody has to remember all this, and make it rhyme.', 'I know a song about this road. It does not end well, but the tune is nice.'],
    paladin: ['I have sworn to a number of things. I will tell you if one of them comes up.', 'You have my shield. Try to stay on the good side of it.'],
    warlock: ['I have an arrangement with somebody. You will not meet them. You would know if you did.', 'If my eyes go dark, keep talking to me.'],
    sorcerer: ['It comes when I am angry, and also when I sneeze. I am sorry about your sleeve, in advance.', 'I never learned it. It was simply there one morning, and so was the hole in the roof.'],
    monk: ['I carry very little. You will be surprised by what it is enough for.', 'I will take the first watch. I like the hour when nobody wants anything.'],
    druid: ['Mind the moss. It was here first.', 'If I talk to a tree, let me finish. They are slow.']
};

/** And about where they come from. */
const BY_KIN: Record<string, string[]> = {
    human: ['I have said goodbye to my landlady. She wept. I owed her for two weeks.'],
    elf: ['It will be a few years at most. I have waited longer than that for a kettle.'],
    dwarf: ['I have my own hammer, my own bread, and my own views on your boots.'],
    halfling: ['I take up very little room, and I will need two breakfasts.'],
    orc: ['People step aside for me. It is quicker, in a market.'],
    gnome: ['I have made some improvements to my pack. It should not go off again.'],
    cinderscale: ['Let me sleep by the fire, and you will never find it out in the morning.'],
    fenhorn: ['The horns catch on doorways. You will hear a word now and then. It is not meant for you.']
};

/** And how they are. */
const BY_TEMPER: Record<Temper, string> = {
    warm: 'I am glad you asked. I had begun to think that nobody would.',
    dry: 'Well. That is my evening settled.',
    gloomy: 'I had a feeling about today. I have it most days, but still.',
    proud: 'You have made a sensible choice.',
    curt: 'Fine. Which way?',
    curious: 'Where are we going first? No, do not tell me. Is it far?'
};

const oneOf = (who: Character, about: string, ways: string[]): string => ways[hashSeed(`${about}:${who.name}`) % ways.length];

/** What somebody says as they join: how they are, and then what they do or where they are from. */
export const joiningWords = (who: Character): string => {
    const does = BY_CLASS[who.characterClass?.id];
    const kin = BY_KIN[who.race?.id];
    const second = does && kin ? (hashSeed(`joins:${who.name}`) % 3 === 0 ? kin : does) : does ?? kin;
    return `${BY_TEMPER[temperOf(who.name)]}${second ? ` ${oneOf(who, 'second', second)}` : ''}`;
};

export interface Joined {
    character: Character;
    says: string;
    /** The coin they put into the purse, in copper. */
    copper: number;
}

type Listener = (news: Joined) => void;
const listeners = new Set<Listener>();

/** Says to whoever shows it that somebody has joined. */
export const announceJoining = (news: Joined): void => [...listeners].forEach(listener => listener(news));

/** Hears of everybody who joins from now on. Call the result to stop listening. */
export const listenForJoining = (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};
