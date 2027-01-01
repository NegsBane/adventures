/**
 * The party card as a way in.
 *
 * It was a readout — a name, a bar and a load — and everything else about a companion lived
 * on another screen. The decision "who should carry the rope" was a context switch.
 */

import { render, screen, fireEvent } from '@testing-library/react';
import { MemberSheet } from '../MemberSheet';
import { PartyPanel } from '../PartyPanel';
import { makeCharacter } from '../../../../test/characterFactory';
import { addToInventory } from '../../../character-builder/utils/EquipmentManager';
import { Item } from '../../../items/types/Item';
import { Character } from '../../../character-builder/types/Character';

const ROPE: Item = {
    id: 'rope', name: 'Hempen Rope', weight: 10, category: 'Survival Gear',
    price: { gold: 0, silver: 2, copper: 0 }
};
const SWORD: Item = { id: 'sword', name: 'Arming Sword', weight: 3, category: 'Weapon' };
const items = [ROPE, SWORD];

const ada = () => addToInventory(
    makeCharacter({ id: 'ada', name: 'Ada', level: 3 }),
    'rope',
    2
);
const bram = () => makeCharacter({ id: 'bram', name: 'Bram' });

const renderSheet = (
    member: Character = ada(),
    party: Character[] = [ada(), bram()],
    onCharacterChange = jest.fn()
) => ({
    onCharacterChange,
    ...render(
        <MemberSheet
            member={member}
            party={party}
            items={items}
            onCharacterChange={onCharacterChange}
            onClose={jest.fn()}
        />
    )
});

describe('MemberSheet, to the mirror', () => {
    it('gives the stage to the mirror, saves the looks, and gives the stage back', () => {
        const onMirror = jest.fn();
        const onCharacterChange = jest.fn();
        const me = bram();
        const view = render(<MemberSheet member={me} party={[me]} items={items} onCharacterChange={onCharacterChange} onMirror={onMirror} onClose={jest.fn()} />);
        fireEvent.click(screen.getByRole('button', { name: 'Mirror…' }));
        expect(onMirror).toHaveBeenLastCalledWith(true);
        fireEvent.click(screen.getByRole('button', { name: 'Tall' }));
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(onCharacterChange.mock.calls[0][0].appearance.set['body.height']).toBeGreaterThan(0);
        expect(onMirror).toHaveBeenLastCalledWith(false);

        fireEvent.click(screen.getByRole('button', { name: 'Mirror…' }));
        view.unmount();
        expect(onMirror).toHaveBeenLastCalledWith(false);
    });

    it('is not for the middle of a fight', () => {
        const me = bram();
        render(<MemberSheet member={me} party={[me]} items={items} inCombat onCharacterChange={jest.fn()} onClose={jest.fn()} />);
        expect((screen.getByRole('button', { name: 'Mirror…' }) as HTMLButtonElement).disabled).toBe(true);
    });
});

/*
 * Asked for 2026-10-30: a slot offers what fits from **everybody's** pack, saying whose, and the
 * Meal and Drink lines open the meals and drinks in everybody's pack. What the others are
 * wearing is not offered.
 */
describe('MemberSheet, from the whole party’s packs', () => {
    const BREAD: Item = { id: 'flatbread', name: 'Flatbread', weight: 1, category: 'Food' };
    const WINE: Item = { id: 'wine', name: 'Wine', weight: 1, category: 'Food' };
    const all = [...items, BREAD, WINE];
    const carrying = (one: Character, id: string) => one.inventory?.items.find(e => e.itemId === id)?.quantity ?? 0;

    const sheet = (member: Character, party: Character[]) => {
        const onCharacterChange = jest.fn();
        render(<MemberSheet member={member} party={party} items={all} onCharacterChange={onCharacterChange} onClose={jest.fn()} />);
        return onCharacterChange;
    };

    it('offers a sword from a companion’s pack, says whose, and moves it into the hand', () => {
        const me = bram();
        const them = addToInventory(ada(), 'sword', 1);
        const onCharacterChange = sheet(me, [me, them]);

        fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        fireEvent.click(screen.getByTitle(/^Main hand —/));
        expect(screen.getByText('Ada’s pack')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Arming Sword/ }));

        const saved = onCharacterChange.mock.calls.map(([one]) => one as Character);
        const giver = saved.find(one => one.id === 'ada')!;
        const wearer = saved[saved.length - 1];
        expect(carrying(giver, 'sword')).toBe(0);
        expect(wearer.id).toBe('bram');
        expect(wearer.equipment?.main_hand).toBe('sword');
    });

    it('does not offer what a companion is wearing', () => {
        const me = bram();
        const them = { ...ada(), equipment: { ...ada().equipment, main_hand: 'sword' } };
        sheet(me, [me, them]);

        fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        fireEvent.click(screen.getByTitle(/^Main hand —/));
        expect(screen.queryByRole('button', { name: /Arming Sword/ })).not.toBeInTheDocument();
    });

    it('opens the meals in everybody’s pack from the Meal line, and eats one from a companion’s', () => {
        const me = bram();
        const them = addToInventory(addToInventory(ada(), 'flatbread', 2), 'wine', 1);
        const onCharacterChange = sheet(me, [me, them]);

        fireEvent.click(screen.getByRole('button', { name: /^Meal/ }));
        expect(screen.getByText('Ada’s pack')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Wine/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Flatbread/ }));

        const saved = onCharacterChange.mock.calls.map(([one]) => one as Character);
        expect(carrying(saved.find(one => one.id === 'ada')!, 'flatbread')).toBe(1);
        const eater = saved[saved.length - 1];
        expect(eater.id).toBe('bram');
        expect(eater.fed?.meal?.name).toBe('Flatbread');
        expect(carrying(eater, 'flatbread')).toBe(0);
    });

    it('says so when nobody carries a drink', () => {
        const me = bram();
        sheet(me, [me, ada()]);
        fireEvent.click(screen.getByRole('button', { name: /^Drink/ }));
        expect(screen.getByText(/Nobody is carrying a drink/)).toBeInTheDocument();
    });
});

