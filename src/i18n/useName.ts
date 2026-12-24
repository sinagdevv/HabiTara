'use client';
import { useLang } from './index';
import { trName } from './names';

/** `const N = useName(); N(room.name)`: the display form of an application-owned place or thing name in the current language. */
export function useName() { const lang = useLang(); return (s: string) => trName(s, lang); }
