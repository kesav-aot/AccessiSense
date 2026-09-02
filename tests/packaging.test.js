import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildZip, collectFiles } from '../scripts/package-extension.mjs';
import { validateChromeVersion, normaliseTag, compareVersions } from '../scripts/check-version.mjs';

describe('Chrome version rules', () => {
    it('accepts one to four dot-separated integers', () => {
        for (const v of ['1', '1.0', '1.1.0', '1.2.3.4']) {
            expect(validateChromeVersion(v).ok, v).toBe(true);
        }
    });

    it('rejects a semver prerelease, which Chrome will not load', () => {
        // The tempting tag for a beta, and it makes the manifest invalid.
        expect(validateChromeVersion('1.2.0-beta.1').ok).toBe(false);
        expect(validateChromeVersion('1.2.0-beta.1').reason).toMatch(/semver/);
    });

    it('rejects build metadata', () => {
        expect(validateChromeVersion('1.2.0+build7').ok).toBe(false);
    });

    it('rejects more than four parts', () => {
        expect(validateChromeVersion('1.2.3.4.5').ok).toBe(false);
    });

    it('rejects a part above 65535', () => {
        expect(validateChromeVersion('1.65536').ok).toBe(false);
    });

    it('rejects a leading zero, but allows a bare zero', () => {
        expect(validateChromeVersion('1.01').ok).toBe(false);
        expect(validateChromeVersion('1.0.0').ok).toBe(true);
    });

    it('rejects an empty version', () => {
        expect(validateChromeVersion('').ok).toBe(false);
        expect(validateChromeVersion(undefined).ok).toBe(false);
    });
});

describe('tag normalisation', () => {
    it('strips a refs/tags prefix and the v', () => {
        expect(normaliseTag('refs/tags/v1.2.3')).toBe('1.2.3');
        expect(normaliseTag('v1.2.3')).toBe('1.2.3');
        expect(normaliseTag('1.2.3')).toBe('1.2.3');
    });

    it('treats an empty ref as absent, so a non-tag build does not compare', () => {
        expect(normaliseTag('')).toBeNull();
        expect(normaliseTag(null)).toBeNull();
    });
});

describe('version consistency', () => {
    it('passes when all three agree', () => {
        expect(compareVersions({ manifest: '1.1.0', pkg: '1.1.0', tag: '1.1.0' }).ok).toBe(true);
    });

    it('catches a tag ahead of the manifest', () => {
        // The silent failure: Chrome installs 1.1.0 and no existing install updates.
        const result = compareVersions({ manifest: '1.1.0', pkg: '1.1.0', tag: '1.2.0' });
        expect(result.ok).toBe(false);
        expect(result.problems.join(' ')).toMatch(/would not update/);
    });

    it('catches package.json drifting from the manifest', () => {
        const result = compareVersions({ manifest: '1.1.0', pkg: '1.2.0' });
        expect(result.ok).toBe(false);
        expect(result.problems.join(' ')).toMatch(/package\.json says 1\.2\.0/);
    });

    it('does not require a tag on an untagged build', () => {
        expect(compareVersions({ manifest: '1.1.0', pkg: '1.1.0', tag: null }).ok).toBe(true);
    });

    it('reports a manifest version Chrome would reject', () => {
        const result = compareVersions({ manifest: '1.1.0-rc1', pkg: '1.1.0-rc1' });
        expect(result.ok).toBe(false);
        expect(result.problems.join(' ')).toMatch(/not valid for Chrome/);
    });

    it('the repository is currently consistent', async () => {
        const { readVersions } = await import('../scripts/check-version.mjs');
        const { pkg, manifest } = readVersions();
        expect(compareVersions({ manifest, pkg }).ok).toBe(true);
    });
});

describe('zip layout', () => {
    let dir;
    let zipPath;
    let extracted;

    beforeAll(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-src-'));
        fs.mkdirSync(path.join(dir, 'assets'));
        fs.mkdirSync(path.join(dir, 'src', 'popup'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ version: '9.9.9' }));
        fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log("x".repeat(4000));');
        fs.writeFileSync(path.join(dir, 'src', 'popup', 'index.html'), '<!doctype html><title>t</title>');
        // A tiny file, where deflate would grow it.
        fs.writeFileSync(path.join(dir, 'tiny.txt'), 'a');

        const zip = buildZip(dir, collectFiles(dir));
        zipPath = path.join(dir, 'out.zip');
        fs.writeFileSync(zipPath, zip);

        extracted = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-out-'));
        execFileSync('unzip', ['-q', zipPath, '-d', extracted]);
    });

    afterAll(() => {
        fs.rmSync(dir, { recursive: true, force: true });
        fs.rmSync(extracted, { recursive: true, force: true });
    });

    it('produces an archive the system unzip accepts', () => {
        const output = execFileSync('unzip', ['-t', zipPath], { encoding: 'utf8' });
        expect(output).toMatch(/No errors detected/);
    });

    it('puts manifest.json at the root, not inside a folder', () => {
        // `zip -r out.zip dist` yields dist/manifest.json, which the Web Store
        // rejects and which unzips into a nested folder.
        expect(fs.existsSync(path.join(extracted, 'manifest.json'))).toBe(true);
        expect(fs.existsSync(path.join(extracted, 'dist'))).toBe(false);
    });

    it('preserves the directory structure', () => {
        expect(fs.existsSync(path.join(extracted, 'assets', 'app.js'))).toBe(true);
        expect(fs.existsSync(path.join(extracted, 'src', 'popup', 'index.html'))).toBe(true);
    });

    it('round-trips content byte for byte', () => {
        for (const rel of ['manifest.json', 'assets/app.js', 'src/popup/index.html', 'tiny.txt']) {
            expect(
                fs.readFileSync(path.join(extracted, rel)).equals(fs.readFileSync(path.join(dir, rel))),
                rel
            ).toBe(true);
        }
    });

    it('uses forward slashes, so the archive is not Windows-specific', () => {
        const listing = execFileSync('unzip', ['-l', zipPath], { encoding: 'utf8' });
        expect(listing).toContain('src/popup/index.html');
        expect(listing).not.toContain('src\\popup');
    });

    it('stores rather than deflates a file deflate would grow', () => {
        // Method 0 for tiny.txt; asserted through a successful round-trip plus
        // the archive being smaller than naive deflation of everything.
        const listing = execFileSync('unzip', ['-lv', zipPath], { encoding: 'utf8' });
        const line = listing.split('\n').find((l) => l.includes('tiny.txt'));
        expect(line).toMatch(/Stored/);
    });

    it('is byte-identical for identical input', () => {
        const a = buildZip(dir, collectFiles(dir));
        const b = buildZip(dir, collectFiles(dir));
        expect(a.equals(b)).toBe(true);
    });

    it('lists files in a deterministic order', () => {
        // Directory read order is filesystem-dependent, so the archive would
        // otherwise differ between machines for identical input.
        const first = collectFiles(dir);
        const second = collectFiles(dir);
        expect(second).toEqual(first);

        // Entries within a directory are sorted, so the listing is predictable.
        const rootLevel = first.filter((f) => !f.includes('/'));
        expect(rootLevel).toEqual([...rootLevel].sort((a, b) => a.localeCompare(b)));
    });
});
