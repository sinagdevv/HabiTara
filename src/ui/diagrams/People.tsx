import type { ReactNode } from 'react';

// People are drawn as thick round-cap limbs with a darker outline under a natural clothing tone: one weight, readable from 24 px to 160 px.
// Decorative: every caller supplies the visible text label, so the SVGs are aria-hidden.
export type MobilityKey = 'independent' | 'assisted' | 'wheelchair' | 'walker' | 'crutches' | 'other';
export const MOBILITY_KEYS: MobilityKey[] = ['independent', 'assisted', 'wheelchair', 'walker', 'crutches', 'other'];
export type NeedKey = 'bed' | 'moving' | 'bathroom' | 'meals' | 'transport' | 'care';
export const NEED_KEYS: NeedKey[] = ['bed', 'moving', 'bathroom', 'meals', 'transport', 'care'];

const Big = ({ children, size = 120 }: { children: ReactNode; size?: number }) => (
  <svg className="ill big" viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
/** One limb or garment: an outline stroke under a colour stroke. */
const Limb = ({ d, w, c }: { d: string; w: number; c: string }) => (
  <>
    <path d={d} stroke="var(--ink)" strokeWidth={w + 3.4} />
    <path d={d} stroke={`var(${c})`} strokeWidth={w} />
  </>
);
const HeadAt = ({ x, y, hair = '--ink-2' }: { x: number; y: number; hair?: string }) => (
  <>
    <circle cx={x} cy={y} r="10" fill="var(--oak)" stroke="var(--ink)" strokeWidth="1.8" />
    <path d={`M${x - 10} ${y - 1.5}a10 10 0 0 1 20 0c-4.5-3.5-10-4.5-20 0z`} fill={`var(${hair})`} stroke="var(--ink)" strokeWidth="1.4" />
  </>
);
const Shoes = ({ pts }: { pts: [number, number][] }) => (
  <>{pts.map(([x, y], i) => <path key={i} d={`M${x - 5} ${y}h11`} stroke="var(--ink)" strokeWidth="5" />)}</>
);
const Standing = ({ x = 0, y = 0, s = 1, top = '--euc', pants = '--walnut', hair, arms }: { x?: number; y?: number; s?: number; top?: string; pants?: string; hair?: string; arms?: string[] }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Limb d="M58 70 L48 91 L42 107" w={9} c={pants} />
    <Limb d="M58 70 L68 90 L75 107" w={9} c={pants} />
    <Shoes pts={[[42, 109], [76, 109]]} />
    <Limb d="M58 42 L57 70" w={18} c={top} />
    {(arms ?? ['M55 47 L43 60 L39 75', 'M61 47 L73 59 L78 73']).map((d, i) => <Limb key={i} d={d} w={7} c={top} />)}
    <HeadAt x={58} y={26} hair={hair} />
  </g>
);

export function MobilityIllustration({ kind, size = 64 }: { kind: MobilityKey; size?: number }) {
  return (
    <Big size={size}>
      <path d="M6 111H114" stroke="var(--line-2)" strokeWidth="2" />
      {kind === 'independent' && <Standing />}
      {kind === 'assisted' && (
        <>
          <Standing x={-12} s={0.96} arms={['M55 47 L43 60 L39 75', 'M61 47 L74 55 L88 61']} />
          <g transform="translate(34 10) scale(.9)">
            <Limb d="M58 70 L50 90 L46 107" w={9} c="--walnut" />
            <Limb d="M58 70 L68 90 L72 107" w={9} c="--walnut" />
            <Shoes pts={[[46, 109], [73, 109]]} />
            <Limb d="M58 42 L58 70" w={18} c="--terra" />
            <Limb d="M58 46 L47 56 L40 58" w={7} c="--terra" />
            <HeadAt x={58} y={26} hair="--walnut" />
          </g>
        </>
      )}
      {kind === 'wheelchair' && (
        <>
          <Limb d="M50 60 L76 60" w={10} c="--walnut" />
          <Limb d="M76 60 L82 88" w={9} c="--walnut" />
          <Shoes pts={[[84, 92]]} />
          <Limb d="M49 58 L47 34" w={18} c="--euc" />
          <Limb d="M49 40 L61 52 L71 55" w={7} c="--euc" />
          <HeadAt x={47} y={21} />
          <path d="M38 62H78M37 63V28H28M78 62L88 90" stroke="var(--ink)" strokeWidth="3.4" />
          <circle cx="50" cy="86" r="24" stroke="var(--ink)" strokeWidth="3.4" fill="var(--euc-wash)" fillOpacity=".25" />
          <circle cx="50" cy="86" r="18" stroke="var(--ink-3)" strokeWidth="1.4" />
          <circle cx="50" cy="86" r="3" fill="var(--ink)" />
          <circle cx="92" cy="104" r="6" stroke="var(--ink)" strokeWidth="3" fill="var(--paper)" />
        </>
      )}
      {kind === 'walker' && (
        <>
          <Standing x={-22} top="--terra" hair="--honey-ink" arms={['M58 46 L72 56 L90 62', 'M58 46 L66 60 L90 64']} />
          <path d="M88 60V108M108 60V108M88 60H108M88 84H108" stroke="var(--ink)" strokeWidth="6.5" />
          <path d="M88 60V108M108 60V108M88 60H108M88 84H108" stroke="var(--walnut)" strokeWidth="3.1" />
          <Shoes pts={[[88, 109], [108, 109]]} />
        </>
      )}
      {kind === 'crutches' && (
        <>
          <Standing top="--honey" pants="--ink-2" arms={['M54 47 L43 55 L40 73', 'M62 47 L73 55 L76 73']} />
          <path d="M44 48L26 108M72 48L90 108" stroke="var(--ink)" strokeWidth="6" />
          <path d="M44 48L26 108M72 48L90 108" stroke="var(--walnut)" strokeWidth="2.6" />
          <path d="M38 47h12M66 47h12M39 74h9M70 74h9" stroke="var(--ink)" strokeWidth="4" />
        </>
      )}
      {kind === 'other' && (
        <>
          <Standing x={-14} top="--euc" />
          <circle cx="90" cy="36" r="19" fill="var(--honey-wash)" stroke="var(--ink)" strokeWidth="2.4" />
          <path d="M83 31a7.5 7.5 0 1 1 10.5 6.9c-2.5 1.3-3.5 2.6-3.5 5M90 50h.02" stroke="var(--ink)" strokeWidth="3" />
        </>
      )}
    </Big>
  );
}

export function ActivityIllustration({ kind, size = 64 }: { kind: NeedKey; size?: number }) {
  const o = { stroke: 'var(--ink)', strokeWidth: 2.4 };
  return (
    <Big size={size}>
      <path d="M6 111H114" stroke="var(--line-2)" strokeWidth="2" />
      {kind === 'bed' && (
        <>
          <path d="M12 100V44M12 82H108V100M108 82V66" {...o} />
          <rect x="12" y="68" width="96" height="14" rx="3" fill="var(--paper-2)" {...o} />
          <rect x="18" y="56" width="26" height="12" rx="6" fill="var(--paper-3)" {...o} />
          <path d="M46 68c0-10 14-12 28-12h34v12z" fill="var(--terra-wash)" {...o} />
          <Limb d="M80 40 L80 56" w={14} c="--euc" />
          <HeadAt x={80} y={30} />
          <Limb d="M80 56 L98 70 L100 96" w={8} c="--walnut" />
        </>
      )}
      {kind === 'moving' && (
        <>
          <path d="M70 104V24h36v80" fill="var(--paper-2)" {...o} />
          <path d="M76 30h24v74" stroke="var(--line-2)" strokeWidth="1.6" />
          <ellipse cx="26" cy="96" rx="7" ry="11" fill="var(--euc-wash)" {...o} />
          <ellipse cx="46" cy="78" rx="7" ry="11" fill="var(--euc-wash)" {...o} />
          <path d="M52 52h10M58 46l8 6-8 6" {...o} />
        </>
      )}
      {kind === 'bathroom' && (
        <>
          <path d="M18 66h46v10a23 23 0 0 1-23 23 23 23 0 0 1-23-23zM26 66V38h24v28" fill="var(--paper-2)" {...o} />
          <path d="M32 99v10M50 99v10" {...o} />
          <path d="M86 16v26M74 42h26l-5 12H79z" fill="var(--euc-wash)" {...o} />
          <path d="M80 62v6M88 68v8M96 62v6M84 82v6M92 84v6" stroke="var(--euc-ink)" strokeWidth="2.6" />
        </>
      )}
      {kind === 'meals' && (
        <>
          <path d="M10 70h100M20 70v38M100 70v38" {...o} />
          <ellipse cx="60" cy="62" rx="26" ry="8" fill="var(--paper-3)" {...o} />
          <ellipse cx="60" cy="60" rx="14" ry="4" fill="var(--honey-wash)" {...o} />
          <path d="M22 36v24M28 36v24M22 46h6M25 46v14M96 36v24M102 36c0 10-6 14-6 14" {...o} />
          <path d="M80 52h10v8h-10zM90 54h4" fill="var(--euc-wash)" {...o} />
        </>
      )}
      {kind === 'transport' && (
        <>
          <path d="M8 86V68l14-22h50l22 22h14v18z" fill="var(--euc-wash)" {...o} />
          <path d="M28 68h22V52H34zM56 68h28L72 52H56z" fill="var(--paper)" {...o} />
          <circle cx="32" cy="90" r="11" fill="var(--paper-2)" {...o} />
          <circle cx="86" cy="90" r="11" fill="var(--paper-2)" {...o} />
          <circle cx="32" cy="90" r="3" fill="var(--ink)" />
          <circle cx="86" cy="90" r="3" fill="var(--ink)" />
        </>
      )}
      {kind === 'care' && (
        <>
          <rect x="14" y="14" width="62" height="90" rx="5" fill="var(--paper-2)" {...o} />
          <rect x="30" y="8" width="30" height="14" rx="4" fill="var(--paper-3)" {...o} />
          <path d="M26 42h38M26 58h38M26 74h22" {...o} />
          <circle cx="84" cy="80" r="26" fill="var(--honey-wash)" {...o} />
          <path d="M84 62v18l12 8" {...o} />
        </>
      )}
    </Big>
  );
}
