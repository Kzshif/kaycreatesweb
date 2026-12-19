// The scenes drawn in 3D, and the module each lives in. The pipeline renders them as cached plates
// (tools/plates.mjs), hashing each scene's own imports so a new set never invalidates old plates.
// Every other scene a script names (card, end, record...) is drawn flat by the compositor.
export const PLATED = {
  square: 'SquareScene',
  goodbye: 'GoodbyeScene',
  platform: 'PlatformScene',
  archive: 'ArchiveScene',
  prairie: 'PrairieScene',
  tour: 'TourScene',
  yard: 'YardScene',
  corridor: 'CorridorScene',
  glassroom: 'GlassScene',
  interview: 'InterviewScene',
  torroom: 'TorRoomScene',
  quarry: 'QuarryScene',
  night: 'NightScene',
  daytwo: 'DayTwoScene',
  tunnel: 'TunnelScene',
  train: 'TrainScene',
} as const;
export type PlatedScene = keyof typeof PLATED;
export const isPlated = (scene: string): scene is PlatedScene => scene in PLATED;
