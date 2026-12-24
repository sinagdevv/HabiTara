// The HabiTara mark (public/brand): an open floor plan, its doorway, the door swing, and the person arriving home.
// Colours follow the theme through CSS variables, so it works in light, evening and high-contrast themes.
export function Mark({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M26 54H10V10h44v44H44" fill="none" stroke="var(--euc-ink)" strokeWidth="7" strokeLinecap="square" />
      <path d="M44 54V36" stroke="var(--terra)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M44 36A18 18 0 0 1 26 54" fill="none" stroke="var(--terra)" strokeWidth="2.4" strokeDasharray="3.2 3.2" />
      <circle cx="27" cy="27" r="6" fill="var(--euc)" />
    </svg>
  );
}
