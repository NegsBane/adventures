/**
 * Weapon Icon Generator
 * Generates unique 30x30px SVG icons for weapons based on their names and types
 *
 * The table of two hundred weapons lives in `items/data/weapons/`; what is left here
 * is the drawing.
 */

import { WeaponIconConfig } from '../types/WeaponIcon';
import { registerBlades } from '../data/weapons/Blades';
import { registerHafted } from '../data/weapons/Hafted';
import { registerCuriosities } from '../data/weapons/Curiosities';

export class WeaponIconGenerator {
    private static weaponConfigs: Map<string, WeaponIconConfig> = new Map();

    static initializeWeaponConfigs(): void {
        registerBlades(this.weaponConfigs);
        registerHafted(this.weaponConfigs);
        registerCuriosities(this.weaponConfigs);
    }


    static generateWeaponSVG(weaponName: string): string {
        const config = this.weaponConfigs.get(weaponName);
        if (!config) {
            return this.generateDefaultWeaponSVG(weaponName);
        }

        switch (config.iconType) {
            case 'sword':
                return this.generateSwordSVG(config);
            case 'dagger':
                return this.generateDaggerSVG(config);
            case 'axe':
                return this.generateAxeSVG(config);
            case 'bow':
                return this.generateBowSVG(config);
            case 'staff':
                return this.generateStaffSVG(config);
            case 'mace':
                return this.generateMaceSVG(config);
            case 'spear':
                return this.generateSpearSVG(config);
            case 'shield':
                return this.generateShieldSVG(config);
            case 'magical':
                return this.generateMagicalWeaponSVG(config);
            case 'exotic':
                return this.generateExoticWeaponSVG(config);
            default:
                return this.generateDefaultWeaponSVG(weaponName);
        }
    }

    private static generateSwordSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        // Base sword shape
        let svgContent = `
      <!-- Blade -->
      <rect x="12" y="3" width="6" height="20" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Cross-guard -->
      <rect x="8" y="22" width="14" height="2" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Handle -->
      <rect x="13" y="24" width="4" height="4" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Pommel -->
      <circle cx="15" cy="29" r="1.5" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
    `;

        // Add special features
        if (specialFeatures.includes('curved')) {
            svgContent = `
        <!-- Curved Blade -->
        <path d="M12 3 Q18 10 16 23" stroke="${primaryColor}" stroke-width="6" fill="none"/>
        <path d="M12 3 Q18 10 16 23" stroke="#333" stroke-width="0.5" fill="none"/>
        <!-- Cross-guard -->
        <rect x="8" y="22" width="14" height="2" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Handle -->
        <rect x="13" y="24" width="4" height="4" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Pommel -->
        <circle cx="15" cy="29" r="1.5" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      `;
        }

        if (specialFeatures.includes('flames')) {
            svgContent += `
        <!-- Flame effects -->
        <path d="M10 5 Q8 3 12 2 Q16 3 14 5" fill="#FF4500" opacity="0.7"/>
        <path d="M11 8 Q9 6 13 5 Q17 6 15 8" fill="#FFD700" opacity="0.6"/>
      `;
        }

