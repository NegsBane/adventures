/**
 * Which model of the engine a piece of armor has: one of its own, by its name (`People/ScaleMailM`, `People/Morion`).
 *
 * The outfits of the flat drawings (`sprites/data/Outfits.ts`) still give the colors. For the shape there were four suits for
 * all of forty, and a helmet was chosen by luck: a sallet was a cap on one head and a crested helm on another.
 */

import { Item } from '../../items/types/Item';
import { Json } from '../types';
import { modelNamed } from './ArmsModels';

/** Models that are this very thing under a name of the engine's own; the number is the version of it. */
const MADE_ALREADY: Record<string, string> = {
    HideArmor: 'Furs_1', Brigandine: 'Armor_4', PlateMail: 'Armor_1',
    Cap: 'Cap_1', Skullcap: 'SkullCap_1', KettleHat: 'KettleHat_1', NasalHelm: 'Helmet_2', Spangenhelm: 'Helmet_1', Sallet: 'Sallet_2',
    Bascinet: 'Sallet_4', Barbute: 'Sallet_1', GreatHelm: 'GreatHelm_2', BarrelHelm: 'GreatHelm_1', Hounskull: 'GreatHelm_3',
    BandanaMaskScarf: 'Scarf_1', CircletOfTheAdept: 'Circlet_1', WizardsHat: 'WizardHat_1', MonksHeadband: 'Headband_1', LeafCrown: 'LeafCrown_1',
    Bracers: 'Bracers_1', Vambraces: 'Bracers_3', Gauntlets: 'Gauntlets_1', FurLinedGlovesBoots: 'FurLinedGloves',
    Greaves: 'Greaves_1', Cuisses: 'Cuisses_1', Poleyns: 'Poleyns_1', Sabatons: 'Sabatons_1', SilkSlippers: 'Slippers_1', TravelersCloakHood: 'TravelersCloak'
};

export const armorModelOf = (item: Item | undefined): string | undefined => {
    const name = item && modelNamed(item.name);
    return name && (MADE_ALREADY[name] ?? name);
};

/** Of what is worn on the hands, what leaves them bare: it lies around the arm, and gloves could go with it. */
const AROUND_THE_ARM = /bracer|vambrace|rerebrace|couter/i;

/** What somebody wears, in the engine's words (`FolkLook::Wears`). Nothing worn: nothing said. */
export const wearsOf = (worn: { [slot in 'chest' | 'head' | 'hands' | 'legs' | 'feet' | 'back']?: Item }): Json | undefined => {
    const { hands, ...others } = worn;
    const said = Object.entries({ ...others, [hands && AROUND_THE_ARM.test(hands.name) ? 'arms' : 'hands']: hands })
        .flatMap(([slot, item]): Array<[string, string]> => { const model = armorModelOf(item); return model ? [[slot, model]] : []; });
    return said.length > 0 ? Object.fromEntries(said) : undefined;
};
