/**
 * The member sheet as a reference, rather than as a scroll.
 *
 * It was one narrow column with every section stacked in it, so reading a character meant
 * scrolling past their attributes to find out what they were wearing — and the paperdoll was
 * on a different tab from the pack, which made the one question the pack exists to answer
 * (*should this go on*) a matter of remembering what was on the other screen.
 *
 * These tests are about **what is next to what**, which is the whole of the change, plus the
 * one new thing on it: a column saying what moves each skill.
 */

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../MemberSheet';
import { makeCharacter } from '../../../../test/characterFactory';
import { Item } from '../../../items/types/Item';
import { Character } from '../../../character-builder/types/Character';
import { addToInventory, equipItem } from '../../../character-builder/utils/EquipmentManager';
import { SKILLS } from '../../../character-builder/types/Skills';

const PICKS: Item = {
    id: 'picks', name: 'Lockpicks', weight: 1, category: 'Intrusion Tools',
    price: { gold: 0, silver: 5, copper: 0 }
};
const ROPE: Item = { id: 'rope', name: 'Hempen Rope', weight: 10, category: 'Survival Gear' };
const SWORD: Item = { id: 'sword', name: 'Arming Sword', weight: 3, category: 'Weapon' };

const items = [PICKS, ROPE, SWORD];

/** Somebody with a trained hand, a couple of skills, and picks on their belt. */
const thief = (): Character => {
    const who = addToInventory(
        addToInventory(makeCharacter({ id: 'ada', name: 'Ada', level: 3 }), 'rope', 1),
        'picks', 1
    );

    who.skills = {
        ...who.skills,
        sleight_of_hand: { level: 12, bonus: 0, experience: 0 },
        athletics: { level: 9, bonus: 0, experience: 0 },
        acrobatics: { level: 8, bonus: 0, experience: 0 }
    } as never;

    /*
     * A race ability and an injury, so the **right-hand** column has something in it.
     * Without both, the two headings it is supposed to hold never render and the tests
     * below would pass by finding nothing — which is the fault they exist to catch.
     */
    who.race = { ...who.race, specialAbilities: ['Night Vision'] };
    who.injuries = [{
        id: 'injury_bad_leg', name: 'Bad Leg',
        description: 'It holds, mostly.', attribute: 'dexterity', penalty: 1
    }] as never;

    const held = equipItem(who, PICKS, 'utility');
    return held.ok ? held.character : who;
};

const open = (member: Character = thief()) =>
    render(
        <MemberSheet
            member={member}
            party={[member]}
            items={items}
            purse={{ gold: 2, silver: 0, copper: 0 }}
            onCharacterChange={jest.fn()}
            onClose={jest.fn()}
        />
    );

const goTo = async (tab: string) =>
    userEvent.click(screen.getByRole('tab', { name: new RegExp(`^${tab}$`) }));

/** The column an element is in, so "beside" can be asserted rather than eyeballed. */
const columnOf = (node: Element | null) => node?.closest('.sheet-column') ?? null;

const headed = (text: string) =>
    [...document.querySelectorAll('h4')].find(one => one.textContent === text) ?? null;

describe('the sheet tab', () => {
    it('reads the character down the left and describes them down the right', async () => {
        const { container } = open();

        const columns = container.querySelectorAll('.sheet-column');
        expect(columns).toHaveLength(2);

        const left = columnOf(screen.getByText('Health'));
        expect(left).not.toBeNull();

        /* The numbers a player checks: vitals and attributes, together. */
        expect(columnOf(screen.getByText('Experience'))).toBe(left);
        expect(columnOf(screen.getByText('Carrying'))).toBe(left);
        expect(columnOf(screen.getByText(/Purse/))).toBe(left);
        expect(columnOf(headed('Attributes'))).toBe(left);
    });

    /**
     * And the prose on the other side. Sentences do not scan down a column of figures, which
     * is why interleaving them made this a thing to scroll rather than a thing to read.
     */
    it('puts what they are on the other side from what they have', () => {
        open();

        const what = headed('What they are');
        expect(what).not.toBeNull();
        expect(columnOf(what)).not.toBe(columnOf(screen.getByText('Health')));
    });

    /** And what is wrong with them, which is the other half of the right-hand column. */
    it('puts their condition beside what they are, not under their numbers', () => {
        open();

        const condition = headed('Condition');
        expect(condition).not.toBeNull();
        expect(columnOf(condition)).toBe(columnOf(headed('What they are')));
        expect(columnOf(condition)).not.toBe(columnOf(screen.getByText('Health')));
    });

    it('no longer carries the paperdoll, which belongs beside the pack', () => {
        open();
        expect(headed('Equipped')).toBeNull();
    });
});

