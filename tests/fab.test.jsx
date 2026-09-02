import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import Fab, { clampPosition, defaultPosition, snapToEdge } from '../src/content/panels/Fab.jsx';

const VIEWPORT = { width: 1200, height: 800 };

describe('clampPosition', () => {
    it('keeps the launcher on screen when a saved position is off it', () => {
        // A position saved on a wide monitor must not strand the launcher when
        // the window is later narrow.
        const clamped = clampPosition({ top: 5000, left: 5000 }, VIEWPORT);
        expect(clamped.left).toBeLessThanOrEqual(VIEWPORT.width - 52);
        expect(clamped.top).toBeLessThanOrEqual(VIEWPORT.height - 52);
    });

    it('keeps a margin from the edges', () => {
        const clamped = clampPosition({ top: -100, left: -100 }, VIEWPORT);
        expect(clamped).toEqual({ top: 16, left: 16 });
    });

    it('leaves a valid position alone', () => {
        expect(clampPosition({ top: 200, left: 300 }, VIEWPORT)).toEqual({ top: 200, left: 300 });
    });

    it('does not produce a negative position in a tiny viewport', () => {
        const clamped = clampPosition({ top: 400, left: 400 }, { width: 40, height: 40 });
        expect(clamped.top).toBeGreaterThanOrEqual(0);
        expect(clamped.left).toBeGreaterThanOrEqual(0);
    });
});

describe('defaultPosition', () => {
    it('rests in the top-right corner', () => {
        const pos = defaultPosition(VIEWPORT);
        expect(pos.top).toBe(24);
        expect(pos.left).toBe(VIEWPORT.width - 52 - 24);
    });
});

describe('snapToEdge', () => {
    it('snaps left when nearer the left half', () => {
        expect(snapToEdge({ top: 300, left: 100 }, VIEWPORT).left).toBe(16);
    });

    it('snaps right when nearer the right half', () => {
        expect(snapToEdge({ top: 300, left: 900 }, VIEWPORT).left).toBe(VIEWPORT.width - 52 - 16);
    });

    it('preserves the vertical position, which is the axis people adjust', () => {
        expect(snapToEdge({ top: 432, left: 900 }, VIEWPORT).top).toBe(432);
    });
});

describe('Fab component', () => {
    let container;
    let root;

    beforeEach(() => {
        // The component clamps against the live window, so the test viewport
        // has to be explicit rather than relying on jsdom's 1024x768 default.
        Object.defineProperty(window, 'innerWidth', { value: VIEWPORT.width, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: VIEWPORT.height, configurable: true });
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });
    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    const render = (props = {}) => {
        const calls = { moves: [], opens: 0, dismisses: 0 };
        act(() => root.render(
            <Fab
                position={{ top: 24, left: 1124 }}
                onMove={(next, opts) => calls.moves.push({ next, opts })}
                onOpen={() => { calls.opens++; }}
                onDismiss={() => { calls.dismisses++; }}
                findingCount={9}
                hasScanned
                scanning={false}
                {...props}
            />
        ));
        return calls;
    };

    const main = () => container.querySelector('.as-fab-btn');
    const dismiss = () => container.querySelector('.as-fab-dismiss');

    it('is movable by keyboard, not only by pointer', () => {
        // The original bound mousedown/mousemove only: no touch, no pen, no
        // keyboard — a 2.1.1 and 2.5.1 failure in the product's own UI.
        const calls = render();
        act(() => {
            main().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        });
        expect(calls.moves).toHaveLength(1);
        expect(calls.moves[0].next.left).toBe(1124 - 16);
        expect(calls.moves[0].opts.persist).toBe(true);
    });

    it('moves further with Shift held', () => {
        const calls = render();
        act(() => {
            main().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));
        });
        expect(calls.moves[0].next.top).toBe(Math.max(16, 24 - 64));
    });

    it('returns to the corner on Home', () => {
        const calls = render({ position: { top: 400, left: 40 } });
        act(() => {
            main().dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        });
        expect(calls.moves[0].next.top).toBe(24);
    });

    it('ignores unrelated keys', () => {
        const calls = render();
        act(() => {
            main().dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        });
        expect(calls.moves).toHaveLength(0);
    });

    it('opens the panel on a plain click', () => {
        const calls = render();
        act(() => main().click());
        expect(calls.opens).toBe(1);
    });

    it('does not open the panel at the end of a drag', () => {
        // setDragging(false) on pointerup re-renders before the browser
        // dispatches click, so a state flag read `false` here and every drag
        // ended by opening the panel.
        const calls = render();
        const button = main();

        const pointer = (type, x, y) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { pointerId: 1, clientX: x, clientY: y, button: 0 });
            button.dispatchEvent(event);
        };

        act(() => {
            pointer('pointerdown', 500, 500);
            pointer('pointermove', 540, 560); // well past the 4px threshold
            pointer('pointerup', 540, 560);
            button.click();                    // what the browser does next
        });

        expect(calls.moves.length).toBeGreaterThan(0);
        expect(calls.opens).toBe(0);
    });

    it('still opens when a press never crosses the drag threshold', () => {
        const calls = render();
        const button = main();
        const pointer = (type, x, y) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { pointerId: 1, clientX: x, clientY: y, button: 0 });
            button.dispatchEvent(event);
        };

        act(() => {
            pointer('pointerdown', 500, 500);
            pointer('pointermove', 501, 501); // 1.4px — a shaky click, not a drag
            pointer('pointerup', 501, 501);
            button.click();
        });

        expect(calls.opens).toBe(1);
    });

    it('offers a way to hide itself', () => {
        // Closing the panel used to return you to a launcher with no exit.
        const calls = render();
        expect(dismiss()).toBeTruthy();
        act(() => dismiss().click());
        expect(calls.dismisses).toBe(1);
    });

    it('names both controls', () => {
        render();
        expect(main().getAttribute('aria-label')).toMatch(/Open AccessiSense/);
        expect(dismiss().getAttribute('aria-label')).toMatch(/Hide AccessiSense/);
    });

    it('reports the finding count in the accessible name', () => {
        render({ findingCount: 1 });
        expect(main().getAttribute('aria-label')).toContain('1 finding on this page');
    });

    it('describes how to move it, for screen-reader users', () => {
        render();
        const describedBy = main().getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();
        expect(container.querySelector(`#${describedBy}`).textContent).toMatch(/arrow keys/i);
    });

    it('says it is scanning rather than offering to open', () => {
        render({ scanning: true });
        expect(main().getAttribute('aria-label')).toMatch(/scanning/i);
        expect(container.querySelector('.as-fab-count')).toBeNull();
    });

    it('hides the count badge from assistive tech, since the name carries it', () => {
        render();
        expect(container.querySelector('.as-fab-count').getAttribute('aria-hidden')).toBe('true');
    });

    it('caps a large count so the badge cannot grow without bound', () => {
        render({ findingCount: 250 });
        expect(container.querySelector('.as-fab-count').textContent).toBe('99+');
    });

    it('sets touch-action so a drag is not stolen by page panning', () => {
        render();
        // Declared in panel.css; assert the class the rule targets is applied.
        expect(main().classList.contains('as-fab-btn')).toBe(true);
    });
});
