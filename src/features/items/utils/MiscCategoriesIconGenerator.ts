/**
 * Miscellaneous Categories Icon Generator
 * Generates SVG icons for various item categories
 */

// Shape of each category icon configuration.
interface CategoryIconConfig {
    color: string;
    secondaryColor: string;
    icon: string;
}

export class MiscCategoriesIconGenerator {
    private static categoryConfigs: Map<string, CategoryIconConfig> = new Map();

    static initializeCategoryConfigs(): void {
        if (this.categoryConfigs.size > 0) return;

        // EXPLORATION TOOLS
        this.categoryConfigs.set('exploration_rope', {
            color: '#D2B48C',
            secondaryColor: '#8B7355',
            icon: 'climbing_rope'
        });

        this.categoryConfigs.set('exploration_grappling', {
            color: '#C0C0C0',
            secondaryColor: '#8B4513',
            icon: 'grappling_hook'
        });

        this.categoryConfigs.set('exploration_spyglass', {
            color: '#8B4513',
            secondaryColor: '#FFD700',
            icon: 'spyglass'
        });

        // INTRUSION TOOLS
        this.categoryConfigs.set('intrusion_lockpick', {
            color: '#C0C0C0',
            secondaryColor: '#8B4513',
            icon: 'lockpick'
        });

        this.categoryConfigs.set('intrusion_crowbar', {
            color: '#696969',
            secondaryColor: '#C0C0C0',
            icon: 'crowbar'
        });

        this.categoryConfigs.set('intrusion_key', {
            color: '#FFD700',
            secondaryColor: '#8B4513',
            icon: 'skeleton_key'
        });

        // TRADE GOODS
        this.categoryConfigs.set('trade_silk', {
            color: '#DDA0DD',
            secondaryColor: '#9370DB',
            icon: 'silk'
        });

        this.categoryConfigs.set('trade_spice', {
            color: '#D2691E',
            secondaryColor: '#8B4513',
            icon: 'spice_pouch'
        });

        this.categoryConfigs.set('trade_gem', {
            color: '#FF1493',
            secondaryColor: '#FFD700',
            icon: 'gem'
        });

        // SOCIAL ITEMS
        this.categoryConfigs.set('social_perfume', {
            color: '#FFB6C1',
            secondaryColor: '#FF69B4',
            icon: 'perfume'
        });

        this.categoryConfigs.set('social_jewelry', {
            color: '#FFD700',
            secondaryColor: '#FF1493',
            icon: 'jewelry'
        });

        this.categoryConfigs.set('social_scroll', {
            color: '#F5DEB3',
            secondaryColor: '#8B4513',
            icon: 'scroll'
        });

        // WORKER TOOLS
        this.categoryConfigs.set('worker_shovel', {
            color: '#8B4513',
            secondaryColor: '#C0C0C0',
            icon: 'shovel'
        });

        this.categoryConfigs.set('worker_pickaxe', {
            color: '#8B4513',
            secondaryColor: '#696969',
            icon: 'pickaxe'
        });

        this.categoryConfigs.set('worker_hoe', {
            color: '#8B4513',
            secondaryColor: '#C0C0C0',
            icon: 'hoe'
        });

        // CURRENCY
        this.categoryConfigs.set('currency_gold', {
            color: '#FFD700',
            secondaryColor: '#B8860B',
            icon: 'gold_coin'
        });

        this.categoryConfigs.set('currency_silver', {
            color: '#C0C0C0',
            secondaryColor: '#696969',
            icon: 'silver_coin'
        });

        this.categoryConfigs.set('currency_copper', {
            color: '#CD853F',
            secondaryColor: '#8B4513',
            icon: 'copper_coin'
        });
    }

    static generateCategoryIcon(itemName: string, category: string): string {
        this.initializeCategoryConfigs();
        
        const normalizedName = itemName.toLowerCase();
        const normalizedCategory = category.toLowerCase().replace(/\s+/g, '_');
        
        // Try specific item match first
        let config = this.categoryConfigs.get(`${normalizedCategory}_${normalizedName}`);
        
        // Try partial matches within category
        if (!config) {
            for (const [key, value] of this.categoryConfigs.entries()) {
                if (key.startsWith(normalizedCategory) && (normalizedName.includes(key.split('_')[1]) || key.split('_')[1].includes(normalizedName))) {
                    config = value;
                    break;
                }
            }
        }

        // Category-specific defaults
        if (!config) {
            config = this.getDefaultConfigForCategory(category);
        }

        return this.generateSVGByType(config.icon, config.color, config.secondaryColor, itemName);
    }

    private static getDefaultConfigForCategory(category: string): CategoryIconConfig {
        switch (category.toLowerCase().replace(/\s+/g, '_')) {
            case 'exploration_tools':
                return { color: '#8B4513', secondaryColor: '#C0C0C0', icon: 'exploration_default' };
            case 'intrusion_tools':
                return { color: '#696969', secondaryColor: '#C0C0C0', icon: 'intrusion_default' };
            case 'trade_goods':
                return { color: '#DDA0DD', secondaryColor: '#9370DB', icon: 'trade_default' };
            case 'social_items':
                return { color: '#FFB6C1', secondaryColor: '#FF69B4', icon: 'social_default' };
            case 'worker_tools':
                return { color: '#8B4513', secondaryColor: '#C0C0C0', icon: 'worker_default' };
            case 'currency':
                return { color: '#FFD700', secondaryColor: '#B8860B', icon: 'currency_default' };
            default:
                return { color: '#DEB887', secondaryColor: '#8B7355', icon: 'generic' };
        }
    }

