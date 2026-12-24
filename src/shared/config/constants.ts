// Application-wide configuration
export const APP_CONFIG = {
  // Storage keys
  STORAGE_KEYS: {
    ITEMS: 'adventures_items',
    CHARACTERS: 'adventures_characters',
    ROOMS: 'adventures_rooms',
    GAME_STATE: 'adventures_game_state',
    USER_PREFERENCES: 'adventures_user_preferences'
  },

  // API endpoints (for future backend integration)
  API: {
    BASE_URL: 'http://localhost:3001', // Will be configurable later
    ENDPOINTS: {
      ITEMS: '/api/items',
      CHARACTERS: '/api/characters',
      ROOMS: '/api/rooms',
      AUTH: '/api/auth'
    }
  },

  // UI Constants
  UI: {
    MODAL_Z_INDEX: 1000,
    TOAST_Z_INDEX: 2000,
    SIDEBAR_WIDTH: 300,
    HEADER_HEIGHT: 60
  },

  // Game Configuration
  GAME: {
    MAX_INVENTORY_SIZE: 50,
    MAX_CHARACTER_LEVEL: 100,
    GRID_SIZE: 32,
    MAP_MAX_SIZE: { width: 100, height: 100 }
  },

  // Validation Rules
  VALIDATION: {
    ITEM_NAME_MAX_LENGTH: 50,
    ITEM_WEIGHT_MAX: 999,
    CHARACTER_NAME_MAX_LENGTH: 30
  }
} as const;
