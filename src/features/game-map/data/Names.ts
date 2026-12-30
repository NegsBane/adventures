/**
 * Names for the people in the world.
 *
 * There were twenty-two, and a town of a dozen drew from them — so the second town a player
 * walked into had somebody they had already met, and the fourth had three. A list cannot fix
 * that by being longer; it can only push the collision further away. A **generator** fixes it,
 * and then the curated list becomes what it should always have been: the statement of style the
 * generator is imitating.
 *
 * ## Built from parts, and the parts are the design
 *
 * Anglo-Saxon and Norse naming is unusually tractable here because it is genuinely compositional
 * — `Wulf` + `stan`, `Aelf` + `ric`, `Sige` + `beorht`. So the generator is not a Markov chain
 * over letters, which produces things that *look* right and cannot be pronounced; it joins
 * attested elements, which produces things that are right in the way the real ones are.
 *
 * ## Seeded, like everything else
 *
 * Takes an `Rng` and touches nothing global, so ADR-005 holds: the person behind a given marker
 * is the same person every time the party walks back in. That is not a nicety — it is what makes
 * "the smith at the north gate" a thing a player can remember rather than a thing that changes
 * while they are looking away.
 *
 * ## Why the curated names are still drawn from
 *
 * They are hand-picked, they set the register, and they are **editable** in the Town Voices
 * screen — a player who adds a name should meet it. So a name is sometimes curated and otherwise
 * generated, which keeps the authored ones about without making the world feel small.
 *
 * ## Two people with one name should almost never meet
 *
 * Measured on 2026-10-10: a town of sixteen had two people with the same name 49% of the time,
 * and a town of a hundred always did — Yewdale had two called Gest, two Dains and two Yrsas.
 * The pool was large on paper and small in practice, because nearly half of every draw came
 * from twenty-two short names and a third from the twenty-two curated ones. Three changes:
 *
 * - **Everybody has a second name**: a family name (a place, a trade, or a father's), or now and
 *   then a byname instead (*Orri the Lame*). Two parts multiply where one part adds.
 * - **The pools are wider**: more short names, more first and second elements, a family name
 *   built from parts the way the given names are.
 * - **The small lists are drawn from less**, which is what actually spreads the names out: a
 *   name is only as rare as the most common way of making it.
 *
 * Measured after: see `NAME_SPACE` and the Change-Log for the collision rates.
 */

import { hashSeed, Rng } from '../../../shared/utils/Rng';

/**
 * How often a name comes from the hand-written list rather than the generator.
 *
 * Was a third, which with twenty-two names was most of the reason two people in a town shared
 * one. One in twenty-five still puts an edited name in most towns.
 */
export const CURATED_SHARE = 0.04;

/* First elements. Most of these are attested as standalone names in their own right. */
const HEADS = [
    'Aelf', 'Aeth', 'Ald', 'Bald', 'Beorn', 'Bert', 'Brand', 'Bryn', 'Cen', 'Ceol',
    'Cuth', 'Dun', 'Ead', 'Ealh', 'Ecg', 'Elf', 'Eorl', 'Frith', 'Gar', 'God',
    'Grim', 'Gun', 'Hael', 'Har', 'Here', 'Hild', 'Hroth', 'Ing', 'Ken', 'Ket',
    'Leof', 'Mer', 'Mild', 'Orm', 'Os', 'Rad', 'Sige', 'Stan', 'Swith', 'Theod',
    'Thur', 'Wal', 'Wig', 'Wil', 'Win', 'Wulf', 'Yr',
    'Beorht', 'Blith', 'Cyne', 'Dryht', 'Eald', 'Eorm', 'Folc', 'Freo', 'Gisl', 'Gold',
    'Heah', 'Hun', 'Lind', 'Mod', 'Sae', 'Sele', 'Sunn', 'Tid', 'Torht', 'Wiht',
    'Wyn', 'Aesc', 'Bot', 'Coen'
];

/* Second elements, masculine-leaning in the historical register. */
const TAILS_HARD = [
    'bald', 'beorht', 'bert', 'gar', 'gils', 'hard', 'helm', 'here', 'mund', 'noth',
    'ric', 'sige', 'stan', 'ulf', 'ward', 'weald', 'wig', 'wine', 'wulf',
    'frith', 'laf', 'red', 'ferth', 'brand', 'geat', 'heard', 'raed'
];

/* Second elements, feminine-leaning in the same register. */
export const TAILS_SOFT = [
    'burg', 'flaed', 'gifu', 'gyth', 'hild', 'run', 'swith', 'thryth', 'wen', 'wyn',
    'wynn', 'lind', 'gard', 'dis', 'ith', 'leofu', 'wyth', 'ware'
];

