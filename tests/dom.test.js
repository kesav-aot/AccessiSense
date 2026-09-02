import { describe, it, expect, beforeEach } from 'vitest';
import {
    getSelector,
    getClassList,
    getAccessibleName,
    isKeyboardFocusable,
    isVisible,
    isExcluded,
    getImplicitRole,
} from '../src/utils/dom.js';

const html = (markup) => {
    document.body.innerHTML = markup;
    return document.body;
};

beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('lang');
});

describe('getClassList (F-17)', () => {
    it('does not throw on SVG elements', () => {
        // el.className is an SVGAnimatedString here, so `.split(' ')` used to
        // throw "className.split is not a function".
        html('<svg class="icon big"><circle r="1"/></svg>');
        const svg = document.querySelector('svg');
        expect(() => getClassList(svg)).not.toThrow();
        expect(getClassList(svg)).toEqual(['icon', 'big']);
    });

    it('reads HTML element classes', () => {
        html('<div class="a b c"></div>');
        expect(getClassList(document.querySelector('div'))).toEqual(['a', 'b', 'c']);
    });

    it('returns an empty array for unclassed elements', () => {
        html('<div></div>');
        expect(getClassList(document.querySelector('div'))).toEqual([]);
    });
});

describe('getSelector (F-17)', () => {
    it('escapes Tailwind class names into a valid selector', () => {
        html('<div class="w-1/2 hover:bg-blue-500 p-[10px]">x</div>');
        const el = document.querySelector('div');
        const sel = getSelector(el);
        // Must be a selector the browser can actually parse.
        expect(() => document.querySelectorAll(sel)).not.toThrow();
        expect(document.querySelector(sel)).toBe(el);
    });

    it('always resolves back to the same element', () => {
        html(`
            <ul><li>a</li><li>b</li><li>c</li></ul>
            <div class="dup">1</div><div class="dup">2</div>
        `);
        for (const el of document.querySelectorAll('li, div.dup')) {
            const sel = getSelector(el);
            expect(document.querySelector(sel), `selector ${sel}`).toBe(el);
        }
    });

    it('does not trust a duplicated id', () => {
        html('<p id="same">first</p><p id="same">second</p>');
        const second = document.querySelectorAll('p')[1];
        const sel = getSelector(second);
        expect(document.querySelector(sel)).toBe(second);
    });

    it('produces a valid selector for SVG', () => {
        html('<svg class="chart"><rect/></svg>');
        const svg = document.querySelector('svg');
        expect(() => document.querySelectorAll(getSelector(svg))).not.toThrow();
    });

    it('returns a selector even for a bare element', () => {
        html('<section><article></article></section>');
        const el = document.querySelector('article');
        expect(document.querySelector(getSelector(el))).toBe(el);
    });
});

describe('getAccessibleName (F-11)', () => {
    it('reads aria-labelledby, which outranks everything else', () => {
        html('<span id="lbl">Close dialog</span><a href="#" aria-labelledby="lbl"><svg/></a>');
        expect(getAccessibleName(document.querySelector('a'))).toBe('Close dialog');
    });

    it('joins multiple aria-labelledby references', () => {
        html('<span id="a">Delete</span><span id="b">item 3</span><button aria-labelledby="a b"></button>');
        expect(getAccessibleName(document.querySelector('button'))).toBe('Delete item 3');
    });

    it('prefers aria-labelledby over aria-label', () => {
        html('<span id="l">From labelledby</span><button aria-labelledby="l" aria-label="From label"></button>');
        expect(getAccessibleName(document.querySelector('button'))).toBe('From labelledby');
    });

    it('falls back to aria-label', () => {
        html('<button aria-label="Search"></button>');
        expect(getAccessibleName(document.querySelector('button'))).toBe('Search');
    });

    it('reads nested image alt as part of the contents', () => {
        html('<a href="/x"><img src="i.png" alt="Home page"></a>');
        expect(getAccessibleName(document.querySelector('a'))).toBe('Home page');
    });

    it('reads an associated label for a form control', () => {
        html('<label for="e">Email address</label><input id="e">');
        expect(getAccessibleName(document.querySelector('input'))).toBe('Email address');
    });

    it('reads a wrapping label', () => {
        html('<label>Phone <input></label>');
        expect(getAccessibleName(document.querySelector('input'))).toBe('Phone');
    });

    it('reads an svg <title>', () => {
        html('<svg><title>Bar chart</title></svg>');
        expect(getAccessibleName(document.querySelector('svg'))).toBe('Bar chart');
    });

    it('ignores aria-hidden descendants', () => {
        html('<button>Save<span aria-hidden="true">check</span></button>');
        expect(getAccessibleName(document.querySelector('button'))).toBe('Save');
    });

    it('returns empty for a genuinely unnamed control', () => {
        html('<button></button>');
        expect(getAccessibleName(document.querySelector('button'))).toBe('');
    });

    it('treats alt="" as an intentional decorative name', () => {
        html('<img src="x.png" alt="">');
        expect(getAccessibleName(document.querySelector('img'))).toBeTruthy();
    });
});

