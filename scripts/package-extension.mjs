#!/usr/bin/env node

/**
 * Package `dist/` into a zip Chrome will accept.
 *
 * The layout matters: `manifest.json` must sit at the **root** of the archive.
 * Zipping the folder itself (`zip -r out.zip dist`) produces
 * `dist/manifest.json`, which the Chrome Web Store rejects with "Manifest file
 * is missing or unreadable" and which unzips into a nested folder for anyone
 * loading it unpacked. So the contents are zipped, not the directory.
 *
 * Uses Node's own deflate rather than shelling out to `zip`, which is not
 * present on every runner image or on Windows.
 *
 * Run: node scripts/package-extension.mjs [outdir]
 */

import { deflateRawSync } from 'node:zlib';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

/** CRC-32, required by the zip format. */
const CRC_TABLE = (() => {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c;
    }
    return table;
})();

function crc32(buffer) {
    let c = -1;
    for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
}

/** Every file under `dir`, as archive-relative POSIX paths. */
export function collectFiles(dir, base = dir) {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            out.push(...collectFiles(full, base));
        } else if (entry.isFile()) {
            // Forward slashes: the zip spec requires them, and Windows-built
            // archives with backslashes unpack as one long filename.
            out.push(path.relative(base, full).split(path.sep).join('/'));
        }
    }
    return out;
}

/** DOS date/time, which is what the zip header stores. */
function dosDateTime(date) {
    const year = Math.max(1980, date.getFullYear());
    return {
        time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
        date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    };
}

/**
 * Build a zip from a list of files.
 * @param {string} baseDir
 * @param {string[]} files - archive-relative paths
 * @param {Date} [mtime] - fixed timestamp, so the same input gives the same bytes
 * @returns {Buffer}
 */
export function buildZip(baseDir, files, mtime = new Date('2020-01-01T00:00:00Z')) {
    const { time, date } = dosDateTime(mtime);
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const name of files) {
        const nameBytes = Buffer.from(name, 'utf8');
        const content = readFileSync(path.join(baseDir, name));
        const crc = crc32(content);
        const compressed = deflateRawSync(content, { level: 9 });

        // Store uncompressed if deflate made it bigger, which happens for tiny
        // or already-compressed files such as PNGs.
        const useDeflate = compressed.length < content.length;
        const body = useDeflate ? compressed : content;
        const method = useDeflate ? 8 : 0;

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);   // local file header
        local.writeUInt16LE(20, 4);           // version needed
        local.writeUInt16LE(0x0800, 6);       // UTF-8 filename flag
        local.writeUInt16LE(method, 8);
        local.writeUInt16LE(time, 10);
        local.writeUInt16LE(date, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(body.length, 18);
        local.writeUInt32LE(content.length, 22);
        local.writeUInt16LE(nameBytes.length, 26);
        local.writeUInt16LE(0, 28);           // no extra field
        locals.push(local, nameBytes, body);

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0); // central directory header
        central.writeUInt16LE(20, 4);         // version made by
        central.writeUInt16LE(20, 6);         // version needed
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(method, 10);
        central.writeUInt16LE(time, 12);
        central.writeUInt16LE(date, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(body.length, 20);
        central.writeUInt32LE(content.length, 24);
        central.writeUInt16LE(nameBytes.length, 28);
        central.writeUInt16LE(0, 30);         // extra
        central.writeUInt16LE(0, 32);         // comment
        central.writeUInt16LE(0, 34);         // disk number
        central.writeUInt16LE(0, 36);         // internal attrs
        // Multiply rather than shift: `0o100644 << 16` overflows int32 and
        // wraps negative, which writeUInt32LE then rejects outright.
        central.writeUInt32LE(0o100644 * 0x10000, 38); // unix mode 0644
        central.writeUInt32LE(offset, 42);
        centrals.push(central, nameBytes);

        offset += local.length + nameBytes.length + body.length;
    }

    const centralBuf = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);         // end of central directory
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(centralBuf.length, 12);
    end.writeUInt32LE(offset, 16);
    end.writeUInt16LE(0, 20);

    return Buffer.concat([...locals, centralBuf, end]);
}

const isMain = process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
    let stats;
    try {
        stats = statSync(DIST);
    } catch {
        console.error('dist/ not found. Run `npm run build` first.');
        process.exit(2);
    }
    if (!stats.isDirectory()) {
        console.error('dist/ is not a directory.');
        process.exit(2);
    }

    const manifestPath = path.join(DIST, 'manifest.json');
    let manifest;
    try {
        manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    } catch {
        console.error('dist/manifest.json is missing or unreadable. Run `npm run build`.');
        process.exit(2);
    }

    const files = collectFiles(DIST);
    if (!files.includes('manifest.json')) {
        // Would mean the archive root is wrong, which is the whole point of this script.
        console.error('manifest.json is not at the root of dist/. Refusing to package.');
        process.exit(2);
    }

    const outDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'release');
    mkdirSync(outDir, { recursive: true });

    const zipName = `accessisense-v${manifest.version}.zip`;
    const zipPath = path.join(outDir, zipName);
    const zip = buildZip(DIST, files);
    writeFileSync(zipPath, zip);

    console.log(`Packaged ${files.length} files from dist/`);
    console.log(`  ${zipPath}`);
    console.log(`  ${(zip.length / 1024).toFixed(1)} KB`);
    console.log(`  manifest version ${manifest.version}`);

    // Emitted for the workflow to pick up without re-deriving them.
    if (process.env.GITHUB_OUTPUT) {
        writeFileSync(process.env.GITHUB_OUTPUT,
            `zip_path=${zipPath}\nzip_name=${zipName}\nversion=${manifest.version}\n`,
            { flag: 'a' });
    }
}
