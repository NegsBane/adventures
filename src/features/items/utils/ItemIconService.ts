/**
 * Item Icon Service
 * Provides icons for items, especially weapons, armor, and food with unique SVG icons
 */

import { WeaponIconGenerator } from './WeaponIconGenerator';
import { ArmorIconGenerator } from './ArmorIconGenerator';
import { FoodIconGenerator } from './FoodIconGenerator';
import { GeneralGearIconGenerator } from './GeneralGearIconGenerator';
import { CraftingToolsIconGenerator } from './CraftingToolsIconGenerator';
import { SurvivalGearIconGenerator } from './SurvivalGearIconGenerator';
import { MedicalSuppliesIconGenerator } from './MedicalSuppliesIconGenerator';
import { MaterialIconGenerator } from './MaterialIconGenerator';
import { MiscCategoriesIconGenerator } from './MiscCategoriesIconGenerator';
import { Item } from '../types/Item';
import { pictureFor } from './ItemPictures';

export class ItemIconService {
    private static iconCache = new Map<string, string>();
    private static initialized = false;

    /**
     * Initialize the icon service
     */
    static initialize(): void {
        if (this.initialized) return;

        WeaponIconGenerator.initializeWeaponConfigs();
        ArmorIconGenerator.initializeArmorConfigs();
        FoodIconGenerator.initializeFoodConfigs();
        GeneralGearIconGenerator.initializeGearConfigs();
        CraftingToolsIconGenerator.initializeToolConfigs();
        SurvivalGearIconGenerator.initializeSurvivalConfigs();
        MedicalSuppliesIconGenerator.initializeMedicalConfigs();
        MiscCategoriesIconGenerator.initializeCategoryConfigs();
        this.initialized = true;
    }

    /**
     * Get icon for an item
     */
    static getItemIcon(item: Item): string | undefined {
        this.initialize();

        // If item already has an image, return it
        if (item.image) {
            return item.image;
        }

        /* A drawing of its own, for what the generators below have none of (`ItemPictures.ts`). */
        const drawn = pictureFor(item.name);
        if (drawn) return drawn;

        // For weapons, generate unique SVG icons
        if (item.category === 'Weapon') {
            return this.getWeaponIcon(item.name);
        }

        // For armor, generate unique SVG icons
        if (item.category === 'Armor') {
            return this.getArmorIcon(item.name);
        }

        // For food, generate unique SVG icons
        if (item.category === 'Food') {
            return this.getFoodIcon(item.name);
        }

        // For General Gear items
        if (item.category === 'General Gear') {
            return this.getGeneralGearIcon(item.name);
        }

        // For Crafting Tools
        if (item.category === 'Crafting Tools') {
            return this.getCraftingToolIcon(item.name);
        }

        // For Survival Gear
        if (item.category === 'Survival Gear') {
            return this.getSurvivalGearIcon(item.name);
        }

        // For Medical Supplies
        if (item.category === 'Medical Supplies') {
            return this.getMedicalSupplyIcon(item.name);
        }

        // For raw materials: ore, stone, timber, hide — see `MaterialIconGenerator`
        if (item.category === 'Materials') {
            const cacheKey = `material_${item.name}`;
            if (!this.iconCache.has(cacheKey)) {
                this.iconCache.set(cacheKey, MaterialIconGenerator.convertSVGToBase64(
                    MaterialIconGenerator.generateMaterialSVG(item.name)));
            }
            return this.iconCache.get(cacheKey);
        }

        // For other categories (Exploration Tools, Intrusion Tools, Trade Goods, Social Items, Worker Tools, Currency)
        if (['Exploration Tools', 'Intrusion Tools', 'Trade Goods', 'Social Items', 'Worker Tools', 'Currency'].includes(item.category)) {
            return this.getMiscCategoryIcon(item.category, item.name);
        }

        // Fallback to category-based default icons
        return this.getCategoryIcon(item.category);
    }

