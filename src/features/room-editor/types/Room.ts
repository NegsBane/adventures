export interface Position {
    x: number;
    y: number;
}

export interface RoomDimensions {
    width: number;
    height: number;
}

/**
 * What a single cell is made of.
 *
 * Three groups, and the split matters when reading the list:
 *
 * 1. **Structure** — walls, floors and the ways between rooms. The original set, and all a
 *    dungeon has ever needed.
 * 2. **Ground** — grass, paving, water. A town is mostly *outdoors*, and drawing the
 *    outdoors in the same tan as a flagstone floor was why every settlement read as one
 *    continuous brown room with boxes in it.
 * 3. **Furnishing** — a bar, a bed, a forge, an altar. These are what make a building a
 *    *place* rather than a rectangle: an inn with a common room and a bar is recognisably an
 *    inn before anybody says a word.
 *
 * Furnishings block movement, which is the point — you walk *around* the tables to reach
 * the innkeeper. That makes an interior a small piece of level design rather than an empty
 * box, and it is why `TownTemplates` validates that every occupant is still reachable.
 */
export type CellType =
    // Structure
    | 'wall'
    | 'floor'
    | 'door'
    | 'secret_door'
    | 'stairs_up'
    | 'stairs_down'
    | 'hatch_up'
    | 'hatch_down'
    | 'elevator_up'
    | 'elevator_down'
    /**
     * A way to the far side of *this* floor — across, rather than up or down.
     *
     * A dungeon is a graph of floors, so two floors can sit at the same depth and be
     * joined to each other. That link had nowhere of its own to stand and was put on the
     * floor’s entry cell, which is already the stairway up: one cell, two connections,
     * and the player steps on something drawn as stairs and arrives sideways.
     */
    | 'tunnel'
    | 'pit_down'
    | 'entrance'
    | 'exit'
    /**
     * Nothing at all — a hole in the room's own outline.
     *
     * This is what makes an element a *stamp with transparent pixels* rather than a
     * rectangle that has to be filled. An L-shaped inn is a rectangle of cells with the
     * missing corner painted void, and when it is placed on a map those cells keep whatever
     * ground was already there. Without it every building in the game is a box.
     */
    | 'void'
    // Ground
    | 'grass'
    | 'sand'
    | 'snow'
    | 'path'
    | 'water'
    | 'rubble'
    /*
     * Materials, for the construction-level pass (dungeon framework 10).
     *
     * One drawing rendered at nine levels rather than nine drawings. Each of these is a
     * *material*, not a new kind of thing: rock and masonry are both walls and both block, silt
     * and mosaic are both floors and both do not. That pairing is the whole safety property —
     * see `elements/Materials.ts`.
     */
    | 'rock'
    | 'masonry'
    | 'warped'
    | 'silt'
    | 'mosaic'
    /*
     * Fills, for the environment pass (dungeon framework §9).
     *
     * The third rewrite, and the same trick as the materials above read from a different
     * angle. A construction level owns the **stone**; a resident owns the **fittings**; the
     * environment owns **what is in the gap**. Every one of these blocks, exactly as `water`
     * does, so a drawing that says `~` can be a river, a lava tube, a frozen fall or a seam
     * of crystal without the drawing knowing which — and without the swap ever touching
     * connectivity. See `elements/Fills.ts`.
     */
    | 'lava'
    | 'ice'
    | 'crystal'
    | 'fungus'
    | 'roots'
    /*
     * Territory boundary markings (dungeon framework 6.2).
     *
     * Both walkable, and that is the whole constraint: a boundary says *something different
     * lives beyond here* and must never be the thing that seals the only route to it.
     */
    | 'webbing'
    | 'warding'
    // Planting
    | 'tree'
    | 'hedge'
    | 'flowers'
    | 'fence'
    // Furnishing
    | 'table'
    | 'counter'
    | 'bed'
    | 'hearth'
    | 'machine'
    | 'altar'
    | 'bench'
    | 'shelf'
    | 'crate'
    | 'barrel'
    | 'statue'
    | 'grave'
    | 'sign'
    /* A camp on the road: somewhere to sleep and the fire it is kept by (`WildernessMaps.buildCamp`). */
    | 'tent'
    | 'campfire'
    /* A base's first camp: where its goods are kept and somebody sleeps (`bases/data/BaseMap.ts`). */
    | 'chest'
    | 'bedroll'
    /*
     * Built at a base (`bases/data/TileRecipes.ts`): ground and roads, walls, doors and gates,
     * and the stores made for one kind of goods.
     */
    | 'dirt'
    | 'planks'
    | 'gravel'
    | 'cobbles'
    | 'timber_wall'
    | 'iron_wall'
    | 'reinforced_door'
    | 'iron_door'
    | 'gate'
    | 'fence_gate'
    | 'lumber_rack'
    | 'ore_bin'
    | 'granary'
    /* Crafting stations, for building tiles at a base (`bases/data/TileRecipes.ts`). */
    | 'workbench'
    | 'sawmill'
    | 'forge'
    | 'kiln'
    | 'loom'
    | 'alchemy_table'
    /* Production and utility tiles at a base (`bases/data/Producers.ts`). */
    | 'quarry'
    | 'mine'
    | 'lumber_yard'
    | 'clay_pit'
    | 'smelter'
    | 'tannery'
    | 'glassworks'
    | 'well'
    | 'fishing_pier'
    | 'garden_plot'
    /* Fixed lights at a base, and the crystal that glows deep underground (`game-map/utils/Light.ts`). */
    | 'wall_torch'
    | 'lantern_post'
    | 'brazier'
    | 'glow_crystal'
    /* What keeps a base's underground hazards from springing (`bases/utils/Hazards.ts`). */
    | 'support'
    | 'pump'
    | 'drain'
    | 'vent_shaft'
    /* What holds a base against raiders (`bases/utils/Defenders.ts`, `Traps.ts`). */
    | 'watchtower'
    | 'stone_watchtower'
    | 'guard_post'
    | 'spike_pit'
    | 'snare'
    | 'alarm_bell'
    | 'rally_point'
    /* Waypoints at a base (`bases/utils/Waypoints.ts`). */
    | 'local_waystone'
    | 'base_waystone'
    /* Roads, rails and where vehicles are kept (`bases/utils/Haulage.ts`, `Vehicles.ts`). */
    | 'dirt_road'
    /* Stairs over a rise in the ground (`game-map/utils/Relief.ts`): they turn to what there is to climb. */
    | 'steps'
    | 'timber_steps'
    | 'cart_track'
    | 'rail'
    | 'minecart'
    | 'winch'
    | 'stable'
    | 'cart_shed'
    | 'dock'
    | 'bridge'
    | 'pier'
    /* A base's farm (`bases/data/Crops.ts`, `bases/utils/Animals.ts`). */
    | 'tilled_soil'
    | 'grain_field'
    | 'vegetable_field'
    | 'herb_field'
    | 'mushroom_bed'
    | 'berry_bushes'
    | 'vine_rows'
    | 'desert_orchard'
    | 'irrigation_channel'
    | 'coop'
    | 'barn'
    /* Glass walls, for a greenhouse (`bases/utils/Greenhouses.ts`). */
    | 'glass_wall'
    | 'crystal_wall'
    /* A base's decor (`bases/data/Decor.ts`). */
    | 'banner'
    | 'pennants'
    | 'trophy'
    | 'ornamental_tree'
    | 'potted_plant'
    | 'rug'
    | 'tapestry'
    | 'candelabrum'
    | 'bookshelf'
    | 'weapon_rack'
    | 'spice_shelf'
    | 'guild_sign'
    | 'fountain'
    | 'ornamental_pond'
    | 'lantern_string'
    | 'crystal_lamp'
    | 'wreath'
    | 'midwinter_lights'
    | 'garland'
    | 'bunting';

