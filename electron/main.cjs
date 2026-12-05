/**
 * The desktop app: the built game (`dist/`) in a window of its own.
 *
 * ## Served from `app://adventures/`, not opened as files
 *
 * The game asks for its files by absolute path (`/assets/races.json`, `/story/screen1.mp3`), as a
 * web page does. Opened straight from disk, `/assets` would mean the root of the drive. So the
 * built files are served under a private scheme of the app's own, where `/` is `dist/`, and every
 * path resolves as it does on a web server.
 *
 * The scheme is registered as *standard* and *secure*, so the page gets a real, unchanging origin.
 * That is what keeps saves: the game keeps them in the browser's storage (IndexedDB and
 * localStorage), which belongs to an origin, here kept in the player's own folder
 * (`%APPDATA%\Adventures`). They survive updates, and are left in place by an uninstall.
 *
 * ## Development
 *
 * `npm run app` builds the game and opens it here. Set `ADVENTURES_DEV_URL` (for instance to
 * `http://localhost:5173` while `npm run dev` runs) to open the dev server instead.
 */

const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SCHEME = 'app';
const HOST = 'adventures';
const ROOT = path.join(__dirname, '..', 'dist');
const DEV_URL = process.env.ADVENTURES_DEV_URL;

protocol.registerSchemesAsPrivileged([{
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true }
}]);

/* One copy at a time: a second launch brings the first window forward instead. */
if (!app.requestSingleInstanceLock()) {
    app.quit();
}

/** A request for `app://adventures/<path>`, answered from `dist/`, and never from outside it. */
const serve = request => {
    const { pathname } = new URL(request.url);
    const wanted = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const file = path.normalize(path.join(ROOT, wanted));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
        return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(file).toString());
};

const isOurs = url => url.startsWith(`${SCHEME}://${HOST}/`) || (DEV_URL !== undefined && url.startsWith(DEV_URL));

/** A small menu, hidden until Alt is pressed: full screen, zoom, reload and the version. */
const buildMenu = () => Menu.buildFromTemplate([
    {
        label: 'Game',
        submenu: [
            { role: 'reload', label: 'Reload' },
            { type: 'separator' },
            { role: 'quit', label: 'Quit' }
        ]
    },
    {
        label: 'View',
        submenu: [
            { role: 'togglefullscreen', label: 'Full Screen' },
            { type: 'separator' },
            { role: 'resetZoom', label: 'Actual Size' },
            { role: 'zoomIn', label: 'Zoom In' },
            { role: 'zoomOut', label: 'Zoom Out' },
            { type: 'separator' },
            { role: 'toggleDevTools', label: 'Developer Tools' }
        ]
    },
    {
        label: 'Help',
        submenu: [{ label: `Adventures v${app.getVersion()}`, enabled: false }]
    }
]);

const createWindow = () => {
    const title = `Adventures v${app.getVersion()}`;
    const window = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1024,
        minHeight: 700,
        title,
        backgroundColor: '#1a1a1a',
        autoHideMenuBar: true,
        icon: path.join(__dirname, 'icon.png'),
        webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
    });

    /* Keep the version in the title, whatever the page calls itself. */
    window.on('page-title-updated', event => event.preventDefault());

    /* Links out of the game open in the player's browser; nothing else leaves the app. */
    window.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//.test(url)) shell.openExternal(url);
        return { action: 'deny' };
    });
    window.webContents.on('will-navigate', (event, url) => {
        if (!isOurs(url)) {
            event.preventDefault();
            if (/^https?:\/\//.test(url)) shell.openExternal(url);
        }
    });

    window.loadURL(DEV_URL ?? `${SCHEME}://${HOST}/index.html`);
    return window;
};

app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window) {
        if (window.isMinimized()) window.restore();
        window.focus();
    }
});

app.whenReady().then(() => {
    protocol.handle(SCHEME, serve);
    Menu.setApplicationMenu(buildMenu());
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
