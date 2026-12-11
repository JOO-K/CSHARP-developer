/* ════════════════════════════════════════════════════════════════════════════
   ARTIST PROMOS IN SWIPE (csharpdeveloper, 12-10).
   History: two rounds of porting the website's 5 themes were parked
   (promos-old/); then Eric restarted from one card — the Aerosmith logo on
   beige — "so I can dial it in", with the CD opening into it as a circle.

   NOW (12-10, round 4): the circle opens onto THE TEARABLE POSTER (ported from
   promos-old/promos-port.js CLOTH + printPhone, not re-imagined):
   · one sheet of aged paper (aero-paper.jpg) with the ink logo and stencil
     titles printed in, drawn ONCE into a canvas (poster()) and cached;
   · the circle's face (doomscroll.js veil) is that same canvas, so when the
     circle lands and the card takes over, nothing jumps;
   · the card itself is a WebGL verlet cloth textured with it. TAP it
     (12-11) and a ragged hole tears open round your finger (TAP TO TEAR
     in CLOTH); up/down stays the feed's (pan-y);
   · UNDER the paper: the promo art — Aerosmith photo (Deezer), titles and a
     PRE-SAVE button. Taps go through the canvas wherever the paper's gone.
   · preloaded: the cloth is built while the promo is still 2 screens away
     (IntersectionObserver), and torn down (WebGL context released) once it's
     that far behind, so an older phone never holds more than a couple.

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
    ? Promise.all([document.fonts.load('40px "Saira Stencil One"'), document.fonts.load('600 12px "DM Sans"')]).catch(() => {})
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
      g.globalCompositeOperation = 'multiply'; printPhone(g, W, H, logo); g.globalCompositeOperation = 'source-over';
      return c;
    })());
  }
  // the print, from promos-old printPhone (DM Mono → DM Sans: one typeface in the app)
  function printPhone(g, W, H, logo) {
    const lw = Math.min(W * 0.78, 330), y0 = 98;
    const sp = v => { try { g.letterSpacing = v; } catch (e) {} };
    if (logo) g.drawImage(logo, (W - lw) / 2, y0, lw, lw * logo.height / logo.width);
    const y1 = y0 + lw * 279 / 647 + 52, big = Math.min(W * 0.17, 74);
    g.fillStyle = '#1a120d'; g.textAlign = 'center';
    g.font = `400 ${Math.round(big)}px ${STENCIL}`;
    ['NIGHT', 'TRAIN'].forEach((t, i) => g.fillText(t, W / 2, y1 + i * big * 0.95));
    g.font = `400 ${Math.round(Math.min(W * 0.075, 30))}px ${STENCIL}`; g.fillText('TO BOSTON', W / 2, y1 + big * 1.6);
    sp('2px'); g.fillStyle = '#8a3a16'; g.font = '700 12px "DM Sans", sans-serif'; g.fillText('THE LIVE ALBUM  ·  10.31.27', W / 2, y1 + big * 1.6 + 28);
    g.fillStyle = 'rgba(26,18,13,.62)'; g.font = '700 11.5px "DM Sans", sans-serif'; g.fillText('TAP TO TEAR IT DOWN', W / 2, H * 0.6);
    sp('0px'); g.fillStyle = '#1a120d'; g.font = `400 ${Math.round(Math.min(W * 0.055, 22))}px ${STENCIL}`; g.fillText('ONE NIGHT ONLY', W / 2, H - 236);
    g.font = `400 ${Math.round(Math.min(W * 0.26, 110))}px ${STENCIL}`; g.fillText('10.31', W / 2, H - 150);
    sp('2px'); g.fillStyle = '#8a3a16'; g.font = '700 11px "DM Sans", sans-serif'; g.fillText("THE NIGHT TRAIN TOUR '27", W / 2, H - 128);
    g.fillStyle = 'rgba(26,18,13,.45)'; g.font = '700 9.5px "DM Sans", sans-serif'; g.fillText('MOCKUP · FICTIONAL RELEASE', W / 2, 84);
    sp('0px');
  }

  /* ── THE TEARABLE CLOTH (promos-old CLOTH: verlet grid, glued until peeled).
     Phone tuning: a coarser grid (SP 24, ~half the points), no MSAA, the
     link lookups are plain arrays instead of a string Map, buffers reused,
     and it sleeps once nothing is moving. ── */
  function CLOTH(cv, tex, onTap) {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = DPR();
    if (!W || !H) return null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) { const g = cv.getContext('2d'); if (g) g.drawImage(tex, 0, 0, cv.width, cv.height); return { stop() {} }; }   // no WebGL: a plain poster
    const VS = 'attribute vec2 p;attribute vec2 uv;attribute float s;attribute float e;uniform vec2 res;uniform vec2 off;varying vec2 v;varying float sh;varying float ed;void main(){vec2 q=(p+off)/res*2.0-1.0;gl_Position=vec4(q.x,-q.y,0,1);v=uv;sh=s;ed=e;}';
    // ed = 1 on a torn edge: the paper's white fibres show there (a lighter rim, not a hard square)
    const FS = 'precision mediump float;uniform sampler2D t;uniform float shadow;varying vec2 v;varying float sh;varying float ed;void main(){vec4 c=texture2D(t,v);if(shadow>0.5){gl_FragColor=vec4(0.0,0.0,0.0,0.36);}else{vec3 col=mix(c.rgb,vec3(0.97,0.94,0.87),smoothstep(0.35,1.0,ed)*0.75);gl_FragColor=vec4(col*sh,1.0);}}';
    const shd = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, shd(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shd(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = { e: gl.getAttribLocation(pr, 'e'), p: gl.getAttribLocation(pr, 'p'), uv: gl.getAttribLocation(pr, 'uv'), s: gl.getAttribLocation(pr, 's'), res: gl.getUniformLocation(pr, 'res'), off: gl.getUniformLocation(pr, 'off'), shadow: gl.getUniformLocation(pr, 'shadow') };
    const bE = gl.createBuffer(), bP = gl.createBuffer(), bU = gl.createBuffer(), bS = gl.createBuffer(), bI = gl.createBuffer(), tx = gl.createTexture();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const SP = 9, TEAR = 1.6;   // 12-11: a fine mesh (was 24 — the squares showed at phone scale); it only runs while something moves
    const C = Math.ceil(W / SP) + 1, Rw = Math.ceil(H / SP) + 1, n = C * Rw;
    const idx = (i, j) => j * C + i;
    const Pt = new Float32Array(n * 2), PP = new Float32Array(n * 2), REST = new Float32Array(n * 2), UV = new Float32Array(n * 2), S = new Float32Array(n);
    const E = new Float32Array(n), pin = new Uint8Array(n), glue = new Uint8Array(n).fill(1);
    const hL = new Int32Array(n).fill(-1), vL = new Int32Array(n).fill(-1);   // link to the right / below of each point
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      const k = idx(i, j), x = Math.min(W, i * SP), y = Math.min(H, j * SP);
      Pt[k * 2] = PP[k * 2] = REST[k * 2] = x; Pt[k * 2 + 1] = PP[k * 2 + 1] = REST[k * 2 + 1] = y;
      UV[k * 2] = x / W; UV[k * 2 + 1] = y / H;
      pin[k] = (i === 0 || j === 0 || i === C - 1 || j === Rw - 1) ? 1 : 0;
    }
    const L = [];
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      const k = idx(i, j);
      if (i < C - 1) { hL[k] = L.length / 2; L.push(k, idx(i + 1, j)); }
      if (j < Rw - 1) { vL[k] = L.length / 2; L.push(k, idx(i, j + 1)); }
    }
    const link = new Int32Array(L), nL = L.length / 2, LR = new Float32Array(nL), ok = new Uint8Array(nL).fill(1);
    for (let m = 0; m < nL; m++) { const a = link[m * 2], b = link[m * 2 + 1]; LR[m] = Math.hypot(REST[b * 2] - REST[a * 2], REST[b * 2 + 1] - REST[a * 2 + 1]); }
    gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.bufferData(gl.ARRAY_BUFFER, UV, gl.STATIC_DRAW);
    let TRI = new Uint16Array(0), dirty = true, raf = 0, alive = true, idle = 0;

    function indices() {
      const I = [];
      for (let j = 0; j < Rw - 1; j++) for (let i = 0; i < C - 1; i++) {
        const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
        if (ok[hL[a]] && ok[vL[a]]) I.push(a, b, c);
        if (ok[vL[b]] && ok[hL[c]]) I.push(b, d, c);
      }
      TRI = new Uint16Array(I);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TRI, gl.DYNAMIC_DRAW); dirty = false;
    }
    function sim() {
      let energy = 0;
      for (let k = 0; k < n; k++) {
        if (pin[k] || glue[k]) continue;
        const x = Pt[k * 2], y = Pt[k * 2 + 1], vx = (x - PP[k * 2]) * 0.97, vy = (y - PP[k * 2 + 1]) * 0.97;
        PP[k * 2] = x; PP[k * 2 + 1] = y;
        if (y > H + 400) continue;
        Pt[k * 2] = x + vx; Pt[k * 2 + 1] = y + vy + 0.32;
        energy += vx * vx + vy * vy;
      }
      for (let it = 0; it < 5; it++) {
        for (let m = 0; m < nL; m++) {
          if (!ok[m]) continue;
          const a = link[m * 2], b = link[m * 2 + 1], dx = Pt[b * 2] - Pt[a * 2], dy = Pt[b * 2 + 1] - Pt[a * 2 + 1], d = Math.hypot(dx, dy) || 0.0001;
          if (d > LR[m] * TEAR) { ok[m] = 0; dirty = true; glue[a] = glue[b] = 0; E[a] = E[b] = 1; continue; }
          if (d > LR[m] * 1.03) { glue[a] = glue[b] = 0; }
          const pa = pin[a] || glue[a], pb = pin[b] || glue[b];
          if (pa && pb) continue;
          const f = (d - LR[m]) / d * 0.5, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          Pt[a * 2] += dx * f * 2 * wa; Pt[a * 2 + 1] += dy * f * 2 * wa; Pt[b * 2] -= dx * f * 2 * wb; Pt[b * 2 + 1] -= dy * f * 2 * wb;
        }
      }
      return energy;
    }
    function draw() {
      if (dirty) indices();
      for (let k = 0; k < n; k++) { const d = Math.hypot(Pt[k * 2] - REST[k * 2], Pt[k * 2 + 1] - REST[k * 2 + 1]); S[k] = 1 - Math.min(0.38, d / 260); }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, W, H);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, Pt, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferData(gl.ARRAY_BUFFER, S, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.s); gl.vertexAttribPointer(loc.s, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bE); gl.bufferData(gl.ARRAY_BUFFER, E, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.e); gl.vertexAttribPointer(loc.e, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      gl.uniform1f(loc.shadow, 1); gl.uniform2f(loc.off, 3, 6); gl.drawElements(gl.TRIANGLES, TRI.length, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(loc.shadow, 0); gl.uniform2f(loc.off, 0, 0); gl.drawElements(gl.TRIANGLES, TRI.length, gl.UNSIGNED_SHORT, 0);
    }
    function frame() { if (!raf && alive) raf = requestAnimationFrame(step); }
    function step() { raf = 0; if (!alive) return; const e = sim(); draw(); idle = (e < 0.02) ? idle + 1 : 0; if (idle < 30) frame(); }

    // is (x, y) still under paper? (for taps through the holes)
    function covered(x, y) {
      for (let t = 0; t < TRI.length; t += 3) {
        const a = TRI[t] * 2, b = TRI[t + 1] * 2, c = TRI[t + 2] * 2;
        const d1 = (x - Pt[b]) * (Pt[a + 1] - Pt[b + 1]) - (Pt[a] - Pt[b]) * (y - Pt[b + 1]);
        const d2 = (x - Pt[c]) * (Pt[b + 1] - Pt[c + 1]) - (Pt[b] - Pt[c]) * (y - Pt[c + 1]);
        const d3 = (x - Pt[a]) * (Pt[c + 1] - Pt[a + 1]) - (Pt[c] - Pt[a]) * (y - Pt[a + 1]);
        if (!(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0)))) return true;
      }
      return false;
    }

    /* TAP TO TEAR (12-11, Eric: "on press is the way to go … not bullet
       holes", then "not hold please … reserve hold for something else").
       A TAP tears a ragged hole round the finger: links that cross a wobbly
       ring are cut and the paper inside comes loose and drops away. The ring
       opens out over ~1/4 s (so it reads as a tear, not a shot), and each tap
       is a different size and shape; tap again nearby to widen it. The edge
       gets the light-fibre rim (E). It fires on release and only if the
       finger didn't move, so a scroll never tears. No hold, no sideways rip. */
    const R = rand('hole');
    const hash = k => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    let H0 = null;   // the hole opening now: { x, y, r, max, ph[] }
    function ringR(h, x, y) {
      const a = Math.atan2(y - h.y, x - h.x);
      return h.r * (1 + 0.16 * Math.sin(3 * a + h.ph[0]) + 0.09 * Math.sin(5 * a + h.ph[1]) + 0.05 * Math.sin(9 * a + h.ph[2]));
    }
    const inside = (h, k) => Math.hypot(REST[k * 2] - h.x, REST[k * 2 + 1] - h.y) < ringR(h, REST[k * 2], REST[k * 2 + 1]) * (1 + 0.07 * (hash(k) - 0.5));
    function cutRing(h) {
      const reach = h.r * 1.35 + SP;
      let any = false;
      for (let m = 0; m < nL; m++) {
        if (!ok[m]) continue;
        const u = link[m * 2], v = link[m * 2 + 1];
        if (!glue[u] && !glue[v]) continue;            // already-fallen paper: leave it whole
        if (Math.abs(REST[u * 2] - h.x) > reach || Math.abs(REST[u * 2 + 1] - h.y) > reach) continue;
        if (inside(h, u) === inside(h, v)) continue;
        ok[m] = 0; dirty = true; any = true; E[u] = E[v] = 1;
      }
      if (!any) return;
      // everything inside comes loose (a gentle push down and out, so it peels away rather than vanishing)
      for (let k = 0; k < n; k++) {
        if (pin[k] || !glue[k]) continue;
        const x = REST[k * 2], y = REST[k * 2 + 1];
        if (Math.abs(x - h.x) > reach || Math.abs(y - h.y) > reach || !inside(h, k)) continue;
        glue[k] = 0;
        PP[k * 2] = Pt[k * 2] - (x - h.x) * 0.02 - (R() - 0.5) * 0.6;
        PP[k * 2 + 1] = Pt[k * 2 + 1] + 0.4 + R() * 0.6;
      }
      idle = 0; frame();
    }
    function grow() {
      const h = H0; if (!h || !alive) return;
      h.r += (h.max - h.r) * 0.22 + 0.5;
      cutRing(h);
      if (h.r < h.max - 1) requestAnimationFrame(grow);
    }
    const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    let start = null;
    const startHole = p => {
      H0 = { x: p[0], y: p[1], r: 10, max: 38 + R() * 22, ph: [R() * 6.28, R() * 6.28, R() * 6.28] };
      cutRing(H0); requestAnimationFrame(grow);
    };
    cv.addEventListener('pointerdown', ev => {
      start = at(ev); start.cx = ev.clientX; start.cy = ev.clientY;
    });
    cv.addEventListener('pointermove', ev => {
      if (!start) return;
      const m = at(ev); if (Math.hypot(m[0] - start[0], m[1] - start[1]) > 7) start = null;   // that's a scroll
    });
    const end = ev => {
      const s0 = start; start = null;
      if (!s0 || ev.type !== 'pointerup') return;
      if (!covered(s0[0], s0[1])) { onTap(s0.cx, s0.cy); return; }   // a hole already: the tap goes through (PRE-SAVE)
      startHole(s0); buzz(10);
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
      m.cloth = CLOTH(pr.querySelector('.ae-cloth'), tex, (x, y) => tapThrough(pr, x, y));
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
    pr._pm = null; LIVE.delete(pr); pr.classList.remove('ae-ready');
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
    </section>`;
  window.SDPromo = {
    ids: IDS, pick, html, observe, face,
    focus(el) { el.classList.add('pm-focus'); },
    blur() { document.querySelectorAll('.ds-promo.pm-focus').forEach(x => x.classList.remove('pm-focus')); },
  };
})();
