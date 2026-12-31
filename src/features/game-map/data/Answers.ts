/**
 * What a player can ask anybody, and what they are told.
 *
 * The prologue sends the player off to find out the name of the town, why the woman looked at them
 * and whether anybody heard a bell, and until now nobody could be asked anything at all. There are
 * a few questions, and every answer that names a thing (a town, a ruin, a price, a job, a person)
 * reads it from the game, so whatever is said here can be gone to and found.
 *
 * Who answers matters: a curt man says less than a warm one, a scholar has read about bells. The
 * voice is the prologue's: short, plain, a little to one side.
 *
 * Pure. `utils/TownTalk.ts` finds out what is true; `trade/components/TalkPanel.tsx` shows it.
 */

import { hashSeed } from '../../../shared/utils/Rng';
import { capital, listed, withArticle } from '../../../shared/utils/Words';
import { Moment } from '../utils/Greeting';
import { Temper } from './Greetings';

/** A place out in the world, as somebody here would point at it. */
export interface PlaceNear {
    name: string;
    kind: 'city' | 'dungeon';
    tiles: number;
    bearing: string;
    /** The party has finished it. */
    cleared?: boolean;
    /** What is at the bottom of it (`DungeonGoals.goalFor`). */
    goal?: { kind: 'slay' | 'relic' | 'cleanse' | 'seal'; boss?: string; bossKind?: string; relic?: string };
}

export interface TalkContext {
    who: {
        name: string;
        title: string;
        role?: string;
        group: string;
        temper: Temper;
        age?: 'old' | 'young';
        /** Whoever would come along if asked. */
        companion?: { race: string; className: string; profession: string };
    };
    moment: Moment;
    /** *Village*, *Town*: what a place of its size is called. */
    sizeName?: string;
    /** The square a run begins on, which has no name and no work. */
    square: boolean;
    /** What the land here has plenty of, and what it lacks: what is cheap and what is dear. */
    plenty: string[];
    scarce: string[];
    near: PlaceNear[];
    /** Work that somebody here offers: by whom, and which way they are from here. */
    jobs: Array<{ title: string; name: string; trade: string; way: string; mine: boolean }>;
    /** People with a trade worth asking for, and which way they are from here. */
    trades: Array<{ trade: string; name: string; way: string; role: string }>;
}

export interface Question {
    id: string;
    /** What the player says. */
    ask: string;
    when?: (talk: TalkContext) => boolean;
    answer: (talk: TalkContext) => string[];
}

/** One of several ways to say it: always the same one for the same person. */
const oneOf = <T>(talk: TalkContext, about: string, ways: T[]): T => ways[hashSeed(`${about}:${talk.who.name}`) % ways.length];



/** *the Black Bastion*, *Yewdale*, and how to get there. */
const wayThere = ({ name, tiles, bearing }: PlaceNear): string =>
    `${capital(name)} lies ${bearing} of here, ${tiles === 1 ? 'one tile' : `${tiles} tiles`} on your map`;

const HOLDERS: Record<string, string[]> = {
    crown: ['The Crown holds it, and counts it once a year to be sure.', 'It is the Crown\'s. There is a seal on it somewhere.'],
    covenant: ['The Covenant looks after it, and after us, whether we have asked or not.', 'It belongs to the Covenant. You will have seen the lamps.'],
    consortium: ['The Consortium runs it, the way one runs a shop.', 'It is a Consortium town. Everything here is for sale but the bench.'],
    freeholders: ['Nobody holds it but us. We are Freeholders. We vote on things.', 'It is Freeholder land. The lord\'s house is a cheese store now.']
};

const KNOWN_FOR: Partial<Record<string, string>> = {
    sea: 'We live off the water, and now and then the water gets something back.',
    river: 'The river built it, and takes a street back in a bad year.',
    fertile: 'It is good ground. You could plant a boot.',
    mineral: 'It is the hill we are here for. The hill, and what is in it.',
    forest: 'We cut wood. Then we burn it, and cut more.',
    danger: 'It is the edge of things out here, and you will notice that the doors are thick.',
    magical: 'Odd things happen, but quietly. We have gotten used to quiet ones.',
    religious: 'People come to pray, and buy a pie on the way out.',
    noble: 'There are good families here. They will tell you so.',
    trade: 'Everybody passes through. That is what it is for.',
    military: 'There are more spears than spoons. It eats well enough.',
    tourism: 'People come to look at it. We have never found out at what.'
};

/** What the town is known for, most of all. */
const knownFor = (talk: TalkContext): string | undefined => {
    const traits = talk.moment.traits;
    if (!traits) return undefined;
    const best = Object.entries(traits).filter(([trait, score]) => score >= 4 && KNOWN_FOR[trait]).sort((a, b) => b[1] - a[1])[0];
    return best && KNOWN_FOR[best[0]];
};

