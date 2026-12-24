'use client';
import { createContext, useContext } from 'react';
import { useHousehold } from './app';
import { houseOf } from './model';
import type { House } from '@/domain/types';

/** The landing page renders a fictional demo house without touching the visitor's active household. */
export const HouseOverride = createContext<House | null>(null);

/** The compiled geometry of the active household (or the override). Stable identity until the plan changes, so it is safe in dependency arrays. */
export const useHouse = (): House => { const o = useContext(HouseOverride); const h = useHousehold((x) => houseOf(x)); return o ?? h; };
