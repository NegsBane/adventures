/**
 * What happened at a base while the party was away, kept until it comes home.
 *
 * A journey is caught up a day at a time, and each day said what it had brought in: "The workers at
 * Forest Camp bring in 1 Timber" stood in the log once for every day of it. What the same people
 * bring is one line, with the sum.
 */

/** How many lines wait at most; the oldest go first. */
const KEPT = 12;

/** A line that ends in a list of goods, and what it says before that. */
const BRINGS = /^((?:The workers at .+ bring in|The couriers of .+ carry|Couriers from .+ arrive at .+ with) )(\d+ .+)\.$/;

const added = (before: string, more: string): string => {
    const counts = new Map<string, number>();
    `${before}, ${more}`.split(', ').forEach(one => {
        const [, count, name] = one.match(/^(\d+) (.+)$/) ?? [];
        if (name) counts.set(name, (counts.get(name) ?? 0) + Number(count));
    });
    return [...counts].map(([name, count]) => `${count} ${name}`).join(', ');
};

export const withNews = (news: string[] | undefined, lines: string[]): string[] => {
    const told = [...(news ?? [])];
    lines.forEach(line => {
        const [, who, goods] = line.match(BRINGS) ?? [];
        const at = who === undefined ? -1 : told.findIndex(one => one.match(BRINGS)?.[1] === who);
        if (at < 0) told.push(line);
        else told[at] = `${who}${added(told[at].match(BRINGS)![2], goods)}.`;
    });
    return told.slice(-KEPT);
};
