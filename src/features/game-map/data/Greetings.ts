/**
 * What people say when they are spoken to, by who they are and what kind of day it is.
 *
 * Everybody without a trade drew from the same ten lines, so a town of fifty said each of them
 * five times. There are a few hundred here, most of them only for somebody: a guard, an old
 * woman, a town by the sea, a morning in the snow, the week after a dungeon was cleared. Who says
 * which is settled for the whole street at once (`utils/Greeting.ts`), so nobody says what their
 * neighbor has said while there is something else to say.
 *
 * Nothing here may promise what the game does not keep. A line may be gloomy, wrong about the
 * weather or about its own knee; it may not send the party somewhere for nothing.
 *
 * `{town}` is the town, `{cleared}` a dungeon near it the party has finished, `{giver}` somebody the
 * party has done a job for here, `{holder}` the power that holds the town, `{base}` the party's base.
 */

import { SettlementTrait } from '../../world/utils/SettlementTraits';

export type Temper = 'warm' | 'dry' | 'gloomy' | 'proud' | 'curt' | 'curious';
export const TEMPERS: Temper[] = ['warm', 'dry', 'gloomy', 'proud', 'curt', 'curious'];

export type HourOfDay = 'morning' | 'day' | 'evening' | 'night';
export type Lately = 'cleared' | 'job' | 'raid' | 'holder';

export interface When {
    /** Kinds of trade (`NpcPortraits.tradeGroupOf`), or `traveler` for whoever is passing through. Without it: people of no trade, and now and then the others. */
    trade?: string[];
    age?: 'old' | 'young';
    temper?: Temper;
    season?: Array<'spring' | 'summer' | 'autumn' | 'winter'>;
    weather?: Array<'rain' | 'storm' | 'snow' | 'fog' | 'clear' | 'heat'>;
    hour?: HourOfDay[];
    faction?: string;
    /** Under 300 people, or over 1500. */
    size?: 'small' | 'large';
    /** A trait of the town that is well over the usual. */
    trait?: SettlementTrait;
    lately?: Lately;
}

