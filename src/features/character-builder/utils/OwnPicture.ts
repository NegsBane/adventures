/**
 * A picture of the player's own as a tattoo: made small here in the browser, and kept with the
 * character as a PNG in a data URL. The file itself goes nowhere.
 *
 * Drawn on a canvas anew, whatever it was, so nothing of the file is left but its pixels.
 */

import { soundAppearance } from './Looks';

/** The longest side in pixels, larger first: a picture with much in it may not fit the limit at the first size. */
const SIDES = [128, 96, 64, 48];
const LARGEST_FILE = 25 * 1024 * 1024;

export class PictureError extends Error {}

const load = (file: File): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
    const address = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(address); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(address); reject(new PictureError('This file cannot be read as a picture. Try a PNG or a JPEG.')); };
    image.src = address;
});

/** Whether a text is a picture that a character may carry: the same check that everything read from outside goes through. */
export const isOwnPicture = (text: string): boolean =>
    text.startsWith('data:image/png') && soundAppearance({ seed: 0, set: { picture: text } })?.set.picture === text;

export const ownPicture = async (file: File): Promise<string> => {
    if (!file.type.startsWith('image/')) throw new PictureError('That is no picture. Try a PNG or a JPEG.');
    if (file.size > LARGEST_FILE) throw new PictureError('That picture is too large: 25 MB at most.');
    const image = await load(file);
    /* A drawing without a size of its own has none here either. */
    const [width, height] = [image.naturalWidth || 256, image.naturalHeight || 256];
    for (const side of SIDES) {
        const by = Math.min(1, side / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * by));
        canvas.height = Math.max(1, Math.round(height * by));
        const pen = canvas.getContext('2d');
        if (!pen) throw new PictureError('This browser cannot make the picture smaller.');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(image, 0, 0, canvas.width, canvas.height);
        const text = canvas.toDataURL('image/png');
        if (isOwnPicture(text)) return text;
    }
    throw new PictureError('There is too much in this picture to make it small enough. A plain drawing works best.');
};
