/**
 * Food Icon Generator
 * Generates unique 30x30px SVG icons for food based on their names and categories
 *
 * The table of two hundred and fifty foods lives in `items/data/food/`; what is left here
 * is the drawing, which is the part worth reading.
 */

import { FoodIconConfig } from '../types/FoodIcon';
import { registerStaples } from '../data/food/Staples';
import { registerProduce } from '../data/food/Produce';
import { registerPrepared } from '../data/food/Prepared';
import { registerKitchen } from '../data/food/Kitchen';

export class FoodIconGenerator {
    private static foodConfigs: Map<string, FoodIconConfig> = new Map();

    static initializeFoodConfigs(): void {
        registerStaples(this.foodConfigs);
        registerProduce(this.foodConfigs);
        registerPrepared(this.foodConfigs);
        registerKitchen(this.foodConfigs);
    }


    static generateFoodSVG(foodName: string): string {
        const config = this.foodConfigs.get(foodName);
        if (!config) {
            return this.generateDefaultFoodSVG(foodName);
        }

        switch (config.iconType) {
            case 'bread':
                return this.generateBreadSVG(config);
            case 'meat':
                return this.generateMeatSVG(config);
            case 'fish':
                return this.generateFishSVG(config);
            case 'dairy':
                return this.generateDairySVG(config);
            case 'vegetable':
                return this.generateVegetableSVG(config);
            case 'fruit':
                return this.generateFruitSVG(config);
            case 'soup':
                return this.generateSoupSVG(config);
            case 'drink':
                return this.generateDrinkSVG(config);
            case 'sweet':
                return this.generateSweetSVG(config);
            case 'travel-food':
                return this.generateTravelFoodSVG(config);
            default:
                return this.generateDefaultFoodSVG(foodName);
        }
    }

