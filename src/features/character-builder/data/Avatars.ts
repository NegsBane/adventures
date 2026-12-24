import { Avatar } from '../types/Character';

// SVG-based 30x30px avatars for different character types
export const AVATARS: Avatar[] = [
  // Human avatars
  {
    id: 'human_warrior',
    name: 'Human Warrior',
    category: 'human',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f5deb3"/>
      <circle cx="15" cy="12" r="6" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="3" fill="#8B4513"/>
      <circle cx="13" cy="10" r="1" fill="#000"/>
      <circle cx="17" cy="10" r="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#4682b4"/>
      <rect x="10" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="17" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="12" y="15" width="6" height="5" fill="#deb887"/>
    </svg>`
  },
  {
    id: 'human_mage',
    name: 'Human Mage',
    category: 'human',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f5deb3"/>
      <circle cx="15" cy="12" r="6" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="4" fill="#654321"/>
      <circle cx="13" cy="10" r="1" fill="#000"/>
      <circle cx="17" cy="10" r="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#800080"/>
      <rect x="10" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="17" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="12" y="15" width="6" height="5" fill="#deb887"/>
      <circle cx="15" cy="6" r="2" fill="#ffd700"/>
    </svg>`
  },
  {
    id: 'human_rogue',
    name: 'Human Rogue',
    category: 'human',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f5deb3"/>
      <circle cx="15" cy="12" r="6" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="3" fill="#2f4f4f"/>
      <circle cx="13" cy="10" r="1" fill="#000"/>
      <circle cx="17" cy="10" r="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#2f4f4f"/>
      <rect x="10" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="17" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="12" y="15" width="6" height="5" fill="#deb887"/>
      <polygon points="12,6 15,3 18,6" fill="#2f4f4f"/>
    </svg>`
  },

  // Elf avatars
  {
    id: 'elf_archer',
    name: 'Elf Archer',
    category: 'elf',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f0fff0"/>
      <circle cx="15" cy="12" r="6" fill="#faebd7"/>
      <rect x="12" y="8" width="6" height="4" fill="#daa520"/>
      <circle cx="13" cy="10" r="1" fill="#228b22"/>
      <circle cx="17" cy="10" r="1" fill="#228b22"/>
      <polygon points="9,8 12,5 12,11" fill="#faebd7"/>
      <polygon points="21,8 18,5 18,11" fill="#faebd7"/>
      <rect x="8" y="18" width="14" height="12" fill="#228b22"/>
      <rect x="10" y="20" width="3" height="8" fill="#faebd7"/>
      <rect x="17" y="20" width="3" height="8" fill="#faebd7"/>
      <rect x="12" y="15" width="6" height="5" fill="#faebd7"/>
    </svg>`
  },
  {
    id: 'elf_wizard',
    name: 'Elf Wizard',
    category: 'elf',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f0fff0"/>
      <circle cx="15" cy="12" r="6" fill="#faebd7"/>
      <rect x="12" y="8" width="6" height="4" fill="#c0c0c0"/>
      <circle cx="13" cy="10" r="1" fill="#4169e1"/>
      <circle cx="17" cy="10" r="1" fill="#4169e1"/>
      <polygon points="9,8 12,5 12,11" fill="#faebd7"/>
      <polygon points="21,8 18,5 18,11" fill="#faebd7"/>
      <rect x="8" y="18" width="14" height="12" fill="#4169e1"/>
      <rect x="10" y="20" width="3" height="8" fill="#faebd7"/>
      <rect x="17" y="20" width="3" height="8" fill="#faebd7"/>
      <rect x="12" y="15" width="6" height="5" fill="#faebd7"/>
      <circle cx="15" cy="5" r="3" fill="#ffd700"/>
    </svg>`
  },

  // Dwarf avatars
  {
    id: 'dwarf_fighter',
    name: 'Dwarf Fighter',
    category: 'dwarf',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#deb887"/>
      <circle cx="15" cy="12" r="6" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="3" fill="#8b4513"/>
      <circle cx="13" cy="10" r="1" fill="#000"/>
      <circle cx="17" cy="10" r="1" fill="#000"/>
      <rect x="10" y="14" width="10" height="4" fill="#8b4513"/>
      <rect x="8" y="18" width="14" height="12" fill="#696969"/>
      <rect x="11" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="16" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="13" y="15" width="4" height="5" fill="#deb887"/>
      <rect x="12" y="5" width="6" height="3" fill="#696969"/>
    </svg>`
  },
  {
    id: 'dwarf_cleric',
    name: 'Dwarf Cleric',
    category: 'dwarf',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#deb887"/>
      <circle cx="15" cy="12" r="6" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="3" fill="#654321"/>
      <circle cx="13" cy="10" r="1" fill="#000"/>
      <circle cx="17" cy="10" r="1" fill="#000"/>
      <rect x="10" y="14" width="10" height="4" fill="#654321"/>
      <rect x="8" y="18" width="14" height="12" fill="#ffffff"/>
      <rect x="11" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="16" y="20" width="3" height="8" fill="#deb887"/>
      <rect x="13" y="15" width="4" height="5" fill="#deb887"/>
      <polygon points="15,3 12,6 18,6" fill="#ffd700"/>
      <rect x="14" y="5" width="2" height="4" fill="#ffd700"/>
    </svg>`
  },

  // Halfling avatars
  {
    id: 'halfling_rogue',
    name: 'Halfling Rogue',
    category: 'halfling',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f5deb3"/>
      <circle cx="15" cy="14" r="5" fill="#deb887"/>
      <rect x="13" y="11" width="4" height="3" fill="#8b4513"/>
      <circle cx="13" cy="12" r="1" fill="#000"/>
      <circle cx="17" cy="12" r="1" fill="#000"/>
      <rect x="9" y="19" width="12" height="11" fill="#8b4513"/>
      <rect x="11" y="21" width="2" height="7" fill="#deb887"/>
      <rect x="17" y="21" width="2" height="7" fill="#deb887"/>
      <rect x="13" y="17" width="4" height="4" fill="#deb887"/>
    </svg>`
  },
  {
    id: 'halfling_bard',
    name: 'Halfling Bard',
    category: 'halfling',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f5deb3"/>
      <circle cx="15" cy="14" r="5" fill="#deb887"/>
      <rect x="13" y="11" width="4" height="3" fill="#daa520"/>
      <circle cx="13" cy="12" r="1" fill="#000"/>
      <circle cx="17" cy="12" r="1" fill="#000"/>
      <rect x="9" y="19" width="12" height="11" fill="#32cd32"/>
      <rect x="11" y="21" width="2" height="7" fill="#deb887"/>
      <rect x="17" y="21" width="2" height="7" fill="#deb887"/>
      <rect x="13" y="17" width="4" height="4" fill="#deb887"/>
      <circle cx="12" cy="8" r="1" fill="#ff6347"/>
    </svg>`
  },

  // Orc avatars
  {
    id: 'orc_barbarian',
    name: 'Orc Barbarian',
    category: 'orc',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#228b22"/>
      <circle cx="15" cy="12" r="6" fill="#228b22"/>
      <rect x="12" y="8" width="6" height="3" fill="#000"/>
      <circle cx="13" cy="10" r="1" fill="#ff0000"/>
      <circle cx="17" cy="10" r="1" fill="#ff0000"/>
      <polygon points="12,11 13,8 14,11" fill="#fff"/>
      <polygon points="16,11 17,8 18,11" fill="#fff"/>
      <rect x="8" y="18" width="14" height="12" fill="#8b4513"/>
      <rect x="10" y="20" width="3" height="8" fill="#228b22"/>
      <rect x="17" y="20" width="3" height="8" fill="#228b22"/>
      <rect x="12" y="15" width="6" height="5" fill="#228b22"/>
    </svg>`
  },

  // MONSTER AVATARS - UNDEAD
  {
    id: 'zombie',
    name: 'Zombie',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f2f2f"/>
      <circle cx="15" cy="12" r="6" fill="#9acd32"/>
      <rect x="12" y="8" width="6" height="3" fill="#556b2f"/>
      <circle cx="13" cy="10" r="1" fill="#ff0000"/>
      <circle cx="17" cy="10" r="1" fill="#ff0000"/>
      <rect x="14" y="13" width="2" height="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#8b7355"/>
      <rect x="10" y="20" width="3" height="8" fill="#9acd32"/>
      <rect x="17" y="20" width="3" height="8" fill="#9acd32"/>
      <rect x="12" y="15" width="6" height="5" fill="#9acd32"/>
      <rect x="5" y="22" width="2" height="3" fill="#8b7355"/>
      <rect x="23" y="25" width="2" height="2" fill="#8b7355"/>
    </svg>`
  },
  {
    id: 'skeleton_warrior',
    name: 'Skeleton Warrior',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#1a1a1a"/>
      <circle cx="15" cy="12" r="6" fill="#f5f5dc"/>
      <circle cx="13" cy="10" r="1.5" fill="#000"/>
      <circle cx="17" cy="10" r="1.5" fill="#000"/>
      <rect x="14" y="13" width="2" height="2" fill="#000"/>
      <rect x="12" y="16" width="6" height="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#696969"/>
      <rect x="10" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="17" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="12" y="15" width="6" height="5" fill="#f5f5dc"/>
      <rect x="25" y="10" width="3" height="8" fill="#c0c0c0"/>
      <circle cx="26" cy="8" r="1" fill="#c0c0c0"/>
    </svg>`
  },
  {
    id: 'skeleton_archer',
    name: 'Skeleton Archer',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#1a1a1a"/>
      <circle cx="15" cy="12" r="6" fill="#f5f5dc"/>
      <circle cx="13" cy="10" r="1.5" fill="#000"/>
      <circle cx="17" cy="10" r="1.5" fill="#000"/>
      <rect x="14" y="13" width="2" height="2" fill="#000"/>
      <rect x="12" y="16" width="6" height="1" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#654321"/>
      <rect x="10" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="17" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="12" y="15" width="6" height="5" fill="#f5f5dc"/>
      <rect x="23" y="8" width="5" height="1" fill="#8b4513"/>
      <rect x="23" y="12" width="1" height="6" fill="#8b4513"/>
      <polygon points="26,6 28,8 26,10" fill="#daa520"/>
    </svg>`
  },
  {
    id: 'wight',
    name: 'Wight',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#000"/>
      <circle cx="15" cy="12" r="6" fill="#2f4f4f"/>
      <circle cx="13" cy="10" r="1" fill="#00ffff"/>
      <circle cx="17" cy="10" r="1" fill="#00ffff"/>
      <rect x="14" y="13" width="2" height="1" fill="#00ffff"/>
      <rect x="8" y="18" width="14" height="12" fill="#4169e1"/>
      <rect x="10" y="20" width="3" height="8" fill="#2f4f4f"/>
      <rect x="17" y="20" width="3" height="8" fill="#2f4f4f"/>
      <rect x="12" y="15" width="6" height="5" fill="#2f4f4f"/>
      <circle cx="15" cy="5" r="2" fill="#00ffff" opacity="0.7"/>
      <rect x="7" y="15" width="2" height="2" fill="#00ffff" opacity="0.5"/>
      <rect x="21" y="17" width="2" height="2" fill="#00ffff" opacity="0.5"/>
    </svg>`
  },
  {
    id: 'ghoul',
    name: 'Ghoul',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f2f2f"/>
      <circle cx="15" cy="12" r="6" fill="#708090"/>
      <rect x="11" y="8" width="8" height="4" fill="#2f4f4f"/>
      <circle cx="13" cy="10" r="1" fill="#ff4500"/>
      <circle cx="17" cy="10" r="1" fill="#ff4500"/>
      <polygon points="14,13 15,15 16,13" fill="#000"/>
      <polygon points="12,16 14,17 16,17 18,16" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#556b2f"/>
      <rect x="10" y="20" width="3" height="8" fill="#708090"/>
      <rect x="17" y="20" width="3" height="8" fill="#708090"/>
      <rect x="12" y="15" width="6" height="5" fill="#708090"/>
      <polygon points="9,19 11,17 9,17" fill="#708090"/>
      <polygon points="21,19 19,17 21,17" fill="#708090"/>
    </svg>`
  },
  {
    id: 'revenant',
    name: 'Revenant',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#191970"/>
      <circle cx="15" cy="12" r="6" fill="#483d8b"/>
      <rect x="12" y="8" width="6" height="4" fill="#2f2f2f"/>
      <circle cx="13" cy="10" r="1" fill="#ffd700"/>
      <circle cx="17" cy="10" r="1" fill="#ffd700"/>
      <rect x="14" y="13" width="2" height="2" fill="#ffd700"/>
      <rect x="8" y="18" width="14" height="12" fill="#4682b4"/>
      <rect x="10" y="20" width="3" height="8" fill="#483d8b"/>
      <rect x="17" y="20" width="3" height="8" fill="#483d8b"/>
      <rect x="12" y="15" width="6" height="5" fill="#483d8b"/>
      <rect x="24" y="12" width="4" height="1" fill="#c0c0c0"/>
      <circle cx="26" cy="11" r="1" fill="#c0c0c0"/>
      <circle cx="15" cy="4" r="3" fill="#ffd700" opacity="0.6"/>
    </svg>`
  },
  {
    id: 'wraith',
    name: 'Wraith',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#000"/>
      <circle cx="15" cy="12" r="6" fill="#2f2f2f" opacity="0.8"/>
      <circle cx="13" cy="10" r="1.5" fill="#ff69b4"/>
      <circle cx="17" cy="10" r="1.5" fill="#ff69b4"/>
      <path d="M10 18 Q15 14 20 18 Q18 25 15 28 Q12 25 10 18" fill="#2f2f2f" opacity="0.6"/>
      <circle cx="15" cy="5" r="4" fill="#ff69b4" opacity="0.4"/>
      <circle cx="8" cy="15" r="2" fill="#ff69b4" opacity="0.3"/>
      <circle cx="22" cy="17" r="2" fill="#ff69b4" opacity="0.3"/>
      <path d="M5 20 Q15 16 25 20" stroke="#ff69b4" stroke-width="1" fill="none" opacity="0.5"/>
    </svg>`
  },
  {
    id: 'lich',
    name: 'Lich',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#000"/>
      <circle cx="15" cy="12" r="6" fill="#f5f5dc"/>
      <rect x="10" y="8" width="10" height="5" fill="#4b0082"/>
      <circle cx="13" cy="10" r="1" fill="#ff0000"/>
      <circle cx="17" cy="10" r="1" fill="#ff0000"/>
      <rect x="14" y="13" width="2" height="2" fill="#000"/>
      <rect x="8" y="18" width="14" height="12" fill="#4b0082"/>
      <rect x="10" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="17" y="20" width="3" height="8" fill="#f5f5dc"/>
      <rect x="12" y="15" width="6" height="5" fill="#f5f5dc"/>
      <circle cx="15" cy="3" r="3" fill="#ffd700"/>
      <polygon points="14,3 15,1 16,3" fill="#ffd700"/>
      <circle cx="4" cy="12" r="2" fill="#00ffff" opacity="0.7"/>
      <circle cx="26" cy="15" r="2" fill="#00ffff" opacity="0.7"/>
      <rect x="23" y="8" width="5" height="1" fill="#8b4513"/>
      <circle cx="25" cy="6" r="1" fill="#ffd700"/>
    </svg>`
  },

  // DRACONIC CREATURES
  {
    id: 'dragon',
    name: 'Dragon',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#8b0000"/>
      <ellipse cx="15" cy="15" rx="8" ry="6" fill="#dc143c"/>
      <path d="M7 15 Q15 8 23 15 Q15 22 7 15" fill="#b22222"/>
      <circle cx="12" cy="12" r="2" fill="#ffd700"/>
      <circle cx="18" cy="12" r="2" fill="#ffd700"/>
      <circle cx="12" cy="12" r="1" fill="#000"/>
      <circle cx="18" cy="12" r="1" fill="#000"/>
      <polygon points="15,18 13,20 17,20" fill="#000"/>
      <polygon points="10,20 12,22 14,20" fill="#000"/>
      <polygon points="16,20 18,22 20,20" fill="#000"/>
      <path d="M5 10 Q10 5 15 10" fill="#dc143c"/>
      <path d="M15 10 Q20 5 25 10" fill="#dc143c"/>
      <polygon points="15,8 16,4 17,8" fill="#ffd700"/>
      <polygon points="13,9 14,5 15,9" fill="#ffd700"/>
      <polygon points="17,9 18,5 19,9" fill="#ffd700"/>
    </svg>`
  },
  {
    id: 'wyvern',
    name: 'Wyvern',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f4f4f"/>
      <ellipse cx="15" cy="16" rx="6" ry="8" fill="#228b22"/>
      <circle cx="13" cy="12" r="1.5" fill="#ffd700"/>
      <circle cx="17" cy="12" r="1.5" fill="#ffd700"/>
      <circle cx="13" cy="12" r="0.5" fill="#000"/>
      <circle cx="17" cy="12" r="0.5" fill="#000"/>
      <polygon points="15,15 13,17 17,17" fill="#000"/>
      <path d="M5 12 Q12 8 15 12" fill="#228b22"/>
      <path d="M15 12 Q18 8 25 12" fill="#228b22"/>
      <rect x="12" y="22" width="2" height="6" fill="#228b22"/>
      <rect x="16" y="22" width="2" height="6" fill="#228b22"/>
      <ellipse cx="15" cy="25" rx="4" ry="2" fill="#8b008b"/>
      <polygon points="14,27 15,29 16,27" fill="#8b008b"/>
    </svg>`
  },
  {
    id: 'drake',
    name: 'Drake',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f4f4f"/>
      <ellipse cx="15" cy="15" rx="7" ry="5" fill="#ff8c00"/>
      <circle cx="12" cy="12" r="2" fill="#ffd700"/>
      <circle cx="18" cy="12" r="2" fill="#ffd700"/>
      <circle cx="12" cy="12" r="1" fill="#000"/>
      <circle cx="18" cy="12" r="1" fill="#000"/>
      <polygon points="15,16 13,18 17,18" fill="#000"/>
      <polygon points="11,18 13,20 15,18" fill="#000"/>
      <polygon points="15,18 17,20 19,18" fill="#000"/>
      <rect x="10" y="20" width="3" height="8" fill="#ff8c00"/>
      <rect x="17" y="20" width="3" height="8" fill="#ff8c00"/>
      <ellipse cx="15" cy="8" rx="3" ry="2" fill="#ff4500"/>
      <polygon points="14,6 15,4 16,6" fill="#ff4500"/>
    </svg>`
  },
  {
    id: 'hydra',
    name: 'Hydra',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#006400"/>
      <ellipse cx="15" cy="18" rx="8" ry="6" fill="#32cd32"/>
      <circle cx="8" cy="8" r="3" fill="#32cd32"/>
      <circle cx="15" cy="6" r="3" fill="#32cd32"/>
      <circle cx="22" cy="8" r="3" fill="#32cd32"/>
      <circle cx="7" cy="7" r="1" fill="#ff0000"/>
      <circle cx="14" cy="5" r="1" fill="#ff0000"/>
      <circle cx="21" cy="7" r="1" fill="#ff0000"/>
      <line x1="8" y1="11" x2="12" y2="15" stroke="#32cd32" stroke-width="2"/>
      <line x1="15" y1="9" x2="15" y2="15" stroke="#32cd32" stroke-width="2"/>
      <line x1="22" y1="11" x2="18" y2="15" stroke="#32cd32" stroke-width="2"/>
      <rect x="11" y="24" width="3" height="4" fill="#32cd32"/>
      <rect x="16" y="24" width="3" height="4" fill="#32cd32"/>
    </svg>`
  },

  // GIANTS & TROLLKIN
  {
    id: 'giant',
    name: 'Giant',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#696969"/>
      <circle cx="15" cy="10" r="5" fill="#deb887"/>
      <rect x="12" y="6" width="6" height="4" fill="#8b4513"/>
      <circle cx="13" cy="8" r="1" fill="#000"/>
      <circle cx="17" cy="8" r="1" fill="#000"/>
      <rect x="14" y="10" width="2" height="1" fill="#000"/>
      <rect x="10" y="15" width="10" height="13" fill="#4682b4"/>
      <rect x="12" y="17" width="2" height="11" fill="#deb887"/>
      <rect x="16" y="17" width="2" height="11" fill="#deb887"/>
      <rect x="8" y="17" width="2" height="11" fill="#deb887"/>
      <rect x="20" y="17" width="2" height="11" fill="#deb887"/>
      <rect x="25" y="8" width="3" height="10" fill="#8b4513"/>
      <circle cx="27" cy="6" r="2" fill="#696969"/>
    </svg>`
  },
  {
    id: 'troll',
    name: 'Troll',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f4f4f"/>
      <circle cx="15" cy="12" r="6" fill="#228b22"/>
      <rect x="11" y="8" width="8" height="4" fill="#006400"/>
      <circle cx="13" cy="10" r="1" fill="#ff0000"/>
      <circle cx="17" cy="10" r="1" fill="#ff0000"/>
      <polygon points="15,13 13,15 17,15" fill="#000"/>
      <polygon points="12,16 14,17 16,17 18,16" fill="#000"/>
      <rect x="8" y="18" width="14" height="10" fill="#8b4513"/>
      <rect x="10" y="20" width="3" height="8" fill="#228b22"/>
      <rect x="17" y="20" width="3" height="8" fill="#228b22"/>
      <rect x="12" y="15" width="6" height="5" fill="#228b22"/>
      <polygon points="9,18 11,16 9,16" fill="#228b22"/>
      <polygon points="21,18 19,16 21,16" fill="#228b22"/>
      <polygon points="10,7 12,5 14,7" fill="#006400"/>
      <polygon points="16,7 18,5 20,7" fill="#006400"/>
    </svg>`
  },
  {
    id: 'ogre',
    name: 'Ogre',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#8b7355"/>
      <circle cx="15" cy="12" r="7" fill="#daa520"/>
      <rect x="10" y="8" width="10" height="5" fill="#b8860b"/>
      <circle cx="12" cy="10" r="1.5" fill="#000"/>
      <circle cx="18" cy="10" r="1.5" fill="#000"/>
      <ellipse cx="15" cy="13" rx="2" ry="1" fill="#000"/>
      <rect x="13" y="15" width="4" height="2" fill="#000"/>
      <rect x="7" y="19" width="16" height="9" fill="#654321"/>
      <rect x="9" y="21" width="4" height="7" fill="#daa520"/>
      <rect x="17" y="21" width="4" height="7" fill="#daa520"/>
      <rect x="11" y="16" width="8" height="5" fill="#daa520"/>
      <rect x="24" y="10" width="4" height="8" fill="#8b4513"/>
      <circle cx="26" cy="8" r="2" fill="#654321"/>
    </svg>`
  },
  {
    id: 'cyclops',
    name: 'Cyclops',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#708090"/>
      <circle cx="15" cy="12" r="7" fill="#f4a460"/>
      <rect x="10" y="8" width="10" height="5" fill="#deb887"/>
      <circle cx="15" cy="10" r="2.5" fill="#fff"/>
      <circle cx="15" cy="10" r="1.5" fill="#000"/>
      <circle cx="15" cy="9" r="0.5" fill="#87ceeb"/>
      <rect x="14" y="13" width="2" height="2" fill="#000"/>
      <rect x="6" y="19" width="18" height="9" fill="#4682b4"/>
      <rect x="8" y="21" width="4" height="7" fill="#f4a460"/>
      <rect x="18" y="21" width="4" height="7" fill="#f4a460"/>
      <rect x="10" y="16" width="10" height="5" fill="#f4a460"/>
      <circle cx="25" cy="8" r="3" fill="#696969"/>
      <rect x="23" y="11" width="4" height="1" fill="#696969"/>
    </svg>`
  },

  // VAMPIRES & CURSED BEINGS
  {
    id: 'vampire',
    name: 'Vampire',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#000"/>
      <circle cx="15" cy="12" r="6" fill="#f5deb3"/>
      <rect x="11" y="8" width="8" height="4" fill="#2f2f2f"/>
      <circle cx="13" cy="10" r="1" fill="#ff0000"/>
      <circle cx="17" cy="10" r="1" fill="#ff0000"/>
      <polygon points="14,12 15,14 16,12" fill="#fff"/>
      <polygon points="13,13 14,15 15,13" fill="#fff"/>
      <polygon points="15,13 16,15 17,13" fill="#fff"/>
      <rect x="8" y="18" width="14" height="10" fill="#8b0000"/>
      <rect x="10" y="20" width="3" height="8" fill="#f5deb3"/>
      <rect x="17" y="20" width="3" height="8" fill="#f5deb3"/>
      <rect x="12" y="15" width="6" height="5" fill="#f5deb3"/>
      <path d="M6 16 Q10 12 14 16" fill="#8b0000"/>
      <path d="M16 16 Q20 12 24 16" fill="#8b0000"/>
      <circle cx="15" cy="5" r="2" fill="#ffd700"/>
    </svg>`
  },
  {
    id: 'vampire_thrall',
    name: 'Vampire Thrall',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#2f2f2f"/>
      <circle cx="15" cy="12" r="5" fill="#deb887"/>
      <rect x="12" y="8" width="6" height="3" fill="#2f2f2f"/>
      <circle cx="13" cy="10" r="1" fill="#ff4500"/>
      <circle cx="17" cy="10" r="1" fill="#ff4500"/>
      <polygon points="14,12 15,13 16,12" fill="#fff"/>
      <polygon points="13,13 14,14 15,13" fill="#fff"/>
      <rect x="8" y="17" width="14" height="11" fill="#654321"/>
      <rect x="10" y="19" width="3" height="9" fill="#deb887"/>
      <rect x="17" y="19" width="3" height="9" fill="#deb887"/>
      <rect x="12" y="15" width="6" height="4" fill="#deb887"/>
      <path d="M6 15 Q10 11 14 15" fill="#654321"/>
      <path d="M16 15 Q20 11 24 15" fill="#654321"/>
    </svg>`
  },
  {
    id: 'dhampir',
    name: 'Dhampir',
    category: 'monster',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#191970"/>
      <circle cx="15" cy="12" r="6" fill="#f0e68c"/>
      <rect x="12" y="8" width="6" height="3" fill="#2f2f2f"/>
      <circle cx="13" cy="10" r="1" fill="#4169e1"/>
      <circle cx="17" cy="10" r="1" fill="#4169e1"/>
      <polygon points="14,12 15,13 16,12" fill="#fff"/>
      <rect x="8" y="18" width="14" height="10" fill="#4b0082"/>
      <rect x="10" y="20" width="3" height="8" fill="#f0e68c"/>
      <rect x="17" y="20" width="3" height="8" fill="#f0e68c"/>
      <rect x="12" y="15" width="6" height="5" fill="#f0e68c"/>
      <path d="M7 16 Q11 13 15 16" fill="#4b0082"/>
      <path d="M15 16 Q19 13 23 16" fill="#4b0082"/>
      <rect x="14" y="5" width="2" height="3" fill="#ffd700"/>
    </svg>`
  },

  /*
   * Gnomes, cinderscales and fenhorns.
   *
   * All three are shipped player races and none of them had a single avatar, so character
   * creation could not be finished as one: step 6 asks for an avatar, step 6 is the last step,
   * and the grid was empty. The creator now falls back through `monster`/`other` to the whole
   * catalogue rather than showing nothing — that is the fix that cannot break again, since a
   * player can author a race with any id. These are so the fallback is not the normal case.
   */
  {
    id: 'gnome_tinker',
    name: 'Gnome Tinker',
    category: 'gnome',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#e8f0e3"/>
      <circle cx="15" cy="13" r="6" fill="#f0d5b0"/>
      <path d="M8 11 L15 2 L22 11 Z" fill="#b03a2e"/>
      <circle cx="13" cy="13" r="1" fill="#000"/>
      <circle cx="17" cy="13" r="1" fill="#000"/>
      <rect x="12" y="16" width="6" height="3" fill="#8d6e63"/>
      <rect x="9" y="19" width="12" height="9" fill="#2e7d32"/>
      <rect x="11" y="24" width="3" height="6" fill="#5d4037"/>
      <rect x="16" y="24" width="3" height="6" fill="#5d4037"/>
    </svg>`
  },
  {
    id: 'gnome_illusionist',
    name: 'Gnome Illusionist',
    category: 'gnome',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#e8e3f0"/>
      <circle cx="15" cy="13" r="6" fill="#f0d5b0"/>
      <path d="M8 11 L15 1 L22 11 Z" fill="#4527a0"/>
      <circle cx="15" cy="3" r="1.5" fill="#ffd700"/>
      <circle cx="13" cy="13" r="1" fill="#000"/>
      <circle cx="17" cy="13" r="1" fill="#000"/>
      <rect x="9" y="19" width="12" height="9" fill="#5e35b1"/>
      <rect x="11" y="24" width="3" height="6" fill="#4527a0"/>
      <rect x="16" y="24" width="3" height="6" fill="#4527a0"/>
    </svg>`
  },
  {
    id: 'cinderscale_warrior',
    name: 'Cinderscale Warrior',
    category: 'cinderscale',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#e3ece8"/>
      <rect x="9" y="6" width="12" height="10" rx="2" fill="#4a4248"/>
      <path d="M9 8 L5 5 L9 11 Z" fill="#2e282c"/>
      <path d="M21 8 L25 5 L21 11 Z" fill="#2e282c"/>
      <rect x="12" y="14" width="6" height="3" fill="#2e282c"/>
      <circle cx="12" cy="10" r="1.2" fill="#ff9a3a"/>
      <circle cx="18" cy="10" r="1.2" fill="#ff9a3a"/>
      <rect x="8" y="17" width="14" height="10" fill="#37474f"/>
      <rect x="10" y="24" width="3" height="6" fill="#4a4248"/>
      <rect x="17" y="24" width="3" height="6" fill="#4a4248"/>
    </svg>`
  },
  {
    id: 'cinderscale_sorcerer',
    name: 'Cinderscale Sorcerer',
    category: 'cinderscale',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f0e6e3"/>
      <rect x="9" y="6" width="12" height="10" rx="2" fill="#7a5c50"/>
      <path d="M9 8 L5 4 L9 11 Z" fill="#4a3630"/>
      <path d="M21 8 L25 4 L21 11 Z" fill="#4a3630"/>
      <circle cx="12" cy="10" r="1.2" fill="#ff9a3a"/>
      <circle cx="18" cy="10" r="1.2" fill="#ff9a3a"/>
      <rect x="8" y="17" width="14" height="10" fill="#4a148c"/>
      <circle cx="15" cy="21" r="2" fill="#ff8f00"/>
      <rect x="10" y="24" width="3" height="6" fill="#7a5c50"/>
      <rect x="17" y="24" width="3" height="6" fill="#7a5c50"/>
    </svg>`
  },
  {
    id: 'fenhorn_warlock',
    name: 'Fenhorn Warlock',
    category: 'fenhorn',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#f0e3ea"/>
      <circle cx="15" cy="12" r="6" fill="#7fa8a0"/>
      <path d="M10 8 L7 2 L12 7 Z" fill="#d8ccb0"/>
      <path d="M20 8 L23 2 L18 7 Z" fill="#d8ccb0"/>
      <circle cx="13" cy="12" r="1" fill="#2a3a3a"/>
      <circle cx="17" cy="12" r="1" fill="#2a3a3a"/>
      <rect x="8" y="18" width="14" height="10" fill="#311b92"/>
      <rect x="10" y="24" width="3" height="6" fill="#7fa8a0"/>
      <rect x="17" y="24" width="3" height="6" fill="#7fa8a0"/>
    </svg>`
  },
  {
    id: 'fenhorn_duelist',
    name: 'Fenhorn Duelist',
    category: 'fenhorn',
    imageData: `<svg width="30" height="30" viewBox="0 0 30 30" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="30" fill="#efe3f0"/>
      <circle cx="15" cy="12" r="6" fill="#5f8f98"/>
      <path d="M10 8 L8 3 L12 7 Z" fill="#d8ccb0"/>
      <path d="M20 8 L22 3 L18 7 Z" fill="#d8ccb0"/>
      <circle cx="13" cy="12" r="1" fill="#1a2a2a"/>
      <circle cx="17" cy="12" r="1" fill="#1a2a2a"/>
      <rect x="8" y="18" width="14" height="10" fill="#263238"/>
      <rect x="22" y="14" width="2" height="14" fill="#b0bec5"/>
      <rect x="10" y="24" width="3" height="6" fill="#5f8f98"/>
      <rect x="17" y="24" width="3" height="6" fill="#5f8f98"/>
    </svg>`
  }
];

export const getAvatarsByCategory = (category: string): Avatar[] => {
  return AVATARS.filter(avatar => avatar.category === category);
};

export const getRandomAvatar = (): Avatar => {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)];
};

export const getAvatarById = (id: string): Avatar | null => {
  return AVATARS.find(avatar => avatar.id === id) || null;
};
