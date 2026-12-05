/**
 * Looking after each other on the road.
 *
 * Six of the seven skill outcomes are about a floor — a marker to spend, a circuit to work,
 * cells to reveal — so the whole of `SKILL_USES` was only reachable inside a location. The
 * two that are about a **person** were shut out with them: a party could walk for a week
 * with a broken arm past a companion who is a trained physician, and the only cure in the
 * game was paying an innkeeper.
 *
 * What makes this safe rather than a second game is that the exclusion is done by the table
 * itself. Every map-bound use asks for `context.map` and gets nothing here, so the offers
 * come back empty rather than wrong, and this module never learns which uses are which.
 */

import { campOffers, attemptAtCamp, bestAt } from '../Attempts';
import { SKILL_USES, skillUseById } from '../SkillUses';
import { makeCharacter } from '../../../../test/characterFactory';
import { Character } from '../../../character-builder/types/Character';
import { Item } from '../../../items/types/Item';

const KIT: Item = {
    id: 'kit', name: "Healer's kit", weight: 2, category: 'Medical Supplies'
};

const healer = (level = 14): Character => {
    const who = makeCharacter({ id: 'mab', name: 'Mab' });
    who.skills = { ...who.skills, medicine: { level, bonus: 0, experience: 0 } } as never;
    return who;
};

const hurt = (): Character => {
    const who = makeCharacter({ id: 'bram', name: 'Bram' });
    who.currentHealth = Math.max(1, Math.floor(who.maxHealth / 2));
    return who;
};

const whole = (): Character => {
    const who = makeCharacter({ id: 'ada', name: 'Ada' });
    who.currentHealth = who.maxHealth;
    return who;
};

const ids = (offers: ReturnType<typeof campOffers>) => offers.map(one => one.use.id);

describe('what a camp offers', () => {
    it('offers to tend somebody who is hurt', () => {
        expect(ids(campOffers(healer(), hurt()))).toContain('tend');
    });

    it('offers nothing to somebody who is fine', () => {
        expect(ids(campOffers(healer(), whole()))).not.toContain('tend');
    });

    /**
     * The load-bearing one. Everything that needs a floor has to be absent **because it
     * asked for one**, not because this module filtered it out — a list maintained here
     * would be a second copy of the table that could disagree with it.
     */
    it('offers nothing that needs a map', () => {
        const offered = ids(campOffers(healer(), hurt()));

        ['disarm_trap', 'pick_lock', 'force_way', 'search', 'decipher', 'read_ground']
            .forEach(id => expect(offered).not.toContain(id));
    });

    /** Said the other way round, so a use added later cannot slip through. */
    it('offers only uses that are about a person', () => {
        const offered = new Set(ids(campOffers(healer(), hurt())));

        SKILL_USES.filter(use => offered.has(use.id)).forEach(use => {
            expect(['mend', 'cleanse']).toContain(use.outcome.kind);
        });
    });

    it('names the skills that could try it, best first', () => {
        const [offer] = campOffers(healer(), hurt()).filter(one => one.use.id === 'tend');

        expect(offer.skills.length).toBeGreaterThan(0);
        expect(offer.skills[0].id).toBe('medicine');
    });
});

