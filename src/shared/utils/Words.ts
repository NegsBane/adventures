/**
 * English for things the game counts: *five goblins*, *a wyvern*, *an ogre*.
 *
 * A job said *"Put down 5 Goblin"*, and two other places added an *s* to whatever they had, so a
 * summoner called up *two Dire Wolfs*. Every name of a creature goes through here: the words that
 * follow no rule are a list, everything else follows the few rules there are.
 */

/** The last word of a name, where no rule gives its plural. Matched without regard to case. */
const IRREGULAR: Record<string, string> = {
    man: 'men', woman: 'women', wolf: 'wolves', thief: 'thieves', dwarf: 'dwarves', elf: 'elves', knife: 'knives', loaf: 'loaves',
    mouse: 'mice', goose: 'geese', foot: 'feet', tooth: 'teeth', child: 'children', ox: 'oxen',
    cyclops: 'cyclopes', succubus: 'succubi', colossus: 'colossi', homunculus: 'homunculi', tempestarius: 'tempestarii', jaculus: 'jaculi',
    khalkotauros: 'khalkotauroi', kallikantzaros: 'kallikantzaroi', karkinos: 'karkinoi', vrykolakas: 'vrykolakes'
};

/** Names that are already many, or that their own language never changes. */
const UNCHANGED = new Set([
    'sheep', 'deer', 'fish', 'moss', 'dead', 'bones', 'militia', 'spartoi', 'blemmyae', 'hounds', 'sluagh', 'catoblepas',
    'oni', 'kitsune', 'nekomata', 'tengu', 'kappa', 'jiangshi', 'kirin', 'qilin', 'nue', 'baku', 'heikegani', 'tsuchigumo', 'ōmukade',
    'umibōzu', 'namazu', 'bake-kujira', 'bake-danuki', 'kasa-obake', 'chōchin-obake', 'ittan-momen', 'kamaitachi', 'yuki-onna',
    'noppera-bō', 'hyakume', 'jorōgumo', 'nukekubi', 'bulgasari', 'lamassu', 'girtablullu', 'mušḫuššu', 'strigoi', 'leshy'
]);

/** Whole names in which the word that is counted is not the last one. */
const WHOLE: Record<string, string> = {
    'cat sìth': 'Cats Sìth', 'la llorona': 'Lloronas'
};

const likeIn = (word: string, plural: string): string =>
    (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() ? plural[0].toUpperCase() + plural.slice(1) : plural);

const pluralWord = (word: string): string => {
    const low = word.toLowerCase();
    if (UNCHANGED.has(low) || /folk$/.test(low)) return word;
    if (IRREGULAR[low]) return likeIn(word, IRREGULAR[low]);
    if (/wolf$/.test(low)) return `${word.slice(0, -1)}ves`;
    if (/(s|x|z|ch|sh)$/.test(low)) return `${word}es`;
    if (/[^aeiou]y$/.test(low)) return `${word.slice(0, -1)}ies`;
    return `${word}s`;
};

/** More than one of something, by the name of one: *Goblin* → *Goblins*, *Man-at-Arms* → *Men-at-Arms*. */
export const plural = (name: string): string => {
    const whole = WHOLE[name.toLowerCase()];
    if (whole) return whole;
    /* *Beast of Gévaudan*: the word before "of" is the one that is counted, and *Man-at-Arms* the same way. */
    const cut = name.search(/ of |-at-|-in-/i);
    const head = cut < 0 ? name : name.slice(0, cut);
    const rest = cut < 0 ? '' : name.slice(cut);
    const last = head.lastIndexOf(' ') + 1;
    return `${head.slice(0, last)}${pluralWord(head.slice(last))}${rest}`;
};

/** *1 Goblin*, *5 Goblins*. */
export const counted = (count: number, name: string): string => `${count} ${count === 1 ? name : plural(name)}`;

/** *a wyvern*, *an ogre*. */
export const withArticle = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

/** *smith, mason and cooper*. */
export const listed = (names: string[]): string =>
    (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** The same words, begun like a sentence. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** *a longsword*, but *wagon tools*: a name that is already many takes no article. */
export const oneOf = (name: string): string =>
    (/[^s]s$/i.test(name) ? name : withArticle(name));
