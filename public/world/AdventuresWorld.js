// Nothonics WebAssembly loader.
// Instantiates a Nothonics module, provides its imports (module "nothonics") and returns a handle
// to run it. Platform features (canvas, input, audio, storage, ...) are added by the files that
// WebPackage.cmake appends after this one; each registers with nothonicsFeatures.

const nothonicsDecoder = new TextDecoder();
const nothonicsEncoder = new TextEncoder();

// Thrown by the "unwind" import to hand the thread back to the browser while a frame loop runs.
class NothonicsUnwind extends Error {
    constructor() {
        super('nothonics-unwind');
    }
}

// Whether this module is the threaded build, which needs a cross-origin isolated page. A page
// can check globalThis.crossOriginIsolated and import the threaded or single-threaded build.
export const requiresCrossOriginIsolation = false;

// Feature files push functions (env) => ({ importName: function, ... }).
const nothonicsFeatures = [];

async function nothonicsInstantiate(source, imports) {
    if (source instanceof WebAssembly.Module) {
        return { module: source, instance: await WebAssembly.instantiate(source, imports) };
    }
    if (source instanceof ArrayBuffer || ArrayBuffer.isView(source)) {
        return WebAssembly.instantiate(source, imports);
    }
    const response = await fetch(source);
    if (!response.ok) {
        throw new Error(`Nothonics: failed to fetch ${source} (${response.status})`);
    }
    try {
        return await WebAssembly.instantiateStreaming(response.clone(), imports);
    } catch {
        // Servers that do not send application/wasm: fall back to compiling from bytes.
        return WebAssembly.instantiate(await response.arrayBuffer(), imports);
    }
}


// --- Threads (threaded builds): a pool of workers on the shared memory ------------------------
const NOTHONICS_WORKER = `
let instance = null;
let busy = null;
let index = 0;
let timeOffset = 0;
const decoder = new TextDecoder();
onmessage = async (event) => {
    const data = event.data;
    if (data.type === 'init') {
        index = data.index;
        busy = data.busy;
        timeOffset = data.timeOrigin - performance.timeOrigin;
        const memory = data.memory;
        const text = (p, n) => decoder.decode(new Uint8Array(memory.buffer, p >>> 0, n >>> 0).slice());
        // Every import the module declares: the few that work in a worker, the rest throw.
        const imports = { env: { memory } };
        for (const entry of WebAssembly.Module.imports(data.module)) {
            if (entry.kind !== 'function') continue;
            imports[entry.module] ??= {};
            imports[entry.module][entry.name] = () => {
                throw new Error('Nothonics: ' + entry.name + ' is not available on worker threads');
            };
        }
        Object.assign(imports.nothonics ??= {}, {
            write: (stream, p, n) => postMessage({ type: 'write', stream, text: text(p, n) }),
            now: () => performance.now() - timeOffset, // the main thread's clock
            nowUnixMs: () => Date.now(),
            localOffsetMinutes: (unixMs) => -new Date(unixMs).getTimezoneOffset(),
            randomBytes: (p, n) => {
                const target = new Uint8Array(memory.buffer, p >>> 0, n >>> 0); // shared: filled through a copy
                for (let i = 0; i < target.length; i += 65536) {
                    target.set(crypto.getRandomValues(new Uint8Array(Math.min(65536, target.length - i))), i);
                }
            },
            debugOutput: (p, n) => console.debug(text(p, n)),
        });
        instance = await WebAssembly.instantiate(data.module, imports);
        postMessage({ type: 'ready' });
    } else if (data.type === 'run') {
        try {
            instance.exports.__stack_pointer.value = data.stackTop;
            instance.exports.__wasm_init_tls(data.tls);
            instance.exports.nt_thread_entry(data.start);
        } catch (error) {
            postMessage({ type: 'crash', message: String(error), stack: String(error && error.stack || '') });
        }
        Atomics.store(busy, index, 0);
    }
};
`;

// Starts `count` workers and waits until each has instantiated the module (a busy main thread
// cannot start workers later, so they must exist before main() runs).
// `deadline(started)` returns a promise that settles when it is time to give up (started() turns true
// once all workers are ready).
async function nothonicsStartWorkers(module, memory, count, onMessage, deadline) {
    const busy = new Int32Array(new SharedArrayBuffer(4 * count));
    let url = URL.createObjectURL(new Blob([NOTHONICS_WORKER], { type: 'text/javascript' }));
    const create = () => {
        try {
            return new Worker(url);
        } catch {
            url = `data:text/javascript,${encodeURIComponent(NOTHONICS_WORKER)}`; // file:// pages
            return new Worker(url);
        }
    };
    const workers = [];
    const ready = [];
    for (let i = 0; i < count; ++i) {
        const worker = create();
        ready.push(new Promise((resolve, reject) => {
            worker.onmessage = (event) => {
                if (event.data.type === 'ready') resolve();
                else onMessage(event.data);
            };
            worker.onerror = (error) => reject(error.message ?? error);
        }));
        worker.postMessage({ type: 'init', module, memory, busy, index: i, timeOrigin: performance.timeOrigin });
        workers.push(worker);
    }
    let started = false;
    const allReady = Promise.all(ready).then(() => { started = true; });
    const timeout = deadline(() => started).then(() => { if (!started) throw new Error('workers did not start'); });
    await Promise.race([allReady, timeout]);
    for (const worker of workers) {
        worker.onmessage = (event) => onMessage(event.data);
    }
    return { workers, busy };
}
export async function loadNothonics(options = {}) {
    const source = options.wasm ?? new URL('AdventuresWorld.wasm', import.meta.url);
    const onOutput = options.onOutput ?? ((stream, line) => (stream === 2 ? console.error : console.log)(line));

    const pending = { 1: '', 2: '' };
    const emit = (stream, text) => {
        const lines = (pending[stream] + text).split('\n');
        pending[stream] = lines.pop();
        for (const line of lines) {
            onOutput(stream, line);
        }
    };
    const flush = () => {
        for (const stream of [1, 2]) {
            if (pending[stream]) {
                onOutput(stream, pending[stream]);
                pending[stream] = '';
            }
        }
    };

    let resolveExited;
    const exited = new Promise((resolve) => (resolveExited = resolve));
    let finished = false;
    let frameLoopActive = false;

    // Shared state and helpers for the import implementations (core and feature files).
    const env = {
        options,
        instance: null,
        memory: null,
        exports: null,
        is64: false,
        // wasm64 passes pointers and sizes as BigInt; wasm32 as signed numbers, negative from 2 GB on.
        toNumber: (value) => (typeof value === 'bigint' ? Number(value) : value >>> 0),
        pointer: (value) => (env.is64 ? BigInt(value) : value),
        bytes: (pointer, length) => new Uint8Array(env.memory.buffer, env.toNumber(pointer), env.toNumber(length)),
        string: (pointer, length) => nothonicsDecoder.decode(env.bytes(pointer, length).slice()),
        // Null-terminated UTF-8 string at `pointer`.
        cString(pointer) {
            const heap = new Uint8Array(env.memory.buffer);
            const start = env.toNumber(pointer);
            let end = start;
            while (heap[end] !== 0) ++end;
            return nothonicsDecoder.decode(heap.slice(start, end));
        },
        // Copies `bytes` into a new heap block (nt_alloc); returns [pointer, length]. Free with free().
        allocate(bytes) {
            const pointer = env.exports.nt_alloc(env.pointer(bytes.length));
            new Uint8Array(env.memory.buffer, env.toNumber(pointer), bytes.length).set(bytes);
            return [pointer, bytes.length];
        },
        allocateString: (text) => env.allocate(nothonicsEncoder.encode(text)),
        free: (pointer, length) => env.exports.nt_free(pointer, env.pointer(length)),
        // Writes UTF-8 `text` to a buffer of `capacity` bytes, null-terminated and truncated to fit;
        // returns the full length the text needs (excluding the terminator).
        writeString(text, pointer, capacity) {
            const encoded = nothonicsEncoder.encode(text);
            const size = env.toNumber(capacity);
            if (size > 0) {
                const count = Math.min(encoded.length, size - 1);
                const target = new Uint8Array(env.memory.buffer, env.toNumber(pointer), size);
                target.set(encoded.subarray(0, count));
                target[count] = 0;
            }
            return encoded.length;
        },
        flush,
        // Reports an error thrown out of the module (a trap or a JavaScript exception) and ends it.
        crash(error) {
            flush();
            frameLoopActive = false;
            onOutput(2, `[nothonics] crash: ${error}`);
            if (error && error.stack) {
                for (const line of String(error.stack).split('\n').slice(1)) onOutput(2, `    ${line.trim()}`);
            }
            options.onCrash?.(error);
            // Let the module's own crash handler see the report (its memory is still intact).
            if (env.exports?.nt_crash_hook) {
                try {
                    const [pointer, length] = env.allocate(nothonicsEncoder.encode(`${error}\n${error?.stack ?? ''}\0`));
                    env.exports.nt_crash_hook(pointer);
                    env.free(pointer, length);
                } catch {}
            }
            finish(134);
        },
        // Runs a call into the module, turning crashes into a report.
        call(fn) {
            if (finished) return undefined;
            try {
                return fn();
            } catch (error) {
                if (error instanceof NothonicsUnwind) return undefined;
                env.crash(error);
                return undefined;
            } finally {
                flush();
            }
        },
    };

    const finish = (code) => {
        if (finished) return;
        finished = true;
        frameLoopActive = false;
        flush();
        for (const hook of env.shutdownHooks) hook();
        resolveExited(code);
    };
    env.shutdownHooks = [];
    // Async setup that must finish before the module runs (e.g. acquiring the WebGPU device);
    // each hook receives the compiled WebAssembly.Module.
    env.prepareHooks = [];

    // 'timeout' drives frames from timers: for headless test pages, which are not drawn, and for workers.
    const requestFrame = typeof requestAnimationFrame === 'function' && options.frameTimer !== 'timeout'
        ? requestAnimationFrame
        : (callback) => setTimeout(() => callback(performance.now()), options.frameInterval ?? 16);
    const frame = (time) => {
        if (!frameLoopActive || finished) return;
        const more = env.call(() => env.exports.nt_frame(time));
        if (more && frameLoopActive && !finished) {
            requestFrame(frame);
        } else {
            frameLoopActive = false;
        }
    };

    const imports = {
        nothonics: {
            write(stream, pointer, length) {
                emit(stream, env.string(pointer, length)); // copies: TextDecoder rejects shared memory
            },
            now() {
                return performance.now();
            },
            nowUnixMs: () => Date.now(),
            localOffsetMinutes: (unixMs) => -new Date(unixMs).getTimezoneOffset(),
            randomBytes(pointer, size) {
                const target = new Uint8Array(env.memory.buffer, env.toNumber(pointer), env.toNumber(size));
                for (let i = 0; i < target.length; i += 65536) { // the most that one call may ask for
                    target.set(crypto.getRandomValues(new Uint8Array(Math.min(65536, target.length - i))), i);
                }
            },
            frameLoop(enable) {
                const wasActive = frameLoopActive;
                frameLoopActive = enable !== 0;
                if (frameLoopActive && !wasActive) requestFrame(frame);
            },
            unwind() {
                throw new NothonicsUnwind();
            },
            exit(code) {
                finish(code);
            },
            commandLine(pointer, capacity) {
                const args = env.options.args ?? [];
                return env.writeString(args.join("\0"), pointer, capacity);
            },
        },
    };
    for (const feature of nothonicsFeatures) {
        Object.assign(imports.nothonics, feature(env));
    }

    // Threaded builds import a shared memory, which the worker threads also use.
    const threaded = false;
    let sharedMemory = null;
    let pool = null;
    if (threaded) {
        if (typeof SharedArrayBuffer === 'undefined') {
            throw new Error('Nothonics: this build uses threads, which need a cross-origin isolated page (serve it with '
                + 'Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: require-corp)');
        }
        sharedMemory = new WebAssembly.Memory({ initial: 512, maximum: 32768, shared: true });
        imports.env = { memory: sharedMemory };
        Object.assign(imports.nothonics, {
            threadPoolSize: () => (pool ? pool.workers.length : 0),
            threadSpawn(start, stackTop, tls) {
                if (!pool) return 0;
                for (let i = 0; i < pool.workers.length; ++i) {
                    if (Atomics.compareExchange(pool.busy, i, 0, 1) === 0) {
                        pool.workers[i].postMessage({ type: 'run', start, stackTop, tls });
                        return 1;
                    }
                }
                return 0;
            },
        });
    }

    const { module, instance } = await nothonicsInstantiate(source, imports);
    env.instance = instance;
    env.exports = instance.exports;
    env.memory = sharedMemory ?? instance.exports.memory;
    env.is64 = false; // set by WebPackage.cmake: wasm64 passes pointers and sizes as BigInt
    for (const hook of env.prepareHooks) await hook(module);

    if (threaded) {
        const count = Math.min(Math.max(globalThis.navigator?.hardwareConcurrency ?? 4, 4), 16);
        try {
            pool = await nothonicsStartWorkers(module, sharedMemory, count, (message) => {
                if (message.type === 'write') emit(message.stream, message.text);
                else if (message.type === 'crash') env.crash(Object.assign(new Error(message.message), { stack: message.stack }));
            }, () => new Promise((resolve) => setTimeout(resolve, 20000)));
            env.shutdownHooks.push(() => pool.workers.forEach((worker) => worker.terminate()));
        } catch (error) {
            onOutput(2, `[nothonics] worker threads unavailable: ${error}`);
            pool = null;
        }
    }

    return {
        instance,
        exports: instance.exports,
        memory: env.memory,
        exited,
        // The embedding interface (Embedding.h): host the application in a canvas and drive its
        // frames yourself instead of calling run(). Needs NT_EMBEDDABLE_APPLICATION in the module.
        embed: {
            start(canvasId = null, width = 0, height = 0) {
                return env.call(() => {
                    instance.exports.nt_initialize();
                    const [pointer, length] = canvasId ? env.allocate(nothonicsEncoder.encode(`${canvasId}\0`)) : [env.pointer(0), 0];
                    const started = instance.exports.nt_embed_start(pointer, width, height);
                    if (length) env.free(pointer, length);
                    return started === 1;
                }) ?? false;
            },
            frame: () => env.call(() => instance.exports.nt_embed_frame()) === 1,
            resize: (width, height) => env.call(() => instance.exports.nt_embed_resize(width, height)),
            stop: () => env.call(() => instance.exports.nt_embed_stop()),
            setCVar(name, value) {
                return env.call(() => {
                    const [n, nl] = env.allocate(nothonicsEncoder.encode(`${name}\0`));
                    const [v, vl] = env.allocate(nothonicsEncoder.encode(`${value}\0`));
                    const ok = instance.exports.nt_embed_set_cvar(n, v);
                    env.free(n, nl);
                    env.free(v, vl);
                    return ok === 1;
                }) ?? false;
            },
        },
        // A text for the program: HostMessages.h. What it says comes to options.onMessage.
        post(text) {
            env.call(() => {
                const [pointer, length] = env.allocateString(text);
                instance.exports.nt_embed_post(pointer, env.pointer(length));
                env.free(pointer, length);
            });
        },
        // Runs main(). Returns its exit code, or undefined if the program keeps running in a frame
        // loop (then `exited` resolves with the code when it ends).
        run() {
            let code;
            let unwound = false;
            try {
                code = instance.exports.nt_main();
            } catch (error) {
                if (error instanceof NothonicsUnwind) {
                    unwound = true;
                } else {
                    env.crash(error);
                    return 134;
                }
            } finally {
                flush();
            }
            if (unwound || finished) {
                return undefined;
            }
            finish(code);
            return code;
        },
    };
}

