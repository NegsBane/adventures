/**
 * Characters that are ready to play: the quick way through the creator.
 *
 * Somebody who only wants to start should not have to weigh eight races against twelve classes
 * first. Each of these is a whole character in one click, built from the same races, classes,
 * professions and backgrounds as any other, and everything about them can still be changed
 * before they are made. They are kinds of adventurer, not people: the name is suggested apart.
 *
 * Each has looks of their own as well (`looks`, in the words of the catalog), so that whoever takes
 * one sees a person and not the usual face of a race.
 */

import { Appearance } from '../types/Appearance';

export interface ReadyMade {
    id: string;
    /** What kind of adventurer this is. */
    title: string;
    /** What it is like to play. */
    pitch: string;
    raceId: string;
    classId: string;
    professionId: string;
    backgroundId: string;
    sex: 'female' | 'male';
    looks: Appearance;
}

export const READY_MADE: ReadyMade[] = [
    {
        id: 'shield', title: 'The Shield-bearer',
        pitch: 'In front, in mail, behind a shield. The easiest to begin with.',
        raceId: 'human', classId: 'fighter', professionId: 'soldier', backgroundId: 'soldier', sex: 'female',
        /* Red hair tied back for the helm, freckles, and a cut through one brow. */
        looks: {
            v: 1, seed: 11,
            set: {
                'general.age': 26, 'body.height': 171, 'body.weight': 70, 'body.build': 0.2, 'body.muscle': 0.45, 'body.definition': 0.4, 'body.posture': 'upright',
                'face.jawWidth': 0.2, 'face.cheekbones': 0.3, 'face.browThick': 0.2, 'face.eyeShape': 'almond', 'face.lipFull': 0.15,
                'hair.style': 'braid', 'hair.color': '#a2421c', 'hair.wavy': 0.35, 'hair.bangs': 'wispy',
                'eyes.color': '#4a6a3a', 'skin.tone': '#f6dcc4', 'skin.undertone': 'rosy', 'skin.freckles': 0.6, 'skin.tan': 0.15,
                'skin.marks': [{ design: 'scarThin', place: 'browL', size: 0.5, turn: 20 }]
            }
        }
    },
    {
        id: 'pathfinder', title: 'The Pathfinder',
        pitch: 'A longbow from far off, and sharp eyes in wild country.',
        raceId: 'elf', classId: 'ranger', professionId: 'hunter', backgroundId: 'woodlander', sex: 'male',
        /* A wood elf: brown skin, dark braids, and a vine that grows over the shoulder. */
        looks: {
            v: 1, seed: 23,
            set: {
                'general.age': 180, 'body.height': 190, 'body.weight': 70, 'body.muscle': 0.25, 'body.definition': 0.5,
                'face.cheekbones': 0.45, 'face.cheekHollow': 0.2, 'face.jawDefinition': 0.3, 'face.earLength': 0.35, 'face.eyeShape': 'upturned', 'face.browStyle': 'angled',
                'hair.style': 'warriorBraids', 'hair.color': '#3b2314', 'hair.highlights': 0.3, 'hair.highlightColor': '#8a5a2e',
                'eyes.color': '#8a7a3a', 'skin.tone': '#cf8f63', 'skin.undertone': 'golden',
                'deco.tattoos': [{ design: 'leafVine', place: 'shoulderR', color: '#2f4a3a' }],
                'makeup.paint': [{ design: 'elvenBrow', color: '#2f6b3a' }]
            }
        }
    },
    {
        id: 'bookmage', title: 'The Book-mage',
        pitch: 'Flame and lightning from a distance. Frail: stay out of reach.',
        raceId: 'gnome', classId: 'wizard', professionId: 'scholar', backgroundId: 'sage', sex: 'female',
        /* Buns the color of plums, round cheeks, and eyes that have read too long by candlelight. */
        looks: {
            v: 1, seed: 37,
            set: {
                'general.age': 95, 'body.height': 100, 'body.weight': 20, 'body.build': -0.2, 'body.posture': 'relaxed',
                'face.eyeSize': 0.35, 'face.cheeks': 0.35, 'face.noseShape': 'pointed', 'face.noseLength': 0.2, 'face.browStyle': 'rounded', 'face.browHeight': 0.3, 'face.eyeBags': 0.2, 'face.dimples': 0.4,
                'hair.style': 'twinBuns', 'hair.color': '#6a3a7a', 'hair.bangs': 'curtain', 'hair.gradient': 0.4, 'hair.rootColor': '#3a1f4a', 'hair.tipColor': '#b04a78',
                'eyes.color': '#c4801a', 'skin.tone': '#f6dcc4', 'skin.freckles': 0.35, 'skin.ruddy': 0.3,
                'makeup.paint': [{ design: 'gnomeDots', color: '#d8a83a' }], 'expression.rest': 'smile', 'expression.strength': 0.4
            }
        }
    },
    {
        id: 'mender', title: 'The Mender',
        pitch: 'Heals wounds, and holds the line in mail when it comes to it.',
        raceId: 'dwarf', classId: 'cleric', professionId: 'healer', backgroundId: 'acolyte', sex: 'male',
        /* An old hand at mending: a gray braided beard with gold rings, and a broad belly. */
        looks: {
            v: 1, seed: 41,
            set: {
                'general.age': 210, 'body.height': 131, 'body.weight': 88, 'body.build': 0.35, 'body.fat': 0.35, 'body.belly': 0.4,
                'face.noseShape': 'broad', 'face.noseWidth': 0.25, 'face.smileLines': 0.5, 'face.crowsFeet': 0.5, 'face.browStyle': 'bushy', 'face.fullness': 0.3,
                'hair.style': 'monk', 'hair.color': '#8c8884', 'hair.beard': 'twinBraids', 'hair.mustache': 'grand', 'hair.beardLength': 0.4, 'hair.beardJewelry': 'rings',
                'eyes.color': '#4a7a9a', 'skin.tone': '#dfa27a', 'skin.ruddy': 0.45,
                'deco.tattoos': [{ design: 'knotwork', place: 'forearmR', color: '#2c3a5a' }], 'expression.rest': 'smile', 'expression.strength': 0.3
            }
        }
    },
    {
        id: 'shadow', title: 'The Shadow',
        pitch: 'Quiet feet and quick hands: locks, pockets and a blade from behind.',
        raceId: 'halfling', classId: 'rogue', professionId: 'thief', backgroundId: 'urchin', sex: 'female',
        /* Dark curls cut with a knife, a crooked nose, soot on the cheeks, and a ring that was not bought. */
        looks: {
            v: 1, seed: 53,
            set: {
                'general.age': 24, 'body.height': 95, 'body.weight': 16, 'body.build': -0.3, 'body.fat': -0.3,
                'face.eyeShape': 'narrow', 'face.browAngle': 0.2, 'face.noseShape': 'crooked', 'face.chinWidth': -0.3, 'face.cheekbones': 0.2,
                'hair.style': 'shag', 'hair.color': '#1a1512', 'hair.curly': 0.45, 'hair.bangs': 'choppy',
                'eyes.color': '#3a7a6a', 'skin.tone': '#a0653f', 'skin.undertone': 'warm', 'skin.soot': 0.25,
                'deco.piercings': [{ place: 'helixL', jewelry: 'smallRing' }, { place: 'lobes', jewelry: 'stud', material: 'silver' }],
                'expression.rest': 'smirk', 'expression.strength': 0.5
            }
        }
    },
    {
        id: 'stormer', title: 'The Stormer',
        pitch: 'The most health of all and a battle axe. Hits first and hardest.',
        raceId: 'orc', classId: 'barbarian', professionId: 'hunter', backgroundId: 'woodlander', sex: 'male',
        /* Two hundred and eight centimeters, one tusk broken, and a hand in red over the face. */
        looks: {
            v: 1, seed: 67,
            set: {
                'general.age': 25, 'body.height': 208, 'body.weight': 142, 'body.build': 0.5, 'body.muscle': 0.75, 'body.definition': 0.7, 'body.shoulderWidth': 0.3,
                'face.brow': 0.4, 'face.jawWidth': 0.45, 'face.noseShape': 'flat', 'face.browAngle': 0.4,
                'hair.color': '#2a1b14', 'hair.goatee': 'short', 'eyes.color': '#c4801a', 'eyes.tusks': 'broken', 'eyes.tuskSize': 0.3,
                'skin.tone': '#6a8a48', 'skin.texture': 'weathered',
                'skin.marks': [{ design: 'scarClaw', place: 'chestL', size: 1.2, turn: -15 }],
                'deco.tattoos': [{ design: 'tribalBand', place: 'upperArmL', upright: 'limb', color: '#1a1a1e' }],
                'makeup.paint': [{ design: 'orcRed', color: '#a82a2a' }]
            }
        }
    }
];
