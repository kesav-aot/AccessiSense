import { describe, it, expect, beforeEach } from 'vitest';
import { findJSON, parseModelJson, validateRemediation, stripFences } from '../src/background/ai/json.js';
import {
    redactUrl,
    redactElementHtml,
    redactPageContext,
    summariseIssuesForModel,
} from '../src/background/ai/redact.js';
import { parseImagePayload, PROVIDERS, AUTO_ORDER } from '../src/background/ai/providers.js';
import { bytesToBase64, buildFilename } from '../src/background/download.js';

beforeEach(() => { document.body.innerHTML = ''; });

describe('findJSON (F-44)', () => {
    it('stops at the first complete object, not the last brace in the response', () => {
        // The greedy /\{[\s\S]*\}/ used by two providers swallowed trailing prose.
        const text = 'Here you go: {"a":1} and some notes about {braces} afterwards.';
        expect(findJSON(text)).toBe('{"a":1}');
    });

    it('is not confused by a brace inside a string literal', () => {
        // Brace counting without string tracking truncated here.
        const text = '{"fix":"<div onclick=\\"f({a:1})\\">x</div>","ok":true}';
        expect(JSON.parse(findJSON(text))).toEqual({
            fix: '<div onclick="f({a:1})">x</div>',
            ok: true,
        });
    });

    it('handles escaped quotes', () => {
        const text = '{"s":"a \\" b"}';
        expect(JSON.parse(findJSON(text)).s).toBe('a " b');
    });

    it('handles nested objects', () => {
        const text = 'x {"a":{"b":{"c":1}}} y';
        expect(JSON.parse(findJSON(text))).toEqual({ a: { b: { c: 1 } } });
    });

    it('finds arrays too', () => {
        expect(findJSON('result: [1,2,3] done')).toBe('[1,2,3]');
    });

    it('returns null when there is no JSON', () => {
        expect(findJSON('no json here')).toBeNull();
    });

    it('returns null for an object that never closes', () => {
        expect(findJSON('{ "a": 1')).toBeNull();
    });

    it('skips an unclosed brace and finds a complete object later in the text', () => {
        expect(findJSON('note { unclosed ... then {"a":1}')).toBe('{"a":1}');
    });
});

