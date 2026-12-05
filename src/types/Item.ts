export interface Item {
  id: string;
  name: string;
  weight: number; // in pounds
  category: ItemCategory;
}

export type ItemCategory = 'Weapon' | 'Armor' | 'Food';

export const ITEM_CATEGORIES: ItemCategory[] = ['Weapon', 'Armor', 'Food'];
