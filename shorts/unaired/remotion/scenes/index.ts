// Every 3D scene a script can name, by its key. Flat scenes (card, end, record...) are drawn by the
// compositor instead.
import type React from 'react';
import type { ShotCtx } from './acting';
import { ArchiveScene } from './ArchiveScene';
import { GoodbyeScene } from './GoodbyeScene';
import { PlatformScene } from './PlatformScene';
import { PrairieScene } from './PrairieScene';
import { SquareScene } from './SquareScene';
import { TourScene } from './TourScene';
import { YardScene } from './YardScene';
import { CorridorScene } from './CorridorScene';
import { GlassScene } from './GlassScene';
import { InterviewScene } from './InterviewScene';
import { TorRoomScene } from './TorRoomScene';
import { QuarryScene } from './QuarryScene';
import { NightScene } from './NightScene';
import { DayTwoScene } from './DayTwoScene';
import { TunnelScene } from './TunnelScene';
import { TrainScene } from './TrainScene';
import type { PlatedScene } from './plated';

export type SceneProps = { ctx: ShotCtx; width: number; height: number };

export const SCENES: Record<PlatedScene, React.FC<SceneProps>> = {
  square: SquareScene,
  goodbye: GoodbyeScene,
  platform: PlatformScene,
  archive: ArchiveScene,
  prairie: PrairieScene,
  tour: TourScene,
  yard: YardScene,
  corridor: CorridorScene,
  glassroom: GlassScene,
  interview: InterviewScene,
  torroom: TorRoomScene,
  quarry: QuarryScene,
  night: NightScene,
  daytwo: DayTwoScene,
  tunnel: TunnelScene,
  train: TrainScene,
};
