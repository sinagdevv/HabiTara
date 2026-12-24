/** Synchronous, side-effect-free WebGL probe. False on the server, on error, or when the context cannot be created. */
let cached: boolean | null = null;
/** The answer cannot change within a page load, and creating a context is expensive, so it is probed once. */
export function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  if (cached !== null) return cached;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return (cached = false);
    (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return (cached = true);
  } catch { return (cached = false); }
}
