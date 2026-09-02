/**
 * The floating launcher.
 *
 * Three things it has to do, and the reasons they are not obvious:
 *
 * 1. **Move.** It sits on top of somebody else's page, so it will eventually
 *    cover the thing you need to look at. The original was draggable with
 *    `mousedown`/`mousemove`, which meant no touch, no pen, and no keyboard —
 *    a 2.1.1 and 2.5.1 failure in the product's own UI. This uses pointer
 *    events and arrow keys.
 *
 * 2. **Go away.** There was no way to dismiss it: closing the panel returned
 *    you to a launcher with no exit. Now it can be hidden for the page, and the
 *    announcement says how to bring it back.
 *
 * 3. **Stay clickable.** A draggable button must still be a button. A movement
 *    threshold separates a drag from a click, so a slightly shaky click still
 *    opens the panel instead of nudging the launcher and doing nothing.
 */

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

const EDGE_MARGIN = 16;
const FAB_SIZE = 52;
/** Pointer travel, in px, before a press becomes a drag rather than a click. */
const DRAG_THRESHOLD = 4;
const NUDGE = 16;
const NUDGE_LARGE = 64;

/** Keep the launcher fully on screen, whatever the window does. */
export function clampPosition(pos, viewport, size = FAB_SIZE) {
    const maxTop = Math.max(EDGE_MARGIN, viewport.height - size - EDGE_MARGIN);
    const maxLeft = Math.max(EDGE_MARGIN, viewport.width - size - EDGE_MARGIN);
    return {
        top: Math.min(Math.max(EDGE_MARGIN, pos.top), maxTop),
        left: Math.min(Math.max(EDGE_MARGIN, pos.left), maxLeft),
    };
}

/** The default resting place: top-right, clear of most page chrome. */
export function defaultPosition(viewport, size = FAB_SIZE) {
    return clampPosition(
        { top: 24, left: viewport.width - size - 24 },
        viewport,
        size
    );
}

/**
 * Snap to whichever side edge is nearer.
 * A launcher parked mid-page covers content; parked against an edge it reads as
 * furniture. Vertical position is left alone — that is the axis people use to
 * get it out of the way of a specific element.
 */
export function snapToEdge(pos, viewport, size = FAB_SIZE) {
    const centre = pos.left + size / 2;
    const left = centre < viewport.width / 2
        ? EDGE_MARGIN
        : viewport.width - size - EDGE_MARGIN;
    return clampPosition({ top: pos.top, left }, viewport, size);
}

