/**
 * What the game will tell you when you ask.
 *
 * A table rather than a component tree, for the reason every catalogue in this codebase is
 * one: help written as markup is help nobody can search, count, or check for gaps. Here a
 * topic is data, so the panel is a renderer and *does this screen have help* is a question
 * with an answer.
 *
 * ## Written for the player
 *
 * Not for whoever is reading the source. The charter asks that the game be learnable from
 * inside it — no spec-check walls, no reading a wiki to find out that a shove is free — and
 * everything below is the smallest honest version of something a player would otherwise have
 * to find out by losing.
 *
 * ## Keyed to where you are
 *
 * F1 opens at the topic for the screen you are on, because *help* usually means *help with
 * this*. Everything else stays listed underneath: a help system that hid the rest would be
 * answering a narrower question than the one being asked.
 */

import { VERSION_ONE } from '../config/version';

/** The screens help can be asked from. Matches the app's own sections. */
/**
 * Which screen a topic belongs to.
 *
 * Two, and it used to be seven. Five of them named authoring screens — items, rooms,
 * characters, spells, conditions — that a player could open from a menu, and those have
 * gone, along with the topics that explained them. Help for a screen
 * nobody can reach is worse than no help: it describes a game that is not the one being
 * played.
 */
export type HelpScope =
    | 'map'
    /** Not a screen: things true everywhere. */
    | 'general';

export interface HelpTopic {
    id: string;
    title: string;
    /** Where this is the *first* thing to say. `general` topics come last, always. */
    scope: HelpScope;
    /** One line, for the contents list. */
    summary: string;
    /**
     * The body, as paragraphs.
     *
     * Strings rather than markup so that a topic can be counted, searched and spell-checked,
     * and so that the panel decides how a paragraph looks rather than the content deciding.
     */
    body: string[];
    /** Keys this topic is about, as `[key, what it does]`. */
    keys?: Array<[string, string]>;
}

