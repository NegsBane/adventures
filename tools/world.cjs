/**
 * Builds the live world — `native/`, on the Nothonics engine — for the browser, and puts it where
 * the page looks for it: `public/world/`. Both the web app and the desktop app load it from there.
 *
 *   npm run world            build and copy
 *   npm run world -- --copy  copy what was built last
 *
 * Needs the engine beside this repository's folder (see `native/README.md`). The built files are
 * kept in the repository, so nobody needs the engine to work on the rest of the game.
 */
const { execFileSync } = require('node:child_process');
const { copyFileSync, existsSync, mkdirSync, statSync } = require('node:fs');
const { join } = require('node:path');

const PRESET = 'web-shipping';
const native = join(__dirname, '..', 'native');
const target = join(__dirname, '..', 'public', 'world');

if (!process.argv.includes('--copy')) {
    const cmake = (...args) => execFileSync('cmake', args, { cwd: native, stdio: 'inherit' });
    cmake('--preset', PRESET);
    cmake('--build', '--preset', PRESET, '--target', 'AdventuresWorld_package');
}

const built = join(process.env.LOCALAPPDATA ?? '', 'Nothonics', 'games', 'AdventuresWorld', PRESET, 'AdventuresWorldPackage');
if (!existsSync(built)) throw new Error(`Nothing has been built in ${built}`);
mkdirSync(target, { recursive: true });
for (const name of ['AdventuresWorld.js', 'AdventuresWorld.wasm', 'THIRD_PARTY_NOTICES.txt']) {
    copyFileSync(join(built, name), join(target, name));
    console.log(`${name}: ${Math.round(statSync(join(target, name)).size / 1024)} KB`);
}
