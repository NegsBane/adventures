/**
 * Spells on the road: the party casts while it walks the overland, without making camp first.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoadSpells } from '../RoadSpells';
import { castOnRoad, FLAT_ROAD_NOTE, reachedOnRoad, roadSpellsOf } from '../../utils/RoadSpells';
import { spellById } from '../../../magic/data/Spellbook';
import { makeCharacter } from '../../../../test/characterFactory';
import { Spell } from '../../../magic/types/Spell';

const caster = (focus = 9) => {
    const who = makeCharacter({ id: 'wren', name: 'Wren' });
    who.knownSpells = ['flame_dart', 'mending_touch', 'winter_gust'];
    who.focus = focus;
    return who;
};

const setUp = (options: { focus?: number; fighting?: boolean; chosen?: string; refused?: string } = {}) => {
    const cast: Spell[] = [];
    const said: string[] = [];
    const onChoose = jest.fn();
    const view = render(<RoadSpells
        caster={caster(options.focus)}
        fighting={options.fighting ?? false}
        chosen={options.chosen}
        onChoose={onChoose}
        onCast={spell => { cast.push(spell); return options.refused ?? null; }}
        onSay={text => { said.push(text); }}
    />);
    return { cast, said, onChoose, view };
};

describe('spells on the road', () => {
    it('offers what the one who is led can cast, with what each costs', () => {
        setUp();
        expect(screen.getByText("Wren's spells")).toBeTruthy();
        expect(screen.getByRole('button', { name: /^Mending Touch\./ }).textContent).toContain('2');
        expect(screen.getByRole('button', { name: /^Flame Dart\./ })).toBeTruthy();
        expect(screen.getByRole('button', { name: /^Winter Gust\./ })).toBeTruthy();
    });

    it('casts a spell for the party on the spot, and says why where the world would not have it', async () => {
        const { cast, said, view } = setUp();
        await userEvent.click(screen.getByRole('button', { name: /^Mending Touch\./ }));
        expect(cast.map(one => one.id)).toEqual(['mending_touch']);
        expect(said).toEqual([]);
        view.unmount();

        const again = setUp({ refused: 'Wren has not the focus for Mending Touch.' });
        await userEvent.click(screen.getByRole('button', { name: /^Mending Touch\./ }));
        expect(again.said).toEqual(['Wren has not the focus for Mending Touch.']);
    });

    it('makes a thrown spell ready for the F key instead of casting it at nothing', async () => {
        const { cast, onChoose, view } = setUp();
        const dart = screen.getByRole('button', { name: /^Flame Dart\./ });
        expect(dart.getAttribute('title')).toMatch(/Its number throws it where you look, and F throws it again/);
        await userEvent.click(dart);
        expect(onChoose).toHaveBeenCalledWith('wren', 'flame_dart');
        expect(cast).toEqual([]);
        view.unmount();

        setUp({ chosen: 'flame_dart' });
        expect(screen.getByRole('button', { name: /^Flame Dart\./ }).getAttribute('aria-pressed')).toBe('true');
    });

    it('keeps what goes out at foes for a fight, and says so', () => {
        const { view } = setUp();
        const gust = screen.getByRole('button', { name: /^Winter Gust\./ }) as HTMLButtonElement;
        expect(gust.disabled).toBe(true);
        expect(gust.getAttribute('title')).toMatch(/nobody here to cast Winter Gust at/);
        view.unmount();

        setUp({ fighting: true });
        expect((screen.getByRole('button', { name: /^Winter Gust\./ }) as HTMLButtonElement).disabled).toBe(false);
    });

    it('says what a spell needs where the focus is short', () => {
        const peaceful = roadSpellsOf(caster(1), false);
        expect(peaceful.find(one => one.spell.id === 'mending_touch')!.refusal).toMatch(/needs 2 focus; Wren has 1/);
        expect(peaceful.find(one => one.spell.id === 'flame_dart')!.refusal).toBeNull();
        expect(roadSpellsOf(caster(9), true).every(one => one.refusal === null)).toBe(true);
    });

    it('answers to the number keys, in the order shown, and explains a refusal in the log', () => {
        const { cast, said } = setUp();
        const order = screen.getAllByRole('button').map(one => one.getAttribute('aria-label')!.split('.')[0]);
        const key = (name: string) => String(order.indexOf(name) + 1);

        fireEvent.keyDown(window, { key: key('Mending Touch') });
        expect(cast.map(one => one.id)).toEqual(['mending_touch']);

        fireEvent.keyDown(window, { key: key('Winter Gust') });
        expect(cast).toHaveLength(1);
        expect(said[0]).toMatch(/nobody here to cast Winter Gust at/);

        /* Not while somebody types, and not with a key held that means something else. */
        fireEvent.keyDown(window, { key: key('Mending Touch'), ctrlKey: true });
        expect(cast).toHaveLength(1);
    });

    it('throws a spell at its number, and makes it the one that F throws again', () => {
        const { cast, onChoose } = setUp();
        const at = screen.getAllByRole('button').findIndex(one => /^Flame Dart/.test(one.getAttribute('aria-label')!));
        fireEvent.keyDown(window, { key: String(at + 1) });
        expect(onChoose).toHaveBeenCalledWith('wren', 'flame_dart');
        expect(cast.map(one => one.id)).toEqual(['flame_dart']);
    });

    it('shows nothing for somebody who knows no spells, or with nobody to lead', () => {
        const plain = makeCharacter({ name: 'Aldis' });
        plain.knownSpells = [];
        const none = render(<RoadSpells caster={plain} fighting={false} chosen={undefined} onChoose={jest.fn()} onCast={() => null} onSay={jest.fn()} />);
        expect(none.container.querySelector('.road-spells')).toBeNull();
        none.unmount();
        const nobody = render(<RoadSpells caster={null} fighting={false} chosen={undefined} onChoose={jest.fn()} onCast={() => null} onSay={jest.fn()} />);
        expect(nobody.container.querySelector('.road-spells')).toBeNull();
    });
});

