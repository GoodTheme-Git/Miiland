import * as THREE from 'three';

// ---------- House themes ----------
export const THEMES = {
  aero:     { label: 'Aero',     wall: '#dff4ff', floor: '#9fd8f5', accent: '#2b8fd6', trim: '#ffffff', view: '#8fd3ff', exterior: '#b3e5fc' },
  mountain: { label: 'Mountain', wall: '#d9cbb5', floor: '#8a6a4a', accent: '#5d7b8a', trim: '#6b4f36', view: '#b8c9d9', exterior: '#a1887f' },
  forest:   { label: 'Forest',   wall: '#c8d8b0', floor: '#7a5a3a', accent: '#3e7d3a', trim: '#5b4128', view: '#6fa86a', exterior: '#81c784' },
  modern:   { label: 'Modern',   wall: '#f2f2f2', floor: '#c9c9c9', accent: '#222222', trim: '#888888', view: '#a9c4d6', exterior: '#eeeeee' },
  nature:   { label: 'Nature',   wall: '#f4ecd6', floor: '#b98d5c', accent: '#e0a040', trim: '#8a6a3a', view: '#9fd67a', exterior: '#ffcc80' },
  aqua:     { label: 'Aqua',     wall: '#c9f1f0', floor: '#5ec4c9', accent: '#0e7c86', trim: '#ffffff', view: '#3aa8d8', exterior: '#80deea' },
};
export const DEFAULT_THEME = 'aero';

// ---------- Helpers ----------
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
}
function mesh(geo, material, { x = 0, y = 0, z = 0, ry = 0 } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = m.receiveShadow = true;
  return m;
}
const box = (w, h, d, c, pos) => mesh(new THREE.BoxGeometry(w, h, d), mat(c), pos);

// ---------- Avatar (placeholder; swap this function for a real avatar system) ----------
export function makeAvatar(look) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CapsuleGeometry(0.45, 0.6, 6, 16), mat(look.body), { y: 0.75 }));
  g.add(mesh(new THREE.SphereGeometry(0.5, 24, 16), mat(look.skin), { y: 1.75 }));
  const hair = mesh(new THREE.SphereGeometry(0.53, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(look.hair), { y: 1.8 });
  hair.rotation.x = -0.25;
  g.add(hair);
  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const eyeMat = mat('#222');
  for (const x of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, 1.75, 0.46);
    eye.scale.y = 1.6;
    g.add(eye);
  }
  return g;
}

/*
 A "world" is everything the game loop needs for one location:
   group      – THREE.Group to add to the scene
   sky, fog   – background colours
   spawn      – {x, z, ry}
   bounds     – { type: 'circle', r } | { type: 'box', minX, maxX, minZ, maxZ }
   colliders  – [{ x, z, r }] circles the player can't walk into
   triggers   – [{ x, z, r, prompt, action }] "Press E to …" spots
   signs      – [{ x, y, z, text }] floating labels
   camOffset  – {y, z} camera position relative to the player
   proximityAudio – whether voice volume fades with distance
*/

