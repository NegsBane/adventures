/**
 * Armor Icon Generator
 * Generates unique 30x30px SVG icons for armor based on their names and types
 *
 * The table of a hundred pieces lives in `items/data/armour/`; what is left here is
 * the drawing.
 */

import { ArmorIconConfig } from '../types/ArmorIcon';
import { registerWorn } from '../data/armour/Worn';
import { registerPieces } from '../data/armour/Pieces';

export class ArmorIconGenerator {
    private static armorConfigs: Map<string, ArmorIconConfig> = new Map();

    static initializeArmorConfigs(): void {
        registerWorn(this.armorConfigs);
        registerPieces(this.armorConfigs);
    }


    static generateArmorSVG(armorName: string): string {
        const config = this.armorConfigs.get(armorName);
        if (!config) {
            return this.generateDefaultArmorSVG(armorName);
        }

        switch (config.iconType) {
            case 'shield':
                return this.generateShieldSVG(config);
            case 'helmet':
                return this.generateHelmetSVG(config);
            case 'body-armor':
                return this.generateBodyArmorSVG(config);
            case 'limb-armor':
                return this.generateLimbArmorSVG(config);
            case 'full-suit':
                return this.generateFullSuitSVG(config);
            default:
                return this.generateDefaultArmorSVG(armorName);
        }
    }

    private static generateShieldSVG(config: ArmorIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('round')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Shield rim -->
        <circle cx="15" cy="15" r="12" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Boss -->
        <circle cx="15" cy="15" r="4" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Decorative bands -->
        <circle cx="15" cy="15" r="8" fill="none" stroke="${secondaryColor}" stroke-width="0.5" opacity="0.6"/>
        ${specialFeatures.includes('viking') ? `
          <!-- Viking cross pattern -->
          <line x1="15" y1="7" x2="15" y2="23" stroke="${secondaryColor}" stroke-width="1"/>
          <line x1="7" y1="15" x2="23" y2="15" stroke="${secondaryColor}" stroke-width="1"/>
        ` : ''}
        ${specialFeatures.includes('studded') ? `
          <!-- Studs -->
          <circle cx="15" cy="7" r="1" fill="${accentColor}"/>
          <circle cx="22" cy="12" r="1" fill="${accentColor}"/>
          <circle cx="22" cy="18" r="1" fill="${accentColor}"/>
          <circle cx="15" cy="23" r="1" fill="${accentColor}"/>
          <circle cx="8" cy="18" r="1" fill="${accentColor}"/>
          <circle cx="8" cy="12" r="1" fill="${accentColor}"/>
        ` : ''}
      </svg>`;
        }

        if (specialFeatures.includes('triangular') || specialFeatures.includes('heater')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Heater shield shape -->
        <path d="M15 4 Q10 6 8 10 L8 20 Q10 26 15 28 Q20 26 22 20 L22 10 Q20 6 15 4 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Heraldic design -->
        <path d="M15 6 Q12 8 10 12 L10 18 Q12 22 15 24 Q18 22 20 18 L20 12 Q18 8 15 6 Z" 
              fill="${accentColor}" opacity="0.7"/>
        <!-- Cross or heraldic symbol -->
        <rect x="13" y="10" width="4" height="8" fill="${secondaryColor}"/>
        <rect x="11" y="12" width="8" height="4" fill="${secondaryColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('kite') || specialFeatures.includes('elongated')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Kite shield shape -->
        <path d="M15 3 Q12 5 10 8 L10 22 Q12 27 15 28 Q18 27 20 22 L20 8 Q18 5 15 3 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Central ridge -->
        <line x1="15" y1="5" x2="15" y2="26" stroke="${accentColor}" stroke-width="1"/>
        <!-- Side reinforcements -->
        <path d="M10 8 Q12 10 15 12 Q18 10 20 8" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
        <path d="M10 16 Q12 18 15 20 Q18 18 20 16" stroke="${secondaryColor}" stroke-width="0.5" fill="none"/>
      </svg>`;
        }

