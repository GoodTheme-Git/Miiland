import * as THREE from 'three';

// ---------- Screens ----------
const $ = (s) => document.querySelector(s);
function show(name) {
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === `screen-${name}`));
}
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]')?.dataset.go;
  if (go) show(go);
});
$('#btn-quit').addEventListener('click', () => {
  window.close(); // works in the desktop app later; browsers usually block it
  $('.logo').textContent = 'See you soon!';
});
$('#btn-reset').addEventListener('click', () => {
  localStorage.removeItem('miiland.profile');
  location.reload();
});

// ---------- Character setup ----------
const form = $('#setup-form');
const preview = $('#avatar-preview');
const saved = JSON.parse(localStorage.getItem('miiland.profile') || 'null');
if (saved) {
  form.name.value = saved.name;
  for (const k of ['body', 'skin', 'hair']) form[k].value = saved.look[k];
}
function updatePreview() {
  for (const k of ['body', 'skin', 'hair']) preview.style.setProperty(`--${k}`, form[k].value);
}
form.addEventListener('input', updatePreview);
updatePreview();

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const profile = {
    name: form.name.value.trim().slice(0, 20),
    look: { body: form.body.value, skin: form.skin.value, hair: form.hair.value },
  };
  localStorage.setItem('miiland.profile', JSON.stringify(profile));
  show('plaza');
  startPlaza(profile);
});

// ---------- Plaza ----------
let started = false;
function startPlaza(profile) {
  if (started) return;
  started = true;

  const canvas = $('#world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8fd3ff');
  scene.fog = new THREE.Fog('#bfe6ff', 40, 90);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight('#ffffff', '#7fbf6a', 1.1));
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(20, 30, 10);
  sun.castShadow = true;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -45;
  sun.shadow.camera.right = sun.shadow.camera.top = 45;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun);

  buildPlaza(scene);

  // Players
  const avatars = new Map(); // id -> { group, label, bubbleTimer, target }
  let myId = null;
  const me = { x: 0, z: 0, ry: 0 };

  function addPlayer(p) {
    if (avatars.has(p.id)) return;
    const group = makeAvatar(p.look);
    group.position.set(p.x, 0, p.z);
    group.rotation.y = p.ry;
    scene.add(group);

    const label = document.createElement('div');
    label.className = 'label';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.hidden = true;
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = p.name;
    label.append(bubble, name);
    $('#labels').append(label);

    avatars.set(p.id, { group, label, bubble, target: { x: p.x, z: p.z, ry: p.ry } });
    $('#online').textContent = avatars.size;
  }
  function removePlayer(id) {
    const a = avatars.get(id);
    if (!a) return;
    scene.remove(a.group);
    a.label.remove();
    avatars.delete(id);
    $('#online').textContent = avatars.size;
  }

  // Networking
  const socket = io();
  socket.on('connect', () => socket.emit('join', profile));
  socket.on('welcome', ({ id, players }) => {
    avatars.forEach((_, pid) => removePlayer(pid));
    myId = id;
    players.forEach(addPlayer);
    const mine = players.find((p) => p.id === id);
    Object.assign(me, { x: mine.x, z: mine.z, ry: mine.ry });
  });
  socket.on('player:join', addPlayer);
  socket.on('player:leave', removePlayer);
  socket.on('player:move', ({ id, x, z, ry }) => {
    const a = avatars.get(id);
    if (a) a.target = { x, z, ry };
  });
  socket.on('chat', ({ id, name, text }) => {
    const line = document.createElement('div');
    const who = document.createElement('b');
    who.textContent = `${name}: `;
    line.append(who, document.createTextNode(text));
    const log = $('#chat-log');
    log.append(line);
    log.scrollTop = log.scrollHeight;

    const a = avatars.get(id);
    if (a) {
      a.bubble.textContent = text;
      a.bubble.hidden = false;
      clearTimeout(a.bubbleTimer);
      a.bubbleTimer = setTimeout(() => (a.bubble.hidden = true), 5000);
    }
  });

  // Input
  const keys = new Set();
  const chatInput = $('#chat-input');
  addEventListener('keydown', (e) => {
    if (document.activeElement === chatInput) {
      if (e.key === 'Escape') chatInput.blur();
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); chatInput.focus(); return; }
    keys.add(e.key.toLowerCase());
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  $('#chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (chatInput.value.trim()) socket.emit('chat', chatInput.value);
    chatInput.value = '';
    chatInput.blur();
  });

  // Resize
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  // Loop
  const clock = new THREE.Clock();
  let sendTimer = 0;
  const v = new THREE.Vector3();

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;

    // Move self
    let dx = 0, dz = 0;
    if (keys.has('w') || keys.has('arrowup')) dz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dz += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    const moving = dx || dz;
    if (moving) {
      const len = Math.hypot(dx, dz);
      me.x += (dx / len) * 6 * dt;
      me.z += (dz / len) * 6 * dt;
      const r = Math.hypot(me.x, me.z);
      if (r > 38) { me.x *= 38 / r; me.z *= 38 / r; }
      me.ry = Math.atan2(dx, dz);
    }
    sendTimer += dt;
    if (myId && sendTimer > 0.1) {
      sendTimer = 0;
      socket.emit('move', me);
    }

    // Update avatars
    avatars.forEach((a, id) => {
      const g = a.group;
      if (id === myId) {
        g.position.x = me.x; g.position.z = me.z;
        g.rotation.y = lerpAngle(g.rotation.y, me.ry, 12 * dt);
        g.position.y = moving ? Math.abs(Math.sin(t * 12)) * 0.12 : 0;
      } else {
        const k = 1 - Math.exp(-10 * dt);
        const before = g.position.x + g.position.z;
        g.position.x += (a.target.x - g.position.x) * k;
        g.position.z += (a.target.z - g.position.z) * k;
        g.rotation.y = lerpAngle(g.rotation.y, a.target.ry, k);
        const walking = Math.abs(g.position.x + g.position.z - before) > 0.002;
        g.position.y = walking ? Math.abs(Math.sin(t * 12)) * 0.12 : 0;
      }

      // Label above head
      v.set(g.position.x, 2.6, g.position.z).project(camera);
      a.label.style.display = v.z < 1 ? '' : 'none';
      a.label.style.left = `${(v.x * 0.5 + 0.5) * canvas.clientWidth}px`;
      a.label.style.top = `${(-v.y * 0.5 + 0.5) * canvas.clientHeight}px`;
    });

    // Camera follows
    camera.position.lerp(v.set(me.x, 9, me.z + 13), 1 - Math.exp(-5 * dt));
    camera.lookAt(me.x, 1, me.z);

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
}

