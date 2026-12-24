import { Room, RoomTemplate, createEmptyRoom } from '../types/Room';

export const ROOM_TEMPLATES: RoomTemplate[] = [
    // CORRIDORS & PASSAGES
    {
        id: 'narrow_hallway',
        name: 'Narrow Hallway',
        description: 'A tight 3-wide corridor for confined movement',
        dimensions: { width: 15, height: 3 },
        cells: (() => {
            const room = createEmptyRoom({ width: 15, height: 3 });
            // Doors at both ends
            room.cells[1][0] = { type: 'door', walkable: true };
            room.cells[1][14] = { type: 'door', walkable: true };
            return room.cells;
        })()
    },
    {
        id: 'crumbling_corridor',
        name: 'Crumbling Corridor',
        description: 'A deteriorating hallway with rubble and hazards',
        dimensions: { width: 18, height: 5 },
        cells: (() => {
            const room = createEmptyRoom({ width: 18, height: 5 });
            // Main corridor
            room.cells[2][0] = { type: 'door', walkable: true };
            room.cells[2][17] = { type: 'door', walkable: true };
            // Add rubble (walls) scattered through corridor
            room.cells[2][5] = { type: 'wall', walkable: false };
            room.cells[1][8] = { type: 'wall', walkable: false };
            room.cells[3][12] = { type: 'wall', walkable: false };
            // Add traps in dangerous areas
            room.cells[2][7] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[2][14] = { type: 'floor', walkable: true, placementType: 'trap' };
            return room.cells;
        })()
    },
    {
        id: 'spiral_passage',
        name: 'Spiral Passage',
        description: 'A winding corridor that curves around',
        dimensions: { width: 12, height: 12 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 12 });
            // Create spiral pattern
            // Outer entrance
            room.cells[11][6] = { type: 'door', walkable: true };
            // Spiral path (simplified spiral pattern)
            for (let i = 1; i < 11; i++) room.cells[10][i] = { type: 'floor', walkable: true };
            for (let i = 2; i < 10; i++) room.cells[i][10] = { type: 'floor', walkable: true };
            for (let i = 3; i < 10; i++) room.cells[2][i] = { type: 'floor', walkable: true };
            for (let i = 3; i < 8; i++) room.cells[i][3] = { type: 'floor', walkable: true };
            for (let i = 4; i < 8; i++) room.cells[7][i] = { type: 'floor', walkable: true };
            // Center exit
            room.cells[6][6] = { type: 'stairs_up', walkable: true };
            return room.cells;
        })()
    },
    {
        id: 'secret_tunnel',
        name: 'Secret Tunnel',
        description: 'A hidden passage behind false walls',
        dimensions: { width: 20, height: 3 },
        cells: (() => {
            const room = createEmptyRoom({ width: 20, height: 3 });
            // Secret doors at both ends
            room.cells[1][0] = { type: 'secret_door', walkable: true };
            room.cells[1][19] = { type: 'secret_door', walkable: true };
            // Hidden treasure spot in middle
            room.cells[1][10] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'chokepoint_corridor',
        name: 'Chokepoint Corridor',
        description: 'Narrow passage ideal for defensive traps',
        dimensions: { width: 12, height: 7 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 7 });
            // Wide entrances
            room.cells[2][0] = { type: 'door', walkable: true };
            room.cells[3][0] = { type: 'door', walkable: true };
            room.cells[4][0] = { type: 'door', walkable: true };
            room.cells[2][11] = { type: 'door', walkable: true };
            room.cells[3][11] = { type: 'door', walkable: true };
            room.cells[4][11] = { type: 'door', walkable: true };
            // Narrow chokepoint in middle with traps
            room.cells[3][4] = { type: 'wall', walkable: false };
            room.cells[3][5] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[3][6] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[3][7] = { type: 'wall', walkable: false };
            return room.cells;
        })()
    },
    {
        id: 'collapsed_passage',
        name: 'Collapsed Passage',
        description: 'Partially blocked corridor requiring navigation',
        dimensions: { width: 16, height: 5 },
        cells: (() => {
            const room = createEmptyRoom({ width: 16, height: 5 });
            room.cells[2][0] = { type: 'door', walkable: true };
            room.cells[2][15] = { type: 'door', walkable: true };
            // Collapsed sections (walls blocking path)
            room.cells[1][6] = { type: 'wall', walkable: false };
            room.cells[2][6] = { type: 'wall', walkable: false };
            room.cells[3][6] = { type: 'wall', walkable: false };
            room.cells[2][7] = { type: 'wall', walkable: false };
            room.cells[1][9] = { type: 'wall', walkable: false };
            room.cells[3][9] = { type: 'wall', walkable: false };
            // Force navigation around obstacles
            return room.cells;
        })()
    },
    {
        id: 'bridge_over_chasm',
        name: 'Bridge Over Chasm',
        description: 'Narrow bridge spanning a dangerous gap',
        dimensions: { width: 15, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 15, height: 8 });
            // Entrances
            room.cells[3][0] = { type: 'door', walkable: true };
            room.cells[4][0] = { type: 'door', walkable: true };
            room.cells[3][14] = { type: 'door', walkable: true };
            room.cells[4][14] = { type: 'door', walkable: true };
            // Bridge across middle
            for (let i = 2; i < 13; i++) {
                room.cells[3][i] = { type: 'floor', walkable: true };
                room.cells[4][i] = { type: 'floor', walkable: true };
            }
            // Pit trap on bridge
            room.cells[3][7] = { type: 'pit_down', walkable: false };
            return room.cells;
        })()
    },

    // TRANSITIONS & ACCESS POINTS
    {
        id: 'locked_door_chamber',
        name: 'Locked Door Chamber',
        description: 'Small room with locked access requiring keys',
        dimensions: { width: 8, height: 6 },
        cells: (() => {
            const room = createEmptyRoom({ width: 8, height: 6 });
            room.cells[5][3] = { type: 'door', walkable: true };
            room.cells[5][4] = { type: 'door', walkable: true };
            // Locked exit (represented as secret door)
            room.cells[0][3] = { type: 'secret_door', walkable: true };
            room.cells[0][4] = { type: 'secret_door', walkable: true };
            // Key location
            room.cells[2][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            return room.cells;
        })()
    },
    {
        id: 'trapdoor_chamber',
        name: 'Trapdoor Chamber',
        description: 'Room with hidden floor access',
        dimensions: { width: 10, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 10, height: 8 });
            room.cells[7][4] = { type: 'door', walkable: true };
            room.cells[7][5] = { type: 'door', walkable: true };
            // Trapdoor in center
            room.cells[4][5] = { type: 'hatch_down', walkable: true };
            // Some loot around the edges
            room.cells[2][2] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[2][7] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },

    // CORE ROOM TYPES
    {
        id: 'entry_hall',
        name: 'Entry Hall',
        description: 'Grand entrance with warnings and atmosphere',
        dimensions: { width: 14, height: 12 },
        cells: (() => {
            const room = createEmptyRoom({ width: 14, height: 12 });
            // Main entrance
            room.cells[11][6] = { type: 'entrance', walkable: true };
            room.cells[11][7] = { type: 'entrance', walkable: true };
            // Exits to other areas
            room.cells[0][6] = { type: 'door', walkable: true };
            room.cells[0][7] = { type: 'door', walkable: true };
            room.cells[6][0] = { type: 'door', walkable: true };
            room.cells[6][13] = { type: 'door', walkable: true };
            // Atmospheric elements
            room.cells[3][3] = { type: 'floor', walkable: true, placementType: 'fixed_item' }; // Torch/statue
            room.cells[3][10] = { type: 'floor', walkable: true, placementType: 'fixed_item' }; // Torch/statue
            room.cells[8][7] = { type: 'floor', walkable: true, placementType: 'random_item_spot' }; // Warning inscription
            return room.cells;
        })()
    },
    {
        id: 'guard_room',
        name: 'Guard Room',
        description: 'Fortified position with spawn points and weapons',
        dimensions: { width: 12, height: 10 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 10 });
            room.cells[9][5] = { type: 'door', walkable: true };
            room.cells[9][6] = { type: 'door', walkable: true };
            // Guard spawn points
            room.cells[3][3] = { type: 'floor', walkable: true, placementType: 'spawn_point' };
            room.cells[3][8] = { type: 'floor', walkable: true, placementType: 'spawn_point' };
            room.cells[6][5] = { type: 'floor', walkable: true, placementType: 'spawn_point' };
            // Weapon racks
            room.cells[1][1] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[1][10] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            // Watch table
            room.cells[7][6] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'barracks',
        name: 'Barracks',
        description: 'Sleeping quarters with bunks and storage',
        dimensions: { width: 16, height: 10 },
        cells: (() => {
            const room = createEmptyRoom({ width: 16, height: 10 });
            room.cells[9][7] = { type: 'door', walkable: true };
            room.cells[9][8] = { type: 'door', walkable: true };
            // Bunk beds (represented as fixed items)
            room.cells[2][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][5] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][8] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][11] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][5] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][8] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][11] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            // Footlockers
            room.cells[4][3] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            room.cells[4][9] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            return room.cells;
        })()
    },
    {
        id: 'dining_hall',
        name: 'Dining Hall',
        description: 'Large mess hall with tables and food storage',
        dimensions: { width: 18, height: 12 },
        cells: (() => {
            const room = createEmptyRoom({ width: 18, height: 12 });
            // Multiple entrances
            room.cells[11][8] = { type: 'door', walkable: true };
            room.cells[11][9] = { type: 'door', walkable: true };
            room.cells[6][0] = { type: 'door', walkable: true };
            room.cells[6][17] = { type: 'door', walkable: true };
            // Long tables (walls to represent table structure)
            for (let i = 5; i < 13; i++) {
                room.cells[3][i] = { type: 'wall', walkable: false };
                room.cells[8][i] = { type: 'wall', walkable: false };
            }
            // Food and dining items
            room.cells[3][6] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[3][11] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[8][7] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[8][10] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'storage_room',
        name: 'Storage Room',
        description: 'Supply room filled with crates and barrels',
        dimensions: { width: 12, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 8 });
            room.cells[7][5] = { type: 'door', walkable: true };
            room.cells[7][6] = { type: 'door', walkable: true };
            // Storage containers (walls representing crates/barrels)
            room.cells[2][2] = { type: 'wall', walkable: false };
            room.cells[2][3] = { type: 'wall', walkable: false };
            room.cells[2][9] = { type: 'wall', walkable: false };
            room.cells[2][10] = { type: 'wall', walkable: false };
            room.cells[5][2] = { type: 'wall', walkable: false };
            room.cells[5][9] = { type: 'wall', walkable: false };
            room.cells[5][10] = { type: 'wall', walkable: false };
            // Random supplies
            room.cells[3][4] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[3][7] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[4][2] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[4][9] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'armory',
        name: 'Armory',
        description: 'Weapon and armor storage with racks and displays',
        dimensions: { width: 14, height: 10 },
        cells: (() => {
            const room = createEmptyRoom({ width: 14, height: 10 });
            room.cells[9][6] = { type: 'door', walkable: true };
            room.cells[9][7] = { type: 'door', walkable: true };
            // Weapon racks along walls
            room.cells[1][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[1][5] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[1][8] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[1][11] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[8][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[8][5] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[8][8] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[8][11] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            // Central armor display
            room.cells[4][6] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            room.cells[5][7] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            return room.cells;
        })()
    },
    {
        id: 'throne_room',
        name: 'Throne Room',
        description: 'Majestic chamber for dungeon lord or boss',
        dimensions: { width: 20, height: 16 },
        cells: (() => {
            const room = createEmptyRoom({ width: 20, height: 16 });
            // Grand entrance
            room.cells[15][9] = { type: 'door', walkable: true };
            room.cells[15][10] = { type: 'door', walkable: true };
            // Side entrances
            room.cells[8][0] = { type: 'door', walkable: true };
            room.cells[8][19] = { type: 'door', walkable: true };
            // Throne area (raised platform)
            room.cells[2][9] = { type: 'floor', walkable: true, placementType: 'spawn_point' }; // Boss spawn
            room.cells[2][10] = { type: 'floor', walkable: true, placementType: 'fixed_item' }; // Throne
            // Pillars (walls)
            room.cells[6][5] = { type: 'wall', walkable: false };
            room.cells[6][14] = { type: 'wall', walkable: false };
            room.cells[10][5] = { type: 'wall', walkable: false };
            room.cells[10][14] = { type: 'wall', walkable: false };
            // Treasure
            room.cells[1][5] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            room.cells[1][14] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            return room.cells;
        })()
    },
    {
        id: 'trophy_room',
        name: 'Trophy Room',
        description: 'Display room with skulls, weapons, and relics',
        dimensions: { width: 12, height: 10 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 10 });
            room.cells[9][5] = { type: 'door', walkable: true };
            room.cells[9][6] = { type: 'door', walkable: true };
            // Trophy displays around the room
            room.cells[2][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][5] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][6] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[2][9] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][2] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[7][9] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            // Central display case
            room.cells[4][5] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            room.cells[5][6] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            return room.cells;
        })()
    },
    {
        id: 'barricaded_room',
        name: 'Barricaded Room',
        description: 'Makeshift defense position with obstacles',
        dimensions: { width: 10, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 10, height: 8 });
            room.cells[7][4] = { type: 'door', walkable: true };
            room.cells[7][5] = { type: 'door', walkable: true };
            // Barricades (walls scattered around)
            room.cells[5][2] = { type: 'wall', walkable: false };
            room.cells[5][3] = { type: 'wall', walkable: false };
            room.cells[4][6] = { type: 'wall', walkable: false };
            room.cells[4][7] = { type: 'wall', walkable: false };
            room.cells[3][4] = { type: 'wall', walkable: false };
            // Defensive position
            room.cells[2][2] = { type: 'floor', walkable: true, placementType: 'spawn_point' };
            room.cells[2][7] = { type: 'floor', walkable: true, placementType: 'spawn_point' };
            // Emergency supplies
            room.cells[1][4] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[1][5] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'collapsed_chamber',
        name: 'Collapsed Chamber',
        description: 'Ruined room with rubble and hidden secrets',
        dimensions: { width: 14, height: 12 },
        cells: (() => {
            const room = createEmptyRoom({ width: 14, height: 12 });
            room.cells[11][6] = { type: 'door', walkable: true };
            room.cells[11][7] = { type: 'door', walkable: true };
            // Collapsed sections (scattered walls)
            room.cells[3][3] = { type: 'wall', walkable: false };
            room.cells[3][4] = { type: 'wall', walkable: false };
            room.cells[4][3] = { type: 'wall', walkable: false };
            room.cells[6][8] = { type: 'wall', walkable: false };
            room.cells[6][9] = { type: 'wall', walkable: false };
            room.cells[7][8] = { type: 'wall', walkable: false };
            room.cells[8][5] = { type: 'wall', walkable: false };
            room.cells[8][6] = { type: 'wall', walkable: false };
            // Hidden treasures in rubble
            room.cells[2][10] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[9][3] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            // Secret passage
            room.cells[1][1] = { type: 'secret_door', walkable: true };
            return room.cells;
        })()
    },

    // KEEP EXISTING TEMPLATES
    {
        id: 'small_chamber',
        name: 'Small Chamber',
        description: 'A basic 10x8 room with a single entrance',
        dimensions: { width: 10, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 10, height: 8 });
            // Add a door on the south wall
            room.cells[7][4] = { type: 'door', walkable: true };
            room.cells[7][5] = { type: 'door', walkable: true };
            return room.cells;
        })()
    },
    {
        id: 'treasure_room',
        name: 'Treasure Room',
        description: 'A secure room with treasure chest placement',
        dimensions: { width: 12, height: 10 },
        cells: (() => {
            const room = createEmptyRoom({ width: 12, height: 10 });
            // Add entrance
            room.cells[9][5] = { type: 'door', walkable: true };
            room.cells[9][6] = { type: 'door', walkable: true };
            // Add treasure chest in center
            room.cells[5][6] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            // Add some random item spots
            room.cells[3][3] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[3][8] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[7][3] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            room.cells[7][8] = { type: 'floor', walkable: true, placementType: 'random_item_spot' };
            return room.cells;
        })()
    },
    {
        id: 'corridor',
        name: 'Long Corridor',
        description: 'A connecting hallway between rooms',
        dimensions: { width: 20, height: 5 },
        cells: (() => {
            const room = createEmptyRoom({ width: 20, height: 5 });
            // Add doors at both ends
            room.cells[2][0] = { type: 'door', walkable: true };
            room.cells[2][19] = { type: 'door', walkable: true };
            return room.cells;
        })()
    },
    {
        id: 'stairway_room',
        name: 'Stairway Room',
        description: 'A room with stairs connecting multiple levels',
        dimensions: { width: 8, height: 8 },
        cells: (() => {
            const room = createEmptyRoom({ width: 8, height: 8 });
            // Add entrance
            room.cells[7][3] = { type: 'door', walkable: true };
            room.cells[7][4] = { type: 'door', walkable: true };
            // Add stairs
            room.cells[2][2] = { type: 'stairs_up', walkable: true };
            room.cells[2][3] = { type: 'stairs_up', walkable: true };
            room.cells[5][4] = { type: 'stairs_down', walkable: true };
            room.cells[5][5] = { type: 'stairs_down', walkable: true };
            return room.cells;
        })()
    },
    {
        id: 'trap_room',
        name: 'Trap Room',
        description: 'A dangerous room filled with traps',
        dimensions: { width: 15, height: 12 },
        cells: (() => {
            const room = createEmptyRoom({ width: 15, height: 12 });
            // Add entrance
            room.cells[11][7] = { type: 'door', walkable: true };
            // Add secret exit
            room.cells[1][7] = { type: 'secret_door', walkable: true };
            // Add pit trap
            room.cells[6][7] = { type: 'pit_down', walkable: false };
            // Add various traps
            room.cells[4][5] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[4][9] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[8][5] = { type: 'floor', walkable: true, placementType: 'trap' };
            room.cells[8][9] = { type: 'floor', walkable: true, placementType: 'trap' };
            // Add treasure at the end
            room.cells[2][7] = { type: 'floor', walkable: true, placementType: 'treasure_chest' };
            return room.cells;
        })()
    },
    {
        id: 'multi_level_room',
        name: 'Multi-Level Room',
        description: 'A complex room with multiple elevation changes',
        dimensions: { width: 16, height: 14 },
        cells: (() => {
            const room = createEmptyRoom({ width: 16, height: 14 });
            // Add main entrance
            room.cells[13][7] = { type: 'door', walkable: true };
            room.cells[13][8] = { type: 'door', walkable: true };

            // Add various elevation changes
            room.cells[10][4] = { type: 'stairs_up', walkable: true };
            room.cells[6][4] = { type: 'hatch_up', walkable: true };
            room.cells[6][11] = { type: 'hatch_down', walkable: true };
            room.cells[10][11] = { type: 'stairs_down', walkable: true };

            // Add elevator in center
            room.cells[7][7] = { type: 'elevator_up', walkable: true };
            room.cells[7][8] = { type: 'elevator_down', walkable: true };

            // Add some item placements
            room.cells[3][3] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[3][12] = { type: 'floor', walkable: true, placementType: 'fixed_item' };
            room.cells[11][3] = { type: 'floor', walkable: true, placementType: 'npc_location' };
            room.cells[11][12] = { type: 'floor', walkable: true, placementType: 'spawn_point' };

            return room.cells;
        })()
    }
];

