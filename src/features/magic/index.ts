/**
 * Magic — spells as sets of facets, and the means to author them.
 *
 * See `docs/Magic-System-Plan.md`. The **book** that authored them has moved to the editor
 * tool, along with the storage it wrote to; what is left is the vocabulary, the catalogue and
 * the resolver.
 */


export { conditionCatalogue, setConditions, conditionById } from './data/Conditions';
export * from './types/Condition';
export { spellbook, setSpellbook, spellById, knownSpells, spellsFor } from './data/Spellbook';
export { castSpell, refusalFor, focusOf, maxFocusOf } from './utils/Casting';
export { describeSpell, summariseSpell, describePayload, describeSave } from './utils/Describe';
export * from './types/Spell';
