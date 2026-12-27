const $ = s => document.querySelector(s);
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const framed = window.self !== window.top; // auto redirect does not work inside a preview frame

let toastTimer;
function toast(msg) {
  $('#toast').textContent = msg; $('#toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3500);
}

/* ---------- Menu links ---------- */
function setMenu(open) { $('#social').hidden = !open; $('#menuBtn').setAttribute('aria-expanded', open); }
$('#menuBtn').onclick = () => setMenu($('#social').hidden);
document.querySelectorAll('[data-s]').forEach(a => {
  const key = a.dataset.s, value = (window.SOCIAL[key] || '').trim();
  const href = { email: 'mailto:' + value, phone: 'tel:' + value.replace(/\s/g, ''), whatsapp: 'https://wa.me/' + value.replace(/\D/g, '') }[key] || value;
  a.href = value ? href : '#';
  if (value && !['email', 'phone'].includes(key)) { a.target = '_blank'; a.rel = 'noopener'; }
  a.onclick = e => {
    if (!value) { e.preventDefault(); toast(a.textContent.trim() + ' link has not been added yet'); }
    else if (key === 'phone' || key === 'email') toast(value);
  };
});

async function start() {
  const THREE = await import(THREE_URL);
  const canvas = $('#scene');
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050302');
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 60);
  scene.add(camera);

  /* ---------- Helpers ---------- */
  function texture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  const grain = (g, w, h, n, alpha) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * alpha})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  };
  const woodMap = (base, planks) => texture(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(30,12,2,${Math.random() * .35})`; g.lineWidth = Math.random() * 2;
      const x = Math.random() * w;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14, h / 3, x - 14, h * .66, x + Math.random() * 8, h); g.stroke();
    }
    if (planks) for (let x = 0; x < w; x += 64) {
      g.fillStyle = '#1a0b03'; g.fillRect(x, 0, 3, h); g.fillRect(x, (x * 3) % h, 64, 3);
    }
  });
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...o });
  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 32, 1);

  /* ---------- Lights (off at start) ---------- */
  const hemi = new THREE.HemisphereLight('#ffe9c8', '#2a1608', .06); scene.add(hemi); hemi.layers.enable(1);
  const point = (color, x, y, z) => { const l = new THREE.PointLight(color, 0, 30, 1); l.position.set(x, y, z); l.layers.enable(1); scene.add(l); return l; };
  const lampLight = point('#ffb45a', 0, 2.75, -3.6);
  const ceiling = point('#ffd9a0', 0, 7.2, 0);

  /* ---------- Room ---------- */
  const floorMap = woodMap('#5a3419', true);
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping; floorMap.repeat.set(3, 3);
  add(new THREE.PlaneGeometry(16, 16), std('#ffffff', { map: floorMap, roughness: .45 }), 0, 0, 0).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(16, 16), std('#3a2a1d'), 0, 8, 0).rotation.x = Math.PI / 2;
  for (let z = -6; z <= 6; z += 3) add(box(16, .25, .35), std('#2a1608'), 0, 7.88, z);
  add(new THREE.CircleGeometry(3.6, 48), std('#5e141c', { roughness: 1 }), 0, .02, -1).rotation.x = -Math.PI / 2;
  add(new THREE.RingGeometry(2.9, 3.1, 48), std('#b98a3a'), 0, .03, -1).rotation.x = -Math.PI / 2;
  add(new THREE.SphereGeometry(.5, 20, 12), std('#fff1d0', { emissive: '#ffcf80', emissiveIntensity: 0 }), 0, 7.5, 0).name = 'bulbTop';
  const topBulb = scene.getObjectByName('bulbTop');

  /* ---------- Shelves ---------- */
  const wood = std('#ffffff', { map: woodMap('#4a2812', false), roughness: .55 });
  const spines = [0, 1, 2].map(style => std('#ffffff', { roughness: .6, map: texture(64, 256, (g, w, h) => {
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, '#777'); shade.addColorStop(.35, '#eee'); shade.addColorStop(1, '#666');
    g.fillStyle = shade; g.fillRect(0, 0, w, h); grain(g, w, h, 900, .25);
    g.fillStyle = '#ffe2a0';
    [[18, 30, 214, 228], [22, 80, 88], [16, 24, 30, 232, 240]][style].forEach(y => g.fillRect(3, y, w - 6, 3));
    g.fillStyle = '#ffffffaa';
    for (let i = 0; i < 5; i++) g.fillRect(w / 2 - 8, 100 + i * 13 + style * 6, 16, 5);
  }) }));
  const paper = std('#e8ddc0');
  const colors = ['#6b1e22', '#1d3557', '#1f4d36', '#7a4a1e', '#3d2352', '#2b2b2b', '#9c7a3c', '#5a2d1a', '#c9b58c', '#14505a'];
  const fillGeo = box(1, 1, 1), dummy = new THREE.Object3D(), tint = new THREE.Color();
  const rows = [.3, 1.55, 2.8, 4.05, 5.3];
  // order: front, right, left, back
  const walls = [0, -Math.PI / 2, Math.PI / 2, Math.PI].map(a => {
    const g = new THREE.Group(); g.rotation.y = a;
    g.position.set(-Math.sin(a) * 7.9, 0, -Math.cos(a) * 7.9);
    scene.add(g); return g;
  });
  walls.forEach(wall => {
    add(box(16, 8, .1), std('#24140b'), 0, 4, -.15, wall);
    [...rows, 6.55].forEach(y => add(box(14.4, .12, .85), wood, 0, y, .35, wall));
    [-7.2, -3.6, 3.6, 7.2].forEach(x => add(box(.18, 6.6, .9), wood, x, 3.3, .37, wall));
    add(box(14.8, .3, 1), wood, 0, 6.75, .35, wall);

    const meshes = spines.map(m => {
      const mesh = new THREE.InstancedMesh(fillGeo, [paper, paper, paper, paper, m, m], 220);
      mesh.count = 0; mesh.frustumCulled = false; wall.add(mesh); return mesh;
    });
    rows.forEach(y => {
      let x = -7.05;
      while (x < 6.9) {
        const t = .1 + Math.random() * .14, h = .72 + Math.random() * .34;
        const post = [-3.6, 3.6].some(p => x + t > p - .12 && x < p + .12);
        if (!post) {
          const mesh = meshes[Math.floor(Math.random() * 3)];
          dummy.position.set(x + t / 2, y + .06 + h / 2, .32 + Math.random() * .08);
          dummy.scale.set(t * .93, h, .6);
          dummy.rotation.set(0, 0, Math.random() < .03 ? .09 : 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(mesh.count, dummy.matrix);
          mesh.setColorAt(mesh.count++, tint.set(colors[Math.floor(Math.random() * colors.length)]));
        }
        x += t + (Math.random() < .04 ? .2 : 0);
      }
    });
  });

  /* Linked books: separate cover, pages and spine so they really open */
  function makeBook(data) {
    const W = .75, H = 1.15, T = .34;
    const art = (w, h, draw) => std('#ffffff', { roughness: .5, map: texture(w, h, (g) => {
      g.fillStyle = data.color; g.fillRect(0, 0, w, h); grain(g, w, h, 1800, .14);
      g.fillStyle = g.strokeStyle = '#f4cf78'; g.textAlign = 'center'; g.textBaseline = 'middle';
      draw(g, w, h);
    }) });
    const cover = art(384, 576, (g, w, h) => {
      g.lineWidth = 6; g.strokeRect(24, 24, w - 48, h - 48); g.strokeRect(36, 36, w - 72, h - 72);
      g.font = 'bold 52px Georgia';
      data.title.split(' ').forEach((s, i) => g.fillText(s, w / 2, 220 + i * 66, w - 90));
      g.font = '24px Georgia'; g.fillText('AAMIR ABBAS', w / 2, h - 80);
    });
    const spine = art(128, 448, (g, w, h) => {
      [28, 40, h - 40, h - 28].forEach(y => g.fillRect(6, y, w - 12, 5));
      g.translate(w / 2, h / 2); g.rotate(Math.PI / 2);
      g.font = 'bold 54px Georgia'; g.fillText(data.title, 0, 2, h - 110);
    });
    const inside = std('#f0e6c8', { map: texture(256, 384, (g, w, h) => {
      g.fillStyle = '#f6eed8'; g.fillRect(0, 0, w, h); grain(g, w, h, 500, .08);
      g.fillStyle = '#4a3418'; g.textAlign = 'center'; g.font = 'bold 26px Georgia';
      g.fillText(data.title, w / 2, 80, w - 30); g.fillRect(70, 105, w - 140, 2);
      g.globalAlpha = .35;
      for (let y = 140; y < h - 40; y += 18) g.fillRect(28, y, w - 56 - Math.random() * 40, 4);
    }) });
    const leather = std(data.color);
    const book = new THREE.Group();
    add(box(W, H, .035), [leather, leather, leather, leather, leather, cover], 0, 0, -T / 2, book);
    add(box(W - .06, H - .07, T - .06), [paper, paper, paper, paper, inside, paper], .01, 0, 0, book);
    add(box(.05, H, T + .035), [leather, spine, leather, leather, leather, leather], -W / 2, 0, 0, book);
    const hinge = x => { const p = new THREE.Group(); p.position.set(-W / 2, 0, x); book.add(p); return p; };
    const front = hinge(T / 2);
    add(box(W, H, .035), [leather, leather, leather, leather, cover, inside], W / 2, 0, 0, front);
    const pages = [1, 2, 3, 4].map(i => {
      const p = hinge(T / 2 - .022 - i * .001);
      add(new THREE.PlaneGeometry(W - .08, H - .08), new THREE.MeshStandardMaterial({ map: inside.map, side: THREE.DoubleSide }), (W - .08) / 2 + .02, 0, 0, p);
      return p;
    });
    book.userData = { data, front, pages };
    return book;
  }
  /* Side table: projects behind (raised), other sections in front */
  add(box(1.9, .14, 7.6), wood, -5.9, 1.13, 0);
  [-3.6, 3.6].forEach(z => [-6.7, -5.1].forEach(x => add(box(.14, 1.1, .14), wood, x, .55, z)));
  add(box(.6, .95, 7.2), wood, -6.45, 1.67, 0);
  const books = [];
  const place = (list, x, baseY) => list.forEach((data, i) => {
    const b = makeBook(data), gap = Math.min(1.05, 7 / list.length);
    b.position.set(x, baseY + .575, ((list.length - 1) / 2 - i) * gap);
    b.rotation.y = Math.PI / 2; // cover faces the room
    b.userData.home = { parent: scene, pos: b.position.clone(), quat: b.quaternion.clone() };
    scene.add(b); books.push(b);
  });
  place(window.BOOKS.filter(b => b.project), -6.45, 2.15);
  place(window.BOOKS.filter(b => !b.project), -5.45, 1.2);

  /* Name plaque */
  add(box(4.6, .85, .1), std('#ffffff', { map: texture(920, 170, (g, w, h) => {
    g.fillStyle = '#2a1608'; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#f4cf78'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 82px Georgia'; g.fillText('Aamir Abbas', w / 2, h / 2);
  }) }), 0, 7.3, .2, walls[0]);

  /* ---------- Desk and lamp ---------- */
  const brass = std('#b98a3a', { metalness: .6, roughness: .35 });
  add(box(3.2, .14, 1.6), wood, 0, 1.3, -3.8);
  [[-1.45, -.65], [1.45, -.65], [-1.45, .65], [1.45, .65]].forEach(([x, z]) => add(box(.14, 1.3, .14), wood, x, .65, -3.8 + z));
  const lamp = new THREE.Group(); lamp.position.set(0, 1.37, -3.8); scene.add(lamp);
  add(cyl(.28, .34, .1), brass, 0, .05, 0, lamp);
  add(cyl(.045, .045, 1.2), brass, 0, .7, 0, lamp);
  const shade = std('#1f6b45', { side: THREE.DoubleSide, emissive: '#2c8a57', emissiveIntensity: 0 });
  add(new THREE.CylinderGeometry(.28, .65, .55, 32, 1, true), shade, 0, 1.45, 0, lamp);
  const bulb = std('#fff6dc', { emissive: '#ffc56e', emissiveIntensity: 0 });
  add(new THREE.SphereGeometry(.16, 16, 12), bulb, 0, 1.27, 0, lamp);
  add(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), 0, .13, .3, lamp); // switch
  [['#6b1e22', 0], ['#1d3557', 1], ['#1f4d36', 2]].forEach(([c, i]) => add(box(.8 - i * .06, .14, .55), std(c), -1, 1.45 + i * .14, -3.7).rotation.y = i * .18);

  /* ---------- Third-person character ---------- */
  const hero = new THREE.Group(); hero.position.set(0, 0, 3); hero.rotation.y = Math.PI; scene.add(hero);
  const skin = std('#c98e68'), hoodie = std('#23385e'), jeans = std('#27272e'), hair = std('#17100c');
  const limb = (x, y, len, r, mat, parent = hero) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); parent.add(pivot);
    add(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, -len / 2, 0, pivot);
    return pivot;
  };
  const legs = [-.17, .17].map(x => limb(x, 1.05, .85, .13, jeans));
  const arms = [-.46, .46].map(x => limb(x, 1.85, .68, .1, hoodie));
  add(new THREE.CapsuleGeometry(.32, .5, 6, 16), hoodie, 0, 1.5, 0, hero);
  add(new THREE.SphereGeometry(.27, 24, 18), skin, 0, 2.3, 0, hero);
  add(new THREE.SphereGeometry(.29, 24, 12, 0, Math.PI * 2, 0, Math.PI * .55), hair, 0, 2.34, -.03, hero).rotation.x = -.3;
  [-.09, .09].forEach(x => add(new THREE.SphereGeometry(.033, 8, 8), hair, x, 2.32, .255, hero));
  // [minX, maxX, minZ, maxZ]: side table and desk
  const blocks = [[-7.6, -4.6, -4.2, 4.2], [-2, 2, -5, -2.6]];
  const free = (x, z) => Math.abs(x) < 6.6 && Math.abs(z) < 6.6 && !blocks.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);

  /* ---------- Light on / off ---------- */
  let lit = false, level = 0;
  function toggleLamp() {
    lit = !lit;
    document.body.classList.toggle('lit', lit);
    $('#lamp').textContent = lit ? '💡 Off' : '💡 Turn on the lamp';
    $('#hint').textContent = lit ? 'Joystick / WASD to walk · drag to look · tap a book' : 'It is dark… press the lamp button';
  }
  $('#lamp').onclick = toggleLamp;

  /* ---------- Opening a book ---------- */
  let active = null, anims = [];
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const tween = (dur, step, delay = 0) => anims.push({ t: -delay, dur, step });
  function fly(obj, pos, quat, dur, delay) {
    let p, q;
    tween(dur, k => { p ||= obj.position.clone(); q ||= obj.quaternion.clone(); obj.position.lerpVectors(p, pos, k); obj.quaternion.slerpQuaternions(q, quat, k); }, delay);
  }
  function openBook(b) {
    if (active || !lit) { if (!lit) toast('Turn on the lamp first 💡'); return; }
    active = b;
    setMenu(false); hero.visible = false; document.body.classList.add('opening');
    b.traverse(o => o.layers.set(1));
    const { data, front, pages } = b.userData;
    const url = data.url.trim();
    camera.attach(b);
    const portrait = camera.aspect < 1;
    fly(b, new THREE.Vector3(portrait ? .22 : .3, 0, portrait ? -2.6 : -2.3), new THREE.Quaternion(), 1.1, 0);
    tween(1, k => { front.rotation.y = -2.85 * k; }, 1.1);
    pages.forEach((p, i) => tween(.6, k => { p.rotation.y = -(2.75 - i * .12) * k; }, 1.5 + i * .18));
    tween(.1, () => {}, 2.7);
    anims[anims.length - 1].done = () => {
      $('#open').hidden = false;
      $('#openTitle').textContent = data.title;
      $('#go').hidden = !url;
      if (!url) return toast(data.title + ': link has not been added yet');
      $('#go').href = url;
      if (!framed) { $('#fade').classList.add('on'); setTimeout(() => location.assign(url), 550); }
    };
  }
  function putBack() {
    if (!active) return;
    const b = active, { home, front, pages } = b.userData;
    active = null; anims = [];
    $('#open').hidden = true; $('#fade').classList.remove('on');
    [front, ...pages].forEach(p => { const from = p.rotation.y; tween(.4, k => { p.rotation.y = from * (1 - k); }); });
    home.parent.attach(b);
    hero.visible = true; document.body.classList.remove('opening');
    fly(b, home.pos, home.quat, .9, .3);
    anims[anims.length - 1].done = () => { if (active !== b) b.traverse(o => o.layers.set(0)); };
  }
  $('#back').onclick = putBack;
  addEventListener('pageshow', e => { if (e.persisted) putBack(); }); // returning with the back button

  /* ---------- Controls ---------- */
  const VIEWS = [['eye', '👁 Eye view'], ['front', '🙂 Front view'], ['third', '🎥 Third person']];
  let view = 0;
  const mode = () => VIEWS[view][0];
  const camYaw = () => yaw + (mode() === 'front' ? Math.PI : 0);
  $('#view').onclick = () => { view = (view + 1) % VIEWS.length; $('#view').textContent = VIEWS[view][1]; pitch = mode() === 'eye' ? 0 : .12; };
  let yaw = 0, pitch = 0, dist = 4.6, moved = 0, pinch = 0, step = 0, target = null;
  const pointers = new Map(), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const keys = new Set(), stick = { x: 0, y: 0, id: null };
  const clamp = THREE.MathUtils.clamp;
  ray.layers.enableAll();
  function hit(e) {
    mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const found = ray.intersectObjects([...books, lamp], true)[0];
    let o = found && found.object;
    while (o && o !== lamp && !books.includes(o)) o = o.parent;
    return o;
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) moved = 0;
    pinch = 0; target = null; setMenu(false);
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (active) return;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) dist = clamp(dist + (pinch - d) * .02, 2.5, 7.5);
      pinch = d; return;
    }
    yaw -= dx * .006;
    pitch = clamp(pitch + dy * .004, -.25, .75);
  });
  const up = e => {
    const tap = pointers.size === 1 && moved < 8 && e.type === 'pointerup';
    pointers.delete(e.pointerId); pinch = 0;
    if (!tap || active) return;
    const o = hit(e);
    if (o === lamp) toggleLamp(); else if (o) openBook(o);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (!active) dist = clamp(dist + e.deltaY * .005, 2.5, 7.5); }, { passive: true });

  const joy = $('#stick'), knob = $('#knob');
  function moveStick(e) {
    const r = joy.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 40, y = (e.clientY - r.top - r.height / 2) / 40;
    const len = Math.max(1, Math.hypot(x, y)); stick.x = x / len; stick.y = y / len;
    knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`;
  }
  joy.addEventListener('pointerdown', e => { stick.id = e.pointerId; joy.setPointerCapture(e.pointerId); target = null; moveStick(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
  const release = () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', release);
  joy.addEventListener('pointercancel', release);

  addEventListener('keydown', e => {
    if (e.key === 'Escape') { setMenu(false); putBack(); }
    keys.add(e.code); target = null;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); release(); });
  $('#goBooks').onclick = () => { target = new THREE.Vector3(-2.3, 0, 0); };

  function walk(dt) {
    const down = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
    const side = stick.x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft');
    const fwd = -stick.y + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown');
    const a = camYaw();
    let vx = side * Math.cos(a) - fwd * Math.sin(a);
    let vz = -side * Math.sin(a) - fwd * Math.cos(a);
    if (target) { // "Go to books": walk there, then face the table
      vx = target.x - hero.position.x; vz = target.z - hero.position.z;
      const turn = Math.atan2(Math.sin(Math.PI / 2 - camYaw()), Math.cos(Math.PI / 2 - camYaw()));
      yaw += turn * Math.min(1, dt * 4); pitch += ((mode() === 'eye' ? .08 : .5) - pitch) * Math.min(1, dt * 4);
      if (Math.hypot(vx, vz) < .15) {
        vx = vz = 0; hero.rotation.y = -Math.PI / 2;
        if (Math.abs(turn) < .02) target = null;
      }
    }
    const len = Math.hypot(vx, vz);
    if (len > .05) {
      const speed = 3.6 * dt / Math.max(1, len), p = hero.position;
      if (free(p.x + vx * speed, p.z)) p.x += vx * speed;
      if (free(p.x, p.z + vz * speed)) p.z += vz * speed;
      const face = Math.atan2(vx, vz) - hero.rotation.y;
      hero.rotation.y += Math.atan2(Math.sin(face), Math.cos(face)) * Math.min(1, dt * 12);
      step += dt * 9;
    } else step = 0;
    legs.forEach((l, i) => { l.rotation.x = Math.sin(step + i * Math.PI) * .6; });
    arms.forEach((a, i) => { a.rotation.x = -Math.sin(step + i * Math.PI) * .45; });
  }
  function follow() {
    const p = hero.position, a = camYaw(), flat = Math.cos(pitch) * dist;
    hero.visible = mode() !== 'eye';
    if (mode() === 'eye') { // camera at the character's eyes
      camera.position.set(p.x, 2.45, p.z);
      camera.lookAt(p.x - Math.sin(a) * Math.cos(pitch), 2.45 - Math.sin(pitch), p.z - Math.cos(a) * Math.cos(pitch));
      return;
    }
    camera.position.set(
      clamp(p.x + Math.sin(a) * flat, -7, 7),
      clamp(2.7 + Math.sin(pitch) * dist, 1.2, 7.4),
      clamp(p.z + Math.cos(a) * flat, -7, 7));
    camera.lookAt(p.x, 2.3, p.z);
  }
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; }
  addEventListener('resize', resize); resize();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    if (!active) { walk(dt); follow(); }
    camera.fov = camera.aspect < 1 ? 74 : 58; camera.updateProjectionMatrix();
    level += ((lit ? 1 : 0) - level) * (1 - Math.pow(.08, dt));
    hemi.intensity = .06 + 1.5 * level;
    lampLight.intensity = 14 * level;
    ceiling.intensity = 22 * level;
    bulb.emissiveIntensity = 2 * level; shade.emissiveIntensity = .4 * level;
    topBulb.material.emissiveIntensity = level;
    for (const a of [...anims]) {
      a.t += dt;
      if (a.t < 0) continue;
      const p = Math.min(a.t / a.dur, 1);
      a.step(ease(p));
      if (p === 1) { anims.splice(anims.indexOf(a), 1); a.done?.(); }
    }
    camera.layers.set(0);
    renderer.autoClear = true; renderer.render(scene, camera);
    if (active || books.some(b => b.children[0].layers.mask !== 1)) {
      // draw the opened book on top, so walls and tables never cut through it
      const bg = scene.background; scene.background = null;
      renderer.autoClear = false; renderer.clearDepth();
      camera.layers.set(1); renderer.render(scene, camera);
      scene.background = bg;
    }
  });
}

/* Simple list if 3D fails */
start().catch(err => {
  console.error(err);
  ['#lamp', '#scene', '#stick', '#goBooks'].forEach(s => { $(s).hidden = true; });
  $('#hint').textContent = '3D could not load. Check your internet connection or WebGL.';
  $('#list').hidden = false;
  window.BOOKS.forEach(b => {
    const btn = document.createElement('button');
    btn.textContent = b.title;
    btn.onclick = () => {
      if (!b.url) return toast(b.title + ': link has not been added yet');
      const a = document.createElement('a'); a.href = b.url; a.target = '_blank'; a.rel = 'noopener'; a.click();
    };
    $('#list').appendChild(btn);
  });
});