        if (specialFeatures.includes('large') || specialFeatures.includes('tower')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Large rectangular shield -->
        <rect x="8" y="4" width="14" height="22" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Reinforcement bars -->
        <rect x="10" y="6" width="10" height="2" fill="${accentColor}"/>
        <rect x="10" y="14" width="10" height="2" fill="${accentColor}"/>
        <rect x="10" y="22" width="10" height="2" fill="${accentColor}"/>
        <!-- Center boss -->
        <circle cx="15" cy="15" r="3" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      </svg>`;
        }

        // Default shield shape
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Generic shield -->
      <path d="M15 4 Q10 6 8 10 L8 18 Q10 24 15 26 Q20 24 22 18 L22 10 Q20 6 15 4 Z" 
            fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <circle cx="15" cy="15" r="3" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
    </svg>`;
    }

    private static generateHelmetSVG(config: ArmorIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('chainmail') || specialFeatures.includes('coif')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Chainmail coif -->
        <path d="M8 12 Q8 8 15 8 Q22 8 22 12 L22 18 Q20 22 15 22 Q10 22 8 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Chain pattern -->
        <defs>
          <pattern id="chainMail" x="0" y="0" width="3" height="3" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" stroke="${accentColor}" stroke-width="0.3" fill="none"/>
          </pattern>
        </defs>
        <path d="M8 12 Q8 8 15 8 Q22 8 22 12 L22 18 Q20 22 15 22 Q10 22 8 18 Z" 
              fill="url(#chainMail)" opacity="0.7"/>
      </svg>`;
        }

        if (specialFeatures.includes('great-helm') || specialFeatures.includes('cylindrical')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Great helm cylinder -->
        <rect x="10" y="8" width="10" height="14" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Face opening -->
        <rect x="12" y="12" width="6" height="6" fill="none" stroke="${accentColor}" stroke-width="1"/>
        <!-- Breathing holes -->
        <circle cx="13" cy="14" r="0.5" fill="${accentColor}"/>
        <circle cx="15" cy="14" r="0.5" fill="${accentColor}"/>
        <circle cx="17" cy="14" r="0.5" fill="${accentColor}"/>
        <!-- Top reinforcement -->
        <rect x="11" y="8" width="8" height="1" fill="${accentColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('visor') || specialFeatures.includes('lifting-visor')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Helm base -->
        <ellipse cx="15" cy="16" rx="7" ry="8" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Visor -->
        <path d="M10 14 Q15 12 20 14 L20 18 Q15 20 10 18 Z" 
              fill="${accentColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Visor slits -->
        <rect x="11" y="15" width="8" height="1" fill="${secondaryColor}"/>
        <rect x="11" y="17" width="8" height="1" fill="${secondaryColor}"/>
        <!-- Hinges -->
        <circle cx="10" cy="15" r="1" fill="${secondaryColor}"/>
        <circle cx="20" cy="15" r="1" fill="${secondaryColor}"/>
      </svg>`;
        }

