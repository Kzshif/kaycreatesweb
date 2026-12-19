// Who stands in each 3D scene, by slot name. Scripts act on these slots; the linter checks them.
export const SLOTS: Record<string, string[]> = {
  square: ['tally', 'davin', 'margit', 'nim', 'tertius', 'hollis', 'archivist'],
  goodbye: ['tally', 'margit', 'nim', 'tertius'],
  platform: ['tally', 'hollis'],
  archive: [],
  prairie: ['ilse', 'emmer'],
  tour: ['ilse'],
  yard: ['tally', 'tor', 'ivo', 'cameo', 'ansel', 'merle', 'davin', 'wynn', 'hollis'],
  corridor: ['tor', 'aemilia', 'aurelian', 'archivist'],
  glassroom: ['severa'],
  interview: ['tor', 'aemilia'],
  torroom: ['tor'],
  quarry: ['tally', 'tor', 'ivo', 'cameo', 'ansel'],
  night: ['tally', 'ivo', 'tor', 'wynn'],
  daytwo: ['tally', 'ivo', 'tor', 'wynn', 'ansel', 'petra', 'cameo', 'orrin', 'skerry', 'ada', 'lina', 'archivist'],
  train: ['tally', 'davin', 'hollis'],
  tunnel: ['tally', 'ivo', 'tor', 'wynn', 'cameo', 'orrin', 'skerry', 'ada', 'lina'],
};
