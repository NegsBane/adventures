/**
 * The game's version, read from `package.json` so it is written down once.
 *
 * A named import, so the bundle carries only this one field of the file and not its list of
 * dependencies. Shown in Settings, and in the window title of the desktop app (`electron/main.cjs`).
 */
import { version } from '../../../package.json';

export const APP_VERSION: string = version;
