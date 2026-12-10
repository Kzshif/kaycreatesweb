// Every Short's script, by file number.
import type { Script } from './types';
import { F001 } from './f001';
import { F002 } from './f002';
import { F003 } from './f003';

export const FILES: Record<string, Script> = { '001': F001, '002': F002, '003': F003 };