describe('MemberSheet', () => {
    it('names who it is looking at', () => {
        renderSheet();
        expect(screen.getByRole('dialog', { name: 'Ada' })).toBeInTheDocument();
        expect(screen.getByText(/Level 3 Human Fighter/)).toBeInTheDocument();
    });

    it('shows the numbers the map does not have room for', () => {
        renderSheet();
        expect(screen.getByText('Attributes')).toBeInTheDocument();
        expect(screen.getByText('Strength')).toBeInTheDocument();
        expect(screen.getByText('Charisma')).toBeInTheDocument();
    });

    it('shows what they are carrying', () => {
        renderSheet();
        fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        expect(screen.getByText('Hempen Rope')).toBeInTheDocument();
        expect(screen.getByText(/×2/)).toBeInTheDocument();
    });

    it('says so plainly when the pack is empty', () => {
        renderSheet(bram(), [bram()]);
        fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
        expect(screen.getByText(/pack is empty/i)).toBeInTheDocument();
    });

    /** The thing the request asked for: a way to pass something along. */
    describe('handing something over', () => {
        it('moves it, and saves both ends', () => {
            const onCharacterChange = jest.fn();
            renderSheet(ada(), [ada(), bram()], onCharacterChange);

            fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
            fireEvent.change(screen.getByLabelText('Give Hempen Rope to'), {
                target: { value: 'bram' }
            });

            expect(onCharacterChange).toHaveBeenCalledTimes(2);

            const saved = onCharacterChange.mock.calls.map(call => call[0] as Character);
            const receiver = saved.find(character => character.id === 'bram')!;
            const giver = saved.find(character => character.id === 'ada')!;

            expect(receiver.inventory.items).toContainEqual({ itemId: 'rope', quantity: 1 });
            expect(giver.inventory.items).toContainEqual({ itemId: 'rope', quantity: 1 });
        });

        it('says who took it', () => {
            renderSheet();
            fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
            fireEvent.change(screen.getByLabelText('Give Hempen Rope to'), {
                target: { value: 'bram' }
            });

            expect(screen.getByRole('status')).toHaveTextContent(/goes to Bram/);
        });

        /** Travelling alone, there is nobody to hand anything to. */
        it('offers nobody when the party is one person', () => {
            renderSheet(ada(), [ada()]);
            fireEvent.click(screen.getByRole('tab', { name: 'Pack' }));
            expect(screen.queryByLabelText('Give Hempen Rope to')).not.toBeInTheDocument();
        });
    });

    describe('skills', () => {
        it('lists the trained ones', () => {
            const skilled = ada();
            skilled.skills = { athletics: { level: 7, bonus: 1, experience: 0 } };
            renderSheet(skilled, [skilled]);

            fireEvent.click(screen.getByRole('tab', { name: 'Skills' }));
            expect(screen.getByText('Athletics')).toBeInTheDocument();
        });

        /** Twenty zeroes is not information. */
        it('hides the untrained ones', () => {
            const skilled = ada();
            skilled.skills = {
                athletics: { level: 7, bonus: 0, experience: 0 },
                stealth: { level: 0, bonus: 0, experience: 0 }
            };
            renderSheet(skilled, [skilled]);

            fireEvent.click(screen.getByRole('tab', { name: 'Skills' }));
            expect(screen.getByText('Athletics')).toBeInTheDocument();
            expect(screen.queryByText('Stealth')).not.toBeInTheDocument();
        });

        it('says so when nothing is trained yet', () => {
            renderSheet(bram(), [bram()]);
            fireEvent.click(screen.getByRole('tab', { name: 'Skills' }));
            expect(screen.getByText(/Nothing trained yet/)).toBeInTheDocument();
        });
    });

    describe('condition', () => {
        it('shows an active injury', () => {
            const hurt = ada();
            hurt.injuries = [{
                id: 'leg', name: 'Bad Leg', description: 'It gives out on stairs.',
                attributePenalties: {}, speedPenalty: 1
            }];
            renderSheet(hurt, [hurt]);

            expect(screen.getByText('Bad Leg')).toBeInTheDocument();
        });

        /** Charter: permanent milestones. The penalty lifts, the history stays. */
        it('keeps the scars visible after they heal', () => {
            const marked = ada();
            marked.injuries = [{
                id: 'brow', name: 'Split Brow', description: '',
                attributePenalties: {}, scarred: true
            }];
            renderSheet(marked, [marked]);

            expect(screen.getByText(/Split Brow/)).toBeInTheDocument();
        });
    });
});