function lerpAngle(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * Math.min(1, k);
}

// ---------- World building ----------
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts });
}
function shadowy(mesh) { mesh.castShadow = mesh.receiveShadow = true; return mesh; }

// Placeholder avatar (swap for the real avatar system later)
function makeAvatar(look) {
  const g = new THREE.Group();
  const body = shadowy(new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.6, 6, 16), mat(look.body)));
  body.position.y = 0.75;
  const head = shadowy(new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), mat(look.skin)));
  head.position.y = 1.75;
  const hair = shadowy(new THREE.Mesh(
    new THREE.SphereGeometry(0.53, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2.2), mat(look.hair)));
  hair.position.y = 1.8;
  hair.rotation.x = -0.25;
  const eyeGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const eyeMat = mat('#222');
  for (const x of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, 1.75, 0.46);
    eye.scale.y = 1.6;
    g.add(eye);
  }
  g.add(body, head, hair);
  return g;
}

function buildPlaza(scene) {
  const grass = shadowy(new THREE.Mesh(new THREE.CircleGeometry(60, 64), mat('#7ccf5e')));
  grass.rotation.x = -Math.PI / 2;
  scene.add(grass);

  const plaza = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 0.1, 48), mat('#e9e4d8')));
  plaza.position.y = 0.05;
  scene.add(plaza);

  // Fountain
  const basin = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, 32), mat('#ffffff')));
  basin.position.y = 0.4;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 32),
    mat('#4fc3f7', { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }));
  water.position.y = 0.78;
  const spout = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 2, 16), mat('#ffffff')));
  spout.position.y = 1.4;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16),
    mat('#9be7ff', { roughness: 0.05, transparent: true, opacity: 0.7 }));
  orb.position.y = 2.7;
  scene.add(basin, water, spout, orb);

  // Trees around the edge
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 20 + (i % 3) * 5;
    const tree = new THREE.Group();
    const trunk = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6), mat('#8a5a3b')));
    trunk.position.y = 0.8;
    const top = shadowy(new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), mat(i % 2 ? '#4caf50' : '#66bb6a')));
    top.position.y = 2.6;
    tree.add(trunk, top);
    tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    scene.add(tree);
  }

  // Placeholder buildings (future shops / houses)
  const spots = [[-16, -10, '#ffcc80'], [16, -10, '#b3e5fc'], [0, -18, '#f8bbd0']];
  for (const [x, z, c] of spots) {
    const house = new THREE.Group();
    const walls = shadowy(new THREE.Mesh(new THREE.BoxGeometry(5, 3.5, 5), mat(c)));
    walls.position.y = 1.75;
    const roof = shadowy(new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.4, 4), mat('#e57373')));
    roof.position.y = 4.7;
    roof.rotation.y = Math.PI / 4;
    house.add(walls, roof);
    house.position.set(x, 0, z);
    house.lookAt(0, 0, 0);
    scene.add(house);
  }
}
