/* LASTLIGHT — render.js: the Three.js voxel renderer — ground, nodes,
   structures, creatures, the player, firelight and the beacon beam. */
'use strict';

const R = {
  renderer: null, scene: null, camera: null, hemi: null, sun: null,
  ground: null, waterMeshes: [], nodeGroup: null, structGroup: null, dynGroup: null,
  structSig: '', camX: 30, camY: 22, fireLight: null, beaconLight: null,
  geo: {}, mat: {},
};

const TILE_COLORS = ['#5d8a48', '#466b35', '#3f6d8e', '#c9b183', '#7d7f82', '#4c4a48'];
const NODE_COLORS = { tree: '#5c4632', bush: '#4e7d3a', rock: '#8a8d90', ironrock: '#6e6a66', wreck: '#5a4f43', grass: '#6f9a52' };

function M(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
function mat(color, opts) {
  const o = { color: color };
  if (opts) for (const k in opts) o[k] = opts[k];
  return new THREE.MeshLambertMaterial(o);
}

function initRender() {
  const canvas = el('game');
  R.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  R.renderer.setPixelRatio(1);
  R.renderer.shadowMap.enabled = true;
  R.renderer.shadowMap.type = THREE.PCFShadowMap;
  R.scene = new THREE.Scene();
  R.camera = new THREE.PerspectiveCamera(55, 960 / 600, 0.1, 300);
  R.hemi = new THREE.HemisphereLight(0xcfe5ff, 0x3a5f2f, 0.9);
  R.scene.add(R.hemi);
  R.sun = new THREE.DirectionalLight(0xfff2d8, 1.1);
  R.sun.castShadow = true;
  R.sun.shadow.mapSize.set(1024, 1024);
  R.sun.shadow.camera.left = -17; R.sun.shadow.camera.right = 17;
  R.sun.shadow.camera.top = 17; R.sun.shadow.camera.bottom = -17;
  R.sun.shadow.camera.far = 90;
  R.scene.add(R.sun);
  R.scene.add(R.sun.target);
  R.fireLight = new THREE.PointLight(0xff9a3c, 0, 11, 1.6);
  R.scene.add(R.fireLight);
  R.beaconLight = new THREE.PointLight(0xffc46b, 0, 16, 1.4);
  R.scene.add(R.beaconLight);
  R.nodeGroup = new THREE.Group(); R.scene.add(R.nodeGroup);
  R.structGroup = new THREE.Group(); R.scene.add(R.structGroup);
  R.dynGroup = new THREE.Group(); R.scene.add(R.dynGroup);
  R.mat = {
    trunk: mat(0x5c4632), leaf: mat(0x4e7d3a), leaf2: mat(0x63954a),
    rock: mat(0x8a8d90), iron: mat(0x6e6a66), ironGlow: mat(0xb06a28, { emissive: 0x552f08 }),
    metal: mat(0x5a4f43), metal2: mat(0x746557), berry: mat(0xa83a4a),
    stone: mat(0x7d7f82), wood: mat(0x8a6844), woodDark: mat(0x64482a),
    canvasTent: mat(0xb8a06a), cabin: mat(0x77572f), roof: mat(0x54382a),
    flame: mat(0xff8c2e, { emissive: 0xd95f06 }), flameCore: mat(0xffd23e, { emissive: 0xcc8f00 }),
    beam: new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    smoke: new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.30, depthWrite: false }),
    skin: mat(0xd9a066), shirt: mat(0x2e6da4), pants: mat(0x4a4a55), pack: mat(0x8a6844),
    deer: mat(0xa9805a), deerLight: mat(0xd8bd96), rabbit: mat(0xb9b3ab),
    wolf: mat(0x565b63), wolfDark: mat(0x3c4046), eye: mat(0xff4444, { emissive: 0xaa0000 }),
    white: mat(0xf2f2f2),
  };
  sizeRenderer();
}

function sizeRenderer() {
  if (!R.renderer) return;
  const wrap = el('wrap');
  const w = wrap.clientWidth || 960, h = wrap.clientHeight || 600;
  R.renderer.setSize(w, h, false);
  R.camera.aspect = w / h;
  R.camera.updateProjectionMatrix();
}

