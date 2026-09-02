#!/usr/bin/env node

/**
 * Keep the three places a version lives in agreement.
 *
 * `package.json`, `src/manifest.json` and the git tag are independent, and
 * Chrome only ever reads the manifest. So a release tagged `v1.2.0` that ships
 * `"version": "1.1.0"` installs as 1.1.0, and every already-installed copy
 * decides it is already up to date and never updates. Nothing errors; the
 * release simply does not reach anyone.
 *
 * Run: node scripts/check-version.mjs [expected-version|refs/tags/v1.2.3]
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Chrome's version rule: one to four dot-separated integers, each 0-65535, no
 * leading zeros beyond a bare "0". Semver extras such as `-beta.1` or `+build`
 * are rejected by Chrome outright, which is worth catching before a release
 * rather than in the Web Store dashboard.
 *
 * @param {string} version
 * @returns {{ok: true} | {ok: false, reason: string}}
 */
export function validateChromeVersion(version) {
    if (typeof version !== 'string' || version.trim() === '') {
        return { ok: false, reason: 'version is empty' };
    }
    const parts = version.split('.');
    if (parts.length < 1 || parts.length > 4) {
        return { ok: false, reason: `expected one to four dot-separated parts, got ${parts.length}` };
    }
    for (const part of parts) {
        if (!/^\d+$/.test(part)) {
            return {
                ok: false,
                reason: `"${part}" is not an integer — Chrome rejects semver suffixes such as -beta or +build`,
            };
        }
        if (part.length > 1 && part.startsWith('0')) {
            return { ok: false, reason: `"${part}" has a leading zero` };
        }
        if (Number(part) > 65535) {
            return { ok: false, reason: `"${part}" exceeds the maximum of 65535` };
        }
    }
    return { ok: true };
}

/** Turn `refs/tags/v1.2.3`, `v1.2.3` or `1.2.3` into `1.2.3`. */
export function normaliseTag(ref) {
    if (!ref) return null;
    return String(ref).replace(/^refs\/tags\//, '').replace(/^v/, '').trim() || null;
}

/**
 * Compare the manifest, the package and (optionally) a release tag.
 * @param {{manifest: string, pkg: string, tag?: string|null}} versions
 * @returns {{ok: boolean, problems: string[]}}
 */
export function compareVersions({ manifest, pkg, tag }) {
    const problems = [];

    const manifestCheck = validateChromeVersion(manifest);
    if (!manifestCheck.ok) {
        problems.push(`src/manifest.json version "${manifest}" is not valid for Chrome: ${manifestCheck.reason}.`);
    }

    if (manifest !== pkg) {
        problems.push(`package.json says ${pkg} but src/manifest.json says ${manifest}.`);
    }

    if (tag && tag !== manifest) {
        problems.push(
            `the release tag is v${tag} but src/manifest.json says ${manifest}. ` +
            'Chrome reads the manifest, so this release would install as ' +
            `${manifest} and existing installs would not update.`
        );
    }

    return { ok: problems.length === 0, problems };
}

export function readVersions() {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const manifest = JSON.parse(readFileSync(path.join(ROOT, 'src/manifest.json'), 'utf8'));
    return { pkg: pkg.version, manifest: manifest.version };
}

const isMain = process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
    const { pkg, manifest } = readVersions();
    const tag = normaliseTag(process.argv[2] || process.env.GITHUB_REF_NAME_OVERRIDE || null);

    const { ok, problems } = compareVersions({ manifest, pkg, tag });

    console.log(`package.json      ${pkg}`);
    console.log(`src/manifest.json ${manifest}`);
    console.log(`release tag       ${tag ? `v${tag}` : '(none supplied)'}`);

    if (ok) {
        console.log('\nVersions agree.');
        process.exit(0);
    }

    console.error('\nVersion mismatch:');
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('\nUpdate all of them together, then re-tag.');
    process.exit(1);
}