export type PlacementType =
    | 'fixed_item'
    | 'random_item_spot'
    | 'treasure_chest'
    | 'trap'
    | 'spawn_point'
    | 'npc_location'
    /**
     * A piece of the overarching story, found by exploring (§7.8).
     *
     * Distinct from `fixed_item` because it is not loot: it goes into the Archive rather
     * than an inventory, and it is the only marker whose value is knowing something.
     */
    | 'lore_fragment'
    /**
     * Treasure somebody hid, rather than treasure somebody left.
     *
     * The same thing a `treasure_chest` is, behind the same check a secret door is
     * behind: it draws as bare floor and cannot be searched until the party notices it.
     * See `game-map/utils/Secrets.ts`.
     *
     * A marker kind rather than a second system, deliberately. §11 asks for secret
     * *treasure* as well as secret doors, and the door already carries the whole of the
     * mechanism — who looks, how hard it is, what is recorded when they find it. What
     * was missing was something to find that is not a way through.
     */
    | 'hidden_cache'
    /**
     * Something to pull, and the first marker that names another marker.
     *
     * Everything else in this list is self-contained — a chest holds what a chest
     * holds, a trap fires on whoever stands on it. A lever does nothing at all by
     * itself: it carries a `circuit` in its properties, and whatever else on the map
     * carries the same one answers. What answering *means* is a small table rather
     * than a branch, so a fourth kind of answer is an entry in it — see
     * `game-map/utils/Mechanisms.ts`.
     */
    | 'lever'
    /**
     * A gate across the floor, down until its circuit is worked.
     *
     * Sits on ordinary walkable ground and makes it impassable, which is the
     * arrangement `secret_door` uses in reverse — there the cell is a door and not
     * being noticed is what makes it a wall. The generator never lays one where
     * shutting it would cut the party off from the way down or from the lever that
     * lifts it.
     */
    | 'portcullis'
    /**
     * A door that is shut, and the key is somewhere else.
     *
     * Mechanically a `portcullis` with a different reason for being down, and that is the
     * whole design rather than a shortcut: a lock **is** a circuit. The door names one, the
     * cell is impassable until that circuit is worked, and picking the lock is what works
     * it. Everything that already existed for gates — `isBarred`, the pathing that routes
     * round them, `force_way` putting the party's backs into it — applies to a locked door
     * on the day it is added, because from underneath there is nothing new here.
     *
     * Which also settles the charter question a lock raises. *Escape is always possible* is
     * not a hope: a locked door can always be **forced** with Athletics, by anybody, given
     * enough rounds. Lockpicks are the fast way through, never the only way, so a party with
     * no thief is slowed rather than stopped.
     */
    | 'locked_door';

