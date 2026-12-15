import type { ITown } from '@jrs/shared';

interface PopulatedTown {
  _id: unknown;
  name: string;
  code: string;
}

/** The town behind a reference, or undefined when it was not populated. */
export function toTownSummary(ref: unknown): ITown | undefined {
  if (!ref || typeof ref !== 'object' || !('name' in ref)) return undefined;
  const town = ref as PopulatedTown;
  return {
    id: String(town._id),
    name: town.name,
    code: town.code,
    activePcCount: 0,
  };
}