/* ---------------- ground ---------------- */
function buildGroundTexture() {
  const cv = document.createElement('canvas');
  cv.width = WORLD_W * TILE; cv.height = WORLD_H * TILE;
  const g = cv.getContext('2d');
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    const t = S.tiles[y * WORLD_W + x];
    g.fillStyle = TILE_COLORS[t];
    g.fillRect(x * TILE, y * TILE, TILE, TILE);
    const srng = makeRng(x * 73 + y * 997 + 5);
    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 6; i++) {
      g.fillRect(x * TILE + Math.floor(srng() * 28), y * TILE + Math.floor(srng() * 28), 3, 3);
    }
    if (t === T_WRECK) {
      g.fillStyle = 'rgba(20,16,12,0.35)';
      g.beginPath();
      g.ellipse(x * TILE + 16, y * TILE + 16, 13, 10, srng() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function buildTileLayer() {
  if (R.ground) { R.scene.remove(R.ground); R.ground.material.map.dispose(); R.ground.material.dispose(); }
  for (const w of R.waterMeshes) R.scene.remove(w);
  R.waterMeshes = [];
  const tex = buildGroundTexture();
  R.ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_H), new THREE.MeshLambertMaterial({ map: tex }));
  R.ground.rotation.x = -Math.PI / 2;
  R.ground.position.set(WORLD_W / 2, 0, WORLD_H / 2);
  R.ground.receiveShadow = true;
  R.scene.add(R.ground);
  const wgeo = new THREE.PlaneGeometry(1, 1);
  const wmat = new THREE.MeshLambertMaterial({ color: 0x4d84a8, transparent: true, opacity: 0.55 });
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    if (S.tiles[y * WORLD_W + x] !== T_WATER) continue;
    const w = new THREE.Mesh(wgeo, wmat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(x + 0.5, 0.06, y + 0.5);
    R.scene.add(w);
    R.waterMeshes.push(w);
  }
  buildNodeMeshes();
}

/* ---------------- nodes ---------------- */
function nodeMesh(n) {
  const grp = new THREE.Group();
  const x = n.x + 0.5, z = n.y + 0.5;
  if (n.type === 'tree') {
    grp.add(M(box(0.24, 0.95, 0.24), R.mat.trunk, 0, 0.48, 0));
    grp.add(M(box(1.15, 0.8, 1.15), R.mat.leaf, 0, 1.25, 0));
    grp.add(M(box(0.8, 0.6, 0.8), R.mat.leaf2, 0, 1.8, 0));
  } else if (n.type === 'bush') {
    grp.add(M(box(0.7, 0.45, 0.7), R.mat.leaf, 0, 0.22, 0));
    grp.add(M(box(0.14, 0.14, 0.14), R.mat.berry, 0.25, 0.4, 0.2));
    grp.add(M(box(0.14, 0.14, 0.14), R.mat.berry, -0.2, 0.35, -0.15));
  } else if (n.type === 'rock') {
    const r = M(box(0.8, 0.55, 0.7), R.mat.rock, 0, 0.27, 0);
    r.rotation.y = 0.5; grp.add(r);
  } else if (n.type === 'ironrock') {
    const r = M(box(0.85, 0.6, 0.75), R.mat.iron, 0, 0.3, 0);
    r.rotation.y = 0.3; grp.add(r);
    grp.add(M(box(0.16, 0.16, 0.16), R.mat.ironGlow, 0.25, 0.55, 0.15));
    grp.add(M(box(0.12, 0.12, 0.12), R.mat.ironGlow, -0.2, 0.4, -0.2));
  } else if (n.type === 'wreck') {
    const a = M(box(1.3, 0.5, 0.8), R.mat.metal, 0, 0.25, 0);
    a.rotation.y = 0.6; grp.add(a);
    const b = M(box(0.8, 0.4, 0.5), R.mat.metal2, 0.3, 0.6, 0.1);
    b.rotation.y = -0.4; grp.add(b);
  } else if (n.type === 'grass') {
    grp.add(M(box(0.09, 0.42, 0.09), R.mat.leaf2, -0.15, 0.21, 0));
    grp.add(M(box(0.09, 0.55, 0.09), R.mat.leaf2, 0.05, 0.27, 0.1));
    grp.add(M(box(0.09, 0.38, 0.09), R.mat.leaf2, 0.18, 0.19, -0.08));
  }
  grp.position.set(x, 0, z);
  return grp;
}
function buildNodeMeshes() {
  while (R.nodeGroup.children.length) R.nodeGroup.remove(R.nodeGroup.children[0]);
  for (const n of S.nodes) {
    n._mesh = nodeMesh(n);
    R.nodeGroup.add(n._mesh);
  }
}

