/**
 * The one character screen the game still has.
 *
 * Making a character happens at the start of a run and nowhere else — see
 * `game-map/components/NewGameSetup`. Everything that edited an *existing* character, or a
 * monster, or a race, is authoring and has moved to the editor tool.
 */

export { CharacterCreator } from './CharacterCreator';
