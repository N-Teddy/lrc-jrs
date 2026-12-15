/** ID of a reference, whether or not Mongoose has populated it. */
export function refId(ref: unknown): string {
  if (!ref) return '';
  const value = ref as { _id?: unknown };
  return String(value._id ?? ref);
}
