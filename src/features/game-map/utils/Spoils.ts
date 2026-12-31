/**
 * What a kill brings: loot, whatever coin the creature carried, and experience.
 *
 * In one place because two kinds of fight end the same way — with turns on the flat map
 * (`usePlaySession.attackAt`) and live in three dimensions (`features/live-world`).
 */

import { Character } from '../../character-builder/types/Character';
import { awardExperience, calculateMonsterExperienceReward } from '../../character-builder/utils/ExperienceSystem';
import { addToInventory } from '../../character-builder/utils/EquipmentManager';
import { Item, formatPrice } from '../../items/types/Item';
import { fromCopper } from '../../trade/utils/Pricing';
import { partitionCoin } from '../../items/utils/Coin';
import { createRng } from '../../../shared/utils/Rng';
import { unlisted } from '../../items/utils/Tiers';
import { rollBossPrize, rollMonsterCoin, rollMonsterDrops } from './Loot';
import { Gain, gainsOf } from './Gains';
import { isGreat, mightOf, NAMED_WORTH } from './Might';

/** Experience a kill is worth before levels are compared — see `calculateMonsterExperienceReward`. */
export const COMBAT_EXPERIENCE_BASE = 100;

/**
 * What of a kill's experience the rest of the party learns. All of it used to go to whoever struck
 * last, which is chance: after seventy days the leader was at 726 and the two beside them at 108
 * and 199, having stood in every one of those fights.
 */
export const LEARNED_BESIDE = 0.5;

export interface Spoils {
    /** Whoever struck the blow, with the spoils in their pack. */
    victor: Character;
    /** The others of the party, who have learned from it too. The same people, changed. */
    beside: Character[];
    copper: number;
    /** Whether anything went into the pack. */
    packed: boolean;
    lines: string[];
    /** The things and the coin, for the words that rise over the fallen (`Gains.ts`). */
    gains: Gain[];
    /** Those of the things that no catalogue knows yet, to be added to it (`Tiers.unlisted`). */
    made: Item[];
}

export const spoilsOf = (options: {
    seed: number;
    /** The fallen one's own key, so the same kill always yields the same drop (ADR-005). */
    key: string;
    fallen: Character;
    victor: Character;
    /** Who else of the party was in the fight, also whoever lies on the ground. */
    beside?: Character[];
    items: Item[];
    /** The part of its experience this one was worth: less when it was one of a pack. */
    worth?: number;
}): Spoils => {
    const { seed, key, fallen, items } = options;
    /* A captain or a boss is "Name, Rank"; everything else goes by its kind (`Bosses.ts`). */
    const named = fallen.name.includes(', ');
    const might = mightOf(fallen.race) * (named ? NAMED_WORTH : 1);
    const lines: string[] = [];
    let copper = 0;

    /*
     * One variable carried through loot and experience alike. There were two: the loot went onto
     * a copy (`addToInventory` returns a new character) that was saved, and the experience went
     * onto the original, which was saved afterwards and over it — so every item a monster ever
     * dropped was logged and then lost.
     */
    let victor = options.victor;

    const drops = rollMonsterDrops({
        rng: createRng(seed).derive(`drops:${key}`),
        catalog: items,
        monsterLevel: fallen.level,
        category: fallen.race?.category,
        certain: named || isGreat(fallen.race)
    });
    const prize = fallen.dungeonBoss ? rollBossPrize({ rng: createRng(seed).derive(`prize:${key}`), catalog: items, level: fallen.level }) : null;
    if (prize) drops.unshift(prize);
    /* Coin to the purse, everything else to the pack. See `items/utils/Coin.ts`. */
    const loot = partitionCoin(drops);
    loot.goods.forEach(drop => { victor = addToInventory(victor, drop.id, 1); });
    copper += loot.copper;
    if (drops.length > 0) {
        lines.push(`Looted: ${drops.map(d => d.name).join(', ')}.`
            + (loot.copper > 0 ? ' The coin goes in the purse.' : ''));
    }

    /*
     * And whatever it was carrying, which depends on what it was. A rat has no pockets; a goblin
     * has both pockets and a reason. The rule is in `rollMonsterCoin`.
     */
    const coin = Math.round(might * rollMonsterCoin({
        rng: createRng(seed).derive(`coin:${key}`),
        category: fallen.race?.category,
        monsterLevel: fallen.level
    }));
    if (coin > 0) {
        copper += coin;
        lines.push(`${fallen.name} was carrying ${formatPrice(fromCopper(coin))}.`);
    }

    const reward = Math.max(1, Math.round(
        calculateMonsterExperienceReward(victor.level, fallen.level, COMBAT_EXPERIENCE_BASE)
        * might * (options.worth ?? 1)));
    const beside = (options.beside ?? []).filter(one => one.id !== victor.id);
    const theirs = Math.max(1, Math.round(reward * LEARNED_BESIDE));
    lines.push(`${victor.name} gains ${reward} XP${beside.length > 0 ? `, and the others ${theirs}` : ''}.`);
    [victor, ...beside].forEach(one => {
        const levelUp = awardExperience(one, one === victor ? reward : theirs);
        if (levelUp.levelsGained > 0) lines.push(`${one.name} reaches level ${levelUp.newLevel}!`);
    });

    return { victor, beside, copper, packed: loot.goods.length > 0, lines, gains: gainsOf(loot.goods, copper), made: unlisted(items, loot.goods) };
};
