/**
 * What a armor icon is drawn from.
 *
 * Lifted out of `utils/ArmorIconGenerator.ts` when the table moved to `data/`:
 * the generator needs it to draw and the data modules need it to declare, and a type in
 * the middle is the only arrangement of those that is not a cycle.
 */
export interface ArmorIconConfig {
    name: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    iconType: 'shield' | 'helmet' | 'body-armor' | 'limb-armor' | 'full-suit';
    specialFeatures?: string[];
}
