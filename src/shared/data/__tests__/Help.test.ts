/**
 * The help system, as a table.
 *
 * Help written as markup is help nobody can check. Written as data, *does this screen have
 * anything to say* is a question with an answer — which is the whole reason `Help.ts` is a
 * list of records rather than a component.
 *
 * These are the gaps a help system actually develops: a screen nobody wrote a topic for, a
 * key documented that does nothing, and prose that has drifted into naming source files.
 */

import { HELP_TOPICS, HelpScope, topicsFor, openingTopic } from '../Help';

/**
 * Every screen the app can be on. Kept here so a new section fails this rather than nothing.
 *
 * One, and it used to be six. The other five were authoring screens reachable from a menu,
 * and they are a separate project now — help for a screen nobody can open describes a game
 * that is not the one being played.
 */
const SCREENS: HelpScope[] = ['map'];

describe('the help table', () => {
    it('has no two topics under one id', () => {
        const ids = HELP_TOPICS.map(topic => topic.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('says something on every screen', () => {
        const mute = SCREENS.filter(scope =>
            !HELP_TOPICS.some(topic => topic.scope === scope));

        expect(mute).toEqual([]);
    });

    it('gives every topic a title, a summary and something to read', () => {
        const thin = HELP_TOPICS.filter(topic =>
            topic.title.trim() === ''
            || topic.summary.trim() === ''
            || topic.body.length === 0
            || topic.body.some(line => line.trim() === ''));

        expect(thin.map(topic => topic.id)).toEqual([]);
    });

    /**
     * Written for the player, not for whoever is reading the source.
     *
     * The charter asks that the game be learnable from inside it. A help topic that names a
     * file has stopped doing that — it is a comment that escaped.
     */
    it('never names a source file at the player', () => {
        const leaked = HELP_TOPICS.filter(topic =>
            topic.body.some(line => /\.tsx?\b|[A-Za-z]+\.ts\b|useState|const /.test(line)));

        expect(leaked.map(topic => topic.id)).toEqual([]);
    });

    it('documents the key that opens it', () => {
        const keys = HELP_TOPICS.flatMap(topic => topic.keys ?? []).map(([key]) => key);
        expect(keys).toContain('F1');
    });
});

describe('what F1 opens', () => {
    it('opens at the screen it was pressed on', () => {
        SCREENS.forEach(scope => {
            expect(openingTopic(scope).scope).toBe(scope);
        });
    });

    /**
     * And everything else stays listed.
     *
     * Help sometimes means *help with the thing I read about yesterday*, so a panel that
     * showed only the current screen's topics would answer a narrower question than the one
     * being asked.
     */
    it('lists every topic wherever it is opened from', () => {
        SCREENS.forEach(scope => {
            expect(topicsFor(scope)).toHaveLength(HELP_TOPICS.length);
        });
    });

    /**
     * The things true everywhere come after the screen's own topics.
     *
     * Asked of the map, which is the only screen there is. The third clause of the ordering
     * — *and then the other screens* — has nothing left to sort, which is what having one
     * screen means rather than something to work around.
     */
    it('puts the general topics after the ones for the screen', () => {
        const order = topicsFor('map').map(topic => topic.scope);
        const firstGeneral = order.indexOf('general');
        const lastMap = order.lastIndexOf('map');

        expect(firstGeneral).toBeGreaterThan(lastMap);
        expect(order.slice(firstGeneral).every(one => one === 'general')).toBe(true);
    });
});
