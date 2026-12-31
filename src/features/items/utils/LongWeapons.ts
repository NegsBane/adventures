/**
 * Weapons that are only for the hand that strikes: what stands on a pole, and what is swung with both hands.
 *
 * Any weapon used to go in the off hand, and there it did nothing at all: a blow comes from the main hand.
 * Somebody with a dagger in the one and a trident in the other fought with the dagger, and wondered why
 * the trident never reached anybody.
 */

import { Item } from '../types/Item';

const LONG = /halberd|glaive|bardiche|naginata|pike\b|spear|trident|lance\b|pitchfork|polearm|poleaxe|guisarme|voulge|partisan|ranseur|scythe|\bstaff|quarterstaff|stave|great ?(sword|axe|club|hammer)|claymore|zweih|nodachi|odachi|maul\b|two-hand/i;

export const isLongWeapon = (item: Item | undefined): boolean => item?.category === 'Weapon' && LONG.test(item.name);
