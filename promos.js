/* ════════════════════════════════════════════════════════════════════════════
   ARTIST PROMOS IN SWIPE (csharpdeveloper, 12-10 → 12-11).
   History: two rounds of porting the website's 5 themes were parked
   (promos-old/); then Eric restarted from one card — the Aerosmith logo on
   beige — "so I can dial it in", with the CD opening into it as a circle.

   NOW: the circle opens onto THE POSTER, and the poster is CLOTH.
   · one sheet of aged paper (aero-paper.jpg) with the ink logo, the stencil
     titles and the TOUR DATES printed in, drawn ONCE into a canvas
     (poster()) and cached;
   · the circle's face (doomscroll.js veil) is that same canvas, so when the
     circle lands and the card takes over, nothing jumps;
   · the card is the WEBSITE'S CLOTH SIM (12-11 round 7, Eric: "the cloth
     isnt dropping … i really like the sim we have on the website"): paper
     pasted to the wall, gravity, flaps that sag, pieces that drop. A TAP
     tears a ragged hole and its piece FALLS; the hole's edge is crisp (a
     mask in the poster's UV space trims duplicated triangles on each side
     of the ragged line — see CLOTH). No drag-rip, no hold (hold is kept for
     later).
   · the hint is an animated press icon (DOM, .ae-hint), gone after the
     first tap; no words;
   · UNDER the cloth: the promo art — Aerosmith photo (Deezer), titles and a
     PRE-SAVE button. Taps go through wherever there's a hole.
   · preloaded: the cloth is built while the promo is still 2 screens away
     (IntersectionObserver) and freed 2 screens behind; it only SIMULATES
     while the card is the one on screen (.is-on), and goes back to flat when
     it leaves, so the circle's picture always matches it on the way in.

   12-11: FOUR PROMOS in a shuffled bag (MODS at the end): AEROSMITH (this
   poster), BURIAL (the website's night-bus window, rain fixed for phones),
   ILLENIUM (a clean page; ENTER EXPERIENCE = the phone as the opening of a
   tiny room with a clay DJ under a chandelier, promo-room.js), FOO FIGHTERS (the same burning paper,
   slower, over the band photo). Each is { html, face(W,H), mount(pr, m) }: face = the painted canvas
   the circle opens onto (none for Burial); mount builds it 2 screens ahead and
   pushes its teardown onto m.stops; whileOn() runs a loop only while the card
   is the one on screen.

   doomscroll.js owns WHERE they go (every 4th card, sd-doom-promos switch on
   the Genres page), the circle (promoVeil) and the audio/CD hand-off.
   window.SDPromo = { ids, pick(), html(id), observe(el, scroller), face(el, faceEl), focus(el), blur() }
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const buzz = ms => { try { if (typeof sdHaptic === 'function') sdHaptic(ms || 8); } catch (e) {} };
  function rand(seed) {   // SD.rand from the website: seeded mulberry32
    let h = 1779033703 ^ String(seed).length;
    for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const IMGS = {};
  const IMG = src => IMGS[src] || (IMGS[src] = new Promise(res => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i)); i.onerror = () => res(null); i.src = src; }));
  const killGL = gl => { try { const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {} };
  const DZ = path => (typeof dz === 'function' ? dz(path) : Promise.resolve(null)).catch(() => null);
  let ARTIST = null;
  const artist = () => ARTIST || (ARTIST = DZ('search/artist?limit=1&q=aerosmith').then(r => r && r.data && r.data[0]));
  const DPR = () => Math.min(2, devicePixelRatio || 1);
  // preload everything the poster needs as soon as the app starts
  ['images/mk/aero-paper.jpg', 'images/mk/aero-logo-ink.png', 'images/mk/aero-logo.png'].forEach(IMG);
  const fontsP = () => (document.fonts && document.fonts.load)
    ? Promise.all([document.fonts.load('40px "Saira Stencil One"'), document.fonts.load('700 12px "DM Sans"')]).catch(() => {})
    : Promise.resolve();
  const STENCIL = '"Saira Stencil One", "DM Sans", sans-serif';

  /* ── THE POSTER, painted once per screen size (texture + circle face) ── */
  const POSTERS = {};
  function poster(W, H) {
    const key = W + 'x' + H;
    return POSTERS[key] || (POSTERS[key] = (async () => {
      const [paper, logo] = await Promise.all([IMG('images/mk/aero-paper.jpg'), IMG('images/mk/aero-logo-ink.png'), fontsP()]);
      const c = document.createElement('canvas'), dpr = DPR();
      c.className = 'ae-snap';
      c.width = Math.min(2048, Math.round(W * dpr)); c.height = Math.min(4096, Math.round(H * dpr));
      const g = c.getContext('2d'); g.scale(c.width / W, c.height / H);
      const T = 640;
      if (paper) for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) g.drawImage(paper, x, y, T, T);
      else { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, W, H); }
      g.globalCompositeOperation = 'multiply'; c._hintY = printPhone(g, W, H, logo); g.globalCompositeOperation = 'source-over';
      return c;
    })());
  }
  /* the print (12-11: + the tour dates; no instruction words — the press icon
     is DOM). Laid out on an 844-tall design frame and scaled down to fit
     shorter phones. Returns the y of the band left for the press icon. */
  const TOUR = [
    ['10.31', 'BOSTON, MA', 'SOLD OUT'], ['11.03', 'NEW YORK, NY', 'SOLD OUT'], ['11.06', 'PHILADELPHIA, PA', 'TICKETS'],
    ['11.09', 'CHICAGO, IL', 'TICKETS'], ['11.12', 'DETROIT, MI', 'TICKETS'], ['11.15', 'TORONTO, ON', 'TICKETS'],
    ['11.19', 'DENVER, CO', 'TICKETS'], ['11.22', 'LOS ANGELES, CA', 'TICKETS'],
  ];
  function printPhone(g, W, H, logo) {
    const k = Math.min(1, (H - 110) / 734);
    const sp = v => { try { g.letterSpacing = v; } catch (e) {} };
    g.save(); g.translate(W / 2, 0); g.scale(k, k);
    const ink = '#1a120d', rust = '#8a3a16';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    sp('2px'); g.fillStyle = 'rgba(26,18,13,.45)'; g.font = '700 9.5px "DM Sans", sans-serif'; g.fillText('MOCKUP · FICTIONAL RELEASE', 0, 84);
    const lw = Math.min(W / k * 0.66, 280), y0 = 98;
    if (logo) g.drawImage(logo, -lw / 2, y0, lw, lw * logo.height / logo.width);
    const y1 = y0 + lw * 279 / 647 + 46;
    sp('0px'); g.fillStyle = ink;
    g.font = `400 54px ${STENCIL}`; g.fillText('NIGHT TRAIN', 0, y1);
    g.font = `400 26px ${STENCIL}`; g.fillText('TO BOSTON', 0, y1 + 36);
    sp('2px'); g.fillStyle = rust; g.font = '700 12px "DM Sans", sans-serif'; g.fillText('THE LIVE ALBUM  ·  10.31.27', 0, y1 + 62);
    const hintY = y1 + 112;                       // the press icon's band
    let y = y1 + 172;
    sp('1px'); g.fillStyle = ink; g.font = `400 21px ${STENCIL}`; g.fillText("THE NIGHT TRAIN TOUR '27", 0, y);
    g.fillRect(-150, y + 12, 300, 2);
    y += 44;
    const rowH = Math.max(22, Math.min(31, (734 - y) / TOUR.length));
    TOUR.forEach(([d, city, tag]) => {
      g.textAlign = 'left'; sp('0px'); g.fillStyle = ink; g.font = `400 19px ${STENCIL}`; g.fillText(d, -150, y);
      sp('1.5px'); g.font = '700 12.5px "DM Sans", sans-serif'; g.fillText(city, -92, y - 1);
      const cw = g.measureText(city).width;
      g.textAlign = 'right'; g.fillStyle = tag === 'SOLD OUT' ? rust : ink; g.font = '700 10.5px "DM Sans", sans-serif'; g.fillText(tag, 150, y - 1);
      const tw = g.measureText(tag).width;
      g.fillStyle = 'rgba(26,18,13,.4)';
      for (let x = -92 + cw + 8; x < 150 - tw - 8; x += 5) g.fillRect(x, y - 4, 1.6, 1.6);   // dotted leader
      y += rowH;
    });
    g.restore(); sp('0px'); g.textAlign = 'center';
    return hintY * k;
  }

  /* ── THE CLOTH (12-11 round 7) ─────────────────────────────────────────────
     Eric: "the cloth isnt dropping … i really like the sim we have on the
     website". So this is the WEBSITE'S sim again (themes.js CLOTH): a 2D
     verlet sheet PASTED to the wall (every point glued until something
     peels it), pinned round its edge, gravity, links that SNAP past 1.6×,
     a peel that spreads to anything being pulled on, flaps that sag and
     pieces that drop away; the lifted paper darkens; a soft shadow under it.
     It sleeps when nothing moves, which is why it's light.
     What's new is the TAP (no drag-rip, no hold): a tap tears a ragged HOLE
     and the piece that comes out FALLS. To keep the hole's edge crisp at any
     mesh size, the cut doesn't follow the grid: every triangle the ragged
     ring crosses is DUPLICATED — one copy stays with the paper, one goes with
     the falling piece, each with its own copies of the points across the line
     — and a MASK texture in the poster's own UV space trims each copy to its
     side of the ragged line (paper outside, piece inside), with a fibre rim.
     Round the hole the paper peels loose and a couple of short tears run out
     from it, so flaps hang and swing. */
  function CLOTH(host, cv, tex, onTap) {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = DPR();
    if (!W || !H) return null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) { const g = cv.getContext('2d'); if (g) g.drawImage(tex, 0, 0, cv.width, cv.height); return { stop() {} }; }   // no WebGL: a plain poster
    const VS = 'attribute vec2 p;attribute vec2 uv;attribute float s;attribute float e;attribute float sd;uniform vec2 res;uniform vec2 off;varying vec2 v;varying float sh;varying float ed;varying float side;void main(){vec2 q=(p+off)/res*2.0-1.0;gl_Position=vec4(q.x,-q.y,0,1);v=uv;sh=s;ed=e;side=sd;}';
    const FS = [
      'precision mediump float;uniform sampler2D t;uniform sampler2D mk;uniform float shadow;varying vec2 v;varying float sh;varying float ed;varying float side;',
      'void main(){',
      '  float m=texture2D(mk,v).r;',
      '  float hole=smoothstep(0.62,0.8,m);',                 // 1 inside a hole's ragged line
      '  float a=side>0.5?hole:1.0-hole;',                    // paper keeps the outside, a falling piece the inside
      '  if(a<0.004)discard;',
      '  if(shadow>0.5){gl_FragColor=vec4(0.0,0.0,0.0,0.32*a);return;}',
      '  vec3 c=texture2D(t,v).rgb;',
      '  float fib=side>0.5?1.0-smoothstep(0.8,0.95,m):smoothstep(0.1,0.42,m);',   // torn fibres along the line, both sides
      '  c=mix(c,vec3(0.97,0.945,0.88),max(fib,ed)*0.5);',
      '  gl_FragColor=vec4(c*sh*a,a);',
      '}'].join('');
    const shd = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, shd(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shd(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = {}; ['p', 'uv', 's', 'e', 'sd'].forEach(k => loc[k] = gl.getAttribLocation(pr, k)); ['res', 'off', 'shadow', 't', 'mk'].forEach(k => loc[k] = gl.getUniformLocation(pr, k));
    const buf = {}; ['p', 'uv', 's', 'e', 'sd', 'i'].forEach(k => buf[k] = gl.createBuffer());
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, cv.width, cv.height);
    const texParams = () => {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    const tx = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex); texParams();
    const MS = 1.6, mc = document.createElement('canvas'); mc.width = Math.round(W * MS); mc.height = Math.round(H * MS);
    const mg = mc.getContext('2d');
    const mx = gl.createTexture();
    const uploadMask = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mc); };
    mg.fillStyle = '#000'; mg.fillRect(0, 0, mc.width, mc.height);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mx); texParams(); uploadMask();
    gl.uniform1i(loc.t, 0); gl.uniform1i(loc.mk, 1);

    // ── the mesh (website: right + down links; 10px here, it was 18 on desktop) ──
    const SP = 7, TEAR = 1.6, PEEL = 1.16, GRAV = 0.62;   // 12-11 round 9 (Eric: on desktop a few cuts and it falls under its own weight; on the phone it barely falls): heavier (gravity 0.32 → 0.62), peel 1.25 → 1.16, and the sim now keeps real time on slow phones (substeps)
      // 12-11 round 8: 7px mesh (was 10)   // the website used 1.03; on a phone-tall sheet under gravity that peeled the WHOLE poster (tested: 1 tap at 1.03, 4 taps at 1.1–1.15); 1.25 keeps every peel round its tear
    const C = Math.ceil(W / SP) + 1, Rw = Math.ceil(H / SP) + 1, n0 = C * Rw;
    const VCAP = Math.min(65000, n0 + 12000);
    const P = new Float32Array(VCAP * 2), PP = new Float32Array(VCAP * 2), REST = new Float32Array(VCAP * 2), UV = new Float32Array(VCAP * 2);
    const S = new Float32Array(VCAP).fill(1), E = new Float32Array(VCAP), SD = new Float32Array(VCAP), pin = new Uint8Array(VCAP), glue = new Uint8Array(VCAP);
    let nv = 0;
    function addV(x, y, u, v, side, gl0, px, py) {
      if (nv >= VCAP) return -1;
      const k = nv++;
      P[k * 2] = px != null ? px : x; P[k * 2 + 1] = py != null ? py : y; PP[k * 2] = P[k * 2]; PP[k * 2 + 1] = P[k * 2 + 1];
      REST[k * 2] = x; REST[k * 2 + 1] = y; UV[k * 2] = u; UV[k * 2 + 1] = v; SD[k] = side; glue[k] = gl0; pin[k] = 0; E[k] = 0; S[k] = 1;
      return k;
    }
    const idx = (i, j) => j * C + i;
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      const x = Math.min(W, i * SP), y = Math.min(H, j * SP), k = addV(x, y, x / W, y / H, 0, 1);
      pin[k] = (i === 0 || j === 0 || i === C - 1 || j === Rw - 1) ? 1 : 0;   // pasted all round the edge
    }
    // links (typed, with spare room for the ones a tear adds) + a lookup by pair
    const LCAP = n0 * 2 + 40000;
    const LA = new Int32Array(LCAP), LB = new Int32Array(LCAP), LR = new Float32Array(LCAP), OK = new Uint8Array(LCAP);
    let nL = 0;
    const LMAP = new Map();
    const lkey = (a, b) => a < b ? a * 70000 + b : b * 70000 + a;
    function link(a, b) {
      const key = lkey(a, b); let m = LMAP.get(key);
      if (m != null) return m;
      if (nL >= LCAP) return -1;
      m = nL++; LA[m] = a; LB[m] = b; OK[m] = 1;
      LR[m] = Math.hypot(REST[b * 2] - REST[a * 2], REST[b * 2 + 1] - REST[a * 2 + 1]);
      LMAP.set(key, m); return m;
    }
    // triangles: 3 points + the 2 links that hold them (the website's rule: a triangle shows while both live)
    const TCAP = n0 * 2 + 40000;
    const T = new Int32Array(TCAP * 3), TL = new Int32Array(TCAP * 2), TOK = new Uint8Array(TCAP);
    let nT = 0;
    function tri(a, b, c, l0, l1) { if (nT >= TCAP) return; const t = nT++; T[t * 3] = a; T[t * 3 + 1] = b; T[t * 3 + 2] = c; TL[t * 2] = l0; TL[t * 2 + 1] = l1; TOK[t] = 1; }
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) { if (i < C - 1) link(idx(i, j), idx(i + 1, j)); if (j < Rw - 1) link(idx(i, j), idx(i, j + 1)); }
    for (let j = 0; j < Rw - 1; j++) for (let i = 0; i < C - 1; i++) {
      const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
      tri(a, b, c, link(a, b), link(a, c)); tri(b, d, c, link(b, d), link(c, d));
    }
    let nIdx = 0, dirty = true;
    function indices() {
      const I = [], Ip = [];   // paper first, falling pieces drawn over it
      for (let t = 0; t < nT; t++) {
        if (!TOK[t] || !OK[TL[t * 2]] || !OK[TL[t * 2 + 1]]) continue;
        const a = T[t * 3];
        (SD[a] > 0.5 ? Ip : I).push(a, T[t * 3 + 1], T[t * 3 + 2]);
      }
      const all = new Uint16Array(I.length + Ip.length); all.set(I); all.set(Ip, I.length);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.DYNAMIC_DRAW); nIdx = all.length; dirty = false;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.uv); gl.bufferData(gl.ARRAY_BUFFER, UV.subarray(0, nv * 2), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.sd); gl.bufferData(gl.ARRAY_BUFFER, SD.subarray(0, nv), gl.STATIC_DRAW);
    }
    function sim() {   // the website's step, verbatim in spirit
      let energy = 0;
      for (let k = 0; k < nv; k++) {
        if (pin[k] || glue[k]) continue;
        const x = P[k * 2], y = P[k * 2 + 1], vx = (x - PP[k * 2]) * 0.97, vy = (y - PP[k * 2 + 1]) * 0.97;
        PP[k * 2] = x; PP[k * 2 + 1] = y;
        if (y > H + 400) continue;                                    // long gone: stop working on it
        P[k * 2] = x + vx; P[k * 2 + 1] = y + vy + GRAV;               // gravity
        energy += vx * vx + vy * vy;
      }
      for (let it = 0; it < 4; it++) {
        for (let m = 0; m < nL; m++) {
          if (!OK[m]) continue;
          const a = LA[m], b = LB[m];
          if ((pin[a] || glue[a]) && (pin[b] || glue[b])) continue;    // both ends stuck to the wall: nothing to do (most of the sheet — this is what keeps it cheap)
          const dx = P[b * 2] - P[a * 2], dy = P[b * 2 + 1] - P[a * 2 + 1], d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
          if (d > LR[m] * TEAR) { OK[m] = 0; dirty = true; glue[a] = glue[b] = 0; E[a] = E[b] = 1; continue; }   // SNAP — both ends come loose
          if (d > LR[m] * PEEL) { glue[a] = glue[b] = 0; }                                                // the peel spreads
          const pa = pin[a] || glue[a], pb = pin[b] || glue[b];
          const f = (d - LR[m]) / d, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          P[a * 2] += dx * f * wa; P[a * 2 + 1] += dy * f * wa; P[b * 2] -= dx * f * wb; P[b * 2 + 1] -= dy * f * wb;
        }
      }
      return energy;
    }
    function draw() {
      if (dirty) indices();
      for (let k = 0; k < nv; k++) { const d = Math.hypot(P[k * 2] - REST[k * 2], P[k * 2 + 1] - REST[k * 2 + 1]); S[k] = 1 - Math.min(0.38, d / 260); }   // lifted paper darkens
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, W, H);
      const at = (k, b, arr, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[b]); if (arr) gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc[k]); gl.vertexAttribPointer(loc[k], size, gl.FLOAT, false, 0, 0); };
      at('p', 'p', P.subarray(0, nv * 2), 2); at('uv', 'uv', null, 2); at('s', 's', S.subarray(0, nv), 1); at('e', 'e', E.subarray(0, nv), 1); at('sd', 'sd', null, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.i);
      gl.uniform1f(loc.shadow, 1); gl.uniform2f(loc.off, 3, 6); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);   // the shadow it casts
      gl.uniform1f(loc.shadow, 0); gl.uniform2f(loc.off, 0, 0); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    }
    let raf = 0, alive = true, idle = 0, last = 0;
    const frame = () => { if (!raf && alive) raf = requestAnimationFrame(step); };
    function step(now) {   // a 30fps phone runs two sim steps a frame, so the paper falls as fast as on a 60Hz desktop
      raf = 0; if (!alive) return;
      const n = last ? Math.max(1, Math.min(3, Math.round((now - last) / 16.7))) : 1; last = now;
      let e = 0; for (let i = 0; i < n; i++) e = sim();
      draw(); idle = e < 0.02 ? idle + 1 : 0;
      if (idle < 30) frame(); else last = 0;   // sleeps once everything's still
    }

    // ── TAP = A HOLE, and the piece falls ──
    /* 12-11 round 8 (Eric: "the holes are a bit cheesy"): not a wobbly circle
       with spikes any more but a TORN shape — 7–11 corners round an off-axis
       ellipse, joined by straight-ish runs with a fine zigzag every ~3px (how
       paper actually gives), a thin fibre edge, and a crack or two running out
       from a corner. */
    const R = rand('hole');
    const holes = [];
    function tearShape(x, y) {
      const base = 24 + R() * 20, asp = 1.2 + R() * 0.6, rot = R() * Math.PI, nC = 7 + Math.floor(R() * 5);
      const gaps = Array.from({ length: nC }, () => 0.45 + R()), sum = gaps.reduce((a, b) => a + b, 0), a0 = R() * 6.283;
      let t = 0;
      const corners = gaps.map(g => {
        const a = a0 + t; t += g / sum * Math.PI * 2;
        const r = base * (0.7 + R() * 0.55), ex = Math.cos(a) * r * asp, ey = Math.sin(a) * r;
        return [x + ex * Math.cos(rot) - ey * Math.sin(rot), y + ex * Math.sin(rot) + ey * Math.cos(rot)];
      });
      const poly = [];
      corners.forEach((A, i) => {
        const B = corners[(i + 1) % nC], len = Math.hypot(B[0] - A[0], B[1] - A[1]), steps = Math.max(2, Math.ceil(len / 3));
        const nx = -(B[1] - A[1]) / (len || 1), ny = (B[0] - A[0]) / (len || 1);
        for (let s = 0; s < steps; s++) {
          const f = s / steps, j = s ? (R() - 0.5) * 1.4 + (s % 2 ? 0.45 : -0.45) * R() : 0;
          poly.push([A[0] + (B[0] - A[0]) * f + nx * j, A[1] + (B[1] - A[1]) * f + ny * j]);
        }
      });
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      poly.forEach(([px, py]) => { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); });
      return { x, y, poly, corners, box: [x0, y0, x1, y1] };
    }
    function inPoly(h, x, y) {
      const b = h.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false;
      const p = h.poly; let c = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      }
      return c;
    }
    const edgeDist = (h, x, y) => { let d = 1e9; for (const q of h.poly) d = Math.min(d, Math.hypot(q[0] - x, q[1] - y)); return d; };
    function drawMask() {
      mg.fillStyle = '#000'; mg.fillRect(0, 0, mc.width, mc.height);
      const path = h => { mg.beginPath(); h.poly.forEach(([x, y], i) => i ? mg.lineTo(x * MS, y * MS) : mg.moveTo(x * MS, y * MS)); mg.closePath(); };
      mg.lineJoin = 'miter'; mg.strokeStyle = '#5c5c5c'; mg.lineWidth = 2.2 * MS;
      holes.forEach(h => { path(h); mg.stroke(); });                // the thin fibre edge
      mg.fillStyle = '#fff'; holes.forEach(h => { path(h); mg.fill(); });
      uploadMask();
    }
    // the website's rip, for the short tears that run out from a hole (paper side only)
    const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
    function rip(a, b) {
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); let p = a;
      for (let s2 = 1; s2 <= steps; s2++) {
        const t = s2 / steps, q = [a[0] + (b[0] - a[0]) * t + (R() - 0.5) * 4, a[1] + (b[1] - a[1]) * t + (R() - 0.5) * 4];
        const x0 = Math.min(p[0], q[0]) - SP, x1 = Math.max(p[0], q[0]) + SP, y0 = Math.min(p[1], q[1]) - SP, y1 = Math.max(p[1], q[1]) + SP;
        for (let m = 0; m < nL; m++) {
          if (!OK[m]) continue;
          const u = LA[m], v = LB[m]; if (SD[u] > 0.5 || SD[v] > 0.5) continue;
          const ux = P[u * 2], uy = P[u * 2 + 1], vx = P[v * 2], vy = P[v * 2 + 1];
          if (Math.max(ux, vx) < x0 || Math.min(ux, vx) > x1 || Math.max(uy, vy) < y0 || Math.min(uy, vy) > y1) continue;
          if (cross(p[0], p[1], q[0], q[1], ux, uy, vx, vy)) { OK[m] = 0; dirty = true; E[u] = E[v] = 1; }
        }
        for (let k = 0; k < nv; k++) { if (pin[k] || !glue[k] || SD[k] > 0.5) continue; const dx = P[k * 2] - q[0], dy = P[k * 2 + 1] - q[1]; if (dx * dx + dy * dy < 22 * 22) { glue[k] = 0; PP[k * 2] -= (R() - 0.5) * 1.2; PP[k * 2 + 1] -= 0.3 + R() * 0.6; } }
        p = q;
      }
    }
    function addHole(x, y) {
      const h = tearShape(x, y);
      const reach = Math.max(h.box[2] - x, x - h.box[0], h.box[3] - y, y - h.box[1]) + 40;
      // which paper points are inside the ragged line (by where they sit on the poster)
      const ins = new Uint8Array(nv);
      let any = false;
      for (let k = 0; k < nv; k++) {
        if (SD[k] > 0.5) continue;
        const rx = REST[k * 2], ry = REST[k * 2 + 1];
        if (Math.abs(rx - x) > reach || Math.abs(ry - y) > reach) continue;
        if (inPoly(h, rx, ry)) { ins[k] = 1; any = true; }
      }
      if (!any) return false;
      holes.push(h);
      const dupP = new Map(), dupQ = new Map();   // inside point → its copy that stays with the paper; outside point → its copy that goes with the piece
      const copy = (k, side, gl0) => addV(REST[k * 2], REST[k * 2 + 1], UV[k * 2], UV[k * 2 + 1], side, gl0, P[k * 2], P[k * 2 + 1]);
      const dP = k => { let c = dupP.get(k); if (c == null) { c = copy(k, 0, glue[k]); dupP.set(k, c); } return c; };
      const dQ = k => { let c = dupQ.get(k); if (c == null) { c = copy(k, 1, 0); dupQ.set(k, c); } return c; };
      const nT0 = nT;
      for (let t = 0; t < nT0; t++) {
        if (!TOK[t]) continue;
        const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
        if (SD[a] > 0.5) continue;                                  // already a fallen piece
        const cnt = ins[a] + ins[b] + ins[c];
        if (!cnt || cnt === 3) continue;                            // wholly outside: stays; wholly inside: goes with the piece (its points turn below)
        // straddles the line: the paper keeps a copy (inside points swapped for paper copies) …
        const pa = ins[a] ? dP(a) : a, pb = ins[b] ? dP(b) : b, pc = ins[c] ? dP(c) : c;
        // … and the piece takes a copy (outside points swapped for piece copies)
        const qa = ins[a] ? a : dQ(a), qb = ins[b] ? b : dQ(b), qc = ins[c] ? c : dQ(c);
        if (pa < 0 || pb < 0 || pc < 0 || qa < 0 || qb < 0 || qc < 0) continue;
        TOK[t] = 0;
        tri(pa, pb, pc, link(pa, pb), link(pa, pc));
        tri(qa, qb, qc, link(qa, qb), link(qa, qc));
        if (b !== c) { link(pb, pc); link(qb, qc); }                 // the diagonal too, so each copy keeps its shape
      }
      // the piece: its points come loose and turn over to the piece side
      for (let k = 0; k < ins.length; k++) if (ins[k]) { SD[k] = 1; glue[k] = 0; pin[k] = 0; }
      dupQ.forEach(k => { SD[k] = 1; glue[k] = 0; });
      // cut every original link across the line
      for (let m = 0; m < nL; m++) { if (!OK[m]) continue; const a = LA[m], b = LB[m]; if (SD[a] !== SD[b]) OK[m] = 0; }
      // the fall: a nudge down and a slight turn, so it peels off rather than dropping straight
      const spin = (R() - 0.5) * 0.02;
      for (let k = 0; k < nv; k++) {
        if (SD[k] < 0.5 || glue[k]) continue;
        const dx = REST[k * 2] - x, dy = REST[k * 2 + 1] - y;
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        PP[k * 2] = P[k * 2] + dy * spin - (R() - 0.5) * 0.3;
        PP[k * 2 + 1] = P[k * 2 + 1] - dx * spin - 0.6;
      }
      // round the hole the paper peels loose (a band of it hangs off the glued paper beyond) …
      for (let k = 0; k < nv; k++) {
        if (SD[k] > 0.5 || pin[k]) continue;
        const rx = REST[k * 2], ry = REST[k * 2 + 1];
        if (Math.abs(rx - x) > reach || Math.abs(ry - y) > reach) continue;
        if (edgeDist(h, rx, ry) < 12 + R() * 10) glue[k] = 0;
      }
      // … and one or two short tears run out from it, so real flaps swing down
      // … and a crack or two run on out of a corner, so real flaps swing down
      const nRip = 1 + (R() < 0.5 ? 1 : 0);
      for (let i = 0; i < nRip; i++) {
        const c = h.corners[Math.floor(R() * h.corners.length)], dx = c[0] - x, dy = c[1] - y, dl = Math.hypot(dx, dy) || 1, len = 12 + R() * 22;
        rip([x + dx * 0.97, y + dy * 0.97], [c[0] + dx / dl * len, c[1] + dy / dl * len]);
      }
      drawMask();
      dirty = true; idle = 0; frame();
      return true;
    }
    const covered = (x, y) => !holes.some(h => inPoly(h, x, y));

    // taps: on release, if the finger didn't move (a scroll never tears)
    const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    let start = null;
    cv.addEventListener('pointerdown', ev => { start = at(ev); start.cx = ev.clientX; start.cy = ev.clientY; });
    cv.addEventListener('pointermove', ev => { if (!start) return; const m = at(ev); if (Math.hypot(m[0] - start[0], m[1] - start[1]) > 7) start = null; });
    const end = ev => {
      const s0 = start; start = null;
      if (!s0 || ev.type !== 'pointerup') return;
      if (!covered(s0[0], s0[1])) { onTap(s0.cx, s0.cy); return; }   // through a hole (PRE-SAVE)
      if (addHole(s0[0], s0[1])) { host.classList.add('pm-tapped'); buzz(10); }
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    frame();
    return { stop() { alive = false; cancelAnimationFrame(raf); killGL(gl); } };
  }

  const BU_VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}';
  const BU_FS = `precision highp float;
uniform vec2 R;uniform float T;uniform float S;uniform float D;uniform float V;uniform sampler2D M;uniform sampler2D WM;uniform vec2 WT;uniform vec4 RP[4];uniform vec4 WK;uniform float Z;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 lights(vec2 p,float blur){
  vec3 c=vec3(0.);
  for(int L=0;L<3;L++){
    float fl=float(L),sc=(110.+fl*80.)*Z;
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
        float rad=(5.+r*13.)*(1.+fl*.55)*(1.+blur*2.6)*Z;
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

  /* ══ SHARED BITS FOR EVERY PROMO (12-11: Aerosmith, Burial, Illenium, Foo Fighters) ══ */
  // run fn(now, dt) every frame ONLY while this card is the one on screen (.is-on); off() once when it leaves
  function whileOn(pr, m, fn, off) {
    let raf = 0, tm = 0, was = false, last = 0;
    const tick = now => {
      raf = 0; if (!m.alive) return;
      const on = pr.classList.contains('is-on') && !document.hidden;
      if (!on) { if (was) { was = false; last = 0; if (off) off(); } tm = setTimeout(() => { if (!raf) raf = requestAnimationFrame(tick); }, 250); return; }
      was = true;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
      fn(now, dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); clearTimeout(tm); };
  }
  // a tap on an element = released without moving (a scroll never counts)
  function onTapOf(el, fn) {
    let s = null;
    el.addEventListener('pointerdown', e => { s = [e.clientX, e.clientY]; });
    el.addEventListener('pointermove', e => { if (s && Math.hypot(e.clientX - s[0], e.clientY - s[1]) > 7) s = null; });
    el.addEventListener('pointerup', e => { const ok = s; s = null; if (ok) fn(e); });
    el.addEventListener('pointercancel', () => { s = null; });
  }
  const localXY = (el, e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function glQuad(cv, fs, opts) {
    const gl = cv.getContext('webgl', Object.assign({ antialias: false, alpha: true, premultipliedAlpha: true }, opts || {}));
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = gl.getUniformLocation(pr, k))) });
    const tex = (unit, src) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      return t;
    };
    return { gl, U, tex, draw() { gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
  }
  // a painted face (2D canvas at device pixels), cached per promo + size: it's the texture AND the circle's face
  const FACES = {};
  function painted(id, W, H, paint) {
    const key = id + W + 'x' + H;
    return FACES[key] || (FACES[key] = (async () => {
      const c = document.createElement('canvas'), dpr = DPR();
      c.className = 'ae-snap';
      c.width = Math.min(2048, Math.round(W * dpr)); c.height = Math.min(4096, Math.round(H * dpr));
      const g = c.getContext('2d'); g.scale(c.width / W, c.height / H);
      c._meta = (await paint(g, W, H)) || {};
      return c;
    })());
  }
  const loadFont = spec => (document.fonts && document.fonts.load) ? document.fonts.load(spec).catch(() => {}) : Promise.resolve();
  // the press icon, shared (a pressing finger + rings, gone after the first tap)
  const HINT = `<div class="pm-hint" aria-hidden="true"><i></i><i></i><svg viewBox="0 0 24 24"><path d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg></div>`;
  const MOCK = '<span class="pm-mock">MOCKUP · FICTIONAL RELEASE</span>';
  const PRESAVE = cls => `<button type="button" class="pm-presave ${cls || ''}">PRE-SAVE</button>`;
  // PRE-SAVE (mock) on every promo
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.pm-presave, .ae-presave'); if (!b) return;
    const on = !b.classList.contains('done');
    b.classList.toggle('done', on); b.textContent = on ? 'PRE-SAVED ✓' : 'PRE-SAVE';
    buzz(on ? 14 : 8);
  });
  const artistPic = q => DZ('search/artist?limit=1&q=' + encodeURIComponent(q)).then(r => r && r.data && r.data[0]);
  const topTrackOf = a => a ? DZ('artist/' + a.id + '/top?limit=10').then(tp => { const tr = ((tp && tp.data) || []).find(x => x.preview); return tr ? { title: tr.title_short || tr.title, preview: tr.preview } : null; }) : Promise.resolve(null);

  /* ══ AEROSMITH · the tearable poster (CLOTH above) ══ */
  const AERO = {
    html: () => `<div class="ae-under">
          <img class="ae-photo" alt="">
          <div class="ae-under-t">
            <img class="ae-under-logo" src="images/mk/aero-logo.png" alt="Aerosmith" draggable="false">
            <span>NIGHT</span><span>TRAIN</span><span class="sm">TO BOSTON</span>
            <em>THE LIVE ALBUM · 10.31.27</em>
            <button type="button" class="ae-presave">PRE-SAVE</button>
          </div>
        </div>
        <canvas class="ae-cloth"></canvas>
        ${HINT}`,
    face: (W, H) => poster(W, H),
    mount(pr, m) {
      const W = pr.clientWidth, H = pr.clientHeight;
      poster(W, H).then(tex => {
        if (!m.alive) return;
        const hint = pr.querySelector('.pm-hint'); if (hint && tex._hintY) hint.style.top = tex._hintY.toFixed(1) + 'px';
        const cloth = CLOTH(pr, pr.querySelector('.ae-cloth'), tex, (x, y) => tapThrough(pr, x, y));
        if (cloth) { m.stops.push(() => cloth.stop()); pr.classList.add('pm-ready'); }
      });
      artist().then(a => {
        if (!a || !m.alive) return;
        const im = pr.querySelector('.ae-photo');
        if (im && !im.src) { im.onload = () => im.classList.add('ok'); im.src = a.picture_xl || a.picture_big; }
      });
    },
  };
  function tapThrough(pr, x, y) {
    const cvs = [...pr.querySelectorAll('canvas')];
    cvs.forEach(c => c.style.pointerEvents = 'none');
    const el = document.elementFromPoint(x, y);
    cvs.forEach(c => c.style.pointerEvents = '');
    const b = el && el.closest('button');
    if (b && pr.contains(b)) b.click();
  }

  /* ══ BURIAL · "SODIUM" (MOCK EP) — the website's night-bus window ══
     Eric 12-11: "for burial the rain scene but lets do our city lights scene …
     the rain looks so bad on mobile, why is it not like our desktop example".
     The view is the website's shader (themes.js BURIAL: sodium / red / white
     street lights at three depths, two lanes of traffic, the hooded passer-by,
     grime, grain, ripples), and the rain + mist on the glass are raindrop-fx
     (SardineFish, MIT) again, as on the desktop.
     WHY IT LOOKED BAD ON THE PHONE: raindrop-fx works in CANVAS pixels and
     the first port sized its canvas in CSS pixels — on a 3× iPhone that's a
     third of the real resolution stretched up, so every drop was mush (a
     desktop screen is ~1 px per CSS px, which is why it looked right there).
     Now the glass is drawn at device pixels (capped at 2×) and every size in
     its options (drops, droplets, gravity) is scaled by the same factor, so a
     drop is the size it is on the desktop and as sharp. The light grid is in
     the same CSS-px terms (uniform Z). Tap the glass: a ripple. */
  const BU_RS = () => Math.min(2, devicePixelRatio || 1);
  const BURIAL = {
    html: () => {
      const tracks = ['sodium', 'halogen', 'underpass hymn', 'nowhere light', 'static', 'antiday'];
      return `<canvas class="bu-view" aria-hidden="true"></canvas>
        <canvas class="bu-glass" aria-hidden="true"></canvas>
        <div class="bu-stack">
          <img class="bu-mark" src="images/mk/burial-mark.png" alt="">
          <span class="bu-word">BURIAL</span>
          <h2 class="bu-title">sodium</h2>
          <span class="bu-sub">EP · <b>01.13.27</b></span>
          <ol class="bu-tracks">${tracks.map((t, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i>${t}</li>`).join('')}</ol>
          <div class="bu-row">${PRESAVE('bu-btn')}<button type="button" class="bu-listen"><span>LISTEN</span><i>…</i></button></div>
          ${MOCK}
        </div>`;
    },
    face: null,   // the circle opens onto the dark; the night comes up once it lands
    mount(pr, m) {
      const view = pr.querySelector('.bu-view'), glass = pr.querySelector('.bu-glass');
      let W = pr.clientWidth, H = pr.clientHeight;
      const BG = 0.6;                                           // the view is soft anyway
      view.width = Math.round(W * BG); view.height = Math.round(H * BG);
      const q = glQuad(view, BU_FS, { alpha: false, preserveDrawingBuffer: true });
      if (!q) return;
      const { gl, U } = q;
      const one = fill => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, 4, 4); return c; };
      q.tex(0, one('#fff')); q.tex(1, one('#000')); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(U.M, 0); gl.uniform1i(U.WM, 1); gl.uniform2f(U.WT, 2, 2);
      gl.uniform1f(U.Z, 0.6 * BG / 0.5);
      gl.viewport(0, 0, view.width, view.height);
      m.stops.push(() => killGL(gl));
      const RIP = new Float32Array(16); let ripI = 0;
      let S = 0, t0 = performance.now(), walk = null, nextWalk = 4 + Math.random() * 4, nextRip = 3;
      const ripple = (x, y, k) => { const o = (ripI++ % 4) * 4; RIP[o] = x * BG; RIP[o + 1] = y * BG; RIP[o + 2] = (performance.now() - t0) / 1000; RIP[o + 3] = k; };
      function render(now) {
        const T = (now - t0) / 1000;
        if (T > nextRip) { ripple(Math.random() * W, H * (.15 + Math.random() * .7), .8 + Math.random() * .5); nextRip = T + 7 + Math.random() * 8; }
        gl.uniform4fv(U.RP, RIP);
        if (!walk && T > nextWalk) { const dirR = Math.random() < .5; walk = { x0: dirR ? -40 : W + 40, x1: dirR ? W + 40 : -40, start: T, dur: 9 + Math.random() * 5 }; nextWalk = T + 16 + Math.random() * 14; }
        if (walk) {
          const k = (T - walk.start) / walk.dur;
          if (k >= 1) { walk = null; gl.uniform4f(U.WK, 0, 0, 0, 0); }
          else { const x = walk.x0 + (walk.x1 - walk.x0) * k; gl.uniform4f(U.WK, x * BG, H * .76 * BG, H * .16 * BG, (T - walk.start) * 5.2); }
        } else gl.uniform4f(U.WK, 0, 0, 0, 0);
        gl.uniform2f(U.R, view.width, view.height); gl.uniform1f(U.T, T); gl.uniform1f(U.S, S); gl.uniform1f(U.D, 0); gl.uniform1f(U.V, 0);
        q.draw();
      }
      render(performance.now());
      // the rain: raindrop-fx at DEVICE pixels, every size scaled to match (see above)
      let fx = null, fxRun = false, pushing = false, frameN = 0;   // the rain only runs while the card is on screen
      const rs = BU_RS();
      const go = () => {
        if (!m.alive || !window.RaindropFX) return;
        glass.width = Math.round(W * rs); glass.height = Math.round(H * rs);
        try {
          fx = new window.RaindropFX({
            canvas: glass, background: view,
            mist: true, mistColor: [0.035, 0.04, 0.05, 0.92], mistTime: 12, mistBlurStep: 4, backgroundBlurSteps: 3,
            spawnSize: [26 * rs, 70 * rs], spawnInterval: [0.08, 0.22], spawnLimit: 500, dropletsPerSeconds: 260, dropletSize: [10 * rs, 26 * rs],
            gravity: 2400 * rs, slipRate: 0.5, evaporate: 14,
          });
          if (pr.classList.contains('is-on')) { fx.start(); fxRun = true; }
          pr.classList.add('bu-rain');
        } catch (er) { console.warn('raindrop-fx', er); fx = null; }
      };
      loadScript('vendor/raindrop-fx.js?v=1').then(go, () => {});
      m.stops.push(() => { if (fx) { try { fx.destroy(); } catch (e) {} fx = null; } });
      // LISTEN: his real preview with generated rain + vinyl crackle under it (the website's)
      let actx = null, audio = null, nodes = [], playing = false, track = null;
      const lbtn = pr.querySelector('.bu-listen');
      const noise = (c, secs, fill) => { const b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fill(i); return b; };
      const listenStop = () => { if (audio) audio.pause(); nodes.forEach(n => { try { n.stop(); } catch (e) {} }); nodes = []; playing = false; lbtn.classList.remove('on'); };
      function listen() {
        if (playing) { listenStop(); return; }
        buzz();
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
      m.stops.push(() => { listenStop(); if (actx) { try { actx.close(); } catch (e) {} } });
      artistPic('burial').then(topTrackOf).then(tr => { if (tr && m.alive) { track = tr; const l = lbtn.querySelector('i'); if (l) l.textContent = tr.title; } });
      onTapOf(glass, e => { const [x, y] = localXY(pr, e); ripple(x, y, 1.3); buzz(); });
      m.stops.push(whileOn(pr, m, (now, dt) => {
        if (fx && !fxRun) { fx.start(); fxRun = true; }
        S += dt * 6;
        render(now);
        if (fx && !pushing && ++frameN % 4 === 0) { pushing = true; fx.setBackground(view).then(() => { pushing = false; }, () => { pushing = false; }); }
      }, () => { listenStop(); if (fx && fxRun) { fx.stop(); fxRun = false; } }));
      pr.classList.add('pm-ready');
    },
  };
  function loadScript(src) {
    loadScript.p = loadScript.p || {};
    return loadScript.p[src] || (loadScript.p[src] = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }));
  }

  /* ══ THE BURNING PAPER (12-11) — Illenium's, now shared with Foo Fighters ══
     A painted sheet covers the card. A tap lights it where you touched: a
     ragged burn front (fbm noise) runs out from there — ahead of it the paper
     browns, at it a band of char with a glowing ember line, behind it
     nothing — and sparks lift off the front. More taps start more fires.
     Underneath: the promo's own content. One fragment shader (the burn) + a
     2D sparks canvas. The speed is per promo: r(age) = A·(1 − e^(−age/τ)) + L·age.
     The first tap also asks for the GYROSCOPE (iOS only lets a page ask from
     inside a tap). */
  const GYRO = { x: 0, y: 0, tx: 0, ty: 0, a: null, b: null, g: null, asked: false, on: false };
  /* askGyro → a promise: 'on' | 'denied' | 'none'. 12-11: no longer a one-shot
     (a refused / failed ask used to block every later one), and the Illenium
     room offers its own button when motion isn't live yet (a fresh tap). */
  let gyroListening = false;
  function askGyro() {
    const listen = () => {
      GYRO.on = true;
      if (gyroListening) return; gyroListening = true;
      addEventListener('deviceorientation', e => {
        if (e.gamma == null) return;
        GYRO.a = e.alpha; GYRO.b = e.beta; GYRO.g = e.gamma;
        GYRO.tx = Math.max(-1, Math.min(1, e.gamma / 28));
        GYRO.ty = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 28));
      });
    };
    if (GYRO.on) return Promise.resolve('on');
    GYRO.asked = true;
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') return D.requestPermission().then(st => { if (st === 'granted') { listen(); return 'on'; } return 'denied'; }).catch(() => 'denied');
      if (D) { listen(); return Promise.resolve('on'); }
    } catch (e) {}
    return Promise.resolve('none');
  }
  window.SDGyro = GYRO; window.SDAskGyro = askGyro;
  /* 12-11 round 2 (Eric: "is there a more realistic fire effect LOL"): real
     FLAMES now, not just a glowing line — tongues licking UP from the burning
     front (the front sampled at several heights below each pixel, broken up by
     turbulence that scrolls upward), coloured by a blackbody ramp (deep red →
     orange → yellow-white at the roots), a soft smoke above them, the paper
     curling brown ahead of it and a glowing char edge. */
  const BURN_FS = `precision highp float;
uniform sampler2D P;uniform vec2 R;uniform float DPR;uniform float T;uniform vec4 IG[6];uniform vec3 BS;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.25*vn(p*2.07+1.7)+.125*vn(p*4.13+3.1)+.0625*vn(p*8.3+5.3);}
float front(vec2 p){
  float d=1e5;
  for(int i=0;i<6;i++){
    vec4 g=IG[i];
    if(g.w>.5){float age=max(0.,T-g.z);float r=BS.x*(1.-exp(-age/BS.y))+age*BS.z;d=min(d,length(p-g.xy)-r);}
  }
  return d+fbm(p*.021)*58.-29.;
}
vec3 fireCol(float t){                                           // blackbody-ish: ember red → orange → yellow → white
  t=clamp(t,0.,1.);
  vec3 c=mix(vec3(.35,.03,0.),vec3(1.,.28,.02),smoothstep(0.,.35,t));
  c=mix(c,vec3(1.,.66,.12),smoothstep(.3,.65,t));
  return mix(c,vec3(1.,.95,.75),smoothstep(.7,1.,t));
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,R.y*DPR-gl_FragCoord.y)/DPR;
  float d=front(px)+(vn(px*.12+vec2(0.,T*1.3))-.5)*6.;
  vec4 base;
  if(d<0.){                                                      // burnt through: a glowing fringe, then nothing
    float g=smoothstep(-9.,0.,d);
    float fl=.7+.6*vn(px*.09+vec2(T*2.,-T*3.));
    vec3 e=mix(vec3(.6,.08,0.),vec3(1.,.5,.1),g)*fl;
    float a=g*g*.85;
    base=vec4(e*a,a);
  } else {
    vec3 col=texture2D(P,px/R).rgb;
    float sc=1.-smoothstep(6.,64.,d);                           // the paper browns ahead of the fire
    col*=mix(vec3(1.),vec3(.58,.38,.2),sc*.85);
    col+=vec3(.16,.07,.02)*sc*sc;                               // (shows on black stock too)
    float ch=1.-smoothstep(1.,12.,d);                            // char
    col=mix(col,vec3(.05,.035,.025),ch);
    float glow=exp(-d/3.)*1.1;                                   // the ember line
    col+=vec3(1.,.42,.08)*glow+vec3(1.,.85,.5)*exp(-d/1.2)*.5;
    base=vec4(col,1.);
  }
  // FLAMES: is the burning front somewhere just below this pixel?
  float tb=T*2.6;
  vec2 wq=vec2(fbm(vec2(px.x*.03,px.y*.02+tb))-.5,0.)*34.;        // sway
  float f=0.,sm=0.;
  for(int k=0;k<6;k++){
    float hh=float(k)*11.;
    float dq=front(px+wq*(hh/55.)+vec2(0.,hh));
    float band=exp(-abs(dq+5.)/9.);                              // the live edge (just inside the burn)
    f=max(f,band*(1.-hh/70.));
  }
  for(int k=0;k<2;k++){                                          // smoke, higher up
    float hh=80.+float(k)*36.;
    float dq=front(px+wq*1.6+vec2(0.,hh));
    sm=max(sm,exp(-abs(dq+5.)/16.)*(1.-float(k)*.35));
  }
  float tu=fbm(vec2(px.x*.045,px.y*.032+tb*1.25));                // turbulence rising
  float tu2=vn(vec2(px.x*.11,px.y*.08+tb*2.));
  float fl=f*(.35+tu*1.15)*(.7+.5*tu2);
  float fa=smoothstep(.22,.75,fl);
  vec3 fc=fireCol(fl*1.15)*1.25;
  float sa=smoothstep(.15,.8,sm*(.3+fbm(vec2(px.x*.02,px.y*.015+T*.6))))*.32*(1.-fa);
  vec4 o=base;
  o=vec4(vec3(.06,.05,.045)*sa,sa)+o*(1.-sa);                    // smoke over
  o=vec4(fc*fa,fa)+o*(1.-fa*.85);                                // flames add light over everything
  o.a=min(1.,o.a);
  gl_FragColor=o;
}`;
  let SPARK = null;
  function sparkSprite() {
    if (SPARK) return SPARK;
    SPARK = document.createElement('canvas'); SPARK.width = SPARK.height = 32;
    const s = SPARK.getContext('2d'), gr = s.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.25, 'rgba(255,170,60,.9)'); gr.addColorStop(1, 'rgba(255,80,10,0)');
    s.fillStyle = gr; s.fillRect(0, 0, 32, 32); return SPARK;
  }
  /* burnPromo(cfg): cfg = { id, paint(g,W,H) → {hintY}, under(), speed: [A, τ, L],
     mount(pr, m, ctl) → per-frame fn(now, dt, lit) for the content under it } */
  function burnPromo(cfg) {
    return {
      html: () => `<div class="bp-under">${cfg.under()}</div>
          <canvas class="bp-burn"></canvas>
          <canvas class="bp-sparks" aria-hidden="true"></canvas>
          ${HINT}`,
      face: (W, H) => painted(cfg.id, W, H, cfg.paint),
      mount(pr, m) {
        const W = pr.clientWidth, H = pr.clientHeight, dpr = DPR();
        const burn = pr.querySelector('.bp-burn'), sparks = pr.querySelector('.bp-sparks');
        sparks.width = Math.round(W * dpr); sparks.height = Math.round(H * dpr);
        const sg = sparks.getContext('2d'); sg.scale(dpr, dpr);
        const spr = sparkSprite();
        let q = null, done = false, lit = false;
        const t0 = performance.now(), IG = new Float32Array(24); let nIg = 0;
        const [A, TAU, L] = cfg.speed;
        const rOf = age => A * (1 - Math.exp(-age / TAU)) + age * L;
        const parts = [];
        const under = cfg.mount ? cfg.mount(pr, m) : null;
        painted(cfg.id, W, H, cfg.paint).then(tex => {
          if (!m.alive) return;
          const hint = pr.querySelector('.pm-hint'); if (hint && tex._meta.hintY) hint.style.top = tex._meta.hintY.toFixed(1) + 'px';
          const bd = Math.min(dpr, 1.25);                         // flames are soft: a lower-res burn keeps old phones smooth
          burn.width = Math.round(W * bd); burn.height = Math.round(H * bd);
          q = glQuad(burn, BURN_FS, { alpha: true, premultipliedAlpha: true });
          if (!q) { const g2 = burn.getContext('2d'); if (g2) g2.drawImage(tex, 0, 0, burn.width, burn.height); return; }
          q.tex(0, tex); q.gl.uniform1i(q.U.P, 0);
          q.gl.viewport(0, 0, burn.width, burn.height);
          q.gl.uniform2f(q.U.R, W, H); q.gl.uniform1f(q.U.DPR, bd); q.gl.uniform3f(q.U.BS, A, TAU, L);
          drawBurn(performance.now());
          m.stops.push(() => killGL(q.gl));
          pr.classList.add('pm-ready');
        });
        function drawBurn(now) {
          if (!q) return;
          q.gl.uniform1f(q.U.T, (now - t0) / 1000); q.gl.uniform4fv(q.U.IG, IG);
          q.gl.clearColor(0, 0, 0, 0); q.gl.clear(q.gl.COLOR_BUFFER_BIT); q.draw();
        }
        const burntAt = (x, y, T, pad) => { for (let i = 0; i < nIg; i++) { const o = i * 4; if (Math.hypot(x - IG[o], y - IG[o + 1]) - rOf(T - IG[o + 2]) < -(pad || 40)) return true; } return false; };
        onTapOf(burn, e => {
          const [x, y] = localXY(pr, e), T = (performance.now() - t0) / 1000;
          if (burntAt(x, y, T)) { tapThrough(pr, e.clientX, e.clientY); return; }
          if (nIg >= 6) return;
          const o = nIg++ * 4; IG[o] = x; IG[o + 1] = y; IG[o + 2] = T; IG[o + 3] = 1;
          lit = true; pr.classList.add('pm-tapped', 'bp-lit'); buzz(12);
        });
        m.stops.push(whileOn(pr, m, (now, dt) => {
          const T = (now - t0) / 1000;
          if (nIg && !done) {
            drawBurn(now);
            for (let i = 0; i < nIg; i++) {
              const o = i * 4, r = rOf(T - IG[o + 2]);
              if (r > 1200) continue;
              for (let k = 0; k < 5; k++) {
                const a = Math.random() * 6.283, x = IG[o] + Math.cos(a) * r, y = IG[o + 1] + Math.sin(a) * r;
                if (x < -10 || x > W + 10 || y < -10 || y > H + 10 || parts.length > 360) continue;
                parts.push({ x, y, vx: (Math.random() - .5) * 30 + Math.cos(a) * 12, vy: -30 - Math.random() * 90, life: 1, dec: .28 + Math.random() * .5, s: 1 + Math.random() * 2.2 });
              }
            }
            const corners = [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]];
            if (corners.every(([cx, cy]) => burntAt(cx, cy, T - 1.4))) { done = true; pr.classList.add('bp-done'); }
          }
          sg.clearRect(0, 0, W, H);
          if (parts.length) {
            sg.globalCompositeOperation = 'lighter';
            for (let i = parts.length - 1; i >= 0; i--) {
              const p = parts[i]; p.life -= dt * p.dec; if (p.life <= 0) { parts.splice(i, 1); continue; }
              p.vx += (Math.random() - .5) * 60 * dt; p.vy -= 20 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
              const s = p.s * (1.6 + p.life * 3); sg.globalAlpha = Math.min(1, p.life * 1.4); sg.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
            }
            sg.globalAlpha = 1;
          }
          if (under) under(now, dt, lit);
        }));
      },
    };
  }
  // embers drifting up for good under a burnt promo, at three depths, shifted by the tilt
  function emberField(cv, W, H) {
    const dpr = DPR(); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const spr = sparkSprite(), amb = [];
    return dt => {
      if (amb.length < 70 && Math.random() < dt * 22) { const z = Math.random(); amb.push({ x: Math.random() * W, y: H + 10, z, vy: -(14 + z * 40), w: Math.random() * 6.28, s: .8 + z * 2.6 }); }
      g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let i = amb.length - 1; i >= 0; i--) {
        const p = amb[i]; p.y += p.vy * dt; p.w += dt * (.6 + p.z); if (p.y < -20) { amb.splice(i, 1); continue; }
        const x = p.x + Math.sin(p.w) * 10, y = p.y;
        const s = p.s * 3.2; g.globalAlpha = .35 + p.z * .5; g.drawImage(spr, x - s, y - s, s * 2, s * 2);
      }
      g.globalAlpha = 1;
    };
  }

  /* ══ ILLENIUM · "SKYFIRE" (MOCK ALBUM) — a clean page, then ENTER EXPERIENCE ══
     Eric 12-11: "for illenium no fire, something a bit more modern and simple
     for the page before the experience". His photo full-bleed under a soft
     dusk wash, the album in Michroma, ENTER EXPERIENCE (a white pill) and a
     quiet pre-save. The experience: promo-room.js — the phone is the opening
     of a tiny room with a DJ in it (see there). */
  const ILLENIUM = {
    html: () => `<img class="il-photo" alt="">
        <div class="il-shade"></div>
        <div class="il-top"><span>ILLENIUM</span><em>NEW ALBUM</em></div>
        <div class="il-stack">
          <h2 class="il-title">SKYFIRE</h2>
          <span class="il-sub">03 · 13 · 27</span>
          <button type="button" class="il-enter"><span>ENTER EXPERIENCE</span><i>→</i></button>
          <button type="button" class="pm-presave il-pre">PRE-SAVE</button>
          ${MOCK}
        </div>`,
    face: null,   // the circle opens onto the dark; the page comes up once it lands
    mount(pr, m) {
      const photo = pr.querySelector('.il-photo');
      artistPic('illenium').then(a => { if (a && m.alive && !photo.src) { photo.onload = () => photo.classList.add('ok'); photo.src = a.picture_xl || a.picture_big; } });
      pr.querySelector('.il-enter').addEventListener('click', e => { e.stopPropagation(); openRoom(pr); });
      pr.classList.add('pm-ready');
    },
  };
  // ENTER EXPERIENCE: the room lives in promo-room.js (three.js from a CDN), loaded on first use
  function openRoom(pr) {
    const asked = askGyro(); buzz(14);                         // still inside the tap
    const root = pr.closest('.ds-root') || document.body;
    const ov = document.createElement('div'); ov.className = 'ilx';
    ov.innerHTML = `<div class="ilx-load"><i></i><span>ENTERING</span></div>
      <button type="button" class="ilx-x" aria-label="Close">✕</button>
      <div class="ilx-cap"><b>ILLENIUM</b><span>SKYFIRE · THE EXPERIENCE</span><em class="ilx-tr"></em></div>
      <div class="ilx-tip">tilt your phone to look inside · drag works too</div>
      <button type="button" class="ilx-motion" hidden>Tap to look around with motion</button>`;
    root.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('on'));
    // the music: his real preview, through an analyser so the room can pulse with it (started inside the tap)
    const audio = new Audio(); audio.crossOrigin = 'anonymous'; audio.loop = true; audio.volume = 0.9;
    let actx = null, an = null;
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
    artistPic('illenium').then(topTrackOf).then(tr => {
      if (!tr || closed) return;
      audio.src = tr.preview; ov.querySelector('.ilx-tr').textContent = '♪ ' + tr.title;
      try { if (actx) { const src = actx.createMediaElementSource(audio); an = actx.createAnalyser(); an.fftSize = 256; src.connect(an); an.connect(actx.destination); } } catch (e) {}
      audio.play().catch(() => {});
    });
    const bins = new Uint8Array(128);
    const level = () => { if (!an) return 0; an.getByteFrequencyData(bins); let s = 0; for (let i = 1; i < 8; i++) s += bins[i]; return s / (7 * 255); };
    let closed = false, room = null;
    const close = () => {
      if (closed) return; closed = true;
      try { audio.pause(); } catch (e) {} try { actx && actx.close(); } catch (e) {}
      if (room) room.dispose();
      ov.classList.remove('on'); setTimeout(() => ov.remove(), 400);
    };
    ov.querySelector('.ilx-x').addEventListener('click', e => { e.stopPropagation(); close(); });
    // MOTION (Eric 12-11: "it's not asking for gyro after entering"): if the ask
    // from ENTER didn't get motion going (iOS refused it, or no readings come),
    // a button in the room asks again from its own tap.
    const mb = ov.querySelector('.ilx-motion');
    const motionLive = () => GYRO.on && GYRO.b != null;
    const offerMotion = () => { if (!closed && !motionLive() && window.DeviceOrientationEvent) mb.hidden = false; };
    asked.then(r => { if (r !== 'on') offerMotion(); else setTimeout(offerMotion, 1500); });
    mb.addEventListener('click', e => {
      e.stopPropagation(); buzz(10);
      askGyro().then(r => {
        if (r === 'on') { mb.hidden = true; setTimeout(offerMotion, 1500); }
        else { mb.textContent = 'Motion is off · allow Motion & Orientation for this site in Settings'; mb.classList.add('off'); }
      });
    });
    import('./promo-room.js?v=5').then(mod => {
      if (closed) return;
      // the LED wall's slideshow: his Deezer photo + album covers (a clip of his footage replaces it if one's in images/mk/illenium.mp4)
      const media = artistPic('illenium').then(a => a ? DZ('artist/' + a.id + '/albums?limit=10').then(r => [a.picture_xl || a.picture_big].concat(((r && r.data) || []).map(x => x.cover_xl || x.cover_big))) : []).then(l => l.filter(Boolean));
      const pre = pr.querySelector('.il-pre');
      room = mod.openRoom(ov, { gyro: GYRO, level, media, onPresave: on => { buzz(on ? 14 : 8); if (pre && pre.classList.contains('done') !== on) pre.click(); } });
      ov.classList.add('ready');
    }).catch(err => { console.warn('room', err); ov.querySelector('.ilx-load span').textContent = 'COULD NOT LOAD THE ROOM'; });
  }

  /* ══ FOO FIGHTERS · "DOWN TO THE WIRE" (MOCK) — a gig flyer that burns, slower ══
     Eric 12-11: "lets do the paper burning effect for the foo fighters … burn
     slower … with the foo fighters photo underneath and actual logo if you can,
     album info small so you can read everything in the center". (The kick drum
     of the round before is gone; git has it.) The logo is images/mk/foo-logo.png
     when Eric drops it in (as he did for Aerosmith); until then the name is set
     in Anton. */
  const FF_DATES = [['05.02', 'SEATTLE'], ['05.05', 'PORTLAND'], ['05.09', 'OAKLAND'], ['05.12', 'LOS ANGELES'], ['05.16', 'PHOENIX'], ['05.19', 'DENVER'], ['05.23', 'CHICAGO'], ['05.27', 'NEW YORK']];
  function paintFoo(g, W, H) {   // 12-11: black stock, white ink (the paper grain kept, faint)
    return Promise.all([IMG('images/mk/aero-paper.jpg'), loadFont('400 40px "Anton"'), loadFont('700 12px "DM Sans"')]).then(([paper]) => {
      const T = 640;
      g.fillStyle = '#0e0d0c'; g.fillRect(0, 0, W, H);
      if (paper) { g.globalAlpha = .07; g.globalCompositeOperation = 'screen'; for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) g.drawImage(paper, x, y, T, T); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      const sp = v => { try { g.letterSpacing = v; } catch (e) {} };
      const big = Math.min(W * .25, 104), y0 = H * .3;
      g.textAlign = 'center';
      sp('2px'); g.fillStyle = 'rgba(245,242,236,.42)'; g.font = '700 9.5px "DM Sans", sans-serif'; g.fillText('MOCKUP · FICTIONAL RELEASE', W / 2, 84);
      sp('0px'); g.fillStyle = '#f5f2ec'; g.font = `400 ${Math.round(big)}px "Anton", "DM Sans", sans-serif`;
      g.fillText('FOO', W / 2, y0); g.fillText('FIGHTERS', W / 2, y0 + big * .98);
      sp('5px'); g.fillStyle = '#f5f2ec'; g.font = '700 13px "DM Sans", sans-serif'; g.fillText('DOWN TO THE WIRE', W / 2, y0 + big * 1.42);
      sp('3px'); g.font = '700 10px "DM Sans", sans-serif'; g.fillStyle = 'rgba(245,242,236,.62)'; g.fillText("WORLD TOUR '27", W / 2, y0 + big * 1.42 + 20);
      sp('0px');
      return { hintY: H * .66 };
    });
  }
  const FOO = burnPromo({
    id: 'foo', paint: paintFoo, speed: [880, 7, 7],               // 12-11: the fire stays longer (τ 3.8 → 7, creep 15 → 7 px/s)
    under: () => `<img class="ff-photo" alt="">
          <canvas class="ff-embers" aria-hidden="true"></canvas>
          <div class="ff-stack">
            <img class="ff-logo" src="images/mk/foo-logo.png" alt="Foo Fighters" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ff-name',textContent:'FOO FIGHTERS'}))">
            <h2 class="ff-title">DOWN TO THE WIRE</h2>
            <span class="ff-sub">THE NEW ALBUM · <b>04.24.27</b></span>
            <ul class="ff-dates">${FF_DATES.map(([d, c]) => `<li><b>${d}</b>${c}</li>`).join('')}</ul>
            ${PRESAVE('ff-btn')}
            ${MOCK}
          </div>`,
    mount(pr, m) {
      const W = pr.clientWidth, H = pr.clientHeight;
      const photo = pr.querySelector('.ff-photo');
      const embers = emberField(pr.querySelector('.ff-embers'), W, H);
      artistPic('foo fighters').then(a => { if (a && m.alive && !photo.src) { photo.onload = () => photo.classList.add('ok'); photo.src = a.picture_xl || a.picture_big; } });
      return (now, dt, lit) => {
        if (!lit) return;
        embers(dt);
      };
    },
  });

  /* ══ THE REGISTRY + lifecycle (mount 2 screens ahead, free 2 behind) ══ */
  const MODS = { aero: AERO, burial: BURIAL, illenium: ILLENIUM, foo: FOO };
  const IDS = Object.keys(MODS);
  const LIVE = new Set();
  function mount(pr) {
    if (pr._pm || !pr.isConnected) return;
    LIVE.forEach(p => { if (!p.isConnected) unmount(p); });
    const mod = MODS[pr.dataset.promo]; if (!mod) return;
    if (!pr.clientWidth || !pr.clientHeight) return;
    const m = pr._pm = { alive: true, stops: [] };
    LIVE.add(pr);
    try { mod.mount(pr, m); } catch (e) { console.warn('promo', pr.dataset.promo, e); }
  }
  function unmount(pr) {
    const m = pr._pm; if (!m) return;
    m.alive = false; m.stops.forEach(f => { try { f(); } catch (e) {} });
    pr._pm = null; LIVE.delete(pr); pr.classList.remove('pm-ready', 'pm-tapped', 'bp-lit', 'bp-done', 'bu-rain');
    pr.querySelectorAll('canvas').forEach(cv => cv.replaceWith(cv.cloneNode(false)));   // a lost GL context can't be reused: fresh canvases for next time
  }
  let IO = null, IOroot = null;
  function observe(pr, sc) {
    if (!sc || !window.IntersectionObserver) { mount(pr); return; }
    if (IOroot !== sc) {
      if (IO) IO.disconnect();
      LIVE.forEach(p => { if (!p.isConnected) unmount(p); });
      IOroot = sc;
      IO = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? mount : unmount)(e.target)), { root: sc, rootMargin: '200% 0px' });
    }
    IO.observe(pr);
  }
  // the circle's face = the promo's own painted face, so the hand-off is invisible (Burial: the dark, no face)
  function face(pr, el) {
    const W = pr.clientWidth, H = pr.clientHeight, mod = MODS[pr.dataset.promo];
    el.innerHTML = '';
    if (!W || !H || !mod || !mod.face) return;
    mod.face(W, H).then(c => { if (el.isConnected) { el.innerHTML = ''; el.appendChild(c); } });
  }
  // a shuffled bag, never the same one twice in a row
  let BAG = [], LAST = null;
  function pick() {
    if (!BAG.length) { BAG = IDS.slice().sort(() => Math.random() - .5); if (BAG[0] === LAST && BAG.length > 1) BAG.push(BAG.shift()); }
    return (LAST = BAG.shift());
  }
  const html = id => `<section class="ds-promo pm-${id}" data-promo="${id}">${MODS[id].html()}</section>`;
  // warm the faces' fonts early so the first paint is right
  ['400 15px "Michroma"', '400 40px "Anton"', '500 40px "Barlow Condensed"'].forEach(loadFont);
  window.SDPromo = {
    ids: IDS, pick, html, observe, face,
    focus(el) { el.classList.add('pm-focus'); },
    blur() { document.querySelectorAll('.ds-promo.pm-focus').forEach(x => x.classList.remove('pm-focus')); },
  };
})();
