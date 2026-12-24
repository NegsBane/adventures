/**
 * Tools and gear: everything a party carries that is not a weapon, armour, food or medicine.
 *
 * ## Written by hand
 *
 * Weapons and armour are worked out by rule (`Smithy.ts`) because they are a few shapes in many
 * sizes. Gear is the opposite — a tent, a compass, a set of lockpicks, a musical instrument —
 * and a rule for each would be a rule for one item. So it is a table, one line each.
 *
 * ## Skills
 *
 * Metalwork is **Smithing**: anything forged, from nails to an anvil. Everything else — wood,
 * cloth, leather, glass, rope, paper — is **Crafting**. A handful of herbal things are
 * **Herbalism**, the same skill the medicine bench uses for salves.
 *
 * ## Tools that make tools
 *
 * Several recipes ask for a tool to make another one: the Carpenter's tools are a saw, a
 * chisel and a mallet in a roll of leather, and they consume exactly those. Nothing here needs
 * itself to be made — the hammer is forged with a mallet, which is carved with a saw, which is
 * forged with the travelling kit or a hammer — so a party starting from ore and timber can
 * work its way up.
 */

import type { Blueprint, ToolRole } from './Smithy';

const IRON = 'Iron ingots / Bars';
const ROPE = 'Rope (silk or hemp, 50 ft)';
const PAPER = 'Paper sheets / Scrolls';
const NAILS = 'Nails / Rivets';

const FORGE: ToolRole[] = ['hearth', 'anvil', 'hammer'];

const gear = (
    name: string,
    skill: 'smithing' | 'crafting' | 'herbalism',
    consumes: Array<[string, number]>,
    tools: ToolRole[]
): Blueprint => ({
    name,
    discipline: 'gear',
    skill,
    consumes: consumes.map(([item, count]) => ({ item, count })),
    tools
});

