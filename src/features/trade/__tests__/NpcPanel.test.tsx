/**
 * Talking to somebody who has something to offer.
 *
 * Every person in a town used to be a line in the event log. The innkeeper mentioned the
 * room at the back and there was no room.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { NpcPanel, TownContext } from '../components/NpcPanel';
import { SERVICE_BY_ROLE, serviceFor } from '../utils/Services';
import { Item } from '../../items/types/Item';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { makeCharacter } from '../../../test/characterFactory';
import { addToInventory } from '../../character-builder/utils/EquipmentManager';
import { toCopper } from '../utils/Pricing';
import { placeTip } from '../components/ItemTip';

const catalog: Item[] = [
    { id: 'sword', name: 'Arming Sword', weight: 3, category: 'Weapon', price: { gold: 0, silver: 8, copper: 0 } },
    { id: 'axe', name: 'Hand Axe', weight: 2, category: 'Weapon', price: { gold: 0, silver: 5, copper: 0 } },
    { id: 'mail', name: 'Ring Mail', weight: 20, category: 'Armor', price: { gold: 1, silver: 0, copper: 0 } },
    { id: 'helm', name: 'Kettle Helm', weight: 5, category: 'Armor', price: { gold: 0, silver: 9, copper: 0 } },
    { id: 'bread', name: 'Trail Bread', weight: 1, category: 'Food', price: { gold: 0, silver: 1, copper: 0 } }
];

const town = (overrides: Partial<TownContext> = {}): TownContext => ({
    members: [makeCharacter({ id: 'ada', name: 'Ada' })],
    items: catalog,
    purse: { gold: 5, silver: 0, copper: 0 },
    setPurse: jest.fn(),
    cargo: {},
    commitTrade: jest.fn(),
    onCharacterChange: jest.fn(),
    restParty: jest.fn(() => true),
    pricing: { biome: Biome.Grassland, faction: FactionId.Crown, standings: {} },
    day: 0,
    difficulty: 4,
    conveyances: [],
    buyConveyance: jest.fn(() => true),
    locationId: 'here',
    quests: [],
    acceptQuest: jest.fn(),
    completeQuest: jest.fn(),
    ...overrides
});

const talkTo = (role: string | undefined, context = town(), markerId = 'r0:12,8') =>
    render(
        <NpcPanel
            conversation={{
                markerId,
                name: 'Edda',
                title: role ? `the ${role}` : 'a townsperson',
                line: 'Cold one, is it not.',
                role,
                service: serviceFor(role)
            }}
            town={context}
            onClose={jest.fn()}
        />
    );

describe('talking to somebody', () => {
    it('says who they are and what they said', () => {
        talkTo(undefined);
        expect(screen.getByRole('dialog', { name: 'Edda' })).toBeInTheDocument();
        expect(screen.getByText(/Cold one, is it not/)).toBeInTheDocument();
    });

    it('shows the purse, so nothing is bought blind', () => {
        talkTo('smith');
        /* Whose it is, too: at the top of a shop it read as the shopkeeper's. */
        expect(screen.getByTitle("The party's purse")).toHaveTextContent('Your purse 5g');
    });

    it('says on the button what it does, and not only the price', () => {
        talkTo('smith', town({ members: [addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'sword', 1)] }));
        expect(screen.getAllByRole('button', { name: /^Buy \d/ }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('button', { name: /^Sell \d/ }).length).toBeGreaterThan(0);
    });

    /** The story sends the player to ask, and there was nothing anybody could be asked. */
    it('answers what it is asked, from what is true of the town', () => {
        talkTo(undefined, town({
            talk: ({ name, title }) => ({
                who: { name, title, group: 'townsfolk', temper: 'warm' },
                moment: { town: 'Whitemarch', season: 'winter', weather: 'snow', hour: 'day', population: 900, faction: 'crown', lately: {} },
                sizeName: 'Town', square: false, plenty: ['grain'], scarce: ['ore'], near: [], jobs: [], trades: []
            })
        }));
        expect(screen.queryByText(/Whitemarch/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'What is this place?' }));
        expect(screen.getAllByText(/Whitemarch/).length).toBeGreaterThan(0);
        fireEvent.click(screen.getByRole('button', { name: 'Is there any work?' }));
        expect(screen.queryByText(/Whitemarch/)).not.toBeInTheDocument();
    });

    /** A town where every single person is a vendor is a shopping list, not a place. */
    it('has nothing to sell you when they have no trade', () => {
        talkTo(undefined);
        expect(screen.getByText(/nothing to sell/i)).toBeInTheDocument();
        expect(screen.queryByText('For sale')).not.toBeInTheDocument();
    });
});

