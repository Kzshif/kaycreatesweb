// The style board: ten stills that fix the look before the pipeline is built.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Type } from '../kit/fonts';
import { C } from '../kit/tokens';
import { TestLineup } from './TestLineup';
import { Debug } from './Debug';
import { Arena } from './Arena';
import { QuarryDebug } from './QuarryDebug';

export type BoardProps = { still: string };

export const Board: React.FC<BoardProps> = ({ still }) => (
  <AbsoluteFill style={{ background: C.black }}>
    <Type>{still === 'test' ? <TestLineup /> : still === 'debug' ? <Debug lens={false} /> : still === 'debug-lens' ? <Debug lens /> : still === 'arena' ? <Arena /> : still === 'qtop' ? <QuarryDebug view="top" /> : still === 'qside' ? <QuarryDebug view="side" /> : null}</Type>
  </AbsoluteFill>
);