describe('spells on the road of the flat map, with the live world off', () => {
    const friend = (health: number) => {
        const who = makeCharacter({ id: 'aldis', name: 'Aldis' });
        who.currentHealth = health;
        return who;
    };
    const mending = spellById('mending_touch')!;

    it('offers the spells for using and leaves out those that hurt, with the reason on the row', () => {
        const flat = roadSpellsOf(caster(), false, true);
        expect(flat.map(one => one.spell.id)).toEqual(['mending_touch']);
        expect(flat.every(one => !one.thrown && one.refusal === null)).toBe(true);
        expect(roadSpellsOf(caster(1), false, true)[0].refusal).toMatch(/needs 2 focus/);

        const cast: Spell[] = [];
        const onChoose = jest.fn();
        render(<RoadSpells flat caster={caster()} fighting={false} chosen={undefined} onChoose={onChoose}
            onCast={spell => { cast.push(spell); return null; }} onSay={jest.fn()} />);
        expect(screen.getByText("Wren's spells").getAttribute('title')).toBe(FLAT_ROAD_NOTE);
        expect(screen.queryByRole('button', { name: /^Flame Dart\./ })).toBeNull();
        expect(screen.queryByRole('button', { name: /^Winter Gust\./ })).toBeNull();
        const button = screen.getByRole('button', { name: /^Mending Touch\./ });
        expect(button.getAttribute('aria-keyshortcuts')).toBeNull();

        /* No number keys there: every member has a row, and the keys would be all of theirs. */
        fireEvent.keyDown(window, { key: '1' });
        expect(cast).toEqual([]);
        fireEvent.click(button);
        expect(cast.map(one => one.id)).toEqual(['mending_touch']);
        expect(onChoose).not.toHaveBeenCalled();
    });

    it('casts by the rules alone: whoever is hurt worst is healed, for the focus it costs', () => {
        const wren = caster(9), aldis = friend(3);
        expect(reachedOnRoad(wren, mending, [wren, aldis]).map(one => one.id)).toEqual(['aldis']);

        const done = castOnRoad(wren, mending, [wren, aldis], []);
        expect(done.refusal).toBeNull();
        expect(aldis.currentHealth).toBeGreaterThan(3);
        expect(wren.focus).toBe(9 - mending.focus);
        expect(done.lines[0]).toBe('Wren casts Mending Touch.');
        expect(done.lines.length).toBeGreaterThan(1);
        expect(done.changed.map(one => one.id)).toEqual(['wren', 'aldis']);
    });

    it('reaches the caster with what is for oneself, and everybody with what is for all', () => {
        const wren = caster(), aldis = friend(3);
        const own = { ...mending, delivery: { kind: 'self' as const } };
        expect(reachedOnRoad(wren, own, [wren, aldis])).toEqual([wren]);
        const all = { ...mending, shape: { kind: 'burst' as const, radius: 2 } };
        expect(reachedOnRoad(wren, all, [wren, aldis])).toEqual([wren, aldis]);
    });

    it('spends nothing where it says no: too little focus, or a spell that is for a fight', () => {
        const wren = caster(1), aldis = friend(3);
        const short = castOnRoad(wren, mending, [wren, aldis], []);
        expect(short.refusal).toMatch(/needs 2 focus; Wren has 1/);
        expect(short.changed).toEqual([]);
        expect(aldis.currentHealth).toBe(3);
        expect(wren.focus).toBe(1);

        const able = caster(9);
        const fight = castOnRoad(able, spellById('winter_gust')!, [able, aldis], []);
        expect(fight.refusal).toBe('There is nobody here to cast Winter Gust at. It is for a fight.');
        expect(able.focus).toBe(9);
        expect(aldis.currentHealth).toBe(3);
    });
});