/* The short names that read one way rather than both. */
export const SHORT_FEMININE = [
    'Edda', 'Jorun', 'Lif', 'Mabb', 'Nan', 'Sefa', 'Tove', 'Wren', 'Yrsa',
    'Asa', 'Bera', 'Dagny', 'Elin', 'Gerd', 'Gunna', 'Ingrid', 'Kara', 'Liv', 'Maud',
    'Nell', 'Ragna', 'Runa', 'Saga', 'Signe', 'Thora', 'Una', 'Vala', 'Ylva', 'Brita',
    'Cwen', 'Eda', 'Fritha', 'Gytha', 'Idony', 'Ketta', 'Moll', 'Odda', 'Svala', 'Tilde',
    'Aud', 'Bodil', 'Disa', 'Estrid', 'Hertha', 'Jora', 'Ragnhild', 'Sunniva'
];
const SHORT_MASCULINE = [
    'Bram', 'Cade', 'Dain', 'Gest', 'Hal', 'Ivar', 'Kell', 'Orri', 'Rurik', 'Ulf', 'Vig',
    'Arn', 'Bjorn', 'Colm', 'Dag', 'Egil', 'Finn', 'Gorm', 'Hakon', 'Hrolf', 'Ivo',
    'Knut', 'Leif', 'Njal', 'Odd', 'Ragn', 'Sten', 'Sven', 'Tore', 'Ulric', 'Varr',
    'Wade', 'Cnut', 'Erling', 'Frode', 'Geir', 'Halv', 'Kol', 'Rolf', 'Snorri', 'Toki',
    'Asger', 'Bersi', 'Eystein', 'Grani', 'Ketil', 'Thorvald', 'Vemund'
];

/** Short names that stand alone, for the part of any town that never had two elements. */
const SHORT = [
    ...SHORT_FEMININE, ...SHORT_MASCULINE,
    'Fen', 'Pell', 'Rook', 'Sorrel', 'Linnet', 'Teasel'
];

/** How often a generated given name is a short one rather than built from two elements. */
const SHORT_SHARE = 0.2;

/**
 * Two parts joined. A doubled consonant at the join reads as a typo rather than as a name —
 * `Wulf` + `flaed` gives `Wulfflaed` — so one is dropped, which is what the historical
 * spellings do too.
 */
const glue = (head: string, tail: string): string =>
    head.slice(-1).toLowerCase() === tail[0] ? head + tail.slice(1) : head + tail;

/** A word that says its first few letters twice over: *Brookbrook*, *Heaheard*, *Wynwynn*. */
const ECHO = /^(\w{3,})\1/i;

/**
 * A second part that does not say the first one over again.
 *
 * *Brook* and *brook* made Brookbrook, and *Bert* and *bert* made a father called Bertbert — the
 * wider pools of 2026-10-10 put the same element at both ends often enough to be seen.
 */
const pickTail = (rng: Rng, head: string, tails: readonly string[]): string => {
    const own = head.toLowerCase();
    const others = tails.filter(tail =>
        !own.endsWith(tail) && !tail.startsWith(own) && !ECHO.test(glue(head, tail)));
    return rng.pick(others.length > 0 ? others : tails);
};

const joinParts = (rng: Rng, head: string, tails: readonly string[]): string =>
    glue(head, pickTail(rng, head, tails));

/* ---- Family names ------------------------------------------------------- */

/* Where the family is from: a first part and a second, joined like the given names are. */
const PLACE_HEADS = [
    'Ash', 'Bar', 'Beck', 'Birch', 'Black', 'Bram', 'Brook', 'Clay', 'Cold', 'Crow',
    'Elm', 'Fern', 'Hare', 'Hay', 'Hazel', 'Holm', 'Lang', 'Marsh', 'Moor', 'Nor',
    'Oak', 'Red', 'Rush', 'Sand', 'Stan', 'Stock', 'Thorn', 'Whit', 'Wil', 'Wolf',
    'Wych', 'Yew', 'Alder', 'Ather', 'Cran', 'Fox', 'Gos', 'Ling', 'Pen', 'Sal',
    'Ayle', 'Bourne', 'Chester', 'Dun', 'Eden', 'Fair', 'Glen', 'Hart', 'Kirk', 'Long',
    'Mill', 'New', 'Old', 'Pike', 'Rye', 'Shep', 'Stone', 'Under', 'West', 'Wind'
];
const PLACE_TAILS = [
    'by', 'cot', 'den', 'dale', 'field', 'ford', 'ham', 'hurst', 'ley', 'low',
    'mere', 'ridge', 'stead', 'ton', 'well', 'wick', 'wood', 'worth', 'brook', 'combe',
    'thorpe', 'holt', 'shaw', 'gate', 'bank', 'croft', 'fold', 'hill', 'marsh', 'moor'
];

