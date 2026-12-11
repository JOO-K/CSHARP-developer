/* ════════════════════════════════════════════════════════════════════════════
   ILLENIUM · SKYFIRE — THE EXPERIENCE (csharpdeveloper, 12-11)
   Eric: "a cool room … that contains a person DJing inside the room, one of
   those infinity mirror rooms that goes on and on like Yayoi Kusama … three.js
   with realistic lighting and assets if possible, lightweight though".

   Loaded only when ENTER EXPERIENCE is tapped (promos.js openRoom), with
   three.js from jsDelivr. How it stays light on a phone:
   · THE MIRRORS ARE GEOMETRY, not render passes. A mirror room shows its own
     contents reflected in every wall, floor and ceiling, again and again. So
     the room is one 6 × 6 × 3.2 m CELL, and every neighbouring cell holds a
     MIRRORED copy (odd cells flipped on that axis), each bounce ~20% darker —
     exactly what two facing mirrors give you, with no reflection renders.
   · THE LANTERNS (Kusama's hanging lights) are ONE draw: a Points cloud of
     ~64 per cell × 11 × 11 × 5 cells, a sprite shader drawing a bright core
     and a soft halo (so it reads as bloom without a bloom pass). They breathe,
     a wave rolls out through the infinity, and they pulse with the music.
   · THE DJ + booth: a figure built from primitives, merged into 7 meshes, lit
     by a small RIM shader (a dark silhouette edged in the lanterns' colour —
     what a person looks like in a room of lights) — cheap, and correct in the
     mirrored copies too, where real lights wouldn't reach. Copies only in the
     nearest cells (the far ones are lights alone).
   · LOOKING ROUND: the gyroscope (DeviceOrientation → quaternion, as three's
     old DeviceOrientationControls did, zeroed to face the DJ), drag as well.
   · The music: his real Deezer preview through an analyser (promos.js), whose
     low end drives the pulse and the DJ's nod.
   ════════════════════════════════════════════════════════════════════════════ */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const RW = 6, RD = 6, RH = 3.2;            // the room cell (metres)
const NC = 5, KC = 2;                      // mirrored cells out to ±NC across, ±KC up/down
const PALETTE = [0xffb347, 0xff5f7e, 0xd65bff, 0x4fd1ff, 0xfff1c4, 0xff8a3d];

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// a cell's mirror transform: odd cells are flipped on that axis
const mx = (i, x) => (i & 1 ? i * RW - x : i * RW + x);
const mz = (j, z) => (j & 1 ? j * RD - z : j * RD + z);
const my = (k, y) => (k & 1 ? k * RH + (RH - y) : k * RH + y);
const flip = n => ((n & 1) ? -1 : 1);

// merge geometries (each with its own matrix) into one non-indexed BufferGeometry
function merge(parts) {
  const pos = [], nor = [];
  parts.forEach(([g, m]) => {
    const ng = (g.index ? g.toNonIndexed() : g.clone()); ng.applyMatrix4(m);
    pos.push(ng.attributes.position.array); nor.push(ng.attributes.normal.array);
  });
  const cat = arrs => { const n = arrs.reduce((s, a) => s + a.length, 0), out = new Float32Array(n); let o = 0; arrs.forEach(a => { out.set(a, o); o += a.length; }); return out; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3));
  return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

