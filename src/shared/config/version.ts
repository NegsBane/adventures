/**
 * The game's version, read from `package.json` so it is written down once.
 *
 * A named import, so the bundle carries only this one field of the file and not its list of
 * dependencies. Shown in Settings, and in the window title of the desktop app (`electron/main.cjs`).
 */
import { version } from '../../../package.json';

export const APP_VERSION: string = version;

/*
 * The game is published in two versions from this one code (`vite.config.ts`): version 2, with the
 * live world in three dimensions, and version 1, which is played on the flat map, with turns. They
 * share their saves, so a journey can go on in either.
 */
declare const __VERSION_ONE__: boolean | undefined;
declare const __OTHER_VERSION__: string | undefined;

/** Whether this is version 1: no live world, whatever the browser can do. */
export const VERSION_ONE: boolean = typeof __VERSION_ONE__ !== 'undefined' && __VERSION_ONE__;

/** Where the other version is, from this page. Empty where there is only this one: in the desktop app. */
export const OTHER_VERSION: string = typeof __OTHER_VERSION__ !== 'undefined' ? __OTHER_VERSION__ : '';
