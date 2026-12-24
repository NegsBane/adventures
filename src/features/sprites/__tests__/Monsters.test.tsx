/**
 * Every monster in the roster as a figure: drawn as itself, from every side, with every
 * animation but a skill; mostly male; holding what it carries; and an orc in the party still one
 * of the party.
 */

import { render } from '@testing-library/react';
import { MONSTER_RACES } from '../../character-builder/data/MonsterRaces';
import { MONSTER_IDS, monsterFigure } from '../data/Monsters';
import { heldForItem } from '../data/Outfits';
import { ALL_ITEMS } from '../../items/data';
import { figureOf } from '../utils/Figures';
import { assemble } from '../utils/Rig';
import { Sprite } from '../components/Sprite';
import { makeCharacter } from '../../../test/characterFactory';

describe('monster figures', () => {
    it('draws every race in the roster, and nothing that is not in it', () => {
        expect(MONSTER_RACES.map(race => race.id).sort()).toEqual([...MONSTER_IDS].sort());
        expect(monsterFigure('grey_ooze', 'Grey Ooze')).toBeNull();
    });

    it('draws each one from the front, from behind and in profile', () => {
        MONSTER_RACES.forEach(race => {
            const figure = monsterFigure(race.id, race.name)!;
            (['front', 'back', 'side'] as const).forEach(view => {
                const parts = assemble(figure.race, figure.sex, figure.look, view);
                expect(parts.length).toBeGreaterThan(2);
            });
        });
    });

    it('moves in every way but a skill: standing, walking every way, a blow, a spell', () => {
        MONSTER_RACES.forEach(race => {
            const { look } = monsterFigure(race.id, race.name)!;
            (['idle', 'travel', 'melee', 'cast'] as const).forEach(name =>
                expect(look.animations[name].tracks.length).toBeGreaterThan(0));
            expect(look.walks.side.tracks.length).toBeGreaterThan(0);
            expect(look.walks.back.tracks.length).toBeGreaterThan(0);
        });
    });

    it('is drawn male, but for the few the legend makes female', () => {
        const female = MONSTER_RACES.filter(race => monsterFigure(race.id, race.name)!.sex === 'female').map(race => race.id);
        expect(female.sort()).toEqual([
            'amazon', 'banshee', 'dryad', 'empusa', 'gorgon', 'gryla', 'hag', 'harpy', 'huldra', 'jorogumo', 'kikimora',
            'la_llorona', 'lamia', 'likho', 'manananggal', 'mare', 'pesta', 'poludnitsa', 'rusalka', 'selkie', 'siren',
            'succubus', 'sylph', 'troll_hag', 'undine', 'valkyrie', 'yuki_onna'
        ]);
    });

    /**
     * No two monsters drawn alike. Every figure's three views, laid end to end, differ from every
     * other's — so no monster is another in a different coat, however near two come in kind.
     */
    it('draws every monster unlike every other', () => {
        const drawingOf = (id: string, name: string) => {
            const figure = monsterFigure(id, name)!;
            return (['front', 'side', 'back'] as const)
                .map(view => assemble(figure.race, figure.sex, figure.look, view).map(part => part.svg).join('')).join('|');
        };
        const seen = new Map<string, string>();
        const twins: string[] = [];
        MONSTER_RACES.forEach(race => {
            const drawing = drawingOf(race.id, race.name);
            const other = seen.get(drawing);
            if (other) twins.push(`${race.id} = ${other}`);
            seen.set(drawing, race.id);
        });
        expect(twins).toEqual([]);
    });

    /** The blows, the gaits and the casts the new bodies brought: each is drawn by something, and each moves. */
    it('stings, pinches, gores, pounces, pecks, spits and lashes, as the creature does', () => {
        const meleeOf = (id: string) => monsterFigure(id, id)!.look.animations.melee;
        const moves = (id: string, bone: string) => meleeOf(id).tracks.some(track => track.bone === bone);
        expect(moves('giant_scorpion', 'cape')).toBe(true);      /* the tail comes over */
        expect(moves('karkinos', 'armFront')).toBe(true);        /* the claws snap */
        expect(moves('mammoth', 'head')).toBe(true);             /* the tusks go in */
        expect(moves('sabre_tooth', 'legFront')).toBe(true);     /* the spring */
        expect(moves('terror_bird', 'head')).toBe(true);         /* the beak */
        expect(moves('olgoi_khorkhoi', 'arrow')).toBe(true);     /* the spit flies */
        expect(moves('cuero', 'cape')).toBe(true);               /* the tail whips */
        expect(meleeOf('giant_scorpion').tracks).not.toEqual(meleeOf('dire_wolf').tracks);
    });

    it('hops, slithers, scuttles, swims, flaps, lumbers and prowls, as the creature does', () => {
        const walk = (id: string) => monsterFigure(id, id)!.look.walks.side;
        const ordinary = walk('orc');
        const lift = (id: string) => Math.min(...walk(id).tracks.filter(track => track.bone === 'body').flatMap(track => track.keys.map(key => key.y ?? 0)));
        ['jiangshi', 'naga', 'giant_scorpion', 'megalodon', 'giant_vampire_bat', 'mammoth', 'sabre_tooth', 'kasa_obake']
            .forEach(id => expect(walk(id)).not.toEqual(ordinary));
        /* A hop clears the ground; a walk only bobs. */
        expect(lift('jackalope')).toBeLessThan(-3);
        expect(lift('orc')).toBeGreaterThan(-1);
        /* Scuttling legs are quicker than walking ones. */
        const legs = (id: string) => walk(id).tracks.find(track => track.bone === 'legFront')!;
        expect(legs('giant_scorpion').duration).toBeLessThan(walk('giant_scorpion').duration);
        /* A pulse and a rear are casts of their own. */
        expect(monsterFigure('giant_jellyfish', 'x')!.look.animations.cast.tracks.some(track => track.bone === 'body' && track.keys.some(key => (key.scaleX ?? 1) > 1.05))).toBe(true);
        expect(monsterFigure('zaratan', 'x')!.look.animations.cast.tracks.some(track => track.bone === 'legFront')).toBe(true);
    });

    /** Bodies nothing else has: a scorpion's tail, a crab's claws, a shark's fins, an umbrella's one leg. */
    it('draws the new bodies from every side', () => {
        ['giant_scorpion', 'heikegani', 'myrmex', 'giant_mantis', 'giant_hornet', 'omukade', 'lambton_worm', 'lou_carcolh',
            'giant_jellyfish', 'megalodon', 'namazu', 'giant_anglerfish', 'bake_kujira', 'encantado', 'cuero', 'makara',
            'kasa_obake', 'chochin_obake', 'nukekubi', 'umibozu', 'ittan_momen'].forEach(id => {
            const figure = monsterFigure(id, id)!;
            (['front', 'side', 'back'] as const).forEach(view =>
                expect(assemble(figure.race, figure.sex, figure.look, view).length).toBeGreaterThan(2));
        });
        /* The blemmyae has no head, and a face on its chest instead. */
        const blemmyae = monsterFigure('blemmyae', 'Blemmyae')!;
        expect(blemmyae.race.heads.male.front.head).toBeUndefined();
        expect(blemmyae.look.parts.front.torso).toContain('#5a1a1a');
        /* The manananggal leaves her legs behind. */
        expect(monsterFigure('manananggal', 'Manananggal')!.look.parts.front.legFront).toBeUndefined();
        /* The kitsune has nine tails. */
        expect((monsterFigure('kitsune', 'Kitsune')!.look.parts.front.cape!.match(/<g transform=/g) ?? []).length).toBe(9);
    });

    it('stands as tall as its size', () => {
        const height = (id: string) => monsterFigure(id, id)!.race.build.height;
        expect(height('goblin')).toBeLessThan(height('orc'));
        expect(height('orc')).toBeLessThan(height('troll'));
        expect(height('troll')).toBeLessThan(height('giant'));
    });

    /** Cerberus has three heads, as the hydra and the zmey do; a horse has a mane down its neck, not a lion's ruff. */
    it('draws a beast with as many heads as the legend gives it, and a horse as a horse', () => {
        const heads = (id: string) => (monsterFigure(id, id)!.look.parts.front.head!.match(/<g transform=/g) ?? []).length;
        expect(heads('cerberus')).toBe(3);
        expect(heads('zmey')).toBe(3);
        expect(heads('hell_hound')).toBe(0);

        const kelpie = monsterFigure('kelpie', 'Kelpie')!.look.parts;
        const lion = monsterFigure('nemean_lion', 'Nemean Lion')!.look.parts;
        expect(kelpie.front.hairBack).toBeUndefined();
        expect(lion.front.hairBack).toContain('<circle');
    });

    it('holds what it carries, and shoots with a bow', () => {
        expect(heldForItem(ALL_ITEMS.find(item => item.id === '71'))).toBe('bow');
        expect(heldForItem(undefined)).toBeUndefined();
        const archer = monsterFigure('orc', 'Orc', 'bow')!;
        expect(archer.look.animations.melee.tracks.some(track => track.bone === 'arrow')).toBe(true);
        const wolf = monsterFigure('dire_wolf', 'Dire Wolf')!;
        expect(wolf.look.animations.melee.tracks.some(track => track.bone === 'head')).toBe(true);
    });

    it('draws a monster as its kind and an orc of the party as one of the party', () => {
        const base = makeCharacter({ id: 'grom', name: 'Grom' });
        const orc = { ...base, race: { ...base.race, id: 'orc', name: 'Orc' } };
        expect(figureOf({ ...orc, controlType: 'monster' })!.look.id).toBe('monster-orc');
        expect(figureOf({ ...orc, controlType: 'user' })!.look.id).toBe(orc.characterClass.id);
        const skeleton = { ...base, race: { ...base.race, id: 'skeleton_warrior', name: 'Skeleton Warrior' }, controlType: 'monster' as const };
        expect(figureOf(skeleton)!.look.id).toBe('monster-skeleton_warrior');
    });

    it('renders, walking side-on, without falling over', () => {
        ['dragon', 'giant_spider', 'bellwraith', 'rat_swarm', 'kraken', 'elderwood_walker', 'lich'].forEach(id => {
            const figure = monsterFigure(id, id)!;
            const { container } = render(
                <Sprite race={figure.race} sex={figure.sex} look={figure.look} animation="travel" facing="right" width={64} />
            );
            expect(container.querySelector('svg.sprite[data-facing="right"]')).not.toBeNull();
        });
    });
});