describe('isKeyboardFocusable (F-10)', () => {
    it('recognises a native button with no tabindex attribute', () => {
        // Reading the *attribute* reported this as "not in the tab sequence"
        // at critical severity.
        html('<button role="button">Go</button>');
        expect(isKeyboardFocusable(document.querySelector('button'))).toBe(true);
    });

    it('recognises an anchor with href', () => {
        html('<a role="link" href="/x">x</a>');
        expect(isKeyboardFocusable(document.querySelector('a'))).toBe(true);
    });

    it('rejects tabindex="-1"', () => {
        html('<div role="button" tabindex="-1">x</div>');
        expect(isKeyboardFocusable(document.querySelector('div'))).toBe(false);
    });

    it('rejects a div with no tabindex', () => {
        html('<div role="button">x</div>');
        expect(isKeyboardFocusable(document.querySelector('div'))).toBe(false);
    });

    it('accepts tabindex="0"', () => {
        html('<div role="button" tabindex="0">x</div>');
        expect(isKeyboardFocusable(document.querySelector('div'))).toBe(true);
    });

    it('rejects a disabled control', () => {
        html('<button disabled>x</button>');
        expect(isKeyboardFocusable(document.querySelector('button'))).toBe(false);
    });
});

describe('isVisible (F-33)', () => {
    it('does not rely on offsetParent, so fixed elements count as visible', () => {
        // offsetParent is null for position:fixed, which excluded fixed nav
        // bars and skip links from every keyboard test.
        html('<a href="#main" style="position:fixed;top:0">Skip to content</a>');
        expect(isVisible(document.querySelector('a'))).toBe(true);
    });

    it('rejects display:none', () => {
        html('<div style="display:none">x</div>');
        expect(isVisible(document.querySelector('div'))).toBe(false);
    });

    it('rejects visibility:hidden', () => {
        html('<div style="visibility:hidden">x</div>');
        expect(isVisible(document.querySelector('div'))).toBe(false);
    });

    it('rejects aria-hidden subtrees', () => {
        html('<div aria-hidden="true"><button>x</button></div>');
        expect(isVisible(document.querySelector('button'))).toBe(false);
    });
});

describe('isExcluded', () => {
    it('excludes the extension root and its descendants', () => {
        html('<div id="accessisense-root"><button>internal</button></div>');
        expect(isExcluded(document.querySelector('button'))).toBe(true);
    });

    it('does not exclude ordinary page content', () => {
        html('<div id="app"><button>page</button></div>');
        expect(isExcluded(document.querySelector('button'))).toBe(false);
    });
});

describe('getImplicitRole', () => {
    it('gives an anchor a link role only when it has href', () => {
        html('<a href="/x">a</a><a>b</a>');
        const [withHref, without] = document.querySelectorAll('a');
        expect(getImplicitRole(withHref)).toBe('link');
        expect(getImplicitRole(without)).toBeNull();
    });

    it('maps landmark elements', () => {
        html('<nav></nav><main></main>');
        expect(getImplicitRole(document.querySelector('nav'))).toBe('navigation');
        expect(getImplicitRole(document.querySelector('main'))).toBe('main');
    });
});
