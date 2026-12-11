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

   doomscroll.js owns WHERE they go (every 4th card, sd-doom-promos switch on
   the Genres page), the circle (promoVeil) and the audio/CD hand-off.
   window.SDPromo = { ids, pick(), html(id), observe(el, scroller), face(el, faceEl), focus(el), blur() }
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const IDS = ['aero'];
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
    const SP = 7, TEAR = 1.6, PEEL = 1.25;   // 12-11 round 8: 7px mesh (was 10)   // the website used 1.03; on a phone-tall sheet under gravity that peeled the WHOLE poster (tested: 1 tap at 1.03, 4 taps at 1.1–1.15); 1.25 keeps every peel round its tear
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
        P[k * 2] = x + vx; P[k * 2 + 1] = y + vy + 0.32;               // gravity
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
    let raf = 0, alive = true, idle = 0;
    const frame = () => { if (!raf && alive) raf = requestAnimationFrame(step); };
    function step() { raf = 0; if (!alive) return; const e = sim(); draw(); idle = e < 0.02 ? idle + 1 : 0; if (idle < 30) frame(); }   // sleeps once everything's still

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
      if (addHole(s0[0], s0[1])) { host.classList.add('ae-tapped'); buzz(10); }
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    frame();
    return { stop() { alive = false; cancelAnimationFrame(raf); killGL(gl); } };
  }

  /* ── mount / unmount around the screen (preload ahead, free behind) ── */
  const LIVE = new Set();
  function tapThrough(pr, x, y) {
    const cv = pr.querySelector('.ae-cloth'); if (!cv) return;
    cv.style.pointerEvents = 'none';
    const el = document.elementFromPoint(x, y);
    cv.style.pointerEvents = '';
    const b = el && el.closest('button');
    if (b && pr.contains(b)) b.click();
  }
  function mount(pr) {
    if (pr._pm || !pr.isConnected) return;
    LIVE.forEach(p => { if (!p.isConnected) unmount(p); });
    const W = pr.clientWidth, H = pr.clientHeight; if (!W || !H) return;
    const m = pr._pm = { alive: true, cloth: null };
    LIVE.add(pr);
    poster(W, H).then(tex => {
      if (!m.alive || pr._pm !== m) return;
      const hint = pr.querySelector('.ae-hint'); if (hint && tex._hintY) hint.style.top = tex._hintY.toFixed(1) + 'px';
      m.cloth = CLOTH(pr, pr.querySelector('.ae-cloth'), tex, (x, y) => tapThrough(pr, x, y));
      if (m.cloth) pr.classList.add('ae-ready');
    });
    artist().then(a => {
      if (!a || !m.alive) return;
      const im = pr.querySelector('.ae-photo');
      if (im && !im.src) { im.onload = () => im.classList.add('ok'); im.src = a.picture_xl || a.picture_big; }
    });
  }
  function unmount(pr) {
    const m = pr._pm; if (!m) return;
    m.alive = false; if (m.cloth) m.cloth.stop();
    pr._pm = null; LIVE.delete(pr); pr.classList.remove('ae-ready', 'ae-tapped');
    const cv = pr.querySelector('.ae-cloth'); if (cv) cv.replaceWith(cv.cloneNode(false));   // a lost GL context can't be reused: fresh canvas for next time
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
  // the circle's face = the same painted poster (so the hand-off to the cloth is invisible)
  function face(pr, el) {
    const W = pr.clientWidth, H = pr.clientHeight;
    el.innerHTML = '<img class="pm-logo" src="images/mk/aero-logo-ink.png" alt="" draggable="false">';
    if (!W || !H) return;
    poster(W, H).then(c => { if (el.isConnected) { el.innerHTML = ''; el.appendChild(c); } });
  }
  // PRE-SAVE (mock)
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.ae-presave'); if (!b) return;
    const on = !b.classList.contains('done');
    b.classList.toggle('done', on); b.textContent = on ? 'PRE-SAVED ✓' : 'PRE-SAVE';
    buzz(on ? 14 : 8);
  });

  // a pressing finger (Material "touch_app", Apache-2.0) with two rings going out from its tip
  const HINT = `<div class="ae-hint" aria-hidden="true"><i></i><i></i><svg viewBox="0 0 24 24"><path d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg></div>`;
  const pick = () => IDS[Math.floor(Math.random() * IDS.length)];
  const html = id => `<section class="ds-promo pm-${id}" data-promo="${id}">
      <div class="ae-under">
        <img class="ae-photo" alt="">
        <div class="ae-under-t">
          <img class="ae-under-logo" src="images/mk/aero-logo.png" alt="Aerosmith" draggable="false">
          <span>NIGHT</span><span>TRAIN</span><span class="sm">TO BOSTON</span>
          <em>THE LIVE ALBUM · 10.31.27</em>
          <button type="button" class="ae-presave">PRE-SAVE</button>
        </div>
      </div>
      <canvas class="ae-cloth"></canvas>
      ${HINT}
    </section>`;
  window.SDPromo = {
    ids: IDS, pick, html, observe, face,
    focus(el) { el.classList.add('pm-focus'); },
    blur() { document.querySelectorAll('.ds-promo.pm-focus').forEach(x => x.classList.remove('pm-focus')); },
  };
})();