describe('the inn and the chapel', () => {
    it('offers a bed for coin', () => {
        talkTo('innkeeper');
        const button = screen.getByRole('button', { name: /Take a room/ });
        expect(button).toHaveTextContent(/\dc|\ds|\dg/);
    });

    it('rests the party and charges for it', () => {
        const context = town();
        talkTo('innkeeper', context);

        fireEvent.click(screen.getByRole('button', { name: /Take a room/ }));

        expect(context.restParty).toHaveBeenCalledWith({
            days: SERVICE_BY_ROLE.innkeeper.days,
            cost: expect.objectContaining({ copper: expect.any(Number) })
        });
    });

    it('charges per head', () => {
        const crowded = town({
            members: [
                makeCharacter({ id: 'a', name: 'Ada' }),
                makeCharacter({ id: 'b', name: 'Bram' }),
                makeCharacter({ id: 'c', name: 'Cai' })
            ]
        });
        talkTo('innkeeper', crowded);

        fireEvent.click(screen.getByRole('button', { name: /Take a room/ }));

        const cost = (crowded.restParty as jest.Mock).mock.calls[0][0].cost;
        expect(cost.copper).toBe(SERVICE_BY_ROLE.innkeeper.copperEach * 3);
    });

    /**
     * The charter's hard line. Recovery is never behind a price — the chapel does the same
     * thing for nothing, and the days are what it costs instead.
     */
    it('offers the same thing free at the chapel', () => {
        const context = town({ purse: { gold: 0, silver: 0, copper: 0 } });
        context.members[0].currentHealth = 1;
        talkTo('cleric', context);

        const button = screen.getByRole('button', { name: /tend your wounds/ });
        expect(button).toHaveTextContent('free');

        fireEvent.click(button);
        expect(context.restParty).toHaveBeenCalledWith({ days: 3, cost: undefined });
    });

    it('has no days of care for a party that nothing ails', () => {
        const context = town();
        context.members.forEach(who => { who.currentHealth = who.maxHealth; who.injuries = []; who.focus = undefined; });
        talkTo('cleric', context);
        expect(screen.queryByRole('button', { name: /tend your wounds/ })).toBeNull();
        expect(screen.getByText(/Nobody in the party is hurt/)).toBeInTheDocument();
    });

    it('points a broke party at the free road rather than failing silently', () => {
        const context = town({ purse: { gold: 0, silver: 0, copper: 0 } });
        talkTo('innkeeper', context);

        fireEvent.click(screen.getByRole('button', { name: /Take a room/ }));

        expect(context.restParty).not.toHaveBeenCalled();
        expect(screen.getByRole('status')).toHaveTextContent(/chapel/i);
    });
});

