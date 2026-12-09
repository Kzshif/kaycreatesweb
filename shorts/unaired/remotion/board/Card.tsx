// Still 1: the file card that opens File 001, caught mid-burn: the bar over the tribute's name is
// going up in District 5's yellow, the UNAIRED stamp already down.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FileCard } from '../kit/FileCard';
import { Finish } from '../kit/finish';
import { districtHex, districtTrade } from '../kit/tokens';

export const CardStill: React.FC = () => (
  <Finish grain={0.08} vignette={0.6}>
    {/* The archive desk under its lamp, out of focus. */}
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 38%, #3B3934 0%, #24231F 38%, #121214 72%, #0A0A0C 100%)' }} />
    <AbsoluteFill style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.0) 0px, rgba(0,0,0,0.0) 120px, rgba(0,0,0,0.25) 140px, rgba(0,0,0,0.0) 170px)', filter: 'blur(14px)', opacity: 0.6 }} />
    <FileCard
      file="001"
      game={23}
      label="Game 23 · File 1 · The Count"
      fields={[
        { k: 'District', v: `5 · ${districtTrade(5).toUpperCase()}` },
        { k: 'Event', v: 'REAPING' },
        { k: 'Date', v: '4 JULY · TY23' },
        { k: 'Tribute', v: 'T. BRENN', redact: 'burn' },
        { k: 'Witness', v: 'NOT RECORDED', redact: 'keep' },
      ]}
      stamp="UNAIRED"
      glow={districtHex(5)}
      enterAt={-20}
      burnAt={8}
      burnLen={34}
      stampAt={0}
    />
  </Finish>
);