/* What the family did. */
const TRADES = [
    'Archer', 'Baker', 'Barker', 'Brewer', 'Carter', 'Chandler', 'Collier', 'Cooper',
    'Cutler', 'Dyer', 'Fletcher', 'Fowler', 'Fuller', 'Glover', 'Harper', 'Hayward',
    'Hooper', 'Hunter', 'Lister', 'Mason', 'Miller', 'Parker', 'Porter', 'Potter', 'Reeve',
    'Roper', 'Sawyer', 'Shepherd', 'Skinner', 'Slater', 'Smith', 'Spicer', 'Tanner',
    'Thatcher', 'Turner', 'Walker', 'Ward', 'Weaver', 'Webb', 'Wheeler', 'Wright',
    'Coulter', 'Draper', 'Falconer', 'Forester', 'Saddler', 'Tyler', 'Bowyer', 'Cartwright',
    'Fisher', 'Gardener', 'Lockyer', 'Mercer', 'Pinder', 'Salter', 'Tucker', 'Warrener'
];

/**
 * A family name: where they are from (most often), what the family did, or whose son or
 * daughter they are. Built from parts like the given names, which is what makes it a large
 * pool rather than a long list.
 */
const familyName = (rng: Rng, leaning?: NameLeaning): string => {
    const roll = rng.float(0, 1);
    if (roll < 0.75) {
        return joinParts(rng, rng.pick(PLACE_HEADS), PLACE_TAILS);
    }
    if (roll < 0.9) return rng.pick(TRADES);

    /*
     * A father's name, Norse fashion: Ivarsson, or Ivarsdottir for a daughter. Half the time a
     * built one (Wulfstansson), so this is not twenty-odd names over again.
     */
    const father = rng.bool() ? rng.pick(SHORT_MASCULINE) : leaningName(rng, 'masculine');
    /* Wulfgils has his s already: his son is Wulfgilsson, and not Wulfgilssson. */
    const of = father.endsWith('s') ? father : `${father}s`;
    return leaning === 'feminine' ? `${of}dottir` : `${of}son`;
};

/**
 * Bynames, because a first name alone is how a list of people stops being a list of people.
 *
 * Two kinds, and both say something. A trade byname tells you what they do without the game
 * having to; a plain one is the village's opinion of them, which is the sort of detail nobody
 * can invent for twenty-two names by hand and a generator gets for nothing.
 */
const BYNAMES = [
    'the Quiet', 'the Elder', 'the Younger', 'the Lame', 'the Red', 'the Black',
    'the Fair', 'the Stout', 'the Long', 'One-Eye', 'Half-Hand', 'the Bold',
    'the Patient', 'the Sour', 'the Lucky', 'the Silent', 'Greycloak', 'Ironfoot',
    'Softstep', 'the Twice-Wed', 'the Late', 'Nine-Fingers'
];

/**
 * How often a name carries a byname instead of a family name. A minority, or it stops meaning
 * anything — and the bynames are a short list, so it is also a small share of the collisions.
 */
export const BYNAME_SHARE = 0.08;

/**
 * One generated given name.
 *
 * Roughly half compound and half short, which is the mix the curated list already had and was
 * the reason it read well. A compound name picks a hard or a soft tail with even odds; nothing
 * in this game keys off which, and both are attested across the register.
 */
export const givenName = (rng: Rng): string => {
    if (rng.bool(SHORT_SHARE)) return rng.pick(SHORT);

    const head = rng.pick(HEADS);
    return glue(head, pickTail(rng, head, rng.bool() ? TAILS_HARD : TAILS_SOFT));
};

/**
 * A full name: given, and then a family name or, now and then, a byname.
 *
 * `curated` is the authored pool — passed in rather than imported, because it lives in storage
 * and is editable, and this module has no business reaching for a database. Absent or empty
 * means everything is generated, which is the right answer to a failed storage read rather than
 * a reason to have no names.
 */
