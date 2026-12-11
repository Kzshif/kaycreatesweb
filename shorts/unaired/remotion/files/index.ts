// Every Short's script, by file number.
import type { Script } from './types';
import { F001 } from './f001';
import { F002 } from './f002';
import { F003 } from './f003';
import { F004 } from './f004';
import { F005 } from './f005';

export const FILES: Record<string, Script> = { '001': F001, '002': F002, '003': F003, '004': F004, '005': F005 };
