import { ROOF, type Game } from './game';
import { BLUR_F, CARD_F, CARD_V, COPY_F, MESH_F, MESH_V, QUAD_V, SHOW_F, SKY_F } from './glsl';
import { gem, noise, ring, rock, ship, type Mesh } from './shapes';

export type V = [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V): V => mul(a, 1 / (Math.hypot(...a) || 1)), mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const spot = (a: number, r: number, y: number): V => [r * Math.cos(a), y, -r * Math.sin(a)];
export const forward = (a: number): V => [-Math.sin(a), 0, -Math.cos(a)], outward = (a: number): V => [Math.cos(a), 0, -Math.sin(a)];
export const ICE: V = [0.35, 0.95, 1.5], GOLD: V = [1.7, 1.0, 0.3], MINT: V = [0.45, 1.5, 0.85], FIRE: V = [1.6, 0.55, 0.14];

type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
interface Tex { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number }
interface Bit { p: V; v: V; c: V; size: number; age: number; life: number; streak: number; drag: number }
const MAX = 900, SCALE = 0.088;
export interface Look { intro: number; power: number; hurt: number; blue: number; show: boolean; shake: number; still: boolean }

export class View {
  private gl: WebGL2RenderingContext; private sky: Prog; private mesh: Prog; private card: Prog; private blur: Prog; private final: Prog; private copy: Prog;
  private made: Record<string, { vao: WebGLVertexArrayObject; n: number }> = {}; private rocks = 4; private cards: WebGLVertexArrayObject; private cardBuf: WebGLBuffer; private cardData = new Float32Array(MAX * 14); private n = 0; private none: WebGLVertexArrayObject; private noise: WebGLTexture;
  private back?: Tex; private whole?: Tex; private soft: Tex[] = []; private msaa?: { f: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer }; private samples = 4; private made4 = 0;
  private bits: Bit[] = []; private dust: { a: number; r: number; y: number; k: number }[] = [];
  w = 1; h = 1; quality = 0.72; time = 0; private slow = 0; private fast = 0; private eye: V = [6, 1, 0]; private aim: V = [0, 0, 0]; private roll = 0; private tip = 0; private vp = new Float32Array(16); private up: V = [0, 1, 0]; private started = false;
  constructor(private c: HTMLCanvasElement) {
    const gl = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
    this.gl = gl; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('hdr');
    const build = (v: string, f: string): Prog => {
      const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const o = gl.createShader(k)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) ?? 'shader'); }
      gl.linkProgram(p); const seen = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n)); return seen.get(n)!; } };
    };
    this.sky = build(QUAD_V, SKY_F); this.mesh = build(MESH_V, MESH_F); this.card = build(CARD_V, CARD_F); this.blur = build(QUAD_V, BLUR_F); this.final = build(QUAD_V, SHOW_F); this.copy = build(QUAD_V, COPY_F);
    const put = (name: string, m: Mesh) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, o); }); this.made[name] = { vao, n: m.count }; };
    put('ship', ship()); put('gem', gem()); put('ring', ring(0.035)); put('band', ring(0.12)); for (let i = 0; i < this.rocks; i++) put(`rock${i}`, rock(i + 11));
    this.cards = gl.createVertexArray(); this.cardBuf = gl.createBuffer(); gl.bindVertexArray(this.cards); gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf); gl.bufferData(gl.ARRAY_BUFFER, this.cardData.byteLength, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 4, 16], [2, 4, 32], [3, 2, 48]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 56, o); gl.vertexAttribDivisor(i, 1); });
    this.none = gl.createVertexArray(); gl.bindVertexArray(null); this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (let i = 0; i < 80; i++) this.dust.push({ a: Math.random() * 1.2, r: 0, y: 0, k: Math.random() });
  }
  private tex(w: number, h: number): Tex {
    const { gl } = this, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t, w, h };
  }
  resize() {
    const { gl, c } = this, d = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 1.6 : 1.5), w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d));
    if (w !== this.w || h !== this.h || !this.whole) {
      this.w = c.width = w; this.h = c.height = h; [this.whole, ...this.soft].forEach((x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } }); if (this.msaa) { gl.deleteFramebuffer(this.msaa.f); gl.deleteRenderbuffer(this.msaa.c); gl.deleteRenderbuffer(this.msaa.d); }
      this.whole = this.tex(w, h); const q = (n: number) => this.tex(Math.max(2, w >> n), Math.max(2, h >> n)); this.soft = [q(2), q(2), q(3), q(3), q(5), q(5)];
      const f = gl.createFramebuffer(), cb = gl.createRenderbuffer(), db = gl.createRenderbuffer(); this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      const make = (n: number) => { gl.bindRenderbuffer(gl.RENDERBUFFER, cb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, db); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, db); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; };
      if (!make(this.samples)) make(0); this.msaa = { f, c: cb, d: db }; this.made4 = 0;
    }
    if (this.made4 !== this.quality) { if (this.back) { gl.deleteTexture(this.back.t); gl.deleteFramebuffer(this.back.f); } this.back = this.tex(Math.round(w * this.quality), Math.round(h * this.quality)); this.made4 = this.quality; }
  }
  /** The curved light is the expensive part, so its resolution follows what the machine can do. */
  pace(real: number) {
    if (real > 0.4) return; if (real > 0.0225) { this.slow++; this.fast = 0; } else { this.slow = Math.max(0, this.slow - 0.5); this.fast++; }
    if (this.slow > 24 && this.quality > 0.26) { this.quality = Math.max(0.25, this.quality * 0.82); this.slow = 0; this.fast = -900; } else if (this.fast > 240 && this.quality < 0.95) { this.quality = Math.min(0.95, this.quality * 1.12); this.fast = 0; }
  }
  burst(p: V, c: V, n: number, force: number, size = 0.012, base: V = [0, 0, 0]) { for (let i = 0; i < n && this.bits.length < 420; i++) { const y = Math.random() * 2 - 1, a = Math.random() * 6.283, k = Math.sqrt(1 - y * y), s = force * (0.3 + Math.random()); this.bits.push({ p: [...p], v: add(base, [k * Math.cos(a), y, k * Math.sin(a)], s), c: mul(c, 0.6 + Math.random()), size: size * (0.5 + Math.random()), age: 0, life: 0.35 + Math.random() * 0.7, streak: 0.05, drag: 2 }); } }
  flash(p: V, c: V, size: number, life = 0.35) { this.bits.push({ p: [...p], v: [0, 0, 0], c, size, age: 0, life, streak: 0, drag: 0 }); }
  clear() { this.bits.length = 0; }
  private put(p: V, size: number, dir: V, c: V, a: number, kind: number, seed = 0) { if (this.n >= MAX) return; this.cardData.set([p[0], p[1], p[2], size, dir[0], dir[1], dir[2], 0, c[0], c[1], c[2], a, kind, seed], this.n++ * 14); }
  /** where a point lands on the page, in CSS pixels, or null when it is behind you */
  project(p: V): [number, number] | null { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < 0.05) return null; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * this.c.clientWidth, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * this.c.clientHeight]; }

  draw(g: Game, dt: number, look: Look) {
    const { gl } = this; this.resize(); if (!this.whole || !this.back || !this.msaa) return; this.time += dt; const T = this.time;
    const f = forward(g.a), o = outward(g.a), P = spot(g.a, g.r, g.y), tall = this.h > this.w;
    /* camera: behind the ship, turned toward the hole, because the way ahead bends that way */
    const yaw = (tall ? 0.42 : 0.5) + 0.05 * (g.r - 2), dir = unit(add(add(mul(f, Math.cos(yaw)), o, -Math.sin(yaw)), [0, 1, 0], -0.13 - (g.y - 0.5) * 0.12)), far = tall ? 0.66 : 0.52;
    let eye = add(add(P, dir, -far), [0, 1, 0], 0.075); eye[1] = Math.max(0.075, eye[1]); let aim = add(eye, dir);
    if (look.intro > 0) { const a = 0.6 + T * 0.03, wide = spot(a, tall ? 11.5 : 7.6, tall ? 1.5 : 0.82), k = look.intro * look.intro * (3 - 2 * look.intro), side = mul(forward(a), tall ? 0 : -2.7); eye = mix(eye, wide, k); aim = mix(aim, add(add(wide, unit(add(mul(wide, -1), side)), 1), [0, tall ? -0.22 : 0.03, 0]), k); }
    const lag = this.started && look.intro <= 0 ? 1 - Math.exp(-dt * 14) : 1; this.started = true;
    // follow in the turning frame: shift the old camera by the way the ship moved, then ease the rest
    this.eye = mix(this.eye, eye, look.intro > 0 ? 1 : lag); this.aim = mix(this.aim, aim, look.intro > 0 ? 1 : lag); if (Math.hypot(...add(this.eye, eye, -1)) > 0.03) { this.eye = add(eye, unit(add(this.eye, eye, -1)), 0.03); this.aim = add(aim, unit(add(this.aim, aim, -1)), 0.03); }
    const E: V = add(this.eye, look.still ? [0, 0, 0] : [Math.sin(T * 61) * look.shake * 0.02, Math.sin(T * 73 + 1) * look.shake * 0.02, Math.sin(T * 67 + 2) * look.shake * 0.02]);
    const ahead = unit(add(this.aim, E, -1)), lean = look.still ? 0 : this.roll * 0.12 * (1 - look.intro), r0 = unit(cross(ahead, [0, 1, 0])), u0 = cross(r0, ahead), right = unit(add(mul(r0, Math.cos(lean)), u0, Math.sin(lean))), up = cross(right, ahead); this.up = up;
    const fov = tall ? 1.32 : 1.02 + (look.still ? 0 : g.push * 0.35 + 0.1 * smooth(2.2, 1.2, g.r)) * (1 - look.intro), ty = Math.tan(fov / 2), tx = ty * this.w / this.h, near = 0.03, deep = 40;
    { const a = (deep + near) / (deep - near), b = -2 * deep * near / (deep - near), m = this.vp, e = [dot(right, E), dot(up, E), dot(ahead, E)]; for (let i = 0; i < 3; i++) { m[i * 4] = right[i] / tx; m[i * 4 + 1] = up[i] / ty; m[i * 4 + 2] = ahead[i] * a; m[i * 4 + 3] = ahead[i]; } m[12] = -e[0] / tx; m[13] = -e[1] / ty; m[14] = -e[2] * a + b; m[15] = -e[2]; }
    const all = (q: Prog) => { gl.useProgram(q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(q.u('uNoise'), 0); gl.uniform1f(q.u('uTime'), T); gl.uniform3fv(q.u('uCam'), E); gl.uniformMatrix4fv(q.u('uVP'), false, this.vp); };
    /* the sky */
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.none); gl.bindFramebuffer(gl.FRAMEBUFFER, this.back.f); gl.viewport(0, 0, this.back.w, this.back.h); all(this.sky);
    gl.uniformMatrix3fv(this.sky.u('uRay'), false, new Float32Array([...right, ...up, ...ahead])); gl.uniform2f(this.sky.u('uTan'), tx, ty); gl.uniform1f(this.sky.u('uSteps'), this.quality < 0.4 ? 90 : 130); gl.uniform1f(this.sky.u('uBlue'), look.blue); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaa.f); gl.viewport(0, 0, this.w, this.h); gl.useProgram(this.copy.p); gl.bindTexture(gl.TEXTURE_2D, this.back.t); gl.uniform1i(this.copy.u('uT'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    /* solid things */
    const m = this.mesh; all(m); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.n = 0;
    const solid = (name: string, kind: number, at: V, x: V, y: V, z: V, size: V, glow: V = [0, 0, 0], ga = 0, fade = 1, seed = 0) => { gl.uniform1f(m.u('uKind'), kind); gl.uniform3fv(m.u('uAt'), at); gl.uniform3fv(m.u('uSize'), size); gl.uniformMatrix3fv(m.u('uRot'), false, new Float32Array([...x, ...y, ...z])); gl.uniform4f(m.u('uGlow'), glow[0], glow[1], glow[2], ga); gl.uniform1f(m.u('uFade'), fade); gl.uniform1f(m.u('uSeed'), seed); gl.bindVertexArray(this.made[name].vao); gl.drawArrays(gl.TRIANGLES, 0, this.made[name].n); };
    const spin = (a: number, b: number): [V, V, V] => { const x: V = [Math.cos(a), 0, Math.sin(a)], y: V = unit([Math.sin(b) * -Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]); return [x, y, cross(x, y)]; };
    for (const q of g.things) {
      if (q.gone) continue; const [r, y] = g.place(q), p = spot(q.a, r, y), fade = smooth(0, 0.45, g.ahead + 0.02 - (q.a - g.a)) * smooth(-0.5, -0.3, q.a - g.a); if (fade <= 0) continue; const s = q.phase;
      if (q.kind === 'rock') { const [x, yy, z] = spin(T * (0.3 + 0.2 * Math.sin(s)) + s, s * 2 + T * 0.35); solid(`rock${q.id % this.rocks}`, 1, p, x, yy, z, [q.size, q.size, q.size], [0, 0, 0], 0, fade, s); }
      else if (q.kind === 'jet') { this.put(spot(q.a, r, 0.72), q.size * 2.5, [0, 0.74, 0], [1, 1, 1], fade, 2, s); this.put(spot(q.a, r, 0.03), 0.34, [0, 0, 0], FIRE, 0.8 * fade, 0); }
      else if (q.kind === 'gate') { const F = forward(q.a), O = outward(q.a), U: V = [0, 1, 0], pulse = 1 + 0.15 * Math.sin(T * 4); solid('ring', 3, p, O, U, mul(F, -1), [q.size * 1.05, q.size * 1.05, q.size], ICE, 2.4 * pulse, fade); solid('ring', 2, p, O, U, mul(F, -1), [q.size * 1.18, q.size * 1.18, q.size * 1.2], [0.5, 0.7, 1], 0.35, fade); this.put(p, q.size, [0, 0, 0], ICE, 0.8 * fade, 3); this.put(p, q.size * 2.6, [0, 0, 0], ICE, 0.12 * fade, 0); }
      else {
        const col = q.kind === 'data' ? ICE : q.kind === 'core' ? GOLD : MINT, b = 1 + 0.12 * Math.sin(T * 5 + s), z = (q.kind === 'data' ? 0.032 : 0.052) * b, [X, Y, Z] = spin(T * 1.8 + s, 0.2); solid('gem', 2, p, X, Y, Z, [z, z, z], col, 1.7, fade);
        if (q.kind !== 'data') { const [A, B, C] = spin(T * 1.1 + s, 1.1 + Math.sin(T + s) * 0.4); solid('ring', 2, p, A, B, C, [z * 2.1, z * 2.1, z * 2.1], col, 1.3, fade); } this.put(p, q.kind === 'data' ? 0.1 : 0.2, [0, 0, 0], col, 0.42 * fade, 0);
      }
    }
    /* the ship */
    if (look.show) {
      const want = clamp(g.vr * 0.75, -0.95, 0.95), k = 1 - Math.exp(-dt * 7); this.roll += (want - this.roll) * k; this.tip += (clamp(g.vy * 0.5, -0.5, 0.5) - this.tip) * k;
      const bend = 0.2 - g.vr * 0.12, F0 = add(mul(f, Math.cos(bend)), o, -Math.sin(bend)), R0 = unit(cross(F0, [0, 1, 0])), F = unit(add(mul(F0, Math.cos(this.tip)), [0, 1, 0], Math.sin(this.tip))), U0 = cross(R0, F), R = add(mul(R0, Math.cos(this.roll)), U0, -Math.sin(this.roll)), U = cross(R, F), blink = g.safe > 0 && g.push <= 0 && Math.sin(T * 38) > 0.2;
      gl.uniform1f(m.u('uPower'), look.power); solid('ship', 0, P, R, U, mul(F, -1), [SCALE, SCALE, SCALE], blink ? [1.4, 0.35, 0.1] : g.push > 0 ? ICE : [0, 0, 0], blink ? 0.5 : g.push * 0.5);
      for (const s of [1, -1]) { const e = add(add(add(P, R, 0.315 * s * SCALE), U, -0.035 * SCALE), F, -0.8 * SCALE), L = 0.03 + 0.055 * look.power + g.push * 0.16 + Math.random() * 0.008; this.put(add(e, F, -L), 0.0085, mul(F, -L), [0.35, 0.95, 2.4], 2.2, 4); this.put(add(e, F, -L * 0.5), 0.0045, mul(F, -L * 0.5), [2.2, 2.6, 3], 2.4, 4); this.put(e, 0.022 + 0.014 * look.power, [0, 0, 0], [0.35, 0.8, 1.8], 0.55, 0); }
      this.put(add(add(P, R, -0.93 * SCALE), F, -0.85 * SCALE), 0.012, [0, 0, 0], [2, 0.2, 0.1], 0.9 * +(Math.sin(T * 5) > 0.2), 0); this.put(add(add(P, R, 0.93 * SCALE), F, -0.85 * SCALE), 0.012, [0, 0, 0], [0.2, 2, 0.6], 0.9 * +(Math.sin(T * 5) > 0.2), 0);
      // embers streaming past
      if (look.intro < 0.5) for (const d of this.dust) { if (d.a < g.a - 0.35 || d.a > g.a + 1.5 || !d.r) { d.a = g.a + (d.r ? 0.9 + Math.random() * 0.5 : Math.random() * 1.4); d.r = Math.max(1.15, g.r + (Math.random() - 0.5) * 2.2); d.y = 0.03 + Math.random() * ROOF; } const c = 0.25 + 0.75 * d.k; this.put(spot(d.a, d.r, d.y), 0.0016 + 0.0016 * d.k, mul(forward(d.a), 0.03 + g.push * 0.16), d.r > 1.9 ? [1.5 * c, 0.7 * c, 0.3 * c] : [0.6 * c, 0.8 * c, 1.2 * c], 0.9 * smooth(1.5, 0.9, d.a - g.a), 1); }
    }
    for (const b of this.bits) { b.age += dt; const s = Math.exp(-b.drag * dt); b.v = mul(b.v, s); b.p = add(b.p, b.v, dt); const k = 1 - b.age / b.life; if (k > 0) this.put(b.p, b.size * (b.streak ? 1 : 0.4 + 0.6 * (1 - k)), b.streak ? mul(b.v, b.streak) : [0, 0, 0], b.c, k * k * 1.6, b.streak ? 1 : 0); } this.bits = this.bits.filter((b) => b.age < b.life);
    /* light */
    all(this.card); gl.uniform3fv(this.card.u('uUp'), this.up); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cardData.subarray(0, this.n * 14)); gl.bindVertexArray(this.cards); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    /* bloom and film */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.whole.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(this.none); gl.useProgram(this.blur.p); gl.uniform1i(this.blur.u('uT'), 0); const pass = (a: Tex, b: Tex, x: number, y: number, cut = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(this.blur.u('uD'), x / b.w, y / b.h); gl.uniform1f(this.blur.u('uCut'), cut); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const [a1, a2, b1, b2, c1, c2] = this.soft; pass(this.whole, a1, 1, 0, 0.75); pass(a1, a2, 0, 1); pass(a2, b1, 1, 0); pass(b1, b2, 0, 1); pass(b2, b1, 1.8, 0); pass(b1, b2, 0, 1.8); pass(b2, c1, 1, 0); pass(c1, c2, 0, 1); pass(c2, c1, 2, 0); pass(c1, c2, 0, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.useProgram(this.final.p); [this.whole, a2, b2, c2].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); gl.uniform1i(this.final.u(['uT', 'uB1', 'uB2', 'uB3'][i]), i); });
    gl.uniform4f(this.final.u('uHurt'), 0.9, 0.08, 0.02, look.hurt * 0.7); gl.uniform1f(this.final.u('uSeed'), T % 7); gl.uniform1f(this.final.u('uSplit'), look.still ? 0 : look.blue + g.push); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
}