// ---- 20-system.js ----
// System information: processor count, memory, browser, battery and compute pressure.
nothonicsFeatures.push((env) => {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    // Battery and pressure arrive asynchronously; report the latest values.
    const battery = { source: 0, percent: -1, charging: 0, seconds: -1 };
    if (typeof nav.getBattery === 'function') {
        nav.getBattery().then((b) => {
            const update = () => {
                battery.source = b.charging || b.level === 1 ? 1 : 2;
                battery.percent = Math.round(b.level * 100);
                battery.charging = b.charging ? 1 : 0;
                const seconds = b.charging ? b.chargingTime : b.dischargingTime;
                battery.seconds = Number.isFinite(seconds) ? Math.round(seconds) : -1;
            };
            update();
            for (const event of ['chargingchange', 'levelchange', 'chargingtimechange', 'dischargingtimechange']) {
                b.addEventListener(event, update);
            }
        }).catch(() => {});
    }
    let pressure = 0;
    if (typeof PressureObserver === 'function') {
        try {
            const states = { nominal: 1, fair: 2, serious: 3, critical: 4 };
            const observer = new PressureObserver((records) => {
                const last = records[records.length - 1];
                if (last) pressure = states[last.state] ?? 0;
            });
            observer.observe('cpu').catch(() => {});
            env.shutdownHooks.push(() => observer.disconnect());
        } catch {}
    }
    const browser = () => {
        const brands = nav.userAgentData?.brands ?? [];
        const named = brands.find((b) => !/not.?a.?brand/i.test(b.brand) && b.brand !== 'Chromium')
            ?? brands.find((b) => b.brand === 'Chromium');
        if (named) return [named.brand, Number.parseInt(named.version, 10) || 0];
        const ua = nav.userAgent ?? '';
        for (const [name, pattern] of [['Firefox', /Firefox\/(\d+)/], ['Edge', /Edg\/(\d+)/], ['Chrome', /Chrome\/(\d+)/],
                                       ['Safari', /Version\/(\d+).*Safari/]]) {
            const match = ua.match(pattern);
            if (match) return [name, Number.parseInt(match[1], 10)];
        }
        return ['Unknown browser', 0];
    };
    return {
        cpuCount: () => nav.hardwareConcurrency ?? 1,
        deviceMemoryMb: () => (nav.deviceMemory ?? 0) * 1024,
        crossOriginIsolated: () => (globalThis.crossOriginIsolated ? 1 : 0),
        browserName(pointer, capacity, versionPointer) {
            const [name, version] = browser();
            new Uint32Array(env.memory.buffer, env.toNumber(versionPointer), 1)[0] = version;
            return env.pointer(env.writeString(`Web (${name} ${version})`, pointer, capacity));
        },
        batteryStatus(pointer) {
            new Int32Array(env.memory.buffer, env.toNumber(pointer), 4).set(
                [battery.source, battery.percent, battery.charging, battery.seconds]);
        },
        pressureState: () => pressure,
    };
});

// Debug output and message boxes.
nothonicsFeatures.push((env) => ({
    debugOutput(pointer, length) {
        console.debug(env.string(pointer, length).replace(/\n$/, ''));
    },
    alert(titlePointer, titleLength, messagePointer, messageLength) {
        const text = `${env.string(titlePointer, titleLength)}\n\n${env.string(messagePointer, messageLength)}`;
        if (typeof globalThis.alert === 'function' && !navigator.webdriver) globalThis.alert(text);
        else console.error(text);
    },
}));

// Stack traces.
nothonicsFeatures.push((env) => ({
    stackTrace(pointer, capacity) {
        const lines = String(new Error().stack ?? '').split('\n').slice(2); // drop "Error" and this function
        return env.pointer(env.writeString(lines.map((line) => line.trim()).join('\n'), pointer, capacity));
    },
}));

// ---- 30-files.js ----
// Files: wall-clock time, fetch() for remote files, and persistent storage for /persistent
// (the Origin Private File System, falling back to IndexedDB).
nothonicsFeatures.push((env) => {
    const cancelledFetches = new Set();
    const requests = new Map(); // HttpRequest -> AbortController
    // The option `files`: where packages are, if not beside the page
    const baseUrl = () => env.options.files ?? (typeof document !== 'undefined' ? document.baseURI : globalThis.location?.href);

    // --- Persistent storage --------------------------------------------------------------------
    const OPFS = 1;
    const INDEXED_DB = 2;
    let backend = null; // detected on first use
    let queue = Promise.resolve(); // storage operations run one at a time

    const opfsDirectory = async () => {
        const root = await navigator.storage.getDirectory();
        return root.getDirectoryHandle('nothonics-persistent', { create: true });
    };
    const idbOpen = () => new Promise((resolve, reject) => {
        const request = indexedDB.open('nothonics', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('persistent');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    const idbRequest = (request) => new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    const detect = async () => {
        if (backend !== null) return backend;
        try {
            const directory = await opfsDirectory();
            // Writing needs createWritable (main-thread OPFS writes); probe it.
            const probe = await directory.getFileHandle('.probe', { create: true });
            const writable = await probe.createWritable();
            await writable.close();
            await directory.removeEntry('.probe');
            backend = OPFS;
            return backend;
        } catch {}
        try {
            (await idbOpen()).close();
            backend = INDEXED_DB;
            return backend;
        } catch {}
        backend = 0;
        return backend;
    };

    // Every saved file as [relativePath, Uint8Array].
    const readAll = async (kind) => {
        const files = [];
        if (kind === OPFS) {
            const walk = async (directory, prefix) => {
                for await (const [name, handle] of directory.entries()) {
                    const path = prefix ? `${prefix}/${name}` : name;
                    if (handle.kind === 'directory') {
                        await walk(handle, path);
                    } else {
                        files.push([path, new Uint8Array(await (await handle.getFile()).arrayBuffer())]);
                    }
                }
            };
            await walk(await opfsDirectory(), '');
        } else if (kind === INDEXED_DB) {
            const db = await idbOpen();
            const store = db.transaction('persistent', 'readonly').objectStore('persistent');
            const [keys, values] = await Promise.all([idbRequest(store.getAllKeys()), idbRequest(store.getAll())]);
            keys.forEach((key, i) => files.push([key, values[i]]));
            db.close();
        }
        return files;
    };

    const writeAll = async (kind, files) => {
        if (kind === OPFS) {
            const root = await opfsDirectory();
            const keep = new Set(files.map(([path]) => path));
            for (const [path, bytes] of files) {
                const parts = path.split('/');
                let directory = root;
                for (const part of parts.slice(0, -1)) {
                    directory = await directory.getDirectoryHandle(part, { create: true });
                }
                const handle = await directory.getFileHandle(parts[parts.length - 1], { create: true });
                const writable = await handle.createWritable();
                await writable.write(bytes);
                await writable.close();
            }
            // Remove saved files that no longer exist in memory.
            const prune = async (directory, prefix) => {
                let empty = true;
                for await (const [name, handle] of directory.entries()) {
                    const path = prefix ? `${prefix}/${name}` : name;
                    if (handle.kind === 'directory') {
                        if (await prune(handle, path)) await directory.removeEntry(name, { recursive: true });
                        else empty = false;
                    } else if (!keep.has(path)) {
                        await directory.removeEntry(name);
                    } else {
                        empty = false;
                    }
                }
                return empty;
            };
            await prune(root, '');
        } else if (kind === INDEXED_DB) {
            const db = await idbOpen();
            const transaction = db.transaction('persistent', 'readwrite');
            const store = transaction.objectStore('persistent');
            store.clear();
            for (const [path, bytes] of files) store.put(bytes, path);
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error);
            });
            db.close();
        }
    };

    return {

        fetch(urlPointer, length, load, cache) {
            const key = env.toNumber(load);
            const complete = (bytes, status) => {
                if (cancelledFetches.delete(key)) return;
                env.call(() => {
                    if (bytes) {
                        const pointer = env.exports.nt_fetch_buffer(load, env.pointer(bytes.length));
                        if (bytes.length) new Uint8Array(env.memory.buffer, env.toNumber(pointer), bytes.length).set(bytes);
                    }
                    env.exports.nt_fetch_complete(load, status);
                });
            };
            let url;
            try {
                url = new URL(env.string(urlPointer, length), baseUrl());
            } catch {
                queueMicrotask(() => complete(null, 0));
                return;
            }
            globalThis.fetch(url, { cache: ['default', 'no-cache', 'force-cache', 'reload'][cache] })
                .then(async (response) => complete(response.ok ? new Uint8Array(await response.arrayBuffer()) : null, response.status))
                .catch(() => complete(null, 0));
        },
        cancelFetch(load) {
            cancelledFetches.add(env.toNumber(load));
        },

        httpBegin(token, urlPointer, urlLength, methodPointer, methodLength, headersPointer, headersLength, bodyPointer, bodyLength, seconds, maxSize) {
            const key = env.toNumber(token);
            const abort = new AbortController();
            requests.set(key, abort);
            const timer = setTimeout(() => abort.abort(), seconds * 1000);
            const complete = (status, headers, bytes) => {
                clearTimeout(timer);
                if (requests.get(key) !== abort) return; // cancelled
                requests.delete(key);
                env.call(() => {
                    const [text, length] = env.allocateString(headers);
                    const pointer = env.exports.nt_http_buffer(token, env.pointer(bytes.length));
                    if (bytes.length) new Uint8Array(env.memory.buffer, env.toNumber(pointer), bytes.length).set(bytes);
                    env.exports.nt_http_complete(token, status, text, env.pointer(length));
                    env.free(text, length);
                });
            };
            const failed = () => complete(0, '', new Uint8Array(0));
            try {
                const method = env.string(methodPointer, methodLength);
                const lines = env.string(headersPointer, headersLength).split('\r\n').filter((line) => line);
                const options = { method, signal: abort.signal, headers: lines.map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]) };
                const size = env.toNumber(bodyLength);
                if (size) options.body = env.bytes(bodyPointer, size).slice();
                globalThis.fetch(new URL(env.string(urlPointer, urlLength), baseUrl()), options)
                    .then(async (response) => {
                        const chunks = [];
                        let total = 0;
                        const reader = response.body?.getReader();
                        while (reader) {
                            const { done, value } = await reader.read();
                            if (done) break;
                            total += value.length;
                            if (total > maxSize) return abort.abort(), failed();
                            chunks.push(value);
                        }
                        const bytes = new Uint8Array(total);
                        let at = 0;
                        for (const chunk of chunks) bytes.set(chunk, at), at += chunk.length;
                        complete(response.status, [...response.headers].map(([name, value]) => `${name}: ${value}`).join('\n'), bytes);
                    })
                    .catch(failed);
            } catch {
                queueMicrotask(failed);
            }
        },
        httpCancel(token) {
            const key = env.toNumber(token);
            const abort = requests.get(key);
            requests.delete(key);
            abort?.abort();
        },

        persistentLoad(operation) {
            queue = queue.then(async () => {
                const kind = await detect();
                let ok = 1;
                try {
                    for (const [path, bytes] of await readAll(kind)) {
                        env.call(() => {
                            const [pathPointer, pathLength] = env.allocateString(path);
                            const target = env.exports.nt_persistent_file(pathPointer, env.pointer(pathLength), env.pointer(bytes.length));
                            if (env.toNumber(target) && bytes.length) {
                                new Uint8Array(env.memory.buffer, env.toNumber(target), bytes.length).set(bytes);
                            }
                            env.free(pathPointer, pathLength);
                        });
                    }
                } catch {
                    ok = 0;
                }
                env.call(() => env.exports.nt_persistent_done(operation, ok, kind));
            });
        },
        persistentSave(operation, entriesPointer, count) {
            // Copy everything now: the module may change its files as soon as this returns.
            const n = env.toNumber(count);
            const words = env.is64
                ? Array.from(new BigUint64Array(env.memory.buffer, env.toNumber(entriesPointer), n * 4), Number)
                : Array.from(new Uint32Array(env.memory.buffer, env.toNumber(entriesPointer), n * 4));
            const files = [];
            for (let i = 0; i < n; ++i) {
                const [pathPointer, pathLength, dataPointer, size] = words.slice(i * 4, i * 4 + 4);
                files.push([env.string(pathPointer, pathLength), size ? env.bytes(dataPointer, size).slice() : new Uint8Array(0)]);
            }
            queue = queue.then(async () => {
                const kind = await detect();
                let ok = 1;
                try {
                    await writeAll(kind, files);
                } catch {
                    ok = 0;
                }
                env.call(() => env.exports.nt_persistent_done(operation, ok, kind));
            });
        },
    };
});