/** About how many, as somebody who lives there would put it. */
const about = (count: number): string => {
    if (count < 30) return `${count} of us`;
    const step = count < 200 ? 10 : count < 2000 ? 50 : 500;
    return `about ${(Math.round(count / step) * step).toLocaleString('en-US')} of us`;
};

const town = (talk: TalkContext): string[] => {
    const { moment, who } = talk;
    if (talk.square) {
        const next = talk.near.find(one => one.kind === 'city');
        return [
            oneOf(talk, 'square', [
                'This? This is only the square. It had a name when there was more of it.',
                'A square with a stair in it. Nobody has called it anything for years.'
            ]),
            ...(next ? [`The town you want is ${next.name}. ${wayThere(next)}. There are people there, and doors that open.`] : [])
        ];
    }
    const size = talk.sizeName ? withArticle(talk.sizeName.toLowerCase()) : 'a town';
    const first = who.companion
        ? `${moment.town}, they tell me. ${capital(size)}. I only sleep here.`
        : oneOf(talk, 'town', [
            `${moment.town}. ${capital(size)}, and ${moment.population ? about(moment.population) : 'some of us'} when everybody is in.`,
            `You are in ${moment.town}. ${moment.population ? `There are ${about(moment.population)}` : 'There are some of us'}, and you have been noticed by most.`,
            `${moment.town}! You walked in and did not ask at the gate? Well. ${moment.town}. ${capital(size)}.`
        ]);
    const holder = moment.faction && HOLDERS[moment.faction] ? oneOf(talk, 'holder', HOLDERS[moment.faction]) : undefined;
    if (who.temper === 'curt') return [first, ...(holder ? [holder] : [])];
    const goods = talk.plenty.length > 0 && talk.scarce.length > 0
        ? `There is always ${listed(talk.plenty)} here, and never enough ${listed(talk.scarce).replace(/ and /, ' or ')}. Bring some, if you are ever coming anyway.`
        : undefined;
    return [first, [holder, knownFor(talk)].filter(Boolean).join(' '), ...(goods ? [goods] : [])].filter(line => line.length > 0);
};

const work = (talk: TalkContext): string[] => {
    const mine = talk.jobs.filter(job => job.mine);
    if (mine.length > 0) {
        return [mine.length === 1
            ? `I have something, as it happens. ${mine[0].title}, I call it. It is there, if you will have it.`
            : `I have ${['no', 'one', 'two', 'three', 'four'][mine.length] ?? 'many'} things that want doing, as it happens. They are there, if you will have them.`];
    }
    if (talk.square) {
        const next = talk.near.find(one => one.kind === 'city');
        return [next
            ? `Not on these stones. In ${next.name} there is a board, and people who want things. ${wayThere(next)}.`
            : 'Not on these stones.'];
    }
    if (talk.jobs.length === 0) {
        return [oneOf(talk, 'no-work', [
            'Not that I have heard. Everybody is doing their own, and complaining.',
            'Nothing this week. It is either very good or very bad, when nobody wants anything.'
        ])];
    }
    const told = talk.jobs.slice(0, talk.who.temper === 'curt' ? 1 : 2);
    return [
        oneOf(talk, 'work', ['There is always somebody who wants something.', 'Work? There is some about.', 'If you have hands and no sense, there is.']),
        ...told.map(job => `${job.name}, ${job.trade}, is asking for help with a thing. “${job.title}.” That is ${job.way} from here.`),
        ...(talk.jobs.length > told.length ? ['There are others who want something. They will tell you themselves, at length.'] : [])
    ];
};

/** What is at the bottom of a ruin, as far as anybody up here knows. */
const saidOfRuin = (place: PlaceNear): string => {
    const it = place.goal;
    if (place.cleared) return 'It is quiet, these days. I hear that somebody saw to that.';
    if (!it) return 'Nobody goes there for the view.';
    if (it.kind === 'relic') return `They say that there is ${it.relic} at the bottom. They say it from up here.`;
    if (it.kind === 'seal') return 'Something at the bottom of it is open that should be shut. That is all that anybody has come back with.';
    return `The thing that lives at the bottom is called ${it.boss}. ${capital(withArticle((it.bossKind ?? 'something').toLowerCase()))}, if you can believe the one who ran fastest.`;
};

