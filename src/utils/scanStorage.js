/**
 * IndexedDB store for multi-page scan results.
 *
 * Two changes from the previous version:
 *
 * 1. One cached connection instead of opening a new one per operation and never
 *    closing it.
 * 2. Results are scoped to a run id. `scanMultiplePages` used to call
 *    `clearResults()` on entry, so starting a second crawl destroyed the first
 *    one's data — and because the popup's button re-enabled immediately, two
 *    crawls could interleave into the same store.
 */

const DB_NAME = 'AccessiSenseDB';
const STORE_NAME = 'scan_results';
const DB_VERSION = 2;

let connection = null;

/** @returns {Promise<IDBDatabase>} */
export function openDB() {
    if (connection) return Promise.resolve(connection);

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            let store;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                store = db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            } else {
                store = event.target.transaction.objectStore(STORE_NAME);
            }
            // Index by run so concurrent or successive crawls stay separate.
            if (!store.indexNames.contains('runId')) {
                store.createIndex('runId', 'runId', { unique: false });
            }
        };

        request.onsuccess = (event) => {
            connection = event.target.result;
            // Drop the cached handle if the connection is closed elsewhere
            // (another tab upgrading the schema, for instance).
            connection.onclose = () => { connection = null; };
            connection.onversionchange = () => {
                connection.close();
                connection = null;
            };
            resolve(connection);
        };

        request.onerror = () => reject(request.error || new Error('Could not open IndexedDB.'));
        request.onblocked = () => reject(new Error('IndexedDB is blocked by another open connection.'));
    });
}

/** Promise wrapper for an IDBRequest. */
function promisify(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Store one page's result.
 * @param {Object} result - Must carry a `runId`
 * @returns {Promise<number>} The generated record id
 */
export async function savePageResult(result) {
    if (!result?.runId) throw new Error('A runId is required to save a page result.');
    const db = await openDB();
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const id = await promisify(tx.objectStore(STORE_NAME).add(result));
    await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
    });
    return id;
}

/**
 * Results for one run, or all results when no run is given.
 * @param {string} [runId]
 * @returns {Promise<Array>}
 */
export async function getAllResults(runId) {
    const db = await openDB();
    const store = db.transaction([STORE_NAME], 'readonly').objectStore(STORE_NAME);
    if (!runId) return promisify(store.getAll());
    return promisify(store.index('runId').getAll(runId));
}

/**
 * Delete the records for one run, or every record when no run is given.
 * @param {string} [runId]
 * @returns {Promise<number>} How many records were removed
 */
export async function clearResults(runId) {
    const db = await openDB();
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    if (!runId) {
        await promisify(store.clear());
        return -1;
    }

    const keys = await promisify(store.index('runId').getAllKeys(runId));
    for (const key of keys) store.delete(key);
    await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
    });
    return keys.length;
}

/**
 * Drop runs older than the retention window, so a long-lived profile does not
 * accumulate megabytes of base64 screenshots indefinitely.
 * @param {number} [keepRuns=3]
 * @returns {Promise<number>} Runs removed
 */
export async function pruneOldRuns(keepRuns = 3) {
    const all = await getAllResults();
    const runs = new Map();
    for (const record of all) {
        const existing = runs.get(record.runId);
        const stamp = Date.parse(record.timestamp || 0) || 0;
        if (!existing || stamp > existing) runs.set(record.runId, stamp);
    }

    const ordered = Array.from(runs.entries()).sort((a, b) => b[1] - a[1]);
    const stale = ordered.slice(keepRuns).map(([runId]) => runId);
    for (const runId of stale) await clearResults(runId);
    return stale.length;
}
