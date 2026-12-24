import type { Dict } from './index';
import { katuwangTeam } from './katuwang-team';
import { katuwangFamily } from './katuwang-family';

export const katuwang: Dict = { ...katuwangTeam, ...katuwangFamily };
