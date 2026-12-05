/**
 * Weapon Image Updater
 * Updates all weapons in the default items list with generated SVG icons
 */

import { WeaponIconGenerator } from './WeaponIconGenerator';
import { EnhancedItemStorage } from './EnhancedItemStorage';

export class WeaponImageUpdater {
    /**
     * Updates all weapons with generated icons
     */
    static async updateAllWeaponImages(): Promise<void> {
        try {
            console.log('🎨 Starting weapon image generation...');

            // Initialize the weapon icon generator
            WeaponIconGenerator.initializeWeaponConfigs();

            // Get all current items
            const items = await EnhancedItemStorage.loadItems();
            console.log(`📦 Found ${items.length} items to process`);

            // Filter weapons and update them with generated icons
            let updatedCount = 0;
            for (const item of items) {
                if (item.category === 'Weapon') {
                    const iconSvg = WeaponIconGenerator.generateWeaponSVG(item.name);
                    const base64Image = WeaponIconGenerator.convertSVGToBase64(iconSvg);

                    const updatedItem = {
                        ...item,
                        image: base64Image
                    };

                    await EnhancedItemStorage.updateItem(updatedItem);
                    updatedCount++;

                    console.log(`🗡️  Generated icon for: ${item.name}`);
                }
            }

            console.log(`✅ Successfully updated ${updatedCount} weapons with unique icons!`);

        } catch (error) {
            console.error('❌ Error updating weapon images:', error);
            throw error;
        }
    }

    /**
     * Generates a preview of all weapon icons for testing
     */
    static generateIconPreview(): string {
        WeaponIconGenerator.initializeWeaponConfigs();
        const weaponIcons = WeaponIconGenerator.generateAllWeaponIcons();

        let html = `
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; padding: 20px;">
    `;

        for (const [weaponName, iconData] of weaponIcons) {
            html += `
        <div style="border: 1px solid #ccc; padding: 10px; text-align: center; border-radius: 8px;">
          <img src="${iconData}" alt="${weaponName}" style="width: 30px; height: 30px; margin-bottom: 8px;" />
          <div style="font-size: 12px; font-weight: bold;">${weaponName}</div>
        </div>
      `;
        }

        html += `</div>`;

        return html;
    }

    /**
     * Updates a single weapon with a generated icon
     */
    static async updateSingleWeapon(weaponName: string): Promise<void> {
        try {
            WeaponIconGenerator.initializeWeaponConfigs();

            const items = await EnhancedItemStorage.loadItems();
            const weaponItem = items.find(item => item.name === weaponName && item.category === 'Weapon');

            if (!weaponItem) {
                throw new Error(`Weapon "${weaponName}" not found`);
            }

            const iconSvg = WeaponIconGenerator.generateWeaponSVG(weaponName);
            const base64Image = WeaponIconGenerator.convertSVGToBase64(iconSvg);

            const updatedItem = {
                ...weaponItem,
                image: base64Image
            };

            await EnhancedItemStorage.updateItem(updatedItem);

            console.log(`✅ Updated icon for: ${weaponName}`);

        } catch (error) {
            console.error(`❌ Error updating weapon "${weaponName}":`, error);
            throw error;
        }
    }

    /**
     * Get statistics about weapon icons
     */
    static async getWeaponIconStats(): Promise<{
        totalWeapons: number;
        weaponsWithIcons: number;
        weaponsWithoutIcons: number;
        coverage: number;
    }> {
        const items = await EnhancedItemStorage.loadItems();
        const weapons = items.filter(item => item.category === 'Weapon');
        const weaponsWithIcons = weapons.filter(weapon => weapon.image);

        return {
            totalWeapons: weapons.length,
            weaponsWithIcons: weaponsWithIcons.length,
            weaponsWithoutIcons: weapons.length - weaponsWithIcons.length,
            coverage: Math.round((weaponsWithIcons.length / weapons.length) * 100)
        };
    }
}
