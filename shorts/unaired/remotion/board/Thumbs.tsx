// Every file's cover, each rendered from that Short's own 3D scene under the shared template.
//   001 "The Count": the brass pump key on its cord in Margit's hand, from the goodbye room with a macro
//   lens. One object, the district's yellow the only colour.
//   002 "Chalk": the violet knot Ivo has just tied on Tally's wrist, at night in the yard. The square in
//   the corner takes District 8's violet, the one colour in the frame.
//   003 "The Empty Year": Ilse's left hand on the lectern in the snow, the violet cord at her wrist.
//   004 "The Drop": his hand closing round her wrist at the lip of the drop, the knot below his red chalk.
//   005 "Faces in the Fog": Tor Ashlar standing in the tunnel mouth, a black shape against the daylight,
//   from deep in the bore: the last line's answer ("For now.") on the man who said it.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Cam, V3 } from '../three/Stage';
import type { Shot } from '../files/types';
import { F002 } from '../files/f002';
import { F003 } from '../files/f003';
import { F004 } from '../files/f004';
import { F005 } from '../files/f005';
import { TourScene, WRIST } from '../scenes/TourScene';
import { YardScene } from '../scenes/YardScene';
import { QuarryScene } from '../scenes/QuarryScene';
import { TunnelScene } from '../scenes/TunnelScene';
import { inTunnel } from '../three/sets/Tunnel';
import { Goodbye } from './Goodbye';
import { Finish } from '../kit/finish';
import { ThumbText, type ThumbLayout, type ThumbSpec } from '../kit/Thumb';
import { districtHex } from '../kit/tokens';

/** Where the key hangs in the goodbye room (Margit's left hand, offer pose): from rig.solve. */
export const KEY: V3 = [0.108, 1.138, -0.439];

export const T001: ThumbSpec = { game: 23, file: 1, words: 'Count to sixty', stamp: 'UNAIRED', district: '5' };

const CAMS: Record<ThumbLayout, Cam> = {
  // From the goodbye close-up's own direction, close in: the key against the dark wall under the sill.
  tall: { pos: [0.007, 1.218, 0.003], look: [0.108, 1.11, -0.44], fov: 24 },
  wide: { pos: [0.02, 1.2, -0.13], look: [0.15, 1.13, -0.44], fov: 22 },
};

export const Thumb001: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => (
  <AbsoluteFill>
    <Finish grain={0.06} vignette={0.62} contrast={1.18}>
      <Goodbye brass cam={cam ?? CAMS[layout]} lens={{ focus: KEY, range: 0.05, bokeh: 6, bloom: 0.9, bloomThreshold: 0.72, vignette: 0.7 }}>
        {/* The one saturated light: District 5's yellow, from behind and above the key. */}
        <pointLight position={[KEY[0] + 0.05, KEY[1] + 0.07, KEY[2] - 0.11]} intensity={0.05} distance={0.6} decay={2} color={districtHex('5')} />
      </Goodbye>
    </Finish>
    <ThumbText {...T001} layout={layout} />
  </AbsoluteFill>
);

export const T002: ThumbSpec = { game: 23, file: 2, words: "Who's us?", stamp: 'UNAIRED', district: '8' };

// The turn's own close-up (the yard's 'knot' view), a moment after the knot is pulled tight.
export const Thumb002: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => {
  const shot: Shot = {
    id: 'cover', scene: 'yard', what: 'The cover.', camera: 'Close on the hands.',
    ...(cam ? { cam: { from: cam } } : {}),
    set: { view: 'knot', time: 'night', tiedAt: 1.3 },
  };
  const [w, h] = layout === 'tall' ? [1080, 1920] : [1280, 720];
  const index = F002.shots.findIndex((x) => x.id === 's13');
  return (
    <AbsoluteFill>
      <Finish grain={0.06} vignette={0.62} contrast={1.18}>
        <YardScene ctx={{ sc: F002, shot, t: 2.2, dur: 4, lines: [], index, frame: 66 }} width={w} height={h} />
      </Finish>
      <ThumbText {...T002} layout={layout} />
    </AbsoluteFill>
  );
};

export const T003: ThumbSpec = { game: 17, file: 'FRAGMENT', words: 'Except the 17th', stamp: 'ERASED', district: '8' };

// From the cord shot's own side (her left, above the lectern's edge), a little closer. Tall: the wrist
// sits high in the frame, above the scrim the words stand on. Wide: the wrist on the left third.
const EYE003: V3 = [WRIST[0] + 0.42, WRIST[1] + 0.3, WRIST[2] + 0.46];
const CAMS003: Record<ThumbLayout, Cam> = {
  tall: { pos: EYE003, look: [WRIST[0], WRIST[1] - 0.065, WRIST[2]], fov: 24 },
  wide: { pos: EYE003, look: [WRIST[0] + 0.089, WRIST[1] - 0.01, WRIST[2] - 0.081], fov: 22 },
};

