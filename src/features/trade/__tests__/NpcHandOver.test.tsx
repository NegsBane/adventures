/**
 * A job to gather things, from the offer to the handing over, in the conversation where it happens.
 * Whoever carries what is asked for already is done as soon as it is given, and it is given here.
 */

import { useState } from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { NpcPanel, TownContext } from '../components/NpcPanel';
import { Item } from '../../items/types/Item';
import { Character } from '../../character-builder/types/Character';
import { Quest } from '../../quests/types/Quest';
import { acceptQuest, completeQuest, recordSpoken, recountCollected } from '../../quests/utils/QuestProgress';
import { handOver, inPacks } from '../../quests/utils/HandOver';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { makeCharacter } from '../../../test/characterFactory';

const items: Item[] = [
    { id: 'greens', name: 'Wild Greens', weight: 1, category: 'Food', price: { gold: 0, silver: 0, copper: 2 } },
    { id: 'roast', name: 'Roast', weight: 1, category: 'Food', price: { gold: 1, silver: 0, copper: 0 } },
    { id: 'rope', name: 'Rope', weight: 1, category: 'General Gear', price: { gold: 1, silver: 0, copper: 0 } }
];

const hedgerows = (over: Partial<Quest> = {}): Quest => ({
    id: 'q', title: 'Something from the hedgerows', at: 0, status: 'offered', turnInAt: 'giver', experienceReward: 10, goldReward: 2,
    giver: { id: 'g', name: 'Edda', locationId: 'here', locationName: 'Yewdale', role: 'herbwife' },
    motivator: { id: 'm', summary: 'The beds are full.', successOutcome: 'They eat.', failureOutcome: '', successDisposition: 1, failureDisposition: -1 },
    steps: [{ kind: 'collect', description: 'Gather 3 wild food', required: 3, progress: 0, itemCategory: 'Food' }],
    ...over
});

let packs: Character[] = [];
let jobs: Quest[] = [];

/** The town with the rules behind it, as `useGameSession` keeps them. */
const Town = ({ start, member, role = 'herbwife' }: { start: Quest[]; member: Character; role?: string }) => {
    const [quests, setQuests] = useState(start);
    const [members, setMembers] = useState([member]);
    packs = members;
    jobs = quests;
    const counted = (some: Quest[], who: Character[]) => recountCollected(some, inPacks(who), items);
    const town: TownContext = {
        members, items, purse: { gold: 5, silver: 0, copper: 0 }, setPurse: jest.fn(), cargo: {}, commitTrade: jest.fn(),
        onCharacterChange: jest.fn(), restParty: jest.fn(() => true), pricing: { biome: Biome.Grassland, faction: FactionId.Crown, standings: {} },
        day: 0, difficulty: 1, conveyances: [], buyConveyance: jest.fn(() => true), locationId: 'here', quests,
        acceptQuest: id => setQuests(counted(acceptQuest(quests, id, 1), members)),
        recordConversation: who => setQuests(recordSpoken(quests, { role: who, locationId: 'here' })),
        completeQuest: (id, here) => {
            const done = completeQuest({ quests, dispositions: {}, questId: id, day: 1, here });
            if (!done) return;
            const { changed } = handOver(quests.find(one => one.id === id)!, members, items);
            const after = members.map(one => changed.find(other => other.id === one.id) ?? one);
            setMembers(after);
            setQuests(counted(done.quests, after));
        }
    };
    return (
        <NpcPanel conversation={{ markerId: 'm', name: 'Edda', title: 'the herbwife', line: 'Well met.', role, service: null }}
            town={town} onClose={jest.fn()} />
    );
};

const carrying = (...inventoryItems: Array<{ itemId: string; quantity: number }>) => makeCharacter({ id: 'ada', name: 'Ada', inventoryItems });

describe('a job to gather things, across the table', () => {
    it('is handed over at once by whoever carries it already, and what is named is what goes', () => {
        render(<Town start={[hedgerows()]} member={carrying({ itemId: 'greens', quantity: 2 }, { itemId: 'roast', quantity: 2 })} />);
        expect(screen.getByText(/Gather 3 wild food \(3\/3\)/)).toBeInTheDocument();
        expect(screen.getByText(/You carry what they ask for/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Take it on' }));
        expect(jobs[0].status).toBe('active');
        expect(screen.getByText(/They take:/)).toHaveTextContent('They take: 2 × Wild Greens, Roast.');
        /* Nothing leaves the packs before it is given. */
        expect(inPacks(packs)).toHaveLength(4);

        fireEvent.click(screen.getByRole('button', { name: 'Hand it over' }));
        expect(jobs[0].status).toBe('completed');
        expect(inPacks(packs)).toEqual(['roast']);
        expect(screen.queryByRole('button', { name: 'Hand it over' })).not.toBeInTheDocument();
    });

    it('says what is still missing to a party that comes with too little', () => {
        render(<Town start={[hedgerows()]} member={carrying({ itemId: 'greens', quantity: 1 })} />);
        expect(screen.getByText(/Gather 3 wild food \(1\/3\)/)).toBeInTheDocument();
        expect(screen.queryByText(/You carry what they ask for/)).not.toBeInTheDocument();
        expect(screen.getByText(/Bring 3 wild food to Edda/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Take it on' }));
        const waiting = screen.getByText('What they are waiting for').parentElement!;
        expect(within(waiting).getByText(/\(1\/3\)/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Hand it over' })).not.toBeInTheDocument();
    });

    it('warns when another job is left short', () => {
        const start = [hedgerows({ status: 'active' }), hedgerows({ id: 'other', title: 'The list', status: 'active', giver: { ...hedgerows().giver, locationId: 'far' } })];
        render(<Town start={recountCollected(start, Array(4).fill('greens'), items)} member={carrying({ itemId: 'greens', quantity: 4 })} />);
        expect(screen.getByText(/“The list” needs such things too, and is left with 1 of 3/)).toBeInTheDocument();
    });

    /* "The guild's shortfall": bring it, and speak to the guildmaster, taken from the guildmaster. */
    it('needs nobody to go out and come in again for the talking', () => {
        const shortfall = hedgerows({
            turnInAt: 'guild', giver: { ...hedgerows().giver, role: 'guildmaster' },
            steps: [...hedgerows().steps, { kind: 'speak', description: 'Speak to the guildmaster in Yewdale', required: 1, progress: 0, role: 'guildmaster', locationId: 'here' }]
        });
        render(<Town start={[shortfall]} member={carrying({ itemId: 'greens', quantity: 3 })} role="guildmaster" />);
        expect(screen.getByText(/You carry what they ask for/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Take it on' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hand it over' }));
        expect(jobs[0].status).toBe('completed');
        expect(inPacks(packs)).toEqual([]);
    });
});
