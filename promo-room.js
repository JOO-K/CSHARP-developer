/* ════════════════════════════════════════════════════════════════════════════
   ILLENIUM · SKYFIRE — THE EXPERIENCE (csharpdeveloper, 12-11, round 4)
   Eric: "a tiny room the size of your phone … a miniature DJ in your hand",
   then "keep the light white / grey … the chandelier is off — make the walls
   undulate like a pixel grid with the music, the back wall still the LED wall
   but showing Illenium videos, with the Illenium text in the centre, a
   pre-save, the album and tour dates … a real person, a low-poly PS2 model".

   THE BOX: the screen IS the opening of a little room behind the glass, exactly
   the screen's size, BD deep, seen through an off-axis ("window") projection
   whose eye moves with the gyroscope (re-centring slowly) or a drag.

   THE WALLS: both side walls and the ceiling are PIXEL GRIDS — one
   InstancedMesh of tiles each — rippling in white and grey with the music: a
   wave rolls out from the screen, the kick pushes tiles out and lights them.
   Light is neutral: a white key spot with soft shadows + grey fills.

   THE BACK WALL: an LED screen (canvas texture under an LED-dot mask) playing
   footage — images/mk/illenium.mp4 if Eric drops in a clip he has the right
   to use (muted, looping), else a slow drifting slideshow of his Deezer photo
   + album covers. Over it, sharp: ILLENIUM, SKYFIRE, the date, the tour dates
   (MOCK) and a PRE-SAVE you can TAP on the wall (a raycast onto the screen).

   THE DJ: images/mk/dj.glb if Eric drops one in (any rigged human; auto-scaled,
   posed if its arm bones are found), else three.js's Xbot robot (the grey
   mannequin from its examples, Mixamo rig, hot-linked from jsDelivr — demo only). Posed by hand each frame: lean, nod
   and sway on the beat, TWO-BONE IK arms onto the decks / mixer, a hand up now
   and then. three.js r170 via the import map in index.html.
   ════════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DJ_LOCAL = 'images/mk/dj.glb';
const DJ_FALLBACK = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb';   // 12-11, Eric: "let's just use the robot" (three.js's Xbot: same Mixamo rig, untextured)
const VIDEO_LOCAL = 'images/mk/illenium.mp4';
const TOUR = [['04.17', 'LAS VEGAS'], ['04.24', 'DENVER'], ['05.01', 'CHICAGO'], ['05.08', 'NEW YORK'], ['05.15', 'TORONTO'], ['05.22', 'LOS ANGELES']];

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  if (paint) paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = c; return t;
}
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const exists = url => fetch(url, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => false);
const loadImg = src => new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

export function openRoom(ov, { gyro, level, media, onPresave }) {
  const Wp = ov.clientWidth || innerWidth, Hp = ov.clientHeight || innerHeight;
  const PR = Math.min(1.5, devicePixelRatio || 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR); renderer.setSize(Wp, Hp);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'ilx-cv';
  ov.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  let disposed = false;

  // ── the box: exactly the screen, BD deep ──
  const BW = 1, BH = Hp / Wp, BD = 1.7, D = 3.0;
  const FY = -BH / 2;
  const camera = new THREE.PerspectiveCamera(50, Wp / Hp, 0.05, 30);
  function setEye(ex, ey) {
    camera.position.set(ex, ey, D); camera.quaternion.identity(); camera.updateMatrixWorld(true);
    const n = 0.05, k = n / D;
    camera.projectionMatrix.makePerspective((-BW / 2 - ex) * k, (BW / 2 - ex) * k, (BH / 2 - ey) * k, (-BH / 2 - ey) * k, n, 30);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  setEye(0, 0);

  const R = rng(77);
  const floorTex = canvasTex(256, 256, (g, w, h) => {   // polished grey concrete
    g.fillStyle = '#2c2c30'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${R() * .05})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  }); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .35, metalness: .1, color: 0xa2a2a8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FY, -BD / 2); floor.receiveShadow = true; scene.add(floor);
  // a dark shell behind the pixel tiles
  const shell = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 1 });
  { const l = new THREE.Mesh(new THREE.PlaneGeometry(BD, BH), shell); l.rotation.y = Math.PI / 2; l.position.set(-BW / 2 - .001, 0, -BD / 2); scene.add(l); }
  { const r = new THREE.Mesh(new THREE.PlaneGeometry(BD, BH), shell); r.rotation.y = -Math.PI / 2; r.position.set(BW / 2 + .001, 0, -BD / 2); scene.add(r); }
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD), shell); c.rotation.x = Math.PI / 2; c.position.set(0, BH / 2 + .001, -BD / 2); scene.add(c); }

  /* ── THE PIXEL WALLS: side walls + ceiling, tiles that ripple with the music ── */
  const TILE = BW / 12, GAP = .86;
  const tileGeo = new THREE.BoxGeometry(TILE * GAP, TILE * GAP, .012);
  const tileMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const walls = [];
  function pixelWall(cols, rows, place) {          // place(i, j, o): each tile faces into the room along its local +Z
    const im = new THREE.InstancedMesh(tileGeo, tileMat, cols * rows);
    const base = [], o = new THREE.Object3D();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { place(i, j, o); base.push({ p: o.position.clone(), q: o.quaternion.clone(), n: new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion), u: i / cols, v: j / rows }); }
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.setColorAt(0, new THREE.Color());
    scene.add(im); walls.push({ im, base });
  }
  const nz = Math.round(BD / TILE), ny = Math.round(BH / TILE), nx = Math.round(BW / TILE);
  pixelWall(nz, ny, (i, j, o) => { o.position.set(-BW / 2 + .007, FY + (j + .5) * BH / ny, -(i + .5) * BD / nz); o.rotation.set(0, Math.PI / 2, 0); });
  pixelWall(nz, ny, (i, j, o) => { o.position.set(BW / 2 - .007, FY + (j + .5) * BH / ny, -(i + .5) * BD / nz); o.rotation.set(0, -Math.PI / 2, 0); });
  pixelWall(nx, nz, (i, j, o) => { o.position.set(-BW / 2 + (i + .5) * BW / nx, BH / 2 - .007, -(j + .5) * BD / nz); o.rotation.set(Math.PI / 2, 0, 0); });
  const _o = new THREE.Object3D(), _col = new THREE.Color();
  function rippleWalls(t, lv) {
    walls.forEach((w, wi) => {
      w.base.forEach((b, k) => {
        const d = Math.hypot(b.p.y, b.p.z + BD) + (wi === 2 ? Math.abs(b.p.x) * .6 : 0);   // a ripple rolling out from the screen
        const wave = .5 + .5 * Math.sin(t * 2.1 - d * 5.5);
        const grain = .5 + .5 * Math.sin(b.u * 31 + b.v * 17 + t * .7);
        const v = Math.pow(wave, 3) * (.35 + lv * 1.4) + grain * .04;
        _o.position.copy(b.p).addScaledVector(b.n, v * .028); _o.quaternion.copy(b.q); _o.scale.set(1, 1, 1); _o.updateMatrix();
        w.im.setMatrixAt(k, _o.matrix);
        const g = Math.min(1, .07 + v * .85);
        w.im.setColorAt(k, _col.setRGB(g, g, g * 1.02));
      });
      w.im.instanceMatrix.needsUpdate = true; w.im.instanceColor.needsUpdate = true;
    });
  }

  /* ── THE BACK WALL: LED screen with his footage + the release, sharp, in the middle ── */
  const SW = 540, SH = Math.round(540 * BH);
  const screenTex = canvasTex(SW, SH);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, 0, -BD); scene.add(screen);
  const sg = screenTex.userData.canvas.getContext('2d');
  const dots = document.createElement('canvas'); dots.width = 6; dots.height = 6;
  { const g = dots.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, 6, 6); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(3, 3, 2.3, 0, 6.283); g.fill(); }
  const dotPat = sg.createPattern(dots, 'repeat');
  let video = null, slides = [], presaved = false;
  const PS = { x: SW / 2 - 110, y: SH * .5 + 190, w: 220, h: 54 };   // the PRE-SAVE button (canvas px)
  exists(VIDEO_LOCAL).then(ok => {
    if (!ok || disposed) return;
    video = document.createElement('video'); video.src = VIDEO_LOCAL; video.muted = true; video.loop = true; video.playsInline = true; video.setAttribute('playsinline', '');
    video.play().catch(() => {});
  });
  Promise.resolve(media).then(list => Promise.all((list || []).map(loadImg))).then(imgs => { slides = imgs.filter(Boolean); });
  const sp = v => { try { sg.letterSpacing = v; } catch (e) {} };
  function paintScreen(t, lv) {
    const g = sg;
    g.fillStyle = '#050506'; g.fillRect(0, 0, SW, SH);
    const cover = (img, iw, ih, zoom, px, py, a) => {
      const s = Math.max(SW / iw, SH / ih) * zoom, w = iw * s, h = ih * s;
      g.globalAlpha = a; g.drawImage(img, (SW - w) / 2 + px, (SH - h) / 2 + py, w, h); g.globalAlpha = 1;
    };
    try {
      if (video && video.readyState >= 2) cover(video, video.videoWidth, video.videoHeight, 1.02 + lv * .03, 0, 0, .9);
      else if (slides.length) {
        const per = 6, k = Math.floor(t / per), f = (t % per) / per, a = slides[k % slides.length], b = slides[(k + 1) % slides.length];
        cover(a, a.width, a.height, 1.08 + f * .12, Math.sin(k * 1.7) * 18 * f, Math.cos(k * 2.3) * 14 * f, .85);
        if (f > .8 && b) cover(b, b.width, b.height, 1.08, 0, 0, (f - .8) / .2 * .85);
      }
    } catch (e) {}
    g.fillStyle = `rgba(0,0,0,${.42 - lv * .12})`; g.fillRect(0, 0, SW, SH);
    g.fillStyle = dotPat; g.fillRect(0, 0, SW, SH);
    // the release, in the middle
    const cy = SH * .5;
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
    sp('22px'); g.font = '400 44px "Michroma", "DM Sans", sans-serif'; g.fillText('ILLENIUM', SW / 2 + 11, cy - 150);
    sp('8px'); g.font = '400 20px "Michroma", "DM Sans", sans-serif'; g.globalAlpha = .9; g.fillText('SKYFIRE', SW / 2 + 4, cy - 104);
    sp('4px'); g.font = '700 13px "DM Sans", sans-serif'; g.globalAlpha = .7; g.fillText('THE NEW ALBUM · 03.13.27', SW / 2 + 2, cy - 78); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(SW / 2 - 90, cy - 56, 180, 1);
    g.fillStyle = '#fff'; sp('3px'); g.font = '700 12px "DM Sans", sans-serif'; g.globalAlpha = .75; g.fillText("SKYFIRE TOUR '27", SW / 2 + 1, cy - 30); g.globalAlpha = 1;
    TOUR.forEach(([d, c], i) => {
      const y = cy + i * 26;
      g.textAlign = 'right'; sp('1px'); g.font = '400 14px "Michroma", "DM Sans", sans-serif'; g.fillText(d, SW / 2 - 18, y);
      g.textAlign = 'left'; sp('3px'); g.font = '700 13px "DM Sans", sans-serif'; g.fillText(c, SW / 2 + 6, y);
    });
    g.shadowBlur = 0; g.textAlign = 'center';
    g.fillStyle = presaved ? '#fff' : 'rgba(255,255,255,.08)'; g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.beginPath(); if (g.roundRect) g.roundRect(PS.x, PS.y, PS.w, PS.h, PS.h / 2); else g.rect(PS.x, PS.y, PS.w, PS.h); g.fill(); g.stroke();
    g.fillStyle = presaved ? '#0b0a10' : '#fff'; sp('6px'); g.font = '400 15px "Michroma", "DM Sans", sans-serif'; g.fillText(presaved ? 'PRE-SAVED ✓' : 'PRE-SAVE', SW / 2 + 3, PS.y + PS.h / 2 + 6);
    g.globalAlpha = .4; sp('3px'); g.font = '700 9px "DM Sans", sans-serif'; g.fillText('MOCKUP · FICTIONAL RELEASE', SW / 2 + 1, PS.y + PS.h + 30); g.globalAlpha = 1; sp('0px');
    screenTex.needsUpdate = true;
  }

  // ── the booth ──
  const DJH = 0.95;
  const BOOTH = { z: -.76, top: FY + DJH * .6, w: .58, d: .2 };   // sized to a person's reach (arms ≈ .29 here; tested)
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: .5, metalness: .35 });
  const frontTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#121214'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '400 54px "Michroma", "DM Sans", sans-serif';
    try { g.letterSpacing = '18px'; } catch (e) {}
    g.fillText('ILLENIUM', w / 2 + 9, h / 2 + 18);
  });
  const frontMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: .5, metalness: .35, emissive: 0xffffff, emissiveMap: frontTex, emissiveIntensity: 1.1 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const bh = BOOTH.top - FY;
  box(BOOTH.w, bh, BOOTH.d, [boothMat, boothMat, boothMat, boothMat, frontMat, boothMat], 0, FY + bh / 2, BOOTH.z);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x232327, roughness: .4, metalness: .5 });
  const glowW = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const platters = [];
  [-.15, .15].forEach(x => {
    box(.13, .018, .15, deckMat, x, BOOTH.top + .009, BOOTH.z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .008, 32), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .3, metalness: .6 }));
    p.position.set(x, BOOTH.top + .022, BOOTH.z + .015); p.castShadow = true; scene.add(p); platters.push(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.054, .0025, 6, 40), glowW); ring.rotation.x = Math.PI / 2; ring.position.set(x, BOOTH.top + .027, BOOTH.z + .015); scene.add(ring);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(.012, .004, .004), glowW); dot.position.set(0, .006, .042); p.add(dot);
  });
  box(.1, .022, .15, deckMat, 0, BOOTH.top + .011, BOOTH.z);
  for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .01, 10), glowW); k.position.set(-.036 + i * .024, BOOTH.top + .026, BOOTH.z - .03); scene.add(k); }

  // ── light: neutral white + grey ──
  scene.add(new THREE.HemisphereLight(0xe8eaf0, 0x202024, .45));
  const key = new THREE.SpotLight(0xffffff, 8, 4, .55, .7, 1.6);
  key.position.set(.15, BH / 2 - .05, -.3); key.target.position.set(0, FY + DJH * .7, -.92);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.camera.near = .2; key.shadow.camera.far = 4;
  scene.add(key, key.target);
  const back = new THREE.PointLight(0xdfe4ff, 1.6, 2.4, 1.6); back.position.set(0, FY + DJH * 1.1, -BD + .2); scene.add(back);   // the LED wall's spill: a rim on the DJ
  const fill = new THREE.PointLight(0xffffff, .6, 3, 1.6); fill.position.set(0, 0, .3); scene.add(fill);
  const dn = 140, dp = new Float32Array(dn * 3);
  for (let i = 0; i < dn; i++) { dp[i * 3] = (R() - .5) * BW * .9; dp[i * 3 + 1] = FY + R() * BH; dp[i * 3 + 2] = -R() * BD; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffffff, size: .006, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // ── the DJ ──
  const dj = { root: null, b: {}, rest: {}, len: {} };
  exists(DJ_LOCAL).then(ok => new GLTFLoader().load(ok ? DJ_LOCAL : DJ_FALLBACK, gltf => {
    if (disposed) return;
    const m = gltf.scene;
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const bb = new THREE.Box3().setFromObject(m), s = DJH / (bb.max.y - bb.min.y);
    m.scale.multiplyScalar(s); m.position.set(0, FY - bb.min.y * s, -.98); dj.y0 = m.position.y;
    scene.add(m); dj.root = m;
    const find = re => { let r = null; m.traverse(o => { if (!r && o.isBone && re.test(o.name)) r = o; }); return r; };
    Object.assign(dj.b, {   // Mixamo names first, then common Blender / Unity ones
      hips: find(/(Hips|pelvis)$/i), spine: find(/(Spine|spine_01|spine\.001)$/i), spine2: find(/(Spine2|spine_03|chest)$/i), neck: find(/(Neck|neck_01)$/i), head: find(/(Head|head)$/),
      lArm: find(/(LeftArm|upperarm_l|UpperArm[._]?L|upper_arm\.L)$/i), lFore: find(/(LeftForeArm|lowerarm_l|LowerArm[._]?L|forearm\.L)$/i), lHand: find(/(LeftHand|hand_l|Hand[._]?L|hand\.L)$/i),
      rArm: find(/(RightArm|upperarm_r|UpperArm[._]?R|upper_arm\.R)$/i), rFore: find(/(RightForeArm|lowerarm_r|LowerArm[._]?R|forearm\.R)$/i), rHand: find(/(RightHand|hand_r|Hand[._]?R|hand\.R)$/i),
    });
    Object.entries(dj.b).forEach(([k, b]) => { if (b) dj.rest[k] = b.quaternion.clone(); });
    m.updateMatrixWorld(true);
    const wp = b => b.getWorldPosition(new THREE.Vector3());
    if (dj.b.lArm && dj.b.lFore && dj.b.lHand && dj.b.rArm && dj.b.rFore && dj.b.rHand) { dj.len.a = wp(dj.b.lArm).distanceTo(wp(dj.b.lFore)); dj.len.b = wp(dj.b.lFore).distanceTo(wp(dj.b.lHand)); }
    ov.classList.add('dj-in');
  }, undefined, err => console.warn('dj model', err)));

  // pose helpers: rotate a bone so its child lands on a world point (keeps its twist)
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
  function aim(bone, child, target) {
    bone.getWorldPosition(_a); child.getWorldPosition(_b);
    const cur = _b.sub(_a).normalize(), des = _c.copy(target).sub(_a).normalize();
    _q.setFromUnitVectors(cur, des);
    bone.getWorldQuaternion(_q2); _q.multiply(_q2);
    bone.parent.getWorldQuaternion(_q3); bone.quaternion.copy(_q3.invert().multiply(_q));
    bone.updateMatrixWorld(true);
  }
  // two-bone IK: shoulder → elbow → hand onto T, the elbow bent toward the pole
  const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
  function reach(arm, fore, hand, T, pole) {
    arm.getWorldPosition(_S);
    const a = dj.len.a, b = dj.len.b;
    _d.copy(T).sub(_S); let dist = _d.length(); _d.normalize();
    dist = Math.min(dist, (a + b) * .999);
    const cosA = Math.max(-1, Math.min(1, (a * a + dist * dist - b * b) / (2 * a * dist))), sinA = Math.sqrt(1 - cosA * cosA);
    _p.copy(pole).sub(_S); _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _E.copy(_S).addScaledVector(_d, a * cosA).addScaledVector(_p, a * sinA);
    aim(arm, fore, _E); aim(fore, hand, T);
  }
  const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

  // ── looking in: gyroscope (re-centring slowly) + drag; a TAP on the wall's PRE-SAVE presses it ──
  let nb = null, ng = null, dragX = 0, dragY = 0, last = null, start = null, ex = 0, ey = 0;
  const cv = renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  cv.addEventListener('pointerdown', e => { last = start = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
  cv.addEventListener('pointermove', e => { if (!last) return; dragX = Math.max(-1.2, Math.min(1.2, dragX - (e.clientX - last[0]) / Wp * 2.4)); dragY = Math.max(-1.5, Math.min(1.5, dragY + (e.clientY - last[1]) / Hp * 3)); last = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => {
    const s0 = start; last = start = null;
    if (!s0 || Math.hypot(e.clientX - s0[0], e.clientY - s0[1]) > 8) return;
    const r = cv.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(screen)[0]; if (!hit || !hit.uv) return;
    const x = hit.uv.x * SW, y = (1 - hit.uv.y) * SH;
    if (x > PS.x - 10 && x < PS.x + PS.w + 10 && y > PS.y - 10 && y < PS.y + PS.h + 10) { presaved = !presaved; if (onPresave) onPresave(presaved); }
  });
  cv.addEventListener('pointercancel', () => { last = start = null; });

  const clock = new THREE.Clock(), D2R = Math.PI / 180;
  let raf = 0, lvl = 0, hype = 0, nextHype = 5, scrT = 0, rightOn = 0;
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), poleL = new THREE.Vector3(), poleR = new THREE.Vector3(), up3 = new THREE.Vector3();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
    const raw = level ? level() : 0;
    lvl += (raw - lvl) * .3;
    const ph = t * 124 / 60 * Math.PI * 2;
    const kick = raw > 0 ? Math.max(0, lvl - .22) * 2 : Math.pow(.5 + .5 * Math.cos(ph), 6) * .4;
    // the eye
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
    // the room on the music
    rippleWalls(t, kick);
    scrT += dt; if (((scrT * 24) | 0) !== (((scrT - dt) * 24) | 0)) paintScreen(t, kick);
    back.intensity = 1.2 + kick * 2.2; key.intensity = 7.5 + kick * 2;
    platters.forEach(p => { p.rotation.y -= dt * 3.5; });
    dust.rotation.y += dt * .02;
    // the DJ
    if (dj.root) {
      const nod = Math.sin(ph), sway = Math.sin(ph / 2);
      dj.root.position.y = dj.y0 + Math.abs(nod) * .006;
      const set = (k, q) => { const b = dj.b[k]; if (b) b.quaternion.copy(dj.rest[k]).multiply(q); };
      set('hips', Q(0, sway * .06, 0));
      set('spine', Q(.18 + Math.abs(nod) * .03, 0, sway * .035));
      set('spine2', Q(.12, 0, 0));
      set('neck', Q(.05, 0, 0));
      set('head', Q(.18 + nod * .16 * (.6 + kick), sway * .08, 0));
      ['lArm', 'lFore', 'lHand', 'rArm', 'rFore', 'rHand'].forEach(k => set(k, new THREE.Quaternion()));
      dj.root.updateMatrixWorld(true);
      if (dj.len.a) {
        if (t > nextHype) { hype = 1; nextHype = t + 7 + Math.random() * 6; }
        hype = Math.max(0, hype - dt / 2.2);
        const up2 = Math.sin(Math.min(1, hype * 1.3) * Math.PI / 2);
        rightOn += ((Math.floor(t / 2.6) % 2 ? 1 : 0) - rightOn) * Math.min(1, dt * 5);
        const top = BOOTH.top + .035;
        // the DJ faces us: their LEFT hand is on OUR right
        tL.set(.15 + Math.cos(t * 3) * .018, top, BOOTH.z + Math.sin(t * 3) * .018);
        tR.set(-.15 + rightOn * .14 + Math.sin(t * 2) * .01, top, BOOTH.z - .02);
        if (up2 > .01) tR.lerp(up3.set(-.16, FY + DJH * 1.12, -.9), up2);
        poleL.set(.6, FY + DJH * .4, -1.4); poleR.set(-.6, FY + DJH * .4, -1.4);
        reach(dj.b.lArm, dj.b.lFore, dj.b.lHand, tL, poleL);
        reach(dj.b.rArm, dj.b.rFore, dj.b.rHand, tR, poleR);
      }
    }
    renderer.render(scene, camera);
  }
  paintScreen(0, 0); rippleWalls(0, 0);
  frame();
  return {
    dispose() {
      disposed = true; cancelAnimationFrame(raf);
      if (video) { try { video.pause(); video.removeAttribute('src'); video.load(); } catch (e) {} }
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
