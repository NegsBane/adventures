/**
 * Buying a lesson, through the panel rather than around it.
 *
 * The rules underneath this are guarded — `Teaching.test.ts` pins the price curve, the
 * weekly offer and the ceiling on what a hamlet knows. What was not guarded is the twenty
 * lines in `NpcPanel` that join them to a click, and that is where the two things live that
 * a unit test cannot see:
 *
 * **The order.** The purse is charged *before* anything is taught, because `restParty` is the
 * step that can fail. Teaching first and discovering the purse was short hands the spell over
 * for nothing, and there is no way back from that — a spell is the most durable thing a
 * character can be given.
 *
 * **The wiring.** `lessonsFrom` is seeded on the marker, the week and the settlement's
 * difficulty. All three are the panel's to supply, and passing the wrong one — or forgetting
 * one — would leave a teacher whose offer re-rolls on every visit, or a frontier hamlet
 * teaching `Unmaking`. Neither looks like a bug from inside `Teaching.ts`.
 */

import { render, screen, fireEvent, within } from '@testing-library/react';
import { NpcPanel, TownContext } from '../components/NpcPanel';
import { serviceFor } from '../utils/Services';
import { Item, formatPrice } from '../../items/types/Item';
import { Biome } from '../../world/types/Biome';
import { FactionId } from '../../factions/types/Faction';
import { makeCharacter } from '../../../test/characterFactory';
import { Character } from '../../character-builder/types/Character';
import { lessonsFrom, priceOfLesson, LESSON_DAYS, MAX_LESSONS } from '../../magic/utils/Teaching';
import { PricingContext, priceFor, toCopper, LEARNING_TAG } from '../utils/Pricing';
import { spellsFor } from '../../magic/data/Spellbook';
import { createRng } from '../../../shared/utils/Rng';

const MARKER = 'r0:12,8';

const catalog: Item[] = [
    {
        id: 'bread', name: 'Trail Bread', weight: 1, category: 'Food',
        price: { gold: 0, silver: 1, copper: 0 }
    }
];

/** Somebody who has been taught nothing, so what they know is only what this panel gave them. */
const pupil = (id: string, name: string): Character => {
    const who = makeCharacter({ id, name });
    who.knownSpells = [];
    return who;
};

