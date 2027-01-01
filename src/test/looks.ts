import { Feature } from '../shared/customization';
import { customization } from '../features/character-builder/data/Customization';

/**
 * An adjustment as somebody of this race and sex has it. The catalog is the engine's, and its ranges and suggestions change
 * with it: tests ask for them here, and do not write them down.
 */
export const adjustment = (raceId: string, sex: 'female' | 'male', id: string): Feature =>
    customization().sheet(raceId, sex)!.features[customization().find(id)];

/** A suggested color that is not the usual one. */
export const anotherColor = (raceId: string, sex: 'female' | 'male', id: string): string => {
    const { swatches, default: usual } = adjustment(raceId, sex, id);
    const [last] = swatches.filter(one => one !== usual).slice(-1);
    return last;
};