        // Default helmet
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Basic helmet -->
      <ellipse cx="15" cy="16" rx="6" ry="7" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Face opening -->
      <ellipse cx="15" cy="18" rx="3" ry="4" fill="none" stroke="${accentColor}" stroke-width="1"/>
      <!-- Reinforcement band -->
      <ellipse cx="15" cy="12" rx="5" ry="1" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateBodyArmorSVG(config: ArmorIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('chainmail') || specialFeatures.includes('mail')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Chainmail pattern -->
        <defs>
          <pattern id="chainPattern" x="0" y="0" width="2" height="2" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" stroke="${accentColor}" stroke-width="0.2" fill="none"/>
          </pattern>
        </defs>
        <!-- Torso shape -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="url(#chainPattern)" opacity="0.7"/>
        <!-- Shoulder protection -->
        <ellipse cx="9" cy="9" rx="2" ry="3" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <ellipse cx="21" cy="9" rx="2" ry="3" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('scale') || specialFeatures.includes('scales')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Scale pattern -->
        <defs>
          <pattern id="scalePattern" x="0" y="0" width="3" height="2" patternUnits="userSpaceOnUse">
            <path d="M0 1 Q1.5 0 3 1 L3 2 Q1.5 1.5 0 2 Z" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="0.1"/>
          </pattern>
        </defs>
        <!-- Torso shape -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="url(#scalePattern)" opacity="0.8"/>
      </svg>`;
        }

        if (specialFeatures.includes('plate') || specialFeatures.includes('plates')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Plate armor -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Chest plate sections -->
        <rect x="10" y="8" width="10" height="5" rx="1" fill="${accentColor}" opacity="0.8"/>
        <rect x="10" y="14" width="10" height="5" rx="1" fill="${accentColor}" opacity="0.8"/>
        <!-- Central ridge -->
        <line x1="15" y1="6" x2="15" y2="22" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Articulation lines -->
        <line x1="10" y1="13" x2="20" y2="13" stroke="${secondaryColor}" stroke-width="0.5"/>
        <line x1="10" y1="19" x2="20" y2="19" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('robes') || specialFeatures.includes('flowing')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Flowing robes -->
        <path d="M6 10 Q8 8 12 8 L18 8 Q22 8 24 10 L24 20 Q22 26 15 26 Q8 26 6 20 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Decorative trim -->
        <path d="M8 10 Q10 9 12 9 L18 9 Q20 9 22 10" stroke="${accentColor}" stroke-width="1" fill="none"/>
        <path d="M8 16 Q10 15 12 15 L18 15 Q20 15 22 16" stroke="${accentColor}" stroke-width="1" fill="none"/>
        <path d="M8 22 Q10 21 12 21 L18 21 Q20 21 22 22" stroke="${accentColor}" stroke-width="1" fill="none"/>
        <!-- Hood or collar -->
        <ellipse cx="15" cy="8" rx="4" ry="2" fill="${accentColor}" opacity="0.6"/>
      </svg>`;
        }

        if (specialFeatures.includes('leather')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Leather armor -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Leather texture lines -->
        <path d="M10 9 Q12 8 14 9 Q16 8 18 9 Q20 8 20 9" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
        <path d="M10 12 Q12 11 14 12 Q16 11 18 12 Q20 11 20 12" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
        <path d="M10 15 Q12 14 14 15 Q16 14 18 15 Q20 14 20 15" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
        <path d="M10 18 Q12 17 14 18 Q16 17 18 18 Q20 17 20 18" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
        <!-- Straps -->
        <rect x="8" y="10" width="1" height="8" fill="${secondaryColor}"/>
        <rect x="21" y="10" width="1" height="8" fill="${secondaryColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('studded')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Base leather -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Metal studs -->
        <circle cx="12" cy="10" r="1" fill="${accentColor}"/>
        <circle cx="15" cy="10" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="10" r="1" fill="${accentColor}"/>
        <circle cx="12" cy="14" r="1" fill="${accentColor}"/>
        <circle cx="15" cy="14" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="14" r="1" fill="${accentColor}"/>
        <circle cx="12" cy="18" r="1" fill="${accentColor}"/>
        <circle cx="15" cy="18" r="1" fill="${accentColor}"/>
        <circle cx="18" cy="18" r="1" fill="${accentColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('magical') || specialFeatures.includes('glowing')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Magical armor base -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Magical glow effect -->
        <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
              fill="none" stroke="${accentColor}" stroke-width="2" opacity="0.6"/>
        <!-- Magical runes or symbols -->
        <circle cx="15" cy="12" r="2" fill="none" stroke="${accentColor}" stroke-width="1" opacity="0.8"/>
        <path d="M13 12 L15 10 L17 12 L15 14 Z" fill="${accentColor}" opacity="0.6"/>
        <!-- Energy emanation -->
        <path d="M11 10 L9 8 M19 10 L21 8 M11 16 L9 18 M19 16 L21 18" 
              stroke="${accentColor}" stroke-width="1" opacity="0.5"/>
      </svg>`;
        }

        // Default body armor
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Torso armor -->
      <path d="M9 8 Q9 6 12 6 L18 6 Q21 6 21 8 L21 18 Q19 22 15 22 Q11 22 9 18 Z" 
            fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Central ridge -->
      <line x1="15" y1="6" x2="15" y2="22" stroke="${accentColor}" stroke-width="1"/>
      <!-- Shoulder straps -->
      <path d="M9 8 L7 10 L9 12" stroke="${secondaryColor}" stroke-width="1" fill="none"/>
      <path d="M21 8 L23 10 L21 12" stroke="${secondaryColor}" stroke-width="1" fill="none"/>
    </svg>`;
    }

