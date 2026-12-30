/**
 * Every creature can be the quarry of a job, and the job says how many: *"5 Goblin"* is what
 * brought this file about. So all of them are asked, and not only the goblin.
 */

import races from '../../../../public/assets/races.json';
import { counted, listed, plural, withArticle } from '../Words';

it('says more than one of something', () => {
    expect(plural('Goblin')).toBe('Goblins');
    expect(plural('Dire Wolf')).toBe('Dire Wolves');
    expect(plural('Harpy')).toBe('Harpies');
    expect(plural('Lich')).toBe('Liches');
    expect(plural('Stitched Man')).toBe('Stitched Men');
    expect(plural('Crown Man-at-Arms')).toBe('Crown Men-at-Arms');
    expect(plural('Blue Man of the Minch')).toBe('Blue Men of the Minch');
    expect(plural('Beast of Gévaudan')).toBe('Beasts of Gévaudan');
    expect(plural('Mudfolk')).toBe('Mudfolk');
    expect(plural('oak')).toBe('oaks');
});

it('has a plural for every kind of creature', () => {
    (races as Array<{ name: string }>).forEach(({ name }) => {
        const many = plural(name);
        expect(many).not.toMatch(/[^aeiou]ys$|[xz]s$|\b(wo)?mans\b|wolfs\b/i);
        expect(many.length).toBeGreaterThan(2);
    });
});

it('counts, lists and names', () => {
    expect(counted(1, 'Imp')).toBe('1 Imp');
    expect(counted(3, 'Imp')).toBe('3 Imps');
    expect(withArticle('Ogre')).toBe('an Ogre');
    expect(listed(['a', 'b', 'c'])).toBe('a, b and c');
    expect(listed(['a'])).toBe('a');
});
