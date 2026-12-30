// Scenes to try the stage with, without the app: node native/Scenes/make.cjs writes them next to it.
//   AdventuresWorld --messages=native/Scenes/Halls.txt
const fs = require('fs'), path = require('path');
const out = (name, lines) => fs.writeFileSync(path.join(__dirname, `${name}.txt`), lines.map(line => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n') + '\n');
const words = { '#': 'wall', '.': 'floor', D: 'door', L: 'iron_door', '~': 'water', o: 'brazier', b: 'barrel', t: 'table', c: 'chest', S: 'stairs_up', H: 'timber_wall', ',': 'grass', _: 'cobbles', T: 'tree', f: 'fountain', k: 'crate', h: 'hearth', l: 'lantern_post' };
const plan = rows => {
    const legend = Object.values(words), keys = Object.keys(words), w = Math.max(...rows.map(row => row.length));
    return { w, h: rows.length, legend, cells: rows.flatMap(row => [...row.padEnd(w, rows[0][0])].map(letter => keys.indexOf(letter))) };
};
const party = {
    do: 'party', led: 'a', members: [
        { id: 'a', name: 'Brenna', look: 'a', folk: { female: true, garment: 'armor', main: '#9AA3AD', trim: '#7A2430', hair: 'braids', hairColor: '#B8562A' }, arms: { weapon: 'sword', other: 'shield', shield: '#7A2430' } },
        { id: 'b', name: 'Oswin', look: 'b', size: 0.76, folk: { width: 1.25, garment: 'furs', main: '#5A4632', beard: 'full', headgear: 'helmet' }, arms: { weapon: 'hammer' } },
        { id: 'c', name: 'Liri', look: 'c', keeps: 9, folk: { female: true, ears: 'long', hair: 'long', hairColor: '#E8D9A0', main: '#3F6B3A' }, arms: { weapon: 'bow' } },
        { id: 'd', name: 'Tamsin', look: 'd', keeps: 9, folk: { garment: 'robe', main: '#3A3F8A', headgear: 'wizardHat', hat: '#3A3F8A', beard: 'full' }, arms: { weapon: 'staff', magic: '#FF9A4A' }, spell: { key: 'fire_dart', color: '#FF9A4A', blast: 1.5 } }]
};
const goblin = { look: 'goblin', folk: { skin: '#8AA34A', ears: 'long', hair: 'none', fangs: true, bigEyes: true, eyes: '#D02020', main: '#5A4632' }, size: 0.68, name: 'Goblin' };
const goblins = (count, at) => Array.from({ length: count }, (_, i) => ({ do: 'spawn', id: `goblin${i}`, ...goblin, ...at, crowd: i, arms: { weapon: ['dagger', 'spear', 'axe', 'bow', 'mace'][i % 5] }, keeps: i % 5 === 3 ? 9 : 0 }));
const horse = { do: 'spawn', id: 'horse', name: 'Chestnut', look: 'horse', ride: true, creature: { head: 'horse', coat: '#8A5A34', mane: '#2A1C14', tail: 'tuft', saddle: '#5B3A24' } };

out('Halls', [
    { do: 'place', inside: true, seed: 5, start: [2, 4, 0], locked: [[9, 6]], ...plan(['################', '#...#####......#', '#.b.#...D....o.#', '#...D.#.#......#', '#...#.#.#..~~..#', '#S..#.#.#..~~..#', '#####.#.#L######', '    #.....h....#', '    #..t..c..b.#', '    ############'].map(row => row.replace(/ /g, '#'))) },
    { do: 'rules', own: true }, 'wait 2', party, ...goblins(5, { at: [11, 2] }),
    { do: 'spot', id: 'chest', label: 'Open the chest', at: [10, 8] }, { do: 'spot', id: 'gold', label: 'Gold', item: 'gold', at: [2, 2] },
    'wait 60', { do: 'act', y: 1 }]);
out('Town', [
    { do: 'place', inside: false, hour: 9, seed: 3, start: [8, 9, 0], ...plan(['TTTTTTTTTTTTTTTT', 'T,HHHHH,,HHHHH,T', 'T,H.t.H,,H.h.H,T', 'T,H...H,,H...H,T', 'T,HHDHH,,HHDHH,T', 'T,,,_,,,,,,_,,,T', 'T_____________lT', 'T,,,,__f___,,,,T', 'T,k,,______,,b,T', 'T,,,,,____,,,,,T', 'TTTTTTTT__TTTTTT']) },
    'wait 2', party, { do: 'spawn', id: 'smith', name: 'Hanne the smith', side: 2, talks: true, look: 'smith', at: [7, 6], folk: { female: true, main: '#7A4A34', hair: 'bun' }, roams: 2 }]);
// A base: raiders who hunt and find a wall closed until a cell of it opens, a guard who defends it, somebody at work, and a table on planks
Object.assign(words, { p: 'planks', Q: 'quarry', R: 'rock', '^': 'spike_pit' });
const base = plan(['RRRRRRRRRRRRRRRRRRRRRRRR', ...Array(3).fill('R,,,,,,,,,,,,H,,,,,,,,,R'), 'R,,,,,,,,,,,^H,,,,,,,Q,R', ...Array(2).fill('R,,,,,,,,,,,,H,,,,,,,,,R'), 'R,,,,,,,,,,,,H,,ppp,,,,R', 'R,,,,,,,,,,,,H,,ptp,,,,R', 'R,,,,,,,,,,,,H,,ppp,,,,R', 'RRRRRRRRRRRRRRRRRRRRRRRR']);
out('Base', [{ do: 'place', inside: false, seed: 9, hour: 11, start: [18, 5, 1.57], ...base, under: base.cells.map(cell => (base.legend[cell] === 'table' ? base.legend.indexOf('planks') : 0)) },
    { do: 'rules', own: true }, 'wait stands', party, 'wait 40', { do: 'guide', to: [14, 2], label: 'The guard' },
    { do: 'spawn', id: 'guard', name: 'Swithwyn', look: 'guard', folk: { garment: 'armor', main: '#445566' }, side: 2, defends: true, talks: true, at: [14, 3], arms: { weapon: 'spear' } },
    { do: 'spawn', id: 'miner', name: 'Hob', look: 'miner', folk: { main: '#7A5A3A' }, side: 2, talks: true, at: [16, 6], goes: [21, 4], work: 'mine' },
    ...goblins(5, { at: [2, 8] }).map(one => ({ ...one, hunts: true })), 'wait 600', { do: 'cell', x: 13, y: 4, kind: 'grass' }]);
// Hills, a terrace held by a wall, and stairs up to it that turn by themselves: `heights`, a digit for each cell. = and - are steps of stone and of timber
const heights = ['0000000000000000', '0000000000000000', '0000123333211000', '0011233333332110', '0112233333333210', '0112233555533210', '0112233555533210', '0112233555533210', '0011223333332100', '0001112222221000', '0000011111100000', '0000000000000000'];
const hills = ['T,,,,,,,,,,,,,,T', ',,,,,,__,,,,,,,,', ',,,,,,__,,,,T,,,', ',T,,,,==,,,,,,,,', ',,,,,,,,,,,,,,,,', ',,,,,,,HHHH,,,T,', ',,,,,,,H.tD-___,', ',T,,,,,HHHH,,,_,', ',,,,,,,,,,,,,,_,', ',,,,T,,,,T,,,,_,', ',,,,,,,,,,,,,,_,', 'T,,,,,,,,,,,,,_T'];
words['='] = 'steps', words['-'] = 'timber_steps';
out('Hills', [{ do: 'place', inside: false, hour: 10, seed: 4, start: [7, 11, 0], ...plan(hills), heights: heights.flatMap(row => [...row].map(Number)) }, 'wait stands', party, 'wait 60', { do: 'act', y: 1 }]);
const tiles = (cx, cy) => Array.from({ length: 256 }, (_, i) => {
    const x = cx * 16 + (i % 16), y = cy * 16 + Math.floor(i / 16), sea = x < -6 ? 0 : x < -4 ? 1 : (x + y) % 23 < 7 ? 3 : 2;
    return [sea, sea === 0 ? 90 : sea === 1 ? 128 : 140, 0, sea > 1 && y === 5 ? 68 : 0, x === 9 && y === 4 ? 1 : 0];
}).flat();
const chunks = [];
for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) chunks.push({ do: 'chunk', x, y, tiles: tiles(x, y) });
out('Land', [{ do: 'land', x: 2, y: 5, legend: ['', 'site_city'], hour: 16 }, ...chunks, 'wait 10', party, { ...horse, near: 5 }, { do: 'rules', own: true }, 'wait 30', ...goblins(5, { near: 12 })]);
out('Sea', [{ do: 'land', x: -5, y: 5, legend: ['', 'site_city'], hour: 10 }, ...chunks, 'wait 10', party, 'wait 5', { do: 'sail', on: true }, { do: 'act', y: 1 }, 'wait 400', { do: 'act', y: 1, x: -0.5 }]);
