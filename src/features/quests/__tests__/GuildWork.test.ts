/**
 * A guildhall always has work.
 *
 * The guildmaster's own line is *"Work is on the board"*, and the generator has given the
 * guild the first slot on the board since quests landed. Reported, and then measured:
 * **nought of nineteen settlements with a guildmaster had anything from them.**
 *
 * Two faults behind it, and the second is the one that matters:
 *
 *   1. Every one of the eleven jobs a guildmaster could post needed a **ruin within reach**.
 *      A settlement with no dungeon near it had a guildhall and an empty hand, for ever —
 *      a board is pure in its seed, so it does not improve on a second visit.
 *   2. Each slot took **eight random draws** from its pool and gave up. That is a coin toss
 *      dressed as a search: a pool holding two buildable templates out of thirteen misses
 *      both about a quarter of the time and posts nothing at all. Every slot had it.
 */

import { generateQuestsForLocation } from '../utils/QuestGeneration';
import { QUEST_TEMPLATES } from '../data/Templates';
import { monsterRoster } from '../../character-builder/data/Roster';
import { createRng } from '../../../shared/utils/Rng';

const RUINS = [
    { id: 'd1', name: 'The Sunken Warren', kind: 'dungeon', difficulty: 3 },
    { id: 'd2', name: 'Barrow Deep', kind: 'dungeon', difficulty: 5 }
];

const NEIGHBOURS = [{ id: 'c1', name: 'Millbrook', kind: 'city', difficulty: 2 }];

/** A settlement's board, with whatever happens to be around it. */
const board = (seed: string, options: {
    roles: string[];
    ruins?: boolean;
    neighbours?: boolean;
}) => generateQuestsForLocation({
    rng: createRng(seed),
    locationId: 'loc_city_x',
    locationName: 'Ashford',
    partyLevel: 3,
    sites: options.ruins === false ? [] : RUINS,
    towns: options.neighbours === false ? [] : NEIGHBOURS,
    roster: monsterRoster(),
    roles: options.roles
});

/** Trades a modest settlement might hold. */
const TOWNSFOLK = ['guildmaster', 'reeve', 'innkeeper', 'smith', 'healer', 'watchman'];

describe('the guild slot', () => {
    it('posts something wherever there is a guildmaster', () => {
        const empty: string[] = [];

        for (let n = 0; n < 30; n++) {
            const quests = board(`guild:${n}`, { roles: TOWNSFOLK });
            if (!quests.some(quest => quest.giver.role === 'guildmaster')) {
                empty.push(`seed ${n}`);
            }
        }

        expect(empty).toEqual([]);
    });

    /**
     * The fault as reported: a town with nothing to send anybody to.
     *
     * Every guild template wanted a ruin, so a settlement without one opened that door on an
     * empty hand. Two templates that build from the town alone are what fixed it.
     */
    it('posts something even with no ruins and no neighbours', () => {
        const empty: string[] = [];

        for (let n = 0; n < 30; n++) {
            const quests = board(`alone:${n}`, {
                roles: TOWNSFOLK, ruins: false, neighbours: false
            });
            if (!quests.some(quest => quest.giver.role === 'guildmaster')) {
                empty.push(`seed ${n}`);
            }
        }

        expect(empty).toEqual([]);
    });

    /** And there is guild work that needs nothing but the town, or the above is luck. */
    it('ships work a guildhall can post with nothing around it', () => {
        const standalone = QUEST_TEMPLATES.filter(template =>
            template.roles.includes('guildmaster')
            && template.steps.every(builder => builder({
                rng: createRng('alone'),
                hereId: 'loc_city_x',
                hereName: 'Ashford',
                sites: [],
                towns: [],
                roster: monsterRoster(),
                goods: [],
                partyLevel: 3
            }) !== null));

        expect(standalone.length).toBeGreaterThan(0);
    });
});

describe('a slot that cannot be filled', () => {
    /**
     * A board asks for four jobs and should come back with four.
     *
     * The random-draw loop meant a settlement quietly came back with two, and nothing said
     * so — the slot simply produced nothing.
     */
    it('fills every slot a settlement asks for', () => {
        const thin: string[] = [];

        for (let n = 0; n < 30; n++) {
            const quests = board(`full:${n}`, { roles: TOWNSFOLK });
            if (quests.length < 4) thin.push(`seed ${n}: ${quests.length}`);
        }

        expect(thin).toEqual([]);
    });

    /** And a settlement with nobody worth asking still has no work, rather than throwing. */
    it('says nothing when there is nobody to ask', () => {
        expect(board('camp', { roles: ['carpenter', 'potter'] })).toEqual([]);
    });
});

describe('who a job is posted by', () => {
    /** Never somebody the settlement does not have. */
    it('only ever names a trade the settlement holds', () => {
        const strangers: string[] = [];

        for (let n = 0; n < 30; n++) {
            board(`who:${n}`, { roles: TOWNSFOLK }).forEach(quest => {
                /* No role at all is its own fault: the job is a door nobody can knock on. */
                const role = quest.giver.role;

                if (role === undefined || !TOWNSFOLK.includes(role)) {
                    strangers.push(`${role ?? 'nobody'} (seed ${n})`);
                }
            });
        }

        expect(strangers).toEqual([]);
    });

    /**
     * And the guild slot does not put a hunter's job under a guildmaster.
     *
     * When the guild's own pool cannot be built the slot falls back to the rest of the
     * board, and the role has to follow what was actually built.
     */
    it('posts under the guildmaster only what a guildmaster may post', () => {
        /*
         * Matched on the title, which is the only thing a quest keeps of its template.
         * Placeholders are filled in by then, so the fixed part before the first `{` is what
         * can be compared — and a template whose title is entirely a placeholder is skipped
         * rather than matching everything.
         */
        const stem = (title: string): string => (title.split('{')[0] ?? '').trim();

        const guildStems = QUEST_TEMPLATES
            .filter(one => one.roles.includes('guildmaster'))
            .map(one => stem(one.title))
            .filter(one => one.length > 0);

        const wrong: string[] = [];

        for (let n = 0; n < 30; n++) {
            board(`role:${n}`, { roles: TOWNSFOLK, ruins: false, neighbours: false })
                .filter(quest => quest.giver.role === 'guildmaster')
                .forEach(quest => {
                    if (!guildStems.some(one => quest.title.startsWith(one))) {
                        wrong.push(`seed ${n}: "${quest.title}"`);
                    }
                });
        }

        expect(wrong).toEqual([]);
    });
});