    private static generateSVGByType(iconType: string, color: string, secondaryColor: string, itemName: string): string {
        switch (iconType) {
            // EXPLORATION TOOLS
            case 'climbing_rope':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <path d="M8 5 Q15 12 22 5" stroke="${color}" stroke-width="4" fill="none"/>
                    <path d="M8 12 Q15 19 22 12" stroke="${color}" stroke-width="4" fill="none"/>
                    <path d="M8 19 Q15 26 22 19" stroke="${color}" stroke-width="4" fill="none"/>
                    <circle cx="8" cy="5" r="2" fill="${secondaryColor}"/>
                    <circle cx="22" cy="19" r="2" fill="${secondaryColor}"/>
                </svg>`;

            case 'grappling_hook':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="8" width="2" height="16" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <path d="M10 6 Q15 4 20 6 Q22 8 20 10 Q15 12 10 10 Q8 8 10 6" fill="${color}" stroke="#333" stroke-width="1"/>
                    <path d="M8 8 Q6 10 8 12" stroke="${color}" stroke-width="2" fill="none"/>
                    <path d="M22 8 Q24 10 22 12" stroke="${color}" stroke-width="2" fill="none"/>
                    <circle cx="15" cy="22" r="2" fill="${secondaryColor}"/>
                </svg>`;

            case 'spyglass':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="13" width="18" height="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="8" y="14" width="6" height="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <rect x="16" y="14" width="6" height="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="5" cy="15" r="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="25" cy="15" r="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            // INTRUSION TOOLS
            case 'lockpick':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="6" width="2" height="18" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="6" r="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="13,22 17,22 16,25 14,25" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="13" y="18" width="4" height="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'crowbar':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="5" y="14" width="20" height="3" fill="${color}" stroke="#333" stroke-width="1" transform="rotate(15 15 15)"/>
                    <polygon points="2,12 6,14 6,17 2,19" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="26" cy="18" r="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'skeleton_key':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="12" width="2" height="12" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="8" r="4" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="8" r="2" fill="none" stroke="#333" stroke-width="1"/>
                    <rect x="16" y="20" width="4" height="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="16" y="24" width="2" height="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            // TRADE GOODS
            case 'silk':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="6" y="8" width="18" height="14" rx="2" fill="${color}" stroke="#333" stroke-width="1"/>
                    <path d="M8 12 Q15 10 22 12" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <path d="M8 16 Q15 14 22 16" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <path d="M8 20 Q15 18 22 20" stroke="${secondaryColor}" stroke-width="2" fill="none"/>
                    <circle cx="12" cy="10" r="1" fill="${secondaryColor}"/>
                    <circle cx="18" cy="10" r="1" fill="${secondaryColor}"/>
                </svg>`;

            case 'gem':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="15,5 10,12 15,25 20,12" fill="${color}" stroke="#333" stroke-width="1"/>
                    <polygon points="15,5 12,10 15,15 18,10" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="10" r="1" fill="#FFFFFF" opacity="0.8"/>
                    <circle cx="13" cy="12" r="0.5" fill="#FFFFFF" opacity="0.6"/>
                    <circle cx="17" cy="8" r="0.5" fill="#FFFFFF" opacity="0.6"/>
                </svg>`;

            // SOCIAL ITEMS
            case 'perfume':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <ellipse cx="15" cy="20" rx="4" ry="6" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="8" width="4" height="12" fill="${color}" stroke="#333" stroke-width="1"/>
                    <rect x="12" y="6" width="6" height="3" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <path d="M15 8 Q12 5 18 5" stroke="${secondaryColor}" stroke-width="1" fill="none"/>
                    <circle cx="13" cy="4" r="0.5" fill="${secondaryColor}"/>
                    <circle cx="17" cy="4" r="0.5" fill="${secondaryColor}"/>
                </svg>`;

            case 'jewelry':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="15" cy="15" r="8" fill="none" stroke="${color}" stroke-width="2"/>
                    <circle cx="15" cy="8" r="3" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
                    <circle cx="8" cy="18" r="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="22" cy="18" r="2" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="22" r="2" fill="${color}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            // WORKER TOOLS
            case 'shovel':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="4" width="2" height="20" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <ellipse cx="15" cy="25" rx="4" ry="2" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
                    <rect x="13" y="4" width="4" height="3" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <circle cx="15" cy="10" r="1" fill="#333"/>
                </svg>`;

            case 'pickaxe':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <rect x="14" y="8" width="2" height="18" fill="${color}" stroke="#333" stroke-width="0.5"/>
                    <rect x="6" y="6" width="18" height="4" fill="${secondaryColor}" stroke="#333" stroke-width="1"/>
                    <polygon points="6,6 4,4 6,8" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <polygon points="24,6 26,4 24,8" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            // CURRENCY
            case 'gold_coin':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="15" cy="15" r="10" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="15" r="7" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">G</text>
                    <circle cx="15" cy="15" r="3" fill="none" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'silver_coin':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="15" cy="15" r="10" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="15" r="7" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">S</text>
                    <circle cx="15" cy="15" r="3" fill="none" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            case 'copper_coin':
                return `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="15" cy="15" r="10" fill="${color}" stroke="#333" stroke-width="1"/>
                    <circle cx="15" cy="15" r="7" fill="${secondaryColor}" stroke="#333" stroke-width="0.5"/>
                    <text x="15" y="18" text-anchor="middle" font-size="8" fill="#333">C</text>
                    <circle cx="15" cy="15" r="3" fill="none" stroke="#333" stroke-width="0.5"/>
                </svg>`;

            // DEFAULTS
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
