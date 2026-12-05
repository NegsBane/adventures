/**
 * What a town's notice board says.
 *
 * The board was scenery — the `sign` cell, not walkable, no interaction — while the crier
 * standing beside it said *"If it happened, it is on the board by evening. If it is on the
 * board, it happened."* So it reads now, and it reads two things a player walking into a
 * strange town most needs and could not otherwise get:
 *
 * - **What work is posted, and who to ask.** Work is taken in conversation, from the trade
 *   that wants it done, and nothing said which door that was.
 * - **Who is in town, and which way.** Buildings carry no names, so the butcher's and the
 *   healer's were found by walking into them. A board is where a town says what it has.
 *
 * Pure, so it can be read without a map on screen: the hook hands it where the board is, who
 * stands where, and what is on offer.
 */

import { Position } from '../../room-editor/types/Room';
import { Quest } from '../../quests/types/Quest';
import { describeWay } from './Portals';

export interface BoardPerson {
    position: Position;
    /** The trade, when they have one. A townsperson has none and is not listed. */
    role?: string;
    /** How the town calls them — *the butcher*. */
    title: string;
}

const paces = (from: Position, to: Position): number =>
    Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));

const byDistance = (from: Position) => (a: BoardPerson, b: BoardPerson): number =>
    paces(from, a.position) - paces(from, b.position);

const nearest = (from: Position, people: BoardPerson[]): BoardPerson | undefined =>
    [...people].sort(byDistance(from))[0];

export const readNoticeBoard = (options: {
    board: Position;
    locationId: string;
    people: BoardPerson[];
    offers: Quest[];
}): string[] => {
    const { board, locationId, people, offers } = options;
    const traders = people.filter(person => person.role);

    const posted = offers.filter(quest =>
        quest.status === 'offered' && quest.giver.locationId === locationId);

    const lines: string[] = [];

    if (posted.length === 0) {
        lines.push('The board: nothing posted but a notice for a fair that has been and gone.');
    } else {
        posted.forEach(quest => {
            const giver = nearest(board, traders.filter(one => one.role === quest.giver.role));
            lines.push(giver
                ? `The board: “${quest.title}” — ask ${giver.title}, `
                    + `${describeWay(board, giver.position)}.`
                : `The board: “${quest.title}” — ask for ${quest.giver.name}.`);
        });
    }

    /*
     * The trades, once each, nearest first — the nearest of a kind if there are two, since
     * that is the one worth walking to.
     */
    const byTrade = new Map<string, BoardPerson>();
    traders.forEach(person => {
        const held = byTrade.get(person.role as string);
        if (!held || nearest(board, [held, person]) === person) {
            byTrade.set(person.role as string, person);
        }
    });

    const trades = [...byTrade.values()]
        .sort(byDistance(board))
        .map(person => `${person.title} (${describeWay(board, person.position)})`);

    if (trades.length > 0) {
        lines.push(`Painted along the top: ${trades.join('; ')}.`);
    }

    return lines;
};