/* ---------------- structures ---------------- */
function structSig() {
  return S.structures.map(s => s.type + '@' + s.x + ',' + s.y + (s.lit ? 'L' : '') + (s.contents || '') + (s.ready ? 'R' : '') + (s.queued ? 'Q' : '')).join('|');
}
function structMesh(st) {
  const grp = new THREE.Group();
  const x = st.x + 0.5, z = st.y + 0.5;
  if (st.type === 'campfire') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      grp.add(M(box(0.22, 0.18, 0.22), R.mat.stone, Math.cos(a) * 0.42, 0.09, Math.sin(a) * 0.42));
    }
    const l1 = M(box(0.7, 0.12, 0.12), R.mat.woodDark, 0, 0.1, 0); l1.rotation.y = 0.5; grp.add(l1);
    const l2 = M(box(0.7, 0.12, 0.12), R.mat.woodDark, 0, 0.16, 0); l2.rotation.y = -0.5; grp.add(l2);
    if (st.lit) {
      grp.add(M(new THREE.ConeGeometry(0.30, 0.85, 7), R.mat.flame, 0, 0.55, 0));
      grp.add(M(new THREE.ConeGeometry(0.16, 0.5, 7), R.mat.flameCore, 0, 0.45, 0));
      grp.userData.flame = grp.children[grp.children.length - 2];
    }
  } else if (st.type === 'tent') {
    const t = M(new THREE.CylinderGeometry(0.05, 1.05, 1.6, 4, 1), R.mat.canvasTent, 0, 0.55, 0);
    t.rotation.y = Math.PI / 4; t.scale.set(1.15, 1, 0.8); grp.add(t);
    grp.add(M(box(0.5, 0.7, 0.06), R.mat.woodDark, 0, 0.35, 0.62));
  } else if (st.type === 'cabin') {
    grp.add(M(box(1.7, 1.05, 1.5), R.mat.cabin, 0, 0.52, 0));
    const roof = M(new THREE.CylinderGeometry(0.05, 1.5, 0.7, 4, 1), R.mat.roof, 0, 1.38, 0);
    roof.rotation.y = Math.PI / 4; roof.scale.set(1.25, 1, 1.1); grp.add(roof);
    grp.add(M(box(0.45, 0.75, 0.06), R.mat.woodDark, -0.3, 0.38, 0.76));
    grp.add(M(box(0.4, 0.4, 0.06), mat(0xffd98a, { emissive: 0x8a6420 }), 0.45, 0.62, 0.76));
    grp.add(M(box(0.22, 0.55, 0.22), R.mat.stone, 0.55, 1.6, -0.3));
  } else if (st.type === 'rack') {
    grp.add(M(box(0.09, 0.95, 0.09), R.mat.wood, -0.55, 0.47, 0));
    grp.add(M(box(0.09, 0.95, 0.09), R.mat.wood, 0.55, 0.47, 0));
    grp.add(M(box(1.3, 0.09, 0.09), R.mat.wood, 0, 0.92, 0));
    if (st.contents) {
      const c = st.contents === 'jerky' ? 0x9a5a30 : 0xc46a5a;
      grp.add(M(box(0.34, 0.5, 0.07), mat(c), -0.25, 0.6, 0));
      grp.add(M(box(0.34, 0.5, 0.07), mat(c), 0.25, 0.6, 0));
    }
  } else if (st.type === 'snare') {
    const arc = M(new THREE.TorusGeometry(0.34, 0.035, 6, 14, Math.PI), R.mat.wood, 0, 0.05, 0);
    grp.add(arc);
    grp.add(M(box(0.06, 0.5, 0.06), R.mat.woodDark, 0.34, 0.25, 0));
    if (st.ready) grp.add(M(box(0.3, 0.24, 0.42), R.mat.rabbit, 0, 0.14, 0));
  } else if (st.type === 'beacon') {
    grp.add(M(box(0.9, 0.25, 0.9), R.mat.stone, 0, 0.12, 0));
    grp.add(M(new THREE.CylinderGeometry(0.09, 0.13, 4.0, 8), R.mat.metal2, 0, 2.2, 0));
    grp.add(M(box(1.3, 0.1, 0.1), R.mat.metal2, 0, 3.6, 0));
    const dish = M(new THREE.CylinderGeometry(0.55, 0.18, 0.4, 10, 1, true), R.mat.metal, 0, 4.35, 0);
    grp.add(dish);
    const lamp = M(new THREE.SphereGeometry(0.17, 10, 8), st.lit ? R.mat.flameCore : R.mat.rock, 0, 4.3, 0);
    grp.add(lamp);
    if (st.lit) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 11, 12, 1, true), R.mat.beam);
      beam.position.set(0, 9.8, 0);
      grp.add(beam);
      grp.userData.beam = beam;
      const smoke = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.55, 5.5, 8, 1, true), R.mat.smoke);
      smoke.position.set(0.4, 7.4, 0);
      grp.add(smoke);
      grp.userData.smoke = smoke;
    }
  }
  grp.position.set(x, 0, z);
  return grp;
}
function refreshStructMeshes() {
  const sig = structSig();
  if (sig === R.structSig) return;
  R.structSig = sig;
  while (R.structGroup.children.length) R.structGroup.remove(R.structGroup.children[0]);
  for (const st of S.structures) {
    st._mesh = structMesh(st);
    R.structGroup.add(st._mesh);
  }
}