    private static generateLimbArmorSVG(config: ArmorIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('hands') || specialFeatures.includes('gauntlets')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Hand/gauntlet -->
        <rect x="8" y="10" width="14" height="8" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        ${specialFeatures.includes('individual-fingers') || specialFeatures.includes('fingered') ? `
          <!-- Finger plates -->
          <rect x="10" y="8" width="2" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
          <rect x="13" y="7" width="2" height="7" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
          <rect x="16" y="8" width="2" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
          <rect x="19" y="9" width="2" height="5" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        ` : specialFeatures.includes('mitten') ? `
          <!-- Mitten style -->
          <ellipse cx="15" cy="12" rx="6" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
          <ellipse cx="20" cy="14" rx="2" ry="3" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        ` : ''}
        <!-- Articulation points -->
        <circle cx="10" cy="14" r="1" fill="${accentColor}"/>
        <circle cx="15" cy="14" r="1" fill="${accentColor}"/>
        <circle cx="20" cy="14" r="1" fill="${accentColor}"/>
        <!-- Wrist protection -->
        <rect x="8" y="18" width="14" height="4" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      </svg>`;
        }

        if (specialFeatures.includes('feet') || specialFeatures.includes('sabatons')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Foot armor -->
        <ellipse cx="15" cy="16" rx="8" ry="5" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        ${specialFeatures.includes('pointed') ? `
          <!-- Pointed toe -->
          <path d="M7 16 Q4 16 2 18" stroke="${primaryColor}" stroke-width="3" fill="none"/>
        ` : ''}
        <!-- Toe plates -->
        <rect x="8" y="14" width="3" height="4" rx="1" fill="${accentColor}" opacity="0.8"/>
        <rect x="12" y="14" width="3" height="4" rx="1" fill="${accentColor}" opacity="0.8"/>
        <rect x="16" y="14" width="3" height="4" rx="1" fill="${accentColor}" opacity="0.8"/>
        <rect x="20" y="14" width="3" height="4" rx="1" fill="${accentColor}" opacity="0.8"/>
        <!-- Ankle protection -->
        <rect x="18" y="20" width="6" height="4" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      </svg>`;
        }

        if (specialFeatures.includes('shoulder')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Shoulder armor -->
        <ellipse cx="15" cy="15" rx="10" ry="6" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        ${specialFeatures.includes('large') ? `
          <!-- Large pauldron -->
          <path d="M5 12 Q8 8 15 8 Q22 8 25 12 L25 18 Q22 20 15 20 Q8 20 5 18 Z" 
                fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        ` : ''}
        <!-- Articulation plates -->
        <ellipse cx="15" cy="12" rx="8" ry="3" fill="${accentColor}" opacity="0.7"/>
        <ellipse cx="15" cy="16" rx="7" ry="2" fill="${accentColor}" opacity="0.7"/>
        <ellipse cx="15" cy="19" rx="6" ry="2" fill="${accentColor}" opacity="0.7"/>
        <!-- Attachment points -->
        <circle cx="8" cy="15" r="1.5" fill="${secondaryColor}"/>
        <circle cx="22" cy="15" r="1.5" fill="${secondaryColor}"/>
      </svg>`;
        }

        if (specialFeatures.includes('knee') || specialFeatures.includes('elbow')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Joint armor -->
        <ellipse cx="15" cy="15" rx="6" ry="4" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Articulation plates above -->
        <rect x="10" y="8" width="10" height="4" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Articulation plates below -->
        <rect x="10" y="18" width="10" height="4" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Central hinge -->
        <circle cx="15" cy="15" r="3" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="1"/>
        <!-- Side hinges -->
        <circle cx="9" cy="15" r="1" fill="${secondaryColor}"/>
        <circle cx="21" cy="15" r="1" fill="${secondaryColor}"/>
      </svg>`;
        }

