/**
 * Crafting Tools Icon Generator
 * Generates SVG icons for crafting tool items
 */

// Shape of each crafting-tool icon configuration.
interface ToolIconConfig {
    color: string;
    handleColor: string;
    icon: string;
}

export class CraftingToolsIconGenerator {
    private static toolConfigs: Map<string, ToolIconConfig> = new Map();

    static initializeToolConfigs(): void {
        if (this.toolConfigs.size > 0) return;

        // Define specific tool configurations
        this.toolConfigs.set('hammer', {
            color: '#C0C0C0',
            handleColor: '#8B4513',
            icon: 'hammer'
        });

        this.toolConfigs.set('anvil', {
            color: '#2F4F4F',
            handleColor: '#C0C0C0',
            icon: 'anvil'
        });

        this.toolConfigs.set('forge', {
            color: '#8B0000',
            handleColor: '#FF4500',
            icon: 'forge'
        });

        this.toolConfigs.set('chisel', {
            color: '#C0C0C0',
            handleColor: '#8B4513',
            icon: 'chisel'
        });

        this.toolConfigs.set('tongs', {
            color: '#696969',
            handleColor: '#8B4513',
            icon: 'tongs'
        });

        this.toolConfigs.set('pliers', {
            color: '#C0C0C0',
            handleColor: '#8B4513',
            icon: 'pliers'
        });

        this.toolConfigs.set('saw', {
            color: '#C0C0C0',
            handleColor: '#8B4513',
            icon: 'saw'
        });

        this.toolConfigs.set('needle', {
            color: '#C0C0C0',
            handleColor: '#FFD700',
            icon: 'needle'
        });

        this.toolConfigs.set('awl', {
            color: '#696969',
            handleColor: '#8B4513',
            icon: 'awl'
        });
    }

    static generateToolSVG(toolName: string): string {
        this.initializeToolConfigs();
        
        const normalizedName = toolName.toLowerCase();
        
        // Try exact match first
        let config = this.toolConfigs.get(normalizedName);
        
        // Try partial matches
        if (!config) {
            for (const [key, value] of this.toolConfigs.entries()) {
                if (normalizedName.includes(key) || key.includes(normalizedName)) {
                    config = value;
                    break;
                }
            }
        }

        // Default config for unknown tools
        if (!config) {
            config = {
                color: '#C0C0C0',
                handleColor: '#8B4513',
                icon: 'generic'
            };
        }

        return this.generateSVGByType(config.icon, config.color, config.handleColor, toolName);
    }

    private static generateSVGByType(iconType: string, color: string, handleColor: string, itemName: string): string {
        switch (iconType) {
            case 'hammer':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="12" y="15" width="2" height="12" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="8" y="8" width="10" height="6" rx="1" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="18" y="10" width="4" height="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="13" cy="11" r="1" fill="#333"/>
                </svg>`;

            case 'anvil':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="18" width="18" height="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="8" y="12" width="14" height="6" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="20" y="14" width="4" height="4" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="12" y="22" width="6" height="4" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="15" r="1" fill="#FFD700"/>
                </svg>`;

            case 'chisel':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="8" width="2" height="18" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="13,6 17,6 15,3" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="25" width="4" height="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="20" r="1" fill="#333"/>
                </svg>`;

            case 'tongs':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <path d="M8 25 Q10 15 12 12 Q14 8 16 10 Q14 12 12 15 Q10 20 8 25" fill="${color}" stroke="#333" stroke-width="1"/>
                    <path d="M22 25 Q20 15 18 12 Q16 8 14 10 Q16 12 18 15 Q20 20 22 25" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="10" r="2" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="7" y="23" width="4" height="3" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="19" y="23" width="4" height="3" fill="${color}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'saw':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="4" y="12" width="20" height="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <polygon points="4,16 6,18 8,16 10,18 12,16 14,18 16,16 18,18 20,16 22,18 24,16" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="22" y="8" width="3" height="8" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="23.5" cy="10" r="1" fill="#333"/>
                </svg>`;

            case 'needle':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14.5" y="4" width="1" height="20" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="4" r="1.5" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="4" r="0.5" fill="#333"/>
                    <polygon points="14,24 16,24 15,26" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <path d="M12 6 Q15 8 18 6" stroke="#FF0000" stroke-width="1" fill="none"/>
                </svg>`;

            case 'awl':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="12" width="2" height="12" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="14,4 16,4 15,12" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="20" r="1" fill="#333"/>
                    <rect x="13" y="23" width="4" height="2" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            default:
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="6" width="18" height="18" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="10" y="10" width="10" height="10" fill="${handleColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">${itemName.charAt(0).toUpperCase()}</text>
                </svg>`;
        }
    }

    static convertSVGToBase64(svgString: string): string {
        return `data:image/svg+xml;base64,${btoa(svgString)}`;
    }
}
