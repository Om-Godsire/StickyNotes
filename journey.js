// Scroll journey: one note is written on the desktop, a copy travels to the phone,
// and a tick made on the phone comes back to the desktop.
// Everything is driven by a single progress value p in [0, 1].

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 4);
const easeInOut = t => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2);

/** progress(journey) -> 0..1 based on how far the sticky stage has scrolled */
export function progress(journey) {
  const r = journey.getBoundingClientRect();
  const travel = r.height - window.innerHeight;
  return travel > 0 ? clamp(-r.top / travel) : 1;
}

/** Prepare a .scene: clone the traveller into the desk slot. Returns a render(p) function. */
export function setupScene(scene) {
  const traveller = scene.querySelector('[data-traveller]');
  const slotDesk = scene.querySelector('[data-slot="desk"]');
  const slotPhone = scene.querySelector('[data-slot="phone"]');
  const plus = scene.querySelector('[data-plus]');
  const wire = scene.querySelector('[data-wire]');
  const pathSvg = scene.querySelector('[data-path]');
  const pathEl = pathSvg.querySelector('path');
  const tag = scene.querySelector('[data-synctag]');
  const tap = scene.querySelector('[data-tap]');

  let desk = slotDesk.querySelector('.dn');
  if (!desk) {
    desk = traveller.cloneNode(true);
    desk.removeAttribute('data-traveller');
    desk.classList.add('dn');
    slotDesk.appendChild(desk);
  }

  let lastTick = 0;
  let lastSize = '';

  return function render(p) {
    // --- read ---
    const S = scene.getBoundingClientRect();
    const D = slotDesk.getBoundingClientRect();
    const P = plus.getBoundingClientRect();
    const Ph = slotPhone.getBoundingClientRect();
    const firstItem = slotPhone.nextElementSibling?.getBoundingClientRect();

    const w = D.width, h = D.height;
    const dx = D.left - S.left, dy = D.top - S.top;
    const phoneScale = Ph.width / w;
    const phH = h * phoneScale;
    const px = Ph.left - S.left, py = Ph.top - S.top;

    // --- timeline ---
    const appear = easeOut(seg(p, 0.02, 0.16));
    const w0 = seg(p, 0.16, 0.27), w1 = seg(p, 0.25, 0.36);
    const t = easeInOut(seg(p, 0.42, 0.68));
    const landed = p >= 0.68;
    const wireO = Math.max(Math.sin(Math.PI * seg(p, 0.38, 0.74)), Math.sin(Math.PI * seg(p, 0.84, 0.94)));
    const tapA = seg(p, 0.76, 0.86);
    const tickPhone = easeOut(seg(p, 0.78, 0.84));
    const tickDesk = easeOut(seg(p, 0.89, 0.95));

    // Desk note grows out of the + button
    const plusCx = P.left + P.width / 2 - D.left, plusCy = P.top + P.height / 2 - D.top;
    const as = lerp(0.06, 1, appear);

    // Traveller: from the desk note along a curve to the phone slot
    const sx = dx, sy = dy, ex = px, ey = py;
    const cx = lerp(sx, ex, 0.55), cy = Math.min(sy, ey) - h * 0.55;
    const bx = (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t * t * ex;
    const by = (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t * t * ey;
    const lift = Math.sin(Math.PI * t);

    // Phone list makes room as the note lands
    const room = landed ? phH : lerp(0, phH, seg(p, 0.6, 0.68));

    // Path from desk note to phone slot (and back when the tick returns)
    const size = `${Math.round(S.width)}x${Math.round(S.height)}`;
    const back = p > 0.8;
    const a1 = { x: sx + w * 0.5, y: sy + h }, a2 = { x: ex + (w * phoneScale) / 2, y: ey };
    const d = back
      ? `M${a2.x},${a2.y} Q${cx + w / 2},${cy} ${a1.x},${a1.y - h}`
      : `M${a1.x},${a1.y} Q${cx + w / 2},${cy + h} ${a2.x},${a2.y}`;

    // --- write ---
    scene.style.setProperty('--fs', `${(w * 0.125).toFixed(1)}px`);
    scene.style.setProperty('--w', `${w}px`);
    scene.style.setProperty('--h', `${h}px`);
    scene.style.setProperty('--w0', w0.toFixed(3));
    scene.style.setProperty('--w1', w1.toFixed(3));
    scene.style.setProperty('--tp', tickPhone.toFixed(3));
    scene.style.setProperty('--td', tickDesk.toFixed(3));
    scene.style.setProperty('--pulse', (Math.sin(Math.PI * seg(p, 0, 0.1))).toFixed(3));

    desk.style.setProperty('--as', as.toFixed(3));
    desk.style.setProperty('--ax', `${((1 - as) * plusCx).toFixed(1)}px`);
    desk.style.setProperty('--ay', `${((1 - as) * plusCy).toFixed(1)}px`);
    desk.style.opacity = p < 0.02 ? 0 : 1;

    const travelling = p >= 0.4;
    traveller.style.setProperty('--tv', travelling ? 1 : 0);
    traveller.style.setProperty('--x', `${bx.toFixed(1)}px`);
    traveller.style.setProperty('--y', `${by.toFixed(1)}px`);
    traveller.style.setProperty('--s', lerp(1, phoneScale, t).toFixed(4));
    traveller.style.setProperty('--r', `${(lift * -4).toFixed(2)}deg`);
    traveller.style.setProperty('--lift', lift.toFixed(3));

    slotPhone.style.height = `${room.toFixed(1)}px`;
    scene.classList.toggle('landed', landed);

    if (size !== lastSize) {
      pathSvg.setAttribute('viewBox', `0 0 ${S.width} ${S.height}`);
      lastSize = size;
    }
    pathEl.setAttribute('d', d);
    wire.style.setProperty('--wire-o', wireO.toFixed(3));
    // Tag trails behind the traveller so it never covers the note
    const mid = back ? 0.5 : clamp(t - 0.45, 0.1, 0.5);
    const mx = (1 - mid) ** 2 * a1.x + 2 * (1 - mid) * mid * (cx + w / 2) + mid * mid * a2.x;
    const my = (1 - mid) ** 2 * a1.y + 2 * (1 - mid) * mid * (cy + h * (back ? 0 : 1)) + mid * mid * a2.y;
    tag.style.setProperty('--tx', `${mx.toFixed(1)}px`);
    tag.style.setProperty('--ty', `${my.toFixed(1)}px`);
    tag.textContent = back ? 'ticked on both · about 2 s' : 'synced · about 2 s';

    // Tap ring on the phone note's first checkbox
    const box = traveller.querySelector('li[data-item="0"] .box').getBoundingClientRect();
    tap.style.setProperty('--tapx', `${(box.left + box.width / 2 - S.left).toFixed(1)}px`);
    tap.style.setProperty('--tapy', `${(box.top + box.height / 2 - S.top).toFixed(1)}px`);
    tap.style.setProperty('--taps', (0.4 + tapA * 1.1).toFixed(3));
    tap.style.setProperty('--tapo', (tapA > 0 && tapA < 1 ? Math.sin(Math.PI * tapA) : 0).toFixed(3));

    if (tickDesk > 0.5 && lastTick <= 0.5) {
      desk.classList.remove('flash'); void desk.offsetWidth; desk.classList.add('flash');
    }
    lastTick = tickDesk;

    return p < 0.16 ? 1 : p < 0.4 ? 2 : p < 0.76 ? 3 : 4;
  };
}