describe('a shop', () => {
    it('puts what it deals in on the shelf', () => {
        talkTo('smith');
        expect(screen.getByText('For sale')).toBeInTheDocument();
        // A smith deals in weapons and armour, never in bread.
        expect(screen.queryByText('Trail Bread')).not.toBeInTheDocument();
    });

    it('takes the coin and hands over the goods', () => {
        const context = town();
        talkTo('smith', context);

        const first = screen.getAllByRole('button', { name: /\d+[gsc]/ })[0];
        fireEvent.click(first);

        expect(context.setPurse).toHaveBeenCalled();
        expect(context.onCharacterChange).toHaveBeenCalled();

        const [spent] = (context.setPurse as jest.Mock).mock.calls[0];
        expect(toCopper(spent)).toBeLessThan(toCopper(context.purse));
    });

    it('counts down what is left on the shelf', () => {
        talkTo('smith');
        const before = screen.getAllByText(/\d+ left/)[0].textContent;

        fireEvent.click(screen.getAllByRole('button', { name: /\d+[gsc]/ })[0]);

        expect(screen.getAllByText(/\d+ left/)[0].textContent).not.toBe(before);
    });

    it('will not sell what the purse cannot cover', () => {
        const broke = town({ purse: { gold: 0, silver: 0, copper: 1 } });
        talkTo('smith', broke);

        screen.getAllByRole('button', { name: /\d+[gsc]/ })
            .forEach(button => expect(button).toBeDisabled());
    });

    /* Asked for 2026-12-06: point at an item in a shop's lists to read what it is. */
    describe('reading an item on hover', () => {
        const sharp: Item[] = catalog.map(item => item.id === 'sword' ? { ...item, damage: '1d8' } : item);
        const shelfRow = (name: string) => screen.getByText(name, { selector: '.shop-name' }).closest('li')!;

        it('says what a shelf item is and does, without a second price beside the shop\'s', () => {
            talkTo('smith', town({ items: sharp }));
            fireEvent.mouseEnter(shelfRow('Arming Sword'));

            const tip = screen.getByRole('tooltip');
            expect(tip).toHaveTextContent('Arming Sword');
            expect(tip).toHaveTextContent('1d8 damage');
            expect(tip).toHaveTextContent('3 lb');
            expect(tip).not.toHaveTextContent('8s');
            expect(shelfRow('Arming Sword')).toHaveAttribute('aria-describedby', tip.id);
        });

        it('goes when the pointer leaves, and comes with the keyboard too', () => {
            talkTo('smith', town({ items: sharp }));
            fireEvent.mouseEnter(shelfRow('Arming Sword'));
            fireEvent.mouseLeave(shelfRow('Arming Sword'));
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

            fireEvent.focus(shelfRow('Ring Mail'));
            expect(screen.getByRole('tooltip')).toHaveTextContent('Ring Mail');
        });

        it('reads what they will buy, too', () => {
            talkTo('smith', town({
                items: sharp,
                members: [addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'sword', 1)]
            }));
            const sellRow = screen.getByText(/1 carried/).closest('li')!;
            fireEvent.mouseEnter(sellRow);
            expect(screen.getByRole('tooltip')).toHaveTextContent('1d8 damage');
        });

        it('opens below a row in the top half of the window, above it in the bottom half, and inside its sides', () => {
            const window = { width: 1000, height: 800 };
            expect(placeTip({ top: 100, bottom: 130, left: 50 }, window)).toEqual({ left: 50, width: 320, top: 136 });
            expect(placeTip({ top: 600, bottom: 630, left: 50 }, window)).toEqual({ left: 50, width: 320, bottom: 206 });
            expect(placeTip({ top: 100, bottom: 130, left: 900 }, window).left).toBe(1000 - 320 - 8);
        });
    });

    describe('selling to them', () => {
        it('offers nothing when the party carries nothing they want', () => {
            talkTo('smith');
            expect(screen.getByText(/is any use to them/i)).toBeInTheDocument();
        });

        it('buys what it deals in', () => {
            const context = town({
                members: [addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'sword', 1)]
            });
            talkTo('smith', context);

            expect(screen.getByText(/1 carried/)).toBeInTheDocument();
        });

        /** A smith has no use for your rations, and says so rather than quoting 1 copper. */
        it('refuses what it does not', () => {
            const context = town({
                members: [addToInventory(makeCharacter({ id: 'ada', name: 'Ada' }), 'bread', 4)]
            });
            talkTo('smith', context);

            expect(screen.getByText(/is any use to them/i)).toBeInTheDocument();
        });
    });

    it('lets the player choose who carries it, once there is a choice', () => {
        talkTo('smith', town({
            members: [
                makeCharacter({ id: 'ada', name: 'Ada' }),
                makeCharacter({ id: 'bram', name: 'Bram' })
            ]
        }));
        expect(screen.getByText(/Carried by/)).toBeInTheDocument();
    });

    it('does not ask when the party is one person', () => {
        talkTo('smith');
        expect(screen.queryByText(/Carried by/)).not.toBeInTheDocument();
    });
});

