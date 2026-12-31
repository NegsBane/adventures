import { withNews } from '../utils/News';

it('adds up what the same workers bring in over a journey', () => {
    const day = (line: string, news?: string[]) => withNews(news, [line]);
    let news = day('The workers at Forest Camp bring in 1 Timber.');
    news = day('A raid is coming.', news);
    news = day('The workers at Forest Camp bring in 2 Timber, 1 Egg.', news);
    news = day('The workers at Hill Camp bring in 4 Stone.', news);
    expect(news).toEqual([
        'The workers at Forest Camp bring in 3 Timber, 1 Egg.',
        'A raid is coming.',
        'The workers at Hill Camp bring in 4 Stone.'
    ]);
});

it('keeps the newest dozen', () => {
    expect(withNews(undefined, Array.from({ length: 15 }, (_, at) => `Line ${at}`))[0]).toBe('Line 3');
});