// ---- 40-window.js ----
// Windows as canvases: sizing with devicePixelRatio, keyboard, pointer, wheel and touch input,
// Pointer Lock, the Fullscreen API, page visibility, IME text input, clipboard and gamepads.
nothonicsFeatures.push((env) => {
    if (typeof document === 'undefined') return {}; // workers have no DOM

    // KeyboardEvent.code for each nt::platform::Key, in enum order (index = Key value).
    const KEY_CODES = [''];
    for (let c = 65; c <= 90; ++c) KEY_CODES.push(`Key${String.fromCharCode(c)}`);
    for (let d = 0; d <= 9; ++d) KEY_CODES.push(`Digit${d}`);
    KEY_CODES.push('Space', 'Enter', 'Escape', 'Tab', 'Backspace', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
        'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight');
    for (let f = 1; f <= 12; ++f) KEY_CODES.push(`F${f}`);
    KEY_CODES.push('Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'CapsLock', 'ScrollLock', 'NumLock',
        'PrintScreen', 'Pause', 'ContextMenu', 'MetaLeft', 'MetaRight', 'Backquote', 'Minus', 'Equal', 'BracketLeft',
        'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash');
    for (let n = 0; n <= 9; ++n) KEY_CODES.push(`Numpad${n}`);
    KEY_CODES.push('NumpadDecimal', 'NumpadDivide', 'NumpadMultiply', 'NumpadSubtract', 'NumpadAdd', 'NumpadEnter');
    const KEY_OF_CODE = new Map(KEY_CODES.map((code, index) => [code, index]));

    // nt::platform::EventType values used by nt_web_signal.
    const EVENT = { FocusGained: 6, FocusLost: 7, CursorLockLost: 25, Hidden: 27, Shown: 28 };
    const CURSORS = ['default', 'text', 'pointer', 'crosshair', 'move', 'ew-resize', 'ns-resize', 'nwse-resize',
        'nesw-resize', 'not-allowed', 'wait'];
    const MOUSE_BUTTON = [0, 2, 1, 3, 4]; // DOM button -> MouseButton (Left, Middle, Right, Back, Forward)

    const canvases = new Map(); // handle -> state
    env.canvasElement = (handle) => canvases.get(handle)?.canvas ?? null; // for the WebGPU backend
    let nextHandle = 1;
    let clipboard = null; // last known clipboard text
    const exports = () => env.exports;

    const modifiers = (e) => (e.shiftKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0);
    const position = (state, e) => {
        const rect = state.canvas.getBoundingClientRect();
        const sx = rect.width ? state.canvas.width / rect.width : 1;
        const sy = rect.height ? state.canvas.height / rect.height : 1;
        return [(e.clientX - rect.left) * sx, (e.clientY - rect.top) * sy];
    };
    const syncSize = (state, entry) => {
        const dpr = globalThis.devicePixelRatio || 1;
        let width;
        let height;
        const box = entry?.devicePixelContentBoxSize?.[0];
        if (box) {
            width = box.inlineSize;
            height = box.blockSize;
        } else {
            const rect = state.canvas.getBoundingClientRect();
            width = Math.round(rect.width * dpr);
            height = Math.round(rect.height * dpr);
        }
        if (state.canvas.width !== width) state.canvas.width = width;
        if (state.canvas.height !== height) state.canvas.height = height;
        env.call(() => exports().nt_web_resize(state.handle, width, height, dpr));
    };
    // The mouse as it moves, without the system's acceleration, where the browser can give that: the same counts as on a
    // desktop. And browsers that work out the movement of a hidden pointer from where they put it back to now and then
    // report a jump of half a window that never happened; the counts of the device itself have no such jumps.
    const lockPointer = (canvas) => {
        const plain = () => canvas.requestPointerLock?.()?.catch?.(() => {});
        let asked;
        try {
            asked = canvas.requestPointerLock?.({ unadjustedMovement: true });
        } catch {
            return plain();
        }
        asked?.catch?.((error) => error?.name === 'NotSupportedError' && plain());
    };
    // Pointer Lock and fullscreen need a user gesture: requests wait for the next one if refused.
    const honourGesture = (state) => {
        if (state.wantLock && document.pointerLockElement !== state.canvas) lockPointer(state.canvas);
        if (state.wantFullscreen && document.fullscreenElement !== state.canvas) {
            state.canvas.requestFullscreen?.().then(() => (state.wantFullscreen = false)).catch(() => {});
        }
    };

    // --- Text input: a hidden textarea receives typing and IME composition ----------------------
    const textArea = document.createElement('textarea');
    Object.assign(textArea.style, {
        position: 'fixed', opacity: '0', pointerEvents: 'none', resize: 'none', border: '0', padding: '0',
        fontSize: '16px', left: '0', top: '0', width: '1px', height: '1px', zIndex: '-1',
    });
    textArea.setAttribute('autocomplete', 'off');
    textArea.setAttribute('autocapitalize', 'off');
    textArea.setAttribute('spellcheck', 'false');
    textArea.setAttribute('aria-hidden', 'true');
    let textHandle = 0;
    let composing = false;
    const sendText = (text) => {
        for (const character of text) {
            env.call(() => exports().nt_web_text(textHandle, character.codePointAt(0)));
        }
    };
    const sendComposition = (text) => {
        const encoded = nothonicsEncoder.encode(text);
        const caret = nothonicsEncoder.encode(text.slice(0, textArea.selectionStart ?? text.length)).length;
        env.call(() => {
            const [pointer, length] = env.allocate(encoded);
            exports().nt_web_composition(textHandle, pointer, env.pointer(length), Math.min(caret, length));
            env.free(pointer, length);
        });
    };
    textArea.addEventListener('compositionstart', () => (composing = true));
    textArea.addEventListener('compositionupdate', (e) => sendComposition(e.data ?? ''));
    textArea.addEventListener('compositionend', (e) => {
        composing = false;
        sendComposition('');
        sendText(e.data ?? '');
        textArea.value = '';
    });
    textArea.addEventListener('input', (e) => {
        if (composing || e.isComposing) return;
        if (e.inputType?.startsWith('insert') && e.data) sendText(e.data);
        else if (e.inputType === 'insertFromPaste' || (!e.inputType && textArea.value)) sendText(textArea.value);
        textArea.value = '';
    });

    // --- Keyboard and pointer listeners ---------------------------------------------------------
    const keyHandler = (state, down) => (e) => {
        const key = KEY_OF_CODE.get(e.code) ?? 0;
        if (down) honourGesture(state);
        if (key) {
            if (down) state.keysDown.add(key);
            else state.keysDown.delete(key);
            env.call(() => exports().nt_web_key(state.handle, down ? 1 : 0, key, e.repeat ? 1 : 0, modifiers(e)));
        }
        const browserShortcut = e.ctrlKey || e.metaKey || ['F5', 'F11', 'F12'].includes(e.code);
        if (e.target !== textArea && !browserShortcut) e.preventDefault(); // no scrolling on Space or arrows
    };
    const releaseKeys = (state) => {
        for (const key of state.keysDown) env.call(() => exports().nt_web_key(state.handle, 0, key, 0, 0));
        state.keysDown.clear();
    };

    const attach = (state) => {
        const { canvas, handle } = state;
        const on = (target, type, listener, options) => {
            target.addEventListener(type, listener, options);
            state.listeners.push(() => target.removeEventListener(type, listener, options));
        };
        on(canvas, 'keydown', keyHandler(state, true));
        on(canvas, 'keyup', keyHandler(state, false));
        on(textArea, 'keydown', (e) => textHandle === handle && keyHandler(state, true)(e));
        on(textArea, 'keyup', (e) => textHandle === handle && keyHandler(state, false)(e));
        on(canvas, 'focus', () => env.call(() => exports().nt_web_signal(handle, EVENT.FocusGained)));
        on(canvas, 'blur', () => {
            if (textHandle === handle && document.activeElement === textArea) return; // focus went to text input
            releaseKeys(state);
            env.call(() => exports().nt_web_signal(handle, EVENT.FocusLost));
        });
        on(canvas, 'contextmenu', (e) => e.preventDefault());
        on(canvas, 'pointerdown', (e) => {
            if (textHandle !== handle) canvas.focus({ preventScroll: true });
            honourGesture(state);
            try {
                canvas.setPointerCapture?.(e.pointerId); // keep receiving moves outside the canvas
            } catch {} // not an active pointer (synthetic events)
            const [x, y] = position(state, e);
            if (e.pointerType === 'mouse' || e.isPrimary) {
                env.call(() => exports().nt_web_mouse(handle, 1, MOUSE_BUTTON[e.button] ?? 0, x, y, modifiers(e)));
            }
            if (e.pointerType !== 'mouse') {
                env.call(() => exports().nt_web_touch(handle, 0, e.pointerId, x, y, e.pressure || 1));
            }
            e.preventDefault();
        });
        on(canvas, 'pointermove', (e) => {
            const [x, y] = position(state, e);
            if (e.pointerType === 'mouse' || e.isPrimary) {
                env.call(() => exports().nt_web_mouse(handle, 0, 0, x, y, modifiers(e)));
            }
            // While the game wants the mouse and the browser has not given it yet, the pointer is free and to be seen:
            // what it does then is no movement of a held mouse. Nor is the first report after it was given, which in
            // some browsers still counts from where the pointer was before.
            const free = state.wantLock && !state.locked;
            if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && !free && !state.skipMotion) {
                env.call(() => exports().nt_web_motion(handle, e.movementX, e.movementY, e.timeStamp));
            }
            if (!free) state.skipMotion = false;
            if (e.pointerType !== 'mouse' && e.buttons) {
                env.call(() => exports().nt_web_touch(handle, 1, e.pointerId, x, y, e.pressure || 1));
            }
        });
        const pointerEnd = (cancel) => (e) => {
            const [x, y] = position(state, e);
            if (e.pointerType === 'mouse' || e.isPrimary) {
                env.call(() => exports().nt_web_mouse(handle, 2, MOUSE_BUTTON[e.button] ?? 0, x, y, modifiers(e)));
            }
            if (e.pointerType !== 'mouse') {
                env.call(() => exports().nt_web_touch(handle, cancel ? 3 : 2, e.pointerId, x, y, e.pressure || 1));
            }
        };
        on(canvas, 'pointerup', pointerEnd(false));
        on(canvas, 'pointercancel', pointerEnd(true));
        on(canvas, 'pointerenter', (e) => e.pointerType === 'mouse' && env.call(() => exports().nt_web_mouse(handle, 3, 0, 0, 0, 0)));
        on(canvas, 'pointerleave', (e) => e.pointerType === 'mouse' && env.call(() => exports().nt_web_mouse(handle, 4, 0, 0, 0, 0)));
        on(canvas, 'wheel', (e) => {
            const scale = e.deltaMode === 1 ? 1 / 3 : e.deltaMode === 2 ? 1 : 1 / 100; // lines, pages, pixels -> notches
            env.call(() => exports().nt_web_wheel(handle, -e.deltaY * scale, e.deltaX * scale));
            e.preventDefault();
        }, { passive: false });
        on(canvas, 'dragover', (e) => e.preventDefault()); // allows dropping
        on(canvas, 'drop', (e) => {
            e.preventDefault();
            const [x, y] = position(state, e);
            env.importFiles('dropped', [...(e.dataTransfer?.files ?? [])]).then((paths) => env.call(() => {
                const [pointer, length] = env.allocateString(paths.join('\n'));
                exports().nt_web_drop(handle, x, y, pointer, env.pointer(length));
                env.free(pointer, length);
            }));
        });
        on(document, 'pointerlockchange', () => {
            const locked = document.pointerLockElement === canvas;
            if (!locked && state.locked && state.wantLock) {
                state.wantLock = false;
                env.call(() => exports().nt_web_signal(handle, EVENT.CursorLockLost));
            }
            if (locked && !state.locked) state.skipMotion = true;
            state.locked = locked;
        });
        on(document, 'fullscreenchange', () => {
            const fullscreen = document.fullscreenElement === canvas;
            if (fullscreen !== state.fullscreen) {
                state.fullscreen = fullscreen;
                env.call(() => exports().nt_web_fullscreen(handle, fullscreen ? 1 : 0));
            }
        });
        if (typeof ResizeObserver === 'function') {
            const observer = new ResizeObserver((entries) => syncSize(state, entries[entries.length - 1]));
            try {
                observer.observe(canvas, { box: 'device-pixel-content-box' });
            } catch {
                observer.observe(canvas);
            }
            state.listeners.push(() => observer.disconnect());
        }
    };

    document.addEventListener('visibilitychange', () => {
        const type = document.visibilityState === 'hidden' ? EVENT.Hidden : EVENT.Shown;
        for (const handle of canvases.keys()) env.call(() => exports().nt_web_signal(handle, type));
    });
    document.addEventListener('paste', (e) => {
        const text = e.clipboardData?.getData('text/plain');
        if (text) clipboard = text;
    });
    document.addEventListener('copy', () => {
        const selection = globalThis.getSelection?.()?.toString();
        if (selection) clipboard = selection;
    });

    const bound = (canvas) => [...canvases.values()].some((s) => s.canvas === canvas);

    // --- Gamepads -------------------------------------------------------------------------------
    const BUTTON_BITS = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 8: 6, 9: 7, 10: 8, 11: 9, 12: 10, 13: 11, 14: 12, 15: 13, 16: 14 };

    return {
        canvasCreate(idPointer, idLength, width, height, visible) {
            const id = env.toNumber(idLength) ? env.string(idPointer, idLength) : null;
            let canvas = id ? document.getElementById(id) : null;
            if (!canvas && !id && env.options.canvas) {
                canvas = typeof env.options.canvas === 'string' ? document.querySelector(env.options.canvas) : env.options.canvas;
            }
            if (!canvas && !id) {
                canvas = [...document.querySelectorAll('canvas')].find((c) => !bound(c)) ?? null;
            }
            let created = false;
            if (!canvas) {
                if (id) return 0; // asked for a specific canvas that does not exist
                canvas = document.createElement('canvas');
                canvas.style.width = `${width}px`;
                canvas.style.height = `${height}px`;
                canvas.style.display = 'block';
                document.body.appendChild(canvas);
                created = true;
            }
            if (!(canvas instanceof HTMLCanvasElement) || bound(canvas)) return 0;
            if (canvas.tabIndex < 0) canvas.tabIndex = 0; // focusable, for keyboard events
            canvas.style.outline = 'none';
            canvas.style.touchAction = 'none';
            if (!textArea.isConnected) document.body.appendChild(textArea);
            const handle = nextHandle++;
            const state = { handle, canvas, created, keysDown: new Set(), listeners: [], wantLock: false, locked: false,
                skipMotion: false, wantFullscreen: false, fullscreen: false, visible: visible !== 0 };
            canvases.set(handle, state);
            if (!state.visible) canvas.style.display = 'none';
            attach(state);
            // Report the initial size once the module has registered the window.
            queueMicrotask(() => canvases.has(handle) && syncSize(state));
            return handle;
        },
        canvasDestroy(handle) {
            const state = canvases.get(handle);
            if (!state) return;
            for (const remove of state.listeners) remove();
            if (textHandle === handle) textHandle = 0;
            if (document.pointerLockElement === state.canvas) document.exitPointerLock?.();
            if (state.created) state.canvas.remove();
            canvases.delete(handle);
        },
        canvasSetTitle(handle, pointer, length) {
            document.title = env.string(pointer, length);
        },
        setPageIcon(pointer, width, height) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const pixels = new Uint8ClampedArray(env.bytes(pointer, width * height * 4)); // a copy
            canvas.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0);
            const link = document.querySelector('link[rel~="icon"]') ?? document.head.appendChild(document.createElement('link'));
            link.rel = 'icon';
            link.href = canvas.toDataURL('image/png');
        },
        canvasSetVisible(handle, visible) {
            const state = canvases.get(handle);
            if (!state) return;
            state.visible = visible !== 0;
            state.canvas.style.display = state.visible ? 'block' : 'none';
            env.call(() => exports().nt_web_signal(handle, state.visible ? EVENT.Shown : EVENT.Hidden));
            if (state.visible) queueMicrotask(() => syncSize(state));
        },
        canvasSetSize(handle, width, height) {
            const state = canvases.get(handle);
            if (!state) return;
            const dpr = globalThis.devicePixelRatio || 1;
            state.canvas.style.width = `${width / dpr}px`;
            state.canvas.style.height = `${height / dpr}px`;
            queueMicrotask(() => syncSize(state));
        },
        canvasFocus(handle) {
            canvases.get(handle)?.canvas.focus({ preventScroll: true });
        },
        canvasSetCursor(handle, shape, mode) {
            const state = canvases.get(handle);
            if (!state) return;
            // Pointer Lock hides the cursor by itself. Until the browser grants it, and after Esc, the cursor has to show.
            state.canvas.style.cursor = mode === 1 ? 'none' : CURSORS[shape] ?? 'default';
            const lock = mode === 2;
            state.wantLock = lock;
            if (lock) honourGesture(state);
            else if (document.pointerLockElement === state.canvas) document.exitPointerLock?.();
        },
        canvasSetFullscreen(handle, fullscreen) {
            const state = canvases.get(handle);
            if (!state) return;
            state.wantFullscreen = fullscreen !== 0;
            if (state.wantFullscreen) honourGesture(state);
            else if (document.fullscreenElement === state.canvas) document.exitFullscreen?.().catch(() => {});
        },
        textInput(handle, enable, x, y, width, height) {
            const state = canvases.get(handle);
            if (!state) return;
            if (enable) {
                const dpr = globalThis.devicePixelRatio || 1;
                const rect = state.canvas.getBoundingClientRect();
                Object.assign(textArea.style, {
                    left: `${rect.left + x / dpr}px`, top: `${rect.top + y / dpr}px`,
                    width: `${Math.max(1, width / dpr)}px`, height: `${Math.max(1, height / dpr)}px`,
                });
                textHandle = handle;
                if (document.activeElement !== textArea) textArea.focus({ preventScroll: true });
            } else if (textHandle === handle) {
                textHandle = 0;
                composing = false;
                textArea.value = '';
                if (document.activeElement === textArea) state.canvas.focus({ preventScroll: true });
            }
        },
        clipboardWrite(pointer, length) {
            clipboard = env.string(pointer, length);
            navigator.clipboard?.writeText(clipboard).catch(() => {});
        },
        clipboardRead(pointer, capacity) {
            if (clipboard === null) return env.is64 ? 0xFFFFFFFFFFFFFFFFn : 0xFFFFFFFF;
            return env.pointer(env.writeString(clipboard, pointer, capacity));
        },
        gamepadsPoll(valuesPointer, namesPointer, nameCapacity) {
            const pads = navigator.getGamepads?.() ?? [];
            const values = new Float32Array(env.memory.buffer, env.toNumber(valuesPointer), 4 * 8);
            values.fill(0);
            for (let i = 0; i < 4; ++i) {
                const pad = pads[i];
                if (!pad || !pad.connected) continue;
                let buttons = 0;
                pad.buttons.forEach((button, index) => {
                    if (button.pressed && BUTTON_BITS[index] !== undefined) buttons |= 1 << BUTTON_BITS[index];
                });
                const axis = (index, invert) => (pad.axes[index] ?? 0) * (invert ? -1 : 1);
                values.set([1, buttons, axis(0), axis(1, true), axis(2), axis(3, true),
                    pad.buttons[6]?.value ?? 0, pad.buttons[7]?.value ?? 0], i * 8);
                env.writeString(pad.id, env.toNumber(namesPointer) + i * nameCapacity, nameCapacity);
            }
        },
        gamepadRumble(index, low, high) {
            const actuator = navigator.getGamepads?.()?.[index]?.vibrationActuator;
            if (!actuator) return 0;
            if (low <= 0 && high <= 0) actuator.reset?.();
            else actuator.playEffect?.('dual-rumble', { duration: 5000, strongMagnitude: low, weakMagnitude: high })?.catch?.(() => {});
            return 1;
        },

        // Test support: dispatches synthetic DOM events so tests exercise the real listeners.
        // kind: 1 keydown, 2 keyup (a = Key), 3 pointermove, 4 pointerdown, 5 pointerup (a, b = CSS
        // position), 6 wheel (a = deltaY pixels), 7 typed text (a = code point), 8 IME update,
        // 9 IME commit, 10 touch down (a, b), 11 blur, 12 drop of two files (a, b), 13 the next file dialog finds one.
        testEvent(handle, kind, a, b) {
            const state = canvases.get(handle);
            if (!state) return;
            const canvas = state.canvas;
            const rect = canvas.getBoundingClientRect();
            const pointer = (type, extra = {}) => new PointerEvent(type, { bubbles: true, clientX: rect.left + a,
                clientY: rect.top + b, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, ...extra });
            switch (kind) {
            case 1: canvas.dispatchEvent(new KeyboardEvent('keydown', { code: KEY_CODES[a], bubbles: true })); break;
            case 2: canvas.dispatchEvent(new KeyboardEvent('keyup', { code: KEY_CODES[a], bubbles: true })); break;
            case 3: canvas.dispatchEvent(pointer('pointermove', { movementX: 3, movementY: -2 })); break;
            case 4: canvas.dispatchEvent(pointer('pointerdown', { button: 2, buttons: 2 })); break;
            case 5: canvas.dispatchEvent(pointer('pointerup', { button: 2 })); break;
            case 6: canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: a, deltaMode: 0, bubbles: true, cancelable: true })); break;
            case 7: textArea.dispatchEvent(new InputEvent('input', { data: String.fromCodePoint(a), inputType: 'insertText' })); break;
            case 8: textArea.dispatchEvent(new CompositionEvent('compositionupdate', { data: 'にほ' })); break;
            case 9: textArea.dispatchEvent(new CompositionEvent('compositionend', { data: '日本' })); break;
            case 10: canvas.dispatchEvent(pointer('pointerdown', { pointerType: 'touch', pointerId: 7, isPrimary: false })); break;
            case 11: canvas.dispatchEvent(new FocusEvent('blur')); break;
            case 12: {
                const data = new DataTransfer();
                data.items.add(new File(['hello'], 'a.txt'));
                data.items.add(new File([new Uint8Array(3000).fill(7)], 'b.bin'));
                canvas.dispatchEvent(new DragEvent('drop', { bubbles: true, clientX: rect.left + a, clientY: rect.top + b, dataTransfer: data }));
                break;
            }
            case 13: env.testFiles = [new File(['chosen'], 'picked.txt')]; break;
            default: break;
            }
        },
    };
});