/** The answer to "the Market tab shows commodities; where can these be bought and sold?" */
describe('a dealer in bulk goods', () => {
    it('lists the commodities the Market card quotes', () => {
        talkTo('trader');
        expect(screen.getByText('Grain')).toBeInTheDocument();
        expect(screen.getByText('Rough gems')).toBeInTheDocument();
    });

    it('shows how much the party can still haul', () => {
        talkTo('trader', town({ cargo: { grain: 4 } }));
        expect(screen.getByText(/4\/24 loads carried/)).toBeInTheDocument();
    });

    it('buys a load, committing the cargo and the coin together', () => {
        const context = town();
        talkTo('trader', context);

        fireEvent.click(screen.getAllByRole('button', { name: /^Buy/ })[0]);

        expect(context.commitTrade).toHaveBeenCalledTimes(1);
        const [committed] = (context.commitTrade as jest.Mock).mock.calls[0];
        expect(Object.values(committed.cargo)).toContain(1);
    });

    it('sells one back', () => {
        const context = town({ cargo: { grain: 3 } });
        talkTo('trader', context);

        const sellButtons = screen.getAllByRole('button', { name: /^Sell/ })
            .filter(button => !(button as HTMLButtonElement).disabled);
        fireEvent.click(sellButtons[0]);

        const [committed] = (context.commitTrade as jest.Mock).mock.calls[0];
        expect(committed.cargo.grain).toBe(2);
    });

    it('will not sell what the party is not carrying', () => {
        talkTo('trader');
        screen.getAllByRole('button', { name: /^Sell/ })
            .forEach(button => expect(button).toBeDisabled());
    });

    it('will not load more than the party can haul', () => {
        talkTo('trader', town({ cargo: { grain: 24 } }));
        screen.getAllByRole('button', { name: /^Buy/ })
            .forEach(button => expect(button).toBeDisabled());
    });

    it('sends the player to the Market card for the spread', () => {
        talkTo('trader');
        expect(screen.getByText(/Market card/)).toBeInTheDocument();
    });
});

/* Help says Escape closes whatever is open; a conversation did not. */
describe('walking away', () => {
    const open = () => {
        const onClose = jest.fn();
        render(
            <NpcPanel
                conversation={{
                    markerId: 'r0:1,1', name: 'Edda', title: 'the smith', line: 'Cold one.',
                    role: 'smith', service: serviceFor('smith')
                }}
                town={town({ members: [makeCharacter({ id: 'ada' }), makeCharacter({ id: 'bo' })] })}
                onClose={onClose}
            />
        );
        return onClose;
    };

    it('closes on Escape', () => {
        const onClose = open();
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('leaves Escape to a dropdown that has it', () => {
        const onClose = open();
        const select = document.querySelector('select');
        expect(select).not.toBeNull();
        fireEvent.keyDown(select!, { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();
    });
});

/**
 * Somewhere to buy a boat. A boatwright stands in every town on the coast and in half of those
 * beside it (`CityGeneration.keepsBoatwright`); the factor deals in hulls too.
 */
describe('the boatwright', () => {
    it('is a trade that sells hulls', () => {
        expect(SERVICE_BY_ROLE.boatwright?.sells).toBe('boat');
    });

    it('sells one in a town beside the coast, whose own tile is dry land', () => {
        talkTo('boatwright', town({ shore: 'beside' }));
        expect(screen.getByText('Hulls')).toBeInTheDocument();
        expect(screen.queryByText(/Nothing afloat/)).not.toBeInTheDocument();
    });

    it('says where to go, inland', () => {
        talkTo('boatwright');
        expect(screen.getByText(/Ask a boatwright in a town on the coast/)).toBeInTheDocument();
    });
});
