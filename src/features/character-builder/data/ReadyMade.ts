/**
 * Characters that are ready to play: the quick way through the creator.
 *
 * Somebody who only wants to start should not have to weigh eight races against twelve classes
 * first. Each of these is a whole character in one click, built from the same races, classes,
 * professions and backgrounds as any other, and everything about them can still be changed
 * before they are made. They are kinds of adventurer, not people: the name is suggested apart.
 */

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
}

export const READY_MADE: ReadyMade[] = [
    {
        id: 'shield', title: 'The Shield-bearer',
        pitch: 'In front, in mail, behind a shield. The easiest to begin with.',
        raceId: 'human', classId: 'fighter', professionId: 'soldier', backgroundId: 'soldier', sex: 'female'
    },
    {
        id: 'pathfinder', title: 'The Pathfinder',
        pitch: 'A longbow from far off, and sharp eyes in wild country.',
        raceId: 'elf', classId: 'ranger', professionId: 'hunter', backgroundId: 'woodlander', sex: 'male'
    },
    {
        id: 'bookmage', title: 'The Book-mage',
        pitch: 'Flame and lightning from a distance. Frail: stay out of reach.',
        raceId: 'gnome', classId: 'wizard', professionId: 'scholar', backgroundId: 'sage', sex: 'female'
    },
    {
        id: 'mender', title: 'The Mender',
        pitch: 'Heals wounds, and holds the line in mail when it comes to it.',
        raceId: 'dwarf', classId: 'cleric', professionId: 'healer', backgroundId: 'acolyte', sex: 'male'
    },
    {
        id: 'shadow', title: 'The Shadow',
        pitch: 'Quiet feet and quick hands: locks, pockets and a blade from behind.',
        raceId: 'halfling', classId: 'rogue', professionId: 'thief', backgroundId: 'urchin', sex: 'female'
    },
    {
        id: 'stormer', title: 'The Stormer',
        pitch: 'The most health of all and a battle axe. Hits first and hardest.',
        raceId: 'orc', classId: 'barbarian', professionId: 'hunter', backgroundId: 'woodlander', sex: 'male'
    }
];
