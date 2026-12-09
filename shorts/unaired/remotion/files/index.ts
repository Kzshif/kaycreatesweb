// Every Short's script, by file number.
import type { Script } from './types';
import { F001 } from './f001';
import { F003 } from './f003';

export const FILES: Record<string, Script> = { '001': F001, '003': F003 };