describe('the pack tab', () => {
    it('puts what they are wearing beside what they are carrying', async () => {
        const { container } = open();
        await goTo('Pack');

        expect(container.querySelectorAll('.sheet-column')).toHaveLength(2);
        expect(headed('Equipped')).not.toBeNull();
        expect(container.querySelector('.paperdoll')).not.toBeNull();
    });

    /** Armour and attack are what a swap is judged against, so they move with the paperdoll. */
    it('brings the fighting numbers with it', async () => {
        open();
        await goTo('Pack');

        const fight = headed('In a fight');
        expect(fight).not.toBeNull();
        expect(columnOf(fight)).toBe(columnOf(headed('Equipped')));
    });

    it('keeps the pack itself in the other column', async () => {
        open();
        await goTo('Pack');

        const carried = screen.getByText('Hempen Rope');
        expect(columnOf(carried)).not.toBe(columnOf(headed('Equipped')));
    });

    it('still lists what they carry', async () => {
        open();
        await goTo('Pack');

        expect(screen.getByText('Hempen Rope')).toBeInTheDocument();
        expect(screen.getByText('Lockpicks')).toBeInTheDocument();
    });
});

/**
 * What moves a skill, on the sheet rather than at the moment of a roll.
 *
 * The distinction is the design. `modifiersFor` folds the *circumstances* in as well — in
 * the dark, with somebody swinging at you — and those are right at the roll and wrong here,
 * where there is no moment: a player reading this in an inn would be shown the penalties of
 * a fight they are not in.
 */
describe('what moves a skill', () => {
    const rowFor = (name: string) =>
        screen.getByText(name).closest('li') as HTMLElement;

    it('gives the list a column for it', async () => {
        open();
        await goTo('Skills');

        expect(screen.getByText('What moves it')).toBeInTheDocument();
    });

    /** The tool on the belt, named rather than totalled into the level. */
    it('names the tool in hand against the skill it helps', async () => {
        open();
        await goTo('Skills');

        const row = rowFor(SKILLS.sleight_of_hand.name);
        expect(within(row).getByText(/Lockpicks \+\d/)).toBeInTheDocument();
    });

    /** And against no other — a crowbar does not improve your bedside manner. */
    it('does not name it against a skill it does nothing for', async () => {
        open();
        await goTo('Skills');

        const row = rowFor(SKILLS.athletics.name);
        expect(within(row).queryByText(/Lockpicks/)).not.toBeInTheDocument();
    });

    it('names the other skills that inform one', async () => {
        open();
        await goTo('Skills');

        /* Acrobatics is helped by Athletics, which this character has at 9. */
        const row = rowFor(SKILLS.acrobatics.name);
        expect(within(row).getByText(/Athletics/)).toBeInTheDocument();
    });

    it('says so plainly when nothing moves one', async () => {
        const plain = makeCharacter({ id: 'bram', name: 'Bram' });
        plain.skills = {
            ...plain.skills,
            performance: { level: 5, bonus: 0, experience: 0 }
        } as never;

        open(plain);
        await goTo('Skills');

        expect(within(rowFor(SKILLS.performance.name)).getByText('—')).toBeInTheDocument();
    });

    /**
     * And it never shows a circumstance. This is the assertion that keeps the column honest:
     * the sheet has no idea where the character is standing, so anything about the dark or a
     * blade in their face would be a guess printed as a fact.
     */
    it('says nothing about where they happen to be standing', async () => {
        open();
        await goTo('Skills');

        expect(screen.queryByText(/in the dark/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/swinging at you/i)).not.toBeInTheDocument();
    });

    it('points at where the rest of it is said instead', async () => {
        open();
        await goTo('Skills');

        expect(screen.getByText(/Where they are\s+standing moves a check as well/))
            .toBeInTheDocument();
    });
});
