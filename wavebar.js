/* ══ THE WAVY SCRUBBER, SHARED (csharpdeveloper, Eric 12-01: "player mode …
   we can put the scrubber below like the trending swipe mode where it's that
   wavey scrubber, and same for lyrics"). Swipe's bottom line (doomscroll.js
   drawViz) for any audio element: a liquid ribbon that fills in as the song
   plays, a grey line for what's ahead, a bead at the playhead, sparks off the
   loud bits; press or drag along it to seek.

   THE LEVELS ARE MEASURED (12-01, Eric: "the scrubber isn't matching the
   music?"), Swipe's way: sdWaveBar.wake(el) — called INSIDE the tap that opens
   Player / Lyrics — routes the element through an AnalyserNode (once per
   element) and resumes its AudioContext; any later tap on the mode resumes it
   again. The element must be crossOrigin='anonymous' (Deezer's preview CDN
   sends CORS), or Web Audio would silence it. Each slot keeps the loudest
   level heard as the playhead passed, scaled to the song's own range. If no
   analyser could be made, the seeded wave below stands in.

   sdWaveBar(root, getAudio, { color }) → { destroy }. Appends a canvas + a
   hit strip along root's bottom (26px, under the nav pill, like Swipe's);
   stops by itself when root leaves the page. */