// ---------- Plaza ----------
export function buildPlaza() {
  const group = new THREE.Group();
  const colliders = [];
  const signs = [];

  const grass = mesh(new THREE.CircleGeometry(60, 64), mat('#7ccf5e'));
  grass.rotation.x = -Math.PI / 2;
  group.add(grass);
  group.add(mesh(new THREE.CylinderGeometry(14, 14, 0.1, 48), mat('#e9e4d8'), { y: 0.05 }));

  // Fountain
  group.add(mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, 32), mat('#ffffff'), { y: 0.4 }));
  group.add(mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 32),
    mat('#4fc3f7', { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }), { y: 0.78 }));
  group.add(mesh(new THREE.CylinderGeometry(0.3, 0.5, 2, 16), mat('#ffffff'), { y: 1.4 }));
  group.add(mesh(new THREE.SphereGeometry(0.6, 24, 16), mat('#9be7ff', { roughness: 0.05, transparent: true, opacity: 0.7 }), { y: 2.7 }));
  colliders.push({ x: 0, z: 0, r: 3.6 });

  // Trees
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 22 + (i % 3) * 5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    group.add(box(0.5, 1.6, 0.5, '#8a5a3b', { x, y: 0.8, z }));
    group.add(mesh(new THREE.SphereGeometry(1.4, 16, 12), mat(i % 2 ? '#4caf50' : '#66bb6a'), { x, y: 2.6, z }));
    colliders.push({ x, z, r: 0.8 });
  }

  // Buildings: your house + future shops
  const buildings = [
    { x: -16, z: -10, color: '#b3e5fc', sign: 'Your House', door: 'home' },
    { x: 16, z: -10, color: '#ffcc80', sign: 'Shop (soon)' },
    { x: 0, z: -18, color: '#f8bbd0', sign: 'Café (soon)' },
  ];
  const triggers = [];
  for (const b of buildings) {
    const house = new THREE.Group();
    house.add(box(5, 3.5, 5, b.color, { y: 1.75 }));
    const roof = mesh(new THREE.ConeGeometry(4.2, 2.4, 4), mat('#e57373'), { y: 4.7, ry: Math.PI / 4 });
    house.add(roof);
    house.add(box(1.2, 2.2, 0.15, '#6d4c41', { y: 1.1, z: 2.55 })); // door
    house.position.set(b.x, 0, b.z);
    house.lookAt(0, 0, 0);
    group.add(house);
    colliders.push({ x: b.x, z: b.z, r: 3.7 });
    signs.push({ x: b.x, y: 6.6, z: b.z, text: b.sign });

    // Door trigger sits just in front of the door, facing the plaza centre
    const len = Math.hypot(b.x, b.z);
    const dx = (-b.x / len) * 4.3, dz = (-b.z / len) * 4.3;
    if (b.door === 'home') {
      triggers.push({ x: b.x + dx, z: b.z + dz, r: 1.6, prompt: 'Press E to go home', action: 'home' });
    } else {
      triggers.push({ x: b.x + dx, z: b.z + dz, r: 1.6, prompt: `${b.sign.replace(' (soon)', '')} opens soon!`, action: null });
    }
  }

  return {
    group, colliders, triggers, signs,
    sky: '#8fd3ff', fog: '#bfe6ff',
    spawn: { x: (Math.random() - 0.5) * 8, z: 7 + Math.random() * 3, ry: Math.PI },
    bounds: { type: 'circle', r: 38 },
    camOffset: { y: 9, z: 13 },
    proximityAudio: true,
  };
}

