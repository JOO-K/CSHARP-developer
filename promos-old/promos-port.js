/* ════════════════════════════════════════════════════════════════════════════
   ARTIST PROMOS IN SWIPE (csharpdeveloper, Eric 12-10: "once every 4 swipes u
   get a random marketing ad of that album that the band or artist is
   promoting … adapt them to work on mobile while also allowing swipe
   scrolling vertically … turn this on in the genres tab to keep it
   experimental").

   ROUND 2 (Eric 12-10: "why are the effects so much worse … u didnt even try
   and port over the effects"): this is now a PORT of the website portal's
   themes (spindeck_website_proto web/themes.js + the theme block of
   desk.css), not a re-imagining. The same code — the procedural feather-tract
   wings that fly into a drum kit and a mic, the warm-ring pond through Hydra
   with 2.5D plants and the drops → rain → thunderstorm weather, the dither
   decode + space-colonization mycelium + wireframe heart + terminal + the
   rhythm game, the WebGL tearable paper + verlet lanyard + laminate pass, the
   night-window shader under raindrop-fx with LISTEN's generated rain and
   crackle — re-fitted from the desktop's two side zones to ONE phone card.

   What changed for a phone:
     · every module is a FACTORY per card (the desktop ones were singletons on
       #mkt), sized to the card instead of the window;
     · SCROLL drove the desktop effects; here a vertical swipe means "next", so
       a SIDEWAYS DRAG is the scroll: it moves the card's progress `prog`
       (0–1, held where you leave it) and its velocity `sv` (plus the swipe
       in/out of the card) — wings fly to the drums / mic, the Marías weather
       turns to a storm, the mycelium cycle runs, Burial rides into antidawn;
     · the cursor became the finger: hover-decode is a rub, cursor flakes /
       sparks / pixels follow the finger;
     · every card is touch-action: pan-y, so a vertical swipe ALWAYS scrolls
       past (skip). Only the pass on its lanyard and the rhythm game's lanes
       take the whole touch (touch-action: none on those elements alone).
     · a card is BUILT when it nears the screen and TORN DOWN (WebGL contexts
       released) when it leaves, like the desktop's theme apply()/stop().

   ALL MOCKUPS: made-up releases for real artists; each card says so. Photos
   and previews from Deezer (dz(), app.js). Aerosmith logo + Burial mark are
   Eric's downloads (demo only). raindrop-fx (MIT) and hydra-synth (AGPL-3.0)
   are vendored in vendor/ with their licences, loaded only when needed.

   doomscroll.js owns WHERE they go (every 4th card, sd-doom-promos switch on
   the Genres page) and pauses the album audio while one is on screen.
   window.SDPromo = { ids, pick(), html(id), observe(el, scroller), focus(el), blur() }
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const IDS = ['top', 'marias', 'nina', 'aero', 'burial'];
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const buzz = ms => { try { if (typeof sdHaptic === 'function') sdHaptic(ms || 8); } catch (e) {} };
  const reduceMotion = () => document.documentElement.classList.contains('sd-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // SD.rand(seed) from the website: a seeded RNG (string → mulberry32)
  function rand(seed) {
    let h = 1779033703 ^ String(seed).length;
    for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const DZ = path => (typeof dz === 'function' ? dz(path) : Promise.resolve(null)).catch(() => null);
  const artistQ = q => DZ('search/artist?limit=1&q=' + encodeURIComponent(q)).then(r => r && r.data && r.data[0]);
  const topTrack = a => a ? DZ('artist/' + a.id + '/top?limit=10').then(tp => { const tr = ((tp && tp.data) || []).find(x => x.preview); return tr ? { title: tr.title_short || tr.title, preview: tr.preview } : null; }) : Promise.resolve(null);
  function loadScript(src) {
    loadScript.p = loadScript.p || {};
    return loadScript.p[src] || (loadScript.p[src] = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }));
  }
  const IMGS = {};
  const IMG = src => IMGS[src] || (IMGS[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  const killGL = gl => { try { const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} };

  /* a shuffled bag: every promo once before any repeats, never the same twice in a row */
  let bag = [], lastPick = '';
  function pick() {
    if (!bag.length) { bag = IDS.slice().sort(() => Math.random() - 0.5); if (bag[0] === lastPick && bag.length > 1) bag.push(bag.shift()); }
    return (lastPick = bag.shift());
  }

  function toast(el, msg) {
    if (!el) return;
    let t = el.querySelector('.pm-toast');
    if (!t) { t = document.createElement('div'); t.className = 'pm-toast'; el.appendChild(t); }
    t.textContent = msg; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in');
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('in'), 2200);
  }
  const tag = who => `<div class="pm-tag"><b>Promoted</b><span>${esc(who)} · mockup</span></div>`;
  const foot = hint => `<div class="pm-foot"><span class="pm-prog"><i></i></span><span class="pm-hint">${esc(hint)}</span><span class="pm-skip"><svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>Swipe up to skip</span></div>`;

  /* ── the card's input: sideways drags = the desktop's scroll ───────────────
     ctx.prog (0–1, kept), ctx.sv (eased velocity, −1…1, like the desktop's
     vel/40), ctx.drag(handler) for the module's own finger work. A vertical
     swipe is the browser's (pan-y): it ends in pointercancel, which we take
     as "not ours". */
  function inputFor(el, ctx) {
    let id = null, x0 = 0, y0 = 0, lx = 0, ly = 0, t0 = 0, moved = false, side = false;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button, .pm-own')) return;
      id = e.pointerId; x0 = lx = e.clientX; y0 = ly = e.clientY; t0 = performance.now(); moved = false; side = false;
      ctx.emit('down', e);
    });
    el.addEventListener('pointermove', e => {
      ctx.emit('hover', e);
      if (e.pointerId !== id) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { moved = true; side = Math.abs(e.clientX - x0) > Math.abs(e.clientY - y0); }
      if (side) {
        ctx.dx += dx;
        if (ctx.scrub) ctx.prog = clamp(ctx.prog + dx / (el.clientWidth * 1.15), 0, 1);
        ctx.emit('move', e, dx, dy);
      }
      lx = e.clientX; ly = e.clientY;
    });
    const end = (e, cancel) => {
      if (e.pointerId !== id) return;
      id = null;
      if (!cancel && !moved && performance.now() - t0 < 350) ctx.emit('tap', e);
      ctx.emit('up', e);
    };
    el.addEventListener('pointerup', e => end(e, false));
    el.addEventListener('pointercancel', e => end(e, true));
  }
  const local = (el, e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  const P = {};

  /* ══════════════════════════════════════════════════════════════════════════
     TWENTY ONE PILOTS · "PAPER WINGS" (MOCK) — the website's round 6/7 wing,
     verbatim: a quadratic-Bézier rachis with leading / trailing vanes on a
     width profile, tracts hung off a curved skeleton (down, inner secondaries,
     primaries, secondaries, tertials, coverts, crimson lesser coverts, alula).
     Sideways drag (the desktop's scroll) flies the feathers off: the LEFT wing
     lands as a DRUM KIT, the RIGHT as a MICROPHONE; drag back and they return.
     Idle: the wings breathe and a ripple runs out along the feathers.
     ══════════════════════════════════════════════════════════════════════════ */
  const qb = (p0, p1, p2, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  function featherPath(L, w, bend, asym) {
    const P0 = [0, 0], P1 = [L * 0.5, bend * L], P2 = [L, 0], N = 18, lead = [], trail = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = qb(P0, P1, P2, t), d = [2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])];
      const dl = Math.hypot(d[0], d[1]) || 1, nx = -d[1] / dl, ny = d[0] / dl;
      const u = Math.max(0, (t - 0.07) / 0.93);
      const prof = u <= 0 ? 0 : Math.pow(u, 0.42) * Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.62);
      const wl = w * (1 - asym) * prof, wt = w * asym * prof;
      lead.push([p[0] + nx * wl, p[1] + ny * wl]);
      trail.push([p[0] - nx * wt, p[1] - ny * wt]);
    }
    const pts = lead.concat(trail.reverse());
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    const rach = `M${(L * 0.04).toFixed(1)} 0Q${P1[0].toFixed(1)} ${P1[1].toFixed(1)} ${(L * 0.9).toFixed(1)} ${(qb(P0, P1, P2, 0.9)[1]).toFixed(1)}`;
    let barbs = '';
    [0.42, 0.62, 0.8].slice(0, L > 160 ? 3 : 1).forEach(t => {
      const p = qb(P0, P1, P2, t), k = Math.max(0, (t - 0.07) / 0.93), wt = w * asym * Math.pow(k, 0.42) * Math.pow(1 - Math.pow(k, 3.2), 0.62);
      barbs += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${(p[0] + wt * 0.5).toFixed(1)} ${(p[1] - wt * 0.95).toFixed(1)}`;
    });
    return { d: d + 'Z', rach, barbs };
  }
  const BONE = { S: [8, -40], C: [34, -470], W: [250, -520], HC: [340, -560], H: [384, -440] };
  const arm = t => qb(BONE.S, BONE.C, BONE.W, t);
  const hand = t => qb(BONE.W, BONE.HC, BONE.H, t);
  const armN = t => { const a = arm(Math.max(0, t - 0.01)), b = arm(Math.min(1, t + 0.01)); const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
  const offN = (p, n, d) => [p[0] - n[0] * d, p[1] - n[1] * d];
  const WING_F = (function tracts() {
    let n = 0;
    const F = [], add = (cls, p, ang, L, w, bend, asym) => { n++; const j = Math.sin(n * 2.7) * 0.5 + Math.sin(n * 1.3) * 0.5; F.push({ cls, x: p[0], y: p[1], a: ang + j * (cls === 'p' ? 0.8 : 2.2), L: L * (1 + j * 0.05), w, bend, asym }); };
    for (let i = 0; i < 14; i++) { const t = 0.03 + 0.6 * i / 13; add('d', offN(arm(t), armN(t), 40), 106 - 6 * (i / 13), 420 + 160 * (i / 13), 60, 0.1, 0.5); }
    for (let i = 0; i < 14; i++) { const t = 0.42 + 0.58 * i / 13; add('s2', offN(arm(t), armN(t), 26), 108 - 8 * (i / 13), 470 + 150 * (i / 13), 54, 0.08, 0.6); }
    for (let i = 0; i < 13; i++) { const t = i / 12; add('p', hand(t), 99 - 10 * t, 660 + 200 * Math.sin(Math.PI * (0.2 + 0.55 * t)), 58, -(0.07 + 0.08 * t), 0.7); }
    for (let i = 0; i < 14; i++) { const t = 0.4 + 0.6 * i / 13; add('s', offN(arm(t), armN(t), 12), 104 - 8 * (i / 13), 410 + 160 * (i / 13), 52, 0.05, 0.6); }
    for (let i = 0; i < 7; i++) { const t = 0.12 + 0.3 * i / 6; add('t', offN(arm(t), armN(t), 16), 110 - 6 * (i / 6), 420 + 110 * (i / 6), 56, 0.08, 0.55); }
    for (let i = 0; i < 9; i++) { const t = -0.02 + 0.98 * i / 8; add('pc', hand(t), 94 - 16 * (i / 8), 210 + 40 * (i / 8), 40, -0.05, 0.62); }
    for (let i = 0; i < 16; i++) { const t = 0.16 + 0.86 * i / 15; add('gc', offN(arm(Math.min(1, t)), armN(Math.min(1, t)), 6), 104 - 10 * (i / 15), 160 + 30 * (i / 15), 40, 0.04, 0.58); }
    for (let i = 0; i < 18; i++) { const t = 0.06 + 0.94 * i / 17; add('mc', offN(arm(t), armN(t), 2), 100 - 12 * (i / 17), 92 + 22 * (i / 17), 32, 0.03, 0.55); }
    for (let i = 0; i < 26; i++) { const t = i / 25; const p = t < 0.8 ? arm(t / 0.8) : hand((t - 0.8) / 0.2 * 0.35); add('lc', p, 94 - 14 * t, 38 + 10 * Math.sin(Math.PI * t), 22, 0.02, 0.5); }
    for (let i = 0; i < 3; i++) add('al', arm(0.9 + 0.04 * i), 62 - 6 * i, 110 - 18 * i, 26, 0.05, 0.62);
    return F;
  })();
  let WING_PATHS = null;   // the feather paths are the same for every card: build them once
  function wingSvg(side) {
    WING_PATHS = WING_PATHS || WING_F.map(f => featherPath(f.L, f.w, f.bend, f.asym));
    let g = '';
    WING_F.forEach((f, k) => {
      const Pp = WING_PATHS[k];
      g += `<g class="fth" data-k="${k}" transform="translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.a.toFixed(1)})"><g class="fb" style="--d:${(k * 0.012).toFixed(3)}s">` +
        `<path class="fv fv-${f.cls}" d="${Pp.d}"/><path class="fr" d="${Pp.rach}"/><path class="fbb" d="${Pp.barbs}"/></g></g>`;
    });
    return `<div class="mk-wingbox mk-wingbox--${side}"><svg class="mk-wing mk-wing--${side}" viewBox="-20 -560 600 1120" aria-hidden="true"><g class="mk-wing-g">${g}</g></svg></div>`;
  }
  const ell = (cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  const ln = (x1, y1, x2, y2) => [[x1, y1], [x2, y2]];
  const SHAPES = {
    drums: [
      ell(300, 200, 120, 120), ell(300, 200, 34, 34),
      ell(110, 40, 70, 18), ln(40, 40, 40, 96), ln(180, 40, 180, 96), ell(110, 96, 70, 18, 0, Math.PI, 20),
      ell(300, 6, 58, 15), ln(242, 6, 242, 54), ln(358, 6, 358, 54), ell(300, 54, 58, 15, 0, Math.PI, 20),
      ell(470, -96, 88, 12), ln(470, -96, 470, 330),
      ell(70, -86, 58, 9), ell(70, -72, 58, 9, 0, Math.PI, 20), ln(70, -72, 70, 330),
    ],
    mic: [
      ell(300, -210, 96, 96),
      ln(212, -250, 388, -250), ln(206, -210, 394, -210), ln(212, -170, 388, -170),
      ln(262, -116, 278, 210), ln(338, -116, 322, 210), ell(300, 210, 22, 9, 0, Math.PI, 14),
      Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [300 + (-150 * t * t) + 40 * t, 219 + 230 * t]; }),
      ell(300, -210, 150, 150, -0.5, 0.5, 12), ell(300, -210, 190, 190, -0.4, 0.4, 12),
    ],
  };
  function sample(paths, N) {
    const segs = [];
    paths.forEach(p => { for (let i = 1; i < p.length; i++) { const [x1, y1] = p[i - 1], [x2, y2] = p[i]; segs.push({ x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1) }); } });
    const total = segs.reduce((s, x) => s + x.len, 0), out = [];
    let si = 0, acc = 0;
    for (let k = 0; k < N; k++) {
      const d = (k + 0.5) / N * total;
      while (si < segs.length - 1 && acc + segs[si].len < d) { acc += segs[si].len; si++; }
      const g = segs[si], f = g.len ? (d - acc) / g.len : 0;
      out.push({ x: g.x1 + (g.x2 - g.x1) * f, y: g.y1 + (g.y2 - g.y1) * f, a: Math.atan2(g.y2 - g.y1, g.x2 - g.x1) * 180 / Math.PI, gap: total / N });
    }
    return out;
  }
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const IDLE_AMP = { p: 1.8, s: 1.4, s2: 1.4, t: 1.1, d: 1.0, pc: 0.8, gc: 0.7, mc: 0.6, lc: 0.4, al: 1.2 };
  function torn(seed, jag) {
    const r = rand('torn-' + seed), pts = [], J = jag || 2.2, N = 14;
    for (let i = 0; i <= N; i++) pts.push([i / N * 100, r() * J]);
    for (let i = 1; i <= N; i++) pts.push([100 - r() * J, i / N * 100]);
    for (let i = N - 1; i >= 0; i--) pts.push([i / N * 100, 100 - r() * J]);
    for (let i = N - 1; i >= 1; i--) pts.push([r() * J, i / N * 100]);
    return 'polygon(' + pts.map(p => p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%').join(',') + ')';
  }
  function bits(n) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const r = rand('mk-bit-' + i), left = i % 2 === 0;
      const x = 2 + r() * 22, y = 6 + r() * 80, sz = 7 + r() * 14, rot = r() * 360, dl = r() * 6, kind = r() < 0.6 ? 'tri' : 'bar';
      s += `<i class="mk-bit mk-bit--${kind}${r() < 0.3 ? ' is-red' : ''}" style="${left ? 'left' : 'right'}:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${sz.toFixed(0)}px;--r:${rot.toFixed(0)}deg;--dl:${dl.toFixed(2)}s"></i>`;
    }
    return s;
  }
  P.top = {
    who: 'twenty one pilots',
    html() {
      return `
        <svg class="mk-defs" aria-hidden="true"><filter id="pmTopDuo" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/>
          <feComponentTransfer><feFuncR type="table" tableValues="0.075 0.84 0.94"/><feFuncG type="table" tableValues="0.063 0.15 0.90"/><feFuncB type="table" tableValues="0.055 0.24 0.83"/></feComponentTransfer>
        </filter></svg>
        ${wingSvg('l')}${wingSvg('r')}
        <div class="mk-bits">${bits(12)}</div>
        <div class="mk-big" aria-hidden="true"><span>PAPER</span><span>WINGS</span></div>
        <div class="mk-strip" style="clip-path:${torn('strip', 6)}"><div class="mk-ticker"><span>${'out 03 · 13 · 27 — pre-save on spindeck — '.repeat(6)}</span></div></div>
        ${tag('twenty one pilots')}
        <div class="mk-stack">
          <div class="mk-pw"><figure class="mk-photo" style="clip-path:${torn('photo', 2.6)}"><img alt=""><i class="mk-dots"></i></figure><div class="mk-mark" aria-hidden="true">|-/</div></div>
          <div class="mk-lockup mk-tape" style="clip-path:${torn('tape1', 5)}"><span class="mk-band">twenty one pilots</span><span class="mk-new">the new album</span></div>
          <div class="mk-date mk-tape mk-tape--ink" style="clip-path:${torn('tape2', 5)}" aria-label="Out March 13, 2027"><b>03</b><i>·</i><b>13</b><i>·</i><b>27</b></div>
          <div class="pm-btns"><button type="button" class="mk-presave" data-pm="presave">Pre-save <em>Paper Wings</em></button><button type="button" class="pm-listen" data-pm="listen" data-q="twenty one pilots"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg><span>Listen</span><i></i></button></div>
          <div class="mk-story"><span class="mk-story-h">the story so far</span><div class="mk-prints"></div></div>
          <span class="mk-mock mk-tape mk-tape--bone" style="clip-path:${torn('tape3', 6)}">mockup · fictional release</span>
        </div>
        <canvas class="mk-flakes"></canvas>
        ${foot('Drag sideways — the wings become a drum kit and a mic')}`;
    },
    mount(el, ctx) {
      let FL = [];
      // give every feather (both wings) a landing spot on its picture
      [['l', 'drums'], ['r', 'mic']].forEach(([side, shape]) => {
        const els = [...el.querySelectorAll(`.mk-wing--${side} .fth`)];
        const r = rand('fly-' + side), T = sample(SHAPES[shape], els.length);
        const order = els.map((_, i) => i).sort(() => r() - 0.5);
        els.forEach((fe, i) => {
          const f = WING_F[+fe.dataset.k], g = T[order[i]];
          let ta = g.a; while (ta - f.a > 180) ta -= 360; while (f.a - ta > 180) ta += 360;
          const tipY = f.y + Math.sin(f.a * Math.PI / 180) * f.L;
          FL.push({ el: fe, k0: +fe.dataset.k, f, tx: g.x, ty: g.y, ta, ts: Math.min(0.9, g.gap * 1.2 / f.L), k: 0.6 * (1 - (tipY + 560) / 1120) + 0.4 * r(),
            spin: (r() - 0.5) * 240, lift: 80 + r() * 160, sway: (r() - 0.5) * 70 });
        });
      });
      const gs = [...el.querySelectorAll('.mk-wing-g')];
      let shownP = 0, lastSet = -1;
      function drawWings(sp, now) {
        const T = now / 1000;
        const base = Math.max(0, Math.min(1, (sp - 0.02) / 0.78));
        const calm = reduceMotion();
        const breathe = calm ? 0 : Math.sin(T * 0.9) * 2.2 + Math.sin(T * 0.37 + 1) * 1.1;
        gs.forEach(g => g.setAttribute('transform', `rotate(${(breathe * (1 - base)).toFixed(2)}) scale(${(1 + (calm ? 0 : 0.012 * Math.sin(T * 0.9 + 0.6))).toFixed(4)})`));
        FL.forEach(p => {
          const t = easeIO(Math.max(0, Math.min(1, base * 1.7 - p.k * 0.7))), arc = Math.sin(Math.PI * t), f = p.f;
          const x = f.x + (p.tx - f.x) * t + Math.sin(t * Math.PI * 3 + p.k * 9) * p.sway * arc;
          const y = f.y + (p.ty - f.y) * t + arc * p.lift;
          const ripple = calm ? 0 : Math.sin(T * 1.6 - p.k0 * 0.16) * (IDLE_AMP[f.cls] || 1) * (1 - t);
          const ang = f.a + ripple + (p.ta - f.a) * t + arc * p.spin * 0.5, sc = 1 + (p.ts - 1) * t;
          p.el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(${sc.toFixed(3)}) translate(${(-f.L / 2 * t).toFixed(1)} 0)`);
        });
      }
      // the photo + the real discography as torn prints
      artistQ('twenty one pilots').then(a => {
        if (!a || !ctx.alive) return;
        const im = el.querySelector('.mk-photo img'); if (im) { im.onload = () => im.classList.add('ok'); im.src = a.picture_xl || a.picture_big; }
        DZ('artist/' + a.id + '/albums?limit=40').then(al => {
          const box = el.querySelector('.mk-prints'); if (!box || !ctx.alive) return;
          const seen = new Set();
          const list = ((al && al.data) || []).filter(x => x.record_type === 'album' && !seen.has(x.title.toLowerCase()) && seen.add(x.title.toLowerCase()))
            .sort((x, y) => (y.release_date || '').localeCompare(x.release_date || '')).slice(0, 4);
          box.innerHTML = list.map((x, i) => `<figure class="mk-print" style="--t:${[-5, 4, -2, 6][i]}deg;--dl:${(0.5 + i * 0.12).toFixed(2)}s;clip-path:${torn('print' + i, 1.6)}"><img src="${esc(x.cover_medium || x.cover_big)}" alt=""><figcaption>${esc((x.release_date || '').slice(0, 4))}</figcaption></figure>`).join('');
        });
      });
      // the finger sheds paper flakes (the desktop's cursor flakes)
      const fcv = el.querySelector('.mk-flakes'), fcx = fcv.getContext('2d');
      let flakes = [], lastM = null;
      const shed = (x, y, vx, vy) => { if (flakes.length >= 70) return; const r = Math.random; flakes.push({ x, y, vx: vx + (r() - .5) * 1.2, vy: vy - 0.6 - r(), s: 3 + r() * 4, rot: r() * 6.3, vr: (r() - .5) * 0.12, t: r() * 50, life: 70 + r() * 50, red: r() < 0.35 }); };
      ctx.on('down', e => { lastM = local(el, e); });
      ctx.on('hover', e => {
        if (!lastM) return;
        const m = local(el, e), d = Math.hypot(m[0] - lastM[0], m[1] - lastM[1]);
        if (d > 14) { shed(m[0], m[1], (m[0] - lastM[0]) * 0.06, (m[1] - lastM[1]) * 0.06); lastM = m; }
      });
      ctx.on('up', () => { lastM = null; });
      ctx.on('tap', e => { const [x, y] = local(el, e); for (let i = 0; i < 16; i++) shed(x, y, (Math.random() - 0.5) * 5, -Math.random() * 3); buzz(); });
      return {
        frame(now) {
          shownP += (ctx.prog - shownP) * 0.12;
          if (Math.abs(shownP - lastSet) > 0.0004 || !reduceMotion()) { drawWings(shownP, now); lastSet = shownP; }
          const W = fcv.clientWidth, H = fcv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
          if (fcv.width !== Math.round(W * dpr) || fcv.height !== Math.round(H * dpr)) { fcv.width = Math.round(W * dpr); fcv.height = Math.round(H * dpr); }
          fcx.setTransform(dpr, 0, 0, dpr, 0, 0); fcx.clearRect(0, 0, W, H);
          flakes = flakes.filter(f => f.life > 0);
          flakes.forEach(f => {
            f.vy += 0.035; f.vx *= 0.985; f.vy *= 0.985;
            f.x += f.vx + Math.sin(f.t * 0.09) * 0.6; f.y += f.vy - ctx.sv * 1.6; f.t++; f.rot += f.vr; f.life -= 1;
            fcx.save(); fcx.translate(f.x, f.y); fcx.rotate(f.rot); fcx.scale(1, Math.cos(f.t * 0.12));
            fcx.globalAlpha = Math.min(1, f.life / 40) * 0.9; fcx.fillStyle = f.red ? '#d7263d' : '#efe6d4';
            fcx.beginPath(); fcx.moveTo(0, -f.s); fcx.lineTo(f.s * 0.9, f.s * 0.7); fcx.lineTo(-f.s * 0.9, f.s * 0.7); fcx.closePath(); fcx.fill();
            fcx.restore();
          });
        },
        stop() {},
      };
    },
  };

  /* ══════════════════════════════════════════════════════════════════════════
     THE MARÍAS · "AGUA LENTA" (MOCK) — the website's WATER module: the warm
     ring pond (an elliptical surface read only from its lapping rings, five
     whole rings opening from the middle, drops every 0.5–1.6s), lily pads,
     2.5D plant clumps (reeds with seed heads, rushes, grass) back to front
     with faint wobbling reflections, the water run through Hydra (feedback
     echoes), and the WEATHER: drag sideways = the desktop's scroll — drops →
     rain → thunderstorm with lightning. Cinema on top: the letterboxed duotone
     still pushing in, the subtitle, the title pulling focus, the credits
     rolling up as you drag.
     ══════════════════════════════════════════════════════════════════════════ */
  P.marias = {
    who: 'The Marías',
    html() {
      const tracks = ['agua lenta', 'luna en el lago', 'hair like rivers', 'slow boat', 'nenúfar', 'under the willow', 'rosa, rosa', 'te espero en la orilla', 'drift'];
      return `<canvas class="mr-water" aria-hidden="true"></canvas><canvas class="mr-plants" aria-hidden="true"></canvas><canvas class="mr-rain" aria-hidden="true"></canvas>
        <svg class="mk-defs" aria-hidden="true"><filter id="pmMrDuo" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 1 0"/>
          <feComponentTransfer><feFuncR type="table" tableValues="0.07 0.71 0.93"/><feFuncG type="table" tableValues="0.04 0.30 0.85"/><feFuncB type="table" tableValues="0.05 0.35 0.82"/></feComponentTransfer>
        </filter></svg>
        ${tag('The Marías')}
        <div class="mr-l">
          <span class="mr-band">the marías</span>
          <figure class="mr-still"><div class="mr-still-in"><img alt=""></div><i class="mr-grain"></i>
            <figcaption><span>— no me dejes en el agua —</span><em>(don't leave me in the water)</em></figcaption></figure>
          <h2 class="mr-title" aria-label="agua lenta">${'agua lenta'.split('').map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h2>
          <div class="mr-sub">the new album · <b>05 · 22 · 27</b></div>
          <div class="pm-btns pm-btns--l"><button type="button" class="mr-presave" data-pm="presave">pre-save</button><button type="button" class="pm-listen" data-pm="listen" data-q="the marias"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg><span>listen</span><i></i></button></div>
        </div>
        <div class="mr-r" aria-hidden="true"><div class="mr-credits">
          <span class="mr-c-h">agua lenta</span>
          <span class="mr-c-k">a record by</span><span class="mr-c-v">the marías</span>
          <span class="mr-c-k">side a</span>
          ${tracks.slice(0, 5).map((t, i) => `<span class="mr-c-t"><i>${String(i + 1).padStart(2, '0')}</i>${t}</span>`).join('')}
          <span class="mr-c-k">side b</span>
          ${tracks.slice(5).map((t, i) => `<span class="mr-c-t"><i>${String(i + 6).padStart(2, '0')}</i>${t}</span>`).join('')}
          <span class="mr-c-k">recorded</span><span class="mr-c-v">somewhere by the water</span>
          <span class="mr-c-k">out</span><span class="mr-c-v">05 · 22 · 27</span>
          <span class="mr-c-end">fin</span>
        </div></div>
        ${foot('Drag sideways — light drops, then rain, then the storm')}`;
    },
    mount(el, ctx) {
      artistQ('the marias').then(a => { const im = el.querySelector('.mr-still img'); if (a && im && ctx.alive) { im.onload = () => im.classList.add('ok'); im.src = a.picture_xl || a.picture_big; } });
      if (reduceMotion()) return { frame() {}, stop() {} };
      const TILT = Math.sin(20 * Math.PI / 180);
      const C = { sil: '#0d0609', rim: 'rgba(214,120,128,', cream: 'rgba(236,217,210,', pad: '#1b1015' };
      let PX = 0, PY = 0, RX = 0, RY = 0, K = 1;
      let cv = el.querySelector('.mr-water'), cx = null, pcv = el.querySelector('.mr-plants'), pcx = pcv.getContext('2d'), rcv = el.querySelector('.mr-rain'), rcx = rcv.getContext('2d');
      let W = 0, H = 0, CH = 0, WT = 0, dpr = 1, rings = [], drops = [], timer = 0, on = true, t0 = performance.now();
      let back = null, wx = 0, RW = 0, streaks = [], spawnAcc = 0, flash = 0, flash2 = 0, bolt = null, nextBolt = performance.now() + 1500;
      let plants = [], hyd = null, pond = null;
      const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
      const rnd = s => rand('pond-' + s);
      const dp = y => 0.3 + 0.7 * Math.max(0, Math.min(1, (y - WT) / (H - WT)));
      const inPond = (x, y, m = 1) => ((x - PX) / (RX * m)) ** 2 + ((y - PY) / (RY * m)) ** 2 < 1;
      const edge = th => [PX + RX * Math.cos(th), PY + RY * Math.sin(th)];
      const clipPond = g => { g.beginPath(); g.ellipse(PX, PY, RX, RY, 0, 0, Math.PI * 2); g.clip(); };
      const offc = (w, h) => { const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
      function makeBolt() {
        const x0 = W * (0.1 + Math.random() * 0.8), yEnd = (CH - H) + WT;
        const pts = [[x0, -10]]; let x = x0, y = -10;
        while (y < yEnd) { y += 18 + Math.random() * 34; x += (Math.random() - 0.5) * 46; pts.push([x, Math.min(y, yEnd)]); }
        const forks = [];
        for (let i = 2; i < pts.length - 2; i += 3) if (Math.random() < 0.5) { const f = [pts[i]]; let fx = pts[i][0], fy = pts[i][1]; for (let k = 0; k < 4; k++) { fy += 16 + Math.random() * 22; fx += (Math.random() - 0.5) * 50; f.push([fx, fy]); } forks.push(f); }
        return { pts, forks };
      }
      function hydraUp() {
        loadScript('vendor/hydra-synth.js?v=1').then(() => {
          if (!on || !cv || hyd || !window.Hydra) return;
          pond = document.createElement('canvas'); pond.width = W; pond.height = H;
          cv.width = W; cv.height = H;
          hyd = new window.Hydra({ canvas: cv, width: W, height: H, makeGlobal: false, detectAudio: false, autoLoop: false, enableStreamCapture: false });
          const h = hyd.synth;
          h.s0.init({ src: pond, dynamic: true });
          h.src(h.o0).color(0.93, 0.87, 0.9).add(h.src(h.s0).modulate(h.noise(1.5, 0.01), 0.002), 1).out(h.o0);
          h.src(h.o0).luma(0.02, 0.06).out(h.o1);
          h.render(h.o1);
          cx = pond.getContext('2d');
        }).catch(e => { console.warn('hydra', e); hyd = null; cx = pcx; });
      }
      function layoutPlants() {
        const r = rnd('plants'); plants = [];
        // the far bank, along the ellipse's back half — only where it's on the card
        for (let i = 0, tries = 0; i < 22 && tries < 400; tries++) {
          const th = Math.PI * (1.02 + r() * 0.96), [x, y] = edge(th), d = dp(y);
          if (x < -10 || x > W + 10) continue;
          plants.push({ x: x + (r() - 0.5) * 30 * d * K, y: y + 2 + r() * 6 * d, d: d * (0.9 + r() * 0.25), kind: r() < 0.45 ? 'reed' : r() < 0.6 ? 'rush' : 'grass', seed: i, refl: true }); i++;
        }
        // the sides, nearer, where the shore runs off the card
        for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
          const x = sd < 0 ? W * (0.0 + r() * 0.1) : W * (0.9 + r() * 0.1), y = WT + (H - WT) * (0.4 + r() * 0.45);
          plants.push({ x, y, d: dp(y) * 1.1, kind: r() < 0.5 ? 'reed' : 'rush', seed: 100 + i + (sd > 0 ? 50 : 0), refl: false });
        }
        // up close in the bottom corners: big, dark, overlapping
        for (const [x0, sd] of [[W * 0.06, 1], [W * 0.94, -1]]) for (let i = 0; i < 4; i++)
          plants.push({ x: x0 + sd * (r() - 0.3) * W * 0.12, y: H + 6, d: 1.9 + r() * 0.8, kind: i % 2 ? 'grass' : 'reed', seed: 200 + i + (sd > 0 ? 0 : 20), refl: false, near: true });
        plants.sort((a, b) => a.d - b.d);
        plants.forEach(p => { const q = rnd('pl' + p.seed); p.blades = []; const n = p.kind === 'grass' ? 12 : p.kind === 'rush' ? 9 : 7;
          for (let k = 0; k < n; k++) p.blades.push({ dx: (q() - 0.5) * 22, h: (p.kind === 'grass' ? 22 : p.kind === 'rush' ? 40 : 58) * (0.55 + q() * 0.6), lean: (q() - 0.5) * (p.kind === 'grass' ? 0.9 : 0.45), ph: q() * 6, head: p.kind === 'reed' && q() < 0.35, lit: q() < 0.3 }); });
      }
      function drawPlant(g, p, t, wind, mirror) {
        const s = p.d * 1.15 * K, x = p.x, y = p.y, far = Math.max(0, Math.min(1, 1 - (p.d - 0.3) / 0.9));
        const dark = p.near ? C.sil : `rgba(${Math.round(13 + far * 24)},${Math.round(6 + far * 12)},${Math.round(9 + far * 16)},${(0.95 - far * 0.25).toFixed(2)})`;
        g.lineCap = 'round';
        for (const b of p.blades) {
          const h = b.h * s, sw = (Math.sin(t * 1.1 + b.ph) * 0.06 + Math.sin(t * 0.37 + p.seed) * 0.04) * (1 + wind * 1.5) + b.lean;
          const bx = x + b.dx * s, ty = mirror ? y + h * 0.55 : y - h, tx = bx + sw * h, cy = mirror ? y + h * 0.33 : y - h * 0.6;
          g.strokeStyle = dark; g.lineWidth = (p.kind === 'grass' ? 1.1 : 1.6) * Math.max(0.6, s);
          g.beginPath(); g.moveTo(bx, y); g.quadraticCurveTo(bx + sw * h * 0.3, cy, tx, ty); g.stroke();
          if (b.lit && !mirror) { g.strokeStyle = C.rim + (0.22 + 0.25 * (1 - far)).toFixed(2) + ')'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(bx + 1.2, y - h * 0.15); g.quadraticCurveTo(bx + sw * h * 0.3 + 1.2, cy, tx + 1, ty); g.stroke(); }
          if (b.head && !mirror) { const hx = bx + sw * h * 0.82, hy = y - h * 0.85; g.strokeStyle = '#2a1418'; g.lineWidth = 4.5 * Math.max(0.5, s); g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + sw * h * 0.1, hy - h * 0.13); g.stroke(); }
        }
      }
      function lilyPad(g, x, y, s, flower, seed) {
        const r = rnd('lp' + seed), rx = (16 + r() * 22) * s, ry = rx * TILT, notch = r() * Math.PI * 2;
        g.fillStyle = C.pad; g.beginPath(); g.ellipse(x, y, rx, ry, 0, notch + 0.35, notch + Math.PI * 2 - 0.05); g.lineTo(x, y); g.closePath(); g.fill();
        g.strokeStyle = C.cream + '0.10)'; g.lineWidth = 1; g.stroke();
        if (flower) {
          g.fillStyle = 'rgba(214,150,160,.75)';
          for (let p = 0; p < 5; p++) { const a = -Math.PI / 2 + (p - 2) * 0.45; g.beginPath(); g.ellipse(x + Math.cos(a) * 4 * s, y - 3 * s + Math.sin(a) * 2 * s, 2.6 * s, 6 * s, a + Math.PI / 2, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = 'rgba(236,217,210,.8)'; g.beginPath(); g.arc(x, y - 3 * s, 1.6 * s, 0, Math.PI * 2); g.fill();
        }
      }
      function build() {
        let g; [back, g] = offc(W, H);
        const R = rnd('pads');
        for (let i = 0, n = 0; i < 80 && n < 9; i++) {
          const x = W * (R() < 0.5 ? 0.03 + R() * 0.3 : 0.67 + R() * 0.3), y = WT + (H - WT) * (0.12 + R() * 0.8);
          if (!inPond(x, y, 0.92)) continue;
          lilyPad(g, x, y, dp(y) * K, R() < 0.2, n++);
        }
        layoutPlants();
      }
      function ring(x, y, strength, n = 3) {
        const d = dp(y);
        if (rings.length > 300) return;
        for (let k = 0; k < n; k++) rings.push({ x, y, d, max: (260 + Math.random() * 120) * d * strength * K * (1 - k * 0.22), age: -k * 30, life: 360 - k * 40, a: (0.85 - k * 0.2) * Math.min(1, strength + 0.2) });
      }
      function drop() {
        if (!on) return;
        let x, y, n = 0;
        do { y = WT + (H - WT) * (0.06 + Math.random() * 0.9); x = W * (0.03 + Math.random() * 0.94); } while (!inPond(x, y, 0.95) && ++n < 40);
        const d = dp(y);
        drops.push({ x, y, t: 0, fall: 34 + 20 * d, len: (26 * d + 10) * Math.max(0.7, K), d });
        timer = setTimeout(drop, 500 + Math.random() * 1100);
      }
      function size() {
        dpr = Math.min(2, devicePixelRatio || 1); W = el.clientWidth; CH = el.clientHeight; H = Math.round(CH * 0.62); WT = Math.round(H * 0.4);
        K = clamp(W / 760, 0.5, 1);
        // a phone is tall: the ellipse is made wide enough that its near edge still runs off the bottom
        RX = Math.max(W * 0.47, (H - WT) * 0.58 / TILT); RY = RX * TILT; PX = W / 2; PY = WT + RY;
        pcv.width = W * dpr; pcv.height = H * dpr; build();
        if (hyd) { pond.width = W; pond.height = H; hyd.setResolution(W, H); }
        RW = W; rcv.width = RW * dpr; rcv.height = CH * dpr;
      }
      function weather(now, rain, storm) {
        rcx.setTransform(dpr, 0, 0, dpr, 0, 0); rcx.clearRect(0, 0, RW, CH);
        const wind = 0.08 + rain * 0.12 + storm * 0.28, top = CH - H;
        spawnAcc += (rain * 6 + storm * 7) * Math.max(0.45, K);
        while (spawnAcc >= 1) {
          spawnAcc--;
          const x = Math.random() * (RW + 200) - 100;
          let tx, ty, n = 0; do { ty = WT + (H - WT) * Math.random(); tx = x + wind * (top + ty); } while (!inPond(tx, ty) && ++n < 3);
          const lands = inPond(tx, ty);
          streaks.push({ x, y: -30 - Math.random() * 200, v: 16 + rain * 8 + storm * 8 + Math.random() * 6, len: 12 + rain * 16 + storm * 14, end: lands ? top + ty : CH + 40, py: ty, lands });
        }
        if (streaks.length) {
          rcx.strokeStyle = `rgba(236,217,210,${(0.16 + 0.12 * rain + 0.1 * storm).toFixed(3)})`; rcx.lineWidth = 1; rcx.lineCap = 'round';
          rcx.beginPath();
          streaks = streaks.filter(p => {
            p.y += p.v;
            const x = p.x + wind * p.y;
            rcx.moveTo(x, p.y); rcx.lineTo(x - wind * p.len, p.y - p.len);
            if (p.y >= p.end) { if (p.lands) ring(x, p.py, 0.22 + storm * 0.15, 1); return false; }
            return true;
          });
          rcx.stroke();
        }
        if (storm > 0.05 && now > nextBolt) {
          bolt = makeBolt(); flash = 1; flash2 = now + 110 + Math.random() * 90; buzz(12);
          nextBolt = now + (2600 + Math.random() * 5200) * (1.4 - storm * 0.6);
        }
        if (flash2 && now > flash2) { flash = Math.max(flash, 0.8); flash2 = 0; }
        if (flash > 0.01) {
          rcx.fillStyle = `rgba(236,222,232,${(flash * 0.16 * storm).toFixed(3)})`; rcx.fillRect(0, 0, RW, CH - H);
          if (bolt) {
            rcx.save(); rcx.shadowColor = 'rgba(236,210,230,.9)'; rcx.shadowBlur = 18;
            rcx.strokeStyle = `rgba(250,240,246,${flash.toFixed(3)})`; rcx.lineWidth = 2.2; rcx.lineJoin = 'round';
            const line = pts => { rcx.beginPath(); pts.forEach(([x, y], i) => i ? rcx.lineTo(x, y) : rcx.moveTo(x, y)); rcx.stroke(); };
            line(bolt.pts); rcx.lineWidth = 1.1; bolt.forks.forEach(line);
            rcx.restore();
          }
          flash *= 0.88;
        } else bolt = null;
      }
      cx = pcx; size(); hydraUp();
      timer = setTimeout(drop, 900);
      // a tap on the water drops a ring there
      ctx.on('tap', e => { const [x, y] = local(el, e), y0 = CH - H; if (y > y0 + WT && inPond(x, y - y0)) { ring(x, y - y0, 1.1); buzz(); } });
      return {
        frame(now) {
          const t = (now - t0) / 1000;
          pcx.setTransform(dpr, 0, 0, dpr, 0, 0); pcx.clearRect(0, 0, W, H);
          if (cx !== pcx) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); }
          pcx.drawImage(back, 0, 0, W, H);
          wx += (ctx.prog - wx) * 0.04;
          const rain = smooth(0.25, 0.65, wx), storm = smooth(0.7, 0.92, wx), wind = rain * 0.5 + storm * 0.6;
          if (storm > 0) { pcx.fillStyle = `rgba(6,3,5,${(0.35 * storm).toFixed(3)})`; pcx.fillRect(0, 0, W, H); }
          cx.save(); clipPond(cx);
          const RN = 5;
          for (let i = 0; i < RN; i++) {
            const k = (t * 0.022 + i / RN) % 1, m = 0.06 + 0.94 * k, a = Math.pow(Math.sin(Math.PI * k), 1.6) * 0.2;
            cx.strokeStyle = C.cream + a.toFixed(3) + ')'; cx.lineWidth = 1.1;
            cx.beginPath(); cx.ellipse(PX, PY, RX * m, RY * m, 0, 0, Math.PI * 2); cx.stroke();
            cx.strokeStyle = C.rim + (a * 0.6).toFixed(3) + ')';
            cx.beginPath(); cx.ellipse(PX, PY + 2, RX * m * 0.995, RY * m * 0.99, 0, 0, Math.PI * 2); cx.stroke();
          }
          pcx.save(); clipPond(pcx); pcx.globalAlpha = 0.16;
          for (const p of plants) if (p.refl) { pcx.save(); pcx.translate(Math.sin(t * 1.3 + p.seed) * 1.5, 0); drawPlant(pcx, p, t, wind, true); pcx.restore(); }
          pcx.restore();
          drops = drops.filter(p => {
            p.t++;
            const f = p.t / p.fall, top = p.y - (1 - f * f) * (CH * 0.3) * p.d;
            const gr = cx.createLinearGradient(p.x, top - p.len, p.x, top);
            gr.addColorStop(0, C.cream + '0)'); gr.addColorStop(1, C.cream + (0.8 * p.d) + ')');
            cx.strokeStyle = gr; cx.lineWidth = 1.5 * p.d + 0.5; cx.lineCap = 'round';
            cx.beginPath(); cx.moveTo(p.x, top - p.len); cx.lineTo(p.x, top); cx.stroke();
            if (f >= 1) { ring(p.x, p.y, 1); return false; }
            return true;
          });
          rings = rings.filter(r => {
            r.age++; if (r.age < 0) return true;
            const k = r.age / r.life; if (k >= 1) return false;
            const rad = 2 + r.max * (0.25 * (1 - Math.pow(1 - k, 2)) + 0.75 * k);
            const a = r.a * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * k)), 1.6) * (0.4 + 0.6 * r.d);
            cx.strokeStyle = C.cream + a.toFixed(3) + ')'; cx.lineWidth = (1.8 - k) * r.d + 0.4;
            cx.beginPath(); cx.ellipse(r.x, r.y, rad, rad * TILT, 0, 0, Math.PI * 2); cx.stroke();
            cx.strokeStyle = C.rim + (a * 0.7).toFixed(3) + ')'; cx.lineWidth = 1;
            cx.beginPath(); cx.ellipse(r.x, r.y + 1.5, rad * 0.93, rad * 0.93 * TILT, 0, 0, Math.PI * 2); cx.stroke();
            return true;
          });
          cx.restore();
          for (const p of plants) drawPlant(pcx, p, t, wind, false);
          if (flash > 0.01) {
            pcx.fillStyle = `rgba(236,222,232,${(flash * 0.28).toFixed(3)})`; pcx.fillRect(0, 0, W, H);
            if (cx !== pcx) { cx.fillStyle = `rgba(236,222,232,${(flash * 0.35).toFixed(3)})`; cx.fillRect(0, 0, W, H); }
          }
          if (hyd) { try { hyd.tick(Math.min(50, now - (this.last || now))); } catch (e) {} }
          this.last = now;
          weather(now, rain, storm);
        },
        stop() { on = false; clearTimeout(timer); if (hyd) { try { hyd.regl.destroy(); } catch (e) {} } hyd = null; pond = null; },
      };
    },
  };

  /* ══════════════════════════════════════════════════════════════════════════
     NINA JIRACHI · "HEARTWARE" (MOCK) — the website's NINA + GAME: her photo
     as a 4-tone ordered dither in "nina.exe"; RUB it to decode (the desktop's
     hover); at 100% the window switches off like a CRT, the card goes LIGHT,
     HEARTWARE floats up and the RHYTHM GAME appears (lanes from her real top
     track's beat grid, holds, Heart Power, multiplier, power-ups). The
     mycelium (space colonization, Runions 2007) grows in from the card's
     edges with glowing mushrooms; drag sideways runs its life cycle (the
     desktop's scroll). The wireframe heart beats and leans to your finger;
     the terminal types the release and tracklist.
     ══════════════════════════════════════════════════════════════════════════ */
  function makeGame(card) {
    let cv = null, g = null, W = 0, H = 0, dpr = 1, state = 'idle', notes = [], chart = null, track = null, actx = null, buf = null, src = null, el = null, t0 = 0;
    let score = 0, combo = 0, maxCombo = 0, J, fx = [], down = [0, 0, 0, 0], held = [false, false, false, false], raf = 0, on = false;
    let power = 0, powerOn = false, powers = 0, shield = 0, wideUntil = 0, frenzyUntil = 0, holdsDone = 0, lastTs = 0;
    const TRAVEL = 1.75, GLYPH = ['←', '↑', '↓', '→'];
    const LC = ['#ff3df2', '#2ee9ff', '#2434ff', '#9b5cff'], PU = { S: 'SHIELD', W: 'WIDE', F: 'FRENZY' };
    const MONO = '"DM Mono", ui-monospace, monospace';
    function onsets(b) {
      const sr = b.sampleRate, d = b.getChannelData(0), hop = 512, n = Math.floor(d.length / hop), lo = new Float32Array(n), all = new Float32Array(n);
      const a = 1 - Math.exp(-2 * Math.PI * 160 / sr); let y = 0;
      for (let i = 0; i < n; i++) { let sl = 0, sa = 0; for (let k = 0; k < hop; k++) { const x = d[i * hop + k]; y += a * (x - y); sl += y * y; sa += x * x; } lo[i] = Math.sqrt(sl / hop); all[i] = Math.sqrt(sa / hop); }
      const nov = new Float32Array(n);
      for (let i = 1; i < n; i++) nov[i] = Math.max(0, lo[i] - lo[i - 1]) * 2 + Math.max(0, all[i] - all[i - 1]);
      const out = [], W8 = 22; let last = -1;
      for (let i = W8; i < n - W8; i++) {
        let m = 0; for (let k = i - W8; k <= i + W8; k++) m += nov[k]; m /= (2 * W8 + 1);
        const t = i * hop / sr;
        if (nov[i] > m * 1.9 + 0.005 && nov[i] >= nov[i - 1] && nov[i] >= nov[i + 1] && t - last > 0.4) { out.push(t); last = t; }
      }
      return out;
    }
    function lanes(times) {
      let prev = -1; const r = rand('njlanes');
      const ts = times.filter(t => t > 1.0 && t < 29.3);
      return ts.map((t, i) => {
        let l; do { l = Math.floor(r() * 4); } while (l === prev); prev = l;
        const gap = (ts[i + 1] || 30) - t, n = { t, l, hit: 0, d: 0, star: 0, pu: null, ph: Math.floor(i / 6) };
        if (gap >= 0.75 && r() < 0.7) n.d = Math.min(1.6, gap - 0.3);
        if (n.ph % 3 === 2 && t > 3) n.star = 1;
        if (!n.d && !n.star && i % 22 === 11) n.pu = 'SWF'[Math.floor(r() * 3)];
        return n;
      });
    }
    function beatChart(b) {
      const sr = b.sampleRate, d = b.getChannelData(0), hop = 512, n = Math.floor(d.length / hop), fps = sr / hop;
      const lo = new Float32Array(n), hi = new Float32Array(n), rms = new Float32Array(n);
      const a = 1 - Math.exp(-2 * Math.PI * 150 / sr); let y = 0;
      for (let i = 0; i < n; i++) { let sl = 0, sh = 0, sa = 0; for (let k = 0; k < hop; k++) { const x = d[i * hop + k]; y += a * (x - y); sl += y * y; sh += (x - y) * (x - y); sa += x * x; } lo[i] = Math.sqrt(sl / hop); hi[i] = Math.sqrt(sh / hop); rms[i] = Math.sqrt(sa / hop); }
      const nLo = new Float32Array(n), nHi = new Float32Array(n), nov = new Float32Array(n);
      for (let i = 1; i < n; i++) { nLo[i] = Math.max(0, lo[i] - lo[i - 1]); nHi[i] = Math.max(0, hi[i] - hi[i - 1]); nov[i] = nLo[i] * 1.5 + nHi[i]; }
      let bestL = 0, bestV = -1;
      const Lmin = Math.floor(fps * 60 / 180), Lmax = Math.ceil(fps * 60 / 70);
      const ac = L => { let s = 0; for (let i = 0; i + L < n; i++) s += nov[i] * nov[i + L]; return s; };
      for (let L = Lmin; L <= Lmax; L++) { const bpm = 60 * fps / L, w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 120) / 1.0, 2)), v = ac(L) * w; if (v > bestV) { bestV = v; bestL = L; } }
      const v0 = ac(bestL - 1), v1 = ac(bestL), v2 = ac(bestL + 1), den = v0 - 2 * v1 + v2;
      const Pd = bestL + (den ? 0.5 * (v0 - v2) / den : 0);
      const at = f => { const i = Math.round(f); let m = 0; for (let k = i - 2; k <= i + 2; k++) if (k >= 0 && k < n) m = Math.max(m, nov[k]); return m; };
      let bestPh = 0, bestS = -1;
      for (let ph = 0; ph < Pd; ph += 0.5) { let s = 0; for (let f = ph; f < n; f += Pd) s += at(f); if (s > bestS) { bestS = s; bestPh = ph; } }
      const sorted = Array.from(nov).sort((x, y2) => x - y2), p90 = sorted[Math.floor(sorted.length * 0.9)] || 1, rmsMed = Array.from(rms).sort((x, y2) => x - y2)[Math.floor(n / 2)];
      const S = f => at(f) / p90;
      const snap = f => { const i = Math.round(f); let bi = i, bv = -1; for (let k = i - 4; k <= i + 4; k++) if (k >= 0 && k < n && nov[k] > bv) { bv = nov[k]; bi = k; } return bv > p90 * 0.25 ? bi : f; };
      const out = [];
      for (let f0 = bestPh; f0 < n; f0 += Pd) {
        const f = snap(f0), t = f / fps;
        if (t < 1.0 || t > 29.3) continue;
        if (S(f) > 0.3) out.push({ f, t, lowish: at(f) && nLo[Math.round(f)] * 1.5 >= nHi[Math.round(f)] });
        const h = snap(f0 + Pd / 2), th = h / fps;
        if (th < 29.3 && S(h) > 0.95) out.push({ f: h, t: th, lowish: nLo[Math.round(h)] * 1.5 >= nHi[Math.round(h)] });
      }
      out.sort((x, y2) => x.t - y2.t);
      const r = rand('njbeat'); let prev = -1;
      const beatSec = Pd / fps;
      return out.map((o, i) => {
        const pair = o.lowish ? [0, 1] : [2, 3];
        let l = pair[r() < 0.5 ? 0 : 1]; if (l === prev) l = pair[0] === l ? pair[1] : pair[0]; prev = l;
        const next = out[i + 1], gap = (next ? next.t : 30) - o.t;
        const n2 = { t: o.t, l, hit: 0, d: 0, star: 0, pu: null, ph: Math.floor(i / 6) };
        if (gap >= beatSec * 1.5) { let sus = 0, c = 0; for (let f = o.f + 2; f < o.f + Pd * 1.2 && f < n; f++) { sus += rms[Math.round(f)]; c++; } if (c && sus / c > rmsMed * 0.9) n2.d = Math.min(1.8, gap - beatSec * 0.5); }
        if (n2.ph % 3 === 2 && o.t > 3) n2.star = 1;
        if (!n2.d && !n2.star && i % 22 === 11) n2.pu = 'SWF'[Math.floor(r() * 3)];
        return n2;
      });
    }
    async function prepare() {
      const a = await artistQ('nina jirachi'); if (!a) return;
      track = await topTrack(a); if (!track) return;
      try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const ab = await (await fetch(track.preview)).arrayBuffer();
        buf = await new Promise((res, rej) => { const p = actx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
        chart = beatChart(buf);
        if (chart.length < 12) chart = lanes(onsets(buf));
      } catch (e) {
        buf = null; const ts = []; for (let t = 1.5; t < 29; t += 0.5) ts.push(t);
        chart = lanes(ts);
      }
      if (on) paint(performance.now());
    }
    const now = () => buf && actx ? actx.currentTime - t0 - (actx.outputLatency || actx.baseLatency || 0) : (el ? el.currentTime : 0);
    const mult = () => (combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1) * (powerOn ? 2 : 1);
    function start() {
      if (!chart) return;
      stopListen();
      notes = chart.map(n => ({ ...n, hit: 0, holding: false, broken: false, done: false }));
      score = combo = maxCombo = 0; J = { p: 0, g: 0, o: 0, m: 0 }; fx = []; power = 0; powerOn = false; powers = 0; shield = 0; wideUntil = frenzyUntil = 0; holdsDone = 0;
      if (buf) { actx.resume(); src = actx.createBufferSource(); src.buffer = buf; src.connect(actx.destination); t0 = actx.currentTime + 1.6; src.start(t0); src.onended = () => { if (state === 'play') finish(); }; }
      else { el = new Audio(track.preview); el.play().catch(() => {}); el.onended = () => { if (state === 'play') finish(); }; }
      state = 'play'; lastTs = performance.now(); loop();
    }
    function finish() { state = 'done'; powerOn = false; try { src && src.stop(); } catch (e) {} if (el) el.pause(); paint(performance.now()); }
    function pop(l, text, col) { fx.push({ l, text, col, t: performance.now() }); }
    function activate() { if (state !== 'play' || powerOn || power < 0.5) return; powerOn = true; powers++; pop(-1, 'HEART POWER ×2', '#ff3df2'); buzz(20); }
    function press(l) {
      if (state !== 'play') return;
      down[l] = performance.now(); held[l] = true;
      const T = now(), wide = T < wideUntil ? 1.6 : 1;
      let best = null, bd = 0.22 * wide;
      notes.forEach(n => { if (!n.hit && n.l === l && Math.abs(n.t - T) < bd) { bd = Math.abs(n.t - T); best = n; } });
      if (!best) return;
      const k = bd <= 0.075 * wide ? 'p' : bd <= 0.14 * wide ? 'g' : 'o';
      best.hit = 1; J[k]++; combo++; maxCombo = Math.max(maxCombo, combo);
      score += (({ p: 300, g: 200, o: 100 })[k] + (T < frenzyUntil ? 150 : 0)) * mult();
      pop(l, ({ p: 'PERFECT', g: 'GREAT', o: 'GOOD' })[k], k === 'p' ? '#ff3df2' : '#2434ff');
      if (best.d) best.holding = true;
      if (best.pu) {
        if (best.pu === 'S') shield = 2; if (best.pu === 'W') wideUntil = T + 8; if (best.pu === 'F') frenzyUntil = T + 8;
        pop(l, PU[best.pu] + '!', '#e0a100');
      }
      if (best.star) {
        const ph = best.ph, all = notes.filter(n => n.ph === ph && n.star);
        if (all.every(n => n.hit === 1)) { power = Math.min(1, power + 0.25); pop(-1, 'HEART POWER +25%', '#ff3df2'); }
      }
    }
    function release(l) { held[l] = false; }
    function update(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
      const T = now();
      if (powerOn) { power -= 0.125 * dt; if (power <= 0) { power = 0; powerOn = false; } }
      notes.forEach(n => {
        if (!n.hit && T - n.t > 0.22 * (T < wideUntil ? 1.6 : 1)) {
          n.hit = -1; J.m++;
          if (shield > 0) { shield--; pop(n.l, 'SHIELDED', '#e0a100'); } else { combo = 0; pop(n.l, 'MISS', '#7a7f99'); }
        }
        if (n.holding && !n.done) {
          if (!held[n.l] && T < n.t + n.d - 0.12) { n.holding = false; n.broken = true; pop(n.l, 'DROPPED', '#7a7f99'); }
          else if (T >= n.t + n.d) { n.done = true; n.holding = false; holdsDone++; score += 150 * mult(); pop(n.l, 'HOLD +' + 150 * mult(), '#2ee9ff'); }
          else score += 120 * dt * mult();
        }
      });
    }
    function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
    function paint(ts) {
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const lw = W / 4, top = 34, hitY = H - 54, T = state === 'play' ? now() : 0, yOf = t => hitY - (t - T) / TRAVEL * (hitY - top);
      for (let i = 0; i < 4; i++) {
        const lit = Math.max(0, 1 - (ts - down[i]) / 160) + (held[i] ? 0.3 : 0);
        const gr = g.createLinearGradient(0, top, 0, H);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, powerOn ? `rgba(255,61,242,${(0.22 + 0.25 * lit).toFixed(3)})` : `rgba(46,233,255,${(0.08 + 0.25 * lit).toFixed(3)})`);
        g.fillStyle = gr; g.fillRect(i * lw + 1, top, lw - 2, H - top);
        g.fillStyle = 'rgba(12,18,51,.08)'; g.fillRect(i * lw, top, 1, H - top);
      }
      if (powerOn) { const hg = g.createLinearGradient(0, 0, W, 0); ['#ff3df2', '#2ee9ff', '#2434ff', '#ff3df2'].forEach((c, k) => hg.addColorStop(((k / 3) + ts / 2000) % 1, c)); g.fillStyle = hg; }
      else g.fillStyle = '#ff3df2';
      g.shadowColor = '#ff3df2'; g.shadowBlur = powerOn ? 20 : 12; g.fillRect(0, hitY - 1.5, W, 3); g.shadowBlur = 0;
      g.textAlign = 'center';
      GLYPH.forEach((k, i) => { g.fillStyle = held[i] ? '#e0249f' : 'rgba(12,18,51,.5)'; g.font = '600 16px ' + MONO; g.fillText(k, i * lw + lw / 2, H - 18); });
      if (state === 'play') {
        notes.forEach(n => {
          if (!n.d || n.done || n.hit === -1) return;
          const y1 = Math.min(hitY, yOf(n.t)), y2 = Math.max(top, yOf(n.t + n.d)); if (y1 < top) return;
          const x = n.l * lw + lw * 0.32, w = lw * 0.36;
          g.fillStyle = n.broken ? 'rgba(122,127,153,.35)' : n.holding ? LC[n.l] : LC[n.l] + '88';
          if (n.holding) { g.shadowColor = LC[n.l]; g.shadowBlur = 14; }
          rr(x, y2, w, Math.max(0, (n.holding ? hitY : y1) - y2), w / 2); g.fill(); g.shadowBlur = 0;
        });
        notes.forEach(n => {
          if (n.hit) return;
          const y = yOf(n.t); if (y < top - 10 || y > H) return;
          const x = n.l * lw + 6, w = lw - 12, cxl = n.l * lw + lw / 2;
          if (n.pu) {
            g.fillStyle = '#ffd34d'; g.shadowColor = '#ffb800'; g.shadowBlur = 12;
            g.beginPath(); g.moveTo(cxl, y - 11); g.lineTo(cxl + 11, y); g.lineTo(cxl, y + 11); g.lineTo(cxl - 11, y); g.closePath(); g.fill(); g.shadowBlur = 0;
            g.fillStyle = '#0c1233'; g.font = '700 10px ' + MONO; g.fillText(n.pu, cxl, y + 3.5);
            return;
          }
          g.fillStyle = n.star ? '#ffffff' : LC[n.l]; g.shadowColor = n.star ? '#ff3df2' : LC[n.l]; g.shadowBlur = n.star ? 16 : 10;
          rr(x, y - 7, w, 14, 7); g.fill(); g.shadowBlur = 0;
          if (n.star) { g.strokeStyle = '#ff3df2'; g.lineWidth = 2; rr(x, y - 7, w, 14, 7); g.stroke(); g.fillStyle = '#ff3df2'; g.font = '700 10px ' + MONO; g.fillText('♥', cxl, y + 3.5); }
        });
        fx = fx.filter(f => ts - f.t < 650);
        fx.forEach(f => { const a = 1 - (ts - f.t) / 650; g.globalAlpha = a; g.fillStyle = f.col; g.font = (f.l < 0 ? '700 13px ' : '600 10.5px ') + MONO; g.fillText(f.text, f.l < 0 ? W / 2 : f.l * lw + lw / 2, (f.l < 0 ? H * 0.5 : hitY - 18) - (1 - a) * 16); g.globalAlpha = 1; });
        if (combo > 2) { g.fillStyle = 'rgba(12,18,51,.85)'; g.font = '600 32px ' + MONO; g.fillText(combo, W / 2, H * 0.36); g.font = '500 10px ' + MONO; g.fillStyle = 'rgba(12,18,51,.5)'; g.fillText('COMBO', W / 2, H * 0.36 + 15); }
        g.fillStyle = 'rgba(12,18,51,.1)'; g.fillRect(0, 0, W, 3); g.fillStyle = '#2ee9ff'; g.fillRect(0, 0, W * Math.max(0, Math.min(1, T / 30)), 3);
        g.textAlign = 'left'; g.fillStyle = 'rgba(12,18,51,.85)'; g.font = '600 13px ' + MONO; g.fillText(String(Math.round(score)).padStart(7, '0'), 8, 21);
        g.textAlign = 'right'; g.fillStyle = powerOn ? '#ff3df2' : '#2434ff'; g.font = '700 14px ' + MONO; g.fillText('×' + mult(), W - 8, 21);
        const mx = W / 2 - 46, mw = 92; g.fillStyle = 'rgba(12,18,51,.1)'; rr(mx, 12, mw, 8, 4); g.fill();
        g.fillStyle = powerOn ? '#ff3df2' : power >= 0.5 ? '#e0249f' : '#f39ad6'; rr(mx, 12, mw * power, 8, 4); g.fill();
        g.fillStyle = 'rgba(12,18,51,.5)'; g.fillRect(mx + mw / 2, 10, 1, 12);
        if (power >= 0.5 && !powerOn && (ts / 300 | 0) % 2) { g.textAlign = 'center'; g.fillStyle = '#e0249f'; g.font = '600 9px ' + MONO; g.fillText('TAP ♥', W / 2, 31); }
        const boons = [shield ? 'SHIELD×' + shield : '', T < wideUntil ? 'WIDE' : '', T < frenzyUntil ? 'FRENZY' : ''].filter(Boolean).join(' · ');
        if (boons) { g.textAlign = 'left'; g.fillStyle = '#c08a00'; g.font = '600 9px ' + MONO; g.fillText(boons, 8, 31); }
      } else {
        g.textAlign = 'center'; g.fillStyle = 'rgba(12,18,51,.85)';
        if (state === 'done') {
          const tot = J.p + J.g + J.o + J.m || 1, acc = Math.round((J.p + J.g * 0.7 + J.o * 0.4) / tot * 100);
          g.font = '600 30px ' + MONO; g.fillText(String(Math.round(score)), W / 2, H * 0.28);
          g.font = '500 11px ' + MONO; g.fillStyle = 'rgba(12,18,51,.6)';
          g.fillText(`${acc}% · max combo ${maxCombo}`, W / 2, H * 0.28 + 22);
          g.fillText(`perfect ${J.p}  great ${J.g}  good ${J.o}  miss ${J.m}`, W / 2, H * 0.28 + 40);
          g.fillText(`holds ${holdsDone} · heart power ×${powers}`, W / 2, H * 0.28 + 58);
          g.fillStyle = '#e0249f'; g.fillText('tap to play again', W / 2, H * 0.28 + 84);
        } else {
          g.font = '600 15px ' + MONO; g.fillText(chart ? 'tap to play' : 'loading the song…', W / 2, H * 0.26);
          g.font = '500 10.5px ' + MONO; g.fillStyle = 'rgba(12,18,51,.6)';
          if (track) g.fillText('♪ ' + track.title, W / 2, H * 0.26 + 20);
          ['tap the four lanes on the beat', 'hold the long notes', '♥ notes charge HEART POWER', 'tap the meter to activate · ×2', '◆ power-ups: shield / wide / frenzy'].forEach((l, i) => g.fillText(l, W / 2, H * 0.26 + 46 + i * 16));
        }
      }
      g.textAlign = 'left';
    }
    function loop(ts) { raf = 0; if (!on) return; ts = ts || performance.now(); if (state === 'play') update(ts); paint(ts); if (state === 'play') raf = requestAnimationFrame(loop); }
    function size() { if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; paint(performance.now()); }
    return {
      mount(c) {
        cv = c; g = cv.getContext('2d'); on = true; state = 'idle'; size();
        const lane = e => { const r = cv.getBoundingClientRect(); return { l: Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / (r.width / 4)))), y: e.clientY - r.top, x: e.clientX - r.left, w: r.width }; };
        const lanesHeld = new Map();
        cv.addEventListener('pointerdown', e => {
          e.stopPropagation();
          if (state !== 'play') { if (chart) start(); return; }
          const p = lane(e);
          if (p.y < 26 && Math.abs(p.x - p.w / 2) < 50) { activate(); return; }
          try { cv.setPointerCapture(e.pointerId); } catch (er) {}
          lanesHeld.set(e.pointerId, p.l); press(p.l);
        });
        const up = e => { const l = lanesHeld.get(e.pointerId); if (l != null) { release(l); lanesHeld.delete(e.pointerId); } };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
        prepare();
      },
      stop() { on = false; cancelAnimationFrame(raf); try { src && src.stop(); } catch (e) {} if (el) el.pause(); el = null; state = 'idle'; if (actx) { try { actx.close(); } catch (e) {} } actx = null; cv = g = null; },
      resize: size,
    };
  }
  P.nina = {
    who: 'Nina Jirachi',
    html() {
      return `<div class="nj-floor" aria-hidden="true"></div><canvas class="nj-tree" aria-hidden="true"></canvas><canvas class="nj-pix" aria-hidden="true"></canvas>
        ${tag('Nina Jirachi')}
        <canvas class="nj-heart"></canvas>
        <div class="nj-win">
          <div class="nj-bar-t"><span>nina.exe</span><i></i><i></i><i></i></div>
          <canvas class="nj-canvas"></canvas><i class="nj-scan"></i>
          <div class="nj-statusbar"><div class="nj-status"><b>connecting…</b><span>0%</span></div><div class="nj-bar"><i></i></div></div>
        </div>
        <div class="nj-text">
          <h2 class="nj-title" data-t="HEARTWARE">HEARTWARE</h2>
          <div class="nj-meta"><span>nina jirachi</span><span>new album</span><b>09.09.27</b></div>
          <div class="pm-btns pm-btns--l"><button type="button" class="nj-presave" data-pm="presave"><span>♥</span> pre-save</button><button type="button" class="pm-listen" data-pm="listen" data-q="nina jirachi"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg><span>listen</span><i></i></button></div>
        </div>
        <div class="nj-term"><div class="nj-bar-t"><span>terminal</span><i></i><i></i><i></i></div><div class="nj-term-body"><pre class="nj-term-txt"></pre><i class="nj-caret"></i></div></div>
        <div class="nj-game"><div class="nj-bar-t"><span>heartware.rhythm</span><i></i><i></i><i></i></div><canvas></canvas></div>
        ${foot('Rub the picture to decode it · drag sideways to grow')}`;
    },
    mount(host, ctx) {
      let on = true, img = null, win = host.querySelector('.nj-canvas'), wcx = null, low = null, mask = null, mcx = null, grid = null, done = 0, cells = 0, locked = false;
      let hcv = host.querySelector('.nj-heart'), hcx = hcv.getContext('2d'), term = host.querySelector('.nj-term-txt'), t0 = performance.now(), spin = 0, mx = 0, my = 0, shown = -1;
      const GX = 20, GY = 25, game = makeGame(host);
      const LINES = ['C:\\> run heartware.exe', 'connecting to nina_jirachi ...... ok', 'new album detected: HEARTWARE', 'release 09.09.27  //  pre-save open', '', '--- tracklist ---',
        '01  heartware.wav', '02  i.d.k.u.', '03  rabbit in a machine', '04  y2luv', '05  softlock', '06  ghost in the cache', '07  please don\'t delete me', '08  ctrl+heart', '09  new signal', '', '--- end of transmission ♥'];
      const TEXT = LINES.join('\n'), INTRO = LINES.slice(0, 3).join('\n').length;
      const PAL = [[5, 6, 14], [36, 52, 255], [110, 246, 255], [255, 214, 246]];
      const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const PXs = 3;
      let col = null;
      function cover(g, im, w, h) { const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height; const r = Math.max(w / nw, h / nh), dw = nw * r, dh = nh * r; g.drawImage(im, (w - dw) / 2, (h - dh) / 2.6, dw, dh); }
      function buildDither() {
        const cw = win.clientWidth, ch = win.clientHeight; if (!cw || !ch || !img) return;
        col = document.createElement('canvas'); { const d2 = Math.min(2, devicePixelRatio || 1); col.width = cw * d2; col.height = ch * d2; const cg = col.getContext('2d'); cg.setTransform(d2, 0, 0, d2, 0, 0); cover(cg, img, cw, ch); }
        const dpr = Math.min(2, devicePixelRatio || 1);
        win.width = cw * dpr; win.height = ch * dpr; wcx = win.getContext('2d'); wcx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const lw = Math.ceil(cw / PXs), lh = Math.ceil(ch / PXs);
        low = document.createElement('canvas'); low.width = lw; low.height = lh;
        const lg = low.getContext('2d'); lg.drawImage(col, 0, 0, lw, lh);
        try {
          const d = lg.getImageData(0, 0, lw, lh), p = d.data;
          for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
            const i = (y * lw + x) * 4, L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
            const v = Math.min(2.999, Math.pow(L, 0.9) * 3), base = Math.floor(v), frac = v - base;
            const c = PAL[base + (frac > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0)];
            p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255;
          }
          lg.putImageData(d, 0, 0);
        } catch (e) {}
        mask = document.createElement('canvas'); mask.width = cw * dpr; mask.height = ch * dpr; mcx = mask.getContext('2d'); mcx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!locked) { grid = new Uint8Array(GX * GY); done = 0; } cells = GX * GY;
        paintWin();
      }
      function unlock() {
        const w = host.querySelector('.nj-win'); if (w) w.classList.add('is-gone');
        buzz(25); toast(host, 'signal locked ♥');
        setTimeout(() => {
          if (!on) return;
          light = true; host.classList.add('nj-light', 'nj-unlocked');
          const gc = host.querySelector('.nj-game canvas'); if (gc) setTimeout(() => { if (on) game.mount(gc); }, 700);
        }, 650);
      }
      function paintWin() {
        if (!wcx || !low) return;
        const cw = win.clientWidth, ch = win.clientHeight;
        wcx.imageSmoothingEnabled = false; wcx.clearRect(0, 0, cw, ch); wcx.drawImage(low, 0, 0, cw, ch);
        const tmp = paintWin.tmp || (paintWin.tmp = document.createElement('canvas'));
        tmp.width = mask.width; tmp.height = mask.height;
        const tg = tmp.getContext('2d'); const dpr = mask.width / cw; tg.setTransform(dpr, 0, 0, dpr, 0, 0);
        tg.imageSmoothingEnabled = true; tg.drawImage(col, 0, 0, cw, ch);
        tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0);
        wcx.setTransform(1, 0, 0, 1, 0, 0); wcx.drawImage(tmp, 0, 0); wcx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const pct = Math.min(100, Math.round(done / cells * 100 / 0.9));
        const st = host.querySelector('.nj-status');
        if (st) st.innerHTML = locked ? '<b>signal locked ♥</b><span>100%</span>' : `<b>${pct ? 'decoding signal' : 'rub to decode'}</b><span>${pct}%</span>`;
        const bar = host.querySelector('.nj-bar i'); if (bar) bar.style.width = (locked ? 100 : pct) + '%';
      }
      function decode(e) {
        if (!mcx || locked) return;
        const r = win.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (x < -20 || y < -20 || x > r.width + 20 || y > r.height + 20) return;
        const R = 34, g = mcx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.65, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        mcx.fillStyle = g; mcx.beginPath(); mcx.arc(x, y, R, 0, Math.PI * 2); mcx.fill();
        for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
          const cx = (gx + 0.5) * r.width / GX, cy = (gy + 0.5) * r.height / GY;
          if (!grid[gy * GX + gx] && Math.hypot(cx - x, cy - y) < R * 0.8) { grid[gy * GX + gx] = 1; done++; }
        }
        if (done / cells >= 0.9) { locked = true; unlock(); mcx.fillStyle = '#000'; mcx.fillRect(0, 0, r.width, r.height); host.querySelector('.nj-win').classList.add('is-locked'); }
        paintWin();
      }
      // the wireframe heart
      const heart = t => [16 * Math.pow(Math.sin(t), 3) / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
      const RINGS = 9, SEG = 48, LON = 16, MODEL = [];
      for (let i = 0; i < RINGS; i++) { const z = -1 + 2 * i / (RINGS - 1), k = Math.pow(Math.max(0, 1 - z * z), 0.55); MODEL.push(Array.from({ length: SEG }, (_, j) => { const [x, y] = heart(j / SEG * Math.PI * 2); return [x * k, y * k + 0.08, z * 0.42]; })); }
      function drawHeart(now) {
        const w = hcv.clientWidth, h = hcv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
        if (!w) return;
        if (hcv.width !== Math.round(w * dpr)) { hcv.width = w * dpr; hcv.height = h * dpr; }
        hcx.setTransform(dpr, 0, 0, dpr, 0, 0); hcx.clearRect(0, 0, w, h);
        const sv = ctx.sv;
        spin += 0.008 + Math.abs(sv) * 0.06;
        const ay = spin + mx * 0.6, ax = 0.25 + my * 0.5, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
        const S = Math.min(w, h) * 0.42, beat = 1 + 0.035 * Math.pow(Math.max(0, Math.sin(now / 1000 * 2.4 * Math.PI)), 12);
        const Pj = ([x, y, z]) => { const X = x * ca + z * sa, Z0 = -x * sa + z * ca, Y = y * cb - Z0 * sb, Z = y * sb + Z0 * cb, f = 3 / (3 + Z); return [w / 2 + X * S * f * beat, h / 2 + Y * S * f * beat, Z]; };
        const proj = MODEL.map(r => r.map(Pj));
        const split = Math.max(-1, Math.min(1, sv)) * 5;
        [[split, 'rgba(255,61,242,'], [-split, 'rgba(46,233,255,'], [0, light ? 'rgba(36,52,255,' : 'rgba(210,252,255,']].forEach(([dx, c], pass) => {
          if (pass < 2 && Math.abs(split) < 0.3) return;
          hcx.lineWidth = pass === 2 ? 1.2 : 1;
          proj.forEach(r => { for (let j = 0; j < SEG; j++) { const a = r[j], b = r[(j + 1) % SEG], z = (a[2] + b[2]) / 2; hcx.strokeStyle = c + (0.25 + 0.55 * (1 - (z + 1.2) / 2.4)).toFixed(3) + ')'; hcx.beginPath(); hcx.moveTo(a[0] + dx, a[1]); hcx.lineTo(b[0] + dx, b[1]); hcx.stroke(); } });
          for (let l = 0; l < LON; l++) { const j = Math.round(l * SEG / LON); hcx.strokeStyle = c + '0.28)'; hcx.beginPath(); proj.forEach((r, i) => i ? hcx.lineTo(r[j][0] + dx, r[j][1]) : hcx.moveTo(r[j][0] + dx, r[j][1])); hcx.stroke(); }
        });
      }
      function typeTerm(now) {
        const byTime = Math.min(INTRO, Math.floor((now - t0) / 28));
        const byProg = INTRO + Math.floor((TEXT.length - INTRO) * Math.min(1, Math.max(ctx.prog / 0.75, (now - t0 - 2500) / 22000)));
        const n = Math.max(byTime, (now - t0) > INTRO * 28 ? byProg : 0);
        if (n !== shown) { shown = n; term.textContent = TEXT.slice(0, n); }
      }
      // MYCELIUM + MUSHROOMS (space colonization) from the card's two side edges
      let tcv = host.querySelector('.nj-tree'), tcx = null, myc = [], gp = 0, spores = [], light = false;
      const INFL = 64, KILL = 7, STEP = 4.5;
      function colonize(W, H, side, isLeft, seed) {
        const r = rand('myc' + seed), top = 64, bot = H - 20;
        const ex = x => isLeft ? x : W - x;
        const att = [], N = Math.round(950 * clamp(side * (bot - top) / (420 * 1000), 0.3, 1));
        for (let i = 0; i < N; i++) { const d = Math.pow(r(), 1.2) * side * 0.96; att.push({ x: ex(d), y: top + r() * (bot - top), live: true }); }
        const nodes = [];
        [0.16, 0.45, 0.78].forEach(f => nodes.push({ x: ex(0), y: top + (bot - top) * (f + (r() - 0.5) * 0.06), p: -1, it: 0, kids: 0 }));
        const CS = INFL, key = (x, y) => (Math.floor(x / CS)) + ',' + (Math.floor(y / CS));
        const grid2 = new Map(), put = (n, i) => { const k = key(n.x, n.y); (grid2.get(k) || grid2.set(k, []).get(k)).push(i); };
        nodes.forEach(put);
        for (let it = 1; it < 320 && nodes.length < 2400; it++) {
          const pull = new Map();
          for (const a of att) {
            if (!a.live) continue;
            const gx = Math.floor(a.x / CS), gy = Math.floor(a.y / CS);
            let best = -1, bd = INFL * INFL;
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
              const c = grid2.get((gx + dx) + ',' + (gy + dy)); if (!c) continue;
              for (const i of c) { const n = nodes[i], d = (n.x - a.x) ** 2 + (n.y - a.y) ** 2; if (d < bd) { bd = d; best = i; } }
            }
            if (best < 0) continue;
            if (bd < KILL * KILL) { a.live = false; continue; }
            const n = nodes[best], d = Math.sqrt(bd), v = pull.get(best) || [0, 0, 0];
            v[0] += (a.x - n.x) / d; v[1] += (a.y - n.y) / d; v[2]++; pull.set(best, v);
          }
          if (!pull.size) break;
          for (const [i, v] of pull) {
            const n = nodes[i], l = Math.hypot(v[0], v[1]) || 1;
            const jx = (r() - 0.5) * 0.7, jy = (r() - 0.5) * 0.7;
            const m = { x: n.x + (v[0] / l + jx) * STEP, y: n.y + (v[1] / l + jy) * STEP, p: i, it, kids: 0 };
            n.kids++; nodes.push(m); put(m, nodes.length - 1);
          }
        }
        const kids = nodes.map(() => []); nodes.forEach((n, i) => { if (n.p >= 0) kids[n.p].push(i); });
        const dead = new Uint8Array(nodes.length);
        nodes.forEach((n, i) => {
          if (kids[i].length) return;
          let len = 0, j = i; while (j >= 0 && kids[nodes[j].p] && kids[nodes[j].p].length === 1 && len < 4) { len++; j = nodes[j].p; }
          if (len < 3 && nodes[j] && nodes[j].p >= 0 && kids[nodes[j].p] && kids[nodes[j].p].length > 1) { let k = i; for (let q = 0; q <= len && k >= 0; q++) { dead[k] = 1; k = nodes[k].p; if (k === nodes[j].p) break; } }
        });
        { const keep = [], map = new Int32Array(nodes.length).fill(-1);
          nodes.forEach((n, i) => { if (!dead[i]) { map[i] = keep.length; keep.push(n); } });
          keep.forEach(n => { n.p = n.p >= 0 ? map[n.p] : -1; n.kids = 0; }); keep.forEach(n => { if (n.p >= 0) keep[n.p].kids++; });
          nodes.length = 0; nodes.push(...keep); }
        const th = new Float32Array(nodes.length).fill(0);
        for (let i = nodes.length - 1; i >= 0; i--) { if (!th[i]) th[i] = 0.55; const p = nodes[i].p; if (p >= 0) th[p] = Math.sqrt(th[p] * th[p] + th[i] * th[i]); }
        const maxIt = nodes.reduce((m, n) => Math.max(m, n.it), 1);
        nodes.forEach((n, i) => { n.w = Math.min(6, th[i]); n.b = n.it / maxIt; });
        const tips = nodes.map((n, i) => [n, i]).filter(([n]) => !n.kids && n.p >= 0).sort(() => r() - 0.5);
        const shrooms = [];
        for (const [n] of tips) {
          if (shrooms.length >= 5) break;
          const d = isLeft ? n.x : W - n.x; if (d < side * 0.25) continue;
          if (shrooms.some(s => Math.hypot(s.x - n.x, s.y - n.y) < 70)) continue;
          const par = nodes[n.p];
          shrooms.push({ x: n.x, y: n.y, ang: Math.atan2(n.y - par.y, n.x - par.x), size: (16 + r() * 22) * 0.72, b: 0.3 + r() * 0.14, hue: r() < 0.5 ? 0 : 1, lean: (r() - 0.5) * 0.5, seed: r() * 10, second: r() < 0.6 });
        }
        return { nodes, shrooms };
      }
      let TW = 0, TH = 0;
      function buildTrees() {
        const dpr = Math.min(2, devicePixelRatio || 1); TW = host.clientWidth; TH = host.clientHeight;
        tcv.width = TW * dpr; tcv.height = TH * dpr; tcx = tcv.getContext('2d');
        const side = TW * 0.46;
        myc = [colonize(TW, TH, side, true, 'L'), colonize(TW, TH, side, false, 'R')];
      }
      const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
      const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
      function mushroom(g, m, grow, open, decay, glow) {
        const s = m.size * grow; if (s < 1) return;
        g.save(); g.translate(m.x, m.y); g.rotate(m.ang + m.lean * (1 + decay));
        const L = s * 1.6, capR = s * (0.45 + 0.55 * open), droop = decay * 0.5;
        const stemC = mixc([233, 246, 255], [90, 84, 104], decay);
        g.strokeStyle = `rgb(${stemC})`; g.lineWidth = Math.max(1.5, s * 0.22); g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, Math.sin(m.seed) * s * 0.25, L, 0); g.stroke();
        g.translate(L, 0); g.rotate(droop);
        const capC = m.hue ? mixc([255, 61, 242], [70, 40, 72], decay) : mixc([110, 246, 255], [60, 70, 90], decay);
        const gr = g.createRadialGradient(capR * 0.4, 0, 0, capR * 0.2, 0, capR * 1.2);
        gr.addColorStop(0, `rgba(255,255,255,${(0.9 * glow).toFixed(3)})`); gr.addColorStop(0.35, `rgb(${capC})`); gr.addColorStop(1, `rgba(${capC},0.85)`);
        g.fillStyle = gr; g.beginPath();
        g.moveTo(0, -capR);
        g.bezierCurveTo(capR * 1.05, -capR * 0.9, capR * 1.05, capR * 0.9, 0, capR);
        for (let k = 0; k <= 8; k++) { const t = k / 8, y = capR - t * 2 * capR; g.lineTo(-Math.sin(t * Math.PI * 8 + m.seed) * capR * 0.06 - capR * 0.08, y); }
        g.closePath(); g.fill();
        g.strokeStyle = `rgba(5,6,14,${(0.45 * open).toFixed(3)})`; g.lineWidth = 0.8;
        for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(-capR * 0.08, k * capR * 0.2); g.lineTo(capR * 0.35, k * capR * 0.12); g.stroke(); }
        g.fillStyle = `rgba(255,255,255,${(0.7 * (1 - decay)).toFixed(3)})`;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(capR * (0.45 + 0.2 * Math.sin(m.seed + k)), capR * (k - 1.5) * 0.4, capR * 0.07, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      function drawTrees(now) {
        if (!tcx) return;
        const dpr = tcv.width / TW;
        tcx.setTransform(dpr, 0, 0, dpr, 0, 0); tcx.clearRect(0, 0, TW, TH);
        const p = gp;
        const grow = cl(p / 0.38), decay = cl((p - 0.7) / 0.16) * (1 - cl((p - 0.86) / 0.1)), second = cl((p - 0.86) / 0.14);
        const glow = cl((p - 0.42) / 0.12) * (1 - decay) * (0.75 + 0.25 * Math.sin(now / 700));
        const threadC = light ? mixc([36, 52, 255], [120, 120, 150], decay) : mixc([200, 250, 255], [80, 76, 96], decay);
        myc.forEach(M => {
          const B = [0.6, 1.2, 2.2, 3.5, 5.5, 99];
          B.forEach((maxW, bi) => {
            const minW = bi ? B[bi - 1] : 0;
            tcx.beginPath();
            for (const n of M.nodes) { if (n.p < 0 || n.w <= minW || n.w > maxW || n.b > grow) continue; const q = M.nodes[n.p]; tcx.moveTo(q.x, q.y); tcx.lineTo(n.x, n.y); }
            tcx.lineWidth = Math.min(maxW, 6) * (1 - decay * 0.25); tcx.lineCap = 'round'; tcx.lineJoin = 'round';
            tcx.strokeStyle = `rgba(${threadC},${(0.35 + 0.1 * bi + 0.15 * glow - decay * 0.2).toFixed(3)})`;
            tcx.stroke();
          });
          if (grow < 1) { tcx.fillStyle = 'rgba(255,61,242,.85)'; for (const n of M.nodes) if (Math.abs(n.b - grow) < 0.012) tcx.fillRect(n.x - 1.5, n.y - 1.5, 3, 3); }
          M.shrooms.forEach(m => {
            const g1 = cl((p - m.b) / 0.1), open = cl((p - m.b - 0.06) / 0.1);
            if (g1 > 0 && p < 0.9) mushroom(tcx, m, g1, open, decay, glow);
            if (m.second && second > 0) mushroom(tcx, { ...m, size: m.size * 0.55, seed: m.seed + 3, hue: 1 - m.hue, lean: -m.lean }, cl(second * 1.4), cl(second * 1.4 - 0.3), 0, 0.6);
            if (glow > 0.3 && Math.random() < 0.05 * glow && spores.length < 120) spores.push({ x: m.x + Math.cos(m.ang) * m.size * 1.7, y: m.y + Math.sin(m.ang) * m.size * 1.7, vx: (Math.random() - 0.5) * 0.4, vy: -0.2 - Math.random() * 0.4, life: 120 + Math.random() * 80, c: m.hue ? '#ff9cf0' : '#bff9ff' });
          });
        });
        spores = spores.filter(s => { s.x += s.vx + Math.sin((s.life + s.x) * 0.05) * 0.25; s.y += s.vy; s.life--; tcx.globalAlpha = Math.min(1, s.life / 60) * 0.8; tcx.fillStyle = s.c; tcx.fillRect(s.x, s.y, 2, 2); return s.life > 0; });
        tcx.globalAlpha = 1;
      }
      // the finger leaves a pixel-glitter trail (the desktop's cursor pixels)
      const pcv = host.querySelector('.nj-pix'), pcx = pcv.getContext('2d');
      let pix = [], lastM = null;
      ctx.on('down', e => { lastM = local(host, e); });
      ctx.on('up', () => { lastM = null; });
      ctx.on('hover', e => {
        const [x, y] = local(host, e);
        mx = (x / host.clientWidth - 0.5) * 2; my = (y / host.clientHeight - 0.5) * 2;
        if (e.target.closest('.nj-win')) decode(e);
        if (lastM && Math.hypot(x - lastM[0], y - lastM[1]) > 12 && pix.length < 70) { const r = Math.random; pix.push({ x, y, vx: (x - lastM[0]) * 0.06 + (r() - .5) * 1.2, s: 3 + r() * 4, t: r() * 50, life: 70 + r() * 50, c: ['#6ef6ff', '#ff3df2', '#ffffff', '#2434ff'][Math.floor(r() * 4)] }); lastM = [x, y]; }
      });
      ctx.on('tap', e => { if (e.target.closest('.nj-win')) decode(e); });
      setTimeout(() => { if (on) buildTrees(); }, 60);   // let the card lay out first (it's ~40ms of growing)
      artistQ('nina jirachi').then(a => {
        if (!a || !on) return;
        const src = a.picture_xl || a.picture_big, im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => { if (!on) return; img = im; buildDither(); };
        im.onerror = () => { const p = new Image(); p.onload = () => { if (on) { img = p; buildDither(); } }; p.src = src; };
        im.src = src;
      });
      requestAnimationFrame(() => { if (on) paintWin(); });
      return {
        frame(now) {
          if (!locked) { const burst = 0.24 * cl((now - t0) / 2600); gp += (Math.max(burst, ctx.prog) - gp) * 0.06; }
          else gp += (0.1 - gp) * 0.025;
          drawTrees(now); drawHeart(now); typeTerm(now);
          const W = pcv.clientWidth, H = pcv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
          if (pcv.width !== Math.round(W * dpr)) { pcv.width = Math.round(W * dpr); pcv.height = Math.round(H * dpr); }
          pcx.setTransform(dpr, 0, 0, dpr, 0, 0); pcx.clearRect(0, 0, W, H);
          pix = pix.filter(f => { f.x += f.vx * 0.5; f.y += -0.35 - f.t * 0.002; f.t++; f.life -= 1.6; pcx.globalAlpha = Math.min(1, f.life / 30) * (f.t % 8 < 6 ? 1 : 0.35); pcx.fillStyle = f.c; const q = Math.round(f.s * 0.8); pcx.fillRect(Math.round(f.x), Math.round(f.y), q, q); return f.life > 0; });
          pcx.globalAlpha = 1;
        },
        stop() { on = false; game.stop(); },
      };
    },
  };

  /* ══════════════════════════════════════════════════════════════════════════
     AEROSMITH · "NIGHT TRAIN TO BOSTON" (MOCK) — the website's CLOTH + AERO:
     one sheet of real paper (CC0 ambientCG Paper003, aged) pasted over the
     whole card with the ink logo and the stencil titles printed in; it's a
     WebGL TEARABLE CLOTH (verlet grid, glued until peeled): drag sideways and
     it RIPS along your finger, the flaps peel and droop, loose pieces fall,
     showing the promo art behind. A LANYARD (verlet rope) hangs from the top
     carrying a real laminate ALL ACCESS pass — grab it and swing it. Swiping
     onto the card billows the loose paper and swings the pass.
     ══════════════════════════════════════════════════════════════════════════ */
  function CLOTH(wrap, seed, print) {
    const cv = wrap.querySelector('canvas.ae-cloth');
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) return { size() {}, stop() {}, kick() {} };
    const VS = 'attribute vec2 p;attribute vec2 uv;attribute float s;uniform vec2 res;uniform vec2 off;varying vec2 v;varying float sh;void main(){vec2 q=(p+off)/res*2.0-1.0;gl_Position=vec4(q.x,-q.y,0,1);v=uv;sh=s;}';
    const FS = 'precision mediump float;uniform sampler2D t;uniform float shadow;varying vec2 v;varying float sh;void main(){vec4 c=texture2D(t,v);if(shadow>0.5){gl_FragColor=vec4(0.0,0.0,0.0,0.32);}else{gl_FragColor=vec4(c.rgb*sh,1.0);}}';
    const shd = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, shd(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shd(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = { p: gl.getAttribLocation(pr, 'p'), uv: gl.getAttribLocation(pr, 'uv'), s: gl.getAttribLocation(pr, 's'), res: gl.getUniformLocation(pr, 'res'), off: gl.getUniformLocation(pr, 'off'), shadow: gl.getUniformLocation(pr, 'shadow') };
    const bP = gl.createBuffer(), bU = gl.createBuffer(), bS = gl.createBuffer(), bI = gl.createBuffer(), tex = gl.createTexture();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let W = 0, H = 0, C = 0, Rw = 0, Pt, PP, REST, pin, glue, link, LR, nIdx = 0, dirty = true, raf = 0, alive = true, idle = 0;
    const SP = 18, TEAR = 1.6;
    const idx = (i, j) => j * C + i;
    function build() {
      W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
      const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height);
      C = Math.ceil(W / SP) + 1; Rw = Math.ceil(H / SP) + 1; const n = C * Rw;
      Pt = new Float32Array(n * 2); PP = new Float32Array(n * 2); REST = new Float32Array(n * 2); pin = new Uint8Array(n);
      glue = new Uint8Array(n).fill(1);
      const UV = new Float32Array(n * 2);
      for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
        const k = idx(i, j), x = Math.min(W, i * SP), y = Math.min(H, j * SP);
        Pt[k * 2] = PP[k * 2] = REST[k * 2] = x; Pt[k * 2 + 1] = PP[k * 2 + 1] = REST[k * 2 + 1] = y;
        UV[k * 2] = x / W; UV[k * 2 + 1] = y / H;
        pin[k] = (i === 0 || j === 0 || i === C - 1 || j === Rw - 1) ? 1 : 0;
      }
      const L = []; for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) { if (i < C - 1) L.push(idx(i, j), idx(i + 1, j)); if (j < Rw - 1) L.push(idx(i, j), idx(i, j + 1)); }
      link = new Int32Array(L); LR = new Float32Array(L.length / 2); link.ok = new Uint8Array(L.length / 2).fill(1);
      for (let m = 0; m < LR.length; m++) { const a = link[m * 2], b = link[m * 2 + 1]; LR[m] = Math.hypot(REST[b * 2] - REST[a * 2], REST[b * 2 + 1] - REST[a * 2 + 1]); }
      const map = new Map(); for (let m = 0; m < LR.length; m++) map.set(link[m * 2] + ',' + link[m * 2 + 1], m); link.map = map;
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.bufferData(gl.ARRAY_BUFFER, UV, gl.STATIC_DRAW);
      dirty = true; paintTexture(); frame();
    }
    async function paintTexture() {
      const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.min(2048, Math.round(W * dpr)); c.height = Math.min(4096, Math.round(H * dpr)); const g = c.getContext('2d'); g.scale(c.width / W, c.height / H);
      const img = await IMG('images/mk/aero-paper.jpg');
      if (!alive) return;
      const T = 640; if (img) for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) g.drawImage(img, x, y, T, T); else { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, W, H); }
      try { await document.fonts.load('40px "Saira Stencil One"'); } catch (e) {}
      g.globalCompositeOperation = 'multiply'; await print(g, W, H); g.globalCompositeOperation = 'source-over';
      if (!alive) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      wrap.classList.add('is-ready'); idle = 0; frame();
    }
    const L2 = (a, b) => link.map.get(a + ',' + b);
    function indices() {
      const I = [];
      for (let j = 0; j < Rw - 1; j++) for (let i = 0; i < C - 1; i++) {
        const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
        if (link.ok[L2(a, b)] && link.ok[L2(a, c)]) I.push(a, b, c);
        if (link.ok[L2(b, d)] && link.ok[L2(c, d)]) I.push(b, d, c);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.DYNAMIC_DRAW); nIdx = I.length; dirty = false;
    }
    function sim() {
      const n = Pt.length / 2; let energy = 0;
      for (let k = 0; k < n; k++) {
        if (pin[k] || glue[k]) continue;
        const x = Pt[k * 2], y = Pt[k * 2 + 1], vx = (x - PP[k * 2]) * 0.97, vy = (y - PP[k * 2 + 1]) * 0.97;
        PP[k * 2] = x; PP[k * 2 + 1] = y;
        if (y > H + 400) continue;
        Pt[k * 2] = x + vx; Pt[k * 2 + 1] = y + vy + 0.32;
        energy += vx * vx + vy * vy;
      }
      for (let it = 0; it < 5; it++) {
        for (let m = 0; m < LR.length; m++) {
          if (!link.ok[m]) continue;
          const a = link[m * 2], b = link[m * 2 + 1], dx = Pt[b * 2] - Pt[a * 2], dy = Pt[b * 2 + 1] - Pt[a * 2 + 1], d = Math.hypot(dx, dy) || 0.0001;
          if (d > LR[m] * TEAR) { link.ok[m] = 0; dirty = true; glue[a] = glue[b] = 0; continue; }
          if (d > LR[m] * 1.03) { glue[a] = glue[b] = 0; }
          const f = (d - LR[m]) / d * 0.5, pa = pin[a] || glue[a], pb = pin[b] || glue[b];
          if (pa && pb) continue;
          const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          Pt[a * 2] += dx * f * 2 * wa; Pt[a * 2 + 1] += dy * f * 2 * wa; Pt[b * 2] -= dx * f * 2 * wb; Pt[b * 2 + 1] -= dy * f * 2 * wb;
        }
      }
      return energy;
    }
    function draw() {
      if (dirty) indices();
      const n = Pt.length / 2, S = new Float32Array(n);
      for (let k = 0; k < n; k++) { const d = Math.hypot(Pt[k * 2] - REST[k * 2], Pt[k * 2 + 1] - REST[k * 2 + 1]); S[k] = 1 - Math.min(0.38, d / 260); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, W, H);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, Pt, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferData(gl.ARRAY_BUFFER, S, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.s); gl.vertexAttribPointer(loc.s, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.uniform1f(loc.shadow, 1); gl.uniform2f(loc.off, 3, 6); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(loc.shadow, 0); gl.uniform2f(loc.off, 0, 0); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    }
    function frame() { if (!raf && alive) raf = requestAnimationFrame(step); }
    function step() { raf = 0; if (!alive || !Pt) return; const e = sim(); draw(); idle = (e < 0.02) ? idle + 1 : 0; if (idle < 30) frame(); }
    const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const R = rand('rip' + seed);
    const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
    let last = null, start = null, ripping = false;
    function rip(a, b) {
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); let p = a;
      for (let s2 = 1; s2 <= n; s2++) {
        const t = s2 / n, q = [a[0] + (b[0] - a[0]) * t + (R() - 0.5) * 5, a[1] + (b[1] - a[1]) * t + (R() - 0.5) * 5];
        const x0 = Math.min(p[0], q[0]) - SP, x1 = Math.max(p[0], q[0]) + SP, y0 = Math.min(p[1], q[1]) - SP, y1 = Math.max(p[1], q[1]) + SP;
        for (let m = 0; m < LR.length; m++) {
          if (!link.ok[m]) continue;
          const u = link[m * 2], v = link[m * 2 + 1], ux = Pt[u * 2], uy = Pt[u * 2 + 1], vx = Pt[v * 2], vy = Pt[v * 2 + 1];
          if (Math.max(ux, vx) < x0 || Math.min(ux, vx) > x1 || Math.max(uy, vy) < y0 || Math.min(uy, vy) > y1) continue;
          if (cross(p[0], p[1], q[0], q[1], ux, uy, vx, vy)) { link.ok[m] = 0; dirty = true; }
        }
        for (let k = 0; k < Pt.length / 2; k++) { if (pin[k] || !glue[k]) continue; const dx = Pt[k * 2] - q[0], dy = Pt[k * 2 + 1] - q[1]; if (dx * dx + dy * dy < 34 * 34) { glue[k] = 0; PP[k * 2] -= (R() - 0.5) * 1.5; PP[k * 2 + 1] -= 0.6 + R(); } }
        p = q;
      }
      idle = 0; frame();
    }
    /* a phone: a rip only starts once the finger is plainly going SIDEWAYS
       (a vertical swipe is the feed's — it never scratches the paper) */
    cv.addEventListener('pointerdown', ev => { start = last = at(ev); ripping = false; });
    cv.addEventListener('pointermove', ev => {
      if (!last || !Pt) return; const m = at(ev);
      if (!ripping) { const dx = m[0] - start[0], dy = m[1] - start[1]; if (Math.hypot(dx, dy) < 8) return; if (Math.abs(dy) > Math.abs(dx)) { last = null; return; } ripping = true; try { cv.setPointerCapture(ev.pointerId); } catch (e) {} buzz(10); }
      if (Math.hypot(m[0] - last[0], m[1] - last[1]) < 4) return; rip(last, m); last = m;
    });
    const up = () => { last = null; ripping = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    build();
    return { size: build, stop() { alive = false; cancelAnimationFrame(raf); killGL(gl); }, kick(v) { if (!Pt) return; for (let k = 0; k < Pt.length / 2; k++) if (!pin[k] && !glue[k]) PP[k * 2 + 1] -= v * 0.6; idle = 0; frame(); } };
  }
  async function printPhone(g, W, H) {
    const logo = await IMG('images/mk/aero-logo-ink.png');
    const lw = Math.min(W * 0.78, 330), y0 = 98;
    if (logo) g.drawImage(logo, (W - lw) / 2, y0, lw, lw * logo.height / logo.width);
    const y1 = y0 + lw * 279 / 647 + 52, big = Math.min(W * 0.17, 74);
    g.fillStyle = '#1a120d'; g.textAlign = 'center';
    g.font = `400 ${Math.round(big)}px "Saira Stencil One", sans-serif`;
    ['NIGHT', 'TRAIN'].forEach((t, i) => g.fillText(t, W / 2, y1 + i * big * 0.95));
    g.font = `400 ${Math.round(Math.min(W * 0.075, 30))}px "Saira Stencil One", sans-serif`; g.fillText('TO BOSTON', W / 2, y1 + big * 1.6);
    g.fillStyle = '#8a3a16'; g.font = '600 12px "DM Mono", monospace'; g.fillText('THE LIVE ALBUM  ·  10.31.27', W / 2, y1 + big * 1.6 + 28);
    g.fillStyle = 'rgba(26,18,13,.62)'; g.font = '600 11.5px "DM Mono", monospace'; g.fillText('DRAG SIDEWAYS TO TEAR IT DOWN', W / 2, H * 0.6);
    g.fillStyle = '#1a120d'; g.font = `400 ${Math.round(Math.min(W * 0.055, 22))}px "Saira Stencil One", sans-serif`; g.fillText('ONE NIGHT ONLY', W / 2, H - 236);
    g.font = `400 ${Math.round(Math.min(W * 0.26, 110))}px "Saira Stencil One", sans-serif`; g.fillText('10.31', W / 2, H - 150);
    g.fillStyle = '#8a3a16'; g.font = '600 11px "DM Mono", monospace'; g.fillText("THE NIGHT TRAIN TOUR '27", W / 2, H - 128);
    g.fillStyle = 'rgba(26,18,13,.45)'; g.font = '600 9.5px "DM Mono", monospace'; g.fillText('MOCKUP · FICTIONAL RELEASE', W / 2, 84);
  }
  P.aero = {
    who: 'Aerosmith',
    html() {
      return `<div class="ae-wall">
          <div class="ae-art"><img alt=""><div class="ae-art-t"><img class="ae-art-logo" src="images/mk/aero-logo.png" alt=""><span>NIGHT</span><span>TRAIN</span><span class="sm">TO BOSTON</span><em>THE LIVE ALBUM · 10.31.27</em></div></div>
          <canvas class="ae-cloth"></canvas>
        </div>
        ${tag('Aerosmith')}
        <div class="pm-btns ae-btns"><button type="button" class="ae-presave" data-pm="presave">PRE-SAVE</button><button type="button" class="pm-listen" data-pm="listen" data-q="aerosmith"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg><span>LISTEN</span><i></i></button></div>
        <div class="ae-r"><canvas class="ae-rope"></canvas>
          <div class="ae-pass pm-own" role="img" aria-label="All access pass">
            <i class="ae-slot"></i>
            <div class="ae-pass-top"><span>AEROSMITH</span><b>NIGHT TRAIN TOUR '27</b></div>
            <div class="ae-pass-aa">ALL ACCESS</div>
            <div class="ae-pass-mid"><div class="ae-pass-photo"><img alt=""></div><dl><dt>NAME</dt><dd>SPINDECK GUEST</dd><dt>ROLE</dt><dd>CREW · STAGE</dd><dt>ID No.</dt><dd>0042-1031-77</dd></dl></div>
            <div class="ae-barcode"></div>
            <div class="ae-pass-foot"><span>VALID 10.31.27</span><span>VOID IF DETACHED</span></div>
            <i class="ae-holo"></i><i class="ae-glare"></i>
          </div>
        </div>
        <canvas class="ae-sparks"></canvas>
        ${foot('Drag sideways to tear the poster · grab the pass')}`;
    },
    mount(host, ctx) {
      let on = true;
      const paper = CLOTH(host.querySelector('.ae-wall'), 0, printPhone);
      const z = host.querySelector('.ae-r'), rc = host.querySelector('.ae-rope'), pass = host.querySelector('.ae-pass');
      let rope = [], rg = null, dragging = false, dragPt = null, anchor = [0, 0];
      const N = 22, SEG = 10;
      function layoutRope() {
        const r = z.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
        rc.width = r.width * dpr; rc.height = r.height * dpr; rg = rc.getContext('2d'); rg.setTransform(dpr, 0, 0, dpr, 0, 0);
        anchor = [r.width * 0.76, -8];
        rope = Array.from({ length: N }, (_, i) => ({ x: anchor[0] + i * 1.5, y: anchor[1] + i * SEG, px: anchor[0] + i * 1.5 - (i ? 6 : 0), py: anchor[1] + i * SEG }));
      }
      function stepRope() {
        const W = z.clientWidth, sv = ctx.sv;
        rope.forEach((p, i) => {
          if (i === 0) { p.x = anchor[0]; p.y = anchor[1]; return; }
          const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
          p.px = p.x; p.py = p.y;
          p.x += vx + sv * 0.9 * (i / N); p.y += vy + 0.55;
        });
        if (dragging && dragPt) { const e = rope[N - 1]; e.x = dragPt[0]; e.y = dragPt[1]; }
        for (let k = 0; k < 14; k++) {
          for (let i = 1; i < N; i++) {
            const a = rope[i - 1], b = rope[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (d - SEG) / d;
            if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
            else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
          }
          rope[0].x = anchor[0]; rope[0].y = anchor[1];
          if (dragging && dragPt) { rope[N - 1].x = dragPt[0]; rope[N - 1].y = dragPt[1]; }
        }
        rope.forEach(p => { p.x = Math.max(10, Math.min(W - 10, p.x)); });
      }
      function drawRope() {
        rg.clearRect(0, 0, z.clientWidth, z.clientHeight);
        for (let i = 1; i < N; i++) {
          const a = rope[i - 1], b = rope[i], ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y) + 1.2;
          rg.save(); rg.translate(a.x, a.y); rg.rotate(ang);
          const tw = (Math.abs(Math.sin(i * 0.5 + ang)) * 0.35 + 0.65) * 0.85;
          rg.fillStyle = '#b8441c'; rg.fillRect(0, -9 * tw, len, 18 * tw);
          rg.fillStyle = '#e2a634'; rg.fillRect(0, -9 * tw, len, 2 * tw); rg.fillRect(0, 7 * tw, len, 2 * tw);
          rg.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < len; k += 3) rg.fillRect(k, -7 * tw, 1, 14 * tw);
          if (i % 3 === 1) { rg.fillStyle = 'rgba(255,240,215,.85)'; rg.font = `700 ${(7 * tw).toFixed(1)}px "Saira Stencil One", "DM Sans", sans-serif`; rg.fillText('AERO', 1, 2.5 * tw); }
          rg.restore();
        }
        const e = rope[N - 1], f = rope[N - 2], ang = Math.atan2(e.y - f.y, e.x - f.x);
        rg.save(); rg.translate(e.x, e.y); rg.rotate(ang - Math.PI / 2);
        const mg = rg.createLinearGradient(-8, 0, 8, 0); mg.addColorStop(0, '#7d7d7d'); mg.addColorStop(0.5, '#f2f2f2'); mg.addColorStop(1, '#6b6b6b');
        rg.fillStyle = mg; rg.fillRect(-7, -2, 14, 8);
        rg.beginPath(); rg.arc(0, 12, 5, 0, Math.PI * 2); rg.fillStyle = mg; rg.fill();
        rg.strokeStyle = mg; rg.lineWidth = 2.6; rg.beginPath(); rg.moveTo(0, 16); rg.lineTo(0, 22); rg.arc(-2, 26, 4, -Math.PI / 2, Math.PI * 1.1); rg.stroke();
        rg.restore();
        const hx = e.x + Math.cos(ang) * 28, hy = e.y + Math.sin(ang) * 28;
        pass.style.transform = `translate(${(hx - pass.offsetWidth / 2).toFixed(1)}px, ${hy.toFixed(1)}px) rotate(${((ang - Math.PI / 2) * 57.3).toFixed(2)}deg)`;
      }
      layoutRope();
      pass.style.transformOrigin = '50% 0';
      pass.addEventListener('pointerdown', e => { dragging = true; try { pass.setPointerCapture(e.pointerId); } catch (er) {} e.preventDefault(); e.stopPropagation(); buzz(); });
      pass.addEventListener('pointermove', e => { if (!dragging) return; const r = z.getBoundingClientRect(); dragPt = [e.clientX - r.left, e.clientY - r.top - 30]; });
      const up = () => { dragging = false; dragPt = null; }; pass.addEventListener('pointerup', up); pass.addEventListener('pointercancel', up);
      artistQ('aerosmith').then(a => { if (!a || !on) return; host.querySelectorAll('.ae-art > img, .ae-pass-photo img').forEach(im => { im.onload = () => im.classList.add('ok'); im.src = a.picture_xl || a.picture_big; }); });
      const bars = host.querySelector('.ae-barcode'); { const r = rand('barcode'); bars.innerHTML = Array.from({ length: 40 }, () => `<i style="width:${(1 + Math.floor(r() * 3))}px;margin-right:${(1 + Math.floor(r() * 2))}px"></i>`).join(''); }
      // amber sparks from the finger (the desktop's cursor sparks)
      const scv = host.querySelector('.ae-sparks'), scx = scv.getContext('2d');
      let sparks = [], lastM = null;
      ctx.on('down', e => { lastM = local(host, e); });
      ctx.on('up', () => { lastM = null; });
      ctx.on('hover', e => { if (!lastM) return; const [x, y] = local(host, e); if (Math.hypot(x - lastM[0], y - lastM[1]) > 12 && sparks.length < 70) { const r = Math.random; sparks.push({ x, y, vx: (x - lastM[0]) * 0.06 + (r() - .5) * 1.2, vy: (y - lastM[1]) * 0.06 - 0.6 - r(), life: 70 + r() * 50, t: 0 }); lastM = [x, y]; } });
      let lastKick = 0;
      return {
        frame(now) {
          stepRope(); drawRope();
          if (Math.abs(ctx.sv) > 0.25 && now - lastKick > 120) { paper.kick(ctx.sv); lastKick = now; }
          const W = scv.clientWidth, H = scv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
          if (scv.width !== Math.round(W * dpr)) { scv.width = Math.round(W * dpr); scv.height = Math.round(H * dpr); }
          scx.setTransform(dpr, 0, 0, dpr, 0, 0); scx.clearRect(0, 0, W, H);
          sparks = sparks.filter(f => { f.vy += 0.09; f.x += f.vx; f.y += f.vy; f.life -= 2.2; f.t++; scx.globalAlpha = Math.max(0, Math.min(1, f.life / 40)); scx.fillStyle = f.t % 6 < 3 ? '#ffd98a' : '#e2a634'; scx.fillRect(f.x, f.y, 2, 2); return f.life > 0; });
          scx.globalAlpha = 1;
        },
        stop() { on = false; paper.stop(); },
      };
    },
  };

  /* ══════════════════════════════════════════════════════════════════════════
     BURIAL · "SODIUM" (MOCK EP) — the website's BURIAL round 5/6: a WebGL
     shader draws the VIEW (blurred sodium / red / white street lights at three
     depths, two lanes of traffic with glare, grime, grain, a hooded passer-by
     now and then, ripples rolling over the glass) into a hidden canvas, and
     raindrop-fx (SardineFish, MIT) puts real rain on the glass over it —
     drops that merge and slip, trails, mist the drops clear. Drag sideways =
     the ride: the lights smear with the speed and the night greys into
     ANTIDAWN as you go. Tap the glass for a ripple. LISTEN plays his real top
     track with generated rain + vinyl crackle under it.
     ══════════════════════════════════════════════════════════════════════════ */
  const BU_VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';
  const BU_FS = `precision highp float;
uniform vec2 R;uniform float T;uniform float S;uniform float D;uniform float V;uniform sampler2D M;uniform sampler2D WM;uniform vec2 WT;uniform vec4 RP[4];uniform vec4 WK;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 lights(vec2 p,float blur){
  vec3 c=vec3(0.);
  for(int L=0;L<3;L++){
    float fl=float(L),sc=(110.+fl*80.)*.6;
    vec2 q=p;q.x+=S*(0.25+fl*0.42);q.y+=fl*53.;
    vec2 base=floor(q/sc);
    float band=smoothstep(.15,.5,p.y/R.y)*smoothstep(1.02,.62,p.y/R.y);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 id=base+vec2(float(i),float(j)),f=q/sc-id-.5;
      float r=h(id+fl*7.13);
      if(r>.45){
        vec2 o=vec2(h(id+3.1)-.5,h(id+9.7)-.5)*.55;
        vec2 dd=(f-o)*sc;dd.x/=1.+V*5.;
        float d=length(dd);
        float rad=(5.+r*13.)*(1.+fl*.55)*(1.+blur*2.6)*.6;
        float a=smoothstep(rad,rad*mix(.55,.05,blur),d);
        vec3 col=r>.93?vec3(.78,.84,1.):(r>.885?vec3(1.,.22,.18):vec3(1.,.56,.19));
        float flick=.85+.15*sin(T*(3.+r*9.)+r*40.);
        c+=col*a*(.28+.6*h(id+5.))*flick*(1.-fl*.22)*band;
      }
    }
  }
  for(int ln=0;ln<2;ln++){
    float fl=float(ln),dir=ln==0?1.:-1.,v=(R.x*.11+fl*R.x*.05)*dir,spc=R.x*.32;
    float y=R.y*(.62+fl*.075);
    float xs=p.x+T*v,k=floor(xs/spc);
    for(int j=-1;j<=1;j++){
      float id=k+float(j),r=h(vec2(id,fl*13.+2.));
      if(r<.3)continue;
      float cx=(id+.5+(r-.5)*.5)*spc-T*v,gap=R.y*(.012+fl*.004);
      vec3 lc=ln==0?vec3(1.,.9,.72):vec3(1.,.14,.1);
      for(int s=0;s<2;s++){
        vec2 d=vec2(p.x-(cx+(float(s)*2.-1.)*gap),p.y-y);
        float rad=R.y*(.007+fl*.002)*(1.+blur*2.2);
        float a=smoothstep(rad,rad*mix(.4,.05,blur),length(d))+smoothstep(rad*7.,0.,abs(d.x))*smoothstep(rad*.7,0.,abs(d.y))*.35;
        c+=lc*a*(ln==0?1.1:.9);
      }
    }
  }
  return c;
}
float walker(vec2 p){
  if(WK.z<1.)return 0.;
  vec2 q=(p-WK.xy)/WK.z;
  float ph=WK.w;
  float head=length((q-vec2(.02,-.9))/vec2(.085,.1))-1.;
  float body=length((q-vec2(0.,-.62))/vec2(.12,.2))-1.;
  float hood=length((q-vec2(-.01,-.84))/vec2(.11,.12))-1.;
  float sw=sin(ph)*.13;
  vec2 hp=vec2(0.,-.45);
  vec2 f1=vec2(sw,0.),f2=vec2(-sw,0.);
  float l1=abs(dot(q-hp,normalize(vec2(f1.y-hp.y,-(f1.x-hp.x)))))/.035-1.;
  float l2=abs(dot(q-hp,normalize(vec2(f2.y-hp.y,-(f2.x-hp.x)))))/.035-1.;
  float inLegs=step(-.45,q.y)*step(q.y,0.);
  float leg=min(l1,l2);
  float sh=min(min(head,body),hood);
  return max(smoothstep(.15,-.15,sh),smoothstep(.3,-.3,leg)*inLegs);
}
float wh(vec2 p){return texture2D(WM,p/R).r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
  vec2 e=WT;
  float hc=wh(p),hx=wh(p+vec2(e.x,0.))-wh(p-vec2(e.x,0.)),hy=wh(p+vec2(0.,e.y))-wh(p-vec2(0.,e.y));
  float m=smoothstep(.3,.55,hc);
  vec2 n=vec2(hx,hy)/(2.*max(e.x,1.))*smoothstep(.22,.5,hc)*2.2;
  vec2 nr=vec2(0.);float sheen=0.;
  for(int i=0;i<4;i++){
    vec4 q=RP[i];float age=T-q.z;
    if(age>0.&&age<4.5&&q.w>0.){
      vec2 dv=p-q.xy;float r=length(dv),front=age*120.;
      float z=(r-front)/(30.+age*12.);float w=exp(-z*z)*exp(-age*.85)*q.w;
      float ph=(r-front)*.14;
      nr+=dv/max(r,1.)*cos(ph)*w;sheen+=max(0.,sin(ph))*w;
    }
  }
  float wiped=texture2D(M,vec2(p.x/R.x,p.y/R.y)).r;
  float fog=clamp(1.-wiped-m,0.,1.);
  vec2 bp=p+n*55.+nr*16.;
  float blur=mix(.12,1.,fog)*(1.-m*.88);
  vec3 sky=mix(vec3(.018,.022,.03),vec3(.33,.36,.4),D);
  vec3 col=sky+vec3(.14,.07,.02)*smoothstep(.4,1.,p.y/R.y)*(1.-D);
  col+=lights(bp,blur)*(1.-D)*1.6;
  col=mix(col,vec3(.006,.007,.009),walker(bp)*.92*(1.-D*.5));
  col=mix(col,mix(vec3(.11,.12,.14),vec3(.5,.53,.57),D),fog*.42);
  float g=length(n);
  col*=1.-clamp(g*.9,0.,.45)*m;
  col+=vec3(.95,.97,1.)*pow(clamp(-n.y*1.4+n.x*.5,0.,1.),2.)*m*.9;
  col+=vec3(.85,.9,1.)*sheen*.12;
  vec2 gp=p/120.;vec2 gi2=floor(gp),gf2=fract(gp);gf2=gf2*gf2*(3.-2.*gf2);
  float gn=mix(mix(h(gi2),h(gi2+vec2(1.,0.)),gf2.x),mix(h(gi2+vec2(0.,1.)),h(gi2+vec2(1.,1.)),gf2.x),gf2.y);
  col*=.78+.3*gn;
  col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),.28);
  float gr=h(p+fract(T*7.))-.5;col+=gr*.075;
  vec2 v=p/R-.5;col*=1.-dot(v,v)*.55;
  gl_FragColor=vec4(col,1.);
}`;
  P.burial = {
    who: 'Burial',
    html() {
      const tracks = ['sodium', 'halogen', 'underpass hymn', 'nowhere light', 'static', 'antiday'];
      return `<canvas class="bu-glass" aria-hidden="true"></canvas>
        ${tag('Burial')}
        <div class="bu-stack">
          <img class="bu-mark" src="images/mk/burial-mark.png" alt="">
          <span class="bu-word">BURIAL</span>
          <h2 class="bu-title">sodium</h2>
          <span class="bu-sub">EP · <b>01.13.27</b></span>
          <ol class="bu-tracks">${tracks.map((t, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i>${t}</li>`).join('')}</ol>
          <div class="bu-row"><button type="button" class="bu-btn" data-pm="presave">PRE-SAVE</button><button type="button" class="bu-listen"><span>LISTEN</span><i>…</i></button></div>
          <span class="bu-hint">rain + crackle, under his real preview</span>
          <span class="bu-mock">MOCKUP · FICTIONAL RELEASE</span>
        </div>
        ${foot('Tap the glass · drag sideways to ride into antidawn')}`;
    },
    mount(host, ctx) {
      let on = true, cv = null, gl = null, pr = null, U = {}, tex = null, wtex = null, fx = null, pushing = false, frameN = 0;
      let S = 0, V = 0, dawn = 0, t0 = performance.now(), last = 0, walk = null, nextWalk = 4 + Math.random() * 4, nextRip = 3;
      const RIP = new Float32Array(16); let ripI = 0;
      const BG = 0.5;
      const glass = host.querySelector('.bu-glass');
      let W = host.clientWidth, H = host.clientHeight;
      function ripple(x, y, k) { const o = (ripI++ % 4) * 4; RIP[o] = x * BG; RIP[o + 1] = y * BG; RIP[o + 2] = (performance.now() - t0) / 1000; RIP[o + 3] = k; }
      function build() {
        cv = document.createElement('canvas');
        gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return false;
        const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
        pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, BU_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, BU_FS)); gl.linkProgram(pr); gl.useProgram(pr);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ['R', 'T', 'S', 'D', 'V', 'M', 'WM', 'WT', 'RP', 'WK'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
        const mkTex = unit => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
        // no drops / fog in OUR pass (raindrop-fx does those): a black water map, an all-clear mask
        const one = (fill) => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, 4, 4); return c; };
        tex = mkTex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, one('#fff'));
        wtex = mkTex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, one('#000'));
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(U.M, 0); gl.uniform1i(U.WM, 1); gl.uniform2f(U.WT, 2, 2);
        size(); return true;
      }
      function size() {
        W = host.clientWidth; H = host.clientHeight;
        cv.width = Math.round(W * BG); cv.height = Math.round(H * BG); gl.viewport(0, 0, cv.width, cv.height);
        if (fx) { glass.width = W; glass.height = H; try { fx.resize(W, H); } catch (e) {} }
      }
      function render(now) {
        const T = (now - t0) / 1000;
        if (T > nextRip) { ripple(Math.random() * W, H * (.15 + Math.random() * .7), .8 + Math.random() * .5); nextRip = T + 7 + Math.random() * 8; }
        gl.uniform4fv(U.RP, RIP);
        if (!walk && T > nextWalk) { const dirR = Math.random() < .5; walk = { x0: dirR ? -40 : W + 40, x1: dirR ? W + 40 : -40, start: T, dur: 9 + Math.random() * 5 }; nextWalk = T + 16 + Math.random() * 14; }
        if (walk) {
          const k = (T - walk.start) / walk.dur;
          if (k >= 1) { walk = null; gl.uniform4f(U.WK, 0, 0, 0, 0); }
          else { const x = walk.x0 + (walk.x1 - walk.x0) * k, H2 = H * .16; gl.uniform4f(U.WK, x * BG, H * .76 * BG, H2 * BG, (T - walk.start) * 5.2); }
        } else gl.uniform4f(U.WK, 0, 0, 0, 0);
        gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, T); gl.uniform1f(U.S, S); gl.uniform1f(U.D, Math.min(1, dawn)); gl.uniform1f(U.V, Math.min(1, V));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // LISTEN: the real preview + generated rain and crackle underneath
      let actx = null, audio = null, nodes = [], playing = false, track = null;
      const lbtn = host.querySelector('.bu-listen');
      function noise(c, secs, fill) { const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fill(i); return b; }
      function listenStop() { if (audio) audio.pause(); nodes.forEach(n => { try { n.stop(); } catch (e) {} }); nodes = []; playing = false; lbtn.classList.remove('on'); }
      function listen() {
        if (playing) { listenStop(); return; }
        stopListen(); buzz();
        actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume();
        const rain = actx.createBufferSource(); rain.buffer = noise(actx, 3, () => Math.random() * 2 - 1); rain.loop = true;
        const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.35;
        const rg = actx.createGain(); rg.gain.value = 0.045; rain.connect(bp).connect(rg).connect(actx.destination); rain.start();
        const cr = actx.createBufferSource(); cr.buffer = noise(actx, 4, () => Math.random() < 0.0009 ? (Math.random() * 2 - 1) * (0.4 + Math.random() * 0.6) : (Math.random() < 0.02 ? (Math.random() - 0.5) * 0.05 : 0)); cr.loop = true;
        const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        const cg = actx.createGain(); cg.gain.value = 0.35; cr.connect(hp).connect(cg).connect(actx.destination); cr.start();
        nodes = [rain, cr];
        if (track) { audio = audio || new Audio(track.preview); audio.volume = 0.75; audio.currentTime = 0; audio.play().catch(() => {}); audio.onended = () => { if (playing) listenStop(); }; }
        playing = true; lbtn.classList.add('on');
      }
      lbtn.addEventListener('click', e => { e.stopPropagation(); listen(); });
      DZ('search/artist?limit=1&q=burial').then(r => {
        const a = r && r.data && (r.data.find(x => /^burial$/i.test(x.name)) || r.data[0]); if (!a || !on) return;
        return topTrack(a).then(tr => { if (tr && on) { track = tr; const l = lbtn.querySelector('i'); if (l) l.textContent = tr.title; } });
      });
      ctx.on('tap', e => { if (!gl) return; const [x, y] = local(host, e); ripple(x, y, 1.3); buzz(); });
      if (!reduceMotion() && build()) {
        const go = () => {
          if (!on || !window.RaindropFX) return;
          glass.width = W; glass.height = H;
          render(performance.now());
          try {
            fx = new window.RaindropFX({
              canvas: glass, background: cv,
              mist: true, mistColor: [0.035, 0.04, 0.05, 0.92], mistTime: 12, mistBlurStep: 4, backgroundBlurSteps: 3,
              spawnSize: [26, 70], spawnInterval: [0.08, 0.22], spawnLimit: 500, dropletsPerSeconds: 260, dropletSize: [10, 26],
              gravity: 2400, slipRate: 0.5, evaporate: 14,
            });
            fx.start();
          } catch (er) { console.warn('raindrop-fx', er); fx = null; }
        };
        loadScript('vendor/raindrop-fx.js?v=1').then(go, () => {});
      }
      return {
        frame(now) {
          if (!gl) return;
          const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
          const sv = ctx.sv;
          S += dt * (6 + Math.abs(sv) * 260);
          V += (Math.abs(sv) - V) * 0.08;
          dawn += ((Math.max(0, (ctx.prog - 0.5) / 0.45)) - dawn) * 0.03;
          render(now);
          if (fx && !pushing && ++frameN % 3 === 0) { pushing = true; fx.setBackground(cv).then(() => { pushing = false; }, () => { pushing = false; }); }
        },
        stop() { on = false; listenStop(); audio = null; if (actx) { try { actx.close(); } catch (e) {} } if (fx) { try { fx.destroy(); } catch (e) {} } fx = null; killGL(gl); cv = gl = null; },
      };
    },
  };

  /* ── one shared preview player for the cards' Listen buttons ───────────── */
  const PL = { audio: null, btn: null };
  function stopListen() {
    if (PL.audio) PL.audio.pause();
    if (PL.btn) PL.btn.classList.remove('on');
    PL.btn = null;
  }
  function listenBtn(card, btn) {
    if (PL.btn === btn) { stopListen(); return; }
    stopListen(); buzz();
    btn.classList.add('wait');
    artistQ(btn.dataset.q || '').then(topTrack).then(tr => {
      btn.classList.remove('wait');
      if (!tr) { toast(card, 'No preview for this one'); return; }
      if (!PL.audio) { PL.audio = new Audio(); PL.audio.preload = 'auto'; PL.audio.addEventListener('ended', stopListen); }
      PL.audio.src = tr.preview; PL.audio.currentTime = 0; PL.audio.play().catch(() => {});
      PL.btn = btn; btn.classList.add('on');
      const t = btn.querySelector('i'); if (t) t.textContent = tr.title;
    });
  }

  /* ══════════════════════════════════════════════════════════════════════════
     LIFECYCLE. A card is BUILT (markup + module) when it comes within 40% of
     a screen, runs one shared rAF while any part is visible, and is TORN DOWN
     (contexts released, audio stopped) when it leaves — the desktop's
     apply()/stop(). doomscroll.js calls focus/blur as it becomes the card on
     screen.
     ══════════════════════════════════════════════════════════════════════════ */
  const live = new Set();
  let raf = 0, io = null, ioRoot = null;
  function loop(now) {
    raf = 0;
    live.forEach(el => {
      const c = el._pm;
      if (!el.isConnected || !c) { live.delete(el); return; }
      const sc = el.parentElement, h = el.offsetHeight || 1;
      const p = sc ? (el.offsetTop - sc.scrollTop) / h : 0;
      // velocity: sideways drag + the swipe in/out, like the desktop's vel/40
      const raw = c.ctx.dx + (c.lastP == null ? 0 : (p - c.lastP) * h * 0.5);
      c.ctx.dx = 0; c.lastP = p;
      c.vel += (raw - c.vel) * 0.18;
      c.ctx.sv = clamp(c.vel / 40, -1, 1);
      c.ctx.p = p;
      const bar = c.bar; if (bar) bar.style.transform = `scaleX(${c.ctx.prog.toFixed(3)})`;
      el.style.setProperty('--sp', c.ctx.prog.toFixed(4)); el.style.setProperty('--sv', c.ctx.sv.toFixed(3));   // the desktop's scroll vars, for the CSS
      try { c.mod.frame(now, p); } catch (e) { console.warn('[promo]', el.dataset.promo, e); live.delete(el); }
    });
    if (live.size) raf = requestAnimationFrame(loop);
  }
  function mount(el) {
    if (el._pm) return;
    const def = P[el.dataset.promo];
    if (!def) return;
    el.innerHTML = def.html();
    const handlers = {};
    const ctx = {
      prog: 0, sv: 0, dx: 0, p: 0, alive: true, scrub: true,
      on(type, fn) { (handlers[type] = handlers[type] || []).push(fn); },
      emit(type, ...a) { (handlers[type] || []).forEach(fn => { try { fn(...a); } catch (e) { console.warn('[promo]', e); } }); },
    };
    inputFor(el, ctx);
    let mod;
    try { mod = def.mount(el, ctx) || { frame() {}, stop() {} }; } catch (e) { console.warn('[promo] mount', el.dataset.promo, e); mod = { frame() {}, stop() {} }; }
    el._pm = { ctx, mod, vel: 0, lastP: null, bar: el.querySelector('.pm-prog i') };
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('mk-in')));
  }
  function unmount(el) {
    const c = el._pm; if (!c) return;
    c.ctx.alive = false;
    try { c.mod.stop(); } catch (e) {}
    if (PL.btn && el.contains(PL.btn)) stopListen();
    el._pm = null; live.delete(el);
    el.classList.remove('mk-in', 'nj-light', 'nj-unlocked');
    el.innerHTML = '';
  }
  // one delegated click for every card: pre-save + listen
  document.addEventListener('click', e => {
    const b = e.target.closest('.ds-promo [data-pm]'); if (!b) return;
    const card = b.closest('.ds-promo'), def = P[card.dataset.promo];
    e.stopPropagation();
    if (b.dataset.pm === 'presave') { buzz(); toast(card, `Mockup — a made-up release for ${def.who}`); }
    if (b.dataset.pm === 'listen') listenBtn(card, b);
  }, true);
  function observe(el, scroller) {
    if (!io || ioRoot !== scroller) {
      if (io) io.disconnect();
      ioRoot = scroller;
      io = new IntersectionObserver(entries => entries.forEach(en => {
        const el = en.target;
        if (en.isIntersecting) { mount(el); live.add(el); if (!raf) raf = requestAnimationFrame(loop); }
        else unmount(el);
      }), { root: scroller, rootMargin: '40% 0px' });
    }
    io.observe(el);
  }
  const html = id => `<section class="ds-promo pm-${id}" data-promo="${id}"></section>`;
  function focus(el) { el.classList.add('pm-focus'); }
  function blur() { stopListen(); document.querySelectorAll('.ds-promo.pm-focus').forEach(x => x.classList.remove('pm-focus')); }

  window.SDPromo = { ids: IDS, pick, html, observe, focus, blur };
})();
