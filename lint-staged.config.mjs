export default {
  '*.{js,ts,jsx,tsx,json}': 'biome check --write --no-errors-on-unmatched',
  // Biome blocks a written `any`; only the type checker sees a missing type.
  // A function, because tsc must check the whole project and not a file list.
  'apps/server/**/*.ts': () => 'pnpm check-types --filter=@jrs/server',
  '{apps/desktop,packages/client-core}/**/*.{ts,tsx}': () =>
    'pnpm check-types --filter=@jrs/desktop',
};