        // Default limb armor
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Limb armor pieces -->
      <rect x="8" y="6" width="14" height="4" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <rect x="8" y="12" width="14" height="4" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <rect x="8" y="18" width="14" height="4" rx="2" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="1"/>
      <!-- Articulation points -->
      <circle cx="10" cy="10" r="1" fill="${accentColor}"/>
      <circle cx="20" cy="10" r="1" fill="${accentColor}"/>
      <circle cx="10" cy="16" r="1" fill="${accentColor}"/>
      <circle cx="20" cy="16" r="1" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateFullSuitSVG(config: ArmorIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        if (specialFeatures.includes('japanese') || specialFeatures.includes('samurai')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Samurai armor silhouette -->
        <!-- Kabuto helmet -->
        <path d="M15 4 Q12 5 10 7 Q10 9 12 10 L18 10 Q20 9 20 7 Q18 5 15 4 Z" 
              fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Face mask -->
        <path d="M12 10 Q15 12 18 10 L18 12 Q15 14 12 12 Z" 
              fill="${accentColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Do (chest armor) -->
        <rect x="11" y="12" width="8" height="8" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Lacing pattern -->
        <line x1="13" y1="13" x2="13" y2="19" stroke="${accentColor}" stroke-width="0.3"/>
        <line x1="15" y1="13" x2="15" y2="19" stroke="${accentColor}" stroke-width="0.3"/>
        <line x1="17" y1="13" x2="17" y2="19" stroke="${accentColor}" stroke-width="0.3"/>
        <!-- Sode (shoulder guards) -->
        <rect x="7" y="13" width="3" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="20" y="13" width="3" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Legs -->
        <rect x="12" y="20" width="2" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="16" y="20" width="2" height="6" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        if (specialFeatures.includes('powered') || specialFeatures.includes('technological')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Power armor silhouette -->
        <!-- Helmet with visor -->
        <rect x="12" y="5" width="6" height="5" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="13" y="7" width="4" height="2" fill="${accentColor}" opacity="0.8"/>
        <!-- Torso with power core -->
        <rect x="10" y="10" width="10" height="10" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="15" cy="15" r="2" fill="${accentColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <!-- Power lines -->
        <line x1="15" y1="13" x2="15" y2="10" stroke="${accentColor}" stroke-width="1"/>
        <line x1="13" y1="15" x2="10" y2="15" stroke="${accentColor}" stroke-width="1"/>
        <line x1="17" y1="15" x2="20" y2="15" stroke="${accentColor}" stroke-width="1"/>
        <!-- Arms with servos -->
        <rect x="7" y="11" width="2" height="8" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="21" y="11" width="2" height="8" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <circle cx="8" cy="15" r="1" fill="${accentColor}"/>
        <circle cx="22" cy="15" r="1" fill="${accentColor}"/>
        <!-- Legs -->
        <rect x="11" y="20" width="3" height="7" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
        <rect x="16" y="20" width="3" height="7" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      </svg>`;
        }

        // Default full suit
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Full armor silhouette -->
      <!-- Helmet -->
      <ellipse cx="15" cy="8" rx="4" ry="3" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Torso -->
      <rect x="11" y="11" width="8" height="10" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Arms -->
      <rect x="8" y="12" width="2" height="8" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <rect x="20" y="12" width="2" height="8" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Legs -->
      <rect x="12" y="21" width="2" height="7" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <rect x="16" y="21" width="2" height="7" rx="1" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Details -->
      <line x1="15" y1="11" x2="15" y2="21" stroke="${accentColor}" stroke-width="0.5"/>
      <circle cx="15" cy="16" r="1.5" fill="${accentColor}" opacity="0.8"/>
    </svg>`;
    }

    private static generateDefaultArmorSVG(armorName: string): string {
        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Generic armor -->
      <rect x="8" y="8" width="14" height="14" rx="2" fill="#708090" stroke="#2F4F4F" stroke-width="1"/>
      <circle cx="15" cy="15" r="3" fill="#C0C0C0" stroke="#333" stroke-width="0.5"/>
      <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">${armorName.charAt(0)}</text>
    </svg>`;
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }

    static generateAllArmorIcons(): Map<string, string> {
        this.initializeArmorConfigs();
        const iconMap = new Map<string, string>();

        for (const [armorName] of this.armorConfigs) {
            const svgString = this.generateArmorSVG(armorName);
            const base64Image = this.convertSVGToBase64(svgString);
            iconMap.set(armorName, base64Image);
        }

        return iconMap;
    }
}