describe('stripFences', () => {
    it('removes a json code fence', () => {
        expect(stripFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    });

    it('leaves unfenced text alone', () => {
        expect(stripFences('{"a":1}')).toBe('{"a":1}');
    });
});

describe('parseModelJson', () => {
    it('parses a clean response', () => {
        const res = parseModelJson('{"explanation":"x"}');
        expect(res.ok).toBe(true);
        expect(res.data.explanation).toBe('x');
    });

    it('parses a fenced response', () => {
        expect(parseModelJson('```json\n{"a":1}\n```').ok).toBe(true);
    });

    it('reports a truncated response as such, rather than a generic error', () => {
        const res = parseModelJson('{"explanation":"a long answer that got cut');
        expect(res.ok).toBe(false);
        expect(res.reason).toMatch(/cut off|token limit/i);
    });

    it('reports prose with no JSON, instead of returning it as the answer', () => {
        // Previously this became `{explanation: rawText}`, so a refusal or an
        // error message was displayed as if it were the explanation.
        const res = parseModelJson('I cannot help with that.');
        expect(res.ok).toBe(false);
        expect(res.raw).toBe('I cannot help with that.');
    });

    it('reports an empty response', () => {
        expect(parseModelJson('').ok).toBe(false);
        expect(parseModelJson(null).ok).toBe(false);
    });
});

describe('validateRemediation (F-05)', () => {
    it('refuses whole-element replacement', () => {
        const res = validateRemediation({ type: 'replaceElement', target: 'div', html: '<div>x</div>' });
        expect(res.ok).toBe(false);
        expect(res.reason).toMatch(/not applied automatically/i);
    });

    it('refuses an on* event attribute', () => {
        const res = validateRemediation({ type: 'setAttribute', target: 'button', attribute: 'onclick', value: 'alert(1)' });
        expect(res.ok).toBe(false);
    });

    it('refuses a style attribute', () => {
        expect(validateRemediation({ type: 'setAttribute', target: 'div', attribute: 'style', value: 'display:none' }).ok).toBe(false);
    });

    it('refuses a javascript: URL', () => {
        const res = validateRemediation({ type: 'setAttribute', target: 'a', attribute: 'href', value: 'javascript:alert(1)' });
        expect(res.ok).toBe(false);
        expect(res.reason).toMatch(/script or data URL/i);
    });

    it('accepts an alt attribute', () => {
        const res = validateRemediation({ type: 'setAttribute', target: 'img#hero', attribute: 'alt', value: 'A dog' });
        expect(res.ok).toBe(true);
        expect(res.value.value).toBe('A dog');
    });

    it('accepts aria-label', () => {
        expect(validateRemediation({ type: 'setAttribute', target: 'button', attribute: 'aria-label', value: 'Close' }).ok).toBe(true);
    });

    it('accepts setText', () => {
        expect(validateRemediation({ type: 'setText', target: 'a.more', value: 'Read the annual report' }).ok).toBe(true);
    });

    it('requires a target selector', () => {
        expect(validateRemediation({ type: 'setAttribute', attribute: 'alt', value: 'x' }).ok).toBe(false);
    });

    it('rejects an implausibly long value', () => {
        const res = validateRemediation({ type: 'setText', target: 'p', value: 'x'.repeat(5000) });
        expect(res.ok).toBe(false);
    });

    it('rejects a malformed attribute name', () => {
        expect(validateRemediation({ type: 'setAttribute', target: 'div', attribute: '2bad!', value: 'x' }).ok).toBe(false);
    });

    it('rejects a null remediation without throwing', () => {
        expect(validateRemediation(null).ok).toBe(false);
    });
});

describe('redactUrl (F-18)', () => {
    it('strips query parameter values', () => {
        const out = redactUrl('https://app.example.com/orders?token=abc123&customer=jane@x.com');
        expect(out).not.toContain('abc123');
        expect(out).not.toContain('jane@x.com');
        expect(out).toContain('app.example.com/orders');
    });

    it('marks sensitive parameter names as redacted', () => {
        expect(redactUrl('https://x.com/?access_token=t')).toContain('redacted');
    });

    it('keeps parameter names, which help identify the page', () => {
        expect(redactUrl('https://x.com/p?page=3')).toContain('page');
    });

    it('strips the fragment', () => {
        expect(redactUrl('https://x.com/p#section-secret')).not.toContain('section-secret');
    });

    it('strips embedded credentials', () => {
        const out = redactUrl('https://user:pass@x.com/p');
        expect(out).not.toContain('pass');
    });

    it('handles an unparseable URL without throwing', () => {
        expect(() => redactUrl('not a url ?a=b')).not.toThrow();
        expect(redactUrl('not a url ?a=b')).not.toContain('a=b');
    });

    it('can reduce to origin only', () => {
        expect(redactUrl('https://x.com/deep/path', { keepPath: false })).toBe('https://x.com');
    });
});

describe('redactElementHtml (F-18)', () => {
    it('removes input values', () => {
        document.body.innerHTML = '<input type="text" value="4111111111111111" name="card">';
        const out = redactElementHtml(document.querySelector('input'));
        expect(out).not.toContain('4111111111111111');
        expect(out).toContain('name="card"');
    });

    it('keeps the attributes an accessibility rule needs', () => {
        document.body.innerHTML = '<button id="save" class="btn" aria-label="Save" role="button" disabled>Save</button>';
        const out = redactElementHtml(document.querySelector('button'));
        for (const attr of ['id="save"', 'class="btn"', 'aria-label="Save"', 'role="button"', 'disabled']) {
            expect(out).toContain(attr);
        }
    });

    it('truncates long text content', () => {
        document.body.innerHTML = `<p>${'secret detail '.repeat(40)}</p>`;
        const out = redactElementHtml(document.querySelector('p'));
        expect(out).toMatch(/\[\d+ chars\]/);
        expect(out.length).toBeLessThan(300);
    });

    it('drops values of unrecognised attributes but keeps their names', () => {
        document.body.innerHTML = '<div data-customer-ssn="123-45-6789">x</div>';
        const out = redactElementHtml(document.querySelector('div'));
        expect(out).not.toContain('123-45-6789');
        expect(out).toContain('data-customer-ssn');
    });

    it('redacts URLs inside href', () => {
        document.body.innerHTML = '<a href="https://x.com/p?token=abc">link</a>';
        const out = redactElementHtml(document.querySelector('a'));
        expect(out).not.toContain('abc');
    });

    it('respects the length cap', () => {
        document.body.innerHTML = `<div>${'<span>x</span>'.repeat(500)}</div>`;
        const out = redactElementHtml(document.querySelector('div'), { maxLength: 400 });
        expect(out.length).toBeLessThanOrEqual(401);
    });

    it('handles void elements without emitting a closing tag', () => {
        document.body.innerHTML = '<img src="a.png" alt="A">';
        expect(redactElementHtml(document.querySelector('img'))).not.toContain('</img>');
    });
});

describe('redactPageContext', () => {
    it('redacts the url and truncates the title', () => {
        const out = redactPageContext({
            url: 'https://app.x.com/a?session=xyz',
            title: 'Invoice 4102 — '.repeat(20),
        });
        expect(out.url).not.toContain('xyz');
        expect(out.title.length).toBeLessThanOrEqual(81);
    });
});

describe('summariseIssuesForModel', () => {
    it('sends only counts, never node markup', () => {
        const issues = [{
            id: 'image-alt',
            impact: 'critical',
            wcagLevel: 'A',
            nodes: [{ html: '<img src="/private/user-photo.jpg">' }],
            description: 'long text',
        }];
        const out = summariseIssuesForModel(issues);
        expect(JSON.stringify(out)).not.toContain('user-photo');
        expect(out[0]).toEqual({ id: 'image-alt', impact: 'critical', level: 'A', count: 1, needsReview: false });
    });

    it('caps the list', () => {
        const many = Array.from({ length: 100 }, (_, i) => ({ id: `r${i}`, nodes: [] }));
        expect(summariseIssuesForModel(many, 40)).toHaveLength(40);
    });
});

describe('parseImagePayload (F-45)', () => {
    it('reads the real mime type from a data URL instead of assuming JPEG', () => {
        const res = parseImagePayload('data:image/png;base64,AAAA');
        expect(res.mimeType).toBe('image/png');
        expect(res.data).toBe('AAAA');
    });

    it('reads webp', () => {
        expect(parseImagePayload('data:image/webp;base64,AAAA').mimeType).toBe('image/webp');
    });

    it('defaults bare base64 to png, which is what captureVisibleTab returns', () => {
        expect(parseImagePayload('AAAA').mimeType).toBe('image/png');
    });

    it('rejects empty input', () => {
        expect(parseImagePayload('').ok).toBe(false);
    });
});

describe('provider capabilities (F-04, F-46)', () => {
    it('declares vision support honestly', () => {
        expect(PROVIDERS.gemini.supportsVision).toBe(true);
        // Bytez used to expose an alt-text function that never sent the image.
        expect(PROVIDERS.bytez.supportsVision).toBe(false);
        expect(PROVIDERS.groq.supportsVision).toBe(false);
    });

    it('gives every non-vision provider an explanatory note', () => {
        for (const p of Object.values(PROVIDERS)) {
            if (!p.supportsVision) expect(p.visionNote, p.id).toBeTruthy();
        }
    });

    it('has an auto chain covering all four providers, matching the UI label', () => {
        expect(AUTO_ORDER).toEqual(['gemini', 'groq', 'openrouter', 'bytez']);
        expect(AUTO_ORDER).toHaveLength(Object.keys(PROVIDERS).length);
    });

    it('gives every provider a distinct storage key and a key URL', () => {
        const keys = Object.values(PROVIDERS).map((p) => p.storageKey);
        expect(new Set(keys).size).toBe(keys.length);
        for (const p of Object.values(PROVIDERS)) expect(p.keyUrl, p.id).toBeTruthy();
    });
});

describe('download encoding (F-16)', () => {
    it('encodes large payloads without quadratic string building', () => {
        const bytes = new TextEncoder().encode('x'.repeat(200_000));
        const started = Date.now();
        const b64 = bytesToBase64(bytes);
        expect(b64.length).toBeGreaterThan(0);
        expect(atob(b64).length).toBe(200_000);
        expect(Date.now() - started).toBeLessThan(2000);
    });

    it('round-trips multi-byte characters', () => {
        const text = 'café 日本語 🎯';
        const b64 = bytesToBase64(new TextEncoder().encode(text));
        const back = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
        expect(back).toBe(text);
    });

    it('builds a filesystem-safe filename', () => {
        const name = buildFilename('accessisense-audit', 'html');
        expect(name).toMatch(/^accessisense-audit-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.html$/);
        expect(name).not.toContain(':');
    });
});
