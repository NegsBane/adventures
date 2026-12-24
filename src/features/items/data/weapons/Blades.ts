/**
 * Swords, daggers and axes.
 *
 * Everything with an edge, which is most of what a party carries.
 *
 * Split out of `utils/WeaponIconGenerator.ts`, which held its whole table in one
 * method in front of the drawing. A registration function rather than a record, so
 * that the move changed nothing about any entry except the map it goes into.
 */

import { WeaponIconConfig } from '../../types/WeaponIcon';

export const registerBlades = (into: Map<string, WeaponIconConfig>): void => {
        // === SWORDS ===
        into.set('Longsword', {
            name: 'Longsword',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['cross-guard', 'pommel']
        });

        into.set('Shortsword', {
            name: 'Shortsword',
            primaryColor: '#C0C0C0',
            secondaryColor: '#654321',
            accentColor: '#CD853F',
            iconType: 'sword',
            specialFeatures: ['short-blade']
        });

        into.set('Broadsword', {
            name: 'Broadsword',
            primaryColor: '#B0C4DE',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['wide-blade', 'heavy-guard']
        });

        into.set('Greatsword', {
            name: 'Greatsword',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['two-handed', 'long-blade']
        });

        into.set('Claymore', {
            name: 'Claymore',
            primaryColor: '#778899',
            secondaryColor: '#556B2F',
            accentColor: '#DAA520',
            iconType: 'sword',
            specialFeatures: ['scottish', 'two-handed']
        });

        into.set('Bastard Sword', {
            name: 'Bastard Sword',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#B8860B',
            iconType: 'sword',
            specialFeatures: ['versatile', 'extended-grip']
        });

        into.set('Scimitar', {
            name: 'Scimitar',
            primaryColor: '#E6E6FA',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'sword',
            specialFeatures: ['curved', 'eastern']
        });

        into.set('Falchion', {
            name: 'Falchion',
            primaryColor: '#C0C0C0',
            secondaryColor: '#654321',
            accentColor: '#FF4500',
            iconType: 'sword',
            specialFeatures: ['cleaver-like', 'heavy-tip']
        });

        into.set('Sabre', {
            name: 'Sabre',
            primaryColor: '#F0F8FF',
            secondaryColor: '#000080',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['curved', 'military']
        });

        into.set('Katana', {
            name: 'Katana',
            primaryColor: '#E0E0E0',
            secondaryColor: '#000000',
            accentColor: '#DC143C',
            iconType: 'sword',
            specialFeatures: ['japanese', 'curved', 'tsuba']
        });

        into.set('Tachi', {
            name: 'Tachi',
            primaryColor: '#DCDCDC',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['japanese', 'longer-curve']
        });

        into.set('Rapier', {
            name: 'Rapier',
            primaryColor: '#F8F8FF',
            secondaryColor: '#4B0082',
            accentColor: '#C0C0C0',
            iconType: 'sword',
            specialFeatures: ['thin', 'complex-guard']
        });

        into.set('Estoc', {
            name: 'Estoc',
            primaryColor: '#DCDCDC',
            secondaryColor: '#696969',
            accentColor: '#A0A0A0',
            iconType: 'sword',
            specialFeatures: ['thrusting', 'no-edge']
        });

        into.set('Gladius', {
            name: 'Gladius',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'sword',
            specialFeatures: ['roman', 'short', 'broad']
        });

        into.set('Cutlass', {
            name: 'Cutlass',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'sword',
            specialFeatures: ['pirate', 'curved', 'basket-hilt']
        });

        // Magical Swords
        into.set('Demonblade', {
            name: 'Demonblade',
            primaryColor: '#8B0000',
            secondaryColor: '#000000',
            accentColor: '#FF0000',
            iconType: 'magical',
            specialFeatures: ['cursed', 'evil-aura', 'serrated']
        });

        into.set('Soulblade', {
            name: 'Soulblade',
            primaryColor: '#E6E6FA',
            secondaryColor: '#4B0082',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['ethereal', 'glowing', 'spirit']
        });

        into.set('Spirit Sword', {
            name: 'Spirit Sword',
            primaryColor: '#F0F8FF',
            secondaryColor: '#483D8B',
            accentColor: '#00CED1',
            iconType: 'magical',
            specialFeatures: ['ghostly', 'translucent']
        });

        into.set('Flame-forged Sword', {
            name: 'Flame-forged Sword',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['fire', 'glowing', 'flames']
        });

        into.set('Vorpal Sword', {
            name: 'Vorpal Sword',
            primaryColor: '#F0F8FF',
            secondaryColor: '#2F4F4F',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['magical', 'sharp', 'vorpal']
        });

        into.set('Moonrise Blade', {
            name: 'Moonrise Blade',
            primaryColor: '#F5F5DC',
            secondaryColor: '#483D8B',
            accentColor: '#E0E0E0',
            iconType: 'magical',
            specialFeatures: ['lunar', 'glowing', 'crescents']
        });

        into.set('Dawnlit Blade', {
            name: 'Dawnlit Blade',
            primaryColor: '#FFD700',
            secondaryColor: '#FF8C00',
            accentColor: '#FFFFFF',
            iconType: 'magical',
            specialFeatures: ['solar', 'brilliant', 'rays']
        });

        into.set('Runeblade', {
            name: 'Runeblade',
            primaryColor: '#C0C0C0',
            secondaryColor: '#2F4F4F',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['runes', 'inscribed', 'ancient']
        });

        into.set('Singing Sword', {
            name: 'Singing Sword',
            primaryColor: '#F0F8FF',
            secondaryColor: '#9370DB',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['musical', 'vibrating', 'notes']
        });

        // === DAGGERS & KNIVES ===
        into.set('Dagger', {
            name: 'Dagger',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#A0A0A0',
            iconType: 'dagger',
            specialFeatures: ['double-edge']
        });

        into.set('Dirk', {
            name: 'Dirk',
            primaryColor: '#DCDCDC',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B4513',
            iconType: 'dagger',
            specialFeatures: ['scottish', 'long']
        });

        into.set('Stiletto', {
            name: 'Stiletto',
            primaryColor: '#F8F8FF',
            secondaryColor: '#000000',
            accentColor: '#C0C0C0',
            iconType: 'dagger',
            specialFeatures: ['thin', 'needle-like']
        });

        into.set('Kris', {
            name: 'Kris',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'dagger',
            specialFeatures: ['wavy', 'serpentine', 'malaysian']
        });

        into.set('Parrying Dagger', {
            name: 'Parrying Dagger',
            primaryColor: '#E6E6FA',
            secondaryColor: '#4B0082',
            accentColor: '#FFD700',
            iconType: 'dagger',
            specialFeatures: ['side-guards', 'defensive']
        });

        into.set('Poisoned Fang Dagger', {
            name: 'Poisoned Fang Dagger',
            primaryColor: '#9ACD32',
            secondaryColor: '#8B4513',
            accentColor: '#00FF00',
            iconType: 'dagger',
            specialFeatures: ['poison', 'fang-shaped', 'dripping']
        });

        into.set('Shadow Dagger', {
            name: 'Shadow Dagger',
            primaryColor: '#2F2F2F',
            secondaryColor: '#000000',
            accentColor: '#483D8B',
            iconType: 'magical',
            specialFeatures: ['shadow', 'dark', 'stealth']
        });

        into.set('Bloodletting Knife', {
            name: 'Bloodletting Knife',
            primaryColor: '#8B0000',
            secondaryColor: '#654321',
            accentColor: '#DC143C',
            iconType: 'dagger',
            specialFeatures: ['medical', 'curved', 'blood']
        });

        into.set('Ritual Knife', {
            name: 'Ritual Knife',
            primaryColor: '#FFD700',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'dagger',
            specialFeatures: ['ceremonial', 'ornate', 'symbols']
        });

        // === AXES ===
        into.set('Handaxe', {
            name: 'Handaxe',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#A0A0A0',
            iconType: 'axe',
            specialFeatures: ['one-handed', 'simple']
        });

        into.set('Hatchet', {
            name: 'Hatchet',
            primaryColor: '#DCDCDC',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'axe',
            specialFeatures: ['tool', 'utility']
        });

        into.set('Battleaxe', {
            name: 'Battleaxe',
            primaryColor: '#C0C0C0',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'axe',
            specialFeatures: ['large-head', 'war']
        });

        into.set('Great Axe', {
            name: 'Great Axe',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'axe',
            specialFeatures: ['two-handed', 'massive']
        });

        into.set('Greataxe', {
            name: 'Greataxe',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#DC143C',
            iconType: 'axe',
            specialFeatures: ['enormous', 'heavy']
        });

        into.set('Double-bladed Axe', {
            name: 'Double-bladed Axe',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#FF4500',
            iconType: 'axe',
            specialFeatures: ['double-head', 'symmetrical']
        });

        into.set('Throwing Axe', {
            name: 'Throwing Axe',
            primaryColor: '#DCDCDC',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'axe',
            specialFeatures: ['balanced', 'throwing']
        });

        into.set('Rune-etched Axe', {
            name: 'Rune-etched Axe',
            primaryColor: '#C0C0C0',
            secondaryColor: '#2F4F4F',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['runes', 'magical', 'glowing']
        });

        into.set('Warshout Axe', {
            name: 'Warshout Axe',
            primaryColor: '#8B0000',
            secondaryColor: '#654321',
            accentColor: '#FF0000',
            iconType: 'magical',
            specialFeatures: ['cursed', 'rage', 'wild']
        });

        into.set('Thunder Axe', {
            name: 'Thunder Axe',
            primaryColor: '#4169E1',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFFF00',
            iconType: 'magical',
            specialFeatures: ['lightning', 'storm', 'electric']
        });

        into.set('Storm Axe', {
            name: 'Storm Axe',
            primaryColor: '#483D8B',
            secondaryColor: '#2F2F2F',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['weather', 'wind', 'tempest']
        });
};