export const GEAR: Blueprint[] = [
    /*
     * === CRUDE TOOLS ===
     *
     * Made from what is gathered, with no tools at all: the way into crafting for a party that
     * has nothing (`items/utils/Wear.ts`). Each fills a tool role (`Smithy.TOOL_ROLES`), after
     * the proper tools, and wears out after a few uses (`Item.wearsOut`).
     */
    gear('Crude clay forge', 'crafting', [['Clay', 3], ['Stone', 2]], []),
    gear('Crude stone anvil', 'crafting', [['Stone', 3]], []),
    gear('Crude stone hammer', 'crafting', [['Stone', 1], ['Timber', 1]], []),
    gear('Crude wooden tongs', 'crafting', [['Timber', 1]], []),
    gear('Crude rubbing stone', 'crafting', [['Stone', 1]], []),
    gear('Crude stone adze', 'crafting', [['Stone', 1], ['Timber', 1]], []),
    gear('Crude hide scraper', 'crafting', [['Stone', 1]], []),
    gear('Crude thorn needle', 'crafting', [['Timber', 1], ['Raw Hide', 1]], []),
    gear('Crude stone chisel', 'crafting', [['Stone', 1]], []),
    gear('Crude flint saw', 'crafting', [['Stone', 1], ['Timber', 1]], []),
    gear('Crude stone awl', 'crafting', [['Stone', 1]], []),
    gear('Crude stone pot', 'crafting', [['Stone', 3]], []),
    gear('Crude stone mortar', 'crafting', [['Stone', 2]], []),
    gear('Crude reed blowpipe', 'crafting', [['Timber', 1], ['Clay', 1]], []),
    gear('Crude stone pickaxe', 'crafting', [['Stone', 2], ['Timber', 1]], []),
    gear('Crude stone hatchet', 'crafting', [['Stone', 1], ['Timber', 1]], []),
    gear('Crude wooden shovel', 'crafting', [['Timber', 2]], []),

    // === CAMP AND TRAVEL ===
    gear('Backpack', 'crafting', [['Leather', 3], ['Wool', 1]], ['leatherwork', 'sewing']),
    gear('Bedroll', 'crafting', [['Wool', 3], ['Leather', 1]], ['sewing']),
    gear('Blanket (wool or fur)', 'crafting', [['Wool', 3]], ['sewing']),
    gear('Tent (canvas or hide)', 'crafting', [['Raw Hide', 4], ['Timber', 2], [ROPE, 1]], ['sewing', 'saw']),
    gear('Bed mat / Sleeping pad', 'crafting', [['Wool', 2], ['Raw Hide', 1]], ['sewing']),
    gear('Waterskin / Canteen', 'crafting', [['Leather', 2]], ['leatherwork', 'awl']),
    gear('Mess kit (tin cup, bowl, fork/spoon)', 'smithing', [['Copper Ingot', 1], ['Tin Ore', 1]], ['hearth', 'hammer']),
    gear('Cooking pot / Kettle', 'smithing', [[IRON, 2]], FORGE),
    gear('Flint and steel / Firestarter', 'smithing', [[IRON, 1], ['Stone', 1]], ['hearth', 'hammer']),
    gear('Tinderbox', 'smithing', [['Copper Ingot', 1], ['Wool', 1], ['Stone', 1]], ['hearth', 'hammer']),
    gear('Folding stool or camp seat', 'crafting', [['Timber', 2], ['Leather', 1], [NAILS, 1]], ['carpentry', 'saw']),
    gear('Empty sacks / Pouches', 'crafting', [['Wool', 2], ['Leather', 1]], ['sewing']),
    gear('Leather belt (tool loops)', 'crafting', [['Leather', 2], [IRON, 1]], ['leatherwork', 'awl']),
    gear('Map case', 'crafting', [['Leather', 1], ['Timber', 1]], ['leatherwork']),
    gear('Scroll case', 'crafting', [['Leather', 1], ['Timber', 1]], ['carpentry']),
    gear('Sewing kit', 'crafting', [['Needle & thread', 1], ['Leather', 1], ['Wool', 1]], ['awl']),
    gear('Bandana / Mask / Scarf', 'crafting', [['Wool', 1]], ['sewing']),
    gear(ROPE, 'crafting', [['Wool', 4]], []),
    gear('Grappling hook', 'smithing', [[IRON, 2], [ROPE, 1]], FORGE),
    gear('Signal whistle', 'crafting', [['Timber', 1]], ['carpentry']),

    // === LIGHT AND WRITING ===
    gear('Candle stubs', 'crafting', [['Lard', 1], ['Wool', 1]], ['boiling']),
    gear('Torches', 'crafting', [['Timber', 1], ['Lard', 1], ['Wool', 1]], []),
    gear('Oil flask (lamp fuel or trap use)', 'crafting', [['Lard', 1], ['Glass Vial', 1]], ['boiling']),
    gear('Lantern (hooded, bullseye, shuttered)', 'smithing', [[IRON, 1], ['Glass', 1], ['Candle stubs', 1]], ['hearth', 'hammer', 'pliers']),
    gear('Chalk (marking walls or floors)', 'crafting', [['Stone', 1]], ['chisel']),
    gear('Chalk or wax pencil', 'crafting', [['Stone', 1], ['Lard', 1]], []),
    gear(PAPER, 'crafting', [['Timber', 1], ['Fresh Water', 1]], ['boiling', 'mallet']),
    gear('Notebook or field journal', 'crafting', [[PAPER, 2], ['Leather', 1]], ['sewing', 'awl']),
    gear('Spellbook', 'crafting', [[PAPER, 4], ['Leather', 2]], ['sewing', 'awl']),
    gear('Charcoal sticks / Ink and quill', 'crafting', [['Coal', 1], ['Feathers', 1], ['Glass Vial', 1]], ['mortar']),
    gear('Compass (rare/expensive in low-tech worlds)', 'smithing', [[IRON, 1], ['Glass', 1], ['Bronze Ingot', 1]], ['hammer', 'tinkering']),
    gear('Small mirror (steel or polished bronze)', 'smithing', [['Bronze Ingot', 1]], ['hearth', 'hammer', 'whetstone']),

    // === SURVIVAL ===
    gear('Fishing line and hook', 'crafting', [['Wool', 1], [IRON, 1]], ['pliers']),
    gear('Fishing kit (line, hooks, sinker)', 'crafting', [['Fishing line and hook', 1], ['Leather', 1], ['Tin Ore', 1]], ['awl']),
    gear('Hunting knife / Skinning knife', 'smithing', [[IRON, 1], ['Leather', 1]], [...FORGE, 'whetstone']),
    gear('Game snare / Traps', 'smithing', [[IRON, 1], ['Wool', 1]], ['pliers']),
    gear('Meat hooks', 'smithing', [[IRON, 1]], FORGE),
    gear('Bait pouch', 'crafting', [['Leather', 1]], ['awl']),
    gear('Salt (for curing meat)', 'crafting', [['Salt', 2]], ['boiling']),
    gear('Water purifier (sand/filter cloth)', 'crafting', [['Wool', 1], ['Stone', 1], ['Coal', 1]], []),
    gear('Raincatcher', 'crafting', [['Raw Hide', 1], ['Timber', 1]], ['awl']),
    gear('Cooking spit / Tripod', 'smithing', [[IRON, 2]], FORGE),
    gear('Herbal pouch (foraging use)', 'crafting', [['Leather', 1], ['Wool', 1]], ['sewing']),
    gear('Mortar & pestle (grinding herbs)', 'crafting', [['Stone', 2]], ['chisel', 'mallet']),
    gear('Camouflage netting', 'crafting', [['Wool', 3], ['Wild Greens', 1]], ['sewing']),
    gear('Scent masker (animal dung, mud, herbs)', 'herbalism', [['Herbal Mixes', 1], ['Clay', 1]], ['mortar']),
    gear('Animal call (bird, deer, etc.)', 'crafting', [['Timber', 1]], ['carpentry']),
    gear('Snowshoes / Crampons', 'crafting', [['Timber', 2], ['Leather', 1], [IRON, 1]], ['carpentry', 'hammer']),
    gear('Ice axe or pick', 'smithing', [[IRON, 2], ['Timber', 1]], FORGE),

    // === TOOLS FOR MAKING THINGS ===
    gear('Hammer', 'smithing', [[IRON, 1], ['Timber', 1]], ['hearth', 'anvil', 'mallet']),
    gear('Mallet (wood or stone)', 'crafting', [['Timber', 2]], ['saw']),
    gear('Chisel', 'smithing', [[IRON, 1]], [...FORGE, 'whetstone']),
    gear('Tongs', 'smithing', [[IRON, 1]], FORGE),
    gear('Pliers', 'smithing', [[IRON, 1]], FORGE),
    gear('Awl (hole puncher)', 'smithing', [[IRON, 1], ['Timber', 1]], ['hearth', 'hammer', 'whetstone']),
    gear('Needle & thread', 'smithing', [[IRON, 1], ['Wool', 1]], ['hearth', 'hammer']),
    gear('Nails or iron spikes', 'smithing', [[IRON, 1]], FORGE),
    gear('Handsaw', 'smithing', [['Steel Ingot', 1], ['Timber', 1]], [...FORGE, 'whetstone']),
    gear('Wrench (rare, for gnome/dwarf tech)', 'smithing', [[IRON, 2]], FORGE),
    gear("Carpenter's tools", 'crafting', [['Handsaw', 1], ['Chisel', 1], ['Mallet (wood or stone)', 1], ['Leather', 1]], []),
    gear("Tinker's tools", 'crafting', [['Pliers', 1], ['Wrench (rare, for gnome/dwarf tech)', 1], ['Files / Rasps', 1], ['Leather', 1]], []),
    gear('Leatherworking tools', 'crafting', [['Awl (hole puncher)', 1], ['Needle & thread', 1], [IRON, 1], ['Leather', 1]], ['hearth', 'hammer']),
    gear('Smithing tools (miniature forge kit)', 'smithing', [[IRON, 4], ['Bellows', 1], ['Hammer', 1], ['Tongs', 1]], ['hearth', 'anvil']),
    gear("Alchemist's tools (non-magical use)", 'crafting', [['Glass', 3], ['Copper Ingot', 1], ['Mortar & pestle (grinding herbs)', 1]], ['hearth', 'glassblowing']),
    gear("Glassblower's pipe", 'smithing', [[IRON, 2]], FORGE),
    gear('Anvil (miniature or travel)', 'smithing', [[IRON, 6]], ['hearth', 'hammer', 'tongs']),
    gear('Bellows', 'crafting', [['Leather', 2], ['Timber', 2], [NAILS, 1]], ['carpentry', 'leatherwork']),
    gear('Forge tongs', 'smithing', [[IRON, 2]], FORGE),
    gear('Coal pouch', 'crafting', [['Coal', 3], ['Leather', 1]], ['awl']),
    gear(NAILS, 'smithing', [[IRON, 1]], FORGE),
    gear('Files / Rasps', 'smithing', [['Steel Ingot', 1]], [...FORGE, 'chisel']),
    gear('Whetstone (for sharpening)', 'crafting', [['Stone', 1]], ['chisel']),
    gear('Whetstone / Grindwheel', 'crafting', [['Stone', 3], ['Timber', 1], [IRON, 1]], ['chisel', 'carpentry']),
    gear('Bucket of sand or water', 'crafting', [['Timber', 2], [IRON, 1], ['Stone', 1]], ['carpentry']),

    // === EXPLORATION ===
    gear('Climbing spikes / Pitons', 'smithing', [[IRON, 1]], FORGE),
    gear('10-foot pole (trap checking)', 'crafting', [['Timber', 2]], ['saw']),
    gear('Pickaxe / Mattock', 'smithing', [[IRON, 2], ['Timber', 1]], [...FORGE, 'tongs']),
    gear('Shovel (folding or full-sized)', 'smithing', [[IRON, 1], ['Timber', 1]], FORGE),

    /*
     * Clearing tools for a base, by tier (`bases/data/Tools.ts`): the better tool is the next
     * metal up and a little more of it, so a tier is a step along the smithy's own ladder.
     */
    gear('Felling Axe', 'smithing', [[IRON, 2], ['Timber', 2]], [...FORGE, 'tongs']),
    gear('Steel Felling Axe', 'smithing', [['Steel Ingot', 2], ['Timber', 2]], [...FORGE, 'tongs', 'whetstone']),
    gear('Steel Pickaxe', 'smithing', [['Steel Ingot', 2], ['Timber', 1]], [...FORGE, 'tongs']),
    gear('Dwarven Drill', 'smithing', [['Steel Ingot', 3], ['Rough Gems', 1], ['Timber', 1]], [...FORGE, 'tongs', 'whetstone']),
    gear('Steel Spade', 'smithing', [['Steel Ingot', 1], ['Timber', 1]], FORGE),
    gear('Sickle', 'smithing', [[IRON, 1], ['Timber', 1]], [...FORGE, 'whetstone']),
    gear('Scythe', 'smithing', [['Steel Ingot', 1], ['Timber', 2]], [...FORGE, 'whetstone']),
    gear('Hoe', 'smithing', [[IRON, 1], ['Timber', 1]], FORGE),
    gear('Ball bearings (detect slants/traps)', 'smithing', [[IRON, 1]], ['hearth', 'tongs']),
    gear('Trowel', 'smithing', [[IRON, 1], ['Timber', 1]], FORGE),
    gear('Sledgehammer', 'smithing', [[IRON, 3], ['Timber', 1]], [...FORGE, 'tongs']),
    gear('Pulley system', 'crafting', [['Timber', 1], [IRON, 1], [ROPE, 1]], ['carpentry', 'hammer']),
    gear('Portable ladder or rope ladder', 'crafting', [[ROPE, 2], ['Timber', 2]], ['saw']),
    gear('Measuring cord or chain', 'crafting', [['Wool', 2]], []),
    gear('Plumb line', 'smithing', [['Tin Ore', 1], ['Wool', 1]], ['hearth']),
    gear('Glass marbles (for checking slopes)', 'crafting', [['Glass', 1]], ['glassblowing']),

    // === GETTING IN ===
    gear('Lockpicks', 'smithing', [['Steel Ingot', 1]], ['hearth', 'hammer', 'whetstone', 'pliers']),
    gear('Glass cutter', 'smithing', [['Steel Ingot', 1], ['Rough Gems', 1], ['Timber', 1]], ['hearth', 'hammer', 'whetstone']),
    gear('Wire saw', 'smithing', [['Steel Ingot', 1]], ['hearth', 'pliers']),
    gear('Pry bar', 'smithing', [[IRON, 2]], FORGE),
    gear('Small mirror on stick', 'crafting', [['Small mirror (steel or polished bronze)', 1], ['Timber', 1]], ['carpentry']),
    gear('Ear horn (to listen through walls)', 'smithing', [['Copper Ingot', 2]], FORGE),
    gear('Tripwire (to detect movement)', 'smithing', [['Copper Ingot', 1]], ['pliers']),
    gear('Smoke sticks (visibility manipulation)', 'crafting', [['Timber', 1], ['Coal', 1], ['Lard', 1]], ['mortar']),
    gear('Black cloth / Hood (stealth wear)', 'crafting', [['Wool', 2], ['Coal', 1]], ['sewing']),
    gear('False keys / Skeleton keys', 'smithing', [[IRON, 1]], ['hearth', 'hammer', 'whetstone']),
    gear('Grease / Oil for squeaky hinges', 'crafting', [['Lard', 1]], ['boiling']),
    gear('Dust pouch (detect footprints)', 'crafting', [['Stone', 1], ['Leather', 1]], ['mortar']),
    gear('Fake coin pouch', 'crafting', [['Leather', 1], ['Tin Ore', 1]], ['awl', 'hearth']),
    /*
     * The hood, the smoke and the grease, rolled together — a belt tool for Stealth and three
     * points of party stealth (`StealthGear.ts`). What smoke sticks and hinge grease are for.
     */
    gear("Nightrunner's Kit", 'crafting', [['Black cloth / Hood (stealth wear)', 1], ['Smoke sticks (visibility manipulation)', 2], ['Grease / Oil for squeaky hinges', 1], ['Scent masker (animal dung, mud, herbs)', 1]], ['sewing']),

    // === HORSE AND CART ===
    gear('Saddlebags', 'crafting', [['Leather', 4], [IRON, 1]], ['leatherwork', 'awl']),
    gear('Harness / Reins', 'crafting', [['Leather', 3], [IRON, 1]], ['leatherwork', 'awl']),
    gear('Pack saddle', 'crafting', [['Timber', 2], ['Leather', 2], [NAILS, 1]], ['carpentry', 'leatherwork']),
    gear('Feed bag', 'crafting', [['Leather', 1], ['Wool', 1]], ['awl']),
    gear('Tether rope', 'crafting', [['Wool', 2]], []),
    gear('Blanket roll', 'crafting', [['Blanket (wool or fur)', 1], ['Leather', 1]], ['awl']),
    gear('Spare horseshoes', 'smithing', [[IRON, 2], [NAILS, 1]], FORGE),
    gear('Cart grease', 'crafting', [['Lard', 2]], ['boiling']),
    gear('Wagon tools', 'smithing', [['Hammer', 1], ['Wrench (rare, for gnome/dwarf tech)', 1], [IRON, 2]], ['hearth', 'anvil']),
    gear('Animal bell', 'smithing', [['Bronze Ingot', 1]], ['hearth', 'tongs']),

    // === CARTS ===
    /*
     * Not items: the party owns a cart the way it owns a horse (`Conveyance.ts`), and it adds to
     * the trade loads the party can haul. The hand cart is pushed; the wagon wants a team, so its
     * recipe takes the harness, the pack saddle and spare shoes, and it counts only while the
     * party owns horses or mules. The wagon is the one thing Wagon tools are for.
     */
    { ...gear('Hand cart', 'crafting', [['Timber', 3], ['Nails or iron spikes', 2], ['Cart grease', 1]], ['carpentry', 'hammer']), conveyance: 'hand_cart' },
    {
        ...gear('Covered wagon', 'crafting', [
            ['Timber', 6], ['Nails or iron spikes', 3], ['Raw Hide', 3], ['Harness / Reins', 1],
            ['Pack saddle', 1], ['Spare horseshoes', 1], ['Cart grease', 1]
        ], ['wagonwright']),
        conveyance: 'covered_wagon'
    },

    // === BOATS ===
    /*
     * Owned by the party like a cart, and sailed like a bought boat (`Conveyance.ts`). Planks
     * and nails for the hull, rope for the rigging and the oar-tholes, wool for the sail, lard
     * for the caulking, and iron for the ram.
     */
    {
        ...gear('Unireme', 'crafting', [
            ['Timber', 12], ['Nails or iron spikes', 4], [ROPE, 3], ['Wool', 6], ['Lard', 2], [IRON, 2]
        ], ['carpentry', 'saw', 'hammer']),
        conveyance: 'unireme'
    },
    /*
     * The bireme, and the end of the mundane list: the pulley rigs the sail, the cord and the
     * plumb line true the keel, the coal pouch feeds the fire the tar is heated on, and the
     * bucket bails. Tar comes from a swamp's tar seep.
     */
    {
        ...gear('Bireme', 'crafting', [
            ['Timber', 20], ['Nails or iron spikes', 6], [ROPE, 4], ['Wool', 8], ['Tar', 4],
            ['Pulley system', 2], ['Measuring cord or chain', 1], ['Plumb line', 1],
            ['Coal pouch', 1], ['Bucket of sand or water', 1]
        ], ['carpentry', 'boiling']),
        conveyance: 'bireme'
    },

    // === COMPANY AND MANNERS ===
    gear('Coin pouch', 'crafting', [['Leather', 1]], ['awl']),
    gear('Signet ring (non-magical)', 'smithing', [['Silver Ingot', 1]], ['hearth', 'hammer', 'whetstone']),
    gear('Wax seal + candle', 'crafting', [['Candle stubs', 1], ['Lard', 1], ['Copper Ingot', 1]], ['boiling']),
    gear('Official writs / Charters', 'crafting', [[PAPER, 2], ['Charcoal sticks / Ink and quill', 1], ['Wax seal + candle', 1]], []),
    gear('Musical instrument (lute, flute, etc.)', 'crafting', [['Timber', 2], ['Bowstring', 2]], ['carpentry', 'saw']),
    gear('Dice / Playing cards', 'crafting', [[PAPER, 1], ['Timber', 1]], ['chisel']),
    gear('Flask (for alcohol)', 'crafting', [['Glass', 1]], ['glassblowing']),
    gear('Pipe & tobacco pouch', 'crafting', [['Timber', 1], ['Leather', 1], ['Herbal Mixes', 1]], ['carpentry', 'awl']),
    gear('Soap / Sand', 'crafting', [['Lard', 1], ['Salt', 1]], ['boiling']),
    gear('Comb / Brush', 'crafting', [['Timber', 1], ['Wool', 1]], ['carpentry']),
    gear('Perfume vial (rare)', 'herbalism', [['Glass Vial', 1], ['Feverfew', 1], ['Honey', 1]], ['mortar']),
    gear('Handkerchief', 'crafting', [['Wool', 1]], ['sewing']),
    gear('Disguise materials (face paint, wigs)', 'crafting', [['Wool', 2], ['Clay', 1], ['Coal', 1]], ['sewing', 'mortar'])
];