export const Thumb003: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => {
  const shot: Shot = { id: 'cover', scene: 'tour', what: 'The cover.', camera: 'Macro on the wrist.', cam: { from: cam ?? CAMS003[layout] }, set: { view: 'cord' } };
  const [w, h] = layout === 'tall' ? [1080, 1920] : [1280, 720];
  return (
    <AbsoluteFill>
      <Finish grain={0.06} vignette={0.62} contrast={1.18}>
        <TourScene ctx={{ sc: F003, shot, t: 0, dur: 1, lines: [], index: 0, frame: 40 }} width={w} height={h} />
      </Finish>
      <ThumbText {...T003} layout={layout} />
    </AbsoluteFill>
  );
};

export const T004: ThumbSpec = { game: 23, file: 3, words: 'Why save her?', stamp: 'UNAIRED', district: '5' };

// The turn's own moment (the 'grab' view, just after his hand closes): from out over the water, close on
// his hand round her wrist at the lip, his red chalk at the cuff, the knot below it, the wall black behind.
// Tall: the clasp high on the right, her arm falling clear of the words. Wide: the clasp on the left third.
const CLASP: V3 = [22.59, -3.68, 42.92];
const EYE004: V3 = [22.88, -3.74, 42.05];
const CAMS004: Record<ThumbLayout, Cam> = {
  tall: { pos: EYE004, look: [CLASP[0] + 0.08, CLASP[1] - 0.11, CLASP[2]], fov: 36 },
  wide: { pos: EYE004, look: [CLASP[0] - 0.14, CLASP[1] - 0.03, CLASP[2]], fov: 30 },
};

export const Thumb004: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => {
  const shot: Shot = { id: 'cover', scene: 'quarry', what: 'The cover.', camera: 'Close on the clasp.', cam: { from: cam ?? CAMS004[layout] }, set: { view: 'grab' } };
  const [w, h] = layout === 'tall' ? [1080, 1920] : [1280, 720];
  const index = F004.shots.findIndex((x) => x.id === 's11');
  return (
    <AbsoluteFill>
      <Finish grain={0.06} vignette={0.62} contrast={1.18}>
        <QuarryScene ctx={{ sc: F004, shot, t: 1.05, dur: 3.4, lines: [], index, frame: 1076 }} width={w} height={h} />
      </Finish>
      <ThumbText {...T004} layout={layout} />
    </AbsoluteFill>
  );
};

export const T005: ThumbSpec = { game: 23, file: 4, words: 'For now.', stamp: 'UNAIRED', district: '2' };

// s13's own set (the 'out' view), with the five long gone round and Tor already standing in the mouth,
// shoulders square: from low in the bore, the rails and the dark walls lead to him and the bright arch.
// Tall: the arch high in the frame, clear of the words. Wide: the arch on the left third, the bore's
// dark wall under the words.
const CAMS005: Record<ThumbLayout, Cam> = {
  tall: { pos: inTunnel(5.4, 0.0, 0.45), look: inTunnel(0.42, 0.05, 0.75), fov: 50 },
  wide: { pos: inTunnel(6.8, -0.35, 0.8), look: inTunnel(0.42, -1.55, 1.45), fov: 36 },
};

export const Thumb005: React.FC<{ layout: ThumbLayout; cam?: Cam }> = ({ layout, cam }) => {
  const shot: Shot = {
    id: 'cover', scene: 'tunnel', what: 'The cover.', camera: 'From low in the bore, on the man in the mouth.',
    cam: { from: cam ?? CAMS005[layout] },
    lens: { from: { focus: inTunnel(0.42, 0.05, 1.3), range: 2.4, bokeh: 1.6, bloom: 1.1, bloomThreshold: 0.6, vignette: 0.8 } },
    set: { view: 'out', torAt: -2, goAt: -8, alone: true },
  };
  const [w, h] = layout === 'tall' ? [1080, 1920] : [1280, 720];
  const index = F005.shots.findIndex((x) => x.id === 's13');
  return (
    <AbsoluteFill>
      <Finish grain={0.06} vignette={0.62} contrast={1.18}>
        <TunnelScene ctx={{ sc: F005, shot, t: 0.4, dur: 3.7, lines: [], index, frame: 1856 }} width={w} height={h} />
      </Finish>
      <ThumbText {...T005} layout={layout} />
    </AbsoluteFill>
  );
};

/** Every file's cover, by file number: the covers stage renders each at 1080x1920 and 1280x720. */
export const COVERS: Record<string, React.FC<{ layout: ThumbLayout; cam?: Cam }>> = { '001': Thumb001, '002': Thumb002, '003': Thumb003, '004': Thumb004, '005': Thumb005 };