const EVERY_TOPIC: HelpTopic[] = [
    /* ---- The game itself ---------------------------------------------------- */
    {
        id: 'live-world',
        title: 'In the world',
        scope: 'map',
        summary: 'Walking, fighting, swapping, riding and sailing in the live world.',
        body: [
            'You are one member of the party at a time, and only that one is seen while all is quiet. '
            + '**Q** makes you the next of them, on the very spot. When somebody attacks, the others are '
            + 'there at once: they fight, heal and keep out of the way by themselves, and go again when it is over.',
            'There are no turns. **Block** takes most of a blow and tires you; a block raised just '
            + 'before the blow lands is a **parry**, and leaves whoever struck wide open. A blow from '
            + 'behind hurts more, and a heavy one gets through a guard. Everything strenuous spends '
            + 'the breath in the bar below, and standing still brings it back.',
            'What glints or has a name over it can be used with **E**: doors, chests, stairs, '
            + 'people, a friend on the ground, a horse, the helm of a boat. Crates, pots and '
            + 'barrels break. They are whole again when you come back.',
            'At your own base, **B** opens the build window. Choose something and look at the ground: '
            + 'it stands there before it is built, in a frame that is green where it can go and red '
            + 'where it cannot, and **E** sets the party to work. The card in the corner says what it '
            + 'costs and why a place is refused. **G** lays a row from the last one to where you look. '
            + 'Blue frames are planned, orange ones are broken; **E** on a planned tile builds it and '
            + 'then every planned tile you walk past, and **X** on one cancels it.',
            'To clear ground, look at a tree, a rock or a patch of meadow: the card says what it '
            + 'takes and what it gives. **E** clears it now. **G** marks it instead, in yellow, and '
            + '**Shift G** marks all like it close by: marked ground is cleared as the party walks '
            + 'past, so nobody has to wait beside a tree. **X** stops whatever is going on.',
            'On a boat, **E** at the helm lets go of it, and you can walk about the deck. If '
            + 'somebody goes overboard, swim to the hull and climb with **E**.',
            'What to do next stands under the date, and a light in the country shows the way there; '
            + 'in a town it leads to whoever you have to speak to. **Lead the way**, on the Work card, '
            + 'puts it out, or lights it for another job.',
            'Press **Escape** to have the mouse back; the world waits until you click it again. '
            + 'The **☰** menu, under **Settings**, has the mouse, the sound and the picture, and '
            + 'turns the live world off for those who would rather play on the flat map, in turns.'
        ],
        keys: [
            ['W A S D', 'Walk; the mouse looks around'],
            ['Shift', 'Sprint, or gallop'],
            ['Space', 'Jump'],
            ['C', 'Crouch, and be harder to notice'],
            ['Alt', 'Dodge, the way you are going'],
            ['Left button', 'Strike; with a bow, shoot an arrow'],
            ['Right button', 'Block; just in time, parry'],
            ['Middle button or R', 'A heavy blow'],
            ['V', 'Thrust'],
            ['X', 'Change between the bow and what is in your hands'],
            ['F', 'Throw the spell that is ready: the last one you used'],
            ['1 to 9', 'Cast the spell, or use the thing, with that number on the bar'],
            ['E', 'Use, speak, help up, climb, ride'],
            ['T', 'Try a skill: a list opens, and a number picks from it'],
            ['Q and Z', 'Be the next or the previous member'],
            ['H', 'Whistle for your horse'],
            ['N', 'On the road: make camp for the night'],
            ['M', 'The map of where you are, as large as the window; in a dungeon, also to the floors you know'],
            ['Shift M', 'The world map: every place you know, and setting out for it'],
            ['B', 'Put to sea, or land; at your base, build'],
            ['G', 'At your base: mark ground to clear, or lay a row'],
            ['X', 'At your base: stop, or cancel a plan']
        ]
    },
    {
        id: 'getting-started',
        title: 'Getting started',
        scope: 'map',
        summary: 'Make somebody, set out, and find the rest of your party in the world.',
        body: [
            'A run begins with exactly one character. Press Create a character: take somebody '
            + 'ready-made, let the game surprise you, or build your own step by step. You see '
            + 'them as you go, and what you have begun is kept if you leave.',
            'You will not build a party at the start, and that is deliberate: companions are '
            + 'found out in the world — in a street, in a ruin, at a guild — and a companion '
            + 'you met somewhere is worth more than one you picked off a list.',
            'Everything you do is saved as you do it. There is no save button and there is '
            + 'nothing to lose by closing the window.'
        ]
    },
    {
        id: 'travel',
        title: 'Travelling',
        scope: 'map',
        summary: 'The overworld, how far a day goes, and what the weather is doing to you.',
        body: [
            'Click a tile to walk to it. How far you get in a day depends on the ground, the '
            + 'weather, what you are carrying and whether you have a horse or a boat.',
            'Places you have not found yet are not on the map. Walk near one and it is yours '
            + 'for good — discovery is permanent, and so is everything else you achieve.',
            'The line behind your leader is the rest of the party walking in single file. It '
            + 'is not decoration: that order decides who is in front when something happens.',
            'The minimap always has north at the top. In the live world a small compass sits in '
            + 'its upper left corner: the top of the dial is the way you are looking, and the red '
            + 'needle with the **N** points to north from there.',
            'In winter snow lies on the country all season long, whatever the day\'s weather. Only '
            + 'the desert stays bare. The tundra is white until summer.'
        ]
    },
    {
        id: 'fighting',
        title: 'Fighting in turns',
        scope: 'map',
        summary: 'On the flat map: turns, the action bar, and the things that are free.',
        body: [
            'A fight runs in rounds. On your turn you have movement and one action. The '
            + 'buttons along the bottom of the map are everything that action could be: a '
            + 'weapon in your other hand, a spell, a potion, a shove, a combination with a '
            + 'companion, or a skill.',
            'Swapping weapons is free. So is looking at anything — every tile, every button '
            + 'and every creature has a tooltip, and the tooltip on a monster tells you what '
            + 'it can do. That is not a secret to be earned; it is how you decide.',
            'Nobody dies from losing a fight. You wake somewhere, lighter and hurt, and you '
            + 'carry on. The game will take time and money off you. It will not take the run.'
        ]
    },
    {
        id: 'skills',
        title: 'Using a skill on something',
        scope: 'map',
        summary: 'Try a skill on a trap, a gate, a wound or a monster.',
        body: [
            'The **Try** row on the action bar lists what the thing beside you could have a '
            + 'skill used on it. Choose what you are trying and what you are trying it with, '
            + 'then click what you are trying it on.',
            'In the live world, **T** opens the same list and a number picks from it, so the mouse stays '
            + 'with the world. There is nothing to click: it is tried on what lies ahead of you, on what '
            + 'is close by, or on whoever needs it most, yourself included. The buttons show the same keys.',
            'Most things can be attempted by more than one skill. A trap will yield to steady '
            + 'hands or to understanding how it was built, and a party that brought neither '
            + 'specialist is still allowed to try with whoever they have.',
            'The tooltip tells you what you bring and what the moment is doing to you — the '
            + 'dark, the weather, somebody swinging at you, a hand from a companion, and what '
            + 'your other skills are worth here. Those numbers are never hidden from you.'
        ]
    },
    {
        id: 'light',
        title: 'Light',
        scope: 'map',
        summary: 'Underground is dark, and dark ground is harder to work on.',
        body: [
            'Underground, anything outside the light you are carrying is drawn dim. You can '
            + 'still walk there — the party knows the corridor is there — but a skill used in '
            + 'the dark is a skill used by feel, and it is harder.',
            'A torch is three copper and a lantern is brighter. A light spell does the same '
            + 'job and follows whoever it was cast on. Bring one of the three.'
        ]
    },
    {
        id: 'magic',
        title: 'Casting',
        scope: 'map',
        summary: 'Focus, aiming, and why some spells cost nothing.',
        body: [
            'In the live world a spell that is thrown is made ready on the bar and thrown with '
            + '**F**, where you look; one for your own is cast as you choose it.',
            'On the road you need no camp to cast. The **Actions** card lists the spells of '
            + 'whoever you lead, and the number keys cast them as you walk: a heal goes to whoever '
            + 'needs it most, a ward or a light to those it is for. A spell that goes out at foes '
            + 'waits for a fight, and its button says so. Resting still needs a camp.',
            'On the flat map the same card has a row for each member who has something to cast: '
            + 'the spells for using rather than fighting. Click one and it is cast on the spot, for '
            + 'its focus. Spells that hurt are kept for a fight, where there is somebody to aim at.',
            'On the flat map, choose a spell, then choose where it lands. The map shows you exactly which '
            + 'tiles it will cover before you commit, including the ones with your own people '
            + 'standing on them.',
            'Spells cost focus. It comes back as you walk and, in the live world, slowly '
            + 'by itself; and all at once when you rest. Some spells cost nothing at all: '
            + 'a caster who has spent everything must still have something to do on their '
            + 'turn, so every caster keeps a handful of at-will spells for ever.'
        ]
    },
    {
        id: 'saves',
        title: 'Games and saves',
        scope: 'map',
        summary: 'Keep more than one run, and move between them.',
        body: [
            'Every party is its own game, with its own world, its own history and its own '
            + 'companions. The **☰** at the left end of the bar above the map lists them all, '
            + 'and begins another.',
            'Switching is instant and nothing is lost either side of it — the run you left is '
            + 'exactly where you left it, down to the round of the fight you were in.',
            'The game begins on its **title page**, where you go on with the last game, open another '
            + 'or begin a new one. The last lines of the log are kept with each.',
            'Starting a new game does not touch the old one. Deleting one asks first, and '
            + 'then it is gone: the party, its world and everything that happened in it.',
            '**Your games are kept in this browser, on this computer only.** To keep a copy, open **Back up / Restore** '
            + '(on the title page, in the list of games and in the settings) and choose **Back up everything**: '
            + 'the browser saves one file with every game, your characters, the hall of fame and your settings. '
            + 'Keep it somewhere else, on a stick or in a cloud folder. **Export** beside a game saves only that one.',
            '**To move to another computer:** 1. Here, back up everything. 2. Take the file along. 3. Open the game '
            + 'there, and on its title page choose **Restore a backup**. 4. Choose the file, or drop it on the window. '
            + '5. Look at what is in it, and choose **Restore everything**. Then open a game and play on.',
            'Where there are games already, those in the file are **added beside them**. If one of them is there too, '
            + 'keep both or put the one from the file in its place. **Replace everything here** clears that '
            + 'computer first, and asks before it does. Close the game’s other windows while you restore.',
            'The same **☰** opens **Settings**: whether random encounters happen on the road '
            + '(kept per game), and whether the cells the party can reach are ringed on the map '
            + '(kept for every game, and off unless you turn it on).'
        ]
    },

    /* ---- Everywhere ---------------------------------------------------------- */
    {
        id: 'keys',
        title: 'Keys',
        scope: 'general',
        summary: 'What the keyboard does.',
        body: [
            'The game is playable with a mouse alone. These are shortcuts, not requirements.'
        ],
        keys: [
            ['F1', 'Help — this panel, opened at wherever you are'],
            ['Escape', 'Close whatever is open, the window on top first'],
            ['Arrow keys', 'Walk, on the overworld and on a map'],
            ['Enter', 'On the flat map: go into the town or dungeon you are standing on, or harvest the resource there; leave by the way out you are standing on'],
            ['Tab or I', 'Open the sheet of whoever is acting (I closes it again; inside it, Tab moves between controls)']
        ]
    },
    {
        id: 'promises',
        title: 'What the game promises',
        scope: 'general',
        summary: 'The rules the game holds itself to.',
        body: [
            '**Nothing is unwinnable.** There is no state you can reach that you cannot get '
            + 'out of, and no fight you can lose that ends the run.',
            '**Nothing is hidden that you need.** If a number is affecting you, it is written '
            + 'somewhere you can read. Tooltips are not a reward.',
            '**There is more than one way.** A locked way yields to a key, a shoulder, a skill '
            + 'or a way round. If you can only see one answer, there is another.',
            '**Nobody is a spare part.** No companion is a worse version of another, and no '
            + 'party composition is a mistake you have to live with.',
            '**Gold buys comfort, never survival.** Anything you need can be found.',
            '**What you achieve stays achieved.** A place you cleared is cleared. A thing you '
            + 'found is found.'
        ]
    }
];

/** The topics for a screen, the most relevant first, with the general ones last. */
/** Version 1 has no live world to explain. */
export const HELP_TOPICS: HelpTopic[] = EVERY_TOPIC.filter(topic => !VERSION_ONE || topic.id !== 'live-world');

export const topicsFor = (scope: HelpScope): HelpTopic[] => [
    ...HELP_TOPICS.filter(topic => topic.scope === scope),
    ...HELP_TOPICS.filter(topic => topic.scope === 'general'),
    ...HELP_TOPICS.filter(topic => topic.scope !== scope && topic.scope !== 'general')
];

/** Whichever topic F1 should open at, from wherever it was pressed. */
export const openingTopic = (scope: HelpScope): HelpTopic => topicsFor(scope)[0];