    /**
     * Get weapon-specific icon
     */
    private static getWeaponIcon(weaponName: string): string {
        // Check cache first
        const cacheKey = `weapon_${weaponName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = WeaponIconGenerator.generateWeaponSVG(weaponName);
            const base64Image = WeaponIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for weapon "${weaponName}":`, error);
            return this.getCategoryIcon('Weapon');
        }
    }

    /**
     * Get armor-specific icon
     */
    private static getArmorIcon(armorName: string): string {
        // Check cache first
        const cacheKey = `armor_${armorName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = ArmorIconGenerator.generateArmorSVG(armorName);
            const base64Image = ArmorIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for armor "${armorName}":`, error);
            return this.getCategoryIcon('Armor');
        }
    }

    /**
     * Get food-specific icon
     */
    private static getFoodIcon(foodName: string): string {
        // Check cache first
        const cacheKey = `food_${foodName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = FoodIconGenerator.generateFoodSVG(foodName);
            const base64Image = FoodIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for food "${foodName}":`, error);
            return this.getCategoryIcon('Food');
        }
    }

    /**
     * Get general gear specific icon
     */
    private static getGeneralGearIcon(itemName: string): string {
        // Check cache first
        const cacheKey = `general_gear_${itemName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = GeneralGearIconGenerator.generateGearSVG(itemName);
            const base64Image = GeneralGearIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for general gear "${itemName}":`, error);
            return this.getCategoryIcon('General Gear');
        }
    }

    /**
     * Get crafting tool specific icon
     */
    private static getCraftingToolIcon(itemName: string): string {
        // Check cache first
        const cacheKey = `crafting_tool_${itemName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = CraftingToolsIconGenerator.generateToolSVG(itemName);
            const base64Image = CraftingToolsIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for crafting tool "${itemName}":`, error);
            return this.getCategoryIcon('Crafting Tools');
        }
    }

    /**
     * Get survival gear specific icon
     */
    private static getSurvivalGearIcon(itemName: string): string {
        // Check cache first
        const cacheKey = `survival_gear_${itemName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = SurvivalGearIconGenerator.generateSurvivalSVG(itemName);
            const base64Image = SurvivalGearIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for survival gear "${itemName}":`, error);
            return this.getCategoryIcon('Survival Gear');
        }
    }

    /**
     * Get medical supply specific icon
     */
    private static getMedicalSupplyIcon(itemName: string): string {
        // Check cache first
        const cacheKey = `medical_supply_${itemName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = MedicalSuppliesIconGenerator.generateMedicalSVG(itemName);
            const base64Image = MedicalSuppliesIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for medical supply "${itemName}":`, error);
            return this.getCategoryIcon('Medical Supplies');
        }
    }

    /**
     * Get miscellaneous category specific icon
     */
    private static getMiscCategoryIcon(category: string, itemName: string): string {
        // Check cache first
        const cacheKey = `misc_${category}_${itemName}`;
        if (this.iconCache.has(cacheKey)) {
            return this.iconCache.get(cacheKey)!;
        }

        try {
            const svgString = MiscCategoriesIconGenerator.generateCategoryIcon(itemName, category);
            const base64Image = MiscCategoriesIconGenerator.convertSVGToBase64(svgString);

            // Cache the result
            this.iconCache.set(cacheKey, base64Image);

            return base64Image;
        } catch (error) {
            console.warn(`Failed to generate icon for ${category} "${itemName}":`, error);
            return this.getCategoryIcon(category);
        }
    }

    /**
     * Get category-based default icon
     */
    private static getCategoryIcon(category: string): string {
        const categoryIcons = {
            'Weapon': this.generateDefaultWeaponIcon(),
            'Armor': this.generateDefaultArmorIcon(),
            'Food': this.generateDefaultFoodIcon(),
            'General Gear': this.generateDefaultGearIcon(),
            'Crafting Tools': this.generateDefaultToolIcon(),
            'Survival Gear': this.generateDefaultSurvivalIcon(),
            'Exploration Tools': this.generateDefaultExplorationIcon(),
            'Intrusion Tools': this.generateDefaultIntrusionIcon(),
            'Medical Supplies': this.generateDefaultMedicalIcon(),
            'Trade Goods': this.generateDefaultTradeIcon(),
            'Social Items': this.generateDefaultSocialIcon(),
            'Worker Tools': this.generateDefaultWorkerIcon(),
            'Currency': this.generateDefaultCurrencyIcon()
        };

        return categoryIcons[category as keyof typeof categoryIcons] || this.generateDefaultItemIcon();
    }

    /**
     * Generate default weapon icon
     */
    private static generateDefaultWeaponIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic sword -->
        <rect x="12" y="3" width="6" height="20" fill="#C0C0C0" stroke="#333" stroke-width="0.5"/>
        <rect x="8" y="22" width="14" height="2" fill="#FFD700" stroke="#333" stroke-width="0.5"/>
        <rect x="13" y="24" width="4" height="4" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
        <circle cx="15" cy="29" r="1.5" fill="#FFD700" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default armor icon
     */
    private static generateDefaultArmorIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic shield -->
        <path d="M15 2 Q25 8 25 18 Q20 28 15 28 Q10 28 5 18 Q5 8 15 2" fill="#696969" stroke="#333" stroke-width="1"/>
        <circle cx="15" cy="15" r="4" fill="#FFD700" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default food icon
     */
    private static generateDefaultFoodIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic food -->
        <rect x="8" y="8" width="14" height="14" rx="2" fill="#DEB887" stroke="#8B4513" stroke-width="1"/>
        <circle cx="15" cy="15" r="3" fill="#F4A460" stroke="#333" stroke-width="0.5"/>
        <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">F</text>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default gear icon
     */
    private static generateDefaultGearIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic gear/bag -->
        <rect x="7" y="10" width="16" height="16" rx="3" fill="#8B4513" stroke="#333" stroke-width="1"/>
        <rect x="10" y="7" width="10" height="3" rx="1" fill="#654321" stroke="#333" stroke-width="0.5"/>
        <circle cx="15" cy="18" r="2" fill="#D2B48C" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default tool icon
     */
    private static generateDefaultToolIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic hammer -->
        <rect x="13" y="15" width="4" height="12" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
        <rect x="8" y="10" width="14" height="6" rx="1" fill="#C0C0C0" stroke="#333" stroke-width="1"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default survival icon
     */
    private static generateDefaultSurvivalIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic tent -->
        <path d="M5 25 L15 5 L25 25 Z" fill="#228B22" stroke="#333" stroke-width="1"/>
        <rect x="14" y="20" width="2" height="5" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default exploration icon
     */
    private static generateDefaultExplorationIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic compass -->
        <circle cx="15" cy="15" r="12" fill="#FFD700" stroke="#333" stroke-width="1"/>
        <circle cx="15" cy="15" r="8" fill="#FFF" stroke="#333" stroke-width="0.5"/>
        <path d="M15 7 L18 15 L15 23 L12 15 Z" fill="#FF0000"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default intrusion icon
     */
    private static generateDefaultIntrusionIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic lockpick -->
        <rect x="5" y="14" width="20" height="2" fill="#C0C0C0" stroke="#333" stroke-width="0.5"/>
        <circle cx="7" cy="15" r="2" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
        <rect x="23" y="12" width="2" height="6" fill="#C0C0C0" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default medical icon
     */
    private static generateDefaultMedicalIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic medical cross -->
        <rect x="12" y="7" width="6" height="16" fill="#FF0000" stroke="#333" stroke-width="0.5"/>
        <rect x="7" y="12" width="16" height="6" fill="#FF0000" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default trade icon
     */
    private static generateDefaultTradeIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic package -->
        <rect x="6" y="8" width="18" height="14" rx="2" fill="#D2B48C" stroke="#333" stroke-width="1"/>
        <rect x="12" y="6" width="6" height="2" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
        <rect x="13" y="22" width="4" height="2" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default social icon
     */
    private static generateDefaultSocialIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic ring/jewelry -->
        <circle cx="15" cy="15" r="8" fill="none" stroke="#FFD700" stroke-width="2"/>
        <circle cx="15" cy="15" r="3" fill="#FFD700" stroke="#333" stroke-width="0.5"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default worker tool icon
     */
    private static generateDefaultWorkerIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic pickaxe -->
        <rect x="13" y="10" width="4" height="15" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
        <path d="M7 8 L23 8 L20 12 L10 12 Z" fill="#C0C0C0" stroke="#333" stroke-width="1"/>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default currency icon
     */
    private static generateDefaultCurrencyIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic coin -->
        <circle cx="15" cy="15" r="10" fill="#FFD700" stroke="#333" stroke-width="1"/>
        <circle cx="15" cy="15" r="6" fill="#FFF" stroke="#333" stroke-width="0.5"/>
        <text x="15" y="19" text-anchor="middle" font-size="12" fill="#333">$</text>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Generate default item icon
     */
    private static generateDefaultItemIcon(): string {
        const svg = `
      <svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Generic item box -->
        <rect x="5" y="5" width="20" height="20" fill="#DEB887" stroke="#333" stroke-width="1"/>
        <text x="15" y="18" text-anchor="middle" font-size="14" fill="#333">?</text>
      </svg>
    `;
        return `data:image/svg+xml;base64,${btoa(svg)}`;
    }

    /**
     * Update an item with its generated icon
     */
    static updateItemWithIcon(item: Item): Item {
        const icon = this.getItemIcon(item);
        return {
            ...item,
            image: icon
        };
    }

    /**
     * Batch update items with their icons
     */
    static updateItemsWithIcons(items: Item[]): Item[] {
        return items.map(item => this.updateItemWithIcon(item));
    }

    /**
     * Clear the icon cache
     */
    static clearCache(): void {
        this.iconCache.clear();
    }

    /**
     * Get cache statistics
     */
    static getCacheStats(): {
        size: number;
        weaponIcons: number;
        armorIcons: number;
        foodIcons: number;
        generalGearIcons: number;
        craftingToolIcons: number;
        survivalGearIcons: number;
        medicalSupplyIcons: number;
        miscCategoryIcons: number;
    } {
        const cacheKeys = Array.from(this.iconCache.keys());
        const weaponIcons = cacheKeys.filter(key => key.startsWith('weapon_')).length;
        const armorIcons = cacheKeys.filter(key => key.startsWith('armor_')).length;
        const foodIcons = cacheKeys.filter(key => key.startsWith('food_')).length;
        const generalGearIcons = cacheKeys.filter(key => key.startsWith('general_gear_')).length;
        const craftingToolIcons = cacheKeys.filter(key => key.startsWith('crafting_tool_')).length;
        const survivalGearIcons = cacheKeys.filter(key => key.startsWith('survival_gear_')).length;
        const medicalSupplyIcons = cacheKeys.filter(key => key.startsWith('medical_supply_')).length;
        const miscCategoryIcons = cacheKeys.filter(key => key.startsWith('misc_')).length;

        return {
            size: this.iconCache.size,
            weaponIcons,
            armorIcons,
            foodIcons,
            generalGearIcons,
            craftingToolIcons,
            survivalGearIcons,
            medicalSupplyIcons,
            miscCategoryIcons
        };
    }
}
