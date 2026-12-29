import { rng } from './game';
type V = [number, number, number];
export interface Mesh { data: Float32Array<ArrayBuffer>; count: number }          // position, normal, material
/** Collects surfaces; each `sheet` is smooth inside and has sharp edges to the others. */
class Clay {
  out: number[] = [];
  sheet(p: V[][], mat: number, close = false) {
    const h = p.length, w = p[0].length, n: V[][] = p.map((r) => r.map(() => [0, 0, 0])), W = close ? w : w - 1;
    const face = (a: V, b: V, c: V): V => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    const each = (f: (i: number, j: number, a: number[], b: number[], c: number[]) => void) => { for (let i = 0; i < h - 1; i++) for (let j = 0; j < W; j++) { const k = (j + 1) % w; f(i, j, [i, j], [i + 1, j], [i + 1, k]); f(i, j, [i, j], [i + 1, k], [i, k]); } };
    each((_i, _j, a, b, c) => { const f = face(p[a[0]][a[1]], p[b[0]][b[1]], p[c[0]][c[1]]); for (const q of [a, b, c]) for (let k = 0; k < 3; k++) n[q[0]][q[1]][k] += f[k]; });
    each((_i, _j, a, b, c) => { for (const q of [a, b, c]) { const v = n[q[0]][q[1]], l = Math.hypot(...v) || 1; this.out.push(...p[q[0]][q[1]], v[0] / l, v[1] / l, v[2] / l, mat); } });
  }
  /** a tube along z: [z, half width, half height, centre x, centre y, squareness] */
  tube(s: number[][], mat: number, sides = 28) {
    this.sheet(s.map(([z, w, h, x = 0, y = 0, e = 1]) => Array.from({ length: sides }, (_, j): V => { const a = -j / sides * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [x + Math.sign(c) * Math.abs(c) ** e * w, y + Math.sign(q) * Math.abs(q) ** e * h, z]; })), mat, true);
  }
  /** a thin swept blade from root to tip: [x, y, front z, back z, thickness] */
  blade(s: number[][], mat: number, flip = false) {
    const prof = [[0, 0], [0.06, 0.6], [0.3, 1], [0.7, 0.62], [1, 0.04], [0.7, -0.4], [0.3, -0.7], [0.06, -0.5]]; if (flip) prof.reverse();
    const up = (i: number): [number, number] => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return flip ? [y / l, -x / l] : [-y / l, x / l]; };
    this.sheet(s.map(([x, y, f, b, t], i) => prof.map(([u, k]): V => { const [ux, uy] = up(i); return [x + ux * k * t, y + uy * k * t, f + (b - f) * u]; })), mat, true);
  }
  done(): Mesh { return { data: new Float32Array(this.out), count: this.out.length / 7 }; }
}
/** Nose toward -z, about two units long. Materials: 0 hull, 1 dark metal, 2 glass, 3 engine light, 4 paint. */
export function ship(): Mesh {
  const c = new Clay();
  c.tube([[-1.12, 0.004, 0.004, 0, -0.03], [-1.02, 0.045, 0.03, 0, -0.025], [-0.8, 0.105, 0.07, 0, -0.012], [-0.5, 0.165, 0.112, 0, 0, 0.9], [-0.15, 0.215, 0.14, 0, 0, 0.8], [0.25, 0.235, 0.135, 0, 0, 0.75], [0.6, 0.2, 0.115, 0, 0, 0.75], [0.78, 0.15, 0.085, 0, 0, 0.8]], 0, 36);
  c.tube([[0.78, 0.15, 0.085, 0, 0, 0.8], [0.83, 0.1, 0.055, 0, 0, 0.9], [0.83, 0.001, 0.001]], 1, 36);
  c.tube([[-0.62, 0.002, 0.002, 0, 0.085], [-0.55, 0.055, 0.045, 0, 0.09], [-0.36, 0.092, 0.092, 0, 0.1], [-0.12, 0.088, 0.098, 0, 0.105], [0.1, 0.05, 0.06, 0, 0.11], [0.2, 0.002, 0.004, 0, 0.115]], 2, 24);
  c.tube([[0.02, 0.002, 0.004, 0, 0.13], [0.14, 0.05, 0.05, 0, 0.125], [0.45, 0.062, 0.055, 0, 0.105], [0.72, 0.03, 0.03, 0, 0.09], [0.74, 0.001, 0.001, 0, 0.09]], 1, 16);
  for (const m of [1, -1]) {
    const f = m < 0;
    c.blade([[0.14 * m, 0, -0.42, 0.62, 0.05], [0.36 * m, -0.015, -0.1, 0.64, 0.036], [0.66 * m, -0.05, 0.24, 0.72, 0.022], [0.92 * m, -0.09, 0.5, 0.8, 0.012]], 0, f);
    c.blade([[0.915 * m, -0.09, 0.44, 0.92, 0.012], [0.945 * m, -0.02, 0.52, 0.94, 0.014], [0.985 * m, 0.13, 0.7, 0.98, 0.008]], 4, f); c.blade([[0.915 * m, -0.085, 0.46, 0.9, 0.012], [0.945 * m, -0.15, 0.6, 0.92, 0.008]], 4, !f);
    c.blade([[0.13 * m, 0.07, 0.3, 0.8, 0.02], [0.2 * m, 0.2, 0.5, 0.88, 0.014], [0.25 * m, 0.33, 0.68, 0.95, 0.007]], 0, f);
    // engine: intake, body, nozzle, fire
    const x = 0.315 * m, y = -0.035;
    c.tube([[-0.06, 0.05, 0.045, x, y], [-0.1, 0.075, 0.066, x, y], [0.0, 0.094, 0.083, x, y], [0.4, 0.1, 0.09, x, y], [0.66, 0.088, 0.08, x, y]], 0, 24); c.tube([[-0.06, 0.05, 0.045, x, y], [0.02, 0.03, 0.028, x, y], [-0.02, 0.001, 0.001, x, y]], 1, 24);
    c.tube([[0.66, 0.088, 0.08, x, y], [0.7, 0.093, 0.085, x, y], [0.84, 0.072, 0.066, x, y], [0.84, 0.06, 0.055, x, y], [0.76, 0.052, 0.048, x, y]], 1, 24); c.tube([[0.77, 0.056, 0.052, x, y], [0.775, 0.001, 0.001, x, y]], 3, 24);
  }
  return c.done();
}
export function rock(seed: number): Mesh {
  const rnd = rng(seed), bumps = Array.from({ length: 16 }, () => { const y = rnd() * 2 - 1, a = rnd() * 6.283, k = Math.sqrt(1 - y * y); return [k * Math.cos(a), y, k * Math.sin(a), rnd() < 0.55 ? -0.1 - rnd() * 0.16 : 0.12 + rnd() * 0.22, 3 + rnd() * 9]; }), st: V = [0.8 + rnd() * 0.35, 0.72 + rnd() * 0.3, 0.85 + rnd() * 0.35], c = new Clay(), N = 26, M = 36, g: V[][] = [];
  for (let i = 0; i <= N; i++) { const row: V[] = []; for (let j = 0; j < M; j++) { const u = i / N * Math.PI, a = -j / M * Math.PI * 2, d: V = [Math.sin(u) * Math.cos(a), -Math.cos(u), Math.sin(u) * Math.sin(a)]; let k = 0.92; for (const b of bumps) k += b[3] * Math.exp((d[0] * b[0] + d[1] * b[1] + d[2] * b[2] - 1) * b[4]); row.push([d[0] * k * st[0], d[1] * k * st[1], d[2] * k * st[2]]); } g.push(row); }
  c.sheet(g, 0, true); return c.done();
}
export function gem(): Mesh {
  const c = new Clay(), t: V = [0, 1.25, 0], b: V = [0, -1.25, 0], m = Array.from({ length: 6 }, (_, i): V => [Math.cos(i * Math.PI / 3) * 0.72, 0, Math.sin(i * Math.PI / 3) * 0.72]);
  for (let i = 0; i < 6; i++) { const p = m[i], q = m[(i + 1) % 6]; c.sheet([[t, t], [q, p]], 0); c.sheet([[q, p], [b, b]], 0); } return c.done();
}
/** a ring standing across the way, facing z */
export function ring(tube: number): Mesh { const c = new Clay(); c.sheet(Array.from({ length: 73 }, (_, i) => Array.from({ length: 12 }, (_, j): V => { const a = i / 72 * Math.PI * 2, q = j / 12 * Math.PI * 2, r = 1 + Math.cos(q) * tube; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(q) * tube]; })), 0, true); return c.done(); }
/** tileable clouds, three different ones in three channels */
export function noise(n = 256) {
  const out = new Uint8Array(n * n * 4), rnd = rng(4);
  for (let ch = 0; ch < 3; ch++) {
    const f = new Float32Array(n * n); let amp = 1;
    for (let cells = 4; cells <= 64; cells *= 2) { const g = Float32Array.from({ length: cells * cells }, () => rnd()), s = (v: number) => v * v * v * (v * (v * 6 - 15) + 10); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * cells, v = y / n * cells, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), k = (p: number, q: number) => g[(q % cells) * cells + p % cells]; f[y * n + x] += amp * ((k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b); } amp *= 0.55; }
    let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n * n; i++) out[i * 4 + ch] = Math.round(255 * (f[i] - lo) / (hi - lo));
  }
  return out;
}
