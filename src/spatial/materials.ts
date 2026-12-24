import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const P = { porcelain: '#F7F5EF', midnight: '#182729', eucalyptus: '#3F6B58', terracotta: '#B76043', honey: '#D4A654', oak: '#C8A783', mist: '#DCD8CE' } as const;

// ---------- procedural textures (small canvases, shared, disposed never: the scene lives as long as the page) ----------
function canvas(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
const rnd = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function woodTexture(base: string, dark: string, planks: boolean, seed = 7) {
  return canvas(256, (g, s) => {
    const r = rnd(seed);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    const boards = planks ? 4 : 1, bh = s / boards;
    for (let b = 0; b < boards; b++) {
      g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.05})`; g.fillRect(0, b * bh, s, bh);
      for (let i = 0; i < 26; i++) {
        const y = b * bh + r() * bh; g.strokeStyle = dark; g.globalAlpha = 0.06 + r() * 0.12; g.lineWidth = 0.6 + r() * 1.4;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(s * 0.3, y + (r() - 0.5) * 5, s * 0.6, y + (r() - 0.5) * 5, s, y + (r() - 0.5) * 3); g.stroke();
      }
      g.globalAlpha = 0.5; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(0, b * bh); g.lineTo(s, b * bh); g.stroke();
      const cut = r() * s; g.beginPath(); g.moveTo(cut, b * bh); g.lineTo(cut, (b + 1) * bh); g.stroke(); g.globalAlpha = 1;
    }
  });
}
function tileTexture(base: string, grout: string) {
  return canvas(256, (g, s) => {
    g.fillStyle = grout; g.fillRect(0, 0, s, s);
    const n = 2, ts = s / n, r = rnd(11);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = base; g.fillRect(i * ts + 2, j * ts + 2, ts - 4, ts - 4);
      g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.08})`; g.fillRect(i * ts + 2, j * ts + 2, ts - 4, ts - 4);
    }
  });
}
function speckle(base: string, a: number, seed: number) {
  return canvas(128, (g, s) => {
    const r = rnd(seed); g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * a})`; g.fillRect(r() * s, r() * s, 1 + r() * 1.5, 1 + r() * 1.5); }
  });
}
function rugTexture() {
  return canvas(256, (g, s) => {
    g.fillStyle = '#E8DDC8'; g.fillRect(0, 0, s, s);
    const bands: [number, number, string][] = [[0.04, 0.1, P.terracotta], [0.14, 0.04, P.honey], [0.2, 0.02, P.eucalyptus], [0.78, 0.02, P.eucalyptus], [0.82, 0.04, P.honey], [0.9, 0.06, P.terracotta]];
    for (const [y, h, c] of bands) { g.fillStyle = c; g.globalAlpha = 0.85; g.fillRect(0, y * s, s, h * s); }
    g.globalAlpha = 0.18; g.fillStyle = '#000'; for (let x = 0; x < s; x += 6) g.fillRect(x, 0, 1, s); g.globalAlpha = 1;
  });
}
export function blobTexture() {
  return canvas(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.5);
    gr.addColorStop(0, 'rgba(23,35,38,0.55)'); gr.addColorStop(0.55, 'rgba(23,35,38,0.22)'); gr.addColorStop(1, 'rgba(23,35,38,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
}
export function edgeTexture() {   // soft strip for wall-base ambient occlusion
  return canvas(64, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, 'rgba(23,35,38,0.32)'); gr.addColorStop(1, 'rgba(23,35,38,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
}

// ---------- shared materials ----------
export interface Mats {
  wall: THREE.MeshStandardMaterial; cap: THREE.MeshStandardMaterial; wallBox: THREE.Material[];
  floor: Record<'wood' | 'tile' | 'cement', THREE.MeshStandardMaterial>; ground: THREE.MeshStandardMaterial; plinth: THREE.MeshStandardMaterial; concrete: THREE.MeshStandardMaterial;
  oak: THREE.MeshStandardMaterial; oakDark: THREE.MeshStandardMaterial; oakLight: THREE.MeshStandardMaterial;
  fabricGreen: THREE.MeshStandardMaterial; fabricGreenLight: THREE.MeshStandardMaterial; terracotta: THREE.MeshStandardMaterial; honey: THREE.MeshStandardMaterial; linen: THREE.MeshStandardMaterial; mist: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshStandardMaterial; steel: THREE.MeshStandardMaterial; fridge: THREE.MeshStandardMaterial; black: THREE.MeshStandardMaterial; screen: THREE.MeshStandardMaterial; glass: THREE.MeshPhysicalMaterial;
  pot: THREE.MeshStandardMaterial; leaf: THREE.MeshStandardMaterial; leaf2: THREE.MeshStandardMaterial; soil: THREE.MeshStandardMaterial; stone: THREE.MeshStandardMaterial; rug: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial; shirt: THREE.MeshStandardMaterial; trousers: THREE.MeshStandardMaterial; frame: THREE.MeshStandardMaterial; lampShade: THREE.MeshStandardMaterial;
  blob: THREE.MeshBasicMaterial; edge: THREE.MeshBasicMaterial; basketM: THREE.MeshStandardMaterial; curtain: THREE.MeshStandardMaterial; paper: THREE.MeshStandardMaterial;
}
let cache: Mats | null = null;
const std = (color: string, rough = 0.85, metal = 0, map?: THREE.Texture) => {
  const p: THREE.MeshStandardMaterialParameters = { color, roughness: rough, metalness: metal };
  if (map) p.map = map;
  return new THREE.MeshStandardMaterial(p);
};

export function mats(): Mats {
  if (cache) return cache;
  const woodFloor = woodTexture('#CDAE88', '#7A5B3C', true, 3), tile = tileTexture('#D9E2DD', '#B8C4BE'), cement = speckle('#CFC9BD', 0.12, 5), plaster = speckle('#EFEAE0', 0.05, 9);
  const oakTex = woodTexture('#C8A783', '#6E4F32', false, 21), darkTex = woodTexture('#8A674A', '#3B2818', false, 5);
  const wall = std('#F6F2EA', 0.96, 0, plaster), cap = std('#273A3E', 0.8);
  const blob = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const edge = new THREE.MeshBasicMaterial({ map: edgeTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const rug = std('#fff', 0.98, 0, rugTexture());
  cache = {
    wall, cap, wallBox: [wall, wall, cap, wall, wall, wall],
    floor: { wood: std('#fff', 0.78, 0, woodFloor), tile: std('#fff', 0.3, 0, tile), cement: std('#fff', 0.92, 0, cement) },
    ground: std('#CFD9D2', 1), plinth: std('#fff', 0.7, 0, oakTex), concrete: std('#fff', 0.95, 0, cement),
    oak: std('#fff', 0.62, 0, oakTex), oakDark: std('#fff', 0.6, 0, darkTex), oakLight: std('#E4CFB0', 0.7),
    fabricGreen: std('#5F8073', 1), fabricGreenLight: std('#7C9A8C', 1), terracotta: std(P.terracotta, 0.9), honey: std(P.honey, 0.85), linen: std('#EDE6D6', 0.95), mist: std(P.mist, 0.9),
    ceramic: std('#F5F4F0', 0.22), steel: std('#C4CBC8', 0.35, 0.65), fridge: std('#E7EBE8', 0.32, 0.25), black: std('#1C2527', 0.45), screen: std('#0E1618', 0.2, 0.1),
    glass: new THREE.MeshPhysicalMaterial({ color: '#DDEBEE', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.22, depthWrite: false }),
    pot: std('#B8643F', 0.9), leaf: std('#4F7A5E', 0.8), leaf2: std('#6A9577', 0.8), soil: std('#3A2C22', 1), stone: std('#EBE7DE', 0.5), rug,
    skin: std('#E3C3A0', 0.8), hair: std('#B9B7B0', 0.9), shirt: std(P.eucalyptus, 0.9), trousers: std('#2F3E42', 0.9), frame: std('#2A3A3D', 0.5), lampShade: new THREE.MeshStandardMaterial({ color: '#F6E4B8', roughness: 0.9, emissive: new THREE.Color('#E6B968'), emissiveIntensity: 0 }),
    blob, edge, basketM: std('#B58A5C', 0.95), curtain: std('#E9D8B6', 0.98), paper: std('#FBFAF6', 0.95),
  };
  for (const k of ['wood', 'tile', 'cement'] as const) cache.floor[k].map!.repeat.set(1, 1);
  return cache;
}

/** Per-room floor material clone so each room can repeat its texture at real-world scale (1 tile / board unit = 0.6 m). */
const floorCache = new Map<string, THREE.MeshStandardMaterial>();
export function floorMat(kind: 'wood' | 'tile' | 'cement', wCm: number, hCm: number): THREE.MeshStandardMaterial {
  const k = `${kind}${Math.round(wCm)}x${Math.round(hCm)}`;
  let m = floorCache.get(k);
  if (!m) {
    m = mats().floor[kind].clone();
    m.map = m.map!.clone(); m.map.needsUpdate = true;
    const s = kind === 'tile' ? 0.6 : kind === 'wood' ? 1.0 : 1.4;
    m.map.repeat.set(wCm / 100 / s, hCm / 100 / s);
    floorCache.set(k, m);
  }
  return m;
}

// ---------- shared geometry ----------
const gcache = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.6): THREE.BufferGeometry {   // cm in, metres out
  const k = `b${w}|${h}|${d}|${r}`;
  let g = gcache.get(k);
  if (!g) { g = new RoundedBoxGeometry(w / 100, h / 100, d / 100, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1) / 100); gcache.set(k, g); }
  return g;
}
export function cyl(rt: number, rb: number, h: number, seg = 20): THREE.BufferGeometry {
  const k = `c${rt}|${rb}|${h}|${seg}`;
  let g = gcache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(rt / 100, rb / 100, h / 100, seg); gcache.set(k, g); }
  return g;
}
export function sph(r: number, sx = 1, sy = 1, sz = 1, seg = 16): THREE.BufferGeometry {
  const k = `s${r}|${sx}|${sy}|${sz}`;
  let g = gcache.get(k);
  if (!g) { g = new THREE.SphereGeometry(r / 100, seg, Math.max(8, seg - 4)); g.scale(sx, sy, sz); gcache.set(k, g); }
  return g;
}
export function torus(r: number, t: number, seg = 28): THREE.BufferGeometry {
  const k = `t${r}|${t}`;
  let g = gcache.get(k);
  if (!g) { g = new THREE.TorusGeometry(r / 100, t / 100, 10, seg); gcache.set(k, g); }
  return g;
}
export function plane(w: number, d: number): THREE.BufferGeometry {
  const k = `p${w}|${d}`;
  let g = gcache.get(k);
  if (!g) { g = new THREE.PlaneGeometry(w / 100, d / 100); g.rotateX(-Math.PI / 2); gcache.set(k, g); }
  return g;
}
