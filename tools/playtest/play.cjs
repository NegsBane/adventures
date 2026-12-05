// Play the game in the running headless Chrome started by start-chrome.sh. The game's state lives
// in that Chrome profile, so every run picks up exactly where the last one stopped.
// Usage: node play.cjs "<step>" "<step>" ...
// Steps:
//   open                 load / reload the game page
//   click:<text|/re/>    press a button by accessible name or text (first enabled match)
//   text:<exact text>    click the element whose own text is exactly this (builder cards)
//   css:<sel>|<n>        click the nth element matching a selector
//   fill:<sel>|<text>    type into an input;  pick:<sel>|<value or text>  choose in a <select>
//   key:<key>            one key;  keys:<seq>  e.g. "dddww" or "d*5,w*2" (one letter per part)
//   walk:<keys>          overworld keys one at a time, stopping if an encounter opens a map
//   cell:x,y             click a map cell by x,y as printed in MAP
//   goto:x,y             walk to a map cell by x,y as printed in MAP, by the shortest route over
//                        ground the party has seen; stops if a fight starts or the map changes
//   explore:<n>          up to n times, walk to the nearest seen ground beside unseen ground
//   flee[:x,y]           walk to the nearest way out in view (or to map x,y as the header shows
//                        them), a turn at a time in a fight, and leave
//   tile:<text|/re/>     click an overworld tile by its title
//   fight:<rounds>       attack the nearest hostile each round, then End turn, until it ends
//   read:<selector>      print the page's (or an element's) visible text
//   mini:<name>          save the minimap enlarged to <name>.png;  shot:<name>  full screenshot
//   wait:<ms>  log:<n>   (how many log lines to print)   quiet  (no button list)
//   worlds               list the world seeds in the save (for go.sh and places.sh)
//   quit                 close Chrome cleanly (only on its own: node play.cjs quit)
// Env: PORT (default 9333), PROFILE (names the moves log, default "playtest"),
//      VIEWPORT (WxH, default 1440x900; larger draws more map for goto and explore).
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const steps = process.argv.slice(2);
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const PORT = process.env.PORT || '9333';
const PROFILE = process.env.PROFILE || 'playtest';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${PORT}`, defaultViewport: null });

    /*
     * `quit` closes Chrome properly. Stopping the shell that started it is not enough: Chrome's
     * child processes outlive it and keep the profile locked. The save is already on disk.
     */
    if (steps[0] === 'quit') {
        await browser.close();
        console.log('Chrome closed. The save is kept in the profile; start-chrome.sh with the same name resumes it.');
        return;
    }
    let [page] = (await browser.pages()).filter(p => p.url().includes('5173'));
    if (!page) page = (await browser.pages())[0] || await browser.newPage();
    // VIEWPORT=WxH draws more of a map at once, so goto and explore can plan further. Keep it
    // the same across a session: MAP's x,y are relative to the view.
    const [vw, vh] = (process.env.VIEWPORT || '1440x900').split('x').map(Number);
    await page.setViewport({ width: vw, height: vh });
    // Let the map lay itself out at this size before any step reads it: the grid is sized to
    // the window, so a step run at once would plan on the last size's cells.
    await sleep(400);

    const logs = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().slice(0, 400)}`); });
    page.on('pageerror', e => logs.push(`[pageerror] ${e.message.slice(0, 300)}`));
    page.on('dialog', d => { logs.push(`[dialog] ${d.message()}`); return process.env.DECLINE ? d.dismiss() : d.accept(); });

    let logLines = 12;
    let quiet = false;

    const clickText = async (spec) => {
        const re = spec.startsWith('/') ? new RegExp(spec.slice(1, -1)) : null;
        const handles = await page.$$('button, [role="button"], [role="tab"], a, [role="menuitem"], [role="menuitemcheckbox"], [role="switch"]');
        for (const h of handles) {
            const info = await h.evaluate(el => ({
                label: (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim(),
                disabled: el.disabled || el.getAttribute('aria-disabled') === 'true',
                cell: el.classList.contains('dungeon-cell') || el.classList.contains('overworld-tile')
            }));
            if (info.cell) continue;
            const ok = re ? re.test(info.label) : info.label.includes(spec);
            if (ok && !info.disabled) { await h.click(); return `clicked "${info.label.slice(0, 70)}"`; }
        }
        return `NOT FOUND: ${spec}`;
    };

    /*
     * End the turn, through the game's "End turn? / Keep going" prompt when it asks (it does when
     * a member could still act). Pressing the toolbar's End turn again only reopened the prompt,
     * and a fight stood still (the 2026-11-13 playtest).
     */
    /*
     * Whether a fight is on: an End turn button, which only a fight shows. The header was read
     * before, and the gaol's banner replaces it, so a fight there went unseen (base Phase 2 playtest).
     */
    const fightOn = () => page.evaluate(() =>
        [...document.querySelectorAll('button')].some(one => one.textContent.trim() === 'End turn'));

    const endTurn = async () => {
        await clickText('End turn');
        await sleep(300);
        await page.evaluate(() => {
            const keep = [...document.querySelectorAll('button')].find(one => one.textContent.trim() === 'Keep going');
            const confirm = keep && [...keep.parentElement.querySelectorAll('button')].find(one => one.textContent.trim() === 'End turn');
            if (confirm) confirm.click();
        });
    };

    const pressKey = async (k) => {
        await page.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
        await page.keyboard.press(k.length === 1 ? k : k);
        await sleep(140);
    };

    /*
     * A route over the map as the party knows it: 8-way, never cutting a corner, round anybody
     * standing in the way. Walkable ground is the game's own answer (`data-walk` on each seen
     * cell), so a shut lock is shut and an unnoticed secret door is wall. `target` is [x, y] in
     * MAP's coordinates, or 'frontier' for the nearest seen ground with unseen ground beside it.
     */
    const planRoute = (target) => page.evaluate((target) => {
        const grid = document.querySelector('.dungeon-grid');
        if (!grid) return { error: 'no map' };
        const cols = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
        const cells = [...grid.querySelectorAll('.dungeon-cell')];
        const rows = Math.ceil(cells.length / cols);
        const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
        let me = null;
        cells.forEach((c, i) => { if (c.classList.contains('active-entity')) me = [i % cols, Math.floor(i / cols)]; });
        if (!me) return { error: 'cannot find the party' };
        // Ground a body can be on: walkable, with no creature on it (a townsperson is stepped
        // onto to talk to). What a diagonal step must not cut the corner of.
        const passable = (x, y) => {
            const c = at(x, y);
            return !!c && c.dataset.walk === '1' && !c.querySelector('.entity-token:not(.party), .entity-figure:not(.party)');
        };
        // Ground a route may step on.
        const open = (x, y) => {
            const c = at(x, y);
            if (!passable(x, y)) return false;
            // Nor does a route cross a way off the map or a known trap, unless that is where it
            // is going: stepping on a stair takes the party down it.
            const aimed = Array.isArray(target) && x === target[0] && y === target[1];
            const hazard = ['leads-away', 'leads-out', 'portal-here', 'hazard'].some(k => c.classList.contains(k));
            return aimed || !hazard;
        };
        const goal = target === 'frontier'
            ? (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy)?.classList.contains('unseen'))
            : (x, y) => open(target[0], target[1])
                ? x === target[0] && y === target[1]
                : Math.max(Math.abs(x - target[0]), Math.abs(y - target[1])) <= 1;
        const dirs = [[0, -1, 'w'], [0, 1, 's'], [-1, 0, 'a'], [1, 0, 'd'],
            [-1, -1, 'q'], [1, -1, 'e'], [-1, 1, 'z'], [1, 1, 'c']];
        const seen = new Map([[me.join(','), null]]);
        const queue = [me];
        while (queue.length) {
            const [x, y] = queue.shift();
            if (!(x === me[0] && y === me[1]) && goal(x, y)) {
                const keys = [];
                let key = x + ',' + y;
                while (seen.get(key)) { const [k, from] = seen.get(key); keys.unshift(k); key = from; }
                return { keys: keys.join(''), to: [x, y] };
            }
            for (const [dx, dy, k] of dirs) {
                const nx = x + dx, ny = y + dy;
                if (seen.has(nx + ',' + ny) || !open(nx, ny)) continue;
                // The game's corner rule (`Movement.ts`): a diagonal needs one of its two sides open.
                if (dx && dy && !(passable(x + dx, y) || passable(x, y + dy))) continue;
                seen.set(nx + ',' + ny, [k, x + ',' + y]);
                queue.push([nx, ny]);
            }
        }
        // Off the map as drawn, or walled off from here within it: get as near as the view allows.
        if (target !== 'frontier') {
            let best = null;
            for (const [key] of seen) {
                const [x, y] = key.split(',').map(Number);
                const d = Math.max(Math.abs(x - target[0]), Math.abs(y - target[1]));
                if (!best || d < best.d) best = { x, y, d };
            }
            if (best && !(best.x === me[0] && best.y === me[1])) {
                const keys = [];
                let key = best.x + ',' + best.y;
                while (seen.get(key)) { const [k, from] = seen.get(key); keys.unshift(k); key = from; }
                return { keys: keys.join(''), to: [best.x, best.y], partial: true };
            }
        }
        return { error: target === 'frontier' ? 'nothing left to explore in view' : 'no route' };
    }, target);

    /** Walk a key route a step at a time, stopping for a fight, a new map, or a step that went nowhere. */
    const walkRoute = async (keys) => {
        // The header, the map's name, and the titles round the party: the last changes with every
        // step taken, which the header alone does not where it shows no coordinates (the gaol).
        const where = () => page.evaluate(() => (document.querySelector('.play-header, .location-bar')?.textContent || '')
            + '|' + (document.querySelector('.dungeon-view')?.getAttribute('aria-label') || '')
            + '|' + [...document.querySelectorAll('.dungeon-cell')].map(c => c.getAttribute('title') || '').join(';'));
        let n = 0;
        const delta = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1] };
        // Whether the cell this key steps onto is a trap the party knows of. One found mid-route
        // ("stops short — the floor ahead is wrong") is on the route that was planned without it.
        const trapAhead = (k) => page.evaluate(([dx, dy]) => {
            const grid = document.querySelector('.dungeon-grid');
            if (!grid) return false;
            const cols = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
            const cells = [...grid.querySelectorAll('.dungeon-cell')];
            const i = cells.findIndex(c => c.classList.contains('active-entity'));
            if (i < 0) return false;
            const next = cells[(Math.floor(i / cols) + dy) * cols + (i % cols) + dx];
            return !!next && next.classList.contains('hazard');
        }, delta[k] ?? [0, 0]);
        for (const k of keys) {
            const before = await where();
            if (await fightOn()) return `${n}/${keys.length} — a fight`;
            if (await trapAhead(k)) return `${n}/${keys.length} — a trap ahead`;
            await pressKey(k); n++;
            await sleep(120);
            const after = await where();
            if (await fightOn()) return `${n}/${keys.length} — a fight`;
            // Which map: its name on the view, not the header, whose hint changes as you walk.
            const place = t => t.split('|')[1];
            if (place(after) !== place(before)) return `${n}/${keys.length} — a new map`;
            if (after === before) return `${n}/${keys.length} — blocked`;
        }
        return `${n}/${keys.length}`;
    };

    for (const step of steps) {
        const [verb, ...rest] = step.split(':');
        const arg = rest.join(':');
        let result = '';
        if (verb === 'open') { await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' }); await sleep(1500); result = 'opened'; }
        else if (verb === 'click') result = await clickText(arg);
        else if (verb === 'css') {
            const [sel, nth] = arg.split('|');
            const all = await page.$$(sel);
            const h = all[Number(nth ?? 0)];
            if (h) { await h.click(); result = `clicked ${sel}[${nth ?? 0}] of ${all.length}`; } else result = `NO ${sel}`;
        }
        else if (verb === 'key') { await pressKey(arg); result = 'key'; }
        else if (verb === 'keys') {
            const seq = arg.includes('*') || arg.includes(',')
                ? arg.split(',').flatMap(part => { const [k, n] = part.split('*'); return Array(Number(n || 1)).fill(k); })
                : arg.split('');
            for (const k of seq) await pressKey(k);
            result = `${seq.length} keys`;
        }
        else if (verb === 'walk') {
            // overworld keys one at a time; stop the moment we are no longer on the overworld
            let n = 0;
            for (const k of arg.split('')) {
                const onWorld = await page.evaluate(() => !!document.querySelector('.overworld-grid'));
                if (!onWorld) break;
                await pressKey(k); n++;
                await sleep(120);
            }
            const onWorld = await page.evaluate(() => !!document.querySelector('.overworld-grid'));
            result = `walked ${n}/${arg.length}${onWorld ? '' : ' — INTERRUPTED'}`;
        }
        else if (verb === 'goto') {
            // The view stays centred on the party, so a target is moved by every step taken.
            let target = arg.split(',').map(Number);
            const legs = [];
            const step = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1] };
            for (let leg = 0; leg < 8; leg++) {
                const route = await planRoute(target);
                if (route.error) { legs.push(route.error); break; }
                const walked = await walkRoute(route.keys);
                legs.push(walked);
                const taken = Number(walked.split('/')[0]);
                for (const k of route.keys.slice(0, taken)) target = [target[0] - step[k][0], target[1] - step[k][1]];
                if (!route.partial || /fight|new map|blocked|trap ahead/.test(walked)) break;
            }
            result = `walked: ${legs.join('; ')}`;
        }
        else if (verb === 'flee') {
            /*
             * Back to the way out and off the map, in a fight or not. The route is to the
             * nearest exit cell in view; in a fight the party walks what this turn allows,
             * ends the turn, and carries on next turn.
             */
            const notes = [];
            for (let round = 0; round < 8; round++) {
                const exit = await page.evaluate(() => {
                    const grid = document.querySelector('.dungeon-grid');
                    const cols = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
                    const cells = [...(grid?.querySelectorAll('.dungeon-cell') ?? [])];
                    const me = cells.findIndex(c => c.classList.contains('active-entity'));
                    if (me >= 0 && cells[me].classList.contains('leads-out')) return 'here';
                    let best = null;
                    cells.forEach((c, i) => {
                        if (!c.classList.contains('leads-out')) return;
                        const d = Math.max(Math.abs(i % cols - me % cols), Math.abs(Math.floor(i / cols) - Math.floor(me / cols)));
                        if (!best || d < best.d) best = { x: i % cols, y: Math.floor(i / cols), d };
                    });
                    return best;
                });
                if (exit === 'here') {
                    notes.push(await clickText('/Leave/'));
                    await sleep(1200);
                    break;
                }
                /*
                 * No way out in view: head for one given as map coordinates (`flee:x,y`, the
                 * numbers the header shows), placed in view coordinates from where the party is.
                 */
                let goal = exit ? [exit.x, exit.y] : null;
                if (!goal && arg) {
                    const known = arg.split(',').map(Number);
                    goal = await page.evaluate(([kx, ky]) => {
                        // The coordinates chip alone: the header runs the floor's name into them.
                        const head = document.querySelector('.play-coords')?.textContent || '';
                        const m = head.match(/(-?\d+), (-?\d+)/);
                        const grid = document.querySelector('.dungeon-grid');
                        const cols = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
                        const me = [...(grid?.querySelectorAll('.dungeon-cell') ?? [])].findIndex(c => c.classList.contains('active-entity'));
                        if (!m || me < 0) return null;
                        return [me % cols + (kx - Number(m[1])), Math.floor(me / cols) + (ky - Number(m[2]))];
                    }, known);
                }
                if (!goal) { notes.push('no way out in view'); break; }
                const route = await planRoute(goal);
                if (route.error) { notes.push(route.error); break; }
                let moved = 0;
                for (const k of route.keys) {
                    // The turn's movement, from its own chip: the header runs the round into it.
                    const left = await page.evaluate(() => document.querySelector('.turn-movement')?.textContent || '');
                    if (/^0 cells/.test(left.trim())) break;
                    await pressKey(k); moved++;
                    await sleep(150);
                }
                notes.push(`${moved} steps`);
                const fighting = await fightOn();
                if (fighting) { await endTurn(); await sleep(900); }
            }
            result = `fled: ${notes.join('; ')}`;
        }
        else if (verb === 'explore') {
            const legs = [];
            for (let i = 0; i < Number(arg || 1); i++) {
                const route = await planRoute('frontier');
                if (route.error) { legs.push(route.error); break; }
                const walked = await walkRoute(route.keys);
                legs.push(walked);
                if (/fight|new map|blocked|trap ahead/.test(walked)) break;
            }
            result = `explored: ${legs.join('; ')}`;
        }
        else if (verb === 'cell') {
            const [x, y] = arg.split(',').map(Number);
            result = await page.evaluate((x, y) => {
                const grid = document.querySelector('.dungeon-grid');
                const columns = Number(grid?.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
                const cell = grid?.querySelectorAll('.dungeon-cell')[y * columns + x];
                if (!cell) return 'NO SUCH CELL';
                cell.click();
                return `clicked ${cell.getAttribute('title') || 'cell'}`;
            }, x, y);
        }
        else if (verb === 'tile') {
            const re = arg.startsWith('/') ? new RegExp(arg.slice(1, -1)) : null;
            result = await page.evaluate((src, flags, plain) => {
                const re = src ? new RegExp(src, flags) : null;
                const t = [...document.querySelectorAll('.overworld-tile[title]')].find(el => {
                    const title = el.getAttribute('title') || '';
                    return re ? re.test(title) : title.includes(plain);
                });
                if (!t) return 'NO SUCH TILE';
                t.click();
                return `clicked ${t.getAttribute('title').slice(0, 80)}`;
            }, re?.source ?? null, re?.flags ?? '', arg);
        }
        else if (verb === 'fill') {
            const [sel, text] = arg.split('|');
            const h = await page.$(sel);
            if (!h) result = `NO ${sel}`;
            else { await h.click({ clickCount: 3 }); await page.keyboard.press('Backspace'); await h.type(text); result = 'filled'; }
        }
        else if (verb === 'pick') {
            // pick:<selector>|<value or visible text> for a <select>
            const [sel, want] = arg.split('|');
            result = await page.evaluate((sel, want) => {
                const s = document.querySelector(sel);
                if (!s) return `NO ${sel}`;
                const o = [...s.options].find(o => o.value === want || o.textContent.trim().includes(want));
                if (!o) return `NO OPTION ${want}: ` + [...s.options].map(o => o.textContent.trim()).join(', ');
                const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
                setter.call(s, o.value); s.dispatchEvent(new Event('change', { bubbles: true }));
                return `picked ${o.textContent.trim()}`;
            }, sel, want);
        }
        else if (verb === 'text') {
            // click the element whose own text is exactly this (then its nearest clickable ancestor)
            result = await page.evaluate(want => {
                const all = [...document.querySelectorAll('body *')].filter(el =>
                    [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() === want));
                const el = all[0];
                if (!el) return `NO TEXT ${want}`;
                const target = el.closest('button, [role="button"], label, [onclick], .card, [class*="card"], [class*="option"]') || el;
                target.click();
                return `clicked text ${want} (${target.tagName.toLowerCase()}.${String(target.className).slice(0, 40)})`;
            }, arg);
        }
        else if (verb === 'worlds') {
            // The world seeds in the save, newest game last, for go.sh / places.sh.
            const r = await page.evaluate(async () => {
                const db = await new Promise((res, rej) => { const q = indexedDB.open('AdventuresDB'); q.onsuccess = () => res(q.result); q.onerror = rej; });
                const all = store => new Promise(res => { const t = db.transaction(store).objectStore(store).getAll(); t.onsuccess = () => res(t.result); });
                const worlds = await all('worlds');
                const sessions = await all('sessions');
                return worlds.map(w => {
                    const s = sessions.find(one => one.worldId === w.id);
                    return `seed ${w.seed}  world ${w.id}  start (${w.origin?.x}, ${w.origin?.y})`
                        + (s ? `  now at (${s.worldPosition?.x}, ${s.worldPosition?.y}), day ${s.dayNumber}` : '');
                }).join('\n');
            });
            console.log('WORLDS:\n' + r);
            result = 'listed';
        }
        else if (verb === 'read') {
            const t = await page.evaluate(sel => (document.querySelector(sel || 'body')?.innerText || '').slice(0, 4000), arg);
            console.log('READ:\n' + t);
            result = 'read';
        }
        else if (verb === 'fight') {
            // Up to N rounds: attack the nearest standing hostile (step into it, or click it), end turn.
            const rounds = Number(arg || 12);
            const notes = [];
            for (let r = 0; r < rounds; r++) {
                const info = await page.evaluate(() => {
                    const head = (document.querySelector('.play-header, .location-bar')?.textContent || '');
                    const grid = document.querySelector('.dungeon-grid');
                    if (!grid) return { done: true, why: 'no map' };
                    const cols = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
                    const cells = [...grid.querySelectorAll('.dungeon-cell')];
                    let me = null; const foes = [];
                    cells.forEach((c, i) => {
                        const x = i % cols, y = Math.floor(i / cols);
                        if (c.classList.contains('active-entity')) me = [x, y];
                        const tok = c.querySelector('.entity-token, .entity-figure');
                        const title = c.getAttribute('title') || '';
                        if (tok && tok.className.includes('hostile') && !/down|incapac/.test(tok.className) && !c.classList.contains('unseen')) foes.push([x, y, title.slice(0, 40)]);
                    });
                    const inFight = [...document.querySelectorAll('button')].some(one => one.textContent.trim() === 'End turn');
                    const mine = /'s turn/.test(head) && head.includes((document.querySelector('.party-portrait')?.getAttribute('aria-label') || '').replace(/^Open (.*)'s sheet.*$/, '$1'));
                    return { done: !inFight, me, foes, head: head.slice(0, 160), mine };
                });
                if (info.done) { notes.push('fight over'); break; }
                if (!info.me || info.foes.length === 0) { notes.push('no foe seen; end turn');
                    await endTurn(); await sleep(700); continue; }
                const [mx, my] = info.me;
                info.foes.sort((a, b) => Math.max(Math.abs(a[0] - mx), Math.abs(a[1] - my)) - Math.max(Math.abs(b[0] - mx), Math.abs(b[1] - my)));
                const [fx, fy, ft] = info.foes[0];
                const dx = Math.sign(fx - mx), dy = Math.sign(fy - my);
                const dist = Math.max(Math.abs(fx - mx), Math.abs(fy - my));
                if (dist === 1) {
                    const key = { '0,-1': 'w', '0,1': 's', '-1,0': 'a', '1,0': 'd', '-1,-1': 'q', '1,-1': 'e', '-1,1': 'z', '1,1': 'c' }[`${dx},${dy}`];
                    await pressKey(key);
                    notes.push(`hit ${ft} (${key})`);
                } else {
                    await page.evaluate((x, y) => {
                        const grid = document.querySelector('.dungeon-grid');
                        const cols = Number(grid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
                        grid.querySelectorAll('.dungeon-cell')[y * cols + x].click();
                    }, fx, fy);
                    notes.push(`shot at ${ft} @${dist}`);
                }
                await sleep(500);
                const still = await fightOn();
                if (!still) { notes.push('fight over'); break; }
                await endTurn();
                await sleep(900);
            }
            result = notes.join('; ');
        }
        else if (verb === 'wait') { await sleep(Number(arg)); result = 'waited'; }
        else if (verb === 'mini') {
            const box = await page.evaluate(() => {
                const el = document.querySelector('canvas.local-map-canvas, canvas');
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return { x: r.x, y: r.y, width: r.width, height: r.height };
            });
            if (!box) result = 'no minimap';
            else { await page.screenshot({ path: path.join(OUT, `${arg || 'mini'}.png`), clip: { ...box, scale: 4 } }); result = 'mini shot'; }
        }
        else if (verb === 'shot') { await page.screenshot({ path: path.join(OUT, `${arg}.png`) }); result = 'shot'; }
        else if (verb === 'log') { logLines = Number(arg); result = ''; }
        else if (verb === 'quiet') { quiet = true; result = ''; }
        await sleep(250);
        if (result) console.log(`> ${step}  ->  ${result}`);
    }
    await sleep(300);

    const state = await page.evaluate((logLines, quiet) => {
        const out = [];
        const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
        const header = document.querySelector('.overworld-header, .play-header, .location-bar');
        out.push('WHERE: ' + text(header).slice(0, 220));
        const date = document.querySelector('.party-date'); if (date) out.push('DATE: ' + text(date));
        document.querySelectorAll('.party-strip-member').forEach(m => {
            const p = m.querySelector('.party-portrait');
            out.push('PARTY: ' + (p?.getAttribute('aria-label') || '').slice(0, 120) + ' hp=' + (m.querySelector('.health-fill')?.style.width || '?'));
        });
        const turn = document.querySelector('.turn-order, .initiative'); if (turn) out.push('TURN: ' + text(turn).slice(0, 200));

        const dgrid = document.querySelector('.dungeon-grid');
        if (dgrid) {
            const cells = [...dgrid.querySelectorAll('.dungeon-cell')];
            const cols = Number(dgrid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
            const rows = [];
            const notes = new Map();
            let me = null;
            for (let y = 0; y * cols < cells.length; y++) {
                let row = '';
                for (let x = 0; x < cols; x++) {
                    const c = cells[y * cols + x];
                    const has = k => c.classList.contains(k);
                    const title = (c.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
                    let ch;
                    if (has('active-entity')) { ch = '@'; me = [x, y]; }
                    else if (has('unseen') || has('void')) ch = ' ';
                    else if (has('leads-out')) ch = 'E';
                    else if (has('leads-away')) ch = '>';
                    else if (c.querySelector('.entity-token, .entity-figure')) {
                        const tok = c.querySelector('.entity-token, .entity-figure');
                        const hostile = tok.className.includes('hostile');
                        const down = tok.className.includes('down') || tok.className.includes('incapac') || tok.className.includes('fallen');
                        ch = down ? 'x' : hostile ? 'M' : (tok.className.includes('party') ? 'P' : 'N');
                    }
                    else if (c.querySelector('.person-token')) ch = '☺';
                    else if (has('hazard')) ch = '^';
                    else {
                        const g = (c.textContent || '').trim();
                        const walk = !/^(Wall|Void)/.test(title) && title.length > 0;
                        // Pictures keep their old glyph as hidden text, so this still reads it.
                        ch = g && g !== '·' ? [...g][0] : (walk ? (has('remembered') ? ',' : '.') : '#');
                        if (/^Wall/.test(title)) ch = '#';
                    }
                    row += ch;
                    if (title && !/^(Floor|Wall)\b/.test(title) && !has('unseen') && !has('void')) {
                        if (!notes.has(title)) notes.set(title, `${x},${y}`);
                    }
                }
                rows.push(String(y).padStart(3) + ' ' + row);
            }
            let ruler = '    '; for (let x = 0; x < cols; x++) ruler += x % 10 === 0 ? String((x / 10) % 10) : ' ';
            let ruler2 = '    '; for (let x = 0; x < cols; x++) ruler2 += String(x % 10);
            // crop to the seen area
            const seen = rows.map(r => r.slice(4));
            let minX = cols, maxX = 0, minY = rows.length, maxY = 0;
            seen.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ' ') { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
            if (minX <= maxX) {
                out.push(`MAP (cols ${minX}-${maxX}, rows ${minY}-${maxY}; @ me, M hostile, x down, P/N others, ☺ townsperson, E way out, > stairs/away, , floor out of sight):`);
                out.push('    ' + ruler.slice(4 + minX, 4 + maxX + 1));
                out.push('    ' + ruler2.slice(4 + minX, 4 + maxX + 1));
                for (let y = minY; y <= maxY; y++) out.push(rows[y].slice(0, 4) + rows[y].slice(4 + minX, 4 + maxX + 1));
            }
            if (me) out.push(`ME AT ${me[0]},${me[1]}`);
            out.push('NOTABLE: ' + [...notes.entries()].slice(0, 40).map(([t, w]) => `${w} ${t.slice(0, 90)}`).join(' | '));
        }

        const ogrid = document.querySelector('.overworld-grid');
        if (ogrid) {
            const tiles = [...ogrid.querySelectorAll('.overworld-tile')];
            const cols = Number(ogrid.style.gridTemplateColumns.match(/repeat\((\d+)/)?.[1] ?? 0);
            const named = [];
            const rows = [];
            for (let y = 0; y * cols < tiles.length; y++) {
                let row = '';
                for (let x = 0; x < cols; x++) {
                    const t = tiles[y * cols + x];
                    if (!t) break;
                    const title = t.getAttribute('title') || '';
                    if (t.classList.contains('party-here')) { row += '@'; named.push('@ ' + title.split(' — click')[0]); continue; }
                    if (t.querySelector('.overworld-location')) {
                        const L = String.fromCharCode(65 + (named.filter(n => !n.startsWith('@')).length % 26));
                        named.push(`${L} ${title.split(' — click')[0]}`);
                        row += L; continue;
                    }
                    if (t.classList.contains('impassable')) { row += '~'; continue; }
                    const b = (title.match(/^([A-Za-z]+)/)?.[1] || '.').toLowerCase();
                    row += b === 'unexplored' || b === 'unknown' ? '?' : b[0];
                }
                rows.push(row);
            }
            out.push('WORLD:'); rows.forEach(r => out.push('  ' + r));
            named.forEach(n => out.push('  ' + n));
        }

        document.querySelectorAll('.panel-flyout').forEach(card => {
            if (card.querySelector('.log-list')) return;
            out.push('CARD: ' + text(card).slice(0, 1400));
        });
        const dialog = document.querySelector('[role="dialog"]'); if (dialog) out.push('DIALOG: ' + text(dialog).slice(0, 2500));
        const log = [...document.querySelectorAll('.log-list li')].map(text).reverse();
        if (log.length) { out.push('LOG:'); log.slice(-logLines).forEach(l => out.push('  ' + l.slice(0, 200))); }
        if (!quiet) {
            const btns = [...document.querySelectorAll('button, [role="button"], [role="tab"]')]
                .filter(el => !el.classList.contains('dungeon-cell') && !el.classList.contains('overworld-tile') && !el.classList.contains('party-portrait'))
                .map(el => `${el.disabled ? '(off)' : ''}${(el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)}`)
                .filter(t => t.length > 1);
            out.push('BUTTONS: ' + [...new Set(btns)].join(' | '));
        }
        return out.join('\n');
    }, logLines, quiet);

    console.log(state);
    if (logs.length) console.log('CONSOLE:\n' + logs.slice(-8).join('\n'));
    fs.appendFileSync(path.join(OUT, `${PROFILE}-moves.txt`), steps.join('\n') + '\n');
    browser.disconnect();
})().catch(e => { console.error('DRIVER ERROR', e.message); process.exit(1); });
