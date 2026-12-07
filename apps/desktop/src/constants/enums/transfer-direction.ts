/** Transfer direction filter values (relative to the active hub). */
export enum DirectionFilter {
  All = 'ALL',
  Inbound = 'INBOUND',
  Outbound = 'OUTBOUND',
}

/** Computed direction of a transfer record relative to the active hub. */
export enum TransferDirection {
  Inbound = 'INBOUND',
  Outbound = 'OUTBOUND',
  CrossHub = 'CROSS_HUB',
}
