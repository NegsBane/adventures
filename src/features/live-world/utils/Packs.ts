/**
 * How many of a monster come at once.
 *
 * Goblins never walk alone, and there is one Tiamat. What a creature is decides it: the kinds
 * that legend knows by the dozen come in numbers, and the ones it tells of by name — the Minotaur,
 * the Lambton Worm, Grandfather Oak — come once.
 */

import { Character, Race } from '../../character-builder/types/Character';
import { buildMonster } from '../../game-map/utils/Spawning';
import { MapEntity } from '../../world/types/World';
import { Rng } from '../../../shared/utils/Rng';

type Range = [least: number, most: number];

/** The kinds that come in a number of their own. */
const KINDS: Record<string, Range> = {
    /* The dead, who rise together — and their captains, who do not. */
    zombie: [3, 5], skeleton_warrior: [2, 4], skeleton_archer: [2, 3], ghoul: [2, 4], frozen_dead: [2, 4],
    crawling_hand: [3, 5], spartoi: [3, 5], sluagh: [1, 1], jiangshi: [1, 3], fext: [1, 1], vampire_thrall: [2, 3],
    /* Folk with a chief and a camp. */
    goblin: [3, 5], kobold: [3, 5], goblin_sapper: [2, 3], kobold_shaman: [1, 2], redcap: [2, 3], kallikantzaros: [3, 5],
    orc: [2, 4], orc_archer: [2, 3], hobgoblin: [2, 4], cynocephalus: [2, 4], reedscale: [2, 4], mudfolk: [2, 4],
    berserker: [1, 3], amazon: [2, 4], blemmyae: [2, 4], bandit_captain: [1, 1], tempestarius: [1, 1],
    /* What hunts in packs, and what nests. */
    dire_wolf: [2, 4], giant_rat: [3, 5], giant_hornet: [3, 5], giant_spider: [1, 3], giant_leech: [2, 4], boar: [1, 3],
    myrmex: [3, 5], leucrotta: [2, 3], stymphalian_bird: [3, 5], giant_vampire_bat: [2, 4], giant_stag_beetle: [1, 3],
    giant_porcupine: [1, 2], terror_bird: [1, 2], frost_whelp: [2, 3], wolpertinger: [2, 4], jackalope: [2, 4], al_miraj: [1, 2],
    stitchwing: [3, 5], harpy: [2, 4], satyr: [2, 3], centaur: [2, 3], cobwright: [1, 2], cockatrice: [1, 2],
    /* Small spirits and demons, and those that go about in company. */
    imp: [3, 5], chort: [2, 3], hell_hound: [2, 3], will_o_wisp: [2, 4], bog_sprite: [3, 5], mandrake: [2, 4], shadow: [2, 3],
    boggart: [1, 3], knocker: [2, 4], sylph: [1, 3], muckling: [3, 5], salamander: [2, 3], jack_frost: [1, 3], valkyrie: [1, 3],
    spriggan: [1, 2], tengu: [1, 3], puca: [1, 1], ittan_momen: [2, 3], chochin_obake: [2, 4], kasa_obake: [2, 3],
    /* From the water. */
    sailfin: [2, 4], merrow: [1, 3], grindylow: [3, 5], kappa: [1, 3], nix: [1, 3], blue_man: [2, 4], heikegani: [2, 4],
    giant_jellyfish: [2, 3], giant_anglerfish: [1, 2], adaro: [2, 4], siren: [2, 3], rusalka: [1, 2],
    /* Giants keep small company. */
    troll: [1, 2], ogre: [1, 2],
    gargoyle: [1, 3], hollow_armor: [1, 3], scarecrow: [1, 3], dragonet: [1, 2]
};

export const packRange = (race: Pick<Race, 'id' | 'category' | 'size'>): Range =>
    KINDS[race.id] ?? (race.category === 'Soldiers' ? [2, 4] : [1, 1]);

/** A named creature — a boss, "Name, Epithet" — is itself, whatever its kind does. */
const isNamed = (character: Character): boolean => character.name.includes(', ');

/** How much health each of a pack has, beside one that comes alone: many are more than their sum. */
const share = (count: number): number => Math.max(0.55, 1 - 0.12 * (count - 1));

export interface Pack {
    /** How many there are, the first included. */
    count: number;
    others: Character[];
}

/**
 * The rest of a pack, for one that has just been put somewhere. The first of them loses the
 * health that its fellows make up for.
 */
export const packFor = (first: Character, rng: Rng, room = 40): Pack => {
    if (!first.race || isNamed(first)) return { count: 1, others: [] };
    const [least, most] = packRange(first.race);
    const count = Math.max(1, Math.min(rng.derive('count').int(least, most), room));
    if (count === 1) return { count, others: [] };

    const others = Array.from({ length: count - 1 }, (_, index) =>
        buildMonster(rng.derive(`fellow:${index}`), first.level, first.race));
    [first, ...others].forEach(one => {
        one.maxHealth = Math.max(1, Math.round(one.maxHealth * share(count)));
        one.currentHealth = Math.min(one.currentHealth, one.maxHealth);
    });
    return { count, others };
};

/** The pack's members on the map, with the first, on whose cell they all come. */
export const packEntities = (first: MapEntity, pack: Pack): MapEntity[] => [
    { ...first, pack: pack.count },
    ...pack.others.map((one): MapEntity => ({
        id: `entity_${one.id}`,
        characterId: one.id,
        position: first.position,
        roomInstanceId: first.roomInstanceId,
        faction: 'hostile',
        pack: pack.count
    }))
];

/** What a kill is worth when it was one of several, so a camp of goblins is not five times a goblin. */
export const packWorth = (count: number | undefined): number => (count && count > 1 ? count ** -0.6 : 1);