/* ---------------- creatures & player (rebuilt per frame) ---------------- */
function creatureMesh(c) {
  const grp = new THREE.Group();
  const bobY = Math.abs(Math.sin(c.bob)) * 0.06;
  if (c.type === 'deer') {
    grp.add(M(box(0.42, 0.5, 0.95), R.mat.deer, 0, 0.78 + bobY, 0));
    grp.add(M(box(0.24, 0.55, 0.24), R.mat.deer, 0, 1.2 + bobY, 0.55));
    grp.add(M(box(0.3, 0.3, 0.34), R.mat.deerLight, 0, 1.5 + bobY, 0.62));
    for (const sx of [-0.18, 0.18]) for (const sz of [-0.35, 0.35]) grp.add(M(box(0.09, 0.55, 0.09), R.mat.deer, sx, 0.28, sz));
    for (const sx of [-0.14, 0.14]) { const a = M(box(0.07, 0.5, 0.07), R.mat.woodDark, sx, 1.85 + bobY, 0.6); a.rotation.z = sx * 2.2; grp.add(a); }
  } else if (c.type === 'rabbit') {
    grp.add(M(box(0.3, 0.26, 0.42), R.mat.rabbit, 0, 0.2 + bobY * 1.6, 0));
    grp.add(M(box(0.22, 0.22, 0.22), R.mat.rabbit, 0, 0.36 + bobY * 1.6, 0.26));
    for (const sx of [-0.07, 0.07]) grp.add(M(box(0.06, 0.3, 0.06), R.mat.rabbit, sx, 0.55 + bobY * 1.6, 0.24));
  } else if (c.type === 'wolf') {
    const lunge = c.lungeT > 0 ? 0.3 : 0;
    grp.add(M(box(0.44, 0.46, 1.0), c.hitT > 0 ? R.mat.eye : R.mat.wolf, 0, 0.72 + bobY, 0));
    grp.add(M(box(0.34, 0.32, 0.4), c.hitT > 0 ? R.mat.eye : R.mat.wolfDark, 0, 0.92 + bobY, 0.62 + lunge * 0.3));
    grp.add(M(box(0.16, 0.14, 0.26), R.mat.wolfDark, 0, 0.8 + bobY, 0.9 + lunge * 0.3));
    grp.add(M(box(0.09, 0.09, 0.09), R.mat.eye, -0.1, 0.98 + bobY, 0.8 + lunge * 0.3));
    grp.add(M(box(0.09, 0.09, 0.09), R.mat.eye, 0.1, 0.98 + bobY, 0.8 + lunge * 0.3));
    for (const sx of [-0.15, 0.15]) for (const sz of [-0.35, 0.35]) grp.add(M(box(0.1, 0.5, 0.1), R.mat.wolfDark, sx, 0.25, sz));
    const tail = M(box(0.1, 0.1, 0.45), R.mat.wolfDark, 0, 0.85 + bobY, -0.65);
    tail.rotation.x = -0.5; grp.add(tail);
  }
  grp.position.set(c.x, 0, c.y);
  grp.rotation.y = -c.dir + Math.PI / 2;
  /* model forward is +Z; rotate so heading matches dir */
  grp.rotation.y = Math.atan2(Math.cos(c.dir), Math.sin(c.dir));
  return grp;
}

