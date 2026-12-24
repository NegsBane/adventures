/**
 * The Spells tab: one card a spell, with the name and the cost always showing.
 *
 * It was a row of name and paragraph side by side, and a long paragraph pushed the name off the
 * row — so the test that matters is that every name is there, whatever the spell says.
 */

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemberSheet } from '../MemberSheet';
import { makeCharacter } from '../../../../test/characterFactory';
import { spellById } from '../../../magic/data/Spellbook';
import { describeSpell, spellFacts } from '../../../magic/utils/Describe';

const KNOWN = ['flame_dart', 'mending_touch', 'winter_gust'];

describe('the spell book', () => {
    it('shows every spell as a card with its name, its cost and its facts under labels', async () => {
        const caster = makeCharacter({ name: 'Loxxen' });
        caster.knownSpells = KNOWN;
        render(<MemberSheet member={caster} party={[caster]} items={[]} onCharacterChange={jest.fn()} onClose={jest.fn()} />);

        await userEvent.click(screen.getByRole('tab', { name: 'Spells' }));

        const cards = screen.getAllByRole('listitem').filter(one => one.classList.contains('spell-card'));
        expect(cards).toHaveLength(KNOWN.length);

        KNOWN.forEach(id => {
            const spell = spellById(id)!;
            const card = cards.find(one => within(one).queryByText(spell.name));
            expect(card).toBeDefined();
            expect(within(card!).getByText(spell.focus > 0 ? `${spell.focus} focus` : 'At will')).toBeInTheDocument();
            expect(within(card!).getByText('Reach')).toBeInTheDocument();
            expect(within(card!).getByText(spellFacts(spell).effects)).toBeInTheDocument();
        });
    });

    it('lists the cheapest first', async () => {
        const caster = makeCharacter();
        caster.knownSpells = KNOWN;
        render(<MemberSheet member={caster} party={[caster]} items={[]} onCharacterChange={jest.fn()} onClose={jest.fn()} />);
        await userEvent.click(screen.getByRole('tab', { name: 'Spells' }));

        const costs = KNOWN.map(id => spellById(id)!).sort((a, b) => a.focus - b.focus).map(spell => spell.name);
        const shown = [...document.querySelectorAll('.spell-name')].map(one => one.textContent);
        expect(shown).toEqual(costs);
    });

    /** One builder for both, so the card and the paragraph cannot disagree. */
    it('says the same as the paragraph elsewhere, in parts', () => {
        KNOWN.forEach(id => {
            const spell = spellById(id)!;
            const facts = spellFacts(spell);
            expect(describeSpell(spell)).toBe([facts.where, facts.effects, facts.defence, facts.cost].join(' '));
        });
    });
});
