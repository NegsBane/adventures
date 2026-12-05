/**
 * Items: the catalogue, and everything the game does with one.
 *
 * The **screen** that edits them has moved to the editor tool, which is why there is no
 * component exported here any more. What is left is the domain: the type, the shipped
 * tables, and the rules that read them.
 */

export * from './types/Item';
export * from './data';
export { ItemIcon } from './components/ItemIcon';
