/**
 * Tests for ArmorIconGenerator
 */

import { ArmorIconGenerator } from '../ArmorIconGenerator';

describe('ArmorIconGenerator', () => {
    beforeAll(() => {
        ArmorIconGenerator.initializeArmorConfigs();
    });

    describe('generateArmorSVG', () => {
        it('should generate SVG for known armor items', () => {
            const knownArmors = [
                'Buckler',
                'Chainmail',
                'Great Helm',
                'Gauntlets',
                'Full Plate',
                'Samurai Armor'
            ];

            knownArmors.forEach(armor => {
                const svg = ArmorIconGenerator.generateArmorSVG(armor);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
                expect(svg).toContain('</svg>');
                expect(svg).toContain('width="30"');
                expect(svg).toContain('height="30"');
            });
        });

        it('should generate default SVG for unknown armor', () => {
            const svg = ArmorIconGenerator.generateArmorSVG('Unknown Armor');
            expect(svg).toBeTruthy();
            expect(svg).toContain('<svg');
            expect(svg).toContain('</svg>');
            expect(svg).toContain('Generic armor');
        });

        it('should generate different SVGs for different armor types', () => {
            const shieldSvg = ArmorIconGenerator.generateArmorSVG('Buckler');
            const helmetSvg = ArmorIconGenerator.generateArmorSVG('Great Helm');
            const armorSvg = ArmorIconGenerator.generateArmorSVG('Chainmail');

            expect(shieldSvg).not.toBe(helmetSvg);
            expect(helmetSvg).not.toBe(armorSvg);
            expect(shieldSvg).not.toBe(armorSvg);
        });
    });

    describe('convertSVGToBase64', () => {
        it('should convert SVG string to base64 data URL', () => {
            const svg = '<svg><rect/></svg>';
            const base64 = ArmorIconGenerator.convertSVGToBase64(svg);

            expect(base64).toMatch(/^data:image\/svg\+xml;base64,/);
            expect(base64.length).toBeGreaterThan(30);
        });
    });

    describe('generateAllArmorIcons', () => {
        it('should generate icons for all configured armors', () => {
            const iconMap = ArmorIconGenerator.generateAllArmorIcons();

            expect(iconMap.size).toBeGreaterThan(0);

            // Test some specific armors
            expect(iconMap.has('Buckler')).toBe(true);
            expect(iconMap.has('Chainmail')).toBe(true);
            expect(iconMap.has('Great Helm')).toBe(true);

            // All values should be base64 data URLs
            iconMap.forEach((icon) => {
                expect(icon).toMatch(/^data:image\/svg\+xml;base64,/);
            });
        });
    });

    describe('armor categories', () => {
        it('should handle shield armors correctly', () => {
            const shields = ['Buckler', 'Round Shield', 'Heater Shield', 'Tower Shield'];

            shields.forEach(shield => {
                const svg = ArmorIconGenerator.generateArmorSVG(shield);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
            });
        });

        it('should handle helmet armors correctly', () => {
            const helmets = ['Great Helm', 'Bascinet', 'Armet', 'Close Helm'];

            helmets.forEach(helmet => {
                const svg = ArmorIconGenerator.generateArmorSVG(helmet);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
            });
        });

        it('should handle body armors correctly', () => {
            const bodyArmors = ['Chainmail', 'Plate Mail', 'Leather Armor', 'Studded Leather'];

            bodyArmors.forEach(armor => {
                const svg = ArmorIconGenerator.generateArmorSVG(armor);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
            });
        });

        it('should handle limb armors correctly', () => {
            const limbArmors = ['Gauntlets', 'Greaves', 'Pauldrons', 'Sabatons'];

            limbArmors.forEach(armor => {
                const svg = ArmorIconGenerator.generateArmorSVG(armor);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
            });
        });

        it('should handle full suit armors correctly', () => {
            const fullSuits = ['Full Plate', 'Samurai Armor', 'Power Armor'];

            fullSuits.forEach(armor => {
                const svg = ArmorIconGenerator.generateArmorSVG(armor);
                expect(svg).toBeTruthy();
                expect(svg).toContain('<svg');
            });
        });
    });
});