(function () {
  const N = 160, LINE_H = 2, ROOM = 13, H_PX = 26;
  function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; }
  const GRAPH = new WeakMap();
  function wake(el) {
    if (!el) return;
    let g = GRAPH.get(el);
    if (g === undefined) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = new AC(), an = ctx.createAnalyser();
        an.fftSize = 256; an.smoothingTimeConstant = 0.72;
        ctx.createMediaElementSource(el).connect(an);
        an.connect(ctx.destination);
        g = { ctx, an, bins: new Uint8Array(an.frequencyBinCount) };
      } catch (e) { g = null; }
      GRAPH.set(el, g);
    }
    if (g && g.ctx.state !== 'running') g.ctx.resume().catch(() => {});
  }
  function measured(el) {                            // the spectrum's average, 0..1 (Swipe's lvLevel)
    const g = GRAPH.get(el); if (!g) return -1;
    g.an.getByteFrequencyData(g.bins);
    const n = Math.floor(g.bins.length * 0.7);
    let s = 0; for (let k = 1; k < n; k++) s += g.bins[k];
    return s / ((n - 1) * 255);
  }
  window.sdWaveBar = function (root, getAudio, opts) {
    if (!root) return { destroy() {} };
    opts = opts || {};
    const cv = document.createElement('canvas');
    cv.className = 'sd-wave';
    const hit = document.createElement('div');
    hit.className = 'sd-wave-scrub';
    hit.setAttribute('role', 'slider'); hit.setAttribute('aria-label', 'Seek');
    root.appendChild(cv); root.appendChild(hit);
    root.addEventListener('pointerdown', () => { const el = getAudio(); if (el && GRAPH.get(el)) wake(el); }, true);   // any tap re-wakes a suspended context
    let lvAt = -1, live = false;
    let lv = new Float32Array(N), src = '', seed = 0, raf = 0, scrubbing = false, parts = [], W = 0, H = 0, sizeN = 0;
    const calm = () => document.documentElement.classList.contains('sd-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const level = t => {                               // a song's seeded "loudness" at t seconds, 0..1
      const a = seed * 40;
      return 0.5 + 0.22 * Math.sin(t * 1.7 + a) + 0.16 * Math.sin(t * 4.3 + a * 2.1) + 0.1 * Math.sin(t * 9.1 + a * 3.7);
    };
    function seek(e) {
      const el = getAudio(); if (!el || !el.duration || !isFinite(el.duration)) return;
      const r = hit.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (e.clientX - r.left) / (r.width || 1)));
      try { el.currentTime = f * el.duration; } catch (err) {}
    }
    hit.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.stopPropagation(); e.preventDefault();
      scrubbing = true; hit.classList.add('on');
      try { hit.setPointerCapture(e.pointerId); } catch (err) {}
      seek(e);
      try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (err) {}
    });
    hit.addEventListener('pointermove', e => { if (scrubbing) seek(e); });
    const end = () => { scrubbing = false; hit.classList.remove('on'); };
    hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);
    hit.addEventListener('click', e => e.stopPropagation());

    function draw() {
      if (!root.isConnected) { cancelAnimationFrame(raf); return; }
      raf = requestAnimationFrame(draw);
      if (!W || ++sizeN % 120 === 0) { W = cv.clientWidth; H = cv.clientHeight; }
      if (!W || !H) return;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const el = getAudio();
      const real = el && el.src && !/^data:/.test(el.src);          // not a silent unlock clip
      if (real && el.src !== src) { src = el.src; seed = hash(src); lv = new Float32Array(N); parts = []; lvAt = -1; live = false; }
      const playing = !!(real && !el.paused);
      const prog = real && el.duration && isFinite(el.duration) ? Math.min(1, el.currentTime / el.duration) : 0;
      const at = Math.min(N - 1, Math.floor(prog * N));
      const now = playing ? measured(el) : -1;
      if (now > 0.002) {                               // real levels: the loudest heard per slot
        live = true;
        const from = lvAt < 0 || lvAt > at ? at : lvAt + 1;
        for (let k = from; k <= at; k++) lv[k] = Math.max(lv[k], now);
        lvAt = at;
      } else if (!live && real && el.duration) {       // no analyser (or not yet): the seeded wave
        for (let k = 0; k <= at; k++) if (!lv[k]) lv[k] = Math.max(0.05, Math.min(1, level(k / N * el.duration)));
      }
      const star = (opts.color && opts.color()) || '#e8a83c';
      const base = H - LINE_H, px = prog * W;
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.fillRect(px, base, W - px, LINE_H);
      if (px <= 0) return;
      const last = Math.max(0, Math.ceil(prog * N) - 1);
      let lo = 1, hi = 0;
      for (let k = 0; k <= last; k++) { const v = lv[k]; if (v > 0) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      const span = Math.max(0.04, hi - lo), norm = v => live ? Math.min(1, (v - lo) / span) : v;   // the song's own range (Swipe's scaling)
      const raw = []; for (let k = 0; k <= last; k++) raw.push(lv[k] > 0 ? 0.24 + 0.76 * Math.pow(norm(lv[k]), live ? 1.15 : 1) : 0);
      const sm = raw.map((_, k) => { let s = 0, n = 0; for (let j = Math.max(0, k - 3); j <= Math.min(raw.length - 1, k + 3); j++) { s += raw[j]; n++; } return s / n; });
      const t = performance.now() / 1000, still = calm();
      const pts = [];
      for (let k = 0; k < sm.length; k += 3) {
        const x = Math.min(px, (k + 0.5) * W / N);
        pts.push([x, base - sm[k] * ROOM + (still ? 0 : Math.sin(x * 0.07 - t * 3.2) * 1.2 * sm[k])]);
      }
      const endY = base - (sm.length ? sm[sm.length - 1] : 0) * ROOM;
      pts.push([px, endY]);
      const edge = new Path2D();
      edge.moveTo(0, pts[0][1]);
      for (let k = 0; k < pts.length - 1; k++) {
        const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
        edge.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
      const body = new Path2D(edge); body.lineTo(px, H); body.lineTo(0, H); body.closePath();
      const grad = g.createLinearGradient(0, base - ROOM, 0, H);
      grad.addColorStop(0, star); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.globalAlpha = 0.35; g.fillStyle = star; g.fill(body);
      g.globalAlpha = 0.85; g.fillStyle = grad; g.fill(body);
      g.globalAlpha = 1; g.shadowColor = star; g.shadowBlur = 8;
      g.strokeStyle = star; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(edge);
      g.restore();
      g.fillStyle = star; g.fillRect(0, base, px, LINE_H);
      g.beginPath(); g.arc(px, scrubbing ? base + LINE_H / 2 : endY, scrubbing ? 5 : 2.2, 0, Math.PI * 2);
      g.fillStyle = '#fff'; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
      // sparks off the loud bits
      if (!still && playing && sm.length > 6 && Math.random() < 0.25 && parts.length < 40) {
        const k = Math.floor(Math.random() * sm.length);
        if (sm[k] > 0.55) parts.push({ x: (k + 0.5) * W / N, y: base - sm[k] * ROOM, vx: (Math.random() - 0.5) * 0.3, vy: -(0.25 + Math.random() * 0.5), life: 0.8, r: 0.6 + Math.random() });
      }
      g.fillStyle = star;
      for (let k = parts.length - 1; k >= 0; k--) {
        const q = parts[k];
        q.x += q.vx; q.y += q.vy; q.vy *= 0.985; q.life -= 0.012;
        if (q.life <= 0 || q.y < 0) { parts.splice(k, 1); continue; }
        g.globalAlpha = Math.min(1, q.life * 1.4);
        g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    raf = requestAnimationFrame(draw);
    return { destroy() { cancelAnimationFrame(raf); cv.remove(); hit.remove(); } };
  };
  window.sdWaveBar.wake = wake;
})();