export const GREETINGS: Array<{ when: When; lines: string[] }> = [
    /* ---- Anybody, any day ---- */
    { when: {}, lines: [
        'You are not from the valley. No offense in it.',
        'There was a cart through here at dawn and nobody knows whose.',
        'Mind the third step by the well. Everybody says so and nobody fixes it.',
        'My brother went east for work. That was a while ago now.',
        'Watch yourself past the last house after dark. Or do not. It is your evening.',
        'I had a dog that looked at people the way you do.',
        'If you find a glove, it is mine. If you find two, one is mine.',
        'You have the walk of somebody who has slept on the ground.',
        'People say good day here. I am people. Good day.',
        'I was told to expect somebody taller.',
        'Nobody ever asks me the way. You were not going to, either.',
        'They say it was better before. They said it before, too.',
        'I have an errand. I have forgotten it. I am walking until it comes back.',
        'That is a good belt. I notice belts.',
        'There is a bench over there that wants somebody on it.',
        'I count strangers. You make it an even number.'
    ] },
    { when: { temper: 'warm' }, lines: [
        'You look as if you could use a chair and somebody to talk at you.',
        'New face! Do not let the old faces frighten you. They are like that at breakfast.',
        'If anybody here is short with you, it is their feet and not your fault.',
        'Come by again. I say that to everybody, and I mean it about half the time. This is one.',
        'You will want to eat something. You will. I can always tell.',
        'I hope the road was kind. If it was not, this is a good place to say so.'
    ] },
    { when: { temper: 'dry' }, lines: [
        'Welcome. That is the whole of the ceremony.',
        'A visitor. We had one of those in the spring.',
        'You have come to see the sights. That was one of them.',
        'If you are lost, you are in good company, and most of it was born here.',
        'We do have a ruin. It is where I live.',
        'I would shake hands, but then we would have to know each other.'
    ] },
    { when: { temper: 'gloomy' }, lines: [
        'It will get worse. I only say it so that nobody can say I did not.',
        'You came at a bad time. There has not been a good one that I know of.',
        'I dreamed about a door last night. I do not like a dream with a door in it.',
        'The bread was better when my mother made it, and she could not bake.',
        'Somebody walked over my grave this morning. I had words with them.',
        'Enjoy it while it is standing.'
    ] },
    { when: { temper: 'proud' }, lines: [
        'My grandfather laid that corner. Every stone of it. Look at it.',
        'You will not see a straighter street between here and wherever it is you are from.',
        'We have never been taken by storm. Nobody has ever tried, but we have not.',
        'I speak to everybody the same. You may stand a little further back.',
        'You may tell them where you come from that you were spoken to politely.'
    ] },
    { when: { temper: 'curt' }, lines: [
        'Yes?',
        'If it is about the fence, it was like that.',
        'Talk while you walk. I am walking.',
        'You are in my light.',
        'Whatever it is, I have one already.',
        'Good day. That was it.'
    ] },
    { when: { temper: 'curious' }, lines: [
        'What is that on your back? No, do not tell me. A lute. Is it a lute?',
        'Is it true that there are places where the road simply stops?',
        'Have you been inside one? A real one, with stairs? Were you frightened? I would be.',
        'You have dust on you from somewhere that is not here. What color is it when it is dry?',
        'Do people have the same words, where you are from? For everything?',
        'I have never been past the second milestone. What is after it?'
    ] },
    { when: { age: 'old' }, lines: [
        'I was a beauty once. There is nobody left to say otherwise.',
        'I have buried four reeves and liked one of them.',
        'My knee says rain. My other knee has stopped speaking to me.',
        'In my day the road went the other way round the hill.',
        'You are young. It is not your fault, and it passes.',
        'I sit here because it is where I sat when there was a tree.',
        'I have forgotten more about this town than there is.',
        'I walked to the sea once. It was there. I walked back.'
    ] },
    { when: { age: 'young' }, lines: [
        'I am going to leave here one day. Not today. But one day, and with a hat.',
        'Is that a real sword? Have you, you know. Used it?',
        'My aunt says never to talk to anybody with a pack. So. Hello.',
        'I could carry something. I am stronger than I look. Everybody is, my aunt says.',
        'I have been told to say that my mother is just inside.'
    ] },

    /* ---- The season ---- */
    { when: { season: ['winter'] }, lines: [
        'Cold one, is it not.',
        'The water butt froze and then it split. That is winter in one sentence.',
        'We are down to turnips and each other.',
        'Stamp your feet before you go in anywhere. It is manners, and it is also your feet.',
        'You learn who your friends are by who lends firewood.',
        'It is too cold to dig, so everybody is staying alive out of consideration.',
        'The days are short. The evenings are the same length as ever, only darker.'
    ] },
    { when: { season: ['spring'] }, lines: [
        'Mud. It is only mud with green in it, but we are very glad of the green.',
        'Everything is being born at once and all of it wants feeding.',
        'I have opened a window. It felt like bragging.',
        'The road comes back about now. There is always a day when you can see it again.',
        'You brought the good weather, or you walked in front of it. Either way.'
    ] },
    { when: { season: ['summer'] }, lines: [
        'Dust in the bread, dust in the beds. That is what a good summer tastes of.',
        'It stays light so long that I have run out of things to do and started on tomorrow.',
        'Shade is a coin a head today. I jest. It is mine, though.',
        'The flies came with the carts and did not leave with them.'
    ] },
    { when: { season: ['autumn'] }, lines: [
        'The levy is due and the harvest was not what it was.',
        'Everybody is counting. Sacks, mostly. Then the children, then the sacks again.',
        'Smell that? Somebody is smoking a ham and thinking of nobody but themselves.',
        'Leaves on the road again. It looks swept from here, if you stand still.',
        'It is the time of year for putting things in jars and not saying why.'
    ] },

    /* ---- The weather ---- */
    { when: { weather: ['rain'] }, lines: [
        'You are getting wet. I mention it because you do not seem to have noticed.',
        'Good for the fields. That is what we say here when our socks are full of it.',
        'It rained like this the year the bridge went.',
        'Stand under here if you like. It leaks, but it leaks in one place.'
    ] },
    { when: { weather: ['storm'] }, lines: [
        'Get indoors! Tell me your name some other day!',
        'That was the chandler\'s sign going past. It will be back. It goes round.',
        'My roof is in the next street, being polite about it.'
    ] },
    { when: { weather: ['snow'] }, lines: [
        'It covers everything. In the morning you could think we were a tidy town.',
        'Yours are the only tracks up the street. I have been looking at them for a while.',
        'Do not eat that snow. Not that bit.',
        'Quiet, is it not? You can hear people not talking.'
    ] },
    { when: { weather: ['fog'] }, lines: [
        'Oh! I took you for a post.',
        'There is a street here. You will have to trust me about the street.',
        'I have been saying good morning to shapes for an hour. You are the first to answer.'
    ] },
    { when: { weather: ['clear'], hour: ['morning', 'day'] }, lines: [
        'You can see the hills today. They have moved, I think. Do not tell anybody I said so.',
        'A day like this, somebody ought to be hanging out washing. I suppose that is me.',
        'Not a cloud. My mother would have found one.'
    ] },
    { when: { weather: ['heat'] }, lines: [
        'Too hot to be rude. Good day to you.',
        'There is one cool stone in this street and I am on it.',
        'The well is low. Drink, but do not make a show of it.'
    ] },

    /* ---- The hour ---- */
    { when: { hour: ['morning'] }, lines: [
        'If you are buying, the market is better in the morning. It is morning. There you are.',
        'You are up early, or very late. I do not ask which.',
        'Not a word to me until the bread is out.'
    ] },
    { when: { hour: ['evening'] }, lines: [
        'The lamps will be lit soon. I like to see them do the first one.',
        'Going home. I have been going home since noon. People keep saying hello.',
        'That is the day gone. I had plans for it.'
    ] },
    { when: { hour: ['night'] }, lines: [
        'You gave me a start. People ought to hum, at night.',
        'Nothing good is out at this hour, and here we both are.',
        'I could not sleep. The dark has gotten very loud lately.',
        'Stay by the lamps. They are not much, but they are ours.',
        'Did you see somebody go by with a lantern? No? No. Good.'
    ] },

    /* ---- Who holds the town, and what kind of town it is ---- */
    { when: { faction: 'crown' }, lines: [
        'The Crown keeps the road, and the Crown keeps the count of who walks on it.',
        'There is a seal on everything here. I found one on my own gate.',
        'Pay the levy, get the receipt, keep the receipt. They will ask for the receipt.',
        'They built us a wall and sent us the bill for the shade.'
    ] },
    { when: { faction: 'covenant' }, lines: [
        'The lamps are the Covenant\'s. So is most of the talk about the lamps.',
        'Wipe your feet and your conscience, in that order.',
        'They pray for everybody here, whether it is wanted or not. I have stopped minding.',
        'You will hear a bell. It is only the hour. It is nearly always only the hour.'
    ] },
    { when: { faction: 'consortium' }, lines: [
        'Everything here has a price, and the price has somebody who looks after it.',
        'The Consortium does not own the town. It is only that everybody works for it.',
        'I sold that chair I am missing. They made me an offer. I was sitting in it.',
        'Weigh it twice and smile once. That is how you deal here.'
    ] },
    { when: { faction: 'freeholders' }, lines: [
        'Nobody tells us what to do. We have meetings about it.',
        'What is built here, somebody here built. You can knock on it.',
        'No lord. There was one. He was no trouble, in the end.',
        'We share a plow, a bull and an opinion of the Crown.'
    ] },
    { when: { size: 'small' }, lines: [
        'There are not many of us. You will have met everybody by supper.',
        'If you are looking for the rest of the town, this is the rest of the town.',
        'We had a second street planned. We are waiting for somebody to live in it.',
        'You are news. You will be news until the calf is born.'
    ] },
    { when: { size: 'large' }, lines: [
        'I was born two streets from here and I have never been to the third.',
        'Keep a hand on your purse and the other on my advice.',
        'So many people, and all of them in front of me.',
        'Somebody is always building here. It is never what anybody needed.',
        'You will not find the same street twice. They move them at night.'
    ] },
    { when: { trait: 'sea' }, lines: [
        'The gulls have the best of everything. Look at them. Landlords.',
        'Wind off the water. You will taste salt until you leave, and then you will miss it.',
        'Half the town is out in the boats. The other half is pretending not to count them.'
    ] },
    { when: { trait: 'river' }, lines: [
        'The river was in the street once. We were very polite to it, and it left.',
        'Everything that is upstream comes past here in the end.'
    ] },
    { when: { trait: 'forest' }, lines: [
        'The trees are closer than they were. Everybody has a story about which one.',
        'You will hear axes. When you do not hear axes, that is when to look up.'
    ] },
    { when: { trait: 'mineral' }, lines: [
        'They say the old workings are open again. They say that most years.',
        'You wash and you wash, and it is still under your nails. That is the hill, saying hello.'
    ] },
    { when: { trait: 'fertile' }, lines: [
        'You could put a walking stick in this ground and have to prune it.',
        'We feed three towns. Two of them have said thank you.'
    ] },
    { when: { trait: 'danger' }, lines: [
        'We bar the doors here. It is not that anything comes. It is that things have.',
        'Sleep with your boots on. Then you are only missing the rest.',
        'You came by the road, alone? And you walked in smiling? Well.'
    ] },
    { when: { trait: 'magical' }, lines: [
        'The well sings, some nights. We put the lid on.',
        'If your shadow is late, wait for it. That is only good manners here.'
    ] },
    { when: { trait: 'religious' }, lines: [
        'Pilgrims, all summer. They leave candles. We burn them all winter.',
        'There are more saints than people in this town, and they are better behaved.'
    ] },
    { when: { trait: 'military' }, lines: [
        'You get used to the marching. It is when it stops that I wake up.',
        'Every second boy here has a spear and every third one knows which end.'
    ] },
    { when: { trait: 'trade' }, lines: [
        'Everything comes through here. Some of it even stops.',
        'You can buy anything in {town}. Getting it home is another matter.'
    ] },

    /* ---- What has happened ---- */
    { when: { lately: 'cleared' }, lines: [
        'They say {cleared} is quiet now. Quiet the way a room is, and not the way a held breath is.',
        'My cousin walked past {cleared} last week, whistling. Whistling!',
        'Was it you, at {cleared}? You do not look like it. People who do look like it come back in pieces.',
        'I have had the shutters nailed on that side for years, because of {cleared}. I took a nail out today.'
    ] },
    { when: { lately: 'job' }, lines: [
        'You are the ones who did that business for {giver}. It has been told twice already, and grown.',
        '{giver} speaks well of you. {giver} does not speak well of rain.',
        'Somebody asked for a thing to be done, and it was done. In this town! We are still talking about it.'
    ] },
    { when: { lately: 'raid' }, lines: [
        'They came at that place of yours, I heard. {base}, is it? And it is still standing. Good.',
        'A carter told us about the fighting at {base}. He does the voices.'
    ] },
    { when: { lately: 'holder' }, lines: [
        'New colors on the pole. I had just gotten used to the old ones.',
        '{holder} has the town now. The bread is the same. I went and checked.',
        'They changed the flag and not the lock. You may draw your own conclusions.'
    ] },

    /* ---- Trades, beside what each of them says for themselves (`voices.json`) ---- */
    { when: { trade: ['guard'] }, lines: [
        'Move along. Or stay. I am only supposed to say the first part.',
        'I have seen you go by twice. The third time I will know your boots.',
        'Nothing to report. I like to say it out loud.',
        'If you hear a horn, that is me. If you hear two, that is me running.',
        'Keep it in its sheath and we shall be friends.'
    ] },
    { when: { trade: ['guard'], hour: ['night'] }, lines: [
        'Halt, and so on. Oh, it is you. Go on.',
        'Four hours yet until light. I have a stone I kick. I have named it.'
    ] },
    { when: { trade: ['clergy', 'mystic'] }, lines: [
        'You have come a long way. I do not mean by the road.',
        'Sit, if you like. Nobody will ask you to believe anything before noon.',
        'There is a draft in here that nobody can find. I have stopped looking. I say good evening to it.'
    ] },
    { when: { trade: ['scholar'] }, lines: [
        'One moment. One moment. No, it is gone. What was it you wanted?',
        'Do not touch that pile. It is in order. That is what order looks like.',
        'I am told there is weather. I have a window for that.',
        'You have been to the old places? Did you read anything? Did you at least look at it?'
    ] },
    { when: { trade: ['official'] }, lines: [
        'If it is a complaint, it goes in the box. If it is about the box, it goes in the other box.',
        'I have a minute. You have used some of it.',
        'Everything here is in order. I say so quarterly, and in writing.'
    ] },
    { when: { trade: ['elder'] }, lines: [
        'Speak up. No, do not. I hear perfectly well. I like to see people try.',
        'They made me an elder because I would not die. That is all the learning there is in it.'
    ] },
    { when: { trade: ['hospitality'] }, lines: [
        'In or out! You are letting the soup know that there is a world.',
        'You have the look of two helpings.',
        'Everybody who eats here comes back. It is that or it is the only place.',
        'I will be with you when that one stops telling me about his foot.'
    ] },
    { when: { trade: ['merchant'] }, lines: [
        'Look with your eyes. Then look with your purse.',
        'For you, the price. For everybody else, also the price. I am a simple soul.',
        'I do not haggle. I sigh. You will see.',
        'That one? You have an eye. It has been waiting for somebody with an eye.'
    ] },
    { when: { trade: ['craft'] }, lines: [
        'Mind the shavings. Mind the bucket. Mind me.',
        'Good, quick or cheap. I do good, and we shall see about the others.',
        'Hold this. No, by the other end. Thank you. What did you want?',
        'My hands know how. I just stand here so that they have somebody.'
    ] },
    { when: { trade: ['labour'] }, lines: [
        'You are standing where the next one is going to land.',
        'My back has a name for every stone in that wall. None of them are for company.',
        'Paid by the day. The days are getting longer. The pay is not.'
    ] },
    { when: { trade: ['country'] }, lines: [
        'Smell of the field on me, I know. You smell of the road. We are even.',
        'I was up before the birds. I told them so.',
        'In town I never know what to do with my hands.'
    ] },

    /* ---- Whoever is passing through, and might go on with somebody ---- */
    { when: { trade: ['traveler'] }, lines: [
        'You have a road face as well. Which way did you come in?',
        'I came for a week. That was some time ago, and I have paid for all of it.',
        'I have a pack, two good boots and nobody waiting. It could be worse. I have had one boot.',
        'I listen when people say where they are going. It is a bad habit. Where are you going?',
        'They have been kind to me here. I would still rather be walking.',
        'My last company went home rich. All but the ones who did not.',
        'I am only stopping until something goes by that is worth walking behind.'
    ] }
];
