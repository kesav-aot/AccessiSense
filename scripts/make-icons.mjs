#!/usr/bin/env node
/**
 * Generate the extension icons.
 *
 * MV3 `icons` does not accept SVG, and the extension previously pointed all
 * three sizes at `public/vite.svg` — Vite's own logo — so no icon rendered at
 * all. This writes real PNGs with a tiny built-in encoder, so there is no
 * binary asset to keep in sync and no image dependency.
 *
 * Run: node scripts/make-icons.mjs
 */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../public');

/** CRC-32, for PNG chunks. */
const CRC_TABLE = (() => {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c;
    }
    return table;
})();

function crc32(buf) {
    let c = -1;
    for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
}

function chunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, crc]);
}

/** Encode RGBA pixel data as a PNG. */
function encodePng(width, height, rgba) {
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;  // bit depth
    ihdr[9] = 6;  // colour type: RGBA
    ihdr[10] = 0; // deflate
    ihdr[11] = 0; // adaptive filtering
    ihdr[12] = 0; // no interlace

    // One filter byte (0 = none) per scanline.
    const raw = Buffer.alloc(height * (width * 4 + 1));
    for (let y = 0; y < height; y++) {
        raw[y * (width * 4 + 1)] = 0;
        rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
    }

    return Buffer.concat([
        signature,
        chunk('IHDR', ihdr),
        chunk('IDAT', deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}

/** Signed distance to a line segment, for stroke drawing. */
function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
}

/**
 * Draw the mark: a rounded blue tile with a white 'A'.
 * Supersampled 4x4 per pixel so the edges are smooth at 16px.
 */
function drawIcon(size) {
    const rgba = Buffer.alloc(size * size * 4);
    const SS = 4;
    const radius = size * 0.22;

    // Letterform geometry, in normalised units.
    const apex = [0.5, 0.2];
    const left = [0.235, 0.8];
    const right = [0.765, 0.8];
    const barY = 0.605;
    const strokeW = size * 0.115;
    const barW = size * 0.1;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let inTile = 0;
            let inGlyph = 0;

            for (let sy = 0; sy < SS; sy++) {
                for (let sx = 0; sx < SS; sx++) {
                    const px = x + (sx + 0.5) / SS;
                    const py = y + (sy + 0.5) / SS;

                    // Rounded rectangle coverage.
                    const qx = Math.max(radius - px, px - (size - radius), 0);
                    const qy = Math.max(radius - py, py - (size - radius), 0);
                    if (Math.hypot(qx, qy) <= radius) inTile++;

                    // Two diagonals plus the crossbar.
                    const dLeft = distToSegment(px, py, apex[0] * size, apex[1] * size, left[0] * size, left[1] * size);
                    const dRight = distToSegment(px, py, apex[0] * size, apex[1] * size, right[0] * size, right[1] * size);
                    // Crossbar spans between the diagonals at barY.
                    const barSpan = 0.5 + (barY - apex[1]) / (left[1] - apex[1]) * (left[0] - 0.5);
                    const dBar = distToSegment(
                        px, py,
                        barSpan * size + strokeW * 0.35, barY * size,
                        (1 - barSpan) * size - strokeW * 0.35, barY * size
                    );

                    if (dLeft <= strokeW / 2 || dRight <= strokeW / 2 || dBar <= barW / 2) inGlyph++;
                }
            }

            const total = SS * SS;
            const tileAlpha = inTile / total;
            const glyphAlpha = Math.min(inGlyph / total, tileAlpha);

            // Brand blue, with a slight vertical gradient.
            const t = y / size;
            const bg = [
                Math.round(37 - 6 * t),
                Math.round(99 - 20 * t),
                Math.round(235 - 30 * t),
            ];
            const fg = [255, 255, 255];

            const mix = (a, b, k) => Math.round(a * (1 - k) + b * k);
            const inner = glyphAlpha > 0 && tileAlpha > 0 ? glyphAlpha / tileAlpha : 0;

            const i = (y * size + x) * 4;
            rgba[i] = mix(bg[0], fg[0], inner);
            rgba[i + 1] = mix(bg[1], fg[1], inner);
            rgba[i + 2] = mix(bg[2], fg[2], inner);
            rgba[i + 3] = Math.round(tileAlpha * 255);
        }
    }

    return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });
for (const size of [16, 48, 128]) {
    const file = resolve(OUT_DIR, `icon-${size}.png`);
    writeFileSync(file, drawIcon(size));
    console.log(`wrote ${file}`);
}
