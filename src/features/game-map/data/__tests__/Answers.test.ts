/**
 * What people answer. The story sends the player to ask about the town, the woman's look and a bell
 * under water; what is asked here is that every question has an answer from everybody, that answers
 * name only what the game was given, and that whoever would come along says who they are.
 */

import { TEMPERS } from '../Greetings';
import { PlaceNear, questionsFor, TalkContext } from '../Answers';

const near: PlaceNear[] = [
    { name: 'Yewdale', kind: 'city', tiles: 5, bearing: 'south-east' },
    { name: 'the Black Bastion', kind: 'dungeon', tiles: 9, bearing: 'north', goal: { kind: 'slay', boss: 'Gest, the Gnawer', bossKind: 'Ogre' } },
    { name: 'the Cold Delve', kind: 'dungeon', tiles: 12, bearing: 'west', cleared: true }
];

const talk = (more: Partial<TalkContext> = {}, who: Partial<TalkContext['who']> = {}): TalkContext => ({
    who: { name: 'Una Longworth', title: 'a townsperson', group: 'townsfolk', temper: 'warm', ...who },
    moment: { town: 'Whitemarch', season: 'winter', weather: 'snow', hour: 'day', population: 1850, faction: 'crown', holderName: 'the Crown', lately: {} },
    sizeName: 'Large Town', square: false, plenty: ['grain', 'livestock'], scarce: ['ore', 'timber'],
    near, jobs: [], trades: [], ...more
});
const say = (context: TalkContext, id: string): string => questionsFor(context).find(one => one.id === id)!.answer(context).join(' ');

it('has an answer from everybody to everything they can be asked', () => {
    const groups = ['guard', 'clergy', 'scholar', 'mystic', 'official', 'elder', 'hospitality', 'merchant', 'craft', 'labour', 'country', 'townsfolk'];
    [talk(), talk({ near: [], plenty: [], scarce: [] }), talk({ square: true })].forEach(base => groups.forEach(group => TEMPERS.forEach(temper => {
        const context = { ...base, who: { ...base.who, group, temper } };
        questionsFor(context).forEach(question => {
            const lines = question.answer(context);
            expect(lines.length).toBeGreaterThan(0);
            lines.forEach(line => expect(line).not.toMatch(/undefined|null|NaN|[{}]|\s\s|^\s*$|\.\./));
        });
    })));
});

it('names the town, its size and what it lacks', () => {
    const said = say(talk(), 'town');
    expect(said).toContain('Whitemarch');
    expect(said).toContain('1,850');
    expect(said).toContain('never enough ore or timber');
});

it('points at real places, and says what is at the bottom of them', () => {
    const said = say(talk(), 'road');
    expect(said).toContain('Yewdale lies south-east of here, 5 tiles on your map');
    expect(said).toContain('Gest, the Gnawer');
    expect(said).toContain('quiet, these days');
});

it('knows who has a bed and who has rope, by name and with the way to them', () => {
    const host = { trade: 'the host', name: 'Theodnoth Alderstead', way: '43 paces south-east', role: 'host' };
    expect(say(talk({ trades: [host] }), 'people')).toBe('For a bed, Theodnoth Alderstead, the host. That is 43 paces south-east.');
});

it('says who has work, or that they have some themselves', () => {
    const job = { title: 'The deep seam', name: 'Orri Ashby', trade: 'the miner', way: '12 paces north', mine: false };
    expect(say(talk({ jobs: [job] }), 'work')).toContain('Orri Ashby, the miner');
    expect(say(talk({ jobs: [{ ...job, mine: true }] }), 'work')).toContain('The deep seam');
});

it('lets the woman with the basket say why she looked, and nobody else', () => {
    const woman = talk({ square: true }, { role: 'witness', group: 'witness' });
    expect(questionsFor(woman).map(one => one.id)).toEqual(['look', 'bell', 'before', 'town', 'work', 'road', 'self']);
    expect(say(woman, 'bell')).toMatch(/under water/);
    expect(say(woman, 'before')).toContain('Yewdale');
    expect(questionsFor(talk()).some(one => one.id === 'look')).toBe(false);
});

it('has whoever would come along say what they are', () => {
    expect(say(talk({}, { companion: { race: 'Fenhorn', className: 'Ranger', profession: 'Sailor' } }), 'self')).toMatch(/ranger.*sailor.*fenhorn/i);
});
