/* ════════════════════════════════════════════════════════════════════════════
   ILLENIUM · SKYFIRE — THE EXPERIENCE (csharpdeveloper, 12-11, round 3)
   Eric: "a tiny room the size of your phone, so it looks like your phone is
   the perfect size of a box entrance … like a miniature DJ in your hand",
   then: "lights more Illenium … that multi-tiered chandelier in the ceiling …
   a cartoon character … nothing scary".

   THE BOX: the screen IS the opening of a little room behind the glass. The
   room is exactly the screen's width and height (1 × H/W units) and goes back
   BD deep; the camera is an off-axis ("window") projection — the eye sits D in
   front of the screen and the frustum always passes through the screen's four
   edges, so the walls start right at the phone's edges and recede behind it.
   Tilting the phone moves that eye (gyroscope, re-centring slowly so it never
   drifts), which is how you'd peer into a box. Drag works too.

   THE LIGHT: a three-tier brass CHANDELIER hangs from the ceiling over the
   booth — bulbs on each ring, crystal drops under them — and it's the room's
   light: its colour drifts amber → rose → violet → teal (tier by tier) and
   swells on the kick; a spotlight from its base throws soft shadows. Plus the
   LED wall at the back, pink + teal fills, dust in the air.

   THE DJ: an original little CLAY character built here from primitives (no
   downloaded model): lavender bean body, googly eyes that follow you, smile,
   cheeks, headphones, bendy noodle arms on the decks, squash + stretch on
   the beat. three.js r170 via the import map in index.html.
   ════════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = c; return t;
}
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function openRoom(ov, { gyro, level }) {
  const Wp = ov.clientWidth || innerWidth, Hp = ov.clientHeight || innerHeight;
  const PR = Math.min(1.5, devicePixelRatio || 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR); renderer.setSize(Wp, Hp);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'ilx-cv';
  ov.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);

  // ── the box: exactly the screen, BD deep ──
  const BW = 1, BH = Hp / Wp, BD = 1.7, D = 3.0;          // D: the eye, ~3 screen-widths from the glass
  const FY = -BH / 2;                                        // the floor
  const camera = new THREE.PerspectiveCamera(50, Wp / Hp, 0.05, 30);
  function setEye(ex, ey) {
    camera.position.set(ex, ey, D); camera.quaternion.identity(); camera.updateMatrixWorld(true);
    const n = 0.05, k = n / D;
    camera.projectionMatrix.makePerspective((-BW / 2 - ex) * k, (BW / 2 - ex) * k, (BH / 2 - ey) * k, (-BH / 2 - ey) * k, n, 30);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  setEye(0, 0);

  const R = rng(77);
  const wallTex = canvasTex(256, 256, (g, w, h) => {   // acoustic slats
    g.fillStyle = '#17151a'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = x % 32 ? '#1c1a20' : '#141217'; g.fillRect(x, 0, 12, h); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 12, 0, 4, h); }
  }); wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(3, 3);
  const floorTex = canvasTex(256, 256, (g, w, h) => {  // polished concrete
    g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${R() * .05})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  }); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: .92, metalness: 0 });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: .38, metalness: .1, color: 0x9a9aa2 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0d0c10, roughness: 1 });
  const plane = (w, h, mat, pos, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(pos); m.rotation.set(...rot); m.receiveShadow = true; scene.add(m); return m; };
  plane(BW, BD, floorMat, new THREE.Vector3(0, FY, -BD / 2), [-Math.PI / 2, 0, 0]);
  plane(BW, BD, ceilMat, new THREE.Vector3(0, BH / 2, -BD / 2), [Math.PI / 2, 0, 0]);
  plane(BD, BH, wallMat, new THREE.Vector3(-BW / 2, 0, -BD / 2), [0, Math.PI / 2, 0]);
  plane(BD, BH, wallMat, new THREE.Vector3(BW / 2, 0, -BD / 2), [0, -Math.PI / 2, 0]);
  // the LED wall at the back: a grid of round LEDs showing a slow, music-driven ripple
  const LED = { c: 48, r: Math.round(48 * BH / BW) };
  const ledTex = canvasTex(LED.c * 6, LED.r * 6, () => {});
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false });
  plane(BW, BH, ledMat, new THREE.Vector3(0, 0, -BD), [0, 0, 0]);
  const lg = ledTex.userData.canvas.getContext('2d');
  function paintLED(t, lv) {
    lg.fillStyle = '#000'; lg.fillRect(0, 0, LED.c * 6, LED.r * 6);
    for (let j = 0; j < LED.r; j++) for (let i = 0; i < LED.c; i++) {
      const u = i / LED.c - .5, v = j / LED.r - .5, d = Math.hypot(u, v * BW / BH * 1.1);
      const w = .5 + .5 * Math.sin(d * 18 - t * 2.4) , b = Math.max(0, w * (.35 + lv * 1.2) - d * .4);
      if (b < .04) continue;
      const hue = (20 + 300 * (.5 + .5 * Math.sin(t * .2 + d * 3))) % 360;
      lg.fillStyle = `hsla(${hue},95%,${45 + b * 25}%,${Math.min(1, b * 1.3)})`;
      lg.beginPath(); lg.arc(i * 6 + 3, j * 6 + 3, 2.2, 0, 6.283); lg.fill();
    }
    ledTex.needsUpdate = true;
  }
  // the rim: the box's front edge, a hairline catching the light
  {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(BW * .999, BH * .999, .001));
    const e = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3640 })); e.position.z = -.001; scene.add(e);
  }

  // ── the booth (sized to the clay DJ, who's shorter than a person) ──
  const BOOTH = { z: -.76, top: FY + .44, w: .58, d: .2 };
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: .5, metalness: .35 });
  const frontTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#0d0c10'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '400 54px "Michroma", "DM Sans", sans-serif';
    try { g.letterSpacing = '18px'; } catch (e) {}
    g.fillText('ILLENIUM', w / 2 + 9, h / 2 + 18);
  });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: .5, metalness: .35, emissive: 0xffffff, emissiveMap: frontTex, emissiveIntensity: 1.3 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const bh = BOOTH.top - FY;
  box(BOOTH.w, bh, BOOTH.d, [boothMat, boothMat, boothMat, boothMat, frontMat, boothMat], 0, FY + bh / 2, BOOTH.z);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x1d1c22, roughness: .4, metalness: .5 });
  const glowTeal = new THREE.MeshBasicMaterial({ color: 0x4fd1ff, toneMapped: false });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
  const platters = [];
  [-.15, .15].forEach(x => {
    box(.13, .018, .15, deckMat, x, BOOTH.top + .009, BOOTH.z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .008, 32), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .3, metalness: .6 }));
    p.position.set(x, BOOTH.top + .022, BOOTH.z + .015); p.castShadow = true; scene.add(p); platters.push(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.054, .003, 6, 40), glowTeal); ring.rotation.x = Math.PI / 2; ring.position.set(x, BOOTH.top + .027, BOOTH.z + .015); scene.add(ring);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(.012, .004, .004), glowAmber); dot.position.set(0, .006, .042); p.add(dot);
  });
  box(.1, .022, .15, deckMat, 0, BOOTH.top + .011, BOOTH.z);
  for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .01, 10), i % 2 ? glowAmber : glowTeal); k.position.set(-.036 + i * .024, BOOTH.top + .026, BOOTH.z - .03); scene.add(k); }
  const lapTex = canvasTex(128, 80, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2b1a3a'); gr.addColorStop(.5, '#b8322a'); gr.addColorStop(1, '#ffb347'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  box(.12, .006, .08, deckMat, .27, BOOTH.top + .004, BOOTH.z);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(.12, .075), new THREE.MeshBasicMaterial({ map: lapTex, toneMapped: false, side: THREE.DoubleSide }));
  lid.position.set(.27, BOOTH.top + .045, BOOTH.z - .04); lid.rotation.x = -.25; scene.add(lid);

  /* ── THE CHANDELIER (12-11, Eric: "that multi-tiered chandelier in the ceiling") ──
     Three brass rings hung one under the other from a stem, each ring lined
     with little bulbs on top and crystal drops beneath. It is the room's
     light: a point light in its heart takes its colour (amber → rose → violet
     → teal, drifting, each tier a step apart) and swells on the kick; a
     spotlight from its base throws the soft shadows of the DJ and the booth. */
  const CH = { x: 0, y: BH / 2, z: -.92 };
  const PAL = [new THREE.Color(0xffb347), new THREE.Color(0xff5f8a), new THREE.Color(0xb57bff), new THREE.Color(0x4fd1ff)];
  const palAt = (u, out) => { u = ((u % 1) + 1) % 1 * PAL.length; const i = Math.floor(u), f = u - i; return out.copy(PAL[i]).lerp(PAL[(i + 1) % PAL.length], f * f * (3 - 2 * f)); };
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a46a, metalness: .9, roughness: .28 });
  const chand = new THREE.Group(); chand.position.set(CH.x, CH.y, CH.z); scene.add(chand);
  { const st = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .34, 8), brass); st.position.y = -.17; chand.add(st); }
  const TIERS = [{ y: -.12, r: .25, n: 18 }, { y: -.22, r: .18, n: 14 }, { y: -.31, r: .1, n: 10 }];
  const nC = TIERS.reduce((s, t) => s + t.n, 0);
  const crystal = new THREE.OctahedronGeometry(1, 0); crystal.scale(.011, .032, .011);
  const crys = new THREE.InstancedMesh(crystal, new THREE.MeshBasicMaterial({ toneMapped: false }), nC);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.009, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), nC);
  const glowP = new Float32Array(nC * 3), glowC = new Float32Array(nC * 3), tierOf = new Uint8Array(nC);
  {
    const mm = new THREE.Matrix4(); let k = 0;
    TIERS.forEach((t, ti) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r, .005, 8, 64), brass); ring.rotation.x = Math.PI / 2; ring.position.y = t.y; chand.add(ring);
      for (let s = 0; s < 4; s++) { const a = s / 4 * Math.PI * 2 + ti * .4, sp = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, t.r, 6), brass); sp.position.set(Math.cos(a) * t.r / 2, t.y + .01, Math.sin(a) * t.r / 2); sp.rotation.z = Math.PI / 2; sp.rotation.y = -a; chand.add(sp); }
      for (let i = 0; i < t.n; i++, k++) {
        const a = i / t.n * Math.PI * 2 + ti * .2, x = Math.cos(a) * t.r, z = Math.sin(a) * t.r, drop = .045 + (i % 3) * .012;
        mm.makeTranslation(x, t.y - drop, z); crys.setMatrixAt(k, mm);
        mm.makeTranslation(x, t.y + .012, z); bulbs.setMatrixAt(k, mm);
        glowP[k * 3] = x; glowP[k * 3 + 1] = t.y - drop; glowP[k * 3 + 2] = z; tierOf[k] = ti;
      }
    });
    const fin = new THREE.Mesh(new THREE.SphereGeometry(.018, 14, 10), brass); fin.position.y = -.36; chand.add(fin);
  }
  chand.add(crys, bulbs);
  const glowGeo = new THREE.BufferGeometry(); glowGeo.setAttribute('position', new THREE.BufferAttribute(glowP, 3)); glowGeo.setAttribute('color', new THREE.BufferAttribute(glowC, 3));
  const glowTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({ size: .07, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  chand.add(glow);
  // its light
  scene.add(new THREE.HemisphereLight(0x6a5aa8, 0x140a12, .3));
  const heart = new THREE.PointLight(0xffb347, 3, 2.6, 1.5); heart.position.set(CH.x, CH.y - .22, CH.z); scene.add(heart);
  const key = new THREE.SpotLight(0xfff0dd, 7, 3, .62, .75, 1.5);
  key.position.set(CH.x, CH.y - .37, CH.z + .05); key.target.position.set(0, FY + .3, -.85);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.camera.near = .1; key.shadow.camera.far = 3;
  scene.add(key, key.target);
  const pink = new THREE.PointLight(0xff4f9a, 1.4, 2, 1.6); pink.position.set(-.38, FY + .9, -BD + .12); scene.add(pink);
  const teal = new THREE.PointLight(0x3fd4ff, 1.4, 2, 1.6); teal.position.set(.38, FY + .9, -BD + .12); scene.add(teal);
  // dust in the air, catching the light
  const dn = 160, dp = new Float32Array(dn * 3);
  for (let i = 0; i < dn; i++) { dp[i * 3] = (R() - .5) * BW; dp[i * 3 + 1] = FY + R() * BH; dp[i * 3 + 2] = -R() * BD; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe9cc, size: .006, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  /* ── THE DJ: a little clay buddy (12-11, Eric: "a cartoon character … nothing
     scary") — an original claymation figure, not anyone's character: a
     lavender bean of a body, a round head with a curl on top, big googly eyes
     that follow YOU (the eye moves when you tilt), a smile, rosy cheeks, teal
     headphones, and bendy noodle arms (a chain of clay beads along a curve)
     reaching for the decks. On the beat it squashes and stretches like clay,
     nods, sways, blinks now and then, and sometimes throws an arm up. ── */
  const clayTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${R() * .12})`; g.beginPath(); g.arc(R() * w, R() * h, .5 + R() * 2.2, 0, 6.283); g.fill(); } });
  clayTex.colorSpace = THREE.NoColorSpace; clayTex.wrapS = clayTex.wrapT = THREE.RepeatWrapping;
  const clay = new THREE.MeshStandardMaterial({ color: 0xb9a6f2, roughness: .62, metalness: 0, bumpMap: clayTex, bumpScale: .6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1720, roughness: .4 });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .25 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff8fb1, roughness: .7, transparent: true, opacity: .8 });
  const phonesMat = new THREE.MeshStandardMaterial({ color: 0x24222c, roughness: .35, metalness: .4 });
  const ZB = -.98;                                           // where it stands
  const bud = new THREE.Group(); bud.position.set(0, FY + .3, ZB); scene.add(bud);
  const cast = o => { o.castShadow = true; o.receiveShadow = true; return o; };
  const body = cast(new THREE.Mesh(new THREE.CapsuleGeometry(.115, .2, 8, 20), clay)); body.position.y = .16; bud.add(body);
  const headG = new THREE.Group(); headG.position.y = .4; bud.add(headG);
  const head = cast(new THREE.Mesh(new THREE.SphereGeometry(.1, 28, 20), clay)); head.scale.set(1.05, 1.12, .98); headG.add(head);
  const curl = cast(new THREE.Mesh(new THREE.TorusGeometry(.025, .011, 8, 20, Math.PI * 1.6), clay)); curl.position.set(.01, .118, 0); curl.rotation.set(0, Math.PI / 2, .6); headG.add(curl);
  const eyes = [], pupils = [];
  [-.038, .038].forEach(x => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.031, 18, 14), white); e.position.set(x, .02, .082); headG.add(e); eyes.push(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(.014, 12, 10), dark); p.position.set(x, .02, .108); headG.add(p); pupils.push(p);
    const c = new THREE.Mesh(new THREE.SphereGeometry(.018, 12, 8), cheekMat); c.scale.set(1, .6, .35); c.position.set(x * 1.75, -.03, .085); headG.add(c);
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.026, .006, 8, 20, Math.PI), dark); smile.position.set(0, -.035, .095); smile.rotation.z = Math.PI; headG.add(smile);
  const band = cast(new THREE.Mesh(new THREE.TorusGeometry(.112, .009, 8, 30, Math.PI), phonesMat)); band.position.y = .01; headG.add(band);
  [-.112, .112].forEach(x => {
    const cup = cast(new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .026, 20), phonesMat)); cup.rotation.z = Math.PI / 2; cup.position.set(x, -.005, 0); headG.add(cup);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.028, .003, 6, 24), glowTeal); ring.rotation.y = Math.PI / 2; ring.position.set(x + Math.sign(x) * .014, -.005, 0); headG.add(ring);
  });
  // the noodle arms: beads along a curve, one draw each
  const NB = 14, bead = new THREE.SphereGeometry(.024, 12, 10);
  const arms = [0, 1].map(() => { const im = new THREE.InstancedMesh(bead, clay, NB + 1); im.castShadow = true; im.frustumCulled = false; scene.add(im); return im; });
  const mitt = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _qI = new THREE.Quaternion();
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
  function noodle(im, S, C, T) {
    curve.v0.copy(S); curve.v1.copy(C); curve.v2.copy(T);
    for (let i = 0; i <= NB; i++) {
      curve.getPoint(i / NB, _v);
      const sc = i === NB ? 1.45 : 1 - i / NB * .12;           // a mitten of a hand at the end
      mitt.compose(_v, _qI, _s.set(sc, sc, sc)); im.setMatrixAt(i, mitt);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ── looking in: gyroscope (re-centring slowly) + drag ──
  let nb = null, ng = null, dragX = 0, dragY = 0, last = null, ex = 0, ey = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
  cv.addEventListener('pointermove', e => { if (!last) return; dragX = Math.max(-1.2, Math.min(1.2, dragX - (e.clientX - last[0]) / Wp * 2.4)); dragY = Math.max(-1.5, Math.min(1.5, dragY + (e.clientY - last[1]) / Hp * 3)); last = [e.clientX, e.clientY]; });
  const up = () => { last = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const clock = new THREE.Clock(), D2R = Math.PI / 180;
  let raf = 0, disposed = false, lvl = 0, hype = 0, nextHype = 5, ledT = 0, rightOn = 0, blink = 0, nextBlink = 2;
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), S = new THREE.Vector3(), Cc = new THREE.Vector3(), col = new THREE.Color(), camLocal = new THREE.Vector3();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
    const raw = level ? level() : 0;
    lvl += (raw - lvl) * .3;
    const ph = t * 124 / 60 * Math.PI * 2;
    const kick = raw > 0 ? Math.max(0, lvl - .22) * 2 : Math.pow(.5 + .5 * Math.cos(ph), 6) * .4;
    // the eye: gyro tilt (relative to a slowly re-centring neutral), or drag
    let tx = dragX, ty = dragY;
    if (gyro && gyro.on && gyro.b != null) {
      if (nb == null) { nb = gyro.b; ng = gyro.g; }
      nb += (gyro.b - nb) * Math.min(1, dt / 6); ng += (gyro.g - ng) * Math.min(1, dt / 6);
      tx += Math.sin((gyro.g - ng) * D2R) * D * 1.1;
      ty += -Math.sin((gyro.b - nb) * D2R) * D * 1.1;
    }
    tx = Math.max(-1.3, Math.min(1.3, tx)); ty = Math.max(-1.7, Math.min(1.7, ty));
    ex += (tx - ex) * .18; ey += (ty - ey) * .18;
    setEye(ex, ey);
    // the chandelier: each tier a step apart in the palette, drifting; everything swells on the kick
    for (let k = 0; k < nC; k++) {
      palAt(t * .05 + tierOf[k] * .25 + k * .004, col);
      const b = .55 + .45 * Math.sin(t * 2.2 + k * .9) * .5 + kick * 1.1;
      crys.setColorAt(k, col.clone().multiplyScalar(.6 + b * .8));
      bulbs.setColorAt(k, col.clone().lerp(new THREE.Color(1, .95, .85), .6).multiplyScalar(1 + kick));
      glowC[k * 3] = col.r * b; glowC[k * 3 + 1] = col.g * b; glowC[k * 3 + 2] = col.b * b;
    }
    crys.instanceColor.needsUpdate = true; bulbs.instanceColor.needsUpdate = true; glowGeo.attributes.color.needsUpdate = true;
    palAt(t * .05 + .25, heart.color); heart.intensity = 2.4 + kick * 5;
    palAt(t * .05 + .1, col); key.color.copy(col).lerp(new THREE.Color(1, .95, .88), .55); key.intensity = 6 + kick * 4;
    chand.rotation.y += dt * .08;
    // the room
    ledT += dt; if (((ledT * 20) | 0) !== (((ledT - dt) * 20) | 0)) paintLED(t, kick);
    pink.intensity = 1 + kick * 2.5; teal.intensity = 1 + kick * 2.5 * (.5 + .5 * Math.sin(t * .7));
    platters.forEach(p => { p.rotation.y -= dt * 3.5; });
    dust.rotation.y += dt * .02;
    // the clay DJ: squash + stretch on the beat, a nod, a sway, a blink; noodle arms on the decks
    const nod = Math.sin(ph), sway = Math.sin(ph / 2), sq = Math.pow(Math.abs(Math.cos(ph / 2)), 4);
    bud.scale.set(1 + sq * .05, 1 - sq * .06, 1 + sq * .05);
    bud.rotation.z = sway * .05; bud.position.x = sway * .01;
    headG.rotation.x = .08 + nod * .14 * (.6 + kick); headG.rotation.z = -sway * .06;
    if (t > nextBlink) { blink = 1; nextBlink = t + 2 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt * 7);
    const eyeY = 1 - Math.sin(Math.min(1, blink) * Math.PI) * .9;
    eyes.forEach(e => e.scale.set(1, eyeY, 1)); pupils.forEach(p => p.scale.set(1, eyeY, 1));
    // the googly eyes follow you
    bud.updateMatrixWorld(true);
    camLocal.copy(camera.position); headG.worldToLocal(camLocal);
    pupils.forEach((p, i) => { const e = eyes[i].position; _v.copy(camLocal).sub(e).normalize(); p.position.copy(e).addScaledVector(_v, .026); });
    // the arms
    if (t > nextHype) { hype = 1; nextHype = t + 6 + Math.random() * 6; }
    hype = Math.max(0, hype - dt / 2);
    const up2 = Math.sin(Math.min(1, hype * 1.3) * Math.PI / 2);
    rightOn += ((Math.floor(t / 2.6) % 2 ? 1 : 0) - rightOn) * Math.min(1, dt * 5);
    const top = BOOTH.top + .04;
    // its left arm (on OUR right: it faces us) spins the right-hand deck; its right arm works the other deck / the mixer
    tL.set(.15 + Math.cos(t * 3) * .02, top, BOOTH.z + .01 + Math.sin(t * 3) * .02);
    tR.set(-.15 + rightOn * .14 + Math.sin(t * 2) * .01, top, BOOTH.z - .01);
    if (up2 > .01) tR.lerp(_s.set(-.2, FY + 1.02, ZB + .05), up2);
    [[arms[0], .105, tL], [arms[1], -.105, tR]].forEach(([im, sx, T]) => {
      S.set(sx * bud.scale.x, .28 * bud.scale.y, .02); bud.localToWorld(S);
      Cc.copy(S).lerp(T, .5); Cc.x += Math.sign(sx) * .09; Cc.y -= .05;   // the elbow-ish bend, out to the side
      noodle(im, S, Cc, T);
    });
    renderer.render(scene, camera);
  }
  paintLED(0, 0);
  frame();
  ov.classList.add('dj-in');
  return {
    dispose() {
      disposed = true; cancelAnimationFrame(raf);
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach(mm => { Object.values(mm).forEach(v => { if (v && v.isTexture) v.dispose(); }); mm.dispose(); });
      });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      cv.remove();
    },
  };
}
