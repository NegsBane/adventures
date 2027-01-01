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
const { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { copyCustomization } = require('./customization.cjs');

const PRESET = 'web-shipping';
const native = join(__dirname, '..', 'native');
const target = join(__dirname, '..', 'public', 'world');

/* What can be changed about people is known to the world and to the screens: both from the same day. */
copyCustomization();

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

/* The models and their surfaces: an index (.ntpak), and parts named by what is in them (.parts/). */
const old = new Set(readdirSync(target).filter(name => /\.(ntpak|parts)$/.test(name)));
for (const name of readdirSync(built).filter(name => /\.(ntpak|parts)$/.test(name))) {
    old.delete(name);
    if (name.endsWith('.ntpak')) {
        copyFileSync(join(built, name), join(target, name));
        continue;
    }
    mkdirSync(join(target, name), { recursive: true });
    const parts = new Set(readdirSync(join(built, name)));
    for (const part of readdirSync(join(target, name))) if (!parts.has(part)) rmSync(join(target, name, part));
    let bytes = 0;
    for (const part of parts) {
        bytes += statSync(join(built, name, part)).size;
        if (!existsSync(join(target, name, part))) copyFileSync(join(built, name, part), join(target, name, part));
    }
    console.log(`${name}: ${parts.size} parts, ${Math.round(bytes / 1024 / 1024)} MB`);
}
for (const name of old) rmSync(join(target, name), { recursive: true });
