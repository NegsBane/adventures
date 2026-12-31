/** What stands under the minimap: which part of a place this is, without the place's name, which the title bar has. */

/**
 * "Hartwell, the North Quarter" is the North Quarter of a town; "The Silent Keep — level 3, the far side" is a floor, and
 * keeps its number: "the far side" alone did not say of what. A place that is one map has no label.
 */
export const partOf = (name: string): string | null => {
    const floor = name.split(' — ')[1];
    if (floor) return floor;
    const quarter = name.indexOf(', the ');
    return quarter >= 0 ? name.slice(quarter + 2) : null;
};