export class RoomTemplateManager {
    static getTemplate(id: string): RoomTemplate | null {
        return ROOM_TEMPLATES.find(template => template.id === id) || null;
    }

    static getAllTemplates(): RoomTemplate[] {
        return ROOM_TEMPLATES;
    }

    static createRoomFromTemplate(template: RoomTemplate, customName?: string): Room {
        const room: Room = {
            id: `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: customName || template.name,
            description: template.description,
            dimensions: template.dimensions,
            cells: template.cells.map(row => row.map(cell => ({ ...cell }))), // Deep copy
            createdAt: new Date(),
            updatedAt: new Date(),
            tags: ['template', template.id],
            difficulty: 1
        };

        return room;
    }

    static getTemplatesByCategory(): Record<string, RoomTemplate[]> {
        return {
            'Corridors & Passages': ROOM_TEMPLATES.filter(t => [
                'narrow_hallway', 'crumbling_corridor', 'spiral_passage', 'secret_tunnel',
                'chokepoint_corridor', 'collapsed_passage', 'bridge_over_chasm', 'corridor'
            ].includes(t.id)),

            'Transitions & Access': ROOM_TEMPLATES.filter(t => [
                'locked_door_chamber', 'trapdoor_chamber', 'stairway_room'
            ].includes(t.id)),

            'Core Rooms': ROOM_TEMPLATES.filter(t => [
                'entry_hall', 'guard_room', 'barracks', 'dining_hall', 'storage_room',
                'armory', 'throne_room', 'trophy_room', 'barricaded_room', 'collapsed_chamber'
            ].includes(t.id)),

            'Special Rooms': ROOM_TEMPLATES.filter(t => [
                'treasure_room', 'trap_room', 'multi_level_room', 'small_chamber'
            ].includes(t.id))
        };
    }
}
