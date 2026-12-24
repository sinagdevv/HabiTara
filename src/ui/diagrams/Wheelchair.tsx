import { LINE } from './parts';

// Wheelchair drawings. Width and length are real centimetres (scaled by the caller); the outer rectangle is exactly the recorded footprint.
// Heights are not recorded anywhere, so the side and front views use fixed proportions and are labelled "not to scale" by their callers.
interface P { w: number; l: number; x?: number; y?: number; tone?: 'plain' | 'bad'; ghost?: boolean }
const sw = { strokeWidth: LINE, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Top view, front of the chair toward the top of the page. */
export function WheelchairTop({ w, l, x = 0, y = 0, tone = 'plain', ghost = false }: P) {
  const wh = Math.max(w * 0.1, 3.5), seatTop = l * 0.4, seatBot = l * 0.78;
  return (
    <g className={`wc ${tone}${ghost ? ' ghost' : ''}`} transform={`translate(${x} ${y})`} {...sw}>
      <rect className="fp" x={0} y={0} width={w} height={l} rx={2} />
      <path className="frame" d={`M${wh + 1} ${seatTop}V${l * 0.12}H${w - wh - 1}V${seatTop}`} fill="none" />
      <rect className="foot" x={w * 0.3} y={0} width={w * 0.4} height={Math.max(l * 0.07, 3)} rx={1.5} />
      <rect className="seat" x={wh + 1.5} y={seatTop} width={w - 2 * wh - 3} height={seatBot - seatTop} rx={2} />
      <path className="back" d={`M${wh + 1.5} ${seatBot + 2}H${w - wh - 1.5}`} strokeWidth={LINE * 2.2} />
      <rect className="wheel" x={0} y={l * 0.34} width={wh} height={l * 0.46} rx={wh / 2} />
      <rect className="wheel" x={w - wh} y={l * 0.34} width={wh} height={l * 0.46} rx={wh / 2} />
      <circle className="caster" cx={wh + 2} cy={l * 0.14} r={Math.max(w * 0.045, 2)} />
      <circle className="caster" cx={w - wh - 2} cy={l * 0.14} r={Math.max(w * 0.045, 2)} />
    </g>
  );
}

/** Side view, facing right. Length is real; the drawing height is conceptual. Returns a group whose box is l x (l * .86). */
export function WheelchairSide({ l, x = 0, y = 0 }: { l: number; x?: number; y?: number }) {
  const h = l * 0.86, r = l * 0.285, rc = { x: l * 0.3, y: h - r }, seat = h - l * 0.47, back = l * 0.07, top = seat - l * 0.4;
  return (
    <g className="wc" transform={`translate(${x} ${y})`} {...sw}>
      {/* backrest with push handle, seat, armrest, front frame and footplate */}
      <path className="frame" d={`M${back} ${top}V${seat}H${l * 0.62}L${l * 0.84} ${h - l * 0.1}`} fill="none" strokeWidth={LINE * 1.5} />
      <path className="frame" d={`M${back} ${top}H${-l * 0.03}`} strokeWidth={LINE * 1.8} />
      <path className="frame" d={`M${l * 0.14} ${seat - l * 0.2}H${l * 0.5}M${l * 0.5} ${seat - l * 0.2}V${seat}`} fill="none" />
      <path className="seat" d={`M${back + 2} ${seat - 3}H${l * 0.6}`} strokeWidth={LINE * 2.4} />
      <path className="foot" d={`M${l * 0.8} ${h - l * 0.1}H${l * 0.99}`} strokeWidth={LINE * 2.2} fill="none" />
      <circle className="caster" cx={l * 0.88} cy={h - l * 0.055} r={l * 0.055} />
      <circle className="wheel" cx={rc.x} cy={rc.y} r={r} />
      <circle className="frame" cx={rc.x} cy={rc.y} r={r * 0.84} fill="none" />
      <circle className="hub" cx={rc.x} cy={rc.y} r={r * 0.14} />
    </g>
  );
}

/** Front view. Width is real; height is conceptual. Box is w x (w * 1.18). */
export function WheelchairFront({ w, x = 0, y = 0 }: { w: number; x?: number; y?: number }) {
  const h = w * 1.18, wh = w * 0.1, wl = h * 0.62, ix = wh + 2, ox = w - wh - 2, seat = h * 0.55, top = h * 0.05;
  return (
    <g className="wc" transform={`translate(${x} ${y})`} {...sw}>
      <rect className="wheel" x={0} y={h - wl} width={wh} height={wl} rx={wh / 2} />
      <rect className="wheel" x={w - wh} y={h - wl} width={wh} height={wl} rx={wh / 2} />
      <path className="frame" d={`M${ix} ${seat}V${top}M${ox} ${seat}V${top}M${ix} ${top}H${ox}`} fill="none" strokeWidth={LINE * 1.5} />
      <path className="frame" d={`M${ix} ${top}H${ix - wh * 0.7}M${ox} ${top}H${ox + wh * 0.7}`} strokeWidth={LINE * 1.8} />
      <path className="frame" d={`M${ix} ${seat - h * 0.18}H${ix + wh * 0.8}M${ox} ${seat - h * 0.18}H${ox - wh * 0.8}`} />
      <path className="seat" d={`M${ix} ${seat}H${ox}`} strokeWidth={LINE * 2.4} />
      <path className="frame" d={`M${w * 0.34} ${seat + 3}V${h * 0.9}M${w * 0.66} ${seat + 3}V${h * 0.9}`} fill="none" />
      <rect className="foot" x={w * 0.26} y={h * 0.9} width={w * 0.18} height={Math.max(h * 0.035, 3)} rx={1.5} />
      <rect className="foot" x={w * 0.56} y={h * 0.9} width={w * 0.18} height={Math.max(h * 0.035, 3)} rx={1.5} />
    </g>
  );
}