export const personName = (
    rng: Rng,
    curated: readonly string[] = [],
    leaning?: NameLeaning
): string => {
    /*
     * A person whose title says who they are gets a name that agrees with it. The curated
     * list is unlabelled and editable, so it is left out of those draws rather than guessed
     * at; everybody else draws exactly as they always did, so no existing town renames.
     */
    const given = leaning
        ? leaningName(rng, leaning)
        : curated.length > 0 && rng.bool(CURATED_SHARE)
            ? rng.pick(curated)
            : givenName(rng);

    return rng.bool(BYNAME_SHARE)
        ? `${given} ${rng.pick(BYNAMES)}`
        /* Whoever has a daughter's given name is a daughter: Tove Ivarsdottir, and not Ivarsson. */
        : `${given} ${familyName(rng, leaning ?? leaningOfName(given))}`;
};

/**
 * Which way a name should lean, where the title has already said.
 *
 * The first person anybody meets is *"a woman with a basket"*, and the pool — which draws
 * hard and soft tails with even odds — named her Dunstan. Read off the words of the title
 * rather than a field on the role, because titles are authored and editable and this keeps
 * working when somebody writes a new one.
 */
export type NameLeaning = 'feminine' | 'masculine';

export const leaningOf = (title: string): NameLeaning | undefined => {
    if (/\b(woman|wife|widow|girl|mother|lady|sister|maid|daughter|goodwife|abbess)\b/i.test(title)) {
        return 'feminine';
    }
    if (/\b(man|husband|widower|boy|father|lord|brother|son|goodman|abbot)\b/i.test(title)) {
        return 'masculine';
    }
    return undefined;
};

/* Names of the hand-written lists (this file's, `voices.json`, the guild's) that end like neither. */
const OWN_LEANING: Record<string, NameLeaning> = {
    Aldith: 'feminine', Cynwise: 'feminine', Frideswide: 'feminine', Ceolwen: 'feminine', Edeva: 'feminine', Hild: 'feminine',
    Ysolde: 'feminine', Nesta: 'feminine', Gwenllian: 'feminine', Mildreth: 'feminine', Maerwyn: 'feminine', Idony: 'feminine',
    Brannoc: 'masculine', Beorn: 'masculine', Drogo: 'masculine', Morcar: 'masculine', Corwin: 'masculine', Halvard: 'masculine',
    Aldous: 'masculine', Godwin: 'masculine', Hereward: 'masculine'
};

/**
 * Which way a name leans, by the name itself: *Wulfstan* is a man's, *Mildgyth* a woman's.
 *
 * A pedlar called Edda was drawn as a man in one place and as a woman in another, and the texts said
 * "he" of her. The given names are built from parts that say it, so it is read off them, once, for
 * everybody who asks. Undefined for the few that go either way (Fen, Rook).
 */
export const leaningOfName = (name: string): NameLeaning | undefined => {
    const given = name.split(' ')[0];
    if (OWN_LEANING[given]) return OWN_LEANING[given];
    if (SHORT_FEMININE.includes(given)) return 'feminine';
    if (SHORT_MASCULINE.includes(given)) return 'masculine';

    const low = given.toLowerCase();
    /* The longest ending decides: *swith* is not *ith*. A letter dropped at the join is the same letter before it. */
    const longest = (tails: readonly string[]): number => Math.max(0, ...tails.map(tail => (low.endsWith(tail) ? tail.length : 0)));
    const soft = longest(TAILS_SOFT);
    const hard = longest(TAILS_HARD);
    if (soft === hard) return undefined;
    return soft > hard ? 'feminine' : 'masculine';
};

/** Whether somebody of this name is a man or a woman: by the name, or by chance where it does not say, but always the same. */
export const sexOfName = (name: string): 'female' | 'male' => {
    const leaning = leaningOfName(name);
    if (leaning) return leaning === 'feminine' ? 'female' : 'male';
    return hashSeed(`figure-sex:${name}`) % 2 === 0 ? 'female' : 'male';
};

const leaningName = (rng: Rng, leaning: NameLeaning): string => {
    if (rng.bool(SHORT_SHARE)) {
        return rng.pick(leaning === 'feminine' ? SHORT_FEMININE : SHORT_MASCULINE);
    }

    return joinParts(rng, rng.pick(HEADS), leaning === 'feminine' ? TAILS_SOFT : TAILS_HARD);
};

/**
 * How many distinct names the generator can produce, for the record.
 *
 * Not used by anything — it is here because the number is the entire argument for having done
 * this, and a reader should be able to check it rather than take the claim on trust.
 */
export const NAME_SPACE = (SHORT.length + HEADS.length * (TAILS_HARD.length + TAILS_SOFT.length))
    * (PLACE_HEADS.length * PLACE_TAILS.length + TRADES.length + SHORT_MASCULINE.length * 2 + BYNAMES.length);