export interface RoomCell {
    type: CellType;
    walkable: boolean;
    itemId?: string; // Reference to item from items system
    placementType?: PlacementType;
    properties?: Record<string, unknown>; // For special properties like secret door keys, etc.
}

/** Where a generator is allowed to use an element. */
export type ElementScope = 'town' | 'dungeon' | 'both';

export const ELEMENT_SCOPES: ElementScope[] = ['town', 'dungeon', 'both'];

/**
 * What marks a `Room` as a **building block** rather than a whole map.
 *
 * Every inn, smithy and fountain in the game is an ordinary room in the Room Editor with
 * this field set. That is the point: the town generator reads its library out of storage, so
 * a design can be opened and tweaked, and a new one can be drawn without touching code.
 *
 * A room without this field is a hand-authored *map* — the starter town, the gaol — and no
 * generator will ever place it as a part of something larger.
 */
export interface RoomElement {
    /**
     * Which catalogue part this is a design for: `inn`, `smithy`, `fountain`.
     *
     * Free text rather than a union, because the catalogue lives in the game-map feature and
     * the editor must not depend on it — and because a player adding `lighthouse` should not
     * need a type change to do it.
     */
    partId: string;
    /**
     * A pool of shapes this design belongs to, if any.
     *
     * Optional, and free text for the same reason `partId` is. A design with a family is
     * offered to *every* part that draws from that family, which is how the catalogue grows
     * without a new floor plan for every new kind of building. A design without one serves
     * only its own part, which is what a player drawing one particular inn expects.
     */
    family?: string;
    scope: ElementScope;
    /**
     * Relative frequency against the other designs for the same part. Defaults to 1.
     *
     * Distinct from the *part's* weight, which decides how often an inn appears at all. This
     * decides which of the inn's designs gets drawn.
     */
    weight?: number;
    /**
     * True for a design that shipped with the game.
     *
     * Only used to know what to put back when the library is missing something, and to warn
     * before overwriting. A built-in that has been edited stays edited.
     */
    builtIn?: boolean;
}