export function openRoom(ov, { gyro, level }) {
  const W = ov.clientWidth || innerWidth, H = ov.clientHeight || innerHeight;
  const PR = Math.min(1.5, devicePixelRatio || 1);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'ilx-cv';
  ov.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010103);
  const camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 260);
  camera.position.set(0, 1.55, 1.9);
  const disposables = [];
  const keep = x => (disposables.push(x), x);

  /* ── THE LANTERNS ── */
  const R = rng(1313), N = 64, base = [];
  while (base.length < N) {
    const x = (R() - .5) * (RW - .5), z = (R() - .5) * (RD - .5), y = 0.95 + R() * (RH - 1.25);
    if (Math.abs(x) < 1.3 && z < -0.4 && z > -2.6 && y < 2.1) continue;          // keep the DJ clear
    if (Math.hypot(x, z - 1.9) < 0.75) continue;                                  // and the visitor
    base.push({ x, y, z, c: new THREE.Color(PALETTE[Math.floor(R() * PALETTE.length)]), ph: R() * 6.283 });
  }
  const cells = (2 * NC + 1) * (2 * NC + 1) * (2 * KC + 1), total = cells * N;
  const P = new Float32Array(total * 3), C = new Float32Array(total * 3), PH = new Float32Array(total), AT = new Float32Array(total);
  let o = 0;
  for (let i = -NC; i <= NC; i++) for (let j = -NC; j <= NC; j++) for (let k = -KC; k <= KC; k++) {
    const att = Math.pow(0.8, Math.abs(i) + Math.abs(j) + Math.abs(k));
    for (const L of base) {
      P[o * 3] = mx(i, L.x); P[o * 3 + 1] = my(k, L.y); P[o * 3 + 2] = mz(j, L.z);
      C[o * 3] = L.c.r; C[o * 3 + 1] = L.c.g; C[o * 3 + 2] = L.c.b; PH[o] = L.ph; AT[o] = att; o++;
    }
  }
  const lg = keep(new THREE.BufferGeometry());
  lg.setAttribute('position', new THREE.BufferAttribute(P, 3)); lg.setAttribute('aCol', new THREE.BufferAttribute(C, 3));
  lg.setAttribute('aPh', new THREE.BufferAttribute(PH, 1)); lg.setAttribute('aAtt', new THREE.BufferAttribute(AT, 1));
  const lmat = keep(new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uLvl: { value: 0 }, uS: { value: H * PR * 0.714 } },
    vertexShader: `uniform float uT,uLvl,uS;attribute vec3 aCol;attribute float aPh;attribute float aAtt;varying vec3 vCol;varying float vA;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);float d=max(.2,-mv.z);
        float breathe=.62+.38*sin(uT*1.1+aPh);
        float wave=.5+.5*sin(uT*1.9-length(position.xz)*.55);       // a wave rolling out through the infinity
        float b=.45+.4*breathe*(.6+.4*wave)+uLvl*1.1;
        vCol=aCol*b;vA=aAtt*exp(-d*.018);
        gl_PointSize=min(220.,uS*.42/d*(1.+uLvl*.35));
        gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec3 vCol;varying float vA;
      void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.;if(r>1.)discard;
        float core=smoothstep(.2,.1,r),halo=exp(-r*r*6.)*.6;
        vec3 col=vCol*halo+mix(vCol,vec3(1.),.5)*core*1.3;
        gl_FragColor=vec4(col*vA,1.);}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const lanterns = new THREE.Points(lg, lmat); lanterns.frustumCulled = false; scene.add(lanterns);

  /* ── the mirror seams: faint lines where the mirrors meet (floor + ceiling) ── */
  {
    const v = [];
    for (let k of [0, RH]) for (let i = -4; i <= 4; i++) {
      const x = i * RW + RW / 2;
      v.push(x, k, -4 * RD - RD / 2, x, k, 4 * RD + RD / 2, -4 * RW - RW / 2, k, i * RD + RD / 2, 4 * RW + RW / 2, k, i * RD + RD / 2);
    }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    scene.add(new THREE.LineSegments(g, keep(new THREE.LineBasicMaterial({ color: 0x2a2d38, transparent: true, opacity: .5 }))));
  }
  // a dark, glossy floor over the mirrored room below (drawn before the lanterns)
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(400, 400)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .32, depthWrite: false })));
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = -1; scene.add(floor);

  /* ── THE DJ + booth ── */
  const rimMat = att => keep(new THREE.ShaderMaterial({
    uniforms: { uRim: { value: new THREE.Color(0xff9a5a) }, uAtt: { value: att } },
    vertexShader: `varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 uRim;uniform float uAtt;varying vec3 vN;varying vec3 vV;
      void main(){vec3 n=normalize(vN),v=normalize(vV);float f=1.-abs(dot(n,v));
        float rim=pow(f,2.4)*1.5;float top=max(n.y,0.)*.10;
        vec3 col=vec3(.018,.016,.02)+uRim*(rim+top)+vec3(.35,.5,.7)*pow(f,6.)*.25;
        gl_FragColor=vec4(col*uAtt,1.);}`,
  }));
  const glowMat = att => keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd1ff).multiplyScalar(att) }));
  // the laptop screen: a little gradient
  const scr = document.createElement('canvas'); scr.width = 128; scr.height = 80;
  { const g = scr.getContext('2d'), gr = g.createLinearGradient(0, 0, 128, 80); gr.addColorStop(0, '#2b1a3a'); gr.addColorStop(.5, '#b8322a'); gr.addColorStop(1, '#ffb347'); g.fillStyle = gr; g.fillRect(0, 0, 128, 80); g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '700 13px sans-serif'; g.fillText('SKYFIRE', 12, 46); }
  const scrTex = keep(new THREE.CanvasTexture(scr)); scrTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = att => keep(new THREE.MeshBasicMaterial({ map: scrTex, color: new THREE.Color(att, att, att) }));
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  // static: booth body + legs
  const gStatic = keep(merge([
    [new THREE.BoxGeometry(1.7, .95, .7), M(0, .475, 0)],
    [new THREE.BoxGeometry(1.8, .05, .78), M(0, .975, 0)],
    [cap(.085, .7), M(-.13, .45, -.62)], [cap(.085, .7), M(.13, .45, -.62)],
    [new THREE.CylinderGeometry(.17, .17, .05, 28), M(-.52, 1.02, .05)], [new THREE.CylinderGeometry(.17, .17, .05, 28), M(.52, 1.02, .05)],
    [new THREE.BoxGeometry(.36, .06, .42), M(0, 1.03, .05)],
    [new THREE.BoxGeometry(.38, .02, .26), M(.0, 1.06, -.2, 0, 0, 0)],
  ]));
  const gGlow = keep(merge([
    [new THREE.TorusGeometry(.16, .007, 6, 40), M(-.52, 1.05, .05, Math.PI / 2)], [new THREE.TorusGeometry(.16, .007, 6, 40), M(.52, 1.05, .05, Math.PI / 2)],
    [new THREE.BoxGeometry(1.72, .025, .01), M(0, .62, .356)], [new THREE.BoxGeometry(1.72, .025, .01), M(0, .3, .356)],
    ...[-.1, -.03, .04, .11].map(x => [new THREE.BoxGeometry(.03, .012, .03), M(x, 1.065, .16)]),
  ]));
  const gScreen = keep(new THREE.PlaneGeometry(.36, .22)); gScreen.applyMatrix4(M(0, 1.18, -.31, -.35));
  const gScreenBack = keep(new THREE.BoxGeometry(.38, .24, .012)); gScreenBack.applyMatrix4(M(0, 1.18, -.318, -.35));
  const gTorso = keep(merge([[cap(.19, .42), M(0, 0, 0)], [cap(.07, .1), M(0, .38, 0)]]));                  // around its own pivot (hips at 0)
  const gHead = keep(merge([[new THREE.SphereGeometry(.115, 20, 14), M(0, .1, 0)], [new THREE.TorusGeometry(.13, .022, 8, 24, Math.PI), M(0, .13, 0, 0, Math.PI / 2, 0)], [new THREE.CylinderGeometry(.05, .05, .05, 14), M(-.125, .09, 0, 0, 0, Math.PI / 2)], [new THREE.CylinderGeometry(.05, .05, .05, 14), M(.125, .09, 0, 0, 0, Math.PI / 2)]]));
  const gArm = keep(merge([[cap(.05, .24), M(0, -.17, 0)], [cap(.045, .24), M(0, -.42, .12, -.7)], [new THREE.SphereGeometry(.05, 10, 8), M(0, -.53, .27)]]));   // shoulder pivot at 0, reaching forward/down
  function buildDJ(att) {
    const g = new THREE.Group(), rim = rimMat(att), glow = glowMat(att), screen = screenMat(att);
    g.add(new THREE.Mesh(gStatic, rim), new THREE.Mesh(gGlow, glow), new THREE.Mesh(gScreen, screen), new THREE.Mesh(gScreenBack, rim));
    const torso = new THREE.Group(); torso.position.set(0, 1.12, -.62); g.add(torso);
    torso.add(new THREE.Mesh(gTorso, rim));
    const head = new THREE.Group(); head.position.set(0, .48, .02); torso.add(head); head.add(new THREE.Mesh(gHead, rim));
    const armL = new THREE.Group(); armL.position.set(-.25, .27, 0); torso.add(armL); armL.add(new THREE.Mesh(gArm, rim));
    const armR = new THREE.Group(); armR.position.set(.25, .27, 0); torso.add(armR); armR.add(new THREE.Mesh(gArm, rim));
    g.userData = { torso, head, armL, armR, rim, glow };
    return g;
  }
  const djs = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 0; k++) {
    const att = Math.pow(0.8, Math.abs(i) + Math.abs(j) + Math.abs(k));
    const d = buildDJ(att);
    // the DJ stands at (0, 0, -1.2) in the cell, facing the visitor; mirrored like everything else
    d.position.set(mx(i, 0), my(k, 0), mz(j, -1.2));
    d.scale.set(flip(i), flip(k), flip(j));
    scene.add(d); djs.push(d);
  }

  /* ── looking round: gyroscope (zeroed to face the DJ) + drag ── */
  const euler = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), zee = new THREE.Vector3(0, 0, 1);
  const yawQ = new THREE.Quaternion(), dragQ = new THREE.Quaternion(), tmpQ = new THREE.Quaternion();
  let alpha0 = null, dragYaw = 0, dragPitch = 0, last = null;
  const D2R = Math.PI / 180;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!last) return; dragYaw += (e.clientX - last[0]) * .005; dragPitch = Math.max(-1.2, Math.min(1.2, dragPitch + (e.clientY - last[1]) * .004)); last = [e.clientX, e.clientY]; });
  const up = () => { last = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const clock = new THREE.Clock();
  let raf = 0, lvl = 0, beat = 0, hype = 0, nextHype = 6, rimHue = 0;
  const rimCol = new THREE.Color();
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
    const raw = level ? level() : 0;
    lvl += ((raw > 0 ? raw : 0) - lvl) * .25;
    const pulse = raw > 0 ? Math.max(0, lvl - .25) * 1.6 : (.5 + .5 * Math.sin(t * 2 * Math.PI * 124 / 60)) * .25;   // no music yet: a 124 bpm breath
    beat += dt * (raw > 0 ? 2 * Math.PI * 124 / 60 : 2 * Math.PI * 124 / 60);
    lmat.uniforms.uT.value = t; lmat.uniforms.uLvl.value = pulse;
    // the rim colour drifts through the lanterns' palette
    rimHue = (rimHue + dt * .03) % 1; rimCol.setHSL((0.04 + Math.sin(rimHue * 6.283) * .08 + 1) % 1, .9, .55);
    // the DJ: a bob and a nod on the beat, the left hand on the jog wheel, the right hand up now and then
    if (t > nextHype) { hype = 1; nextHype = t + 7 + Math.random() * 6; }
    hype = Math.max(0, hype - dt / 1.8);
    const nod = Math.sin(beat), up2 = Math.sin(Math.min(1, hype * 1.4) * Math.PI / 2);
    for (const d of djs) {
      const u = d.userData;
      u.torso.position.y = 1.12 + Math.abs(nod) * .018;
      u.torso.rotation.x = .12 + Math.abs(nod) * .03;
      u.head.rotation.x = .1 + nod * .12 * (.6 + pulse);
      u.armL.rotation.x = -.15 + Math.sin(t * 1.7) * .08; u.armL.rotation.z = .12 + Math.cos(t * 1.7) * .05;
      u.armR.rotation.x = -.15 - up2 * 2.6 + Math.sin(t * 2.3) * .05; u.armR.rotation.z = -.12 - up2 * .3;
      u.rim.uniforms.uRim.value.copy(rimCol).multiplyScalar(.75 + pulse * .8);
    }
    // the camera
    if (gyro && gyro.on && gyro.a != null) {
      if (alpha0 == null) alpha0 = gyro.a;
      const orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * D2R;
      euler.set(gyro.b * D2R, (gyro.a - alpha0) * D2R, -gyro.g * D2R, 'YXZ');
      camera.quaternion.setFromEuler(euler); camera.quaternion.multiply(q1); camera.quaternion.multiply(q0.setFromAxisAngle(zee, -orient));
      yawQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -dragYaw);
      camera.quaternion.premultiply(yawQ);
    } else {
      // no gyro: drag, with a slow drift so the room breathes
      euler.set(-dragPitch - .08 + Math.sin(t * .3) * .03, -dragYaw + Math.sin(t * .17) * .12, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);
    }
    renderer.render(scene, camera);
  }
  frame();
  return {
    dispose() {
      cancelAnimationFrame(raf);
      disposables.forEach(d => { try { d.dispose(); } catch (e) {} });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
      cv.remove();
    },
  };
}