/* Asked for 2026-12-06: hover an attribute to read what it does, and what a point would buy. */
describe('the attributes, on hover', () => {
    const attribute = (name: string) => screen.getByText(name, { selector: '.attribute-grid span' }).closest('li')!;

    it('says what an attribute does, what one more point would change, and its skills', () => {
        renderSheet();
        fireEvent.mouseEnter(attribute('Knowledge'));

        const tip = screen.getByRole('tooltip');
        expect(tip).toHaveTextContent(/Focus/);
        expect(tip).toHaveTextContent('One more point');
        expect(tip).toHaveTextContent('Arcana');
        expect(attribute('Knowledge')).toHaveAttribute('aria-describedby', tip.id);
    });

    it('goes when the pointer leaves, and comes with the keyboard', () => {
        renderSheet();
        fireEvent.mouseEnter(attribute('Strength'));
        fireEvent.mouseLeave(attribute('Strength'));
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

        fireEvent.focus(attribute('Dexterity'));
        expect(screen.getByRole('tooltip')).toHaveTextContent('initiative');
    });
});

describe('PartyPanel', () => {
    it('opens the sheet when a card is clicked', () => {
        const onOpenMember = jest.fn();
        render(<PartyPanel members={[ada()]} items={items} onOpenMember={onOpenMember} />);

        fireEvent.click(screen.getByRole('button', { name: /Ada/ }));
        expect(onOpenMember).toHaveBeenCalledWith(expect.objectContaining({ id: 'ada' }));
    });

    it('opens it from the keyboard too', () => {
        const onOpenMember = jest.fn();
        render(<PartyPanel members={[ada()]} items={items} onOpenMember={onOpenMember} />);

        fireEvent.keyDown(screen.getByRole('button', { name: /Ada/ }), { key: 'Enter' });
        expect(onOpenMember).toHaveBeenCalled();
    });

    /** Without a handler the card is a readout again, and must not pretend otherwise. */
    it('is not a button when there is nothing to open', () => {
        render(<PartyPanel members={[ada()]} items={items} />);
        expect(screen.queryByRole('button', { name: /Ada/ })).not.toBeInTheDocument();
    });

    /* Asked for 2026-12-06: the party's money, where the party is, not only in a shop. */
    it('shows the party purse', () => {
        render(<PartyPanel members={[ada()]} items={items} purse={{ gold: 50, silver: 9, copper: 9 }} />);
        const purse = screen.getByTitle(/party's purse/);
        expect(purse).toHaveTextContent('Purse');
        expect(purse).toHaveTextContent('50g 9s 9c');
    });

    it('says an empty purse is empty, rather than leaving it blank', () => {
        render(<PartyPanel members={[ada()]} items={items} purse={{ gold: 0, silver: 0, copper: 0 }} />);
        expect(screen.getByTitle(/party's purse/)).toHaveTextContent('0c');
    });
});

/**
 * What a companion can cast, on their sheet. A hired sorcerer's spells showed nowhere out of a
 * fight, so the 2026-10-10 playtest paid for a lesson she did not need.
 */
describe('the spells tab', () => {
    it('lists what they know, with what each does', () => {
        const caster = { ...bram(), knownSpells: ['flame_dart'] };
        renderSheet(caster, [caster]);
        fireEvent.click(screen.getByRole('tab', { name: 'Spells' }));
        expect(screen.getByText('Flame Dart')).toBeInTheDocument();
        expect(screen.getByText(/along a clear line/)).toBeInTheDocument();
    });

    it('says so when they know none', () => {
        const plain = { ...bram(), knownSpells: [] };
        renderSheet(plain, [plain]);
        fireEvent.click(screen.getByRole('tab', { name: 'Spells' }));
        expect(screen.getByText('Bram knows no spells.')).toBeInTheDocument();
    });
});
