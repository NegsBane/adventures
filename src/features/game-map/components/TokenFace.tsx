/**
 * What is drawn inside a character's token on the map: their portrait — their figure from the
 * shoulders up where the figures can draw them (`sprites/components/CharacterPortrait`).
 *
 * It used to be the first letter of their name, which told two party members apart only
 * when their names did not share an initial, and asked the player to hold a key in their
 * head between the portraits down the side and the letters on the map. The portrait is the
 * picture they already know each person by.
 *
 * The initial is kept as the fallback for anyone with no picture, so a token is never an
 * empty circle.
 */

import React from 'react';
import { Character } from '../../character-builder/types/Character';
import { CharacterPortrait } from '../../sprites/components/CharacterPortrait';

interface TokenFaceProps {
    character: Character;
}

export const TokenFace: React.FC<TokenFaceProps> = ({ character }) => (
    <CharacterPortrait character={character} className="token-face" />
);
