/**
 * Design tokens — the single source of truth for colour, type and severity.
 *
 * Consumed by:
 *   - tailwind.config.js (theme.extend), so utility classes and JS agree
 *   - the sidebar and popup components
 *   - both HTML report generators, via cssVariables()
 *   - the CSV export, via SEVERITY[...].label
 *
 * Before this existed the same values lived in four places (Tailwind classes,
 * inline style objects, hex literals in wcagConfig.js, and inline <style>
 * blocks in the report generators) which is why the panel rendered `minor`
 * yellow while the report rendered it blue.
 */

/** Brand + neutral palette. */
export const COLORS = {
    brand: '#2563eb',
    brandDark: '#1d4ed8',
    brandSoft: '#eff6ff',
    accent: '#4f46e5',

    // Text: slate-400 (#94a3b8) failed 1.4.3 against white at ~3.1:1.
    // slate-600 is 5.9:1; slate-500 is 4.8:1 — both pass for body text.
    ink: '#0f172a',
    inkMuted: '#475569',
    inkSubtle: '#64748b',

    surface: '#ffffff',
    surfaceMuted: '#f8fafc',
    surfaceSunken: '#f1f5f9',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',

    focusRing: '#2563eb',
};

/**
 * Severity scale. Every consumer reads `label` and `glyph` alongside `color`
 * so severity is never communicated by colour alone (WCAG 1.4.1).
 *
 * `weight` drives the risk index in wcagConfig.calculateRiskIndex().
 */
export const SEVERITY = {
    critical: {
        label: 'Critical',
        glyph: '▲',
        weight: 10,
        color: '#b91c1c',
        onColor: '#ffffff',
        wash: '#fef2f2',
        borderColor: '#fecaca',
        textColor: '#b91c1c',
        rank: 0,
    },
    serious: {
        label: 'Serious',
        glyph: '■',
        weight: 6,
        color: '#c2410c',
        onColor: '#ffffff',
        wash: '#fff7ed',
        borderColor: '#fed7aa',
        textColor: '#c2410c',
        rank: 1,
    },
    moderate: {
        label: 'Moderate',
        glyph: '◆',
        weight: 3,
        color: '#a16207',
        onColor: '#ffffff',
        wash: '#fefce8',
        borderColor: '#fde68a',
        textColor: '#a16207',
        rank: 2,
    },
    minor: {
        label: 'Minor',
        glyph: '●',
        weight: 1,
        color: '#0369a1',
        onColor: '#ffffff',
        wash: '#f0f9ff',
        borderColor: '#bae6fd',
        textColor: '#0369a1',
        rank: 3,
    },
    review: {
        label: 'Needs review',
        glyph: '?',
        weight: 2,
        color: '#6d28d9',
        onColor: '#ffffff',
        wash: '#f5f3ff',
        borderColor: '#ddd6fe',
        textColor: '#6d28d9',
        rank: 4,
    },
};

/** Fallback for an unrecognised or missing impact value. */
export const SEVERITY_FALLBACK = {
    label: 'Unknown',
    glyph: '•',
    weight: 1,
    color: COLORS.inkSubtle,
    onColor: '#ffffff',
    wash: COLORS.surfaceSunken,
    borderColor: COLORS.border,
    textColor: COLORS.inkMuted,
    rank: 5,
};

/**
 * Resolve an issue to its severity token.
 * `resultType: 'incomplete'` maps to the `review` tier regardless of impact,
 * so needs-review findings are visually distinct instead of being identified
 * by a "[Needs Review]" prefix embedded in the rule text.
 * @param {{impact?: string, resultType?: string}} issue
 */
export function severityOf(issue) {
    if (!issue) return SEVERITY_FALLBACK;
    if (issue.resultType === 'incomplete') return SEVERITY.review;
    return SEVERITY[issue.impact] || SEVERITY_FALLBACK;
}

/** Severity keys in fix-first order. */
export const SEVERITY_ORDER = Object.keys(SEVERITY).sort(
    (a, b) => SEVERITY[a].rank - SEVERITY[b].rank
);

/**
 * Type scale. The previous UI used a 10px tier for tab labels, issue ids,
 * occurrence counts and severity badges; 13px is the floor now.
 */
export const TYPE_SCALE = {
    micro: '0.8125rem',  // 13px — labels, metadata. Was 10px.
    small: '0.875rem',   // 14px — secondary UI text
    base: '0.9375rem',   // 15px — issue descriptions
    lg: '1.0625rem',     // 17px — panel headings
    xl: '1.25rem',       // 20px — section titles
    display: '1.625rem', // 26px — counts
};

export const RADII = { sm: '4px', md: '8px', lg: '12px', pill: '9999px' };

export const SPACE = { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px' };

/**
 * Emit the tokens as CSS custom properties, for injection into the
 * <style> block of a generated HTML report.
 * @returns {string}
 */
export function cssVariables() {
    const lines = [];
    for (const [key, value] of Object.entries(COLORS)) {
        lines.push(`  --c-${kebab(key)}: ${value};`);
    }
    for (const [key, token] of Object.entries(SEVERITY)) {
        lines.push(`  --sev-${key}: ${token.color};`);
        lines.push(`  --sev-${key}-wash: ${token.wash};`);
        lines.push(`  --sev-${key}-border: ${token.borderColor};`);
        lines.push(`  --sev-${key}-text: ${token.textColor};`);
    }
    for (const [key, value] of Object.entries(TYPE_SCALE)) {
        lines.push(`  --fs-${kebab(key)}: ${value};`);
    }
    return `:root {\n${lines.join('\n')}\n}`;
}

const kebab = (s) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** Shape consumed by tailwind.config.js theme.extend. */
export const tailwindTheme = {
    colors: {
        brand: {
            DEFAULT: COLORS.brand,
            dark: COLORS.brandDark,
            soft: COLORS.brandSoft,
        },
        severity: Object.fromEntries(
            Object.entries(SEVERITY).map(([key, token]) => [
                key,
                { DEFAULT: token.color, wash: token.wash, border: token.borderColor, text: token.textColor },
            ])
        ),
    },
    fontSize: TYPE_SCALE,
    borderRadius: RADII,
};
