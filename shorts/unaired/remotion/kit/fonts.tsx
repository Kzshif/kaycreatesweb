// The three type faces, loaded once per tab. Nothing renders before they are in.
import { loadFont } from '@remotion/fonts';
import React, { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import bodoni500 from '@fontsource/bodoni-moda/files/bodoni-moda-latin-500-normal.woff2';
import bodoni700 from '@fontsource/bodoni-moda/files/bodoni-moda-latin-700-normal.woff2';
import bodoni900 from '@fontsource/bodoni-moda/files/bodoni-moda-latin-900-normal.woff2';
import bodoni500i from '@fontsource/bodoni-moda/files/bodoni-moda-latin-500-italic.woff2';
import courier400 from '@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2';
import courier700 from '@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2';
import atkinson400 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2';
import atkinson700 from '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2';
import { TYPE } from './tokens';

let ready: Promise<void> | null = null;
export const loadType = (): Promise<void> => {
  if (!ready) {
    const f = (family: string, url: string, weight: string, style = 'normal') =>
      loadFont({ family, url, weight, style, format: 'woff2', display: 'block' });
    ready = Promise.all([
      f(TYPE.title, bodoni500, '500'),
      f(TYPE.title, bodoni700, '700'),
      f(TYPE.title, bodoni900, '900'),
      f(TYPE.title, bodoni500i, '500', 'italic'),
      f(TYPE.record, courier400, '400'),
      f(TYPE.record, courier700, '700'),
      f(TYPE.caption, atkinson400, '400'),
      f(TYPE.caption, atkinson700, '700'),
    ]).then(() => undefined);
  }
  return ready;
};

export const Type: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ok, setOk] = useState(false);
  const [handle] = useState(() => delayRender('Unaired type faces'));
  useEffect(() => {
    loadType().then(() => {
      setOk(true);
      continueRender(handle);
    });
  }, [handle]);
  return ok ? <>{children}</> : null;
};
