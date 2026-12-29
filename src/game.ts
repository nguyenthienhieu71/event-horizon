// The rules, with nothing about drawing. Lengths are in horizon radii: the horizon is at r = 1.
// The ship circles the hole on its own. You only choose how close (r) and how high above the disc (y).

export type Kind = 'rock' | 'jet' | 'data' | 'core' | 'fix' | 'gate';
export interface Thing { id: number; kind: Kind; a: number; r: number; y: number; size: number; sway: number; phase: number; gone: boolean; near: boolean }
export type Happening = { kind: 'data' | 'core' | 'fix' | 'hit' | 'graze' | 'scrape' | 'boost' | 'warn' | 'open' | 'missed' | 'charge'; a: number; r: number; y: number; gain: number };
export type Fate = 'fly' | 'fell' | 'broke' | 'late' | 'home';
export interface Steer { x: number; y: number; boost: boolean }

export const YEARS = 70, HULL = 3, DISC_IN = 1.9, DISC_OUT = 9, FLOOR = 0.1, ROOF = 1.15, SHIP = 0.05, STEP = 1 / 120, EVERY = 26, WARN = 6;
const THRUST = 2.4, DRAG = 2.2;
/** the hole's pull; inside about r = 1.2 it beats the engines */
export const pull = (r: number) => 0.14 + 0.5 / Math.max(0.12, r - 0.75) ** 2;
export const NO_RETURN = 0.75 + Math.sqrt(0.5 / (THRUST - 0.14));
/** Years passing at home for each second on board. The curve is chosen for drama, not derived. */
export const homeRate = (r: number) => 0.045 + 0.42 / Math.max(0.2, r - 0.8) ** 1.35;
/** what a piece of data is worth down here */
export const worth = (r: number) => Math.max(1, Math.round(1 + 4.5 * (1 / Math.max(0.35, r - 0.85) - 0.3)));
export const speed = (r: number, wave: number) => 1.15 + 0.75 / r + Math.min(0.5, wave * 0.055);