export interface Room {
    id: string;
    name: string;
    description: string;
    dimensions: RoomDimensions;
    cells: RoomCell[][];
    createdAt: Date;
    updatedAt: Date;
    tags?: string[];
    difficulty?: number;
    biome?: string;
    /** Set when this room is a building block a generator may place. */
    element?: RoomElement;
    /**
     * Where the middle of the settlement falls on this map, for a town's quarters.
     *
     * Each quarter is measured around its own buildings, so its grid starts wherever they
     * do; this is the one point every quarter of a town shares, which is what lets them be
     * laid side by side into the whole town (`game-map/utils/TownMap.ts`). Absent on
     * anything that is not a generated settlement.
     */
    anchor?: Position;
    /**
     * The buildings of a town that have a name, and where they lie on this map: what its map and its
     * notice board call them, and lead to. Made with the town, so it is there for every old save.
     */
    landmarks?: Array<{ part: string; name: string; at: Position; width: number; height: number }>;
    /**
     * What else lies open in a town, by its part (`TownElements`): its orchards, allotments and pens. Nobody asks the
     * way there; it is for whoever draws the town, so that things grow in an orchard and no house stands on it
     * (`live-world/utils/Yards.ts`). Only towns of the third layout say it.
     */
    greens?: Array<{ part: string; at: Position; width: number; height: number }>;
    /**
     * How high each cell lies, `[y][x]` as `cells`, in steps of half a meter
     * (`game-map/utils/Relief.ts`). Absent: all of it is flat, as every map is that was made
     * before there were heights.
     */
    heights?: number[][];
}

export interface RoomTemplate {
    id: string;
    name: string;
    description: string;
    previewUrl?: string;
    dimensions: RoomDimensions;
    cells: RoomCell[][];
}

