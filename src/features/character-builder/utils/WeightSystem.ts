/**
 * Weight and Encumbrance System
 * Handles weight-based skill penalties and load calculations
 */

import { Character, calculateCarryingCapacity, calculateTotalWeight } from '../types/Character';
import { containerCapacity } from '../../items/utils/Containers';

type ItemLike = { id: string; name: string; weight: number; category: string };

/**
 * How much they can carry: Strength, and whatever container they are wearing.
 *
 * Here rather than in `calculateCarryingCapacity`, which knows only the character: a worn
 * backpack is an item id, and what it holds is a fact about the item. Every load this file
 * works out goes through this, so the bar on the party card, the movement penalty and the
 * noise a load makes all agree.
 */
export const carryingCapacityOf = (character: Character, items: ItemLike[]): number => {
    const wornId = character.equipment?.container;
    const worn = wornId ? items.find(item => item.id === wornId) : undefined;
    return calculateCarryingCapacity(character) + containerCapacity(worn);
};

// Weight load constants
export const WEIGHT_SYSTEM = {
    LIGHT_LOAD_THRESHOLD: 0.70,  // ≤ 70% of capacity
    HEAVY_LOAD_THRESHOLD: 1.00,  // > 70% - 100% of capacity
    HEAVY_LOAD_PENALTY: -2,      // Heavy load penalty
    OVERBURDENED_PENALTY: -4,    // Overburdened penalty
} as const;

// Weight load categories
export enum WeightLoadCategory {
    LIGHT = 'light',
    HEAVY = 'heavy',
    OVERBURDENED = 'overburdened'
}

// Weight load information
export interface WeightLoadInfo {
    category: WeightLoadCategory;
    currentWeight: number;
    maxCapacity: number;
    weightPercentage: number;
    skillPenalty: number;
    description: string;
    isOverloaded: boolean;
}

/**
 * Calculate character's current weight load information
 */
export const calculateWeightLoad = (
    character: Character,
    items: Array<{ id: string; name: string; weight: number; category: string }>
): WeightLoadInfo => {
    const currentWeight = calculateTotalWeight(character, items);
    const maxCapacity = carryingCapacityOf(character, items);
    const weightPercentage = maxCapacity > 0 ? currentWeight / maxCapacity : 0;

    let category: WeightLoadCategory;
    let skillPenalty: number;
    let description: string;

    if (weightPercentage <= WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD) {
        category = WeightLoadCategory.LIGHT;
        skillPenalty = 0;
        description = 'Light Load - No penalties';
    } else if (weightPercentage <= WEIGHT_SYSTEM.HEAVY_LOAD_THRESHOLD) {
        category = WeightLoadCategory.HEAVY;
        skillPenalty = WEIGHT_SYSTEM.HEAVY_LOAD_PENALTY;
        description = 'Heavy Load - Skill checks at -2';
    } else {
        category = WeightLoadCategory.OVERBURDENED;
        skillPenalty = WEIGHT_SYSTEM.OVERBURDENED_PENALTY;
        description = 'Overburdened - Skill checks at -4';
    }

    return {
        category,
        currentWeight,
        maxCapacity,
        weightPercentage,
        skillPenalty,
        description,
        isOverloaded: weightPercentage > WEIGHT_SYSTEM.HEAVY_LOAD_THRESHOLD
    };
};

/**
 * Get weight-based skill penalty for a character
 */
export const getWeightSkillPenalty = (
    character: Character,
    items: Array<{ id: string; name: string; weight: number; category: string }>
): number => {
    const weightInfo = calculateWeightLoad(character, items);
    return weightInfo.skillPenalty;
};

/**
 * Get weight load category description with icon
 */
export const getWeightLoadDisplay = (category: WeightLoadCategory): { icon: string; text: string; cssClass: string } => {
    switch (category) {
        case WeightLoadCategory.LIGHT:
            return {
                icon: '🟢',
                text: 'Light Load',
                cssClass: 'weight-light'
            };
        case WeightLoadCategory.HEAVY:
            return {
                icon: '🟡',
                text: 'Heavy Load',
                cssClass: 'weight-heavy'
            };
        case WeightLoadCategory.OVERBURDENED:
            return {
                icon: '🔴',
                text: 'Overburdened',
                cssClass: 'weight-overburdened'
            };
        default:
            return {
                icon: '⚪',
                text: 'Unknown',
                cssClass: 'weight-unknown'
            };
    }
};

/**
 * Check if a character would be able to pick up additional weight
 */
export const canCarryAdditionalWeight = (
    character: Character,
    items: Array<{ id: string; name: string; weight: number; category: string }>,
    additionalWeight: number
): { canCarry: boolean; newCategory: WeightLoadCategory; newPenalty: number } => {
    const currentWeight = calculateTotalWeight(character, items);
    const maxCapacity = carryingCapacityOf(character, items);
    const newWeight = currentWeight + additionalWeight;
    const newPercentage = maxCapacity > 0 ? newWeight / maxCapacity : 0;

    let newCategory: WeightLoadCategory;
    let newPenalty: number;

    if (newPercentage <= WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD) {
        newCategory = WeightLoadCategory.LIGHT;
        newPenalty = 0;
    } else if (newPercentage <= WEIGHT_SYSTEM.HEAVY_LOAD_THRESHOLD) {
        newCategory = WeightLoadCategory.HEAVY;
        newPenalty = WEIGHT_SYSTEM.HEAVY_LOAD_PENALTY;
    } else {
        newCategory = WeightLoadCategory.OVERBURDENED;
        newPenalty = WEIGHT_SYSTEM.OVERBURDENED_PENALTY;
    }

    return {
        canCarry: true, // Characters can always carry items, just with penalties
        newCategory,
        newPenalty
    };
};

/**
 * Calculate weight distribution recommendations
 */
export const getWeightRecommendations = (
    character: Character,
    items: Array<{ id: string; name: string; weight: number; category: string }>
): {
    lightLoadLimit: number;
    heavyLoadLimit: number;
    currentWeight: number;
    weightToReduce: number;
    suggestedReduction: string;
} => {
    const maxCapacity = carryingCapacityOf(character, items);
    const currentWeight = calculateTotalWeight(character, items);
    const lightLoadLimit = Math.floor(maxCapacity * WEIGHT_SYSTEM.LIGHT_LOAD_THRESHOLD);
    const heavyLoadLimit = maxCapacity;

    let weightToReduce = 0;
    let suggestedReduction = '';

    if (currentWeight > heavyLoadLimit) {
        weightToReduce = currentWeight - heavyLoadLimit;
        suggestedReduction = 'Drop items to avoid being overburdened';
    } else if (currentWeight > lightLoadLimit) {
        weightToReduce = currentWeight - lightLoadLimit;
        suggestedReduction = 'Drop items to avoid heavy load penalties';
    } else {
        suggestedReduction = 'Weight is optimal';
    }

    return {
        lightLoadLimit,
        heavyLoadLimit,
        currentWeight,
        weightToReduce,
        suggestedReduction
    };
};
