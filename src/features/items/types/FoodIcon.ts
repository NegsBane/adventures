/**
 * What a food icon is drawn from.
 *
 * Lifted out of `utils/FoodIconGenerator.ts` when the table moved to `data/food/`: the
 * generator needs it to draw and the three data modules need it to declare, and a type in
 * the middle is the only arrangement of those four that is not a cycle.
 */
export interface FoodIconConfig {
    name: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    iconType: 'bread' | 'meat' | 'fish' | 'dairy' | 'vegetable' | 'fruit' | 'sweet'
        | 'soup' | 'drink' | 'travel-food';
    specialFeatures?: string[];
}
