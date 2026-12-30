/**
 * The faces on the Actions card.
 *
 * One property matters and it is not *what the picture looks like*: **two different things
 * must not look the same**. Both faults this file guards were exactly that, and both came
 * from keying art on something coarser than the choice the player is making.
 */

import { SKILL_USES } from '../SkillUses';
import { iconForItem, iconForSpell, iconForUse, iconForShove } from '../ActionIcons';
import { BUILT_IN_SPELLS } from '../../../magic/data/BuiltInSpells';
import { WEAPONS } from '../../../items/data';
import { Item } from '../../../items/types/Item';

const decode = (url: string): string => {
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
    const [head, body] = url.split(',');
    return head.includes('base64')
        ? Buffer.from(body, 'base64').toString('binary')
        : decodeURIComponent(body);
};

describe('things you try', () => {
    /**
     * Nine uses, nine pictures.
     *
     * The art used to be keyed on `outcome.kind` on the argument that the outcome is the
     * closed half of a skill use. There are **nine uses and seven kinds**: `search` and
     * `decipher` are both `reveal`, `steady_nerves` and `free_them` are both `cleanse`, and
     * four more kinds had no entry and fell through to the magnifying glass. Seven of the
     * nine buttons came out as a magnifying glass.
     */
    it('draws a different picture for every use', () => {
        const faces = SKILL_USES.map(use => iconForUse(use)?.image);

        faces.forEach(one => expect(one).toBeTruthy());
        expect(new Set(faces).size).toBe(SKILL_USES.length);
    });

    it('draws valid SVG for every one of them', () => {
        SKILL_USES.forEach(use => {
            const svg = decode(iconForUse(use).image!);
            expect(svg.startsWith('<svg')).toBe(true);
            expect(svg.endsWith('</svg>')).toBe(true);
        });
    });

    /**
     * The same attempt is offered once per skill that could make it, so without the corner
     * the Try row is a line of identical squares. It is the skill's beginning, not the use's,
     * and three letters of it: one alone looked like a key — telling `Search it · Perception` from `Search it · Investigation` is the whole
     * job.
     */
    it('puts the skill\'s first letters in the corner, not the use\'s', () => {
        const search = SKILL_USES.find(one => one.id === 'search')!;

        expect(iconForUse(search, 'Perception').corner).toBe('Per');
        expect(iconForUse(search, 'Investigation').corner).toBe('Inv');
    });

    it('works from an id alone, because that is what the caller often has', () => {
        expect(iconForUse({ id: 'read_ground' }).image)
            .toBe(iconForUse(SKILL_USES.find(one => one.id === 'read_ground')!).image);
    });
});

describe('spells', () => {
    it('draws valid SVG for every shipped spell', () => {
        BUILT_IN_SPELLS.forEach(spell => {
            const svg = decode(iconForSpell(spell).image!);
            expect(svg.startsWith('<svg')).toBe(true);
        });
    });

    /**
     * Not one picture per spell — fifty-five hand-drawn icons is not what this is — but
     * enough that the card is worth looking at. Keyed on element and shape alone it was 25
     * of 55, with **seventeen** sharing a single arcane bolt because every non-damage
     * `single` spell is correctly called arcane. What a spell *does* now splits those.
     */
    it('tells a useful number of them apart', () => {
        const faces = new Set(BUILT_IN_SPELLS.map(one => iconForSpell(one).image));
        expect(faces.size).toBeGreaterThanOrEqual(25);
    });

    it('draws a heal differently from a curse', () => {
        const heal = BUILT_IN_SPELLS.find(one =>
            one.payloads.some(p => p.kind === 'healing'))!;
        const curse = BUILT_IN_SPELLS.find(one =>
            one.payloads.every(p => p.kind !== 'healing' && p.kind !== 'damage')
            && one.payloads.some(p => p.kind === 'condition'))!;

        expect(iconForSpell(heal).image).not.toBe(iconForSpell(curse).image);
    });
});

describe('things you carry', () => {
    /**
     * Straight through to the catalogue's own icon service, which has drawn the items since
     * long before this card existed. The first version of this file had a table of Unicode
     * glyphs instead — a second answer to a solved question, and the worse one.
     */
    it('uses the catalogue\'s own drawing of a weapon', () => {
        const bow = WEAPONS.find(one => one.name === 'Longbow')!;
        expect(iconForItem(bow).image).toBeTruthy();
    });

    it('prefers a picture the item carries itself', () => {
        const drawn: Item = {
            id: 'own', name: 'Painted Shield', weight: 4, category: 'Armor',
            image: 'data:image/png;base64,AAAA'
        } as Item;

        expect(iconForItem(drawn).image).toBe('data:image/png;base64,AAAA');
    });

    /**
     * A letter that is definitely right beats a pictogram that might be wrong, so the
     * fallback is the item's own initial.
     */
    it('falls back to a letter rather than a guessed symbol', () => {
        const odd: Item = {
            id: 'odd', name: 'Queer Trinket', weight: 1, category: 'Currency'
        } as Item;

        expect(iconForItem(odd).glyph).toBe('Q');
    });
});

describe('the shove', () => {
    /* On the Try card beside the skill uses, so it must not look like any of them. */
    it('has a picture of its own, and no skill letter', () => {
        const shove = iconForShove();
        const uses = SKILL_USES.map(use => decode(iconForUse(use).image!));

        expect(uses).not.toContain(decode(shove.image!));
        expect(shove.corner).toBeUndefined();
    });
});