function playerMesh() {
  const p = S.player;
  const grp = new THREE.Group();
  const lying = p.collapsed;
  const bobY = lying ? 0 : Math.abs(Math.sin(p.bob || 0)) * 0.05;
  const body = new THREE.Group();
  body.add(M(box(0.34, 0.52, 0.2), R.mat.shirt, 0, 1.02 + bobY, 0));                 // torso
  body.add(M(box(0.3, 0.3, 0.3), R.mat.skin, 0, 1.44 + bobY, 0));                    // head
  body.add(M(box(0.34, 0.1, 0.34), R.mat.woodDark, 0, 1.62 + bobY, 0));             // cap
  for (const sx of [-0.24, 0.24]) body.add(M(box(0.11, 0.48, 0.11), R.mat.shirt, sx, 1.0 + bobY, 0)); // arms
  for (const sx of [-0.1, 0.1]) body.add(M(box(0.14, 0.5, 0.14), R.mat.pants, sx, 0.5 + bobY, 0));     // legs
  body.add(M(box(0.3, 0.42, 0.13), R.mat.pack, 0, 1.05 + bobY, -0.18));             // backpack
  if (p.hasTorchLit) {
    body.add(M(box(0.06, 0.4, 0.06), R.mat.woodDark, 0.34, 1.25 + bobY, 0.1));
    body.add(M(new THREE.ConeGeometry(0.09, 0.26, 6), R.mat.flame, 0.34, 1.55 + bobY, 0.1));
  }
  if ((p.swingT || 0) > 0) {
    const arm = M(box(0.09, 0.55, 0.09), R.mat.wood, 0.3, 1.15 + bobY, 0.3);
    arm.rotation.x = -1.9;
    body.add(arm);
  }
  if (lying) { body.rotation.x = Math.PI / 2; body.position.y = 0.25; }
  grp.add(body);
  grp.position.set(p.x, 0, p.y);
  const pdir = Math.atan2(p.fy, p.fx);
  grp.rotation.y = Math.atan2(Math.cos(pdir), Math.sin(pdir));
  return grp;
}