const road = (talk: TalkContext): string[] => {
    const towns = talk.near.filter(one => one.kind === 'city').slice(0, 2);
    /* One that is still worth going to comes before one that somebody has seen to, however near that is. */
    const ruins = talk.near.filter(one => one.kind === 'dungeon').sort((a, b) => Number(a.cleared === true) - Number(b.cleared === true)).slice(0, talk.who.temper === 'curt' ? 1 : 2);
    if (towns.length + ruins.length === 0) {
        return ['The road goes out, and after a while it stops being ours. I have never met anybody who had been to the end of it.'];
    }
    return [
        ...(towns.length > 0 ? [`${wayThere(towns[0])}.${towns[1] ? ` ${wayThere(towns[1])}. It is further, and no better.` : ' They will tell you that it is the better town.'}`] : []),
        ...ruins.map((ruin, at) => `${at === 0 ? 'And there are the old places. ' : ''}${wayThere(ruin)}. ${saidOfRuin(ruin)}`)
    ];
};

/** What a stranger needs first, and who has it: the first of the trades that the town has. */
const NEEDS: Array<[need: string, roles: string[]]> = [
    ['For a bed', ['innkeeper', 'host']],
    ['For anything with an edge', ['smith', 'armourer', 'cutler', 'fletcher', 'bowyer']],
    ['If you are hurt', ['healer', 'physician', 'apothecary', 'cleric', 'herbalist']],
    ['For work, or for company', ['guildmaster']],
    ['For rope, lamps and the like', ['shopkeeper', 'ironmonger', 'trader', 'pedlar', 'tinker', 'merchant']]
];

const people = (talk: TalkContext): string[] => {
    const told = NEEDS.flatMap(([need, roles]) => {
        const who = roles.map(role => talk.trades.find(one => one.role === role)).find(one => one !== undefined);
        return who ? [`${need}, ${who.name}, ${who.trade}. That is ${who.way}.`] : [];
    });
    if (told.length === 0) return ['Me, and I am not much use.'];
    return told.slice(0, talk.who.temper === 'curt' ? 2 : 4);
};

const SELF: Record<string, string[]> = {
    guard: ['I stand. Then somebody else stands, and I sleep. It is not a bad life, if you have good boots.', 'I watch the gap between the last lamp and the first tree. Most of the job is not falling into it.'],
    clergy: ['I keep the lamps, and I listen. You would be surprised which of the two is heavier.'],
    scholar: ['I read things that nobody asked about, and write down what they say. One day somebody will ask. It will be raining, and I shall be out.'],
    mystic: ['I know what grows, and what it is good for, and whom it is bad for. People come when they have tried everything else.'],
    official: ['I sign for things. If nobody signed for them, they would still happen, but nobody would know whose fault it was.'],
    elder: ['I have been here the longest. That is a trade, if you do it long enough.'],
    hospitality: ['I feed people. It is the only thing I know of that everybody wants again the next day.'],
    merchant: ['I buy a thing, and then I wait for somebody to miss it. It is mostly the waiting.'],
    craft: ['I make things. When they break, people bring them back, and we look at them together and are sorry.'],
    labour: ['I lift what there is to lift. In the evening it is somewhere else, and so am I.'],
    country: ['I look after what is alive. It does not say thank you, but it also does not send letters.'],
    townsfolk: [
        'There is nothing to tell. I was born over there, and I have come this far.',
        'I do what there is. This week it was a fence.',
        'I am between things. I have been between them for eleven years.',
        'I had a shop once. Now I have a chair, and I look at the shop.',
        'I am married to somebody you will like better.'
    ]
};

const TRAVELER_SELF: Record<Temper, string> = {
    warm: 'I go where people are going. It is the company I like, more than the places.',
    dry: 'I was on my way somewhere. I have stopped looking for the page it was on.',
    gloomy: 'I have outlived two companies and a horse. I do not say it to be hired.',
    proud: 'I am good at what I do. I have the letters to prove it, and I had a bag to keep them in.',
    curt: 'I fight. I walk. I do not cook.',
    curious: 'I want to see what is down there. Any of them. All of them. In order, if possible.'
};

const self = (talk: TalkContext): string[] => {
    const { who } = talk;
    if (who.companion) {
        const { race, className, profession } = who.companion;
        return [
            `${who.name}. ${capital(withArticle(className.toLowerCase()))}, before that ${withArticle(profession.toLowerCase())}, and ${withArticle(race.toLowerCase())} the whole time.`,
            TRAVELER_SELF[who.temper],
            'I have nothing here that I could not leave by noon.'
        ];
    }
    const age = who.age === 'old' ? ' I have been at it since before there was a roof on that.' : who.age === 'young' ? ' So far.' : '';
    return [`${who.name}.${who.role ? ` ${capital(who.title)}, as you see.` : ''}`, `${oneOf(talk, 'self', SELF[who.group] ?? SELF.townsfolk)}${age}`];
};

