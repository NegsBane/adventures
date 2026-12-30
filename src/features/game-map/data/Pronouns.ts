/**
 * He, she or they, in texts that were written once and are said about many people.
 *
 * A note on a trade was written for one imagined pedlar and said "he" of every one of them, and
 * half the pedlars are women. A text about a person writes `{They}`, `{they}`, `{them}`, `{their}`,
 * and `[buys|buy]` where the verb follows; here the person it is said of fills them in. Whoever is
 * not known is *they*.
 */

import { leaningOf, sexOfName } from './Names';

const WORDS = {
    female: { they: 'she', them: 'her', their: 'her' },
    male: { they: 'he', them: 'him', their: 'his' },
    unknown: { they: 'they', them: 'them', their: 'their' }
} as const;

/** The pronoun of somebody the player can see: the sex they are drawn as. */
export const pronounOf = (person?: { name?: string; title?: string }): keyof typeof WORDS => {
    const leaning = person?.title ? leaningOf(person.title) : undefined;
    if (leaning) return leaning === 'feminine' ? 'female' : 'male';
    return person?.name ? sexOfName(person.name) : 'unknown';
};

/** The text, said about this person. */
export const saidOf = (text: string, person?: { name?: string; title?: string }): string => {
    const which = pronounOf(person);
    const words = WORDS[which];
    return text
        .replace(/\{(they|them|their)\}/g, (_, word: 'they' | 'them' | 'their') => words[word])
        .replace(/\{(They|Them|Their)\}/g, (_, word: string) => {
            const said = words[word.toLowerCase() as 'they' | 'them' | 'their'];
            return said[0].toUpperCase() + said.slice(1);
        })
        .replace(/\[([^\]|]*)\|([^\]|]*)\]/g, (_, one: string, many: string) => (which === 'unknown' ? many : one));
};