    private static generateBreadSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('flat')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Flatbread -->
        <ellipse cx="15" cy="15" rx="12" ry="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Texture -->
        <ellipse cx="15" cy="15" rx="10" ry="6" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.6"/>
        <ellipse cx="15" cy="15" rx="7" ry="4" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.4"/>
        ${specialFeatures.includes('textured') ? `
          <!-- Seeds or texture marks -->
          <circle cx="12" cy="12" r="0.5" fill="${accentColor}"/>
          <circle cx="18" cy="13" r="0.5" fill="${accentColor}"/>
          <circle cx="15" cy="17" r="0.5" fill="${accentColor}"/>
          <circle cx="11" cy="18" r="0.5" fill="${accentColor}"/>
          <circle cx="19" cy="16" r="0.5" fill="${accentColor}"/>
        ` : ''}
      </svg>`;
        }

        if (specialFeatures.includes('round')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Round bread loaf -->
        <circle cx="15" cy="15" r="10" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Cross scoring -->
        <line x1="8" y1="15" x2="22" y2="15" stroke="${accentColor}" stroke-width="1"/>
        <line x1="15" y1="8" x2="15" y2="22" stroke="${accentColor}" stroke-width="1"/>
        <!-- Crust texture -->
        <circle cx="15" cy="15" r="8" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.6"/>
      </svg>`;
        }

        if (specialFeatures.includes('sweet') || specialFeatures.includes('glazed')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Sweet bun -->
        <ellipse cx="15" cy="16" rx="8" ry="6" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Glaze -->
        <ellipse cx="15" cy="14" rx="6" ry="4" fill="${accentColor}" opacity="0.7"/>
        <!-- Highlight -->
        <ellipse cx="13" cy="12" rx="2" ry="1" fill="#FFFFFF" opacity="0.8"/>
      </svg>`;
        }

        // Default bread loaf
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Bread loaf -->
      <ellipse cx="15" cy="16" rx="10" ry="6" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Top crust -->
      <ellipse cx="15" cy="12" rx="8" ry="4" fill="${accentColor}" opacity="0.8"/>
      <!-- Scoring marks -->
      <path d="M8 14 Q10 12 12 14 Q14 12 16 14 Q18 12 20 14 Q22 12 22 14" 
            stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
    </svg>`;
    }

    private static generateMeatSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('strips') || specialFeatures.includes('striped')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Bacon strips -->
        <rect x="6" y="8" width="18" height="3" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="6" y="13" width="18" height="3" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="6" y="18" width="18" height="3" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Fat marbling -->
        <rect x="8" y="8.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="14" y="8.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="20" y="8.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="10" y="13.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="16" y="13.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="12" y="18.5" width="2" height="2" fill="${accentColor}"/>
        <rect x="18" y="18.5" width="2" height="2" fill="${accentColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('roasted') || specialFeatures.includes('golden')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Roasted meat -->
        <ellipse cx="15" cy="15" rx="9" ry="7" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Golden crust -->
        <ellipse cx="15" cy="13" rx="7" ry="5" fill="${accentColor}" opacity="0.8"/>
        <!-- Grill marks -->
        <line x1="10" y1="12" x2="20" y2="12" stroke="${secondaryColor}" stroke-width="1"/>
        <line x1="10" y1="16" x2="20" y2="16" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Shine -->
        <ellipse cx="13" cy="11" rx="2" ry="1" fill="#FFFFFF" opacity="0.6"/>
      </svg>`;
        }

        if (specialFeatures.includes('pastry') || specialFeatures.includes('filled')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Meat pie -->
        <ellipse cx="15" cy="16" rx="10" ry="6" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Pie top -->
        <ellipse cx="15" cy="14" rx="8" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Vent holes -->
        <circle cx="12" cy="14" r="0.5" fill="${secondaryColor}"/>
        <circle cx="15" cy="14" r="0.5" fill="${secondaryColor}"/>
        <circle cx="18" cy="14" r="0.5" fill="${secondaryColor}"/>
        <!-- Crimped edge -->
        <ellipse cx="15" cy="18" rx="8" ry="2" fill="none" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        // Default meat chunk
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Meat chunk -->
      <path d="M8 12 Q12 8 18 10 Q24 12 22 18 Q20 24 14 22 Q8 20 8 12 Z" 
            fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Texture -->
      <path d="M10 14 Q14 12 16 16 Q18 14 20 16" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
      <path d="M10 18 Q12 16 14 18 Q16 16 18 18" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
    </svg>`;
    }

    private static generateFishSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Fish body -->
      <ellipse cx="15" cy="15" rx="8" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Fish head -->
      <ellipse cx="10" cy="15" rx="3" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Tail -->
      <path d="M23 15 L26 12 L28 15 L26 18 Z" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Eye -->
      <circle cx="9" cy="14" r="1" fill="${accentColor}"/>
      <circle cx="9" cy="14" r="0.5" fill="#000"/>
      <!-- Fins -->
      <path d="M15 11 L17 8 L19 11" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
      <path d="M15 19 L17 22 L19 19" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
      ${specialFeatures.includes('scales') ? `
        <!-- Scale pattern -->
        <path d="M12 13 Q14 12 16 13 Q18 12 20 13" stroke="${accentColor}" stroke-width="0.3" fill="none"/>
        <path d="M12 15 Q14 14 16 15 Q18 14 20 15" stroke="${accentColor}" stroke-width="0.3" fill="none"/>
        <path d="M12 17 Q14 16 16 17 Q18 16 20 17" stroke="${accentColor}" stroke-width="0.3" fill="none"/>
      ` : ''}
    </svg>`;
    }

    private static generateDairySVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('oval')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Egg -->
        <ellipse cx="15" cy="16" rx="6" ry="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Highlight -->
        <ellipse cx="13" cy="12" rx="2" ry="3" fill="${accentColor}" opacity="0.6"/>
      </svg>`;
        }

        if (specialFeatures.includes('wheel')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Cheese wheel -->
        <ellipse cx="15" cy="18" rx="10" ry="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
        <rect x="5" y="10" width="20" height="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <ellipse cx="15" cy="10" rx="10" ry="3" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Texture lines -->
        <line x1="8" y1="14" x2="22" y2="14" stroke="${secondaryColor}" stroke-width="0.5"/>
        <line x1="8" y1="16" x2="22" y2="16" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        // Default dairy (butter/soft cheese)
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Dairy block -->
      <rect x="8" y="12" width="14" height="8" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Texture -->
      <rect x="10" y="14" width="10" height="4" rx="1" fill="${accentColor}" opacity="0.6"/>
      <!-- Highlight -->
      <rect x="10" y="14" width="4" height="2" rx="0.5" fill="#FFFFFF" opacity="0.5"/>
    </svg>`;
    }

    private static generateVegetableSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('tapered')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Carrot -->
        <path d="M15 6 Q16 8 17 12 Q16 20 15 24 Q14 20 13 12 Q14 8 15 6 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Carrot top -->
        <path d="M13 6 L11 2 M15 6 L15 2 M17 6 L19 2" stroke="${accentColor}" stroke-width="1"/>
        <!-- Lines -->
        <line x1="15" y1="8" x2="15" y2="22" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('layered')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Onion/Cabbage -->
        <circle cx="15" cy="15" r="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Layers -->
        <circle cx="15" cy="15" r="6" fill="none" stroke="${accentColor}" stroke-width="0.5"/>
        <circle cx="15" cy="15" r="4" fill="none" stroke="${accentColor}" stroke-width="0.5"/>
        <circle cx="15" cy="15" r="2" fill="none" stroke="${accentColor}" stroke-width="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('cap')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Mushroom -->
        <ellipse cx="15" cy="12" rx="8" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <rect x="13" y="12" width="4" height="10" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Spots -->
        <circle cx="12" cy="11" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="12" r="0.5" fill="${accentColor}"/>
        <circle cx="15" cy="9" r="0.5" fill="${accentColor}"/>
      </svg>`;
        }

        // Default round vegetable
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Round vegetable -->
      <circle cx="15" cy="15" r="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Texture -->
      <circle cx="15" cy="15" r="6" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.6"/>
      <circle cx="15" cy="15" r="4" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.4"/>
    </svg>`;
    }

    private static generateFruitSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('cluster')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Grape cluster -->
        <circle cx="13" cy="10" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="17" cy="10" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="11" cy="13" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="15" cy="13" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="19" cy="13" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="13" cy="16" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="17" cy="16" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="15" cy="19" r="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Stem -->
        <line x1="15" y1="8" x2="15" y2="4" stroke="${accentColor}" stroke-width="1"/>
      </svg>`;
        }

        if (specialFeatures.includes('teardrop')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Pear -->
        <path d="M15 6 Q12 8 12 12 Q10 16 12 20 Q14 22 15 22 Q16 22 18 20 Q20 16 18 12 Q18 8 15 6 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Stem -->
        <line x1="15" y1="6" x2="15" y2="4" stroke="${accentColor}" stroke-width="1"/>
        <!-- Highlight -->
        <ellipse cx="13" cy="10" rx="2" ry="3" fill="${accentColor}" opacity="0.6"/>
      </svg>`;
        }

        // Default round fruit
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Round fruit -->
      <circle cx="15" cy="15" r="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Stem -->
      <line x1="15" y1="7" x2="15" y2="4" stroke="${accentColor}" stroke-width="1"/>
      <!-- Leaf -->
      <ellipse cx="17" cy="6" rx="2" ry="1" fill="${accentColor}"/>
      <!-- Highlight -->
      <ellipse cx="12" cy="12" rx="2" ry="3" fill="#FFFFFF" opacity="0.6"/>
    </svg>`;
    }

    private static generateSoupSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Bowl -->
      <ellipse cx="15" cy="20" rx="10" ry="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <path d="M5 20 Q5 12 15 12 Q25 12 25 20 L25 17 Q25 15 15 15 Q5 15 5 17 Z" 
            fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Contents -->
      <ellipse cx="15" cy="17" rx="8" ry="2" fill="${accentColor}" opacity="0.8"/>
      ${specialFeatures.includes('grains') ? `
        <!-- Grain texture -->
        <circle cx="12" cy="17" r="0.5" fill="${secondaryColor}"/>
        <circle cx="15" cy="16" r="0.5" fill="${secondaryColor}"/>
        <circle cx="18" cy="17" r="0.5" fill="${secondaryColor}"/>
        <circle cx="14" cy="18" r="0.5" fill="${secondaryColor}"/>
        <circle cx="17" cy="18" r="0.5" fill="${secondaryColor}"/>
      ` : ''}
      <!-- Steam -->
      <path d="M12 12 Q11 8 12 6" stroke="${accentColor}" stroke-width="0.5" fill="none" opacity="0.6"/>
      <path d="M15 12 Q14 8 15 6" stroke="${accentColor}" stroke-width="0.5" fill="none" opacity="0.6"/>
      <path d="M18 12 Q17 8 18 6" stroke="${accentColor}" stroke-width="0.5" fill="none" opacity="0.6"/>
    </svg>`;
    }

    private static generateDrinkSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Mug/Cup -->
      <rect x="8" y="12" width="12" height="12" rx="1" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
      <!-- Liquid -->
      <rect x="9" y="13" width="10" height="8" rx="0.5" fill="${primaryColor}"/>
      <!-- Handle -->
      <path d="M20 16 Q24 16 24 20 Q24 22 20 22" stroke="#333" stroke-width="1" fill="none"/>
      ${specialFeatures.includes('foamy') ? `
        <!-- Foam -->
        <ellipse cx="14" cy="13" rx="5" ry="1" fill="${accentColor}"/>
      ` : ''}
      ${specialFeatures.includes('clear') ? `
        <!-- Transparency effect -->
        <rect x="9" y="13" width="10" height="8" rx="0.5" fill="${primaryColor}" opacity="0.7"/>
      ` : ''}
      <!-- Shine -->
      <rect x="10" y="14" width="2" height="4" rx="1" fill="#FFFFFF" opacity="0.4"/>
    </svg>`;
    }

    private static generateSweetSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Sweet pastry -->
      <ellipse cx="15" cy="16" rx="8" ry="6" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Icing -->
      <ellipse cx="15" cy="14" rx="6" ry="4" fill="${accentColor}" opacity="0.8"/>
      <!-- Decorative swirls -->
      <path d="M12 14 Q15 12 18 14" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
      <path d="M11 16 Q15 14 19 16" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
    </svg>`;
    }

    private static generateTravelFoodSVG(config: FoodIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('hard') || specialFeatures.includes('square')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Hardtack -->
        <rect x="8" y="8" width="14" height="14" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Holes -->
        <circle cx="12" cy="12" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="12" r="1" fill="${accentColor}"/>
        <circle cx="12" cy="18" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="18" r="1" fill="${accentColor}"/>
        <circle cx="15" cy="15" r="1" fill="${accentColor}"/>
        <!-- Texture -->
        <rect x="9" y="9" width="12" height="12" rx="0.5" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('dried') || specialFeatures.includes('strips')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Jerky strips -->
        <rect x="6" y="8" width="18" height="2" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="6" y="12" width="16" height="2" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="6" y="16" width="17" height="2" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="6" y="20" width="15" height="2" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Texture -->
        <line x1="8" y1="9" x2="22" y2="9" stroke="${accentColor}" stroke-width="0.3"/>
        <line x1="8" y1="13" x2="20" y2="13" stroke="${accentColor}" stroke-width="0.3"/>
        <line x1="8" y1="17" x2="21" y2="17" stroke="${accentColor}" stroke-width="0.3"/>
        <line x1="8" y1="21" x2="19" y2="21" stroke="${accentColor}" stroke-width="0.3"/>
      </svg>`;
        }

        // Default preserved food
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Preserved food package -->
      <rect x="8" y="10" width="14" height="10" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Wrapping -->
      <line x1="8" y1="14" x2="22" y2="14" stroke="${accentColor}" stroke-width="1"/>
      <line x1="8" y1="16" x2="22" y2="16" stroke="${accentColor}" stroke-width="1"/>
      <!-- Texture -->
      <rect x="10" y="12" width="10" height="6" rx="1" fill="${accentColor}" opacity="0.6"/>
    </svg>`;
    }

    private static generateDefaultFoodSVG(foodName: string): string {
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Generic food -->
      <rect x="8" y="8" width="14" height="14" rx="2" fill="#DEB887" stroke="#8B4513" stroke-width="1"/>
      <circle cx="15" cy="15" r="3" fill="#F4A460" stroke="#333" stroke-width="0.5"/>
      <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">${foodName.charAt(0)}</text>
    </svg>`;
    }

    static convertSVGToBase64(svgString: string): string {
        try {
            // Standard base64 encoding for SVG
            return `data:image/svg+xml;base64,${btoa(svgString)}`;
        } catch (error) {
            // Fallback: URL encoding for problematic characters
            console.warn('Base64 encoding failed for food icon, using URL encoding:', error);
            const encodedSVG = encodeURIComponent(svgString);
            return `data:image/svg+xml;charset=utf-8,${encodedSVG}`;
        }
    }

    static generateAllFoodIcons(): Map<string, string> {
        this.initializeFoodConfigs();
        const iconMap = new Map<string, string>();

        for (const [foodName] of this.foodConfigs) {
            const svgString = this.generateFoodSVG(foodName);
            const base64Image = this.convertSVGToBase64(svgString);
            iconMap.set(foodName, base64Image);
        }

        return iconMap;
    }
}