export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Game {
  t = 0; home = 0; a = 0; r = 4.2; y = 0.5; vr = 0; vy = 0; hull = HULL; data = 0; combo = 0; comboT = 0; best = 0; charge = 1; picked = 0; safe = 0; push = 0; wave = 0; deepest = 9;
  fate: Fate = 'fly'; things: Thing[] = []; news: Happening[] = []; private next = 1.2; private gateT = EVERY; private warned = false; private ids = 0; private rnd: () => number;
  constructor(seed: number) { this.rnd = rng(seed); }
  get factor() { return worth(this.r) * (1 + Math.min(10, Math.floor(this.combo / 5)) * 0.2); }
  get gate() { return this.things.find((x) => x.kind === 'gate' && !x.gone); }
  get gateIn() { return this.gateT; }
  /** how far ahead things appear, as an angle: they come round the hole */
  get ahead() { return Math.min(2.1, 7 / this.r); }
  private say(kind: Happening['kind'], x: { a: number; r: number; y: number }, gain = 0) { this.news.push({ kind, a: x.a, r: x.r, y: x.y, gain }); }
  private put(kind: Kind, a: number, r: number, y: number, size: number, sway = 0) { this.things.push({ id: this.ids++, kind, a, r, y, size, sway, phase: this.rnd() * 6.283, gone: false, near: false }); }
  /** where a thing is now; some rocks drift */
  place(x: Thing): [number, number] { return x.sway ? [x.r + Math.sin(this.t * 1.3 + x.phase) * x.sway, clamp(x.y + Math.cos(this.t * 1.1 + x.phase) * x.sway * 0.5, 0.12, 1.1)] : [x.r, x.y]; }

  private row() {
    const { rnd, wave } = this, a = this.a + this.ahead, c = clamp(this.r, 1.7, 5.2), k = rnd(), tall = () => 0.16 + rnd() * 0.84; let gap = Math.max(1.15, 1.9 - wave * 0.09);
    if (k < 0.36) {
      // a string of data that leans toward the hole
      const n = 6, r0 = clamp(c + (rnd() - 0.55) * 1.1, 1.5, 5.4), lean = (rnd() - 0.7) * 0.5, y0 = tall(), y1 = clamp(y0 + (rnd() - 0.5) * 0.5, 0.16, 1);
      for (let i = 0; i < n; i++) { const u = i / (n - 1); this.put('data', a + i * 0.24 / c, clamp(r0 + lean * u + Math.sin(u * 3.14) * 0.12, 1.36, 5.8), y0 + (y1 - y0) * u, 0.1); } gap += 1.1;
    } else if (k < 0.72 || (k < 0.88 && wave < 1)) {
      const n = Math.min(9, 3 + Math.floor(wave * 0.8 + rnd() * 2)), sr = c + (rnd() - 0.5) * 1.2, sy = tall();                          // always one clear hole through the field
      for (let i = 0, tries = 0; i < n && tries < 60; tries++) { const r = c + (rnd() - 0.5) * 2.4, y = tall(), size = 0.07 + rnd() ** 2 * 0.13; if (r < 1.3 || Math.hypot(r - sr, y - sy) < size + 0.26) continue; this.put('rock', a + (rnd() - 0.5) * 0.7 / c, r, y, size, wave > 1 && rnd() < 0.3 ? 0.16 : 0); i++; }
      if (rnd() < 0.55) this.put('data', a, clamp(sr, 1.4, 6), sy, 0.1);
    } else if (k < 0.88) {
      // plasma thrown up from the disc: a fence with one gap
      const n = 5, open = Math.floor(rnd() * n), r0 = Math.max(DISC_IN + 0.12, c - 1.1); for (let i = 0; i < n; i++) if (i !== open) this.put('jet', a + (rnd() - 0.5) * 0.08, r0 + i * 0.56, 0.5, 0.085);
      this.put('data', a, r0 + open * 0.56, 0.3 + rnd() * 0.5, 0.1); gap += 0.35;
    } else if (this.hull < HULL && rnd() < 0.4) this.put('fix', a, clamp(c + (rnd() - 0.5) * 1.4, 1.6, 5.4), tall(), 0.12);
    else this.put('core', a, 1.34 + rnd() * 0.34, 0.2 + rnd() * 0.6, 0.13);
    this.next = gap;
  }

  step(s: Steer) {
    if (this.fate !== 'fly') return;
    const dt = STEP; this.t += dt; this.home += homeRate(this.r) * dt; this.safe = Math.max(0, this.safe - dt); this.push = Math.max(0, this.push - dt); this.deepest = Math.min(this.deepest, this.r);
    if ((this.comboT -= dt) < 0) this.combo = 0;
    if (s.boost && this.charge > 0 && this.push <= 0) { this.charge--; this.push = 0.55; this.safe = Math.max(this.safe, 1.2); this.say('boost', this); }
    const x = clamp(s.x, -1, 1), y = clamp(s.y, -1, 1);
    this.vr += (x * THRUST + (this.push > 0 ? 7 : 0) - pull(this.r) - DRAG * this.vr) * dt; this.vy += (y * 3.6 - 3 * this.vy) * dt;
    if (this.r > 6.2) this.vr -= (this.r - 6.2) * 9 * dt;
    this.r += this.vr * dt; this.y += this.vy * dt;
    if (this.y > ROOF) { this.y = ROOF; this.vy = Math.min(0, this.vy); }
    if (this.y < FLOOR) { this.y = FLOOR; if (this.r > DISC_IN) { if (this.vy < -0.25) this.say('scrape', this); this.vy = 0.5; } else this.vy = Math.max(0, this.vy); }
    const v = speed(this.r, this.wave) * dt; this.a += v / this.r;
    if ((this.next -= v) < 0) this.row();
    this.gateT -= dt;
    if (this.gateT < WARN && !this.warned) { this.warned = true; this.say('warn', this); }
    if (this.gateT < 0) { this.gateT = EVERY; this.warned = false; const at = this.a + Math.min(2.1, 6.5 / Math.max(3, this.r)); this.things = this.things.filter((q) => Math.abs(q.a - at) > 0.3 || q.r < 3.4); this.put('gate', at, 4.5, 0.55, 0.42); this.say('open', this); }
    for (const q of this.things) {
      if (q.gone) continue; const arc = (q.a - this.a) * this.r; if (arc > 0.6) continue;
      const [qr, qy] = this.place(q), side = Math.hypot(qr - this.r, q.kind === 'jet' ? 0 : qy - this.y), d = Math.hypot(side, arc), where = { a: q.a, r: qr, y: qy };
      if (q.kind === 'gate') { if (arc <= 0) { q.gone = true; if (side < q.size) { this.fate = 'home'; return; } this.wave++; this.say('missed', where); } continue; }
      if (q.kind === 'rock' || q.kind === 'jet') {
        if (d < q.size * 0.88 + SHIP && this.safe <= 0) { q.gone = q.kind === 'rock'; this.hull--; this.combo = 0; this.safe = 1.7; this.vr += (this.r > qr ? 1 : -0.4) * 0.6; this.say('hit', where); if (this.hull <= 0) { this.fate = 'broke'; return; } }
        else if (!q.near && arc < 0 && side < q.size + SHIP + 0.13) { q.near = true; if (this.safe <= 0) { const g = Math.round(5 * this.factor); this.data += g; this.comboT = 3.5; this.combo++; this.say('graze', where, g); } }
      } else if (d < q.size + SHIP + 0.05) {
        q.gone = true;
        if (q.kind === 'fix') { this.hull = Math.min(HULL, this.hull + 1); this.say('fix', where); continue; }
        this.combo++; this.best = Math.max(this.best, this.combo); this.comboT = 3.5; const g = Math.round((q.kind === 'core' ? 60 : 10) * this.factor); this.data += g; this.say(q.kind, where, g);
        if (++this.picked % 12 === 0 && this.charge < 2) { this.charge++; this.say('charge', where); }
      }
    }
    if (this.things.length && this.things[0].a < this.a - 0.5) this.things = this.things.filter((q) => q.a > this.a - 0.5 && !(q.gone && q.a < this.a));
    if (this.r < 1.02) this.fate = 'fell'; else if (this.home >= YEARS) this.fate = 'late';
  }
}

