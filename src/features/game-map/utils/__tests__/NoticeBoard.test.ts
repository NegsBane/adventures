/**
 * The notice board, which used to be scenery beside a crier telling you to read it.
 */

import { readNoticeBoard, BoardPerson } from '../NoticeBoard';
import { Quest } from '../../../quests/types/Quest';

const board = { x: 10, y: 10 };

const butcher: BoardPerson = { position: { x: 10, y: 2 }, role: 'butcher', title: 'the butcher' };
const healer: BoardPerson = { position: { x: 14, y: 14 }, role: 'healer', title: 'the healer' };
const nearHealer: BoardPerson = { position: { x: 11, y: 11 }, role: 'healer', title: 'the healer' };
const stranger: BoardPerson = { position: { x: 9, y: 10 }, title: 'a townsperson' };

const offer = (overrides: Partial<Quest> = {}): Quest => ({
    id: 'q1',
    title: 'Meat for the winter',
    giver: { id: 'g', name: 'Osgar', locationId: 'loc_yewdale', locationName: 'Yewdale', role: 'butcher' },
    motivator: 'reward',
    steps: [],
    at: 0,
    status: 'offered',
    turnInAt: 'giver',
    experienceReward: 50,
    goldReward: 5,
    ...overrides
} as Quest);

const read = (people: BoardPerson[], offers: Quest[] = []) =>
    readNoticeBoard({ board, locationId: 'loc_yewdale', people, offers });

describe('readNoticeBoard', () => {
    it('says what work is posted, who to ask, and which way they are', () => {
        const lines = read([butcher, healer], [offer()]);
        expect(lines[0]).toBe('The board: “Meat for the winter” — ask the butcher, 8 paces north.');
    });

    it('leaves off work that is taken, finished, or somebody else’s town', () => {
        const lines = read([butcher], [
            offer({ status: 'active' }),
            offer({ id: 'q2', giver: { ...offer().giver, locationId: 'loc_elsewhere' } })
        ]);
        expect(lines[0]).toMatch(/nothing posted/);
    });

    it('lists the trades of the town, nearest first, and each once', () => {
        const lines = read([butcher, healer, nearHealer, stranger]);
        expect(lines[1]).toBe(
            'Painted along the top: the healer (a pace south-east); the butcher (8 paces north).');
    });

    it('does not list people without a trade', () => {
        expect(read([stranger])).toHaveLength(1);
    });
});
