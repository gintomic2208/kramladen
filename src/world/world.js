// 3D-Welt: Vertrag siehe docs/interfaces.md. Liest game.state jeden Frame; ändert ihn nur beim Platzieren.
import * as THREE from 'three';
import { FURNITURE, EXPANSIONS, DOOR, CASHIER_SPOT, DELIVERY_SPOT } from '../sim/constants.js';
import { canPlace, findPath, spotsOf, DIRS } from '../sim/grid.js';
import * as A from './assets.js';
import * as F from './furniture.js';
import * as R from './room.js';
import * as P from './people.js';
import { buildStreet } from './street.js';
import { createPost } from './post.js';

const EYE = 1.6, RADIUS = 0.28, REACH = 3.4;
const angleTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

export function createWorld(canvas, { onTarget = () => {}, onInteract = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 80);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const lights = R.createLights(scene, renderer);
  const street = buildStreet();
  scene.add(street.group);
  const actors = new THREE.Group();
  scene.add(actors);

  let game = null, room = null, expansion = -1, roomKey = '', post = null;
  const settings = { sensitivity: 1, fov: 75, quality: 'hoch' };
  const player = { x: DOOR.x + 1, z: 4.5, yaw: 0.72, pitch: -0.22, bob: 0 };
  let controls = true, menu = false, time = 0, target = null, build = null;
  const keys = new Set();
  const furniture = new Map(), boxes = new Map(), people = new Map(), staff = new Map();
  let boxSig = '', storageSig = '', signOpen = null, held = null, doorAngle = 0;
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector2();

  // ---------- Aufbau / Abgleich ----------
  function setExpansion(n, hall = 0, look) {
    if (room) A.freeOwned(room.group);
    expansion = n;
    room = R.buildRoom(n, hall, look);
    scene.add(room.group);
    lights.fit(n, hall);
    storageSig = '';
    signOpen = null;
  }

  function syncFurniture(state) {
    const seen = new Set();
    for (const f of state.furniture) {
      if (!FURNITURE[f.type]) continue;
      seen.add(f.id);
      let e = furniture.get(f.id);
      if (!e) {
        e = { obj: F.furnitureObject(f), sig: null, pos: '' };
        furniture.set(f.id, e);
        scene.add(e.obj);
      }
      const pos = `${f.x},${f.z},${f.rot}`;
      if (pos !== e.pos) { e.pos = pos; F.place(e.obj, f); }
      e.obj.visible = build?.moveId !== f.id;
      const sig = F.contentSignature(f, state);
      if (sig !== e.sig) {
        e.sig = sig;
        A.freeOwned(e.obj.userData.content);
        e.obj.userData.content = F.buildContent(f, state);
        e.obj.add(e.obj.userData.content);
      }
    }
    for (const [id, e] of furniture) if (!seen.has(id)) { A.freeOwned(e.obj); furniture.delete(id); }
  }

  function syncBoxes(state) {
    const sig = state.boxes.map((b) => b.id).join();
    if (sig === boxSig) return;
    boxSig = sig;
    boxes.forEach((m) => m.removeFromParent());
    boxes.clear();
    // Stapel 2×2×3 auf dem Lieferfeld
    state.boxes.slice(0, 12).forEach((b, i) => {
      const m = A.mesh(F.cartonGeo(), F.cartonMaterial(b.product));
      m.position.set(DELIVERY_SPOT.x + (i % 2 ? 0.23 : -0.23), 0.15 + Math.floor(i / 4) * 0.3, DELIVERY_SPOT.z + (i % 4 > 1 ? -0.2 : 0.2));
      m.rotation.y = Math.PI + ((b.id * 37) % 7 - 3) * 0.025;
      m.userData.target = { type: 'box', id: b.id };
      boxes.set(b.id, m);
      scene.add(m);
    });
  }

  function syncHeld(product) {
    if ((held?.userData.product ?? null) === product) return;
    held?.removeFromParent();
    held = null;
    if (!product) return;
    const base = F.cartonMaterial(product);
    const material = A.cache('m:held:' + product, () => new THREE.MeshBasicMaterial({ map: base.map, depthTest: false, transparent: true }));
    held = new THREE.Mesh(F.cartonGeo(), material);
    held.userData.product = product;
    held.renderOrder = 10;
    held.scale.setScalar(0.62);
    camera.add(held);
  }

  // ---------- Figuren ----------
  function removeActor(e) {
    if (e.bubble) A.freeOwned(e.bubble);
    e.fig.root.removeFromParent();
    e.fig.dispose();
  }

  function syncCustomers(state, dt) {
    const seen = new Set();
    for (const c of state.customers) {
      seen.add(c.id);
      let e = people.get(c.id);
      if (!e) {
        e = { fig: P.figure(c), thought: '', bubbleT: 0, yaw: 0, x: c.x, z: c.z };
        e.hit = A.hitbox(0.55, 1.78, 0.55, 0, 0.89, 0, { type: 'customer', id: c.id });
        e.fig.root.add(e.hit);
        actors.add(e.fig.root);
        people.set(c.id, e);
      }
      let x = c.x, z = c.z, yaw = e.yaw, pose = 'stand';
      const dx = c.x - e.x, dz = c.z - e.z;
      if (Math.hypot(dx, dz) > 0.001) { pose = 'walk'; yaw = Math.atan2(dx, dz); e.still = 0; }
      else if ((e.still = (e.still ?? 1) + dt) < 0.12 && c.path.length) pose = 'walk';
      else if (c.state === 'browsing') {
        const o = furniture.get(c.target)?.obj;
        if (o) yaw = Math.atan2(o.position.x - c.x, o.position.z - c.z);
      } else if (c.state === 'queue') yaw = Math.PI / 2;
      e.x = c.x; e.z = c.z;
      if (c.state === 'playing' && c.tableSeat) {
        const [fid, i] = c.tableSeat.split(':').map(Number);
        const t = state.furniture.find((f) => f.id === fid);
        if (t) {
          const d = DIRS[(t.rot + (i ? 3 : 1)) % 4], o = F.footprint(t);
          x = (o.x0 + o.x1) / 2 + d.x * 0.72;
          z = (o.z0 + o.z1) / 2 + d.z * 0.72;
          yaw = Math.atan2(-d.x, -d.z);
          pose = 'sit';
        }
      }
      e.yaw = angleTo(e.yaw, yaw, dt * 10);
      e.fig.root.position.set(x, 0, z);
      e.fig.root.rotation.y = e.yaw;
      P.animate(e.fig, dt, pose, time);

      if (c.thought !== e.thought) {
        e.thought = c.thought;
        if (e.bubble) A.freeOwned(e.bubble);
        e.bubble = null;
        if (c.thought) { e.bubble = P.bubble(c.thought); e.fig.root.add(e.bubble); e.bubbleT = 4.5; }
      }
      if (e.bubble) {
        e.bubbleT -= dt;
        e.bubble.material.opacity = Math.min(1, Math.max(0, e.bubbleT * 2));
        const pop = 1 + Math.max(0, e.bubbleT - 4.3) * 1.2;
        e.bubble.scale.set(1.15 * pop, 0.45 * pop, 1);
        if (e.bubbleT <= 0) { A.freeOwned(e.bubble); e.bubble = null; }
      }
      if (!!c.offer !== !!e.offer) {
        if (e.offer) { e.offer.removeFromParent(); e.offer = null; } else e.fig.root.add((e.offer = P.offerIcon()));
      }
      if (e.offer) e.offer.position.y = 1.94 + (e.bubble ? 0.4 : 0) + Math.sin(time * 2) * 0.015;
      if (c.smelly && !e.stink) e.fig.root.add((e.stink = P.stink()));
      if (!c.smelly && e.stink) { e.stink.removeFromParent(); e.stink = null; }
      if (e.stink) P.animateStink(e.stink, time);
    }
    for (const [id, e] of people) if (!seen.has(id)) { removeActor(e); people.delete(id); }
  }

  function syncStaff(state, dt) {
    for (const [role, e] of staff) if (!state.staff.includes(role)) { removeActor(e); staff.delete(role); }
    for (const role of state.staff) {
      let e = staff.get(role);
      if (!e) {
        const cashier = role === 'cashier';
        e = { fig: P.figure({ look: { cashier: 421, stocker: 158, curator: 306 }[role] ?? 77, apron: role === 'curator' ? '#4a3b33' : '#36443d' }), path: [], wait: 1, i: 0 };
        e.fig.root.position.set(cashier ? 7.75 : 2, 0, role === 'curator' ? 4 : 2);
        e.fig.root.rotation.y = cashier ? -Math.PI / 2 : 0;
        actors.add(e.fig.root);
        staff.set(role, e);
      }
      const p = e.fig.root.position;
      let pose = 'stand';
      if (role === 'cashier') {
        // steht an der Kasse und macht Platz, wenn der Spieler kommt
        const away = Math.hypot(player.x - CASHIER_SPOT.x, player.z - CASHIER_SPOT.z) < 2.2;
        const tx = away ? 7.9 : 7.75, tz = away ? 3.95 : 2;
        const dist = Math.hypot(tx - p.x, tz - p.z);
        if (dist > 0.02) {
          const k = Math.min(1, (dt * 2) / dist);
          p.set(p.x + (tx - p.x) * k, 0, p.z + (tz - p.z) * k);
          pose = 'walk';
        }
      } else {
        // läuft von Regal zu Regal bzw. von Vitrine zu Vitrine
        if (e.path.length) {
          const n = e.path[0], dx = n.x - p.x, dz = n.z - p.z, dist = Math.hypot(dx, dz), step = dt * 1.3;
          e.fig.root.rotation.y = angleTo(e.fig.root.rotation.y, Math.atan2(dx, dz), dt * 10);
          if (dist <= step) { p.set(n.x, 0, n.z); e.path.shift(); }
          else p.set(p.x + (dx / dist) * step, 0, p.z + (dz / dist) * step);
          pose = 'walk';
        } else if ((e.wait -= dt) <= 0) {
          e.wait = role === 'curator' ? 9 : 4;
          const shelves = state.furniture.filter((f) => f.type === (role === 'curator' ? 'case' : 'shelf'));
          const f = shelves[e.i++ % (shelves.length || 1)];
          if (f) { e.path = findPath(state, p, spotsOf(f)[0]) || []; e.face = (f.rot + 2) % 4; }
        } else if (e.face !== undefined) e.fig.root.rotation.y = angleTo(e.fig.root.rotation.y, (e.face * Math.PI) / 2, dt * 6);
      }
      P.animate(e.fig, dt, pose, time);
    }
  }

  // ---------- Spieler ----------
  function blockers() {
    const list = [{ x0: 6.6, x1: 7.4, z0: 0.46, z1: 3.54 }];
    for (const f of game?.state.furniture ?? []) {
      if (!FURNITURE[f.type]) continue;
      const b = F.footprint(f), m = FURNITURE[f.type].appeal ? 0.14 : 0.05;
      list.push({ x0: b.x0 + m, x1: b.x1 - m, z0: b.z0 + m, z1: b.z1 - m });
    }
    if (game?.state.boxes.length) list.push({ x0: 0.55, x1: 1.45, z0: 0.6, z1: 1.4 });
    if (room.hall) list.push(...room.hall.blocks);
    return list;
  }
  // Begehbar: Ladenraum, bei ausgebautem Lager auch Durchgang und Halle
  function walkable(x, z) {
    const { w, d } = EXPANSIONS[expansion];
    const within = (x0, x1, z0, z1) => x >= x0 + RADIUS && x <= x1 - RADIUS && z >= z0 + RADIUS && z <= z1 - RADIUS;
    if (within(-0.5, w - 0.5, -0.5, d - 0.5)) return true;
    const h = room.hall?.rect;
    return !!h && (within(h.x0, h.x1, h.z0, h.z1) || (z >= 1.47 + RADIUS && z <= 2.53 - RADIUS && x > h.x1 - 0.5 && x < 0.3));
  }
  function walk(dt) {
    const down = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let fw = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
    let side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
    if (!fw && !side) return;
    // außerhalb des begehbaren Bereichs (z. B. kleinerer Laden geladen): zurück zum Startpunkt statt feststecken
    if (!walkable(player.x, player.z)) Object.assign(player, { x: DOOR.x + 1, z: 4.5 });
    const speed = (down('ShiftLeft', 'ShiftRight') ? 4.6 : 2.9) * dt / Math.hypot(fw, side);
    fw *= speed; side *= speed;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const list = blockers();
    // Boxen, in denen man schon steckt (gerade platziert), ignorieren
    const hits = (b, x, z) => Math.hypot(x - Math.max(b.x0, Math.min(x, b.x1)), z - Math.max(b.z0, Math.min(z, b.z1))) < RADIUS;
    const active = list.filter((b) => !hits(b, player.x, player.z));
    const nx = player.x - sin * fw + cos * side;
    if (walkable(nx, player.z) && !active.some((b) => hits(b, nx, player.z))) player.x = nx;
    const nz = player.z - cos * fw - sin * side;
    if (walkable(player.x, nz) && !active.some((b) => hits(b, player.x, nz))) player.z = nz;
    player.bob += dt * 9;
  }

  function findTarget() {
    ray.setFromCamera(center, camera);
    ray.far = REACH;
    const list = [...room.pick, ...boxes.values()];
    for (const e of furniture.values()) list.push(e.obj.children.find((c) => c.userData.target));
    for (const e of people.values()) list.push(e.hit);
    scene.updateMatrixWorld();
    const hit = ray.intersectObjects(list, false)[0];
    return hit?.object.userData.target ?? null;
  }
  function setTarget(t) {
    if (t?.type === target?.type && t?.id === target?.id) return;
    target = t;
    onTarget(t);
  }

  // ---------- Platzieren ----------
  const ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  function startBuild(type, moveId = null) {
    cancelBuild();
    const piece = moveId != null ? game?.state.furniture.find((f) => f.id === moveId) : null;
    type = piece?.type ?? type;
    if (!FURNITURE[type] || !game) return;
    const ghost = F.buildBody(type);
    ghost.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = o.receiveShadow = false; } });
    const { w, d } = EXPANSIONS[expansion < 0 ? 0 : expansion];
    const n = Math.max(w, d);
    const grid = new THREE.GridHelper(n, n, 0xffffff, 0xffffff);
    grid.position.set(n / 2 - 0.5, 0.012, n / 2 - 0.5);
    grid.material.transparent = true;
    grid.material.opacity = 0.25;
    const front = A.mesh(A.cache('g:arrow', () => new THREE.ConeGeometry(0.16, 0.34, 3).rotateX(Math.PI / 2)), ghostMat, false);
    front.position.set(0, 0.05, FURNITURE[type].d / 2 + 0.25);
    ghost.add(front);
    scene.add(ghost, grid);
    build = { type, moveId: piece ? moveId : null, rot: piece?.rot ?? 2, ghost, grid, piece: null, ok: false };
    setTarget(null);
  }
  function cancelBuild() {
    if (!build) return;
    build.ghost.removeFromParent();
    build.grid.geometry.dispose();
    build.grid.material.dispose();
    build.grid.removeFromParent();
    build = null;
  }
  function updateBuild() {
    const state = game.state;
    const dist = player.pitch < -0.12 ? Math.min(5, (EYE - 0.02) / Math.tan(-player.pitch)) : 3;
    const px = player.x - Math.sin(player.yaw) * dist, pz = player.z - Math.cos(player.yaw) * dist;
    const def = FURNITURE[build.type];
    const [w, d] = build.rot % 2 ? [def.d, def.w] : [def.w, def.d];
    const piece = { id: build.moveId ?? -1, type: build.type, rot: build.rot, x: Math.round(px - (w - 1) / 2), z: Math.round(pz - (d - 1) / 2) };
    F.place(build.ghost, piece);
    build.piece = piece;
    build.ok = canPlace(state, piece, build.moveId) && (build.moveId != null || (state.money >= def.cost && state.level >= def.level));
    ghostMat.color.setHex(build.ok ? 0x5fbf86 : 0xc8493f);
  }
  function confirmBuild() {
    const { type, moveId, piece: p, ok } = build;
    if (!ok || !p) return;
    const result = moveId != null ? game.moveFurniture(moveId, p.x, p.z, p.rot) : game.placeFurniture(type, p.x, p.z, p.rot);
    if (result.ok) cancelBuild();
  }

  // ---------- Eingabe ----------
  const abort = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal });
  const locked = () => document.pointerLockElement === canvas;
  let drag = null;
  function act(button) {
    if (!controls || menu) return;
    if (build) return button === 'primary' ? confirmBuild() : void (build.rot = (build.rot + 1) % 4);
    if (target) onInteract(target, button);
  }
  function look(dx, dy) {
    player.yaw -= dx * 0.0022 * settings.sensitivity;
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.0022 * settings.sensitivity, -1.35, 1.35);
  }
  on(window, 'keydown', (e) => {
    if (!controls || menu || e.target.closest?.('input, textarea, select')) return;
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyE') act('primary');
    if (e.code === 'KeyR') act('secondary');
    if (e.code === 'Escape') cancelBuild();
  });
  on(window, 'keyup', (e) => keys.delete(e.code));
  on(window, 'blur', () => keys.clear());
  on(document, 'pointerlockchange', () => { if (!locked() && build) cancelBuild(); });
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(canvas, 'mousedown', (e) => {
    if (!controls || menu) return;
    canvas.focus();
    if (locked()) return act(e.button === 2 ? 'secondary' : 'primary');
    drag = { button: e.button, moved: 0, x: e.clientX, y: e.clientY };
  });
  on(window, 'mousemove', (e) => {
    if (!controls || menu) return;
    if (locked()) return look(e.movementX, e.movementY);
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    look(dx * 1.4, dy * 1.4); // Maus nach links = Blick nach links
  });
  on(window, 'mouseup', () => {
    const d = drag;
    drag = null;
    if (!d || d.moved > 6 || !controls || menu) return;
    act(d.button === 2 ? 'secondary' : 'primary');
  });

  // Auflösung höchstens 1:1; bleibt das Spiel langsam, wird sie schrittweise gesenkt
  let scale = 1, slow = 0, avg = 1 / 60;
  const ratio = () => Math.min(devicePixelRatio, 1) * scale;
  function adapt(dt) {
    if (document.hidden || dt <= 0) return;
    avg += (dt - avg) * 0.05;
    slow = avg > 1 / 45 ? slow + dt : 0;
    if (slow < 4 || scale <= 0.6) return;
    slow = 0;
    scale = Math.max(0.6, scale - 0.2);
    renderer.setPixelRatio(ratio());
    size.w = 0;
  }
  function stats() {
    const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    return { fps: Math.round(1 / avg), width: canvas.width, height: canvas.height, gpu: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) };
  }
  function setSettings(s) {
    Object.assign(settings, s);
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    const high = settings.quality !== 'niedrig';
    renderer.setPixelRatio(ratio());
    lights.setQuality(high);
    if (high) post ??= createPost(renderer, scene, camera);
    else { post?.dispose(); post = null; }
    size.w = 0;
  }
  const size = { w: 0, h: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === size.w && h === size.h)) return;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false);
    post?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  setSettings({});
  setExpansion(0);

  function update(dt = 0, paused = false) {
    dt = Math.min(Math.max(dt, 0), 0.1);
    const anim = paused ? 0 : dt;
    time += anim || (menu ? dt : 0);
    resize();
    const state = game?.state;
    if (state) {
      // Ausbau, Lager, Gestaltung oder Pokale geändert → Raum neu aufbauen
      const look = { ...state.style, trophies: Math.min(5, state.trophies ?? 0) };
      const key = JSON.stringify([state.expansion, state.warehouse ?? 0, look]);
      if (key !== roomKey) { roomKey = key; setExpansion(state.expansion, state.warehouse ?? 0, look); }
      syncFurniture(state);
      syncBoxes(state);
      syncCustomers(state, anim);
      syncStaff(state, anim);
      syncHeld(menu ? null : state.holding?.product ?? null);
      const sig = JSON.stringify(state.storage);
      if (sig !== storageSig) {
        storageSig = sig;
        room.storageContent.clear();
        R.buildStorageStock(room.storageContent, state.storage);
      }
    }
    const open = state?.phase === 'open';
    if (open !== signOpen) {
      signOpen = open;
      for (const holder of room.signs) {
        holder.children.slice().forEach(A.freeOwned);
        holder.add(R.signFace(open));
      }
    }
    // Tür schwingt nach außen, wenn Kundschaft hindurchgeht
    const atDoor = state?.customers.some((c) => Math.hypot(c.x - DOOR.x, c.z - DOOR.z) < 0.9);
    doorAngle += ((atDoor ? 1.35 : 0) - doorAngle) * Math.min(1, anim * 7);
    room.door.rotation.y = doorAngle;
    lights.update(state?.minute ?? 720, street);

    if (menu) {
      const { w, d } = EXPANSIONS[expansion];
      const a = time * 0.09;
      camera.position.set((w - 1) / 2 + Math.cos(a) * w * 0.3, 2.45, (d - 1) / 2 + Math.sin(a) * d * 0.3);
      camera.lookAt((w - 1) / 2 - Math.cos(a) * 1.5, 0.9, (d - 1) / 2 - Math.sin(a) * 1.5);
    } else {
      if (controls && !paused) walk(dt);
      camera.position.set(player.x, EYE + Math.sin(player.bob) * 0.025, player.z);
      camera.rotation.set(player.pitch, player.yaw, 0);
    }
    if (held) held.position.set(0.28, -0.34 + Math.sin(player.bob) * 0.012, -0.72), held.rotation.set(0.22, -0.3, 0);
    if (build && state) updateBuild();
    setTarget(!menu && controls && !build ? findTarget() : null);
    if (post) post.render();
    else renderer.render(scene, camera);
  }

  return {
    setGame(g) {
      cancelBuild();
      game = g;
      furniture.forEach((e) => A.freeOwned(e.obj)); furniture.clear();
      people.forEach(removeActor); people.clear();
      staff.forEach(removeActor); staff.clear();
      boxSig = null; storageSig = ''; signOpen = null;
      Object.assign(player, { x: DOOR.x + 1, z: 4.5, yaw: 0.72, pitch: -0.22 });
    },
    update(dt, paused) { adapt(dt); update(dt, paused); },
    stats,
    setControls(v) { controls = v; if (!v) { keys.clear(); drag = null; setTarget(null); } },
    lockPointer: () => {}, // bewusst leer: Umsehen nur bei gehaltener Maustaste
    unlockPointer: () => { if (locked()) document.exitPointerLock(); },
    setSettings,
    startBuild,
    cancelBuild,
    building: () => !!build,
    menuMode(v) { menu = v; if (v) { cancelBuild(); keys.clear(); } },
    debug: {
      teleport(x, z, yaw = player.yaw, pitch = player.pitch) { Object.assign(player, { x, z, yaw, pitch }); },
      target: () => target,
      renderer, scene,
      stats: () => post?.stats() ?? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles },
    },
    dispose() {
      abort.abort();
      cancelBuild();
      ghostMat.dispose();
      this.setGame(null);
      A.freeOwned(room.group);
      A.freeOwned(street.group);
      street.dispose();
      lights.dispose();
      post?.dispose();
      A.disposeAll();
      renderer.dispose();
    },
  };
}