/* ---------------- frame ---------------- */
function draw(dt) {
  if (!R.renderer) return;
  const p = S.player;
  const dark = darknessLevel();
  const viewMul = weatherViewMul();

  /* camera */
  let tx = p.x, ty = p.y, zoom = 1;
  if (S.stagedCam) { tx = S.stagedCam.x; ty = S.stagedCam.y; zoom = S.stagedCam.zoom || 1; }
  R.camX += (tx - R.camX) * Math.min(1, dt * 6);
  R.camY += (ty - R.camY) * Math.min(1, dt * 6);
  if (S.stagedCam) { R.camX = tx; R.camY = ty; }
  const off = 1 / zoom;
  R.camera.position.set(R.camX, 15.5 * off, R.camY + 11.5 * off);
  R.camera.lookAt(R.camX, 0, R.camY);

  /* light rig */
  const dayF = 1 - dark / 0.88;
  R.hemi.intensity = 0.25 + 0.65 * dayF;
  R.sun.intensity = 0.15 + 1.0 * dayF;
  R.sun.color.setHex(dark > 0.4 ? 0x9db8dd : 0xfff2d8);
  R.sun.position.set(R.camX + 14, 24, R.camY - 8);
  R.sun.target.position.set(R.camX, 0, R.camY);
  const sky = new THREE.Color(0xbfd9e8).lerp(new THREE.Color(0x0a1220), dark / 0.88);
  if (S.weather === 'Rain') sky.lerp(new THREE.Color(0x5a7086), 0.35);
  if (S.weather === 'Cold Snap') sky.lerp(new THREE.Color(0xdfe9f2), 0.25);
  R.scene.background = sky;
  const fogFar = (46 * viewMul) * (1 - 0.45 * (dark / 0.88));
  R.scene.fog = new THREE.Fog(sky.getHex(), 18 * viewMul, Math.max(20, fogFar));
  R.renderer.setClearColor(sky);

  /* water shimmer */
  const wop = 0.45 + 0.15 * Math.sin(S.time * 1.7);
  for (const w of R.waterMeshes) w.material.opacity = wop;

  /* nodes visibility */
  for (const n of S.nodes) if (n._mesh) n._mesh.visible = n.alive;

  /* structures + fire light */
  refreshStructMeshes();
  let nearestFire = null, nd = 1e9;
  for (const st of S.structures) {
    if (st.type === 'campfire' && st.lit) {
      const d = dist(p.x, p.y, st.x + 0.5, st.y + 0.5);
      if (d < nd) { nd = d; nearestFire = st; }
      if (st._mesh && st._mesh.userData.flame) {
        const f = 0.9 + 0.18 * Math.sin(S.time * 11 + st.x) + 0.08 * Math.sin(S.time * 23);
        st._mesh.userData.flame.scale.set(f, f * (0.95 + 0.1 * Math.sin(S.time * 17)), f);
      }
    }
    if (st.type === 'beacon' && st.lit && st._mesh) {
      if (st._mesh.userData.beam) st._mesh.userData.beam.rotation.y = S.time * 0.7;
      R.beaconLight.position.set(st.x + 0.5, 4.6, st.y + 0.5);
      R.beaconLight.intensity = 2.2;
    }
  }
  if (nearestFire) {
    R.fireLight.position.set(nearestFire.x + 0.5, 1.4, nearestFire.y + 0.5);
    R.fireLight.intensity = 1.6 + 0.35 * Math.sin(S.time * 13);
  } else R.fireLight.intensity = 0;
  if (!beaconBuilt() || !beaconBuilt().lit) R.beaconLight.intensity = 0;

  /* creatures + player */
  while (R.dynGroup.children.length) R.dynGroup.remove(R.dynGroup.children[0]);
  for (const c of S.creatures) R.dynGroup.add(creatureMesh(c));
  R.dynGroup.add(playerMesh());

  /* overlays: warm grade near dawn/dusk, vignette deepens at night */
  const t = S.t;
  const duskiness = t < 26 ? (26 - t) / 26 : (t > DUSK - 24 && t < DUSK + 14 ? 1 - Math.abs(t - (DUSK - 5)) / 24 : 0);
  el('wash').style.opacity = clamp(duskiness, 0, 0.85).toFixed(2);
  el('vignette').style.opacity = (0.35 + dark * 0.6).toFixed(2);

  R.renderer.render(R.scene, R.camera);
}

function hurtFlash() {
  const h = el('hurt');
  if (!h) return;
  h.style.transition = 'none';
  h.style.opacity = '0.55';
  requestAnimationFrame(() => {
    h.style.transition = 'opacity 0.5s';
    h.style.opacity = '0';
  });
}
