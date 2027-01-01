/**
 * Brings what the engine knows about how somebody can look into this repository: the catalog of all
 * adjustments, and the TypeScript that reads it (`Nothonics/Modules/Customization`). The character
 * creator builds its screens from them, and the engine reads the same files, so both mean the same.
 *
 *   npm run customization               from the engine beside this repository
 *   npm run customization -- <folder>   from another copy of the engine
 *
 * Everything lands in `src/shared/customization/` and is never changed there: what this game wants
 * otherwise is said in `src/features/character-builder/data/Customization.ts`. `tools/world.cjs`
 * calls this as well, so that the world and the screens are always of the same day.
 */
const { Buffer } = require('node:buffer');
const { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const target = join(__dirname, '..', 'src', 'shared', 'customization');

/** How tattoos are drawn: half a megabyte that only the world needs. The screens show their names. */
const DRAWINGS = ['shapes.json'];

/** The engine's folder: the one with `Modules` and `Packs`, or the repository around it. */
const engineAt = folder => [folder, join(folder, 'Nothonics')].find(one => existsSync(join(one, 'Packs', 'Models', 'Assets', 'Customization')));

/** Writes only what has changed: a running development server loads everything anew that uses a file that was written. */
const put = (to, content) => {
    if (!existsSync(to) || !readFileSync(to).equals(content)) writeFileSync(to, content);
};

/** Copies all files with this ending, and takes away those that the engine does not have any more. */
const bring = (from, to, ending, keep = []) => {
    mkdirSync(to, { recursive: true });
    const names = readdirSync(from).filter(name => name.endsWith(ending) && !DRAWINGS.includes(name)).sort();
    for (const old of readdirSync(to)) if (old.endsWith(ending) && !names.includes(old) && !keep.includes(old)) rmSync(join(to, old));
    for (const name of names) put(join(to, name), readFileSync(join(from, name)));
    return names;
};

/**
 * The order in which the engine reads the catalog: what comes later stands over what came before, and the tabs show their
 * adjustments in it. It is written in the engine's own code; a file that is not named there comes last.
 */
const inOrder = (engine, files) => {
    const wardrobe = readFileSync(join(engine, 'Packs', 'Models', 'Source', 'Wardrobe.cpp'), 'utf8');
    const list = wardrobe.match(/kCatalog\b[^{]*\{([^}]*)\}/)?.[1] ?? '';
    const names = [...list.matchAll(/"(?:[^"]*\/)?([a-zA-Z]+)(?:\.json)?"/g)].map(match => `${match[1]}.json`);
    if (names.length === 0) throw new Error('The engine no longer says in which order it reads the catalog (kCatalog in Wardrobe.cpp)');
    return [...names.filter(name => files.includes(name)), ...files.filter(name => !names.includes(name))];
};

const copyCustomization = (folder = join(__dirname, '..', '..', '..', 'Nothonics')) => {
    const engine = engineAt(folder);
    if (!engine) throw new Error(`The engine is not in ${folder}`);
    const web = join(engine, 'Modules', 'Customization', 'Web');
    if (!existsSync(web)) throw new Error(`This engine has no ${web} yet`);
    const code = bring(web, target, '.ts');
    const files = inOrder(engine, bring(join(engine, 'Packs', 'Models', 'Assets', 'Customization'), join(target, 'catalog'), '.json'));

    const nameOf = file => file.replace('.json', '');
    put(join(target, 'catalog', 'files.ts'), Buffer.from([
        '/* Written by tools/customization.cjs: the files of the catalog, in the order in which the engine reads them. */',
        ...files.map(file => `import ${nameOf(file)} from './${file}';`),
        '',
        `export const CATALOG_FILES: readonly unknown[] = [${files.map(nameOf).join(', ')}];`,
        ''
    ].join('\n')));
    const features = files.reduce((sum, file) => sum + (JSON.parse(readFileSync(join(target, 'catalog', file), 'utf8')).features ?? []).length, 0);
    console.log(`Customization: ${code.length} source files, ${files.length} catalog files, ${features} adjustments, from ${engine}`);
};

module.exports = { copyCustomization };
if (require.main === module) copyCustomization(process.argv[2]);
