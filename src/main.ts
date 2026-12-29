import './style.css';
import { Game, NO_RETURN, STEP, WARN, YEARS, pilot, type Steer } from './game';
import { Sound } from './sound';
import { FIRE, GOLD, ICE, MINT, View, forward, spot, type V } from './view';
import { current, heading, num, setLang, t, type Key } from './words';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const canvas = $<HTMLCanvasElement>('#view'), body = document.body, still = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
const LETTERS = [1, 5, 10, 18, 27, 36, 45, 55, 63], store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* fine */ } } };

function start() {
  const view = new View(canvas), sound = new Sound(); sound.on = store.get('ctsk-sound') !== '0';
  let g = new Game(7), mode: 'menu' | 'fly' | 'dying' | 'end' = 'menu', halted = false, intro = 1, hurt = 0, shake = 0, power = 0.4, blue = 0, since = 0, slow = 1, best = Number(store.get('ctsk-best') ?? 0), letter = 0, tips = 0, shown = 0, bestBefore = 0;
  const steer: Steer = { x: 0, y: 0, boost: false }, keys = new Set<string>(); let mouse: [number, number] | null = null, finger: { id: number; x: number; y: number } | null = null;

  /* ---------- hands ---------- */
  const MAP: Record<string, string> = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  addEventListener('keydown', (e) => {
    if (MAP[e.code] && mode === 'fly') { keys.add(MAP[e.code]); mouse = null; e.preventDefault(); }
    if (e.code === 'Space' && mode === 'fly' && !halted) { e.preventDefault(); if (!e.repeat) steer.boost = true; }
    if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'fly') halt(!halted);
  });
  addEventListener('keyup', (e) => { keys.delete(MAP[e.code]); });
  canvas.addEventListener('pointerdown', (e) => { if (mode !== 'fly') return; if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; steer.boost = true; } else if (!finger) { finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; steer.x = steer.y = 0; canvas.setPointerCapture(e.pointerId); } });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { if (mode === 'fly' && !keys.size) mouse = [e.clientX, e.clientY]; } else if (finger?.id === e.pointerId) { const dx = e.clientX - finger.x, dy = e.clientY - finger.y; steer.x = clamp(dx / 58, -1, 1); steer.y = clamp(-dy / 58, -1, 1); const over = Math.hypot(dx, dy) - 80; if (over > 0) { finger.x += dx / (over + 80) * over; finger.y += dy / (over + 80) * over; } } });
  const lift = (e: PointerEvent) => { if (finger?.id === e.pointerId) { finger = null; steer.x = steer.y = 0; } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  $('#boost').addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'fly') steer.boost = true; }); $('#boost').addEventListener('click', (e) => { if (!e.detail && mode === 'fly') steer.boost = true; });
  function hands() {
    if (finger) return; const kx = +keys.has('r') - +keys.has('l'), ky = +keys.has('u') - +keys.has('d');
    if (kx || ky || !mouse) { steer.x += (kx - steer.x) * 0.35; steer.y += (ky - steer.y) * 0.35; return; }
    const s = Math.min(innerWidth, innerHeight) * 0.34, dead = (v: number) => Math.sign(v) * clamp((Math.abs(v) - 0.07) / 0.93); steer.x = dead(clamp((mouse[0] - innerWidth / 2) / s, -1, 1)); steer.y = dead(clamp((innerHeight * 0.52 - mouse[1]) / s, -1, 1));
  }

  /* ---------- words on the page ---------- */
  const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`, age = (y: number) => (Math.floor(y) === 1 ? t('year1') : t('years', { n: Math.floor(y) }));
  let quiet = 0; const line = (k: Key, how = '', secs = 4) => { const e = $('#say'); if (how === 'letter' && quiet > 0.6 && e.className.includes('alarm')) return; e.textContent = t(k); e.className = `on ${how}`; quiet = secs; };
  function words() {
    document.documentElement.lang = current(); document.title = t('title'); { const [a, b] = heading(), h = document.querySelectorAll('#title span'); h[0].textContent = a; h[1].textContent = b; } document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t as Key); }); document.querySelectorAll<HTMLElement>('[data-ta]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.ta as Key)));
    $('#lang').setAttribute('aria-label', t('lang')); $('#best').textContent = best ? t('best', { n: num(best) }) : ''; $('#how').textContent = t(coarse ? 'touch' : 'keys'); $('#sound').setAttribute('aria-pressed', String(sound.on)); if (mode === 'end') report();
  }
  const pops = $('#pops'); function pop(p: V, text: string, cls: string) { const q = view.project(p); if (!q || pops.childElementCount > 9) return; const s = document.createElement('span'); s.textContent = text; s.className = cls; s.style.left = `${clamp(q[0], 30, innerWidth - 30)}px`; s.style.top = `${clamp(q[1], 60, innerHeight - 60)}px`; s.onanimationend = () => s.remove(); pops.append(s); }
  let lastMult = 1;
  function hud(dt: number) {
    shown += (g.data - shown) * Math.min(1, dt * 10); if (g.data - shown < 1) shown = g.data; $('#data').textContent = num(Math.round(shown)); const m = g.factor, el = $('#mult'); el.textContent = `×${num(m, m < 10 && m % 1 > 0.05 ? 1 : 0)}`; el.classList.toggle('up', m > lastMult + 0.01); lastMult = m;
    $('#c-ship').textContent = clock(g.t); $('#c-home').textContent = age(g.home); const b = $('.bar'); (b.firstElementChild as HTMLElement).style.transform = `scaleX(${clamp(g.home / YEARS)})`; b.classList.toggle('old', g.home > YEARS * 0.7);
    [...$('#hull').children].forEach((c, i) => c.classList.toggle('off', i >= g.hull)); $('#hull').setAttribute('aria-label', t('hull', { n: g.hull })); const bt = $<HTMLButtonElement>('#boost'); bt.disabled = !g.charge; bt.lastElementChild!.textContent = `×${g.charge}`; bt.setAttribute('aria-label', t('boostA', { n: g.charge }));
    const at = (r: number) => `${clamp(Math.log(r) / Math.log(6.4)) * 100}%`; $('#gauge .red').style.width = at(NO_RETURN); $('#gauge .me').style.left = at(g.r); $('#gauge .out').style.left = at(4.5); $('#gauge').classList.toggle('gate', !!g.gate || g.gateIn < WARN);
    if ((quiet -= dt) < 0) $('#say').className = '';
  }
  function report() {
    const f = g.fate as 'home' | 'fell' | 'broke' | 'late', won = f === 'home'; $('#end-h').textContent = t(`e.${f}`); $('#end-p').textContent = won ? t(`h.${g.home < 8 ? 0 : g.home < 22 ? 1 : g.home < 45 ? 2 : 3}` as Key) : t(`d.${f}`);
    $('#r-data').textContent = won && g.data > bestBefore ? `${t('r.brought')}. ${t('record')}` : t(won ? 'r.brought' : 'r.lost'); $('#r-n').textContent = num(g.data); $('#r-ship').textContent = clock(g.t); $('#r-home').textContent = age(g.home); $('#r-deep').textContent = t('r.deepv', { n: num(Math.max(1, g.deepest), 2) }); $('#copy').hidden = !won;
  }
  function halt(on: boolean) { if (mode !== 'fly') return; halted = on; $('#halt').hidden = !on; if (on) $('#resume').focus(); else { keys.clear(); mouse = null; } }
  function launch() {
    sound.start(); g = new Game((Math.random() * 2 ** 31) | 0); mode = 'fly'; halted = false; hurt = shake = blue = 0; slow = 1; letter = 0; tips = 0; shown = 0; lastMult = 1; steer.x = steer.y = 0; steer.boost = false; mouse = null; finger = null; keys.clear(); view.clear(); $('#say').className = '';
    body.classList.remove('menu'); body.classList.add('flying'); $('#end').hidden = true; $('#halt').hidden = true; (document.activeElement as HTMLElement | null)?.blur();
  }
  function finish() { mode = 'end'; body.classList.remove('flying'); bestBefore = best; if (g.fate === 'home' && g.data > best) { best = g.data; store.set('ctsk-best', String(best)); } $('#end').hidden = false; words(); $('#end-h').focus({ preventScroll: true }); }

  /* ---------- what just happened ---------- */
  function react() {
    for (const n of g.news.splice(0)) {
      const p = spot(n.a, n.r, n.y), on: V = forward(n.a).map((v) => v * 1.1) as V; if (mode === 'menu') { if (n.kind === 'data' || n.kind === 'core') view.burst(p, ICE, 6, 0.4, 0.006, on); continue; }
      sound.play(n.kind, g.combo);
      if (n.kind === 'data') { view.burst(p, ICE, 12, 0.45, 0.0028, on); view.flash(p, ICE, 0.12); pop(p, `+${num(n.gain)}`, ''); }
      else if (n.kind === 'core') { view.burst(p, GOLD, 34, 0.7, 0.004, on); view.flash(p, GOLD, 0.32, 0.45); pop(p, `+${num(n.gain)}`, 'gold'); }
      else if (n.kind === 'fix') { view.burst(p, MINT, 22, 0.5, 0.004, on); view.flash(p, MINT, 0.3); }
      else if (n.kind === 'graze') { pop(p, `+${num(n.gain)}`, 'dim'); shake = Math.max(shake, 0.25); }
      else if (n.kind === 'scrape') { view.burst(spot(g.a, g.r, 0.03), FIRE, 24, 0.7, 0.003, on); shake = Math.max(shake, 0.4); }
      else if (n.kind === 'hit') { view.burst(p, FIRE, 46, 1.0, 0.005, on); view.flash(p, [2, 1.2, 0.6], 0.5, 0.3); hurt = 1; shake = 1; slow = 0.35; navigator.vibrate?.(90); }
      else if (n.kind === 'boost') { view.flash(spot(g.a, g.r, g.y), ICE, 0.5, 0.4); shake = 0.6; navigator.vibrate?.(30); }
      else if (n.kind === 'warn' || n.kind === 'open' || n.kind === 'missed' || n.kind === 'charge') line(n.kind, '', n.kind === 'warn' ? 4.5 : 3);
    }
  }

  let last = performance.now(), left = 0;
  function frame(now: number) {
    const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; if (document.hidden) { requestAnimationFrame(frame); return; } view.pace(real);
    slow += (1 - slow) * Math.min(1, dt * 3.2);
    if (mode === 'menu') { left += dt; let s = pilot(g, 2.7); while (left > STEP) { left -= STEP; g.step(s); s = { ...s, boost: false }; } g.hull = 3; if (g.fate !== 'fly' || g.home > 60) g = new Game((Math.random() * 1e9) | 0); react(); }
    else if (mode === 'fly' && !halted) {
      hands(); left += dt * slow; while (left > STEP) { left -= STEP; g.step(steer); steer.boost = false; } react(); hud(dt);
      if (letter < LETTERS.length && g.home >= LETTERS[letter]) { if (quiet < 0.4) { line(`m.${LETTERS[letter]}` as Key, 'letter', 4.5); letter++; } else if (g.home > (LETTERS[letter + 1] ?? 99)) letter++; }
      if (!store.get('ctsk-seen')) { if (tips === 0 && g.t > 0.8) { line('t.in', '', 4); tips = 1; } else if (tips === 1 && g.t > 6) { line('t.data', '', 4.5); tips = 2; } else if (tips === 2 && g.t > 13) { line('t.gate', '', 4); tips = 3; store.set('ctsk-seen', '1'); } }
      if (g.r < 1.36 && g.vr < 0.1) line('danger', 'alarm', 0.5);
      if (g.fate !== 'fly') {
        mode = 'dying'; since = 0; const p = spot(g.a, g.r, g.y); if (g.fate === 'broke') { view.burst(p, FIRE, 160, 1.1, 0.006); view.burst(p, [2, 1.7, 1.2], 60, 0.5, 0.004); view.flash(p, [3, 1.8, 0.8], 1.1, 0.8); shake = 1.6; sound.play('hit'); sound.play('end'); } else if (g.fate === 'home') { view.flash(p, [1.2, 2.6, 4], 3.2, 1.3); sound.play('home'); } else sound.play('end');
      }
    } else if (mode === 'dying') {
      since += dt; if (g.fate === 'fell') { g.r = Math.max(1.002, g.r - dt * 0.015); g.a += dt * 0.6 * Math.exp(-since * 1.6); }
      if (since > (g.fate === 'late' ? 0.6 : 1.9)) finish();
    }
    const flying = mode === 'fly' || mode === 'dying', near = clamp((2.4 - g.r) / 1.3); intro = mode === 'menu' ? 1 : Math.max(0, intro - dt * (still ? 9 : 0.75)); if (!halted) { hurt = Math.max(0, hurt - dt * 1.7); shake = Math.max(0, shake - dt * 2.4); } blue += ((flying ? near * near : 0) - blue) * Math.min(1, dt * 3); power += ((mode === 'fly' ? clamp(0.35 + steer.x * 0.65 + g.push) : 0.4) - power) * Math.min(1, dt * 9);
    view.draw(g, halted ? 0 : dt * (mode === 'dying' && g.fate === 'fell' ? Math.exp(-since) : slow), { intro, power, hurt: mode === 'fly' || mode === 'dying' ? hurt : 0, blue, show: !((mode === 'dying' || mode === 'end') && g.fate === 'broke'), shake: halted ? 0 : shake + near * near * 0.22 * +(mode === 'fly'), still });
    sound.update(near, power, mode === 'fly' && !halted); requestAnimationFrame(frame);
  }
  $('#start').onclick = launch; $('#again').onclick = launch; $('#pause').onclick = () => halt(!halted); $('#resume').onclick = () => halt(false);
  $('#lang').onclick = () => { setLang(current() === 'vi' ? 'en' : 'vi'); words(); }; $('#sound').onclick = () => { sound.start(); sound.mute(!sound.on); store.set('ctsk-sound', sound.on ? '1' : '0'); words(); };
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(`${t('text', { d: num(g.data), t: clock(g.t), y: age(g.home) })} ${location.href}`); $('#copy').textContent = t('copied'); setTimeout(() => { $('#copy').textContent = t('copy'); }, 1500); } catch { /* no clipboard */ } };
  addEventListener('blur', () => { keys.clear(); if (mode === 'fly' && !finger) halt(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) halt(true); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // `?demo` lets the autopilot play, for screenshots and for watching
  if (new URLSearchParams(location.search).has('demo')) { const wish = Number(new URLSearchParams(location.search).get('demo')) || 2.4; setInterval(() => { if (mode !== 'fly') return; const s = pilot(g, wish, new URLSearchParams(location.search).has('gate')); finger ??= { id: -1, x: 0, y: 0 }; steer.x = s.x; steer.y = s.y; if (s.boost) steer.boost = true; }, 33); }
  words(); requestAnimationFrame(frame);
}
try { start(); } catch (e) { console.error(e); document.documentElement.lang = current(); const p = document.createElement('p'); p.className = 'fail'; p.textContent = t('fail'); body.append(p); }