// ---------- House interior ----------
export function buildHouse(themeKey) {
  const t = THEMES[themeKey] || THEMES[DEFAULT_THEME];
  const group = new THREE.Group();
  const colliders = [];
  const W = 14, D = 10, H = 4;

  // Floor, rug, walls (front wall left open so the camera can see in)
  group.add(box(W, 0.2, D, t.floor, { y: -0.1 }));
  group.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.03, 40), mat(t.accent, { roughness: 0.9 }), { y: 0.02 }));
  group.add(box(W, H, 0.3, t.wall, { y: H / 2, z: -D / 2 }));
  group.add(box(0.3, H, D, t.wall, { x: -W / 2, y: H / 2 }));
  group.add(box(0.3, H, D, t.wall, { x: W / 2, y: H / 2 }));
  // Trim along the top
  group.add(box(W, 0.25, 0.35, t.trim, { y: H, z: -D / 2 }));

  // Window with a themed view
  group.add(box(4.4, 2.4, 0.1, t.trim, { y: 2.3, z: -D / 2 + 0.17 }));
  group.add(mesh(new THREE.PlaneGeometry(4, 2), mat(t.view, { emissive: t.view, emissiveIntensity: 0.5 }), { y: 2.3, z: -D / 2 + 0.23 }));
  addWindowScenery(group, themeKey, -D / 2 + 0.25);

  // Sofa
  group.add(box(3.2, 0.6, 1.1, t.accent, { x: -3.5, y: 0.3, z: -3.6 }));
  group.add(box(3.2, 0.9, 0.3, t.accent, { x: -3.5, y: 0.75, z: -4.1 }));
  colliders.push({ x: -3.5, z: -3.6, r: 1.5 });

  // Bed
  group.add(box(2.2, 0.5, 3.2, t.trim, { x: 5.2, y: 0.25, z: -2.8 }));
  group.add(box(2, 0.25, 2.4, '#ffffff', { x: 5.2, y: 0.6, z: -2.4 }));
  group.add(box(1.6, 0.25, 0.7, t.accent, { x: 5.2, y: 0.65, z: -4.0 }));
  colliders.push({ x: 5.2, z: -2.8, r: 1.6 });

  // Plant
  group.add(mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 16), mat('#d7ccc8'), { x: -6.2, y: 0.3, z: 2.5 }));
  group.add(mesh(new THREE.SphereGeometry(0.6, 16, 12), mat('#4caf50'), { x: -6.2, y: 1.0, z: 2.5 }));
  colliders.push({ x: -6.2, z: 2.5, r: 0.6 });

  // MiiPuter desk
  const deskX = 5.6, deskZ = 1.8;
  group.add(box(1.4, 0.1, 2.4, t.trim, { x: deskX, y: 0.9, z: deskZ }));
  for (const dz of [-1, 1]) group.add(box(1.2, 0.9, 0.1, t.trim, { x: deskX, y: 0.45, z: deskZ + dz * 1.1 }));
  group.add(box(0.1, 0.9, 1.5, '#222222', { x: deskX + 0.3, y: 1.5, z: deskZ })); // monitor
  const screen = mesh(new THREE.PlaneGeometry(1.35, 0.78), mat('#5cc0ff', { emissive: '#5cc0ff', emissiveIntensity: 0.9 }),
    { x: deskX + 0.24, y: 1.5, z: deskZ, ry: -Math.PI / 2 });
  group.add(screen);
  colliders.push({ x: deskX, z: deskZ, r: 1.2 });

  // Doormat at the open front
  group.add(box(2, 0.04, 1, '#8d6e63', { y: 0.02, z: D / 2 - 0.6 }));

  return {
    group, colliders,
    triggers: [
      { x: 0, z: D / 2 - 0.6, r: 1.3, prompt: 'Press E to go outside', action: 'plaza' },
      { x: deskX - 1.3, z: deskZ, r: 1.3, prompt: 'Press E to use the MiiPuter', action: 'miiputer' },
    ],
    signs: [{ x: deskX, y: 2.6, z: deskZ, text: 'MiiPuter' }],
    sky: shade(t.wall, -0.35), fog: shade(t.wall, -0.35),
    spawn: { x: 0, z: D / 2 - 2, ry: Math.PI },
    bounds: { type: 'box', minX: -W / 2 + 0.6, maxX: W / 2 - 0.6, minZ: -D / 2 + 0.6, maxZ: D / 2 - 0.4 },
    camOffset: { y: 8, z: 10 },
    proximityAudio: false,
  };
}

function addWindowScenery(group, themeKey, z) {
  const flat = (geo, color, x, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    group.add(m);
  };
  const tri = (w, h) => new THREE.CircleGeometry(w, 3, Math.PI / 2).scale(1, h / w, 1);
  switch (themeKey) {
    case 'mountain':
      flat(tri(1.0, 1.3), '#78909c', -0.8, 1.9);
      flat(tri(1.2, 1.5), '#607d8b', 0.7, 1.9);
      flat(tri(0.35, 0.45), '#ffffff', 0.7, 2.75);
      break;
    case 'forest':
    case 'nature':
      for (const x of [-1.4, -0.5, 0.5, 1.4]) flat(tri(0.45, 0.9), themeKey === 'forest' ? '#2e7d32' : '#7cb342', x, 1.9);
      if (themeKey === 'nature') flat(new THREE.CircleGeometry(0.3, 20), '#fff176', 1.4, 2.9);
      break;
    case 'aqua':
      flat(new THREE.PlaneGeometry(4, 0.8), '#0277bd', 0, 1.7);
      flat(new THREE.CircleGeometry(0.15, 12), '#ffffff', -0.8, 2.6);
      flat(new THREE.CircleGeometry(0.1, 12), '#ffffff', -0.5, 2.85);
      break;
    case 'modern':
      for (const [x, h] of [[-1.3, 1.2], [-0.5, 1.7], [0.4, 1.0], [1.3, 1.5]]) flat(new THREE.PlaneGeometry(0.6, h), '#78909c', x, 1.3 + h / 2);
      break;
    default: // aero: glossy bubbles
      for (const [x, y, r] of [[-1.2, 2.6, 0.3], [0.2, 2.0, 0.45], [1.3, 2.7, 0.22]]) flat(new THREE.CircleGeometry(r, 24), '#e1f5fe', x, y);
  }
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return '#' + c.getHexString();
}