const town = (overrides: Partial<TownContext> = {}): TownContext => ({
    members: [pupil('ada', 'Ada')],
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

const talkTo = (role: string | undefined, context = town(), markerId = MARKER) =>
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

/**
 * What this teacher is offering, worked out the way the panel works it out.
 *
 * The tests below have to name a spell to click on, and the offer is seeded — so there is
 * nothing to hardcode that would not rot the first time the catalogue grew. What the panel
 * is actually on the hook for is passing the right three things, and that is checked
 * separately by varying each one and watching the list move.
 */
const offered = (options: { week?: number; difficulty?: number; marker?: string } = {}) =>
    lessonsFrom({
        rng: createRng(options.marker ?? MARKER),
        week: options.week ?? 0,
        difficulty: options.difficulty ?? 4
    });

/*
 * Rows by class rather than by text, because a lesson's name shares an element with its
 * generated description — there is no node whose text is only `Spilled Oil`.
 */
const rows = (): HTMLElement[] =>
    Array.from(document.querySelectorAll('.lesson-row'));

const rowFor = (name: string): HTMLElement => {
    const row = rows().find(one => one.textContent?.startsWith(name));
    if (!row) {
        throw new Error(
            `No lesson for ${name}. Offered: ${rows().map(one => one.textContent).join(' / ')}`
        );
    }
    return row;
};

const lessonButton = (name: string) => within(rowFor(name)).getByRole('button');

const HERE: PricingContext = { biome: Biome.Grassland, faction: FactionId.Crown, standings: {} };

/** What a teacher in a given place is asking, as opposed to what the book says. */
const asked = (spell: { focus: number }, context: PricingContext = HERE) =>
    priceFor(priceOfLesson(spell as never), LEARNING_TAG, context);

describe('what is on offer before anything is spent', () => {
    it('lists what this one will teach, and not the whole book', () => {
        talkTo('tutor');

        expect(screen.getByText(/What they will teach/)).toBeInTheDocument();
        expect(rows().length).toBeGreaterThan(0);
        expect(rows().length).toBeLessThanOrEqual(MAX_LESSONS);
        offered().forEach(spell => expect(rowFor(spell.name)).toBeInTheDocument());
    });

    /**
     * The whole reading, before the coin: what it does, what it costs to cast, what the
     * lesson costs and how many days it takes. Nothing in this game is bought blind.
     */
    it('shows the price and the days alongside what the spell actually does', () => {
        talkTo('tutor');
        const spell = offered()[0];

        expect(screen.getByText(new RegExp(`${LESSON_DAYS} days each`))).toBeInTheDocument();
        /* Exactly, not merely containing — `6s` is a substring of `6s 6c`. */
        expect(lessonButton(spell.name).textContent).toBe(`Learn ${formatPrice(asked(spell))}`);

        /* The generated card, not a hand-written line — so it cannot drift from the rules. */
        expect(rowFor(spell.name).textContent!.length)
            .toBeGreaterThan(spell.name.length + 20);
    });

    it('is not offered by somebody with no trade', () => {
        talkTo(undefined);
        expect(screen.queryByText(/What they will teach/)).not.toBeInTheDocument();
    });

    /**
     * Teaching is drawn beside the four kinds of conversation rather than as a fifth,
     * because it is not exclusive with them — a hedgewitch keeps a shelf **and** will sit
     * down with you.
     */
    it('is offered alongside the shelf by somebody who has both', () => {
        talkTo('hedgewitch');

        expect(screen.getByText('For sale')).toBeInTheDocument();
        expect(screen.getByText(/What they will teach/)).toBeInTheDocument();
    });
});

/**
 * Three inputs, none of which `Teaching.ts` can check for itself. Each is varied on its own
 * and the list has to move, which is the cheapest honest proof that the panel passes it.
 */
describe('the offer turns over on the same clock the shelf does', () => {
    const shown = () => rows().map(one => one.textContent);

    const secondOpinion = (options: {
        first: Partial<TownContext>; second: Partial<TownContext>;
        markers?: [string, string];
    }) => {
        const [one, two] = options.markers ?? [MARKER, MARKER];
        const first = talkTo('tutor', town(options.first), one);
        const before = shown();

        /* Torn down rather than left up, or `rows()` would see both conversations at once. */
        first.unmount();
        talkTo('tutor', town(options.second), two);

        return { before, after: shown() };
    };

    it('is the same all week', () => {
        const { before, after } = secondOpinion({ first: { day: 3 }, second: { day: 6 } });
        expect(after).toEqual(before);
    });

    it('and different the next, so coming back costs the days it takes', () => {
        const { before, after } = secondOpinion({ first: { day: 3 }, second: { day: 10 } });
        expect(after).not.toEqual(before);
    });

    it('is a different offer from the next teacher down the street', () => {
        const { before, after } = secondOpinion({
            first: {}, second: {}, markers: ['r0:12,8', 'r0:3,19']
        });
        expect(after).not.toEqual(before);
    });

    /** A hamlet teaches what a hamlet knows; the ceiling itself is pinned in `Teaching.test.ts`. */
    it('depends on how established the settlement is', () => {
        const { before, after } = secondOpinion({
            first: { difficulty: 1 }, second: { difficulty: 14 }
        });
        expect(after).not.toEqual(before);
    });
});

/**
 * A lesson used to be the one purchase in a town that the world had no opinion about:
 * `priceOfLesson` described itself as a figure taken *before* the region, and nothing
 * applied the region. It goes through `priceFor` now, on a tag no land produces — so the
 * biome has nothing to say about a spell, and who holds the town does.
 */
describe('what the region makes of it', () => {
    const shownPrice = () => toCopper(asked(offered()[0]));

    const priceUnder = (pricing: Partial<PricingContext>) => {
        const context = town({ pricing: { ...HERE, ...pricing } });
        const view = talkTo('tutor', context);
        const text = lessonButton(offered()[0].name).textContent;
        view.unmount();
        return text;
    };

    it('asks the region\'s price rather than the one in the book', () => {
        talkTo('tutor');
        const spell = offered()[0];

        expect(shownPrice()).not.toBe(toCopper(priceOfLesson(spell)));
        expect(lessonButton(spell.name).textContent).toBe(`Learn ${formatPrice(asked(spell))}`);
    });

    /** The Crown counts its levy; the Consortium undercuts. That is the reason to walk on. */
    it('is dearer where the holder takes a cut', () => {
        expect(priceUnder({ faction: FactionId.Crown }))
            .not.toBe(priceUnder({ faction: FactionId.Consortium }));
    });

    it('is cheaper where the party is thought well of', () => {
        const liked = priceUnder({ standings: { [FactionId.Crown]: 40 } });
        const disliked = priceUnder({ standings: { [FactionId.Crown]: -40 } });

        expect(toCopper(asked(offered()[0], { ...HERE, standings: { [FactionId.Crown]: 40 } })))
            .toBeLessThan(
                toCopper(asked(offered()[0], { ...HERE, standings: { [FactionId.Crown]: -40 } })));
        expect(liked).not.toBe(disliked);
    });

    /**
     * And the land has nothing to say, which is the deliberate half.
     *
     * A forest being thick with timber is a fact about timber. A swamp charging more for
     * `Fireball` than a mountain does would be the trade model used somewhere it does not
     * reach — knowledge is not hauled, so no region is short of it.
     */
    it('costs the same in a forest as on a mountain', () => {
        expect(priceUnder({ biome: Biome.Forest }))
            .toBe(priceUnder({ biome: Biome.Mountains }));
    });

    /** Said out loud, or a price that moves between towns is a puzzle rather than a choice. */
    it('says that it depends on the town, without quoting a number for it', () => {
        talkTo('tutor');
        expect(screen.getByText(/the next one along may want less/i)).toBeInTheDocument();
    });
});

describe('paying for one', () => {
    it('charges the coin and the days through the one road that knows about both', () => {
        const context = town();
        talkTo('tutor', context);
        const spell = offered()[0];

        fireEvent.click(lessonButton(spell.name));

        expect(context.restParty).toHaveBeenCalledWith({
            days: LESSON_DAYS,
            cost: asked(spell)
        });
        /* Never around it: a second road to spend days is a second road to get the season wrong. */
        expect(context.setPurse).not.toHaveBeenCalled();
    });

    it('teaches the spell and hands the character back to be saved', () => {
        const context = town();
        talkTo('tutor', context);
        const spell = offered()[0];

        fireEvent.click(lessonButton(spell.name));

        expect(context.onCharacterChange).toHaveBeenCalledTimes(1);
        const taught = (context.onCharacterChange as jest.Mock).mock.calls[0][0];
        expect(spellsFor(taught).map(one => one.id)).toContain(spell.id);
        expect(screen.getByRole('status')).toHaveTextContent(spell.name);
    });

    /**
     * The ordering, which is the whole reason this file exists.
     *
     * `restParty` is the step that can fail, so it goes first. When it refuses, the lesson
     * has to leave no trace at all — a spell handed over for nothing is not recoverable by
     * any route the game offers.
     */
    it('teaches nothing at all when the days cannot be paid for', () => {
        const context = town({ restParty: jest.fn(() => false) });
        talkTo('tutor', context);
        const spell = offered()[0];

        fireEvent.click(lessonButton(spell.name));

        expect(context.onCharacterChange).not.toHaveBeenCalled();
        expect(spellsFor(context.members[0]).map(one => one.id)).not.toContain(spell.id);
        expect(screen.getByRole('status')).toHaveTextContent(/coin/i);
    });

    /** Greyed with no explanation reads as broken, so every refusal here is a sentence. */
    it('will not sell a lesson the purse cannot cover, and says which problem it is', () => {
        talkTo('tutor', town({ purse: { gold: 0, silver: 0, copper: 1 } }));

        expect(rows().length).toBeGreaterThan(0);
        rows().forEach(row => {
            const button = within(row).getByRole('button');
            expect(button).toBeDisabled();
            expect(button).toHaveAttribute('title', 'Not enough coin.');
        });
    });

    it('refuses a spell they already know rather than hiding it', () => {
        const spell = offered()[0];
        const knows = pupil('ada', 'Ada');
        knows.knownSpells = [spell.id];

        talkTo('tutor', town({ members: [knows] }));

        const button = lessonButton(spell.name);
        expect(button).toBeDisabled();
        expect(button.getAttribute('title')).toContain('already knows');
    });

    /** And it stops being on sale the moment it is learnt, rather than charging twice. */
    it('closes the offer once the lesson has been sat through', () => {
        talkTo('tutor');
        const spell = offered()[0];

        fireEvent.click(lessonButton(spell.name));

        expect(lessonButton(spell.name)).toBeDisabled();
        expect(lessonButton(spell.name).getAttribute('title')).toContain('already knows');
    });
});

describe('which of them is taught', () => {
    const two = () => [pupil('ada', 'Ada'), pupil('bram', 'Bram')];

    it('asks, once there is a choice', () => {
        talkTo('tutor', town({ members: two() }));
        expect(screen.getByText(/Taught to/)).toBeInTheDocument();
    });

    it('does not ask when the party is one person', () => {
        talkTo('tutor');
        expect(screen.queryByText(/Taught to/)).not.toBeInTheDocument();
    });

    it('teaches the one that was chosen', () => {
        const members = two();
        const context = town({ members });
        talkTo('tutor', context);
        const spell = offered()[0];

        fireEvent.change(screen.getByLabelText(/Who learns/), { target: { value: 'bram' } });
        fireEvent.click(lessonButton(spell.name));

        const taught = (context.onCharacterChange as jest.Mock).mock.calls[0][0];
        expect(taught.name).toBe('Bram');
        expect(spellsFor(members[0]).map(one => one.id)).not.toContain(spell.id);
    });

    /**
     * A teacher who also keeps a shelf has the shop's selector already, and two selects
     * disagreeing about who is being spoken to is worse than one in the wrong place.
     */
    it('borrows the shop selector rather than drawing a second one', () => {
        talkTo('hedgewitch', town({ members: two() }));

        expect(screen.getByText(/Carried by/)).toBeInTheDocument();
        expect(screen.queryByText(/Taught to/)).not.toBeInTheDocument();
    });
});