        if (specialFeatures.includes('runes')) {
            svgContent += `
        <!-- Rune inscriptions (using simple shapes) -->
        <path d="M 13 8 L 13 12 M 13 10 L 15 8 M 13 10 L 15 12" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
        <path d="M 13 13 L 17 13 M 15 13 L 15 17 M 13 15 L 17 15" stroke="${accentColor}" stroke-width="0.5" fill="none"/>
      `;
        }

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      ${svgContent}
    </svg>`;
    }

    private static generateDaggerSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        let svgContent = `
      <!-- Blade -->
      <polygon points="15,2 17,18 13,18" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Cross-guard -->
      <rect x="10" y="18" width="10" height="1.5" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Handle -->
      <rect x="13.5" y="19.5" width="3" height="8" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Pommel -->
      <circle cx="15" cy="28" r="1" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
    `;

        if (specialFeatures.includes('wavy')) {
            svgContent = `
        <!-- Wavy Blade -->
        <path d="M15 2 Q17 6 15 10 Q13 14 15 18 L13 18 Q15 14 13 10 Q15 6 13 2 Z" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Cross-guard -->
        <rect x="10" y="18" width="10" height="1.5" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Handle -->
        <rect x="13.5" y="19.5" width="3" height="8" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Pommel -->
        <circle cx="15" cy="28" r="1" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      `;
        }

        if (specialFeatures.includes('poison')) {
            svgContent += `
        <!-- Poison drip -->
        <circle cx="15" cy="1" r="0.5" fill="#00FF00" opacity="0.8"/>
        <path d="M15 1 L15 3" stroke="#00FF00" stroke-width="0.5" opacity="0.6"/>
      `;
        }

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      ${svgContent}
    </svg>`;
    }

    private static generateAxeSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        let svgContent = `
      <!-- Handle -->
      <rect x="14" y="8" width="2" height="20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Axe head -->
      <path d="M8 8 Q6 12 8 16 L16 14 L16 10 Z" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Edge -->
      <path d="M6 10 Q4 12 6 14" stroke="${accentColor}" stroke-width="1" fill="none"/>
    `;

        if (specialFeatures.includes('double-head')) {
            svgContent = `
        <!-- Handle -->
        <rect x="14" y="8" width="2" height="20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Left axe head -->
        <path d="M8 8 Q6 12 8 16 L16 14 L16 10 Z" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Right axe head -->
        <path d="M22 8 Q24 12 22 16 L14 14 L14 10 Z" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
        <!-- Edges -->
        <path d="M6 10 Q4 12 6 14" stroke="${accentColor}" stroke-width="1" fill="none"/>
        <path d="M24 10 Q26 12 24 14" stroke="${accentColor}" stroke-width="1" fill="none"/>
      `;
        }

        if (specialFeatures.includes('lightning')) {
            svgContent += `
        <!-- Lightning effect -->
        <path d="M12 6 L10 10 L14 8 L8 14" stroke="#FFFF00" stroke-width="1" fill="none" opacity="0.8"/>
      `;
        }

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      ${svgContent}
    </svg>`;
    }

    private static generateMagicalWeaponSVG(config: WeaponIconConfig): string {
        // Use the base weapon type but add magical effects
        const baseWeapon = this.generateSwordSVG(config); // Default to sword for magical weapons

        // Add magical aura
        const magicalEffects = `
      <!-- Magical aura -->
      <circle cx="15" cy="15" r="14" fill="none" stroke="${config.accentColor}" stroke-width="0.5" opacity="0.3"/>
      <!-- Sparkles -->
      <circle cx="8" cy="8" r="0.5" fill="${config.accentColor}" opacity="0.8"/>
      <circle cx="22" cy="12" r="0.5" fill="${config.accentColor}" opacity="0.8"/>
      <circle cx="20" cy="20" r="0.5" fill="${config.accentColor}" opacity="0.8"/>
      <circle cx="10" cy="22" r="0.5" fill="${config.accentColor}" opacity="0.8"/>
    `;

        return baseWeapon.replace('</svg>', magicalEffects + '</svg>');
    }

    private static generateBowSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Bow limbs -->
      <path d="M10 5 Q15 10 10 25" stroke="${primaryColor}" stroke-width="2" fill="none"/>
      <path d="M20 5 Q15 10 20 25" stroke="${primaryColor}" stroke-width="2" fill="none"/>
      <!-- Bowstring -->
      <path d="M10 5 L20 5" stroke="${secondaryColor}" stroke-width="0.5"/>
      <path d="M10 25 L20 25" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Grip -->
      <rect x="14" y="13" width="2" height="4" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Arrow -->
      <line x1="5" y1="15" x2="25" y2="15" stroke="#8B4513" stroke-width="1"/>
      <polygon points="25,15 23,14 23,16" fill="#654321"/>
      <path d="M5 15 L7 14 L7 16 Z" fill="#FF6347"/>
    </svg>`;
    }

    private static generateStaffSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, specialFeatures = [] } = config;

        let svgContent = `
      <!-- Staff shaft -->
      <rect x="14" y="2" width="2" height="26" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Top ornament -->
      <circle cx="15" cy="4" r="3" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Crystal/orb -->
      <circle cx="15" cy="4" r="1.5" fill="${accentColor}" opacity="0.8"/>
    `;

        if (specialFeatures.includes('fire')) {
            svgContent += `
        <!-- Fire effect -->
        <path d="M15 1 Q13 3 15 5 Q17 3 15 1" fill="#FF4500" opacity="0.7"/>
      `;
        }

        if (specialFeatures.includes('crystal')) {
            svgContent += `
        <!-- Crystal facets -->
        <polygon points="15,2 13,4 15,6 17,4" fill="${accentColor}" opacity="0.9"/>
      `;
        }

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      ${svgContent}
    </svg>`;
    }

    private static generateMaceSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Handle -->
      <rect x="14" y="12" width="2" height="16" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Mace head -->
      <circle cx="15" cy="8" r="6" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Spikes -->
      <polygon points="15,2 14,5 16,5" fill="${accentColor}"/>
      <polygon points="21,8 18,7 18,9" fill="${accentColor}"/>
      <polygon points="15,14 14,11 16,11" fill="${accentColor}"/>
      <polygon points="9,8 12,7 12,9" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateSpearSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Shaft -->
      <rect x="14" y="8" width="2" height="20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Spear point -->
      <polygon points="15,2 13,8 17,8" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Edge highlight -->
      <line x1="15" y1="2" x2="15" y2="8" stroke="${accentColor}" stroke-width="0.5"/>
    </svg>`;
    }

    private static generateShieldSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Shield body -->
      <path d="M15 2 Q25 8 25 18 Q20 28 15 28 Q10 28 5 18 Q5 8 15 2" fill="${primaryColor}" stroke="#333" stroke-width="1"/>
      <!-- Center boss -->
      <circle cx="15" cy="15" r="4" fill="${accentColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Rim -->
      <path d="M15 2 Q25 8 25 18 Q20 28 15 28 Q10 28 5 18 Q5 8 15 2" fill="none" stroke="${secondaryColor}" stroke-width="1"/>
    </svg>`;
    }

    private static generateExoticWeaponSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor, name } = config;

        // Generate different exotic weapons based on name
        if (name.includes('Chakram')) {
            return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
        <!-- Outer ring -->
        <circle cx="15" cy="15" r="12" fill="none" stroke="${primaryColor}" stroke-width="3"/>
        <!-- Inner ring -->
        <circle cx="15" cy="15" r="6" fill="none" stroke="${accentColor}" stroke-width="1"/>
        <!-- Blades -->
        <path d="M15 3 L13 5 L17 5 Z" fill="${secondaryColor}"/>
        <path d="M27 15 L25 13 L25 17 Z" fill="${secondaryColor}"/>
        <path d="M15 27 L13 25 L17 25 Z" fill="${secondaryColor}"/>
        <path d="M3 15 L5 13 L5 17 Z" fill="${secondaryColor}"/>
      </svg>`;
        }

        if (name.includes('Nunchaku')) {
            return this.generateNunchakuSVG(config);
        }

        if (name.includes('Sai')) {
            return this.generateSaiSVG(config);
        }

        if (name.includes('Tonfa')) {
            return this.generateTonfaSVG(config);
        }

        if (name.includes('Shuriken')) {
            return this.generateShurikenSVG(config);
        }

        // Default exotic weapon
        return this.generateDefaultWeaponSVG(name);
    }

    private static generateDefaultWeaponSVG(weaponName: string): string {
        // Generate a simple geometric weapon icon
        const colors = ['#C0C0C0', '#8B4513', '#FFD700'];
        const hash = weaponName.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
        }, 0);

        const primaryColor = colors[Math.abs(hash) % colors.length];
        const secondaryColor = colors[Math.abs(hash >> 8) % colors.length];

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Generic weapon shape -->
      <rect x="13" y="5" width="4" height="15" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <rect x="11" y="20" width="8" height="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <circle cx="15" cy="25" r="2" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Weapon name initial -->
      <text x="15" y="12" text-anchor="middle" font-size="8" fill="#333">${weaponName.charAt(0)}</text>
    </svg>`;
    }

    static convertSVGToBase64(svgString: string): string {
        try {
            // Now that we've removed Unicode characters, btoa should work fine
            return `data:image/svg+xml;base64,${btoa(svgString)}`;
        } catch (error) {
            // Fallback: URL encoding
            console.warn('Base64 encoding failed, using URL encoding:', error);
            const encodedSVG = encodeURIComponent(svgString);
            return `data:image/svg+xml;charset=utf-8,${encodedSVG}`;
        }
    }

    static generateAllWeaponIcons(): Map<string, string> {
        this.initializeWeaponConfigs();
        const iconMap = new Map<string, string>();

        // Get all weapon names from the configs
        for (const [weaponName] of this.weaponConfigs) {
            const svgString = this.generateWeaponSVG(weaponName);
            const base64Image = this.convertSVGToBase64(svgString);
            iconMap.set(weaponName, base64Image);
        }

        return iconMap;
    }

    // More specialized SVG generators for specific weapon types
    private static generateNunchakuSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- First stick -->
      <rect x="8" y="5" width="3" height="10" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Second stick -->
      <rect x="19" y="15" width="3" height="10" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Chain/rope connection -->
      <path d="M10.5 15 Q15 18 19.5 15" stroke="${secondaryColor}" stroke-width="1.5" fill="none"/>
      <path d="M10.5 15 Q15 12 19.5 15" stroke="${secondaryColor}" stroke-width="1.5" fill="none"/>
      <!-- Grips -->
      <rect x="8" y="12" width="3" height="2" fill="${accentColor}"/>
      <rect x="19" y="16" width="3" height="2" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateSaiSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Central prong -->
      <rect x="14" y="2" width="2" height="22" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Side prongs -->
      <rect x="10" y="8" width="1.5" height="10" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <rect x="18.5" y="8" width="1.5" height="10" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Handle -->
      <rect x="13" y="24" width="4" height="4" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Guard -->
      <rect x="11" y="18" width="8" height="1" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateTonfaSVG(config: WeaponIconConfig): string {
        const { primaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Main shaft -->
      <rect x="10" y="8" width="2" height="18" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Side handle -->
      <rect x="5" y="14" width="8" height="2" fill="${primaryColor}" stroke="#333" stroke-width="0.5"/>
      <!-- Grip wrapping -->
      <rect x="6" y="14.5" width="6" height="1" fill="${accentColor}"/>
      <rect x="10.5" y="20" width="1" height="4" fill="${accentColor}"/>
    </svg>`;
    }

    private static generateShurikenSVG(config: WeaponIconConfig): string {
        const { primaryColor, secondaryColor, accentColor } = config;

        return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <!-- Central hole -->
      <circle cx="15" cy="15" r="2" fill="none" stroke="${accentColor}" stroke-width="1"/>
      <!-- Star points -->
      <polygon points="15,5 13,10 17,10" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="25,15 20,13 20,17" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="15,25 13,20 17,20" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="5,15 10,13 10,17" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <!-- Diagonal points -->
      <polygon points="22,8 18,12  20,14" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="22,22 18,18 20,16" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="8,22 12,18 10,16" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
      <polygon points="8,8 12,12 10,14" fill="${primaryColor}" stroke="${secondaryColor}" stroke-width="0.5"/>
    </svg>`;
    }
}
