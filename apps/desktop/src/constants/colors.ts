/**
 * Color constants for contexts where Tailwind theme tokens cannot be used:
 * SVG `fill`/`stroke` attributes, chart configs, inline styles, and other
 * JavaScript color values. Surface and text colors reference CSS tokens so
 * SVGs and charts follow the active theme without needing a rerender.
 */
export const colors = {
  // Brand
  primary: '#b85028',
  primaryHover: '#a44520',
  primaryActive: '#8e3b1b',
  primarySubtle: '#fff2ee',
  secondary: '#486b52',
  secondarySubtle: '#edf3ee',
  tertiary: '#ba4334',
  tertiarySubtle: '#fbf1ef',

  // Surfaces
  canvas: 'var(--color-surface-canvas)',
  card: 'var(--color-surface-card)',
  muted: 'var(--color-surface-muted)',
  containerLow: 'var(--color-surface-container-low)',
  container: 'var(--color-surface-container)',
  containerHigh: 'var(--color-surface-container-high)',
  containerHighest: 'var(--color-surface-container-highest)',
  surface: 'var(--color-surface)',

  // Text & borders
  onSurface: 'var(--color-on-surface)',
  onSurfaceVariant: 'var(--color-on-surface-variant)',
  textPrimary: 'var(--color-text-primary)',
  textMuted: 'var(--color-text-muted)',
  textSubtle: 'var(--color-text-subtle)',
  outline: 'var(--color-outline)',
  outlineVariant: 'var(--color-outline-variant)',
  borderSubtle: 'var(--color-border-subtle)',
  borderCard: 'var(--color-border-card)',
  borderStrong: 'var(--color-border-strong)',

  // Semantic
  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',
  successSubtle: '#eef7f0',
  successBorder: '#a9d0b2',
  successText: '#2c4e37',
  warningSubtle: '#fff8e1',
  warningBorder: '#ffe082',
  peachContainer: '#ffdbcf',
  onPeachContainer: '#812901',
  peachSubtle: '#ffd8cb',
  peachBorder: '#ffb4a8',
  peachBorderStrong: '#ffb59c',

  // Region map (town selector)
  mapFill: 'var(--color-map-fill)',
  mapStroke: 'var(--color-map-stroke)',
  mapStrokeStrong: 'var(--color-map-stroke-strong)',
  mapAccentStroke: 'var(--color-map-accent-stroke)',

  // Neutral track (gauges, sliders)
  neutralTrack: '#f1f5f9',

  // Skeleton shimmer
  skeletonHighlight: 'var(--color-skeleton-highlight)',

  // Stitch primary (darker brand shade)
  primaryDark: '#983912',

  // Third-party brand colors
  whatsapp: '#25d366',
  whatsappDark: '#128c7e',

  // Cameroon flag
  flagGreen: '#007a5e',
  flagRed: '#ce1126',
  flagYellow: '#fcd116',
} as const;

export type ColorName = keyof typeof colors;

/**
 * Categorical palette for charts, breakdowns, and data-viz accents.
 * Order matters when used as a sequential palette.
 */
export const chartColors = {
  green: '#70C044',
  blue: '#3b82f6',
  violet: '#8b5cf6',
  amber: '#f59e0b',
  pink: '#ec4899',
  teal: '#14b8a6',
  indigo: '#6366f1',
  sky: '#0284c7',
  purple: '#7c3aed',
  rose: '#db2777',
  emerald: '#10b981',
  forest: '#2e7d32',
  deepOrange: '#e65100',
  red: '#ef4444',
  orange: '#f97316',
  lime: '#84cc16',
  greenDark: '#16a34a',
} as const;

export type ChartColorName = keyof typeof chartColors;
