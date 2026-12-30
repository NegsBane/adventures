/**
 * A town of fifty said the same ten lines. What is asked here is that a street sounds like many
 * people: nobody repeats a neighbor while something else is unsaid, and the lines fit who says them.
 */

import { GREETINGS } from '../../data/Greetings';
import { personName } from '../../data/Names';
import { voiceFor } from '../../data/TownVoices';
import { createRng } from '../../../../shared/utils/Rng';
import { greetingsOf, Moment, partOfDay, Speaker } from '../Greeting';

const moment = (more: Partial<Moment> = {}): Moment =>
    ({ town: 'Whitemarch', season: 'winter', weather: 'snow', hour: 'day', population: 900, lately: {}, ...more });

const crowd = (count: number, role?: string): Speaker[] => Array.from({ length: count }, (_, at) =>
    ({ id: `m${String(at).padStart(3, '0')}`, name: personName(createRng(`p${at}`)), role }));

it('lets fifty people of no trade say fifty different things', () => {
    const said = greetingsOf(crowd(50), moment(), 7);
    expect(new Set([...said.values()].map(lines => lines[0])).size).toBe(50);
});

it('repeats a line only when everything that fits has been said', () => {
    const said = greetingsOf(crowd(40), moment(), 7);
    [...said.values()].forEach(lines => expect(new Set(lines).size).toBe(lines.length));
    const often = new Map<string, number>();
    [...said.values()].flat().forEach(line => often.set(line, (often.get(line) ?? 0) + 1));
    expect(Math.max(...often.values())).toBeLessThanOrEqual(5);
});

it('is the same street on the same day, and another on another', () => {
    const people = crowd(12);
    expect(greetingsOf(people, moment(), 7)).toEqual(greetingsOf(people, moment(), 7));
    expect(greetingsOf(people, moment({ season: 'summer', weather: 'clear' }), 7)).not.toEqual(greetingsOf(people, moment(), 7));
});

it('keeps the words of a trade for the trade, and winter for the winter', () => {
    const smith: Speaker[] = [{ id: 'a', name: 'Una Longworth', role: 'smith' }];
    const lines = greetingsOf(smith, moment(), 3).get('a')!;
    expect(lines.some(line => voiceFor('smith').lines.includes(line))).toBe(true);

    const summer = [...greetingsOf(crowd(60), moment({ season: 'summer', weather: 'clear' }), 3).values()].flat();
    expect(summer).not.toContain('Cold one, is it not.');
    const none = GREETINGS.filter(one => one.when.lately).flatMap(one => one.lines);
    expect(summer.some(line => none.includes(line))).toBe(false);
});

it('speaks of what has happened, with its name in it', () => {
    const lines = [...greetingsOf(crowd(40), moment({ lately: { cleared: 'the Black Bastion', job: 'Una Longworth' } }), 3).values()].flat();
    expect(lines.some(line => line.includes('Black Bastion'))).toBe(true);
    expect(lines.some(line => line.includes('Una Longworth'))).toBe(true);
    expect(lines.join('')).not.toMatch(/[{}]/);
});

it('tells the hour', () => {
    expect([3, 7, 13, 19, 23].map(partOfDay)).toEqual(['night', 'morning', 'day', 'evening', 'night']);
});
