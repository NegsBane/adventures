/**
 * The prologue: why you are here, and what to do about it.
 *
 * A run used to begin on an empty overworld with no quest, no destination and no line of
 * narration — the game's whole first move was *pick a direction*. This is the answer to
 * that, and it is deliberately not a tutorial: nothing here explains a control. It explains
 * **why the player is standing where they are standing**, and ends with something to do.
 *
 * ## Why it is a table
 *
 * The same argument the help topics make. Prose written into a component cannot be counted,
 * cannot be checked for a screen that has lost its audio, and cannot be replaced without
 * touching the renderer. Here a screen is a record with a picture, a voice and some
 * paragraphs, and `StoryOverlay` is a renderer.
 *
 * The text is second person and never names the character, so it works whoever the player
 * chose to be.
 */

export interface StoryScreen {
    id: string;
    /** Shown above the text, so a player can tell where they are in it. */
    title: string;
    /** Paragraphs. Strings rather than markup, for the reason the help topics are. */
    body: string[];
    /** Served out of `public/story`. */
    image: string;
    /** The reading of this screen. When it ends, the story moves on by itself. */
    audio: string;
}

export const PROLOGUE_TITLE = 'The Stranger at the Gate';

export const PROLOGUE: StoryScreen[] = [
    {
        id: 'before',
        title: 'Before',
        image: '/story/screen1.jpg',
        audio: '/story/screen1.mp3',
        body: [
            'You were never the hero of anything.',
            'You were the one who fixed things. Night shift at the rail yard, third track '
            + 'from the water tower, where the lamps buzzed and the rain never quite '
            + 'stopped. Frozen switches, dead signal relays, brakes that screamed. If it '
            + 'broke at 3 a.m., it landed on you, and by morning it worked and nobody '
            + 'wondered why.',
            'You liked it that way. Mostly.',
            'Home was two rooms above a laundromat, and a kid brother who waited up, '
            + 'pretending he wasn’t. Every night you left the same promise on the kitchen '
            + 'table, scribbled on the back of a receipt:',
            'Back before you wake.',
            'You had never once broken it.'
        ]
    },
    {
        id: 'moment',
        title: 'The Moment',
        image: '/story/screen2.jpg',
        audio: '/story/screen2.mp3',
        body: [
            'Tonight the storm came early. You were crossing the yard on your last round, '
            + 'collar up, thermos empty, thinking about breakfast, when the signal lamp at '
            + 'the end of the track turned white.',
            'Not the flicker of a fault. A clean, steady white, like a held breath.',
            'The rails began to hum. Then the puddles. Then your teeth.',
            'Somewhere far away, something struck a note like a bell rung underwater, and '
            + 'the whole world leaned toward it.',
            'You grabbed for the signal post. It was gone. Not moved, gone, along with the '
            + 'gravel, the water tower, the rain. Your keys slid out of your pocket like '
            + 'sand. Your phone crumbled to warm dust in your hand. You thought of the note '
            + 'on the kitchen table and tried to say your brother’s name.',
            'And in the dark, very close, a voice that was not yours and not quite human '
            + 'said, softly, as if relieved:',
            '“There you are.”'
        ]
    },
    {
        id: 'arrival',
        title: 'Arrival',
        image: '/story/screen3.jpg',
        audio: '/story/screen3.mp3',
        body: [
            'Cold. Wet stone against your cheek.',
            'You wake on cobblestones at the edge of a crossroads. Your boots are still on. '
            + 'You are still damp from a rain that isn’t falling here. You are wearing an '
            + 'outfit you don’t recognise with gear from another age, and the coins in your '
            + 'pocket are unrecognisable. You have nothing else but breath and a pulse that '
            + 'won’t slow down.',
            'The sky is wrong. A pale gold sun climbs over the hills, and beside it, in full '
            + 'daylight, hangs a second moon, thin and white as a chipped tooth.',
            'Below you, a town spills down the hillside: crooked slate roofs, chimneys '
            + 'pulling woodsmoke into the morning, a bell tower with a slight lean. Market '
            + 'awnings are unfurling in reds and yellows. A river glints beyond the walls. '
            + 'Somewhere a hammer starts ringing against iron. A weathered signpost points '
            + 'three ways in letters you have never seen before, and somehow, unsettlingly, '
            + 'you can read them.',
            'Nobody rushes to help. A woman with a basket slows, takes in your clothes, your '
            + 'face, and hurries on, glancing back once, as if you had reminded her of '
            + 'something she’d hoped to forget. A stray dog sniffs your boot and decides '
            + 'you’re not worth the trouble.'
        ]
    },
    {
        id: 'call',
        title: 'The Call',
        image: '/story/screen4.jpg',
        audio: '/story/screen4.mp3',
        body: [
            'You could sit here. The world would let you.',
            'But you know one thing about yourself: when something is broken, you don’t wait '
            + 'for it to fix itself. You find where it fails, and you start there.',
            'This place is a machine you don’t understand yet, and it’s full of people who '
            + 'do. Someone here knows the name of this town. Someone knows why that woman '
            + 'looked at you the way she did. Someone might even have heard a bell ring '
            + 'underwater.',
            'You have no direction. No purpose. No allies. No map.',
            'You have a promise you’re not finished keeping.',
            'Stand up.'
        ]
    }
];

/**
 * What the player is asked to do when the story lets them go.
 *
 * Deliberately not a quest. It names no giver, has no reward and cannot be failed — it is
 * the sentence the prologue ends on, kept somewhere the player can find it again after the
 * overlay has closed.
 */
export const PROLOGUE_OBJECTIVE =
    'Find out where you are. Talk to the people of the town.';