const rumors = (talk: TalkContext): string[] => {
    const { moment, who } = talk;
    const told: string[] = [];
    const { cleared, job, raid, holder } = moment.lately;
    if (holder) told.push(`That ${moment.holderName ?? 'somebody new'} has the town now. People are being careful with their opinions, for a week or two.`);
    if (raid) told.push(`That there was fighting at ${raid}, and that you were in it. I heard it with twice as many raiders.`);
    if (cleared) told.push(`That ${cleared} is finished. Somebody went all the way down and came up again. There is a good deal of drinking on the strength of it.`);
    if (job) told.push(job === who.name
        ? 'That you did right by me. I may have mentioned it to one or two people. It goes around faster than you would think.'
        : `That you did right by ${job}. It goes around faster than you would think. So would the other thing.`);

    const ruin = talk.near.find(one => one.kind === 'dungeon' && !one.cleared && one.goal);
    if (ruin && told.length < 2) told.push(`About ${ruin.name}? ${saidOfRuin(ruin)}`);
    if (talk.scarce.length > 0 && told.length < 2) {
        told.push(`That there is no ${listed(talk.scarce).replace(/ and /, ' or ')} to be had for a sensible price. A cart of it would make somebody popular.`);
    }
    if (told.length === 0) told.push('Nothing. It has been so quiet that people have started on the weather.');
    return who.temper === 'curt' ? told.slice(0, 1) : told.slice(0, 2);
};

const BELL: Record<Temper, string> = {
    warm: 'A bell? Under water? No, my dear. Sit down for a bit. When did you last eat?',
    dry: 'Under water. No. We keep ours on top of things.',
    gloomy: 'I did not hear anything. I was awake, and I did not hear it, and I would thank you not to ask again.',
    proud: 'Our bell is in a tower, where a bell belongs.',
    curt: 'No.',
    curious: 'A bell under water? No! What does it sound like? Is it lower? Who was ringing it?'
};

const bell = (talk: TalkContext): string[] => {
    if (talk.who.role === 'witness') {
        return [
            'I heard it. The night you came. Like a bell, under water. I put my basket down, and it was still going on.',
            'They will tell you that it was the wind. There was no wind. The smoke was going straight up.',
            'Nobody else will say so. You can ask them. You will see them not say it.'
        ];
    }
    if (talk.who.group === 'scholar' || talk.who.group === 'clergy') {
        return [
            'Who told you to ask that?',
            'It is in the oldest book we have, one line, and somebody has cut out the next. “It rang below, and one came.” It does not say below what. It does not say what came.'
        ];
    }
    return [BELL[talk.who.temper]];
};

export const QUESTIONS: Question[] = [
    {
        id: 'look', ask: 'You looked at me, when I woke. Why?', when: talk => talk.who.role === 'witness',
        answer: () => [
            'You came out of nothing. I was looking at the stones, and then I was looking at you.',
            'And there is the coat. The last one had a coat like that. Not the same one. The same kind of wrong.',
            'I had almost stopped thinking about him. Then you sat up.'
        ]
    },
    { id: 'bell', ask: 'Did you hear a bell? As if it were under water?', answer: bell },
    {
        id: 'before', ask: 'Somebody came here before me?', when: talk => talk.who.role === 'witness',
        answer: talk => [
            'Two, this year, that I know of. All at once, the way you came, and wet to the skin. It had not been raining.',
            'They asked me what you are asking. Then they went up the road to look for the way back, and they did not come down it again.',
            talk.near.some(one => one.kind === 'city')
                ? `If you want to know more, ask at the guildhall in ${talk.near.find(one => one.kind === 'city')!.name}, if it has one. And do not tell them I sent you.`
                : 'If you want to know more, ask at a guildhall. And do not tell them I sent you.'
        ]
    },
    { id: 'town', ask: 'What is this place?', answer: town },
    { id: 'work', ask: 'Is there any work?', answer: work },
    { id: 'road', ask: 'What lies around here?', answer: road },
    { id: 'people', ask: 'Who should I know here?', when: talk => !talk.square, answer: people },
    { id: 'rumors', ask: 'What are people talking about?', when: talk => !talk.square, answer: rumors },
    { id: 'self', ask: 'And who are you?', when: talk => talk.who.role !== 'witness', answer: self },
    {
        id: 'self', ask: 'And who are you?', when: talk => talk.who.role === 'witness',
        answer: talk => [`${talk.who.name}. I carry eggs across this square twice a day. That is all I am, and it is why I see things.`]
    }
];

/** What can be asked of somebody, in order. */
export const questionsFor = (talk: TalkContext): Question[] => QUESTIONS.filter(one => !one.when || one.when(talk));
