/**
 * Medical Supplies Icon Generator
 * Generates SVG icons for medical supply items
 */

// Shape of each medical-supply icon configuration.
interface MedicalIconConfig {
    color: string;
    secondaryColor: string;
    icon: string;
}

export class MedicalSuppliesIconGenerator {
    private static medicalConfigs: Map<string, MedicalIconConfig> = new Map();

    static initializeMedicalConfigs(): void {
        if (this.medicalConfigs.size > 0) return;

        // Define specific medical supply configurations
        this.medicalConfigs.set('bandage', {
            color: '#FFFACD',
            secondaryColor: '#FF6347',
            icon: 'bandage'
        });

        this.medicalConfigs.set('potion', {
            color: '#FF6347',
            secondaryColor: '#8B0000',
            icon: 'potion'
        });

        this.medicalConfigs.set('herb', {
            color: '#228B22',
            secondaryColor: '#32CD32',
            icon: 'herb'
        });

        this.medicalConfigs.set('salve', {
            color: '#DEB887',
            secondaryColor: '#8B7355',
            icon: 'salve'
        });

        this.medicalConfigs.set('pill', {
            color: '#FFFACD',
            secondaryColor: '#FF69B4',
            icon: 'pill'
        });

        this.medicalConfigs.set('needle', {
            color: '#C0C0C0',
            secondaryColor: '#8B4513',
            icon: 'medical_needle'
        });

        this.medicalConfigs.set('kit', {
            color: '#DC143C',
            secondaryColor: '#FFFACD',
            icon: 'medical_kit'
        });
    }

    static generateMedicalSVG(itemName: string): string {
        this.initializeMedicalConfigs();
        
        const normalizedName = itemName.toLowerCase();
        
        // Try exact match first
        let config = this.medicalConfigs.get(normalizedName);
        
        // Try partial matches
        if (!config) {
            for (const [key, value] of this.medicalConfigs.entries()) {
                if (normalizedName.includes(key) || key.includes(normalizedName)) {
                    config = value;
                    break;
                }
            }
        }

        // Default config for unknown medical supplies
        if (!config) {
            config = {
                color: '#DC143C',
                secondaryColor: '#FFFACD',
                icon: 'generic'
            };
        }

        return this.generateSVGByType(config.icon, config.color, config.secondaryColor, itemName);
    }

    private static generateSVGByType(iconType: string, color: string, secondaryColor: string, itemName: string): string {
        switch (iconType) {
            case 'bandage':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="12" width="18" height="6" rx="1" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="8" y="14" width="14" height="2" fill="${secondaryColor}" opacity="0.3"/>
                    <circle cx="12" cy="15" r="1" fill="${secondaryColor}"/>
                    <circle cx="18" cy="15" r="1" fill="${secondaryColor}"/>
                    <rect x="14" y="13" width="2" height="4" fill="${secondaryColor}"/>
                    <rect x="13" y="14" width="4" height="2" fill="${secondaryColor}"/>
                </svg>`;

            case 'potion':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="20" rx="6" ry="6" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="8" width="4" height="12" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="12" y="6" width="6" height="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="18" r="2" fill="${secondaryColor}" opacity="0.7"/>
                    <rect x="14" y="5" width="2" height="2" fill="#8B4513"/>
                </svg>`;

            case 'herb':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <path d="M15 25 Q12 20 10 15 Q8 10 12 8 Q16 6 18 10 Q20 15 18 20 Q16 25 15 25" fill="${color}" stroke="#333" stroke-width="1"/>
                    <path d="M15 20 Q18 18 22 16" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <path d="M15 15 Q12 13 8 11" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <circle cx="15" cy="12" r="2" fill="${secondaryColor}"/>
                    <circle cx="20" cy="16" r="1" fill="${color}"/>
                    <circle cx="10" cy="11" r="1" fill="${color}"/>
                </svg>`;

            case 'salve':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="18" rx="8" ry="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <ellipse cx="15" cy="16" rx="6" ry="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="12" y="8" width="6" height="8" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="6" width="4" height="3" fill="#8B4513" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="15" r="1" fill="${secondaryColor}"/>
                </svg>`;

            case 'pill':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="15" rx="6" ry="3" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="9" y="14" width="12" height="2" fill="${secondaryColor}"/>
                    <circle cx="12" cy="15" r="1" fill="#333"/>
                    <circle cx="18" cy="15" r="1" fill="#333"/>
                    <rect x="8" y="20" width="14" height="4" rx="2" fill="${color}" opacity="0.5" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'medical_needle':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14.5" y="6" width="1" height="18" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="12" y="4" width="6" height="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="14,24 16,24 15,26" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="5.5" r="1" fill="${color}"/>
                    <path d="M10 8 Q15 10 20 8" stroke="#FF0000" stroke-width="1" fill="none"/>
                </svg>`;

            case 'medical_kit':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="10" width="18" height="14" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="12" y="6" width="6" height="4" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="8" y="12" width="14" height="10" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="14" y="14" width="2" height="6" fill="${color}"/>
                    <rect x="11" y="16" width="8" height="2" fill="${color}"/>
                    <circle cx="19" cy="13" r="1" fill="${color}"/>
                </svg>`;

            default:
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="6" width="18" height="18" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="14" y="10" width="2" height="10" fill="${secondaryColor}"/>
                    <rect x="10" y="14" width="10" height="2" fill="${secondaryColor}"/>
                    <text x="15" y="26" text-anchor="middle" font-size="6" fill="#333">${itemName.charAt(0).toUpperCase()}</text>
                </svg>`;
        }
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }
}
