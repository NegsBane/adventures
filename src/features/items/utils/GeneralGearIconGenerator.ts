/**
 * General Gear Icon Generator
 * Generates SVG icons for general gear items
 */

// Shape of each general-gear icon configuration.
interface GearIconConfig {
    color: string;
    secondaryColor: string;
    icon: string;
}

export class GeneralGearIconGenerator {
    private static gearConfigs: Map<string, GearIconConfig> = new Map();

    static initializeGearConfigs(): void {
        if (this.gearConfigs.size > 0) return;

        // Define specific gear configurations
        this.gearConfigs.set('rope', {
            color: '#D2B48C',
            secondaryColor: '#8B7355',
            icon: 'rope'
        });

        this.gearConfigs.set('backpack', {
            color: '#8B4513',
            secondaryColor: '#654321',
            icon: 'backpack'
        });

        this.gearConfigs.set('bedroll', {
            color: '#696969',
            secondaryColor: '#2F4F4F',
            icon: 'bedroll'
        });

        this.gearConfigs.set('blanket', {
            color: '#4682B4',
            secondaryColor: '#2F4F4F',
            icon: 'blanket'
        });

        this.gearConfigs.set('torch', {
            color: '#8B4513',
            secondaryColor: '#FF4500',
            icon: 'torch'
        });

        this.gearConfigs.set('lantern', {
            color: '#FFD700',
            secondaryColor: '#8B4513',
            icon: 'lantern'
        });

        this.gearConfigs.set('oil', {
            color: '#2F4F4F',
            secondaryColor: '#000000',
            icon: 'oil'
        });

        this.gearConfigs.set('candle', {
            color: '#FFFACD',
            secondaryColor: '#FF4500',
            icon: 'candle'
        });
    }

    static generateGearSVG(gearName: string): string {
        this.initializeGearConfigs();
        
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

        // Default config for unknown gear
        if (!config) {
            config = {
                color: '#DEB887',
                secondaryColor: '#8B7355',
                icon: 'generic'
            };
        }

        return this.generateSVGByType(config.icon, config.color, config.secondaryColor, gearName);
    }

    private static generateSVGByType(iconType: string, color: string, secondaryColor: string, itemName: string): string {
        switch (iconType) {
            case 'rope':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <path d="M5 5 Q15 15 25 5" stroke="${color}" stroke-width="3" fill="none"/>
                    <path d="M5 10 Q15 20 25 10" stroke="${color}" stroke-width="3" fill="none"/>
                    <path d="M5 15 Q15 25 25 15" stroke="${color}" stroke-width="3" fill="none"/>
                    <circle cx="5" cy="5" r="2" fill="${secondaryColor}"/>
                    <circle cx="25" cy="15" r="2" fill="${secondaryColor}"/>
                </svg>`;

            case 'backpack':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="8" y="6" width="14" height="20" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="10" y="8" width="10" height="4" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="6" y="10" width="3" height="12" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="21" y="10" width="3" height="12" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="12" cy="15" r="1" fill="#333"/>
                    <circle cx="18" cy="15" r="1" fill="#333"/>
                </svg>`;

            case 'bedroll':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="15" rx="12" ry="8" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="13" rx="10" ry="6" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="6" y="22" width="18" height="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'torch':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="13" y="8" width="4" height="20" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="7" rx="4" ry="6" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
                    <path d="M15 4 Q12 2 18 2 Q20 4 15 4" fill="#FF6347"/>
                    <circle cx="13" cy="5" r="1" fill="#FFD700"/>
                    <circle cx="17" cy="3" r="1" fill="#FFD700"/>
                </svg>`;

            case 'lantern':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="9" y="8" width="12" height="16" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="11" y="10" width="8" height="12" fill="${secondaryColor}" opacity="0.7"/>
                    <rect x="14" y="5" width="2" height="4" fill="#333"/>
                    <circle cx="15" cy="5" r="2" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="16" r="2" fill="#FFD700"/>
                </svg>`;

            case 'oil':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="20" rx="8" ry="6" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="8" width="4" height="12" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="8" rx="2" ry="1" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="14" y="6" width="2" height="3" fill="#8B4513"/>
                    <circle cx="15" cy="18" r="2" fill="${secondaryColor}" opacity="0.8"/>
                </svg>`;

            case 'candle':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="12" y="8" width="6" height="18" rx="1" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="7" rx="1" ry="2" fill="#000"/>
                    <path d="M15 5 Q13 3 17 3 Q18 5 15 5" fill="${secondaryColor}"/>
                    <circle cx="14" cy="4" r="0.5" fill="#FFD700"/>
                    <circle cx="16" cy="3" r="0.5" fill="#FFD700"/>
                    <rect x="10" y="24" width="10" height="3" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            default:
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="6" width="18" height="18" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="15" r="4" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">${itemName.charAt(0).toUpperCase()}</text>
                </svg>`;
        }
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }
}
