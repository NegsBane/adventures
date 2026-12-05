/**
 * What a weapon icon is drawn from.
 *
 * Lifted out of `utils/WeaponIconGenerator.ts` when the table moved to `data/`:
 * the generator needs it to draw and the data modules need it to declare, and a type in
 * the middle is the only arrangement of those that is not a cycle.
 */
export interface WeaponIconConfig {
    name: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    iconType: 'sword' | 'dagger' | 'axe' | 'bow' | 'staff' | 'mace' | 'spear' | 'shield' | 'exotic' | 'magical';
    specialFeatures?: string[];
}
