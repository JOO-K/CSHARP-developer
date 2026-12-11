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
   · the card is a WebGL CLOTH (12-11 round 6, Eric: "more cloth like
     without lagging … higher fidelity … just do holes"): a 3D verlet sheet
     held at its edges with a little slack, a soft wind moving it in DEPTH,
     lit by its own normals (that light/shade is what reads as fabric), with
     a light perspective. A TAP punches the cloth (a ripple runs out) and
     tears a HOLE. Holes are not cut out of the mesh — they live in a MASK
     texture in the cloth's own UV space, drawn as fine ragged polygons with a
     fibre rim, so their edges are sharp at any mesh size and travel with the
     cloth as it moves. No sideways rip, no hold (hold is kept for later).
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

  /* ── THE CLOTH ─────────────────────────────────────────────────────────────
     A 3D verlet sheet (x, y in screen px, z = depth), pinned round its edge.
     Links only resist STRETCH (cloth folds, it doesn't push back), with 1.2%
     slack, so the wind can billow it in depth; a soft pull back to the
     poster's plane keeps the print where it is. Each frame: wind + tap
     ripples → 3 constraint passes → per-vertex normals → shade (S) and a mild
     perspective (screen positions). 12px grid ≈ 2.3k points: cheap enough to
     run every frame on an older phone; the picture's detail comes from the
     textures, not the mesh. Holes = the MASK texture (see above). */
  function CLOTH(host, cv, tex, onTap) {
    const W = cv.clientWidth, H = cv.clientHeight, dpr = DPR();
    if (!W || !H) return null;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) { const g = cv.getContext('2d'); if (g) g.drawImage(tex, 0, 0, cv.width, cv.height); return { stop() {} }; }   // no WebGL: a plain poster
    const VS = 'attribute vec2 p;attribute vec2 uv;attribute float s;uniform vec2 res;uniform vec2 off;varying vec2 v;varying float sh;void main(){vec2 q=(p+off)/res*2.0-1.0;gl_Position=vec4(q.x,-q.y,0,1);v=uv;sh=s;}';
    const FS = [
      'precision mediump float;uniform sampler2D t;uniform sampler2D mk;uniform float shadow;varying vec2 v;varying float sh;',
      'void main(){',
      '  float m=texture2D(mk,v).r;',
      '  float a=1.0-smoothstep(0.62,0.8,m);',           // the hole (soft-edged, so no jaggies)
      '  if(a<0.004)discard;',
      '  if(shadow>0.5){gl_FragColor=vec4(0.0,0.0,0.0,0.34*a);return;}',
      '  vec3 c=texture2D(t,v).rgb;',
      '  c=mix(c,vec3(0.97,0.945,0.88),smoothstep(0.1,0.42,m)*0.85);',   // torn fibres round it
      '  gl_FragColor=vec4(c*sh*a,a);',
      '}'].join('');
    const shd = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, shd(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shd(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = { p: gl.getAttribLocation(pr, 'p'), uv: gl.getAttribLocation(pr, 'uv'), s: gl.getAttribLocation(pr, 's'), res: gl.getUniformLocation(pr, 'res'), off: gl.getUniformLocation(pr, 'off'), shadow: gl.getUniformLocation(pr, 'shadow'), t: gl.getUniformLocation(pr, 't'), mk: gl.getUniformLocation(pr, 'mk') };
    const bP = gl.createBuffer(), bU = gl.createBuffer(), bS = gl.createBuffer(), bI = gl.createBuffer();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, cv.width, cv.height);
    const texParams = () => {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    const tx = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex); texParams();
    // the hole mask, in the poster's own pixels (×1.25 so a hole's edge stays crisp)
    const MS = 1.25, mc = document.createElement('canvas'); mc.width = Math.round(W * MS); mc.height = Math.round(H * MS);
    const mg = mc.getContext('2d');
    const mx = gl.createTexture();
    const uploadMask = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mc); };
    mg.fillStyle = '#000'; mg.fillRect(0, 0, mc.width, mc.height);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mx); texParams(); uploadMask();
    gl.uniform1i(loc.t, 0); gl.uniform1i(loc.mk, 1);

    // the mesh
    const SP = 12, SLACK = 1.012, F = 1100;
    const C = Math.ceil(W / SP) + 1, Rw = Math.ceil(H / SP) + 1, n = C * Rw;
    const idx = (i, j) => j * C + i;
    const P = new Float32Array(n * 3), PP = new Float32Array(n * 3), REST = new Float32Array(n * 2), UV = new Float32Array(n * 2), XY = new Float32Array(n * 2), S = new Float32Array(n).fill(1);
    const pin = new Uint8Array(n);
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      const k = idx(i, j), x = Math.min(W, i * SP), y = Math.min(H, j * SP);
      REST[k * 2] = x; REST[k * 2 + 1] = y; UV[k * 2] = x / W; UV[k * 2 + 1] = y / H;
      pin[k] = (i === 0 || j === 0 || i === C - 1 || j === Rw - 1) ? 1 : 0;
    }
    const L = [];
    for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
      if (i < C - 1) L.push(idx(i, j), idx(i + 1, j));
      if (j < Rw - 1) L.push(idx(i, j), idx(i, j + 1));
      if (i < C - 1 && j < Rw - 1) { L.push(idx(i, j), idx(i + 1, j + 1)); L.push(idx(i + 1, j), idx(i, j + 1)); }   // shear: keeps the weave square
    }
    const link = new Int32Array(L), nL = L.length / 2, LR = new Float32Array(nL);
    for (let m = 0; m < nL; m++) { const a = link[m * 2], b = link[m * 2 + 1]; LR[m] = Math.hypot(REST[b * 2] - REST[a * 2], REST[b * 2 + 1] - REST[a * 2 + 1]) * SLACK; }
    const I = [];
    for (let j = 0; j < Rw - 1; j++) for (let i = 0; i < C - 1; i++) { const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1); I.push(a, b, c, b, d, c); }
    const TRI = new Uint16Array(I);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TRI, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.bufferData(gl.ARRAY_BUFFER, UV, gl.STATIC_DRAW);

    function flat() {
      for (let k = 0; k < n; k++) { P[k * 3] = PP[k * 3] = REST[k * 2]; P[k * 3 + 1] = PP[k * 3 + 1] = REST[k * 2 + 1]; P[k * 3 + 2] = PP[k * 3 + 2] = 0; }
    }
    flat();

    let t = 0, amp = 0;
    function sim() {
      t += 1 / 60;
      const w = amp * 0.05;
      for (let k = 0; k < n; k++) {
        if (pin[k]) continue;
        const o = k * 3, x = P[o], y = P[o + 1], z = P[o + 2];
        const vx = (x - PP[o]) * 0.97, vy = (y - PP[o + 1]) * 0.97, vz = (z - PP[o + 2]) * 0.975;
        PP[o] = x; PP[o + 1] = y; PP[o + 2] = z;
        const rx = REST[k * 2], ry = REST[k * 2 + 1];
        // a slow, rolling breeze in depth (three overlapping swells)
        const fz = w * (Math.sin(rx * 0.011 + t * 1.6) * Math.cos(ry * 0.006 - t * 1.05) + 0.6 * Math.sin((rx + ry) * 0.016 - t * 2.2) + 0.35 * Math.sin(ry * 0.021 + t * 0.7));
        P[o] = x + vx + (rx - x) * 0.004;
        P[o + 1] = y + vy + (ry - y) * 0.004;
        P[o + 2] = z + vz + fz - z * 0.003;
      }
      for (let it = 0; it < 3; it++) {
        for (let m = 0; m < nL; m++) {
          const a = link[m * 2] * 3, b = link[m * 2 + 1] * 3;
          const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = LR[m];
          if (d <= r) continue;                                  // cloth: only stretch pulls back
          const pa = pin[a / 3], pb = pin[b / 3];
          if (pa && pb) continue;
          const f = (d - r) / d, wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
          P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa;
          P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb;
        }
      }
    }
    // light from upper left, a little in front; flat = 1 exactly (so it matches the circle's picture)
    const LX = -0.42, LY = -0.58, LZ = 0.7, LN = Math.hypot(LX, LY, LZ), lx = LX / LN, ly = LY / LN, lz = LZ / LN;
    const cx = W / 2, cy = H / 2;
    function shade() {
      for (let j = 0; j < Rw; j++) for (let i = 0; i < C; i++) {
        const k = idx(i, j), o = k * 3, z = P[o + 2];
        const s = F / (F + z);
        XY[k * 2] = cx + (P[o] - cx) * s; XY[k * 2 + 1] = cy + (P[o + 1] - cy) * s;
        const kl = idx(Math.max(0, i - 1), j), kr = idx(Math.min(C - 1, i + 1), j), ku = idx(i, Math.max(0, j - 1)), kd = idx(i, Math.min(Rw - 1, j + 1));
        const gx = (P[kr * 3 + 2] - P[kl * 3 + 2]) / (2 * SP), gy = (P[kd * 3 + 2] - P[ku * 3 + 2]) / (2 * SP);
        const nn = 1 / Math.sqrt(gx * gx + gy * gy + 1), dot = (-gx * lx - gy * ly + lz) * nn;
        S[k] = Math.max(0.62, Math.min(1.18, 1 + 1.35 * (dot - lz) - z * 0.0012));
      }
    }
    function draw() {
      shade();
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.res, W, H);
      gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferData(gl.ARRAY_BUFFER, XY, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bU); gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bS); gl.bufferData(gl.ARRAY_BUFFER, S, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(loc.s); gl.vertexAttribPointer(loc.s, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI);
      if (holes.length) { gl.uniform1f(loc.shadow, 1); gl.uniform2f(loc.off, 3, 7); gl.drawElements(gl.TRIANGLES, TRI.length, gl.UNSIGNED_SHORT, 0); }   // the cloth's shadow, seen through the holes
      gl.uniform1f(loc.shadow, 0); gl.uniform2f(loc.off, 0, 0); gl.drawElements(gl.TRIANGLES, TRI.length, gl.UNSIGNED_SHORT, 0);
    }

    /* HOLES (12-11: "lets just do holes", on TAP, never hold). Each is a
       ragged polygon (72 points: three sine swells + per-point jitter + the
       odd fibre spike), opening over ~1/4 s; a lighter, rougher rim is drawn
       round it first. Tap again nearby to widen the tear. */
    const R = rand('hole');
    const holes = [];
    let growing = false;
    function holePath(h, scale, jit) {
      const N = 72;
      mg.beginPath();
      for (let i = 0; i <= N; i++) {
        const a = (i % N) / N * Math.PI * 2, j = h.j[i % N];
        let r = h.r * (1 + 0.15 * Math.sin(3 * a + h.ph[0]) + 0.08 * Math.sin(5 * a + h.ph[1]) + 0.05 * Math.sin(11 * a + h.ph[2]) + jit * (j - 0.5));
        if (j > 0.93) r *= 1 + (j - 0.93) * 3;                   // a fibre spike
        r *= scale;
        const x = (h.x + Math.cos(a) * r) * MS, y = (h.y + Math.sin(a) * r) * MS;
        i ? mg.lineTo(x, y) : mg.moveTo(x, y);
      }
      mg.closePath();
    }
    function drawMask() {
      mg.fillStyle = '#000'; mg.fillRect(0, 0, mc.width, mc.height);
      mg.fillStyle = '#6e6e6e'; holes.forEach(h => { holePath(h, 1.14, 0.2); mg.fill(); });   // the fibre rim
      mg.fillStyle = '#fff'; holes.forEach(h => { holePath(h, 1, 0.08); mg.fill(); });
      uploadMask();
    }
    function addHole(x, y) {
      holes.push({ x, y, r: 6, max: 34 + R() * 24, ph: [R() * 6.28, R() * 6.28, R() * 6.28], j: Array.from({ length: 72 }, R) });
      growing = true;
      // the punch: a dent in the cloth round the finger, which ripples out
      for (let k = 0; k < n; k++) {
        if (pin[k]) continue;
        const d = Math.hypot(REST[k * 2] - x, REST[k * 2 + 1] - y);
        if (d < 110) PP[k * 3 + 2] -= 5 * (1 - d / 110) * (1 - d / 110);
      }
    }
    function growHoles() {
      growing = false;
      holes.forEach(h => { if (h.r < h.max - 0.5) { h.r += (h.max - h.r) * 0.24 + 0.4; growing = true; } });
      drawMask();
    }
    const covered = (x, y) => !holes.some(h => Math.hypot(x - h.x, y - h.y) < h.max * 0.85);

    // the loop: simulate only while this card is the one on screen
    let raf = 0, tm = 0, alive = true, wasOn = false;
    const schedule = () => { if (!raf && alive) raf = requestAnimationFrame(loop); };
    function loop() {
      raf = 0; if (!alive) return;
      const on = host.classList.contains('is-on') && !document.hidden;
      if (!on) {
        if (wasOn) { wasOn = false; amp = 0; flat(); draw(); }    // back to the flat poster the circle shows
        clearTimeout(tm); tm = setTimeout(schedule, 250); return;
      }
      if (!wasOn) { wasOn = true; amp = 0; }
      amp = Math.min(1, amp + 1 / 90);                            // the breeze picks up after landing
      sim();
      if (growing) growHoles();
      draw(); schedule();
    }

    // taps: on release, if the finger didn't move (a scroll never tears)
    const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    let start = null;
    cv.addEventListener('pointerdown', ev => { start = at(ev); start.cx = ev.clientX; start.cy = ev.clientY; });
    cv.addEventListener('pointermove', ev => { if (!start) return; const m = at(ev); if (Math.hypot(m[0] - start[0], m[1] - start[1]) > 7) start = null; });
    const end = ev => {
      const s0 = start; start = null;
      if (!s0 || ev.type !== 'pointerup') return;
      if (!covered(s0[0], s0[1])) { onTap(s0.cx, s0.cy); return; }   // through a hole (PRE-SAVE)
      addHole(s0[0], s0[1]); host.classList.add('ae-tapped'); buzz(10); schedule();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    draw(); schedule();
    return { stop() { alive = false; cancelAnimationFrame(raf); clearTimeout(tm); killGL(gl); } };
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
