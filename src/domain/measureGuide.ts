// Length input in centimetres or metres, and the topics of the measuring guide. No camera or device is needed: a tape measure is enough.
export type LenUnit = 'cm' | 'm';
/** Parse "75", "75,5" or "0.75" for the chosen unit. Returns centimetres rounded to 0.5, or null when not a positive number. */
export function parseLength(raw: string, unit: LenUnit): number | null {
  const n = Number(raw.trim().replace(',', '.'));
  if (!raw.trim() || !Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * (unit === 'm' ? 100 : 1) * 2) / 2;
}
export const showLength = (cm: number, unit: LenUnit) => String(unit === 'm' ? Math.round(cm) / 100 : cm);
export type GuideTopic = 'door' | 'passage' | 'room' | 'furniture' | 'equipment';
export const GUIDE_TOPICS: GuideTopic[] = ['door', 'passage', 'room', 'furniture', 'equipment'];
