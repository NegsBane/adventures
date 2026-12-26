import { BUILT_IN_SPELLS } from '../../magic/data/BuiltInSpells';
import { Spell } from '../../magic/types/Spell';
import { boltOf, colorOfSpell } from '../utils/LiveCombat';
import { lookOfSpell, showOf, SPELL_KINDS } from '../utils/SpellLooks';

const spell = (id: string): Spell => BUILT_IN_SPELLS.find(one => one.id === id)!;
const kind = (id: string): string => lookOfSpell(spell(id)).kind;

describe('what spells look like', () => {
    it('gives every spell a kind the engine knows, and a color', () => {
        BUILT_IN_SPELLS.forEach(one => {
            const look = lookOfSpell(one);
            expect(SPELL_KINDS).toContain(look.kind);
            if (look.color) expect(look.color).toMatch(/^#[0-9a-f]{6}$/);
            const bolt = boltOf(one);
            expect(bolt.kind).toBe(look.kind);
            expect(bolt.color).toMatch(/^#[0-9a-f]{6}$/);
        });
    });

    it('uses every kind, so that none of them is made for nothing', () => {
        const used = new Set(BUILT_IN_SPELLS.map(one => lookOfSpell(one).kind));
        SPELL_KINDS.forEach(one => expect(used).toContain(one));
    });

    it('knows a spell by what it is made of', () => {
        expect(kind('flame_dart')).toBe('fire');
        expect(kind('fireball')).toBe('fire');
        expect(kind('frost_touch')).toBe('frost');
        expect(kind('shock_lance')).toBe('lightning');
        expect(kind('thrown_vitriol')).toBe('acid');
        expect(kind('choking_cloud')).toBe('poison');
        expect(kind('shadow_bolt')).toBe('shadow');
        expect(kind('searing_word')).toBe('radiant');
        expect(kind('unmaking')).toBe('force');
        expect(kind('arcane_dart')).toBe('arcane');
        expect(kind('mending_touch')).toBe('heal');
        expect(kind('antivenom')).toBe('heal');
        expect(kind('sheltering_air')).toBe('ward');
        expect(kind('bless')).toBe('boon');
        expect(kind('guiding_light')).toBe('radiant');
    });

    it('knows what a spell that only hinders does to them', () => {
        expect(kind('serpent_venom')).toBe('poison');
        expect(kind('creeping_rot')).toBe('acid');
        expect(kind('ill_fortune')).toBe('shadow');
        expect(kind('sap_strength')).toBe('shadow');
        expect(kind('draw_near')).toBe('force');
        expect(kind('charm')).toBe('arcane');
    });

    it('lets a few look like something of their own', () => {
        expect(kind('boulder_throw')).toBe('earth');
        expect(kind('wing_gale')).toBe('wind');
        expect(kind('tidal_wave')).toBe('water');
        expect(lookOfSpell(spell('web')).color).toBe('#ecece4');
        /* A ward has the color of what it keeps away. */
        expect(lookOfSpell(spell('ward_against_flame')).color).toBe('#ffb070');
    });

    it('shows a spell that happens on the spot where it happens', () => {
        const show = (id: string, reached: string[] = ['a']) => showOf(spell(id), colorOfSpell(spell(id)), reached);
        /* Around the caster: nine meters for three cells. Those it hurts are not lit up one by one. */
        expect(show('long_wail')).toMatchObject({ kind: 'shadow', form: 'wave', reach: 9, to: [] });
        expect(show('mass_mending', ['a', 'b'])).toMatchObject({ kind: 'heal', form: 'wave', reach: 6, to: ['a', 'b'] });
        /* Ahead of them. */
        expect(show('fire_breath')).toMatchObject({ kind: 'fire', form: 'breath', reach: 12 });
        /* Over the one it is for. */
        expect(show('mending_touch', ['b'])).toMatchObject({ kind: 'heal', form: 'own', to: ['b'], color: '#8fe0a0' });
        expect(show('sheltering_air')).toMatchObject({ kind: 'ward', form: 'own', color: '#cfe6ff' });
    });
});
