/**
 * Survival Gear Icon Generator
 * Generates SVG icons for survival gear items
 */

// Shape of each survival-gear icon configuration.
interface SurvivalIconConfig {
    color: string;
    secondaryColor: string;
    icon: string;
}

export class SurvivalGearIconGenerator {
    private static gearConfigs: Map<string, SurvivalIconConfig> = new Map();

    static initializeSurvivalConfigs(): void {
        if (this.gearConfigs.size > 0) return;

        // Define specific survival gear configurations
        this.gearConfigs.set('tent', {
            color: '#228B22',
            secondaryColor: '#8B4513',
            icon: 'tent'
        });

        this.gearConfigs.set('sleeping bag', {
            color: '#4169E1',
            secondaryColor: '#191970',
            icon: 'sleeping_bag'
        });

        this.gearConfigs.set('compass', {
            color: '#FFD700',
            secondaryColor: '#8B0000',
            icon: 'compass'
        });

        this.gearConfigs.set('fishing', {
            color: '#8B4513',
            secondaryColor: '#C0C0C0',
            icon: 'fishing'
        });

        this.gearConfigs.set('trap', {
            color: '#8B4513',
            secondaryColor: '#696969',
            icon: 'trap'
        });

        this.gearConfigs.set('snare', {
            color: '#D2B48C',
            secondaryColor: '#8B4513',
            icon: 'snare'
        });

        this.gearConfigs.set('fire', {
            color: '#8B4513',
            secondaryColor: '#FF4500',
            icon: 'fire_starter'
        });

        this.gearConfigs.set('flint', {
            color: '#696969',
            secondaryColor: '#C0C0C0',
            icon: 'flint'
        });

        this.gearConfigs.set('tinderbox', {
            color: '#8B4513',
            secondaryColor: '#FFD700',
            icon: 'tinderbox'
        });
    }

    static generateSurvivalSVG(gearName: string): string {
        this.initializeSurvivalConfigs();
        
        const normalizedName = gearName.toLowerCase();
        
        // Try exact match first
        let config = this.gearConfigs.get(normalizedName);
        
        // Try partial matches
        if (!config) {
            for (const [key, value] of this.gearConfigs.entries()) {
                if (normalizedName.includes(key) || key.includes(normalizedName)) {
                    config = value;
                    break;
                }
            }
        }

        // Default config for unknown survival gear
        if (!config) {
            config = {
                color: '#228B22',
                secondaryColor: '#8B4513',
                icon: 'generic'
            };
        }

        return this.generateSVGByType(config.icon, config.color, config.secondaryColor, gearName);
    }

    private static generateSVGByType(iconType: string, color: string, secondaryColor: string, itemName: string): string {
        switch (iconType) {
            case 'tent':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="15,5 5,25 25,25" fill="${color}" stroke="#333" stroke-width="1"/>
                    <polygon points="15,5 10,25 20,25" fill="${secondaryColor}" opacity="0.6"/>
                    <rect x="14" y="5" width="2" height="20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="8" y="22" width="14" height="3" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
                    <circle cx="12" cy="18" r="1" fill="#FFD700"/>
                </svg>`;

            case 'sleeping_bag':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="18" rx="10" ry="8" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="16" rx="8" ry="6" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="12" y="6" width="6" height="4" rx="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="8" r="1" fill="#333"/>
                </svg>`;

            case 'compass':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="15" cy="15" r="10" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="15" r="8" fill="#FFFACD" stroke="#333" stroke-width="0.5"/>
                    <polygon points="15,7 13,15 15,13 17,15" fill="${secondaryColor}"/>
                    <polygon points="15,23 17,15 15,17 13,15" fill="#333"/>
                    <text x="15" y="10" text-anchor="middle" font-size="6" fill="#333">N</text>
                    <circle cx="15" cy="15" r="1" fill="#333"/>
                </svg>`;

            case 'fishing':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="2" width="2" height="20" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <path d="M15 22 Q12 24 10 26" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <circle cx="10" cy="26" r="1" fill="${secondaryColor}"/>
                    <circle cx="15" cy="4" r="1" fill="#FFD700"/>
                    <path d="M16 8 Q20 10 24 8" stroke="${secondaryColor}" stroke-width="1" fill="none"/>
                </svg>`;

            case 'trap':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="20" width="18" height="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <polygon points="8,20 10,16 12,20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="18,20 20,16 22,20" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="14" y="12" width="2" height="8" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="10" r="2" fill="#FFD700" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'flint':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="12" cy="15" rx="4" ry="8" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="16" y="12" width="6" height="6" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
                    <path d="M20 14 Q25 16 22 18" stroke="#FF4500" stroke-width="2" fill="none"/>
                    <circle cx="22" cy="16" r="1" fill="#FFD700"/>
                    <circle cx="24" cy="17" r="0.5" fill="#FF6347"/>
                </svg>`;

            case 'fire_starter':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="8" y="18" width="14" height="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="10" y="20" width="2" height="6" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="18" y="20" width="2" height="6" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <path d="M15 18 Q12 12 15 8 Q18 12 15 18" fill="${secondaryColor}"/>
                    <path d="M15 16 Q13 12 15 10 Q17 12 15 16" fill="#FF6347"/>
                    <circle cx="15" cy="14" r="1" fill="#FFD700"/>
                </svg>`;

            case 'tinderbox':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="8" y="12" width="14" height="8" rx="1" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="10" y="8" width="10" height="4" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="10" r="1" fill="${secondaryColor}"/>
                    <rect x="12" y="15" width="6" height="2" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
                    <circle cx="13" cy="16" r="0.5" fill="#FF4500"/>
                    <circle cx="17" cy="16" r="0.5" fill="#FF4500"/>
                </svg>`;

            default:
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="15,5 5,25 25,25" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="18" r="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="20" text-anchor="middle" font-size="8" fill="#333">${itemName.charAt(0).toUpperCase()}</text>
                </svg>`;
        }
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }
}
