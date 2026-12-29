import { describe, expect, it } from 'vitest';
import { EVERY, Game, HULL, NO_RETURN, STEP, WARN, YEARS, homeRate, pilot, pull, worth, type Steer } from './game';

const run = (g: Game, secs: number, f: (g: Game) => Steer) => { let s: Steer = { x: 0, y: 0, boost: false }; for (let i = 0; i < secs / STEP && g.fate === 'fly'; i++) { if (i % 6 === 0) s = f(g); g.step(s); g.news.length = 0; } return g; };          // hands move 20 times a second
const empty = (g: Game) => { g.things.length = 0; return g; };
describe('the hole', () => {
  it('pulls you in if you let go', () => { const g = new Game(1); run(g, 60, (q) => { empty(q); return { x: 0, y: 0, boost: false }; }); expect(g.fate).toBe('fell'); });
  it('can be beaten outside the point of no return, not inside it', () => {
    const from = (r: number) => { const g = new Game(1); g.r = r; run(g, 5, (q) => { empty(q); return { x: 1, y: 0, boost: false }; }); return g; };
    expect(from(NO_RETURN + 0.03).r).toBeGreaterThan(3); expect(from(NO_RETURN - 0.03).fate).toBe('fell');
  });
  it('gives a boost that saves you from a little deeper', () => { const g = new Game(1); g.r = NO_RETURN - 0.03; run(g, 3, (q) => { empty(q); return { x: 1, y: 0, boost: true }; }); expect(g.fate).toBe('fly'); expect(g.r).toBeGreaterThan(2); });
  it('makes everything grow steeper as you get close', () => { for (let r = 1.25; r < 6; r += 0.25) { expect(pull(r)).toBeGreaterThan(pull(r + 0.25)); expect(homeRate(r)).toBeGreaterThan(homeRate(r + 0.25)); expect(worth(r)).toBeGreaterThanOrEqual(worth(r + 0.25)); } expect(worth(1.3)).toBeGreaterThanOrEqual(8); expect(worth(5)).toBe(1); });
});
describe('a run', () => {
  it('is the same every time for the same seed', () => { const a = run(new Game(5), 40, (g) => pilot(g)), b = run(new Game(5), 40, (g) => pilot(g)); expect([a.a, a.r, a.data, a.hull, a.home]).toEqual([b.a, b.r, b.data, b.hull, b.home]); });
  it('ends when nobody is left at home', () => { const g = new Game(3); g.home = YEARS - 0.1; run(g, 5, (q) => { empty(q); return pilot(q); }); expect(g.fate).toBe('late'); });
  it('breaks the ship after three hits, never two in one moment', () => {
    const g = new Game(3), hits: number[] = [];
    for (let i = 0; i < 20 / STEP && g.fate === 'fly'; i++) { empty(g); g.things.push({ id: i, kind: 'rock', a: g.a + 0.01, r: g.r, y: g.y, size: 0.1, sway: 0, phase: 0, gone: false, near: false }); g.step({ x: 0.3, y: 0, boost: false }); for (const n of g.news.splice(0)) if (n.kind === 'hit') hits.push(g.t); }
    expect(g.fate).toBe('broke'); expect(hits.length).toBe(HULL); expect(hits[1] - hits[0]).toBeGreaterThan(1.5);
  });
  it('warns before the gate opens, and flying through takes you home', () => {
    const g = new Game(9); let warned = 0, opened = 0; for (let i = 0; i < 60 / STEP && g.fate === 'fly'; i++) { if (g.things.length) g.things = g.things.filter((q) => q.kind === 'gate'); g.step(pilot(g, 2.4, true)); for (const n of g.news.splice(0)) { if (n.kind === 'warn') warned = g.t; if (n.kind === 'open') opened = g.t; } }
    expect(g.fate).toBe('home'); expect(opened).toBeCloseTo(EVERY, 1); expect(opened - warned).toBeCloseTo(WARN, 1);
  });
});
describe('fairness', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  it('lets a careful pilot reach the first gate and go home, nearly always', () => { const home = seeds.filter((s) => run(new Game(s), 40, (g) => pilot(g, 2.8, true)).fate === 'home').length; expect(home).toBeGreaterThanOrEqual(36); });
  it('lets the same pilot live through a minute and a half most of the time', () => { const n = seeds.filter((s) => run(new Game(s), 90, (g) => pilot(g, 3.2)).fate === 'fly').length; expect(n).toBeGreaterThanOrEqual(24); });
  it('pays more for flying deeper, and home pays for it', () => { let far = 0, deep = 0, fh = 0, dh = 0; for (const s of seeds.slice(0, 16)) { const a = run(new Game(s), 25, (g) => pilot(g, 4.6)), b = run(new Game(s), 25, (g) => pilot(g, 1.9)); far += a.data; deep += b.data; fh += a.home / a.t; dh += b.home / b.t; } expect(deep).toBeGreaterThan(far * 1.8); expect(dh).toBeGreaterThan(fh * 2); });
});
