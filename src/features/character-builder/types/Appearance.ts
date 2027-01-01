/**
 * How somebody looks, as they were made: what differs from the usual of their race and sex.
 *
 * The words and values are those of the engine's catalog (`src/shared/customization`), which the character creator is built
 * from. Race and sex are the character's own and are not repeated here.
 */

/** One value: a number of a slider, yes or no, a word of a choice or a color (`#c45a26`), or marks over each other. */
export type AppearanceValue = number | boolean | string | Array<Record<string, number | boolean | string>>;

export interface Appearance {
    v: 1;
    /** What is left to chance, such as where freckles sit: always the same for the same person. */
    seed: number;
    set: Record<string, AppearanceValue>;
}
