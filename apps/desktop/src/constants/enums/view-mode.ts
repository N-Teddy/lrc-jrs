/**
 * Available content view modes for directory-style features.
 * Most features support table/grid; activities additionally supports calendar.
 */
export enum ViewMode {
  Table = 'table',
  Grid = 'grid',
  Calendar = 'calendar',
}

/** View modes supported by features without a calendar view. */
export type TableGridViewMode = ViewMode.Table | ViewMode.Grid;