// ---- 45-host.js ----
// The rest of the desktop as far as a page has it: files that the user chooses or drops, downloads, the screen and
// the user's language.
nothonicsFeatures.push((env) => {
    if (typeof document === 'undefined') return {};

    // Copies File objects into the module's memory; returns their paths there.
    let delivery = 0;
    env.importFiles = async (folder, files) => {
        const id = ++delivery;
        const paths = [];
        for (const file of files) {
            let bytes;
            try {
                bytes = new Uint8Array(await file.arrayBuffer());
            } catch {
                continue; // a folder, or gone in the meantime
            }
            const path = `/${folder}/${id}/${file.webkitRelativePath || file.name}`;
            env.call(() => {
                const [pointer, length] = env.allocateString(path);
                const target = env.exports.nt_web_file(pointer, env.pointer(length), env.pointer(bytes.length));
                env.free(pointer, length);
                if (!env.toNumber(target) && bytes.length) return;
                if (bytes.length) new Uint8Array(env.memory.buffer, env.toNumber(target), bytes.length).set(bytes);
                paths.push(path);
            });
        }
        return paths;
    };
    env.testFiles = null; // set by tests: what the next dialog returns

    const KIND = { OpenMany: 1, Folder: 3 };
    return {
        openUrl(pointer, length) {
            return window.open(env.string(pointer, length), '_blank', 'noopener') === null ? 0 : 1;
        },
        fileDialog(dialog, kind, acceptPointer, acceptLength) {
            const done = async (files) => {
                const paths = await env.importFiles('opened', files);
                env.call(() => {
                    const [pointer, length] = env.allocateString(paths.join('\n'));
                    env.exports.nt_web_dialog_done(dialog, pointer, env.pointer(length));
                    env.free(pointer, length);
                });
            };
            if (env.testFiles) {
                done(env.testFiles);
                env.testFiles = null;
                return;
            }
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = env.string(acceptPointer, acceptLength);
            input.multiple = kind === KIND.OpenMany;
            input.webkitdirectory = kind === KIND.Folder;
            input.addEventListener('change', () => done([...input.files]));
            input.addEventListener('cancel', () => done([]));
            input.click();
        },
        downloadFile(namePointer, nameLength, data, size) {
            const url = URL.createObjectURL(new Blob([env.bytes(data, size).slice()]));
            const link = document.createElement('a');
            link.href = url;
            link.download = env.string(namePointer, nameLength);
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        },
        screenInfo(pointer) {
            const s = globalThis.screen ?? {};
            new Float32Array(env.memory.buffer, env.toNumber(pointer), 5).set(
                [s.width ?? 0, s.height ?? 0, s.availWidth ?? 0, s.availHeight ?? 0, globalThis.devicePixelRatio || 1]);
        },
        localeInfo(pointer, capacity, valuesPointer) {
            const tags = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
            const values = [1, 1, 1, 46];
            try {
                const locale = new Intl.Locale(tags[0]);
                const region = locale.region ?? locale.maximize().region;
                values[0] = ['US', 'LR', 'MM'].includes(region) ? 0 : 1;
                const cycle = new Intl.DateTimeFormat(tags[0], { hour: 'numeric' }).resolvedOptions().hourCycle;
                values[1] = cycle === 'h11' || cycle === 'h12' ? 0 : 1;
                const week = locale.getWeekInfo?.() ?? locale.weekInfo;
                if (week) values[2] = week.firstDay % 7; // Intl: 1 Monday .. 7 Sunday
                const decimal = new Intl.NumberFormat(tags[0]).formatToParts(1.5).find((part) => part.type === 'decimal');
                if (decimal && decimal.value.charCodeAt(0) < 128) values[3] = decimal.value.charCodeAt(0);
            } catch {}
            new Int32Array(env.memory.buffer, env.toNumber(valuesPointer), 4).set(values);
            return env.pointer(env.writeString(tags.join(','), pointer, capacity));
        },
    };
});

// Texts between the page and the program: HostMessages.h, module.post and LoadOptions.onMessage. Also without a page.
nothonicsFeatures.push((env) => ({
    hostMessage(pointer, length) {
        const text = env.string(pointer, length);
        // Not from inside the module's own call, so that the page may post an answer at once
        queueMicrotask(() => env.options.onMessage?.(text));
    },
}));

