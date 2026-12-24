/**
 * Blunt weapons, polearms, staves and bows.
 *
 * The long ones: weapons that put distance between you and the thing.
 *
 * Split out of `utils/WeaponIconGenerator.ts`, which held its whole table in one
 * method in front of the drawing. A registration function rather than a record, so
 * that the move changed nothing about any entry except the map it goes into.
 */

import { WeaponIconConfig } from '../../types/WeaponIcon';

export const registerHafted = (into: Map<string, WeaponIconConfig>): void => {
        // === BLUNT WEAPONS ===
        into.set('Mace', {
            name: 'Mace',
            primaryColor: '#808080',
            secondaryColor: '#654321',
            accentColor: '#A0A0A0',
            iconType: 'mace',
            specialFeatures: ['spiked', 'heavy']
        });

        into.set('Morningstar', {
            name: 'Morningstar',
            primaryColor: '#696969',
            secondaryColor: '#8B4513',
            accentColor: '#C0C0C0',
            iconType: 'mace',
            specialFeatures: ['spiked-ball', 'chain']
        });

        into.set('Flail', {
            name: 'Flail',
            primaryColor: '#778899',
            secondaryColor: '#654321',
            accentColor: '#8B0000',
            iconType: 'mace',
            specialFeatures: ['chain', 'swinging']
        });

        into.set('Warhammer', {
            name: 'Warhammer',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#FFD700',
            iconType: 'mace',
            specialFeatures: ['hammer-head', 'spike']
        });

        into.set('Maul', {
            name: 'Maul',
            primaryColor: '#696969',
            secondaryColor: '#8B4513',
            accentColor: '#654321',
            iconType: 'mace',
            specialFeatures: ['massive', 'two-handed']
        });

        into.set('Scepter', {
            name: 'Scepter',
            primaryColor: '#FFD700',
            secondaryColor: '#8B4513',
            accentColor: '#FF6347',
            iconType: 'staff',
            specialFeatures: ['royal', 'ornate', 'gem']
        });

        into.set('Bonecrusher', {
            name: 'Bonecrusher',
            primaryColor: '#F5F5DC',
            secondaryColor: '#8B4513',
            accentColor: '#8B0000',
            iconType: 'mace',
            specialFeatures: ['bone', 'massive', 'cursed']
        });

        // === POLEARMS & SPEARS ===
        into.set('Spear', {
            name: 'Spear',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#A0A0A0',
            iconType: 'spear',
            specialFeatures: ['long-reach']
        });

        into.set('Javelin', {
            name: 'Javelin',
            primaryColor: '#DCDCDC',
            secondaryColor: '#654321',
            accentColor: '#8B4513',
            iconType: 'spear',
            specialFeatures: ['throwing', 'light']
        });

        into.set('Pike', {
            name: 'Pike',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#C0C0C0',
            iconType: 'spear',
            specialFeatures: ['very-long', 'formation']
        });

        into.set('Halberd', {
            name: 'Halberd',
            primaryColor: '#C0C0C0',
            secondaryColor: '#8B4513',
            accentColor: '#8B0000',
            iconType: 'spear',
            specialFeatures: ['axe-blade', 'hook', 'spike']
        });

        into.set('Glaive', {
            name: 'Glaive',
            primaryColor: '#E6E6FA',
            secondaryColor: '#654321',
            accentColor: '#FF4500',
            iconType: 'spear',
            specialFeatures: ['blade-tip', 'slashing']
        });

        into.set('Naginata', {
            name: 'Naginata',
            primaryColor: '#F0F8FF',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'spear',
            specialFeatures: ['japanese', 'curved-blade']
        });

        into.set('Bardiche', {
            name: 'Bardiche',
            primaryColor: '#696969',
            secondaryColor: '#2F4F4F',
            accentColor: '#8B0000',
            iconType: 'spear',
            specialFeatures: ['large-axe-head', 'cleaving']
        });

        into.set('Trident', {
            name: 'Trident',
            primaryColor: '#4682B4',
            secondaryColor: '#8B4513',
            accentColor: '#00CED1',
            iconType: 'spear',
            specialFeatures: ['three-prongs', 'aquatic', 'divine']
        });

        into.set('Lance', {
            name: 'Lance',
            primaryColor: '#C0C0C0',
            secondaryColor: '#654321',
            accentColor: '#FF6347',
            iconType: 'spear',
            specialFeatures: ['mounted', 'cavalry', 'couched']
        });

        into.set('Dragon-slaying Spear', {
            name: 'Dragon-slaying Spear',
            primaryColor: '#FFD700',
            secondaryColor: '#8B0000',
            accentColor: '#FF4500',
            iconType: 'magical',
            specialFeatures: ['dragon-slaying', 'blessed', 'glowing']
        });

        into.set('Soul-piercer', {
            name: 'Soul-piercer',
            primaryColor: '#E6E6FA',
            secondaryColor: '#483D8B',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['ethereal', 'soul-damage', 'ghostly']
        });

        // === STAVES ===
        into.set('Wooden Staff', {
            name: 'Wooden Staff',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'staff',
            specialFeatures: ['simple', 'natural']
        });

        into.set('Arcane Staff', {
            name: 'Arcane Staff',
            primaryColor: '#4B0082',
            secondaryColor: '#2F2F2F',
            accentColor: '#9370DB',
            iconType: 'staff',
            specialFeatures: ['magical', 'crystals', 'runes']
        });

        into.set('Crystal Staff', {
            name: 'Crystal Staff',
            primaryColor: '#E0FFFF',
            secondaryColor: '#C0C0C0',
            accentColor: '#00BFFF',
            iconType: 'staff',
            specialFeatures: ['crystal', 'translucent', 'refracting']
        });

        into.set('Elemental Staff', {
            name: 'Elemental Staff',
            primaryColor: '#FF4500',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'staff',
            specialFeatures: ['fire', 'elemental', 'energy']
        });

        into.set('Staff of Necromancy', {
            name: 'Staff of Necromancy',
            primaryColor: '#2F2F2F',
            secondaryColor: '#654321',
            accentColor: '#8B0000',
            iconType: 'staff',
            specialFeatures: ['necromancy', 'skull', 'dark']
        });

        into.set('Staff of Life', {
            name: 'Staff of Life',
            primaryColor: '#228B22',
            secondaryColor: '#8B4513',
            accentColor: '#90EE90',
            iconType: 'staff',
            specialFeatures: ['life', 'healing', 'nature']
        });

        into.set('Staff of Time', {
            name: 'Staff of Time',
            primaryColor: '#4169E1',
            secondaryColor: '#C0C0C0',
            accentColor: '#FFD700',
            iconType: 'staff',
            specialFeatures: ['time', 'clock', 'temporal']
        });

        into.set('Staff of the Ninth Tower', {
            name: 'Staff of the Ninth Tower',
            primaryColor: '#9370DB',
            secondaryColor: '#FFD700',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['tower', 'powerful', 'multi-orb']
        });

        // === BOWS ===
        into.set('Shortbow', {
            name: 'Shortbow',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#D2691E',
            iconType: 'bow',
            specialFeatures: ['compact', 'simple']
        });

        into.set('Longbow', {
            name: 'Longbow',
            primaryColor: '#A0522D',
            secondaryColor: '#654321',
            accentColor: '#DEB887',
            iconType: 'bow',
            specialFeatures: ['tall', 'english']
        });

        into.set('Recurve Bow', {
            name: 'Recurve Bow',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#CD853F',
            iconType: 'bow',
            specialFeatures: ['recurved', 'powerful']
        });

        into.set('Elven Bow', {
            name: 'Elven Bow',
            primaryColor: '#DEB887',
            secondaryColor: '#228B22',
            accentColor: '#FFD700',
            iconType: 'bow',
            specialFeatures: ['elven', 'elegant', 'inscribed']
        });

        into.set('Composite Bow', {
            name: 'Composite Bow',
            primaryColor: '#F4A460',
            secondaryColor: '#8B4513',
            accentColor: '#DAA520',
            iconType: 'bow',
            specialFeatures: ['composite', 'horn', 'sinew']
        });

        into.set('Magical Bow', {
            name: 'Magical Bow',
            primaryColor: '#9370DB',
            secondaryColor: '#4B0082',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['magical', 'glowing', 'ethereal']
        });

        into.set('Bow of Fire', {
            name: 'Bow of Fire',
            primaryColor: '#FF4500',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['fire', 'flaming', 'burning']
        });

        into.set('Bow of Frost', {
            name: 'Bow of Frost',
            primaryColor: '#E0FFFF',
            secondaryColor: '#4682B4',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['frost', 'icy', 'crystalline']
        });

        into.set('Bow of Lightning', {
            name: 'Bow of Lightning',
            primaryColor: '#FFFF00',
            secondaryColor: '#4169E1',
            accentColor: '#00FFFF',
            iconType: 'magical',
            specialFeatures: ['lightning', 'electric', 'stormy']
        });

        into.set('Soulstring Bow', {
            name: 'Soulstring Bow',
            primaryColor: '#E6E6FA',
            secondaryColor: '#483D8B',
            accentColor: '#9370DB',
            iconType: 'magical',
            specialFeatures: ['soul', 'ethereal', 'ghostly']
        });

        into.set('Moonbow', {
            name: 'Moonbow',
            primaryColor: '#F5F5DC',
            secondaryColor: '#483D8B',
            accentColor: '#E0E0E0',
            iconType: 'magical',
            specialFeatures: ['lunar', 'crescent', 'silvery']
        });

        into.set('Starbow', {
            name: 'Starbow',
            primaryColor: '#191970',
            secondaryColor: '#000080',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['stellar', 'cosmic', 'starlight']
        });

        // === CROSSBOWS ===
        into.set('Light Crossbow', {
            name: 'Light Crossbow',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#C0C0C0',
            iconType: 'bow',
            specialFeatures: ['mechanical', 'compact']
        });

        into.set('Heavy Crossbow', {
            name: 'Heavy Crossbow',
            primaryColor: '#2F4F4F',
            secondaryColor: '#654321',
            accentColor: '#708090',
            iconType: 'bow',
            specialFeatures: ['heavy', 'powerful', 'steel']
        });

        into.set('Hand Crossbow', {
            name: 'Hand Crossbow',
            primaryColor: '#8B4513',
            secondaryColor: '#654321',
            accentColor: '#A0522D',
            iconType: 'bow',
            specialFeatures: ['pistol', 'one-handed', 'small']
        });

        into.set('Repeating Crossbow', {
            name: 'Repeating Crossbow',
            primaryColor: '#696969',
            secondaryColor: '#8B4513',
            accentColor: '#FFD700',
            iconType: 'bow',
            specialFeatures: ['magazine', 'repeating', 'mechanical']
        });

        into.set('Dragonbone Crossbow', {
            name: 'Dragonbone Crossbow',
            primaryColor: '#F5F5DC',
            secondaryColor: '#8B0000',
            accentColor: '#FFD700',
            iconType: 'magical',
            specialFeatures: ['dragon-bone', 'powerful', 'ancient']
        });

        into.set('Rune-fired Crossbow', {
            name: 'Rune-fired Crossbow',
            primaryColor: '#708090',
            secondaryColor: '#2F4F4F',
            accentColor: '#00BFFF',
            iconType: 'magical',
            specialFeatures: ['runic', 'magical', 'glowing']
        });
};