export default function Fab({
    position,
    onMove,
    onOpen,
    onDismiss,
    findingCount,
    hasScanned,
    scanning,
}) {
    const [dragging, setDragging] = useState(false);
    const [hintVisible, setHintVisible] = useState(false);
    const dragRef = useRef(null);
    /**
     * Set the moment a drag is recognised, cleared by the click that follows.
     *
     * This cannot be the `dragging` state: `setDragging(false)` on pointerup
     * re-renders before the browser dispatches `click`, so the click handler
     * read `dragging === false` and opened the panel at the end of every drag.
     * A ref is written and read synchronously, so there is no window for the
     * two to disagree.
     */
    const suppressClickRef = useRef(false);
    const buttonRef = useRef(null);
    const helpId = useId();

    const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

    // ---------- Pointer drag ----------
    const onPointerDown = useCallback((event) => {
        // Primary button / single touch only.
        if (event.button !== 0) return;

        const start = { x: event.clientX, y: event.clientY };
        dragRef.current = {
            pointerId: event.pointerId,
            start,
            origin: { ...position },
            moved: false,
        };

        // Capture so the drag survives the pointer leaving the button, and so
        // the page underneath never sees these events.
        event.currentTarget.setPointerCapture?.(event.pointerId);
    }, [position]);

    const onPointerMove = useCallback((event) => {
        const drag = dragRef.current;
        if (!drag || event.pointerId !== drag.pointerId) return;

        const dx = event.clientX - drag.start.x;
        const dy = event.clientY - drag.start.y;

        if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

        if (!drag.moved) {
            drag.moved = true;
            setDragging(true);
        }

        event.preventDefault();
        onMove(clampPosition(
            { top: drag.origin.top + dy, left: drag.origin.left + dx },
            viewport()
        ), { persist: false });
    }, [onMove]);

    const endDrag = useCallback((event) => {
        const drag = dragRef.current;
        if (!drag || (event && event.pointerId !== drag.pointerId)) return;
        dragRef.current = null;

        if (drag.moved) {
            // Swallow the click the browser is about to dispatch for this press.
            suppressClickRef.current = true;
            setDragging(false);
            onMove(snapToEdge(position, viewport()), { persist: true, announce: true });
        }
    }, [onMove, position]);

    /** A press that never crossed the threshold is a click, not a drag. */
    const onClick = useCallback(() => {
        if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
        }
        onOpen();
    }, [onOpen]);

    // ---------- Keyboard movement ----------
    const onKeyDown = useCallback((event) => {
        const step = event.shiftKey ? NUDGE_LARGE : NUDGE;
        let next = null;

        switch (event.key) {
            case 'ArrowUp': next = { ...position, top: position.top - step }; break;
            case 'ArrowDown': next = { ...position, top: position.top + step }; break;
            case 'ArrowLeft': next = { ...position, left: position.left - step }; break;
            case 'ArrowRight': next = { ...position, left: position.left + step }; break;
            case 'Home': next = defaultPosition(viewport()); break;
            default: return;
        }

        event.preventDefault();
        event.stopPropagation();
        onMove(clampPosition(next, viewport()), { persist: true, announce: true });
    }, [position, onMove]);

    // Re-clamp when the window changes, so a resize cannot strand it offscreen.
    useEffect(() => {
        const onResize = () => {
            const clamped = clampPosition(position, viewport());
            if (clamped.top !== position.top || clamped.left !== position.left) {
                onMove(clamped, { persist: true });
            }
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [position, onMove]);

    const showLabel = hintVisible || dragging;

    return (
        <div
            className={`as-fab ${dragging ? 'is-dragging' : ''}`}
            style={{ top: `${position.top}px`, left: `${position.left}px` }}
            onPointerEnter={() => setHintVisible(true)}
            onPointerLeave={() => setHintVisible(false)}
            onFocus={() => setHintVisible(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setHintVisible(false);
            }}
        >
            <div className="as-fab-cluster">
                {/* Inside the cluster and absolutely positioned: as a flex
                    sibling it re-flowed the row on hover and moved the button
                    out from under the pointer. */}
                <span
                    className="as-fab-hint"
                    data-side={position.left > window.innerWidth / 2 ? 'left' : 'right'}
                    hidden={!showLabel}
                >
                    {dragging ? 'Release to dock' : 'AccessiSense'}
                </span>

                <button
                    ref={buttonRef}
                    type="button"
                    className="as-fab-btn"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onClick={onClick}
                    onKeyDown={onKeyDown}
                    aria-describedby={helpId}
                    aria-label={
                        scanning
                            ? 'AccessiSense is scanning this page'
                            : hasScanned
                                ? `Open AccessiSense. ${findingCount} finding${findingCount === 1 ? '' : 's'} on this page.`
                                : 'Open AccessiSense and scan this page'
                    }
                >
                    <span aria-hidden="true" className="as-fab-glyph">A</span>
                    {scanning ? <span className="as-fab-spinner" aria-hidden="true" /> : null}
                    {hasScanned && findingCount > 0 && !scanning ? (
                        <span className="as-fab-count" aria-hidden="true">
                            {findingCount > 99 ? '99+' : findingCount}
                        </span>
                    ) : null}
                </button>

                {/* Dismissal was missing entirely: closing the panel left you at a
                    launcher with no exit. */}
                <button
                    type="button"
                    className="as-fab-dismiss"
                    onClick={onDismiss}
                    aria-label="Hide AccessiSense on this page"
                    title="Hide on this page"
                >
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>

            <span id={helpId} className="as-sr-only">
                Drag to move, or use the arrow keys. Hold Shift for larger steps,
                or press Home to return it to the corner.
            </span>
        </div>
    );
}