// ---- 50-audio.js ----
// Audio output: an AudioWorklet plays blocks the module renders on the main thread. Browsers keep
// an AudioContext suspended until the user interacts with the page; it resumes on the first
// pointer or key press.
nothonicsFeatures.push((env) => {
    if (typeof AudioContext === 'undefined') {
        return { audioOpen: () => 0, audioClose() {}, audioFramesNeeded: () => 0, audioSubmit() {}, audioDevices: () => env.pointer(0),
            audioInputOpen: () => 0, audioInputClose() {}, audioInputState: () => 2, audioInputRead: () => 0 };
    }

    const PROCESSOR = `
class NothonicsOutput extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.channels = options.processorOptions.channels;
        this.queue = [];
        this.offset = 0;
        this.played = 0;
        this.port.onmessage = (e) => this.queue.push(e.data);
    }
    process(inputs, outputs) {
        const out = outputs[0];
        const frames = out[0].length;
        let written = 0;
        while (written < frames && this.queue.length) {
            const chunk = this.queue[0];
            const count = Math.min(chunk.length / this.channels - this.offset, frames - written);
            for (let c = 0; c < out.length; ++c) {
                const source = Math.min(c, this.channels - 1);
                const target = out[c];
                for (let f = 0; f < count; ++f) target[written + f] = chunk[(this.offset + f) * this.channels + source];
            }
            written += count;
            this.offset += count;
            if (this.offset * this.channels >= chunk.length) {
                this.queue.shift();
                this.offset = 0;
            }
        }
        for (let c = 0; c < out.length; ++c) out[c].fill(0, written); // underrun: silence
        this.played += frames;
        if (this.played % 1024 < frames) this.port.postMessage(this.played);
        return true;
    }
}
registerProcessor('nothonics-output', NothonicsOutput);
class NothonicsInput extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.channels = options.processorOptions.channels;
    }
    process(inputs) {
        const input = inputs[0];
        if (input.length) {
            const frames = input[0].length;
            const chunk = new Float32Array(frames * this.channels);
            for (let c = 0; c < this.channels; ++c) {
                const source = input[Math.min(c, input.length - 1)];
                for (let f = 0; f < frames; ++f) chunk[f * this.channels + c] = source[f];
            }
            this.port.postMessage(chunk, [chunk.buffer]);
        }
        return true;
    }
}
registerProcessor('nothonics-input', NothonicsInput);
`;
    const streams = new Map();
    let nextHandle = 1;
    let moduleUrl = null;

    const inputs = new Map(); // handle -> { context, media, chunks, offset, state }

    // Pages loaded from file:// may not load blob: worklets; a data: URL works there.
    const addProcessors = (context) => {
        moduleUrl ??= URL.createObjectURL(new Blob([PROCESSOR], { type: 'text/javascript' }));
        return context.audioWorklet.addModule(moduleUrl)
            .catch(() => context.audioWorklet.addModule(`data:text/javascript,${encodeURIComponent(PROCESSOR)}`));
    };

    // The browser lists devices asynchronously: the last answer counts.
    let devices = null;
    const listDevices = () => navigator.mediaDevices?.enumerateDevices?.().then((list) => (devices = list)).catch(() => {});
    navigator.mediaDevices?.addEventListener?.('devicechange', listDevices);

    // Resume suspended contexts on the first user gesture.
    const resumeAll = () => {
        for (const stream of [...streams.values(), ...inputs.values()]) {
            if (stream.context.state === 'suspended') stream.context.resume().catch(() => {});
        }
    };
    if (typeof document !== 'undefined') {
        for (const type of ['pointerdown', 'keydown', 'touchend']) {
            document.addEventListener(type, resumeAll, { capture: true });
        }
    }

    return {
        audioOpen(sampleRate, channels, latencyFrames, ratePointer, devicePointer, deviceLength) {
            let context;
            try {
                context = new AudioContext({ latencyHint: 'interactive', sampleRate: sampleRate || undefined });
            } catch {
                try {
                    context = new AudioContext({ latencyHint: 'interactive' }); // rate not supported: use the default
                } catch {
                    return 0;
                }
            }
            new Uint32Array(env.memory.buffer, env.toNumber(ratePointer), 1)[0] = context.sampleRate;
            const handle = nextHandle++;
            const stream = {
                context, channels, node: null, submitted: 0, played: 0,
                target: latencyFrames || Math.round(context.sampleRate / 10), // ~100 ms ahead
            };
            streams.set(handle, stream);
            const device = env.toNumber(deviceLength) ? env.string(devicePointer, deviceLength) : '';
            if (device) context.setSinkId?.(device)?.catch(() => {}); // gone: the default one plays
            addProcessors(context).then(() => {
                if (!streams.has(handle)) return;
                stream.node = new AudioWorkletNode(context, 'nothonics-output', {
                    numberOfInputs: 0, outputChannelCount: [channels], processorOptions: { channels },
                });
                stream.node.port.onmessage = (e) => (stream.played = e.data);
                stream.node.connect(context.destination);
                if (context.state === 'suspended') context.resume().catch(() => {});
            }).catch((error) => console.warn(`Nothonics: audio worklet failed: ${error}`));
            return handle;
        },
        audioClose(handle) {
            const stream = streams.get(handle);
            if (!stream) return;
            stream.node?.disconnect();
            stream.context.close().catch(() => {});
            streams.delete(handle);
        },
        audioFramesNeeded(handle) {
            const stream = streams.get(handle);
            if (!stream || !stream.node || stream.context.state !== 'running') return 0;
            const queued = stream.submitted - stream.played;
            return Math.max(0, stream.target - queued);
        },
        audioSubmit(handle, pointer, frames) {
            const stream = streams.get(handle);
            if (!stream || !stream.node) return;
            const samples = new Float32Array(env.memory.buffer, env.toNumber(pointer), frames * stream.channels).slice();
            stream.node.port.postMessage(samples, [samples.buffer]);
            stream.submitted += frames;
        },
        audioDevices(input, pointer, capacity) {
            if (!devices) listDevices();
            const kind = input ? 'audioinput' : 'audiooutput';
            const clean = (text) => text.replace(/[\t\n]/g, ' ');
            const lines = (devices ?? []).filter((d) => d.kind === kind && d.deviceId)
                .map((d) => `${clean(d.deviceId)}\t${clean(d.label)}\t${d.deviceId === 'default' ? 1 : 0}`);
            return env.pointer(env.writeString(lines.join('\n'), pointer, capacity));
        },
        audioInputOpen(sampleRate, channels, ratePointer, devicePointer, deviceLength) {
            if (!navigator.mediaDevices?.getUserMedia) return 0;
            let context;
            try {
                context = new AudioContext({ sampleRate: sampleRate || undefined });
            } catch {
                return 0;
            }
            new Uint32Array(env.memory.buffer, env.toNumber(ratePointer), 1)[0] = context.sampleRate;
            const handle = nextHandle++;
            const input = { context, media: null, chunks: [], offset: 0, state: 0 };
            inputs.set(handle, input);
            const device = env.toNumber(deviceLength) ? env.string(devicePointer, deviceLength) : '';
            const audio = { channelCount: channels, ...(device && { deviceId: device }) };
            Promise.all([navigator.mediaDevices.getUserMedia({ audio }), addProcessors(context)]).then(([media]) => {
                if (!inputs.has(handle)) { // closed in the meantime
                    for (const track of media.getTracks()) track.stop();
                    return;
                }
                input.media = media;
                const node = new AudioWorkletNode(context, 'nothonics-input', { numberOfOutputs: 0, processorOptions: { channels } });
                node.port.onmessage = (e) => {
                    input.chunks.push(e.data);
                    if (input.chunks.length > 1000) input.chunks.shift(); // nobody listens
                };
                context.createMediaStreamSource(media).connect(node);
                context.resume().catch(() => {});
                input.channels = channels;
                input.state = 1;
                listDevices(); // now with names
            }).catch(() => (input.state = 2));
            return handle;
        },
        audioInputClose(handle) {
            const input = inputs.get(handle);
            if (!input) return;
            for (const track of input.media?.getTracks() ?? []) track.stop();
            input.context.close().catch(() => {});
            inputs.delete(handle);
        },
        audioInputState: (handle) => inputs.get(handle)?.state ?? 2,
        audioInputRead(handle, pointer, frames) {
            const input = inputs.get(handle);
            if (!input || !input.chunks.length) return 0;
            const chunk = input.chunks[0];
            const count = Math.min(frames * input.channels, chunk.length - input.offset);
            new Float32Array(env.memory.buffer, env.toNumber(pointer), count).set(chunk.subarray(input.offset, input.offset + count));
            input.offset += count;
            if (input.offset === chunk.length) {
                input.chunks.shift();
                input.offset = 0;
            }
            return count / input.channels;
        },
    };
});

