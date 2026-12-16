/**
 * Colours for places where Tailwind classes cannot be used: SVG attributes,
 * charts and inline styles. Those that also exist in index.css must match it.
 */
export const colors = {
  // Brand
  primary: '#b85028',
  primaryDark: '#983912',
  primarySubtle: '#fff2ee',
  secondary: '#486b52',
  secondarySubtle: '#edf3ee',

  // Surfaces and text
  card: '#ffffff',
  container: '#f4ece9',
  containerHighest: '#e8e1dd',
  peachContainer: '#ffdbcf',
  onSurface: '#1e1b19',
  onSurfaceVariant: '#57423b',
  outline: '#6f5952',

  // Region map (town selector)
  mapFill: '#ebe1dc',
  mapStroke: '#ded5d0',
  mapStrokeStrong: '#c7b6ae',
  mapAccentStroke: '#732402',

  // Skeleton shimmer
  skeletonHighlight: '#fdfbf9',

  // Cameroon flag
  flagGreen: '#007a5e',
  flagRed: '#ce1126',
  flagYellow: '#fcd116',
} as const;

/** Colours that tell categories apart in charts. */
export const chartColors = {
  amber: '#f59e0b',
  deepOrange: '#e65100',
  emerald: '#10b981',
  forest: '#2e7d32',
  greenDark: '#16a34a',
  orange: '#f97316',
  pink: '#ec4899',
  purple: '#7c3aed',
  red: '#ef4444',
  rose: '#db2777',
  sky: '#0284c7',
} as const;
