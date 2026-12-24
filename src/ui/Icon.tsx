import type { ReactNode } from 'react';

// A small hand-drawn line set (1.6px stroke, square-ish joins) so the interface carries the same linework as the plan.
const P: Record<string, ReactNode> = {
  overview: <><path d="M3 11.5 12 4l9 7.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></>,
  home: <><path d="M4 20V9l8-5 8 5v11z" /><path d="M9 20v-6h6v6" /></>,
  rehearse: <><circle cx="8" cy="17" r="3.5" /><path d="M8 13.5V8h6l2 5h3" /><path d="M16 13l-1.5 4" /></>,
  day: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></>,
  care: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.5-3.3 2.6-5 5.5-5s5 1.700 5.500 5" /><path d="M16 6.500a2.800 2.800 0 0 1 0 5.200M17.500 14.500c2 .5 3.300 2 3.600 4.500" /></>,
  instructions: <><path d="M6 3h9l4 4v14H6z" /><path d="M14.500 3v4.500H19" /><path d="M9 12h7M9 15.500h7M9 8.500h3" /></>,
  review: <><path d="M5 12.500l4.500 4.500L19 7" /><path d="M5 5h8M5 8.500h5" /></>,
  case: <><path d="M3 8h18v12H3z" /><path d="M8.500 8V5h7v3" /><path d="M3 13h18" /></>,
  plan: <><path d="M3.500 3.500h17v17h-17z" /><path d="M3.500 11h7M14 3.500v6.500h6.500M10.500 11v9.500M14 15h6.500" /></>,
  question: <><path d="M4 5h16v11H11l-4 4v-4H4z" /><path d="M10 9.500a2 2 0 1 1 2.600 1.900c-.4.200-.6.600-.6 1M12 14h.01" /></>,
  summary: <><path d="M6 3h12v18H6z" /><path d="M9 8h6M9 11.500h6M9 15h3" /></>,
  settings: <><circle cx="12" cy="12" r="2.800" /><path d="M12 3.500v2.200M12 18.300v2.200M3.500 12h2.200M18.300 12h2.200M6 6l1.500 1.500M16.500 16.500 18 18M18 6l-1.500 1.500M7.500 16.500 6 18" /></>,
  help: <><circle cx="12" cy="12" r="8.500" /><path d="M9.800 9.500a2.300 2.300 0 1 1 3.200 2.100c-.7.400-1 .900-1 1.700M12 16.800h.01" /></>,
  tour: <><path d="M5 20V4M5 5h11l-2 3.500 2 3.500H5" /></>,
  play: <path d="M8 5.500v13l10-6.500z" />,
  pause: <><path d="M8 5.500v13M16 5.500v13" /></>,
  retry: <><path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400" /><path d="M4.500 4.500v4h4" /></>,
  undo: <><path d="M9 7 4.500 11.500 9 16" /><path d="M5 11.500h9a5 5 0 0 1 0 10h-2" transform="translate(0 -3)" /></>,
  redo: <><path d="M15 7l4.500 4.500L15 16" /><path d="M19 11.500h-9a5 5 0 0 0 0 10h2" transform="translate(0 -3)" /></>,
  rotate: <><path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400" /><path d="M19.500 4.500v4h-4" /></>,
  rotateL: <><path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400" /><path d="M4.500 4.500v4h4" /></>,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="1" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  fit: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></>,
  top: <><rect x="4.500" y="4.500" width="15" height="15" /><path d="M4.500 12h6M12 4.500v7.500" /></>,
  iso: <><path d="M12 3.500 20 8v8l-8 4.500L4 16V8z" /><path d="M12 12v8.500M12 12 4 8M12 12l8-4" /></>,
  cube: <><path d="M12 3.500 20 8v8l-8 4.500L4 16V8z" /><path d="M4 8l8 4.500L20 8M12 12.500v8" /></>,
  ruler: <><path d="M3 15.500 15.500 3 21 8.500 8.500 21z" /><path d="M7 11.500l2 2M10 8.500l2 2M13 5.500l2 2" transform="translate(1 1)" /></>,
  eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="2.600" /></>,
  layers: <><path d="M12 4 3 9l9 5 9-5z" /><path d="M3 14l9 5 9-5" /></>,
  compare: <><rect x="3" y="5" width="8" height="14" /><rect x="13" y="5" width="8" height="14" /></>,
  flag: <><path d="M5 21V4M5 5h12l-2 3.500 2 3.500H5" /></>,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  left: <path d="m14.500 6-6 6 6 6" />, right: <path d="m9.500 6 6 6-6 6" />, up: <path d="m6 14.500 6-6 6 6" />, down: <path d="m6 9.500 6 6 6-6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  panel: <><rect x="3.500" y="4.500" width="17" height="15" /><path d="M14.500 4.500v15" /></>,
  swap: <><path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500" /></>,
  note: <><path d="M5 4h14v12l-4 4H5z" /><path d="M15 20v-4h4M8.500 9h7M8.500 12.500h4" /></>,
  print: <><path d="M7 9V3.500h10V9" /><rect x="4" y="9" width="16" height="8" /><path d="M7 14h10v6.500H7z" /></>,
  car: <><path d="M4 16V12l2-5h12l2 5v4z" /><circle cx="8" cy="16.500" r="1.600" /><circle cx="16" cy="16.500" r="1.600" /></>,
  door: <><path d="M6 21V4h10v17M4 21h16" /><path d="M13 12.500h.01" /></>,
  sound: <><path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z" /><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500h3.500L12 6v12l-4.500-3.500H4z" /><path d="m16 9.500 5 5M21 9.500l-5 5" /></>,
  hand: <><path d="M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 10V5a1.500 1.500 0 0 1 3 0v6M14 10.500V7a1.500 1.500 0 0 1 3 0v8c0 3-2 5.500-5 5.500s-4-1.500-5.500-4.500L5 13.500a1.500 1.500 0 0 1 2.500-1.500L8 12.500" /></>,
};

export function Icon({ name, size = 20, title }: { name: keyof typeof P | string; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} focusable="false">
      {title && <title>{title}</title>}
      {P[name] ?? P.help}
    </svg>
  );
}