/** A careful pilot. It flies the opening screen, and in the tests it proves that a run can be survived. */
export function pilot(g: Game, wish = 2.6, seekGate = false): Steer {
  let best = 1e9, tr = g.r, ty = g.y; const v = speed(g.r, g.wave), gate = seekGate ? g.gate : undefined, soon = g.things.filter((q) => !q.gone && q.a > g.a - 0.02 && (q.a - g.a) * g.r < v * 1.5);
  const aim = seekGate && (gate || g.gateIn < WARN) ? 4.5 : wish;
  for (let i = -4; i <= 4; i++) for (let j = 0; j < 7; j++) {
    const r = g.r + i * 0.16, y = 0.17 + j * 0.14; if (r < 1.42) continue; let cost = (gate ? 6 : 0.55) * Math.abs(r - aim) + (gate ? 3 * Math.abs(y - 0.55) : 0) + 0.25 * Math.abs(y - g.y) + 0.2 * Math.abs(r - g.r);
    for (const q of soon) {
      const [qr, qy] = g.place(q), side = Math.hypot(qr - r, q.kind === 'jet' ? 0 : qy - y), eta = Math.max(0, (q.a - g.a) * g.r / v);
      if (q.kind === 'rock' || q.kind === 'jet') { const room = side - q.size - SHIP - (q.sway ? 0.12 : 0); if (room < 0.13) cost += (0.13 - room) * 60 * (1.7 - eta); const mid = Math.hypot(qr - (r + g.r) / 2, q.kind === 'jet' ? 0 : qy - (y + g.y) / 2) - q.size - SHIP; if (eta < 0.45 && mid < 0.08) cost += (0.08 - mid) * 60; }
      else if (q.kind !== 'gate' && side < 0.2 && qr > 1.5) cost -= 1.4 * (1 - eta / 1.6);
    }
    if (cost < best) { best = cost; tr = r; ty = y; }
  }
  return { x: clamp((tr - g.r) * 5 - g.vr * 1.2 + pull(g.r) / THRUST, -1, 1), y: clamp((ty - g.y) * 7 - g.vy * 1.1, -1, 1), boost: g.r < 1.3 && g.vr < 0 };
}