// ---- 55-network.js ----
// WebSockets, and links for packets that may be lost. Each belongs to an object of the module until that closes it.
nothonicsFeatures.push((env) => {
    const CONNECTING = 1, OPEN = 2, CLOSED = 0, FAILED = 3;
    const sockets = new Map();
    env.shutdownHooks.push(() => {
        for (const socket of sockets.values()) socket.close();
        sockets.clear();
    });
    // Where to say what happens to one of them
    const reporter = (token, key, socket) => {
        const mine = (action) => {
            if (sockets.get(key) === socket) env.call(action);
        };
        return {
            state: (state) => mine(() => env.exports.nt_socket_state(token, state)),
            message: (bytes) => mine(() => {
                const pointer = env.toNumber(env.exports.nt_socket_message(token, env.pointer(bytes.length)));
                if (bytes.length && pointer) new Uint8Array(env.memory.buffer, pointer, bytes.length).set(bytes);
            }),
            end(state) {
                this.state(state);
                if (sockets.get(key) === socket) sockets.delete(key);
            },
        };
    };
    // These two look like a WebSocket to socketSend and socketClose.
    const openTransport = (url, socket, report) => {
        const [address, hash] = url.split('#');
        const options = { congestionControl: 'low-latency', requireUnreliable: true };
        if (hash) options.serverCertificateHashes = [{ algorithm: 'sha-256', value: Uint8Array.from(hash.match(/../g) ?? [], (digits) => parseInt(digits, 16)) }];
        const transport = new WebTransport(address, options);
        let writer;
        socket.close = () => transport.close();
        socket.send = (bytes) => void writer.write(bytes).catch(() => {});
        transport.ready.then(async () => {
            writer = (transport.datagrams.createWritable?.() ?? transport.datagrams.writable).getWriter();
            socket.readyState = WebSocket.OPEN;
            report.state(OPEN);
            for (const reader = transport.datagrams.readable.getReader(); ;) {
                const { value, done } = await reader.read();
                if (done) break;
                report.message(value);
            }
        }).catch(() => {});
        transport.closed.then(() => report.end(CLOSED), () => report.end(socket.readyState === WebSocket.OPEN ? CLOSED : FAILED));
    };
    const openPeer = (url, socket, report) => {
        const signal = new WebSocket(url);
        const peer = new RTCPeerConnection();
        const channel = peer.createDataChannel('nothonics', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
        channel.binaryType = 'arraybuffer';
        const end = () => {
            const opened = socket.readyState === WebSocket.OPEN;
            socket.readyState = WebSocket.CLOSED;
            signal.close();
            peer.close();
            report.end(opened ? CLOSED : FAILED);
        };
        socket.close = end;
        socket.send = (bytes) => channel.send(bytes);
        signal.onopen = () => peer.setLocalDescription().then(() => signal.send(peer.localDescription.sdp)).catch(end);
        signal.onmessage = ({ data }) => {
            const sdp = typeof data === 'string' ? data : new TextDecoder().decode(data);
            peer.setRemoteDescription({ type: 'answer', sdp }).catch(end);
        };
        signal.binaryType = 'arraybuffer';
        signal.onerror = signal.onclose = () => {
            if (!peer.remoteDescription) end(); // it is not needed after the answer
        };
        channel.onopen = () => {
            socket.readyState = WebSocket.OPEN;
            signal.close();
            report.state(OPEN);
        };
        channel.onmessage = ({ data }) => report.message(new Uint8Array(data));
        channel.onclose = end;
        peer.onconnectionstatechange = () => {
            if (peer.connectionState === 'failed' || peer.connectionState === 'closed') end();
        };
    };
    return {
        linkSupported(kind) {
            return (kind === 0 ? typeof WebTransport : typeof RTCPeerConnection) === 'function' ? 1 : 0;
        },
        linkOpen(token, kind, urlPointer, urlLength) {
            const key = env.toNumber(token);
            const socket = { readyState: WebSocket.CONNECTING, bufferedAmount: 0, close() {}, send() {} };
            sockets.set(key, socket);
            try {
                (kind === 0 ? openTransport : openPeer)(env.string(urlPointer, urlLength), socket, reporter(token, key, socket));
            } catch {
                sockets.delete(key);
                return FAILED;
            }
            return CONNECTING;
        },
        socketOpen(token, urlPointer, urlLength, protocolPointer, protocolLength) {
            const key = env.toNumber(token);
            const protocol = env.string(protocolPointer, protocolLength);
            let socket;
            try {
                socket = protocol ? new WebSocket(env.string(urlPointer, urlLength), protocol) : new WebSocket(env.string(urlPointer, urlLength));
            } catch {
                return FAILED;
            }
            socket.binaryType = 'arraybuffer';
            sockets.set(key, socket);
            const mine = (action) => {
                if (sockets.get(key) === socket) env.call(action);
            };
            let opened = false;
            socket.onopen = () => {
                opened = true;
                mine(() => env.exports.nt_socket_state(token, OPEN));
            };
            socket.onmessage = ({ data }) => mine(() => {
                const bytes = typeof data === 'string' ? nothonicsEncoder.encode(data) : new Uint8Array(data);
                const pointer = env.toNumber(env.exports.nt_socket_message(token, env.pointer(bytes.length)));
                if (bytes.length && pointer) new Uint8Array(env.memory.buffer, pointer, bytes.length).set(bytes);
            });
            socket.onclose = () => {
                mine(() => env.exports.nt_socket_state(token, opened ? CLOSED : FAILED));
                if (sockets.get(key) === socket) sockets.delete(key);
            };
            return CONNECTING;
        },
        socketSend(token, pointer, length) {
            const socket = sockets.get(env.toNumber(token));
            if (!socket || socket.readyState !== WebSocket.OPEN) return 0;
            const size = env.toNumber(length);
            socket.send(size ? env.bytes(pointer, size).slice() : new Uint8Array(0));
            return 1;
        },
        socketQueued(token) {
            return Math.min(sockets.get(env.toNumber(token))?.bufferedAmount ?? 0, 0x7fffffff);
        },
        socketClose(token) {
            const key = env.toNumber(token);
            const socket = sockets.get(key);
            sockets.delete(key);
            socket?.close();
        },
    };
});

// ---- 60-webgpu.js ----
// WebGPU backend of the RHI (Modules/RHI/Source/WebGPU). The C++ side owns no JavaScript
// objects: it refers to them by integer handles into `objects`. Descriptors and command lists
// arrive as streams of 32-bit words in wasm memory and are decoded here, so a whole command list
// costs one call across the boundary.
nothonicsFeatures.push((env) => {
    const gpu = {
        adapter: null,
        device: null,
        error: '',
        features: new Set(),
        lost: false,
        lostMessage: '',
        errors: 0,
        completed: 0,
        context: null,
        canvas: null,
        canvasFormat: 'bgra8unorm',
    };
    const objects = [null];
    const freeHandles = [];
    const put = (object) => {
        const handle = freeHandles.length ? freeHandles.pop() : objects.length;
        objects[handle] = object;
        return handle;
    };
    const get = (handle) => objects[handle] ?? null;
    const release = (handle) => {
        if (handle > 0 && objects[handle] !== undefined) {
            objects[handle] = null;
            freeHandles.push(handle);
        }
    };

    // Same order as nt::rhi::Format.
    const FORMATS = ['', 'r8unorm', 'r8snorm', 'r8uint', 'rg8unorm', 'rg8snorm', 'rgba8unorm', 'rgba8snorm', 'rgba8uint',
        'rgba8unorm-srgb', 'bgra8unorm', 'bgra8unorm-srgb', 'r16uint', 'r16unorm', 'r16float', 'rg16float', 'rg16unorm',
        'rgba16float', 'rgba16unorm', 'r32uint', 'r32sint', 'r32float', 'rg32uint', 'rg32float', '', 'rgba32uint',
        'rgba32float', 'rgb10a2unorm', 'rg11b10ufloat', 'rgb9e5ufloat', 'depth16unorm', 'depth24plus-stencil8',
        'depth32float', 'depth32float-stencil8', 'bc1-rgba-unorm', 'bc1-rgba-unorm-srgb', 'bc3-rgba-unorm',
        'bc3-rgba-unorm-srgb', 'bc4-r-unorm', 'bc5-rg-unorm', 'bc6h-rgb-ufloat', 'bc7-rgba-unorm', 'bc7-rgba-unorm-srgb',
        'etc2-rgb8unorm', 'etc2-rgb8unorm-srgb', 'etc2-rgba8unorm', 'etc2-rgba8unorm-srgb', 'eac-r11unorm', 'eac-rg11unorm',
        'astc-4x4-unorm', 'astc-4x4-unorm-srgb'];
    const VERTEX_FORMATS = { 4: 'unorm8x2', 6: 'unorm8x4', 7: 'snorm8x4', 8: 'uint8x4', 15: 'float16x2', 16: 'unorm16x2',
        17: 'float16x4', 18: 'unorm16x4', 19: 'uint32', 20: 'sint32', 21: 'float32', 22: 'uint32x2', 23: 'float32x2',
        24: 'float32x3', 25: 'uint32x4', 26: 'float32x4', 27: 'unorm10-10-10-2' };
    const VIEW_DIMENSIONS = ['2d', '2d-array', 'cube', 'cube-array', '3d'];
    const COMPARE = ['never', 'less', 'equal', 'less-equal', 'greater', 'not-equal', 'greater-equal', 'always'];
    const BLEND_FACTORS = ['zero', 'one', 'src', 'one-minus-src', 'dst', 'one-minus-dst', 'src-alpha', 'one-minus-src-alpha',
        'dst-alpha', 'one-minus-dst-alpha'];
    const BLEND_OPS = ['add', 'subtract', 'reverse-subtract', 'min', 'max'];
    const TOPOLOGY = ['triangle-list', 'triangle-strip', 'line-list', 'line-strip', 'point-list'];
    const ADDRESS = ['repeat', 'mirror-repeat', 'clamp-to-edge', 'clamp-to-edge']; // no border on WebGPU
    const SAMPLE_TYPES = ['float', 'unfilterable-float', 'depth', 'uint', 'sint'];
    const ACCESS = ['read-write', 'read-only', 'write-only'];
    const STAGE_BITS = { vertex: 1, fragment: 2, compute: 4 };

    // Optional features the engine uses when the adapter has them.
    const WANTED = ['timestamp-query', 'texture-compression-bc', 'texture-compression-etc2', 'texture-compression-astc',
        'float32-filterable', 'rg11b10ufloat-renderable', 'depth32float-stencil8', 'indirect-first-instance', 'shader-f16',
        'depth-clip-control', 'bgra8unorm-storage', 'texture-formats-tier1', 'texture-formats-tier2',
        'chromium-experimental-timestamp-query-inside-passes', 'clip-distances', 'dual-source-blending', 'subgroups'];
    // Limits raised to the adapter's maximum. Not maxStorageBuffersPerShaderStage: WebGPU promises 8, and what needs more
    // should fail on every computer, not only on the player's.
    const LIMITS = ['maxTextureDimension2D', 'maxTextureDimension3D', 'maxTextureArrayLayers', 'maxBindGroups',
        'maxSampledTexturesPerShaderStage', 'maxStorageTexturesPerShaderStage',
        'maxUniformBufferBindingSize', 'maxStorageBufferBindingSize', 'maxBufferSize', 'maxVertexBuffers',
        'maxVertexAttributes', 'maxColorAttachments', 'maxColorAttachmentBytesPerSample', 'maxComputeWorkgroupStorageSize',
        'maxComputeInvocationsPerWorkgroup', 'maxComputeWorkgroupSizeX', 'maxComputeWorkgroupSizeY',
        'maxComputeWorkgroupSizeZ', 'maxComputeWorkgroupsPerDimension', 'maxImmediateSize', 'maxInterStageShaderVariables'];

    const usesWebGpu = (module) => WebAssembly.Module.imports(module).some((entry) => entry.name.startsWith('gpu'));
    env.prepareHooks.push(async (module) => {
        if (!usesWebGpu(module)) return;
        if (!globalThis.navigator?.gpu) {
            gpu.error = 'WebGPU is not available in this browser';
            return;
        }
        try {
            gpu.adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
            if (!gpu.adapter) throw new Error('no WebGPU adapter');
            const requiredFeatures = WANTED.filter((f) => gpu.adapter.features.has(f));
            const requiredLimits = {};
            for (const name of LIMITS) {
                if (gpu.adapter.limits[name] !== undefined) requiredLimits[name] = gpu.adapter.limits[name];
            }
            gpu.device = await gpu.adapter.requestDevice({ requiredFeatures, requiredLimits });
            gpu.features = new Set(gpu.device.features);
            gpu.device.lost.then((info) => {
                gpu.lost = true;
                gpu.lostMessage = `${info.reason}: ${info.message}`;
            });
            gpu.device.onuncapturederror = (event) => {
                ++gpu.errors;
                console.error(`[WebGPU] ${event.error.message}`);
                env.options.onOutput?.(2, `[WebGPU] ${event.error.message}`);
            };
        } catch (error) {
            gpu.error = String(error);
        }
    });

    // --- Stream decoding ---------------------------------------------------------------------
    class Reader {
        constructor(pointer, count) {
            const offset = env.toNumber(pointer);
            this.u32 = new Uint32Array(env.memory.buffer, offset, env.toNumber(count));
            this.i32 = new Int32Array(env.memory.buffer, offset, env.toNumber(count));
            this.f32 = new Float32Array(env.memory.buffer, offset, env.toNumber(count));
            this.at = 0;
        }
        u() { return this.u32[this.at++]; }
        i() { return this.i32[this.at++]; }
        f() { return this.f32[this.at++]; }
        u64() { const lo = this.u(); const hi = this.u(); return hi * 4294967296 + lo; }
        bytes() {
            const length = this.u();
            const words = (length + 3) >> 2;
            const view = new Uint8Array(this.u32.buffer, this.u32.byteOffset + this.at * 4, length);
            this.at += words;
            return view;
        }
        string() { return nothonicsDecoder.decode(this.bytes().slice()); }
        done() { return this.at >= this.u32.length; }
    }

    // --- Mip generation ----------------------------------------------------------------------
    const mipPipelines = new Map();
    let mipSampler = null;
    const MIP_SHADER = `
        struct Out { @builtin(position) position: vec4f, @location(0) uv: vec2f };
        @vertex fn vs(@builtin(vertex_index) i: u32) -> Out {
            let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
            var out: Out;
            out.position = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
            out.uv = vec2f(p.x, 1.0 - p.y);
            return out;
        }
        @group(0) @binding(0) var source: texture_2d<f32>;
        @group(0) @binding(1) var linearSampler: sampler;
        @fragment fn fs(in: Out) -> @location(0) vec4f { return textureSample(source, linearSampler, in.uv); }`;
    const mipPipeline = (format) => {
        let pipeline = mipPipelines.get(format);
        if (!pipeline) {
            const module = gpu.device.createShaderModule({ code: MIP_SHADER, label: 'Mip generation' });
            pipeline = gpu.device.createRenderPipeline({
                layout: 'auto', label: `Mips ${format}`,
                vertex: { module, entryPoint: 'vs' },
                fragment: { module, entryPoint: 'fs', targets: [{ format }] },
                primitive: { topology: 'triangle-list' },
            });
            mipPipelines.set(format, pipeline);
        }
        mipSampler ??= gpu.device.createSampler({ minFilter: 'linear', magFilter: 'linear' });
        return pipeline;
    };
    const generateMips = (encoder, texture) => {
        const pipeline = mipPipeline(texture.format);
        const layers = texture.dimension === '3d' ? 1 : texture.depthOrArrayLayers;
        for (let layer = 0; layer < layers; ++layer) {
            for (let mip = 1; mip < texture.mipLevelCount; ++mip) {
                const view = (m) => texture.createView({ dimension: '2d', baseMipLevel: m, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1 });
                const group = gpu.device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
                    entries: [{ binding: 0, resource: view(mip - 1) }, { binding: 1, resource: mipSampler }] });
                const pass = encoder.beginRenderPass({ colorAttachments: [{ view: view(mip), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
                pass.setPipeline(pipeline);
                pass.setBindGroup(0, group);
                pass.draw(3);
                pass.end();
            }
        }
    };

    // --- Query results -----------------------------------------------------------------------
    // Each query set resolves into a buffer, copied to a mappable buffer read asynchronously.
    const resolveQueries = (encoder, set, first, count) => {
        const bytes = set.count * 8;
        set.resolveBuffer ??= gpu.device.createBuffer({ size: bytes, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
        set.readBuffers ??= [];
        let target = set.readBuffers.find((b) => b.state === 'idle');
        if (!target) {
            target = { buffer: gpu.device.createBuffer({ size: bytes, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), state: 'idle' };
            set.readBuffers.push(target);
        }
        encoder.resolveQuerySet(set.querySet, first, count, set.resolveBuffer, first * 8);
        encoder.copyBufferToBuffer(set.resolveBuffer, first * 8, target.buffer, first * 8, count * 8);
        target.state = 'pending';
        target.first = first;
        target.count = count;
        set.toMap = set.toMap ?? [];
        set.toMap.push(target);
    };
    const startQueryMaps = (set) => {
        for (const target of set.toMap ?? []) {
            target.state = 'mapping';
            target.buffer.mapAsync(GPUMapMode.READ).then(() => {
                const values = new BigUint64Array(target.buffer.getMappedRange(target.first * 8, target.count * 8).slice(0));
                set.results ??= new Map();
                for (let i = 0; i < target.count; ++i) set.results.set(target.first + i, values[i]);
                target.buffer.unmap();
                target.state = 'idle';
            }).catch(() => (target.state = 'idle'));
        }
        set.toMap = [];
    };

    // --- Command list replay -----------------------------------------------------------------
    const OP = { BeginRenderPass: 1, EndRenderPass: 2, SetPipeline: 3, SetBindGroup: 4, SetImmediates: 5, SetVertexBuffer: 6,
        SetIndexBuffer: 7, Draw: 8, DrawIndexed: 9, DrawIndirect: 10, DrawIndexedIndirect: 11, Dispatch: 12,
        DispatchIndirect: 13, CopyBuffer: 14, CopyBufferToTexture: 15, CopyTextureToBuffer: 16, CopyTextureToTexture: 17,
        ClearBuffer: 18, GenerateMips: 19, WriteTimestamp: 20, BeginOcclusion: 21, EndOcclusion: 22, ResolveQueries: 23,
        PushGroup: 24, PopGroup: 25, InsertMarker: 26, SetViewport: 27, SetScissor: 28 };

    const replay = (encoder, reader, touchedQueries) => {
        let pass = null;
        let passKind = null; // 'render' | 'compute'
        // Bound state survives passes (as in Vulkan). It is applied lazily, right before each draw or
        // dispatch, and only what the current pipeline uses: WebGPU validates every bind group set
        // in a render pass (usage scope) and every pipeline set, even ones nothing draws with.
        const state = { pipeline: null, groupCount: 0, compute: false, groups: [], immediates: new Map(), vertexBuffers: [], indexBuffer: null };
        let applied = null; // what the current pass has: { pipeline, groups[], immediates, vertex, index }
        const endPass = () => {
            if (pass) pass.end();
            pass = null;
            passKind = null;
            applied = null;
        };
        const flush = () => {
            if (!applied) applied = { pipeline: null, groups: [], immediates: new Map(), vertexBuffers: [], indexBuffer: null };
            if (state.pipeline && applied.pipeline !== state.pipeline) {
                pass.setPipeline(state.pipeline);
                applied.pipeline = state.pipeline;
            }
            for (let i = 0; i < state.groupCount; ++i) {
                const g = state.groups[i];
                if (g && applied.groups[i] !== g) {
                    pass.setBindGroup(i, g.group, g.offsets);
                    applied.groups[i] = g;
                }
            }
            for (const [offset, data] of state.immediates) {
                if (applied.immediates.get(offset) !== data) {
                    pass.setImmediates?.(offset, data);
                    applied.immediates.set(offset, data);
                }
            }
            if (passKind === 'render') {
                state.vertexBuffers.forEach((v, slot) => {
                    if (v && applied.vertexBuffers[slot] !== v) {
                        pass.setVertexBuffer(slot, v.buffer, v.offset);
                        applied.vertexBuffers[slot] = v;
                    }
                });
                const ib = state.indexBuffer;
                if (ib && applied.indexBuffer !== ib) {
                    pass.setIndexBuffer(ib.buffer, ib.format, ib.offset);
                    applied.indexBuffer = ib;
                }
            }
        };
        const ensureCompute = () => {
            if (passKind === 'compute') return;
            endPass();
            pass = encoder.beginComputePass();
            passKind = 'compute';
        };
        const outsidePass = () => {
            if (passKind === 'compute') endPass();
        };
        while (!reader.done()) {
            const op = reader.u();
            switch (op) {
            case OP.BeginRenderPass: {
                endPass();
                const colorCount = reader.u();
                const colorAttachments = [];
                for (let i = 0; i < colorCount; ++i) {
                    const view = get(reader.u());
                    const load = reader.u();
                    const store = reader.u();
                    const clearValue = [reader.f(), reader.f(), reader.f(), reader.f()];
                    const resolve = reader.u();
                    colorAttachments.push({ view, loadOp: load === 0 ? 'load' : 'clear', storeOp: store === 0 ? 'store' : 'discard',
                        clearValue, resolveTarget: resolve ? get(resolve) : undefined });
                }
                const depthView = reader.u();
                const depthLoad = reader.u();
                const depthStore = reader.u();
                const clearDepth = reader.f();
                const clearStencil = reader.u();
                const readOnly = reader.u();
                const hasStencil = reader.u();
                const occlusion = reader.u();
                const timestamps = reader.u();
                const tsBegin = reader.u();
                const tsEnd = reader.u();
                const descriptor = { colorAttachments };
                if (depthView) {
                    const attachment = { view: get(depthView) };
                    if (readOnly) {
                        attachment.depthReadOnly = true;
                    } else {
                        attachment.depthLoadOp = depthLoad === 0 ? 'load' : 'clear';
                        attachment.depthStoreOp = depthStore === 0 ? 'store' : 'discard';
                        attachment.depthClearValue = clearDepth;
                    }
                    if (hasStencil) {
                        if (readOnly) {
                            attachment.stencilReadOnly = true;
                        } else {
                            attachment.stencilLoadOp = depthLoad === 0 ? 'load' : 'clear';
                            attachment.stencilStoreOp = depthStore === 0 ? 'store' : 'discard';
                            attachment.stencilClearValue = clearStencil;
                        }
                    }
                    descriptor.depthStencilAttachment = attachment;
                }
                if (occlusion) descriptor.occlusionQuerySet = get(occlusion).querySet;
                if (timestamps) {
                    const set = get(timestamps);
                    descriptor.timestampWrites = { querySet: set.querySet, beginningOfPassWriteIndex: tsBegin, endOfPassWriteIndex: tsEnd };
                    touchedQueries.add(set);
                }
                pass = encoder.beginRenderPass(descriptor);
                passKind = 'render';
                break;
            }
            case OP.EndRenderPass: endPass(); break;
            case OP.SetPipeline: {
                const pipeline = get(reader.u());
                const compute = reader.u() === 1;
                state.pipeline = pipeline.pipeline;
                state.groupCount = pipeline.groupCount;
                state.compute = compute;
                break;
            }
            case OP.SetBindGroup: {
                const index = reader.u();
                const group = get(reader.u()).group;
                const count = reader.u();
                const offsets = [];
                for (let i = 0; i < count; ++i) offsets.push(reader.u());
                state.groups[index] = { group, offsets };
                break;
            }
            case OP.SetImmediates: {
                const offset = reader.u();
                const data = reader.bytes().slice();
                state.immediates.set(offset, data);
                break;
            }
            case OP.SetVertexBuffer: {
                const slot = reader.u();
                const buffer = get(reader.u()).buffer;
                const offset = reader.u64();
                state.vertexBuffers[slot] = { buffer, offset };
                break;
            }
            case OP.SetIndexBuffer: {
                const buffer = get(reader.u()).buffer;
                const format = reader.u() === 0 ? 'uint16' : 'uint32';
                const offset = reader.u64();
                state.indexBuffer = { buffer, format, offset };
                break;
            }
            case OP.Draw: flush(); pass.draw(reader.u(), reader.u(), reader.u(), reader.u()); break;
            case OP.DrawIndexed: flush(); pass.drawIndexed(reader.u(), reader.u(), reader.u(), reader.i(), reader.u()); break;
            case OP.DrawIndirect:
            case OP.DrawIndexedIndirect: {
                const buffer = get(reader.u()).buffer;
                const offset = reader.u64();
                const count = reader.u();
                const stride = reader.u();
                flush();
                for (let i = 0; i < count; ++i) {
                    if (op === OP.DrawIndirect) pass.drawIndirect(buffer, offset + i * stride);
                    else pass.drawIndexedIndirect(buffer, offset + i * stride);
                }
                break;
            }
            case OP.Dispatch: ensureCompute(); flush(); pass.dispatchWorkgroups(reader.u(), reader.u(), reader.u()); break;
            case OP.DispatchIndirect: {
                ensureCompute();
                flush();
                const buffer = get(reader.u()).buffer;
                pass.dispatchWorkgroupsIndirect(buffer, reader.u64());
                break;
            }
            case OP.CopyBuffer: {
                outsidePass();
                const source = get(reader.u()).buffer;
                const sourceOffset = reader.u64();
                const dest = get(reader.u()).buffer;
                const destOffset = reader.u64();
                encoder.copyBufferToBuffer(source, sourceOffset, dest, destOffset, reader.u64());
                break;
            }
            case OP.CopyBufferToTexture:
            case OP.CopyTextureToBuffer: {
                outsidePass();
                const buffer = get(reader.u()).buffer;
                const offset = reader.u64();
                const bytesPerRow = reader.u();
                const rowsPerImage = reader.u();
                const texture = get(reader.u()).texture;
                const mipLevel = reader.u();
                const origin = { x: reader.u(), y: reader.u(), z: reader.u() };
                const size = { width: reader.u(), height: reader.u(), depthOrArrayLayers: reader.u() };
                const aspect = reader.u() === 1 ? 'depth-only' : 'all';
                const bufferCopy = { buffer, offset, bytesPerRow, rowsPerImage };
                const textureCopy = { texture, mipLevel, origin, aspect };
                if (op === OP.CopyBufferToTexture) encoder.copyBufferToTexture(bufferCopy, textureCopy, size);
                else encoder.copyTextureToBuffer(textureCopy, bufferCopy, size);
                break;
            }
            case OP.CopyTextureToTexture: {
                outsidePass();
                const source = { texture: get(reader.u()).texture, mipLevel: reader.u(), origin: { x: reader.u(), y: reader.u(), z: reader.u() } };
                const dest = { texture: get(reader.u()).texture, mipLevel: reader.u(), origin: { x: reader.u(), y: reader.u(), z: reader.u() } };
                encoder.copyTextureToTexture(source, dest, { width: reader.u(), height: reader.u(), depthOrArrayLayers: reader.u() });
                break;
            }
            case OP.ClearBuffer: {
                outsidePass();
                const buffer = get(reader.u()).buffer;
                const offset = reader.u64();
                encoder.clearBuffer(buffer, offset, reader.u64());
                break;
            }
            case OP.GenerateMips: outsidePass(); generateMips(encoder, get(reader.u()).texture); break;
            case OP.WriteTimestamp: {
                const set = get(reader.u());
                const index = reader.u();
                touchedQueries.add(set);
                if (pass && pass.writeTimestamp) pass.writeTimestamp(set.querySet, index);
                else if (encoder.writeTimestamp) encoder.writeTimestamp(set.querySet, index);
                break;
            }
            case OP.BeginOcclusion: pass.beginOcclusionQuery(reader.u()); break;
            case OP.EndOcclusion: pass.endOcclusionQuery(); break;
            case OP.ResolveQueries: {
                outsidePass();
                const set = get(reader.u());
                const first = reader.u();
                const count = reader.u();
                resolveQueries(encoder, set, first, count);
                touchedQueries.add(set);
                break;
            }
            // Debug groups live on the encoder, or inside a render pass; implicit compute passes end first.
            case OP.PushGroup: outsidePass(); (passKind === "render" ? pass : encoder).pushDebugGroup(reader.string()); break;
            case OP.PopGroup: outsidePass(); (passKind === "render" ? pass : encoder).popDebugGroup(); break;
            case OP.InsertMarker: outsidePass(); (passKind === "render" ? pass : encoder).insertDebugMarker(reader.string()); break;
            case OP.SetViewport: pass.setViewport(reader.f(), reader.f(), reader.f(), reader.f(), reader.f(), reader.f()); break;
            case OP.SetScissor: pass.setScissorRect(reader.u(), reader.u(), reader.u(), reader.u()); break;
            default: throw new Error(`WebGPU command stream: unknown opcode ${op}`);
            }
        }
        endPass();
    };

    // Specialization constants: [id, type (0 uint, 1 int, 2 float, 3 bool), bits].
    const readConstants = (r) => {
        const count = r.u();
        const constants = [];
        for (let i = 0; i < count; ++i) {
            const id = r.u();
            const type = r.u();
            const bits = r.u();
            let value = bits;
            if (type === 1) value = bits | 0;
            else if (type === 2) value = new Float32Array(new Uint32Array([bits]).buffer)[0];
            else if (type === 3) value = bits ? 1 : 0;
            constants.push([String(id), value]);
        }
        return constants;
    };
    const stageConstants = (module, constants) =>
        Object.fromEntries(constants.filter(([id]) => module.overrideIds?.has(id)));

    // --- Imports -----------------------------------------------------------------------------
    const usage = (bits, map) => Object.entries(map).reduce((u, [bit, flag]) => (bits & Number(bit) ? u | flag : u), 0);

    return {
        gpuReady: () => (gpu.device ? 1 : 0),
        gpuError: (pointer, capacity) => env.writeString(gpu.error, pointer, capacity),
        gpuAdapterName(pointer, capacity) {
            const info = gpu.adapter?.info ?? {};
            const name = [info.vendor, info.architecture, info.description].filter((s) => s).join(' ') || 'WebGPU adapter';
            return env.writeString(name, pointer, capacity);
        },
        gpuHasFeature(namePointer, nameLength) { return gpu.features.has(env.string(namePointer, nameLength)) ? 1 : 0; },
        gpuLimit(namePointer, nameLength) { return gpu.device?.limits[env.string(namePointer, nameLength)] ?? 0; },
        gpuLost: () => (gpu.lost ? 1 : 0),
        gpuLostMessage: (pointer, capacity) => env.writeString(gpu.lostMessage, pointer, capacity),
        gpuDestroyDevice() { gpu.device?.destroy(); },
        gpuErrorCount: () => gpu.errors,
        gpuCompletedValue: () => gpu.completed,

        // Canvas presentation.
        gpuConfigureCanvas(canvasHandle) {
            const canvas = env.canvasElement?.(canvasHandle);
            if (!canvas) return 0;
            gpu.canvas = canvas;
            gpu.context = canvas.getContext('webgpu');
            if (!gpu.context) return 0;
            gpu.canvasFormat = navigator.gpu.getPreferredCanvasFormat();
            gpu.context.configure({ device: gpu.device, format: gpu.canvasFormat, alphaMode: 'opaque',
                viewFormats: [`${gpu.canvasFormat}-srgb`], usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
            return gpu.canvasFormat === 'rgba8unorm' ? 2 : 1; // 1: bgra8, 2: rgba8
        },
        // The frame's canvas texture, as handles stored in the caller's slots (reused every frame).
        gpuAcquireCanvas(textureSlot, viewSlot) {
            if (!gpu.context) return 0;
            const texture = gpu.context.getCurrentTexture();
            objects[textureSlot] = { texture };
            objects[viewSlot] = texture.createView({ format: `${gpu.canvasFormat}-srgb` });
            return 1;
        },
        gpuReserveHandle: () => put({}),
        gpuCanvasSize(out) {
            const v = new Uint32Array(env.memory.buffer, env.toNumber(out), 2);
            v[0] = gpu.canvas?.width ?? 0;
            v[1] = gpu.canvas?.height ?? 0;
        },

        // Objects. Descriptors are word streams (see WebGpuInternal.h).
        gpuRelease(handle) {
            const object = get(handle);
            object?.buffer?.destroy?.();
            object?.texture?.destroy?.();
            object?.querySet?.destroy();
            release(handle);
        },
        gpuCreateBuffer(sizeLo, sizeHi, usageBits, mappable, labelPointer, labelLength) {
            const size = sizeHi * 4294967296 + sizeLo;
            let flags = usage(usageBits, { 1: GPUBufferUsage.VERTEX, 2: GPUBufferUsage.INDEX, 4: GPUBufferUsage.UNIFORM,
                8: GPUBufferUsage.STORAGE, 16: GPUBufferUsage.INDIRECT, 2048: GPUBufferUsage.QUERY_RESOLVE });
            flags |= mappable === 2 ? GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST : GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST;
            const label = env.toNumber(labelLength) ? env.string(labelPointer, labelLength) : undefined;
            const buffer = gpu.device.createBuffer({ size: Math.ceil(size / 4) * 4, usage: flags, label });
            return put({ buffer, state: 'idle' });
        },
        gpuWriteBuffer(handle, offsetLo, offsetHi, pointer, size) {
            const offset = offsetHi * 4294967296 + offsetLo;
            const bytes = env.toNumber(size);
            gpu.device.queue.writeBuffer(get(handle).buffer, offset, env.memory.buffer, env.toNumber(pointer), (bytes + 3) & ~3);
        },
        // Readback: 0 while mapping, 1 once the contents are copied to `pointer`.
        gpuReadBuffer(handle, pointer, size) {
            const object = get(handle);
            if (object.state === 'ready') {
                object.state = 'idle';
                return 1;
            }
            if (object.state === 'idle') {
                object.state = 'mapping';
                object.buffer.mapAsync(GPUMapMode.READ).then(() => {
                    new Uint8Array(env.memory.buffer, env.toNumber(pointer), env.toNumber(size))
                        .set(new Uint8Array(object.buffer.getMappedRange(0, env.toNumber(size))));
                    object.buffer.unmap();
                    object.state = 'ready';
                }).catch(() => (object.state = 'idle'));
            }
            return 0;
        },
        gpuCreateTexture(pointer, count) {
            const r = new Reader(pointer, count);
            const type = r.u();
            const format = FORMATS[r.u()];
            const width = r.u();
            const height = r.u();
            const depth = r.u();
            const layers = r.u();
            const mipLevelCount = r.u();
            const sampleCount = r.u();
            const usageBits = r.u();
            const label = r.string() || undefined;
            let flags = usage(usageBits, { 1: GPUTextureUsage.TEXTURE_BINDING, 2: GPUTextureUsage.STORAGE_BINDING,
                4: GPUTextureUsage.RENDER_ATTACHMENT, 8: GPUTextureUsage.RENDER_ATTACHMENT, 16: GPUTextureUsage.COPY_SRC,
                32: GPUTextureUsage.COPY_DST });
            if (sampleCount === 1 && !(usageBits & 128)) flags |= GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST;
            const compressed = format.startsWith('bc') || format.startsWith('etc') || format.startsWith('eac') || format.startsWith('astc');
            if (mipLevelCount > 1 && !compressed && (usageBits & 1)) flags |= GPUTextureUsage.RENDER_ATTACHMENT; // mip generation
            const texture = gpu.device.createTexture({ label, format, mipLevelCount, sampleCount, usage: flags,
                dimension: type === 4 ? '3d' : '2d', size: { width, height, depthOrArrayLayers: type === 4 ? depth : layers } });
            return put({ texture });
        },
        gpuWriteTexture(handle, mip, layer, layerCount, pointer, bytesPerRow, rowsPerImage, width, height, size, volume) {
            gpu.device.queue.writeTexture(
                { texture: get(handle).texture, mipLevel: mip, origin: { x: 0, y: 0, z: layer } },
                new Uint8Array(env.memory.buffer, env.toNumber(pointer), env.toNumber(size)),
                { offset: 0, bytesPerRow, rowsPerImage },
                { width, height, depthOrArrayLayers: layerCount });
        },
        gpuCreateView(pointer, count) {
            const r = new Reader(pointer, count);
            const texture = get(r.u()).texture;
            const dimension = VIEW_DIMENSIONS[r.u()];
            const format = FORMATS[r.u()];
            const baseMipLevel = r.u();
            const mipLevelCount = r.u();
            const baseArrayLayer = r.u();
            const arrayLayerCount = r.u();
            const aspectIndex = r.u();
            const label = r.string() || undefined;
            const aspect = ['all', 'all', 'depth-only', 'stencil-only'][aspectIndex];
            return put(texture.createView({ label, dimension, format, baseMipLevel, mipLevelCount, baseArrayLayer, arrayLayerCount, aspect }));
        },
        gpuCreateSampler(pointer, count) {
            const r = new Reader(pointer, count);
            const filter = (v) => (v === 0 ? 'nearest' : 'linear');
            const descriptor = { minFilter: filter(r.u()), magFilter: filter(r.u()), mipmapFilter: filter(r.u()),
                addressModeU: ADDRESS[r.u()], addressModeV: ADDRESS[r.u()], addressModeW: ADDRESS[r.u()],
                lodMinClamp: r.f(), lodMaxClamp: r.f() };
            const anisotropy = Math.min(16, Math.max(1, Math.floor(r.f())));
            const compare = r.u();
            descriptor.label = r.string() || undefined;
            if (anisotropy > 1 && descriptor.minFilter === 'linear' && descriptor.magFilter === 'linear' && descriptor.mipmapFilter === 'linear') {
                descriptor.maxAnisotropy = anisotropy;
            }
            if (compare !== 0) descriptor.compare = COMPARE[compare];
            return put(gpu.device.createSampler(descriptor));
        },
        gpuCreateBindGroupLayout(pointer, count) {
            const r = new Reader(pointer, count);
            const entryCount = r.u();
            const entries = [];
            for (let i = 0; i < entryCount; ++i) {
                const binding = r.u();
                const type = r.u();
                let visibility = r.u();
                const dynamicOffset = r.u() === 1;
                const viewDimension = VIEW_DIMENSIONS[r.u()];
                const sampleType = SAMPLE_TYPES[r.u()];
                const multisampled = r.u() === 1;
                const storageFormat = FORMATS[r.u()];
                const access = ACCESS[r.u()];
                const entry = { binding, visibility };
                switch (type) {
                case 0: entry.buffer = { type: 'uniform', hasDynamicOffset: dynamicOffset }; break;
                case 1: entry.buffer = { type: 'storage', hasDynamicOffset: dynamicOffset }; entry.visibility &= ~STAGE_BITS.vertex; break;
                case 2: entry.buffer = { type: 'read-only-storage', hasDynamicOffset: dynamicOffset }; break;
                case 3: entry.texture = { sampleType, viewDimension, multisampled }; break;
                case 4: entry.storageTexture = { access, format: storageFormat, viewDimension }; entry.visibility &= ~STAGE_BITS.vertex; break;
                case 5: entry.sampler = { type: sampleType === 'unfilterable-float' ? 'non-filtering' : 'filtering' }; break;
                case 6: entry.sampler = { type: 'comparison' }; break;
                default: throw new Error(`WebGPU: binding type ${type} is not supported`);
                }
                entries.push(entry);
            }
            const label = r.string() || undefined;
            return put(gpu.device.createBindGroupLayout({ label, entries }));
        },
        gpuCreateBindGroup(pointer, count) {
            const r = new Reader(pointer, count);
            const layout = get(r.u());
            const entryCount = r.u();
            const entries = [];
            for (let i = 0; i < entryCount; ++i) {
                const binding = r.u();
                const kind = r.u();
                const handle = r.u();
                const offset = r.u64();
                const size = r.u64();
                const object = get(handle);
                let resource;
                if (kind === 0) resource = { buffer: object.buffer, offset, size: size || undefined };
                else resource = object; // view or sampler
                entries.push({ binding, resource });
            }
            const label = r.string() || undefined;
            return put({ group: gpu.device.createBindGroup({ label, layout, entries }) });
        },
        gpuCreatePipelineLayout(pointer, count) {
            const r = new Reader(pointer, count);
            const groupCount = r.u();
            const bindGroupLayouts = [];
            for (let i = 0; i < groupCount; ++i) bindGroupLayouts.push(get(r.u()));
            const immediateSize = r.u();
            const label = r.string() || undefined;
            const descriptor = { label, bindGroupLayouts };
            if (immediateSize) descriptor.immediateSize = (immediateSize + 15) & ~15; // structures end at a multiple of 16 bytes in WGSL
            const layout = gpu.device.createPipelineLayout(descriptor);
            layout.ntGroupCount = groupCount; // pipelines bind only these groups (see replay)
            return put(layout);
        },
        gpuCreateShaderModule(pointer, length, labelPointer, labelLength) {
            const code = env.string(pointer, length);
            const label = env.toNumber(labelLength) ? env.string(labelPointer, labelLength) : undefined;
            const module = gpu.device.createShaderModule({ code, label });
            // Override constants it declares (WebGPU rejects constants a stage does not have).
            module.overrideIds = new Set([...code.matchAll(/@id\((\d+)\)\s*override/g)].map((m) => m[1]));
            module.getCompilationInfo?.().then((info) => {
                for (const message of info.messages) {
                    if (message.type === 'error') {
                        ++gpu.errors;
                        env.options.onOutput?.(2, `[WebGPU] shader ${label ?? ''}: ${message.lineNum}:${message.linePos} ${message.message}`);
                    }
                }
            });
            return put(module);
        },
        gpuCreateRenderPipeline(pointer, count) {
            const r = new Reader(pointer, count);
            const layout = get(r.u());
            const vertexModule = get(r.u());
            const vertexEntry = r.string();
            const fragmentHandle = r.u();
            const fragmentEntry = r.string();
            const bufferCount = r.u();
            const buffers = [];
            for (let b = 0; b < bufferCount; ++b) {
                const arrayStride = r.u();
                const stepMode = r.u() === 1 ? 'instance' : 'vertex';
                const attributeCount = r.u();
                const attributes = [];
                for (let a = 0; a < attributeCount; ++a) attributes.push({ shaderLocation: r.u(), format: VERTEX_FORMATS[r.u()], offset: r.u() });
                buffers.push({ arrayStride, stepMode, attributes });
            }
            const topology = TOPOLOGY[r.u()];
            const cullMode = ['none', 'front', 'back'][r.u()];
            const frontFace = r.u() === 0 ? 'ccw' : 'cw';
            const targetCount = r.u();
            const targets = [];
            for (let t = 0; t < targetCount; ++t) {
                const format = FORMATS[r.u()];
                const enable = r.u() === 1;
                const blend = { color: { srcFactor: BLEND_FACTORS[r.u()], dstFactor: BLEND_FACTORS[r.u()], operation: BLEND_OPS[r.u()] },
                    alpha: { srcFactor: BLEND_FACTORS[r.u()], dstFactor: BLEND_FACTORS[r.u()], operation: BLEND_OPS[r.u()] } };
                const writeMask = r.u();
                targets.push(enable ? { format, blend, writeMask } : { format, writeMask });
            }
            const depthFormat = FORMATS[r.u()];
            const depthTest = r.u() === 1;
            const depthWrite = r.u() === 1;
            const depthCompare = COMPARE[r.u()];
            const depthBias = r.f();
            const depthBiasSlopeScale = r.f();
            const depthBiasClamp = r.f();
            const unclippedDepth = r.u() === 1;
            const sampleCount = r.u();
            const alphaToCoverageEnabled = r.u() === 1;
            const constants = readConstants(r);
            const label = r.string() || undefined;
            const descriptor = {
                label, layout,
                vertex: { module: vertexModule, entryPoint: vertexEntry, buffers, constants: stageConstants(vertexModule, constants) },
                primitive: { topology, cullMode, frontFace },
                multisample: { count: sampleCount, alphaToCoverageEnabled },
            };
            if (unclippedDepth && gpu.features.has('depth-clip-control')) descriptor.primitive.unclippedDepth = true;
            if (fragmentHandle) {
                const fragmentModule = get(fragmentHandle);
                descriptor.fragment = { module: fragmentModule, entryPoint: fragmentEntry, targets, constants: stageConstants(fragmentModule, constants) };
            }
            if (depthFormat) {
                descriptor.depthStencil = { format: depthFormat, depthWriteEnabled: depthWrite, depthCompare: depthTest ? depthCompare : 'always',
                    depthBias: Math.round(depthBias), depthBiasSlopeScale, depthBiasClamp };
            }
            return put({ pipeline: gpu.device.createRenderPipeline(descriptor), groupCount: layout.ntGroupCount ?? 4 });
        },
        gpuCreateComputePipeline(pointer, count) {
            const r = new Reader(pointer, count);
            const layout = get(r.u());
            const module = get(r.u());
            const entryPoint = r.string();
            const constants = readConstants(r);
            const label = r.string() || undefined;
            const pipeline = gpu.device.createComputePipeline({ label, layout,
                compute: { module, entryPoint, constants: stageConstants(module, constants) } });
            return put({ pipeline, groupCount: layout.ntGroupCount ?? 4 });
        },
        gpuCreateQuerySet(type, count) {
            const querySet = gpu.device.createQuerySet({ type: type === 0 ? 'timestamp' : 'occlusion', count });
            return put({ querySet, count, type });
        },
        // Copies ready results (u64 each) to `out`; 1 when every requested query has one.
        gpuQueryResults(handle, first, count, out) {
            const set = get(handle);
            if (!set.results) return 0;
            const target = new BigUint64Array(env.memory.buffer, env.toNumber(out), count);
            for (let i = 0; i < count; ++i) {
                const value = set.results.get(first + i);
                if (value === undefined) return 0;
                target[i] = value;
            }
            return 1;
        },

        // Replays command lists (word streams, back to back) and submits them; `value` becomes
        // the completed value once the GPU has finished.
        gpuSubmit(pointer, count, value) {
            if (!gpu.device) return;
            const encoder = gpu.device.createCommandEncoder();
            const touchedQueries = new Set();
            replay(encoder, new Reader(pointer, count), touchedQueries);
            gpu.device.queue.submit([encoder.finish()]);
            for (const set of touchedQueries) startQueryMaps(set);
            gpu.device.queue.onSubmittedWorkDone().then(() => (gpu.completed = Math.max(gpu.completed, value)));
        },
    };
});