export const CELL_TYPES: Record<CellType, { name: string; symbol: string; color: string; walkable: boolean }> = {
    wall: { name: 'Wall', symbol: '█', color: '#8B4513', walkable: false },
    floor: { name: 'Floor', symbol: '·', color: '#DEB887', walkable: true },
    door: { name: 'Door', symbol: '▢', color: '#8B4513', walkable: true },
    secret_door: { name: 'Secret Door', symbol: '▣', color: '#654321', walkable: true },
    stairs_up: { name: 'Stairs Up', symbol: '▲', color: '#696969', walkable: true },
    stairs_down: { name: 'Stairs Down', symbol: '▼', color: '#696969', walkable: true },
    hatch_up: { name: 'Hatch Up', symbol: '⬆', color: '#8B4513', walkable: true },
    hatch_down: { name: 'Hatch Down', symbol: '⬇', color: '#8B4513', walkable: true },
    elevator_up: { name: 'Elevator Up', symbol: '⇈', color: '#708090', walkable: true },
    elevator_down: { name: 'Elevator Down', symbol: '⇊', color: '#708090', walkable: true },
    tunnel: { name: 'Way Across', symbol: '⇔', color: '#4E8FA8', walkable: true },
    pit_down: { name: 'Pit Down', symbol: '○', color: '#2F4F4F', walkable: false },
    entrance: { name: 'Entrance', symbol: '→', color: '#32CD32', walkable: true },
    exit: { name: 'Exit', symbol: '←', color: '#DC143C', walkable: true },

    // Deliberately the page's own dark: a void cell is a gap in the element, and should
    // read as "there is nothing here" rather than as a black tile.
    void: { name: 'Nothing', symbol: ' ', color: '#16161e', walkable: false },

    // ---- Ground ----------------------------------------------------------
    // A town is outdoors. Painting the outdoors in floor-tan is what made every settlement
    // read as one enormous brown room with boxes standing in it.
    grass: { name: 'Grass', symbol: '"', color: '#5E8C4A', walkable: true },
    sand: { name: 'Sand', symbol: '·', color: '#D4C08A', walkable: true },
    snow: { name: 'Snow', symbol: '·', color: '#DCE6EE', walkable: true },
    path: { name: 'Paving', symbol: '░', color: '#A99B85', walkable: true },
    water: { name: 'Water', symbol: '≈', color: '#3E6F9E', walkable: false },
    rubble: { name: 'Rubble', symbol: '▒', color: '#7A7068', walkable: true },

    // ---- Materials -------------------------------------------------------
    // Walls first, then floors. Every wall here blocks and every floor here does not, which is
    // what lets a construction level rewrite one into another without touching connectivity.
    rock: { name: 'Rock', symbol: '▚', color: '#5C5248', walkable: false },
    masonry: { name: 'Dressed Stone', symbol: '▦', color: '#9A9086', walkable: false },
    warped: { name: 'Warped Stone', symbol: '◈', color: '#6A4C93', walkable: false },
    silt: { name: 'Cave Floor', symbol: '·', color: '#6B6154', walkable: true },
    mosaic: { name: 'Mosaic', symbol: '◇', color: '#C2A878', walkable: true },

    // ---- Fills -----------------------------------------------------------
    // What is in the gap, which the environment decides. Every one of these blocks and so
    // does `water` above, which is what lets one drawing be a river or a lava tube.
    lava: { name: 'Lava', symbol: '≈', color: '#C4501E', walkable: false },
    ice: { name: 'Ice', symbol: '≈', color: '#9FC4D8', walkable: false },
    crystal: { name: 'Crystal', symbol: '◈', color: '#7FB7C4', walkable: false },
    fungus: { name: 'Fungal Growth', symbol: '¤', color: '#8A9B5B', walkable: false },
    roots: { name: 'Root Mass', symbol: '≡', color: '#6B4F2A', walkable: false },

    // ---- Boundaries ------------------------------------------------------
    // Walkable on purpose. See the note on the union above.
    webbing: { name: 'Webbing', symbol: '※', color: '#B9B2C4', walkable: true },
    warding: { name: 'Warding', symbol: '❖', color: '#8A5FBF', walkable: true },

    // ---- Planting --------------------------------------------------------
    tree: { name: 'Tree', symbol: '♠', color: '#35602C', walkable: false },
    hedge: { name: 'Hedge', symbol: '♣', color: '#4F7A3A', walkable: false },
    flowers: { name: 'Flower Bed', symbol: '✽', color: '#C75B7A', walkable: true },
    fence: { name: 'Fence', symbol: '╫', color: '#8B7355', walkable: false },

    // ---- Furnishing ------------------------------------------------------
    // Deliberately a small vocabulary covering many specific things: `machine` is an anvil
    // in a smithy, a millstone in a mill and a press in a tannery. Twenty near-identical
    // cell types would be harder to author with and no clearer on screen.
    table: { name: 'Table', symbol: '≡', color: '#A0522D', walkable: false },
    counter: { name: 'Counter', symbol: '▬', color: '#7B4A2A', walkable: false },
    bed: { name: 'Bed', symbol: '▭', color: '#CDBBA0', walkable: false },
    hearth: { name: 'Hearth', symbol: '▩', color: '#B5462B', walkable: false },
    machine: { name: 'Heavy Gear', symbol: '◘', color: '#5A5A66', walkable: false },
    altar: { name: 'Altar', symbol: '‡', color: '#D9C27A', walkable: false },
    bench: { name: 'Bench', symbol: '─', color: '#8B6F47', walkable: false },
    shelf: { name: 'Shelving', symbol: '▥', color: '#6E5236', walkable: false },
    crate: { name: 'Crates', symbol: '▣', color: '#9C7A4E', walkable: false },
    barrel: { name: 'Barrels', symbol: '◍', color: '#7A5230', walkable: false },
    statue: { name: 'Statue', symbol: '♜', color: '#B9B4A8', walkable: false },
    grave: { name: 'Grave', symbol: '†', color: '#8A8A8A', walkable: false },
    sign: { name: 'Board', symbol: '¶', color: '#6B7A8F', walkable: false },
    // ---- A camp on the road ---------------------------------------------
    tent: { name: 'Tent', symbol: '▲', color: '#B8A27A', walkable: false },
    campfire: { name: 'Campfire', symbol: '♨', color: '#C8642A', walkable: false },
    chest: { name: 'Storage chest', symbol: '⊟', color: '#8A5A2E', walkable: false },
    bedroll: { name: 'Bedroll', symbol: '▬', color: '#6E4B8A', walkable: false },
    dirt: { name: 'Tamped earth', symbol: '·', color: '#8A7650', walkable: true },
    planks: { name: 'Plank floor', symbol: '=', color: '#A87A4A', walkable: true },
    gravel: { name: 'Gravel', symbol: '∴', color: '#9A958C', walkable: true },
    cobbles: { name: 'Cobblestones', symbol: '⁘', color: '#7E7A74', walkable: true },
    timber_wall: { name: 'Timber wall', symbol: '‖', color: '#6B4A2A', walkable: false },
    iron_wall: { name: 'Iron-banded wall', symbol: '▥', color: '#5A5E66', walkable: false },
    reinforced_door: { name: 'Reinforced door', symbol: '▣', color: '#6B4423', walkable: true },
    iron_door: { name: 'Iron door', symbol: '▤', color: '#4A4E56', walkable: true },
    gate: { name: 'Iron gate', symbol: '⫼', color: '#3E4248', walkable: true },
    fence_gate: { name: 'Fence gate', symbol: '⌂', color: '#8B6A40', walkable: true },
    lumber_rack: { name: 'Lumber rack', symbol: '≡', color: '#7A5A34', walkable: false },
    ore_bin: { name: 'Ore bin', symbol: '◫', color: '#5E5A54', walkable: false },
    granary: { name: 'Granary', symbol: '⌸', color: '#B89A5A', walkable: false },
    workbench: { name: 'Workbench', symbol: '⊓', color: '#9A6A3A', walkable: false },
    sawmill: { name: 'Sawmill', symbol: '⊜', color: '#8A6A44', walkable: false },
    forge: { name: 'Forge', symbol: '⌂', color: '#5A4A44', walkable: false },
    kiln: { name: 'Kiln', symbol: '◓', color: '#9A5A3A', walkable: false },
    loom: { name: 'Loom', symbol: '⋕', color: '#8A6A54', walkable: false },
    alchemy_table: { name: 'Alchemy table', symbol: '⚗', color: '#5A4A6A', walkable: false },
    quarry: { name: 'Quarry', symbol: '⛏', color: '#8F8A82', walkable: false },
    mine: { name: 'Mine', symbol: '⛰', color: '#6E6A64', walkable: false },
    lumber_yard: { name: 'Lumber yard', symbol: '♠', color: '#C8955A', walkable: false },
    clay_pit: { name: 'Clay pit', symbol: '◒', color: '#A0603A', walkable: false },
    smelter: { name: 'Smelter', symbol: '♨', color: '#8A4A32', walkable: false },
    tannery: { name: 'Tannery', symbol: '⊟', color: '#C89A6A', walkable: false },
    glassworks: { name: 'Glassworks', symbol: '◍', color: '#7A7A8A', walkable: false },
    well: { name: 'Well', symbol: '◎', color: '#2A4A6A', walkable: false },
    fishing_pier: { name: 'Fishing pier', symbol: '⊥', color: '#A8784A', walkable: false },
    garden_plot: { name: 'Garden plot', symbol: '⁂', color: '#5A9A4A', walkable: true },
    wall_torch: { name: 'Wall torch', symbol: 'ⅰ', color: '#F08A24', walkable: false },
    lantern_post: { name: 'Lantern post', symbol: '†', color: '#FFD34D', walkable: false },
    brazier: { name: 'Brazier', symbol: 'ψ', color: '#F08A24', walkable: false },
    glow_crystal: { name: 'Glowing crystal', symbol: '✧', color: '#8FF0E0', walkable: false },
    support: { name: 'Support', symbol: '╥', color: '#8A6440', walkable: false },
    pump: { name: 'Pump', symbol: '⊤', color: '#3E4248', walkable: false },
    drain: { name: 'Drainage channel', symbol: '≈', color: '#2A4A6A', walkable: true },
    vent_shaft: { name: 'Ventilation shaft', symbol: '⊞', color: '#7A5430', walkable: false },
    watchtower: { name: 'Watchtower', symbol: '♜', color: '#8A6440', walkable: true },
    stone_watchtower: { name: 'Stone watchtower', symbol: '♜', color: '#8A8F96', walkable: true },
    guard_post: { name: 'Guard post', symbol: '⌂', color: '#8A6440', walkable: true },
    spike_pit: { name: 'Spike pit', symbol: '⩔', color: '#3A2A1A', walkable: true },
    snare: { name: 'Snare', symbol: 'ꝏ', color: '#C9A86A', walkable: true },
    alarm_bell: { name: 'Alarm bell', symbol: 'Ω', color: '#C8A23C', walkable: false },
    rally_point: { name: 'Rally point', symbol: '⚑', color: '#C23A3A', walkable: true },
    local_waystone: { name: 'Local waypoint', symbol: '⍋', color: '#9FE2FF', walkable: false },
    base_waystone: { name: 'Base waypoint', symbol: '⩎', color: '#7FC8EF', walkable: false },
    steps: { name: 'Stone steps', symbol: '≡', color: '#B8AD9A', walkable: true },
    timber_steps: { name: 'Timber steps', symbol: '≡', color: '#A8784A', walkable: true },
    dirt_road: { name: 'Dirt road', symbol: '=', color: '#8A7650', walkable: true },
    cart_track: { name: 'Cart track', symbol: '≡', color: '#9A958C', walkable: true },
    rail: { name: 'Minecart rail', symbol: '╪', color: '#6B655C', walkable: true },
    minecart: { name: 'Minecart', symbol: '◫', color: '#7A5A3A', walkable: true },
    winch: { name: 'Winch', symbol: '⊓', color: '#7A5430', walkable: false },
    stable: { name: 'Stable', symbol: '⌂', color: '#9A6A3C', walkable: false },
    cart_shed: { name: 'Cart shed', symbol: '⊏', color: '#7A5430', walkable: false },
    dock: { name: 'Dock', symbol: '⊞', color: '#A8784A', walkable: true },
    bridge: { name: 'Bridge', symbol: '⊟', color: '#A8784A', walkable: true },
    pier: { name: 'Pier', symbol: '╫', color: '#9A6E44', walkable: true },
    tilled_soil: { name: 'Tilled soil', symbol: '≡', color: '#6E5034', walkable: true },
    grain_field: { name: 'Grain field', symbol: '♈', color: '#C9A84A', walkable: true },
    vegetable_field: { name: 'Vegetable field', symbol: '♧', color: '#5FA04A', walkable: true },
    herb_field: { name: 'Herb field', symbol: '✿', color: '#6FAF5A', walkable: true },
    mushroom_bed: { name: 'Mushroom bed', symbol: '♠', color: '#D9C9A8', walkable: true },
    berry_bushes: { name: 'Berry bushes', symbol: '❀', color: '#3E7A3A', walkable: true },
    vine_rows: { name: 'Vine rows', symbol: '§', color: '#6A3A7A', walkable: true },
    desert_orchard: { name: 'Desert orchard', symbol: '♣', color: '#6A8A3A', walkable: true },
    irrigation_channel: { name: 'Irrigation channel', symbol: '≈', color: '#4A86B5', walkable: true },
    coop: { name: 'Coop', symbol: '⌂', color: '#9A3A2A', walkable: false },
    barn: { name: 'Barn', symbol: '⌂', color: '#A83A2A', walkable: false },
    glass_wall: { name: 'Glass wall', symbol: '▦', color: '#9CC7EA', walkable: false },
    crystal_wall: { name: 'Crystal glass wall', symbol: '▦', color: '#C9E8F2', walkable: false },
    banner: { name: 'Banner', symbol: '⚑', color: '#A83A2A', walkable: false },
    pennants: { name: 'Pennants', symbol: '⚐', color: '#A83A2A', walkable: true },
    trophy: { name: 'Trophy', symbol: '☠', color: '#E8E2D2', walkable: false },
    ornamental_tree: { name: 'Ornamental tree', symbol: '♣', color: '#3E7A3A', walkable: false },
    potted_plant: { name: 'Potted plant', symbol: '❦', color: '#5FA04A', walkable: false },
    rug: { name: 'Rug', symbol: '▭', color: '#A83A2A', walkable: true },
    tapestry: { name: 'Tapestry', symbol: '▤', color: '#A83A2A', walkable: false },
    candelabrum: { name: 'Candelabrum', symbol: '♆', color: '#C8A23C', walkable: false },
    bookshelf: { name: 'Bookshelf', symbol: '▥', color: '#6B4423', walkable: false },
    weapon_rack: { name: 'Weapon rack', symbol: '⚔', color: '#6B4423', walkable: false },
    spice_shelf: { name: 'Spice shelf', symbol: '⚱', color: '#6B4423', walkable: false },
    guild_sign: { name: 'Guild sign', symbol: '⚒', color: '#C9A86A', walkable: false },
    fountain: { name: 'Fountain', symbol: '⛲', color: '#4A86B5', walkable: false },
    ornamental_pond: { name: 'Ornamental pond', symbol: '◍', color: '#3F6F8F', walkable: false },
    lantern_string: { name: 'Lantern string', symbol: '✦', color: '#F0A030', walkable: true },
    crystal_lamp: { name: 'Crystal lamp', symbol: '✧', color: '#B7A2E0', walkable: false },
    wreath: { name: 'Harvest wreath', symbol: '◎', color: '#C9A84A', walkable: true },
    midwinter_lights: { name: 'Midwinter lights', symbol: '✶', color: '#2A5228', walkable: true },
    garland: { name: 'Spring garland', symbol: '❁', color: '#5FA04A', walkable: true },
    bunting: { name: 'Summer bunting', symbol: '⚐', color: '#F2E26A', walkable: true }
};