describe('trying it', () => {
    const tend = skillUseById('tend')!;

    const attempt = (actor: Character, who: Character, items: Item[] = []) =>
        attemptAtCamp({ use: tend, skillId: 'medicine', actor, who, items });

    it('says the arithmetic out loud', () => {
        const result = attempt(healer(), hurt());

        /* The die, what was brought to it, and what it had to reach — on the one d100 scale. */
        expect(result.lines[0]).toMatch(/Mab tries Medicine on Bram — \d+ [+−] \d+ = \d+ against 65/);
    });

    /*
     * Tried until it lands rather than once, because the roll is a roll — a single attempt
     * would be a coin toss deciding whether this test says anything at all, which is the
     * vacuous half of a flaky test.
     */
    it('puts health back when it works', () => {
        const patient = hurt();

        let won = false;
        for (let at = 0; at < 40 && !won; at++) {
            const before = patient.currentHealth;
            const result = attempt(healer(30), patient);
            if (!result.won) continue;

            won = true;
            expect(patient.currentHealth).toBeGreaterThan(before);
            expect(result.lines.join(' ')).toMatch(/takes back \d+/);
        }

        expect(won).toBe(true);
    });

    it('never puts back more than they are missing', () => {
        const patient = hurt();

        for (let at = 0; at < 30; at++) attempt(healer(30), patient);

        expect(patient.currentHealth).toBeLessThanOrEqual(patient.maxHealth);
    });

    /** Failing costs the attempt and nothing else. A camp is not a place to be punished. */
    /*
     * Health is read **immediately before each attempt** rather than once at the top, and
     * that is not a detail: the first draft captured it once, and the earlier attempts in
     * the loop healed the patient before a failure came round — so the test failed against
     * correct code. A loop over a mutating subject has to re-read the subject.
     */
    it('leaves them no worse when it fails', () => {
        const patient = hurt();

        let failed = false;
        for (let at = 0; at < 40 && !failed; at++) {
            const before = patient.currentHealth;
            const result = attemptAtCamp({
                use: tend, skillId: 'medicine', actor: healer(0), who: patient, items: []
            });

            if (result.won) continue;

            failed = true;
            expect(patient.currentHealth).toBe(before);
        }

        expect(failed).toBe(true);
    });

    it('refuses cleanly when there is nothing to do', () => {
        const result = attempt(healer(), whole());

        expect(result.won).toBe(false);
        expect(result.lines.join(' ')).toMatch(/nothing to do/i);
    });

    /** The belt counts here too, and says so — the same rule the member sheet's column has. */
    it('counts the tool in hand, and names it', () => {
        const result = attempt(healer(), hurt(), [KIT]);
        expect(result.lines[0]).not.toContain("Healer's kit");

        const equipped = healer();
        equipped.equipment = { ...equipped.equipment, utility: KIT.id };

        const withKit = attempt(equipped, hurt(), [KIT]);
        expect(withKit.lines[0]).toContain("Healer's kit");
    });

    /**
     * And nothing about where they are standing, because at a camp there is no *where*: no
     * dark to work in, nobody swinging, no burning ground. A penalty for a fight they are
     * not in would be the dice being unkind with a sentence attached.
     */
    it('says nothing about circumstances that cannot apply', () => {
        const said = attempt(healer(), hurt()).lines[0];

        expect(said).not.toMatch(/in the dark/i);
        expect(said).not.toMatch(/swinging at you/i);
    });
});

/**
 * Who does it. The same rule a group attempt on a map uses: the best of them leads, because
 * *everybody rolls* would make a party's worst member the reason it fails.
 */
describe('who should try it', () => {
    it('picks the best of them at it', () => {
        const party = [makeCharacter({ id: 'a', name: 'Ada' }), healer(20), healer(5)];
        party[1].id = 'good';
        party[2].id = 'poor';

        expect(bestAt(party, 'medicine')?.id).toBe('good');
    });

    /** Somebody else holds the needle, where there is somebody else. */
    it('prefers anybody but the patient', () => {
        const patient = healer(30);
        patient.id = 'patient';
        const other = healer(1);
        other.id = 'other';

        expect(bestAt([patient, other], 'medicine', patient)?.id).toBe('other');
    });

    /** Alone, they do what they can — which is better than the game refusing to try. */
    it('falls back to the only person there', () => {
        const alone = healer(10);
        expect(bestAt([alone], 'medicine', alone)?.id).toBe(alone.id);
    });

    it('never picks somebody who is down', () => {
        const down = healer(30);
        down.id = 'down';
        down.currentHealth = 0;
        const up = healer(2);
        up.id = 'up';

        expect(bestAt([down, up], 'medicine')?.id).toBe('up');
    });

    it('has nobody to offer when the whole party is down', () => {
        const down = healer(5);
        down.currentHealth = 0;

        expect(bestAt([down], 'medicine')).toBeNull();
    });
});
