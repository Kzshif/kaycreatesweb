// Who stands in each 3D scene, by slot name. Scripts act on these slots; the linter checks them.
export const SLOTS: Record<string, string[]> = {
  square: ['tally', 'margit', 'nim', 'tertius', 'hollis', 'archivist'],
  goodbye: ['tally', 'margit', 'nim', 'tertius'],
  platform: ['tally', 'hollis'],
  archive: [],
  prairie: ['ilse', 'emmer'],
  tour: ['ilse'],
};