/**
 * What a marker is called and what it is drawn as.
 *
 * ## Two of them have a second face
 *
 * A gate and a locked door are the only markers whose **state** changes what they are: once
 * the circuit is worked they are still there and no longer in the way, and drawing them the
 * same either way says the party achieved nothing. A locked door kept its padlock for the
 * rest of the run after being picked, which was reported exactly that way.
 *
 * So they carry an open face as well, and `getCellAppearance` picks between them. A pair of
 * fields rather than a second table, because the alternative is two records for one marker
 * that can disagree about its colour.
 */
export const PLACEMENT_TYPES: Record<PlacementType, {
    name: string;
    symbol: string;
    color: string;
    /** Drawn instead, once whatever shuts it has been dealt with. */
    openSymbol?: string;
    openName?: string;
    /**
     * What a **player** calls it, where that differs from what an author does.
     *
     * `name` is the editor's word and is right there — *Random Item* is exactly what a
     * designer placed. In play it leaked into tooltips as *"Random Item on Floor"* and, on
     * a person's cell, *"Wren — NPC Location on Floor"*. `null` means a player is told
     * nothing about the marker at all: a spawn point is not a thing anybody can see, and a
     * person is named by who they are rather than by the slot they stand in.
     */
    seenAs?: string | null;
}> = {
    fixed_item: { name: 'Fixed Item', symbol: '♦', color: '#FFD700', seenAs: 'Something lying here' },
    random_item_spot: { name: 'Random Item', symbol: '?', color: '#9370DB', seenAs: 'Something lying here' },
    treasure_chest: { name: 'Treasure Chest', symbol: '☗', color: '#DAA520', seenAs: 'A chest' },
    trap: { name: 'Trap', symbol: '☠', color: '#DC143C', seenAs: 'A trap' },
    spawn_point: { name: 'Spawn Point', symbol: '✦', color: '#00FF00', seenAs: null },
    npc_location: { name: 'NPC Location', symbol: '☺', color: '#FF69B4', seenAs: null },
    lore_fragment: { name: 'Lore Fragment', symbol: '✎', color: '#40E0D0', seenAs: 'Writing' },
    hidden_cache: { name: 'Hidden Cache', symbol: '☗', color: '#B8860B', seenAs: 'A cache' },
    lever: { name: 'Lever', symbol: '⇅', color: '#C89B3C', seenAs: 'A lever' },
    portcullis: {
        name: 'Portcullis', symbol: '▦', color: '#8A8F98',
        openSymbol: '▤', openName: 'Portcullis, raised'
    },
    locked_door: {
        name: 'Locked Door', symbol: '🔒', color: '#B08D57',
        /*
         * An open padlock rather than nothing at all. The door is still a door and the
         * party still opened it — rubbing the marker off would take away the only record on
         * the map of what they did, which is the argument the worked lever already makes.
         */
        openSymbol: '🔓', openName: 'Door, unlocked'
    }
};

export const DEFAULT_ROOM_SIZE = { width: 20, height: 15 };
export const CELL_SIZE = 30; // 30px as specified

export const createEmptyRoom = (dimensions: RoomDimensions = DEFAULT_ROOM_SIZE): Room => {
    const cells: RoomCell[][] = Array(dimensions.height).fill(null).map(() =>
        Array(dimensions.width).fill(null).map(() => ({
            type: 'floor' as CellType,
            walkable: true
        }))
    );

    // Add walls around the perimeter
    for (let y = 0; y < dimensions.height; y++) {
        for (let x = 0; x < dimensions.width; x++) {
            if (x === 0 || x === dimensions.width - 1 || y === 0 || y === dimensions.height - 1) {
                cells[y][x] = {
                    type: 'wall',
                    walkable: false
                };
            }
        }
    }

    return {
        id: `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        name: 'New Room',
        description: 'A newly created room',
        dimensions,
        cells,
        createdAt: new Date(),
        updatedAt: new Date(),
        tags: [],
        difficulty: 1
    };
};
