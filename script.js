const $ = s => document.querySelector(s);
const byId = id => BOOKS.find(b => b.id === id);
let current = null, chapter = 0, inspecting = null;

/* ---------- Reader (3D ke bina bhi chalta hai) ---------- */
function openReader(book, ch = 0) {
  current = book;
  $('#rTitle').textContent = book.icon + ' ' + book.title;
  $('#rSub').textContent = book.sub;
  $('#chapters').innerHTML = '';
  book.chapters.forEach((c, i) => {
    const li = document.createElement('li');
    li.textContent = c.h; li.tabIndex = 0;
    li.onclick = () => showChapter(i);
    li.onkeydown = e => { if (e.key === 'Enter') showChapter(i); };
    $('#chapters').appendChild(li);
  });
  $('#reader').hidden = false;
  $('#inspect').hidden = true;
  showChapter(ch);
}
function showChapter(i) {
  const list = current.chapters;
  chapter = (i + list.length) % list.length;
  const c = list[chapter], page = $('#page');
  page.innerHTML = '';
  const add = (tag, text, parent = page) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    parent.appendChild(el); return el;
  };
  add('h3', c.h); add('p', c.p);
  if (c.img) { const im = add('img'); im.src = c.img; im.alt = c.h; }
  if (c.code) add('pre', c.code);
  if (c.tags) { const d = add('div'); d.className = 'tags'; c.tags.forEach(t => add('span', t, d)); }
  [...$('#chapters').children].forEach((li, n) => li.classList.toggle('on', n === chapter));
  $('#num').textContent = (chapter + 1) + ' / ' + list.length;
  page.classList.remove('flip'); void page.offsetWidth; page.classList.add('flip');
}
$('#prev').onclick = () => showChapter(chapter - 1);
$('#next').onclick = () => showChapter(chapter + 1);

let library = null; // 3D controller
function choose(id, ch) {
  closePanels();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.go === id));
  if (library) library.select(byId(id), ch); else openReader(byId(id), ch);
}
function closeAll() {
  $('#reader').hidden = true; $('#inspect').hidden = true;
  if (library) library.putBack();
}
function closePanels() { $('#nav').classList.remove('show'); $('#lib').classList.remove('show'); }

/* ---------- UI ---------- */
BOOKS.forEach(b => {
  const btn = document.createElement('button');
  btn.textContent = b.icon + '  ' + b.title;
  btn.onclick = () => choose(b.id);
  $('#libList').appendChild(btn);
});
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => choose(b.dataset.go));
$('[data-lib]').onclick = () => { $('#nav').classList.remove('show'); $('#lib').classList.add('show'); };
$('#menuBtn').onclick = () => { $('#lib').classList.remove('show'); $('#nav').classList.toggle('show'); };
$('#libBtn').onclick = () => { $('#nav').classList.remove('show'); $('#lib').classList.toggle('show'); };
$('#explore').onclick = () => choose('about');
$('#close').onclick = closeAll;
$('#back').onclick = closeAll;
$('#open').onclick = () => openReader(inspecting.book, inspecting.ch);
addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeAll(); closePanels(); }
  if (!$('#reader').hidden) {
    if (e.key === 'ArrowRight') showChapter(chapter + 1);
    if (e.key === 'ArrowLeft') showChapter(chapter - 1);
  }
});
$('#search').oninput = e => {
  const q = e.target.value.trim().toLowerCase(), box = $('#results');
  box.innerHTML = ''; box.hidden = !q;
  if (!q) return;
  BOOKS.forEach(b => b.chapters.forEach((c, i) => {
    if (![b.title, c.h, c.p, ...(c.tags || [])].join(' ').toLowerCase().includes(q)) return;
    const btn = document.createElement('button');
    btn.textContent = b.icon + ' ' + b.title + ' › ' + c.h;
    btn.onclick = () => { box.hidden = true; e.target.value = ''; choose(b.id, i); };
    box.appendChild(btn);
  }));
  if (!box.children.length) box.textContent = 'Kuch nahi mila';
};

/* ---------- 3D Library ---------- */
function buildLibrary() {
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const mobile = Math.min(innerWidth, innerHeight) < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070b1e');
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 100);
  scene.add(camera);
  scene.add(new THREE.HemisphereLight('#bcd4ff', '#1a1430', 0.85));
  const lamp = (c, i, x, y, z) => { const l = new THREE.PointLight(c, i, 26); l.position.set(x, y, z); scene.add(l); };
  lamp('#2f8cff', 1, 0, 4, -7); lamp('#ffd9a8', .55, 0, 9, 1); lamp('#7c5cff', .6, -9, 5, 3); lamp('#2f8cff', .6, 9, 5, 3);

  const room = new THREE.Group(); scene.add(room);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .2, ...o });
  const glow = color => new THREE.MeshBasicMaterial({ color });
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = room) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n = 40) => new THREE.CylinderGeometry(a, b, h, n);
  const ring = (r, t, color, y, parent = room) => {
    const m = add(new THREE.TorusGeometry(r, t, 8, 120), glow(color), 0, y, 0, parent);
    m.rotation.x = Math.PI / 2; return m;
  };
  function texture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }
  function label(text, w, h, size) {
    return new THREE.MeshBasicMaterial({ transparent: true, map: texture(w * 128, h * 128, (g, W, H) => {
      g.fillStyle = '#0a1640'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#3d9bff'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 ${size}px system-ui`; g.fillText(text, W / 2, H / 2, W - 30);
    }) });
  }

  /* Deewar, ceiling, galaxy */
  add(new THREE.CylinderGeometry(14.2, 14.2, 11, 72, 1, true), std('#121a38', { side: THREE.BackSide }), 0, 5.5, 0);
  [.12, 8.4, 10.2].forEach(y => ring(13.9, .06, y > 9 ? '#ffd7a1' : '#2f8cff', y));
  const ceil = add(new THREE.RingGeometry(6, 14.2, 72), std('#141a33'), 0, 11, 0); ceil.rotation.x = Math.PI / 2;
  const galaxy = add(new THREE.CircleGeometry(6, 72), new THREE.MeshBasicMaterial({ map: texture(1024, 1024, (g, W) => {
    g.fillStyle = '#050a24'; g.fillRect(0, 0, W, W);
    const rg = g.createRadialGradient(512, 512, 10, 512, 512, 420);
    rg.addColorStop(0, '#fff3e0'); rg.addColorStop(.15, '#b77cff99'); rg.addColorStop(.6, '#2f6bff44'); rg.addColorStop(1, '#0000');
    g.fillStyle = rg; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 2600; i++) {
      const arm = i % 2 * Math.PI, d = Math.random() ** .8 * 480, a = arm + d * .014 + (Math.random() - .5) * .9;
      g.fillStyle = ['#fff', '#9fd0ff', '#d9b3ff'][i % 3];
      g.fillRect(512 + Math.cos(a) * d, 512 + Math.sin(a) * d, 2, 2);
    }
  }) }), 0, 10.98, 0);
  galaxy.rotation.x = Math.PI / 2;
  ring(6, .14, '#2f8cff', 10.9); ring(7.2, .07, '#ffd7a1', 10.9);

  /* Bookshelves */
  const clickable = [], featured = {};
  const bookColors = ['#1b3a6b', '#7a1f2b', '#d9cbb0', '#0f5d6e', '#35245f', '#a8641c', '#20242e', '#2456a8'];
  const dummy = new THREE.Object3D(), bookGeo = box(1, 1, 1), bookMat = std('#ffffff', { roughness: .5 });
  function coverMaterials(b) {
    const face = (w, h, draw) => new THREE.MeshBasicMaterial({ map: texture(w, h, draw) });
    const base = (g, W, H) => {
      g.fillStyle = b.color; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#ffd98a'; g.lineWidth = 8; g.strokeRect(14, 14, W - 28, H - 28);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    };
    const front = face(384, 512, (g, W, H) => {
      base(g, W, H); g.font = '110px system-ui'; g.fillText(b.icon, W / 2, 170);
      g.font = '700 46px system-ui';
      b.title.split(' & ').forEach((t, i) => g.fillText((i ? '& ' : '') + t, W / 2, 310 + i * 56, W - 50));
      g.font = '24px system-ui'; g.fillText('AAMIR ABBAS', W / 2, 455);
    });
    const spine = face(128, 512, (g, W, H) => {
      base(g, W, H); g.translate(W / 2, H / 2); g.rotate(Math.PI / 2);
      g.font = '700 40px system-ui'; g.fillText(b.title, 0, 0, H - 60);
    });
    const backside = face(384, 512, (g, W, H) => {
      base(g, W, H); g.font = '28px system-ui';
      b.chapters.forEach((c, i) => g.fillText(c.h, W / 2, 130 + i * 60, W - 50));
    });
    const paper = glow('#e9e2cf');
    return [paper, spine, paper, paper, front, backside]; // +x,-x,+y,-y,+z,-z
  }

  BOOKS.forEach(b => {
    const a = THREE.MathUtils.degToRad(b.angle);
    const bay = new THREE.Group();
    bay.position.set(Math.sin(a) * 13, 0, -Math.cos(a) * 13);
    bay.rotation.y = -a; room.add(bay);
    const frame = std('#1c2444', { metalness: .6, roughness: .35 });
    add(box(5.6, 8, .2), std('#0b1028'), 0, 4, -.45, bay);
    [-2.8, 2.8].forEach(x => { add(box(.16, 8, 1), frame, x, 4, 0, bay); add(box(.05, 8, .05), glow('#2f8cff'), x, 4, .52, bay); });
    const rows = [.4, 1.9, 3.4, 4.9, 6.4, 7.9];
    rows.forEach(y => { add(box(5.6, .12, 1), frame, 0, y, 0, bay); add(box(5.4, .03, .03), glow('#4aa8ff'), 0, y - .07, .5, bay); });

    const books = new THREE.InstancedMesh(bookGeo, bookMat, 150);
    let n = 0;
    rows.slice(0, 5).forEach((y, row) => {
      let x = -2.65;
      while (x < 2.55 && n < 150) {
        const w = .12 + Math.random() * .13, h = .85 + Math.random() * .4;
        if (!(row === 2 && x + w > -.8 && x < .8)) {   // featured book ki jagah
          dummy.position.set(x + w / 2, y + .06 + h / 2, -.05);
          dummy.scale.set(w * .9, h, .7); dummy.updateMatrix();
          books.setMatrixAt(n, dummy.matrix);
          books.setColorAt(n, new THREE.Color(bookColors[Math.floor(Math.random() * bookColors.length)]));
          n++;
        }
        x += w + (Math.random() < .04 ? .25 : 0);
      }
    });
    books.count = n; books.frustumCulled = false; books.userData.id = b.id; bay.add(books); clickable.push(books);

    add(box(4.6, .7, .1), label(b.title, 4.6, .7, 50), 0, 8.55, .5, bay);
    const hero = add(box(.95, 1.3, .3), coverMaterials(b), 0, 4.13, .32, bay);
    hero.userData.id = b.id; featured[b.id] = hero; clickable.push(hero);
    add(box(1.2, .05, .5), glow('#7fd8ff'), 0, 3.48, .35, bay);
  });

  /* Center screen (saamne) */
  add(box(5, 7.6, .25), std('#08102c'), 0, 4.2, -12.9);
  add(new THREE.PlaneGeometry(4.7, 7.2), new THREE.MeshBasicMaterial({ map: texture(640, 980, (g, W, H) => {
    const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, '#0c1a4a'); lg.addColorStop(1, '#061034');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#2f8cff'; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '700 76px system-ui'; g.fillText('Aamir Abbas', W / 2, 140, W - 60);
    g.font = '34px system-ui'; g.fillText('Dream  •  Learn  •  Build', W / 2, 210);
    g.fillRect(100, 260, W - 200, 2);
    g.font = '34px system-ui'; g.fillText('“Turning Ideas into', W / 2, 340); g.fillText('Innovative Solutions”', W / 2, 390);
  }) }), 0, 4.2, -12.76);
  [-2.7, 2.7].forEach(x => add(box(.1, 7.6, .1), glow('#38a0ff'), x, 4.2, -12.7));

  /* Hologram globe */
  const podium = new THREE.Group(); podium.position.set(0, 0, -9.2); room.add(podium);
  add(cyl(2.1, 2.3, .3), std('#1a2244', { metalness: .8 }), 0, .15, 0, podium);
  add(cyl(1.5, 1.6, .5), std('#232d55', { metalness: .8 }), 0, .55, 0, podium);
  [[2.2, .1], [1.55, .82], [1, .84]].forEach(([r, y]) => ring(r, .05, '#4ab4ff', y, podium));
  const earth = texture(1024, 512, (g, W, H) => {
    g.fillStyle = '#0b3fae'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8fe0ff';
    // [lon, lat, rx, ry] — stylised continents, dots se
    [[-100,48,32,20],[-90,28,12,12],[-60,-12,18,24],[-66,-38,7,16],[18,8,24,28],[25,-18,13,16],[15,50,24,13],[75,50,60,20],[78,22,11,13],[108,32,20,16],[134,-25,19,11],[-42,73,14,9]]
      .forEach(([lon, lat, rx, ry]) => {
        for (let i = 0; i < rx * ry * 3; i++) {
          const t = Math.random() * 7, r = Math.sqrt(Math.random()) * (.75 + Math.random() * .4);
          g.fillRect((lon + 180 + Math.cos(t) * r * rx) / 360 * W, (90 - lat - Math.sin(t) * r * ry) / 180 * H, 4, 4);
        }
      });
    g.strokeStyle = '#7cc8ff55';
    for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * W / 12, 0); g.lineTo(i * W / 12, H); g.moveTo(0, i * H / 12); g.lineTo(W, i * H / 12); g.stroke(); }
  });
  const globe = add(new THREE.SphereGeometry(1.45, 48, 32), new THREE.MeshBasicMaterial({ map: earth, transparent: true, opacity: .92 }), 0, 2.6, 0, podium);
  add(new THREE.SphereGeometry(1.62, 32, 24), new THREE.MeshBasicMaterial({ color: '#3fa2ff', transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 2.6, 0, podium);
  const orbit = ring(1.95, .015, '#7fd8ff', 2.6, podium);

  /* Coffee table + books */
  const table = new THREE.Group(); table.position.set(.7, 0, -1.6); room.add(table);
  add(cyl(1.9, 1.9, .14), std('#2a2233', { metalness: .7, roughness: .3 }), 0, 1.05, 0, table);
  ring(1.9, .025, '#c9a46a', 1.05, table);
  add(cyl(.5, 1, 1), std('#171a2c'), 0, .5, 0, table);
  [['Web Development', 'programming', 3], ['Machine Learning', 'ai', 1], ['C++', 'programming', 1], ['Python', 'programming', 0]].forEach(([t, id, ch], i) => {
    const side = std('#12214a'), front = label(t, 1.7, .22, 24);
    const m = add(box(1.7 - i * .06, .22, 1), [side, side, side, side, front, side], -.6, 1.24 + i * .23, 0, table);
    m.userData = { id, ch }; clickable.push(m);
  });
  const crystal = add(new THREE.SphereGeometry(.34, 32, 24), new THREE.MeshBasicMaterial({ map: earth, color: '#bfe8ff' }), .75, 1.55, .35, table);
  add(cyl(.3, .34, .1), std('#c9a46a', { metalness: .9 }), .75, 1.17, .35, table);
  add(cyl(.22, .2, .6), std('#12141f'), 1.3, 1.42, -.3, table);
  [-.1, 0, .11].forEach((x, i) => { add(cyl(.025, .025, .7, 8), std('#1c2b55'), 1.3 + x, 1.95, -.3, table).rotation.z = (i - 1) * -.2; });

  /* Rug, sofa, plants, robot */
  const rug = add(new THREE.CircleGeometry(3.6, 64), std('#10142b', { roughness: 1 }), .5, .02, -1.4); rug.rotation.x = -Math.PI / 2;
  const sofa = new THREE.Group(); sofa.position.set(-6.4, 0, -4.2); sofa.rotation.y = .75; room.add(sofa);
  const fab = std('#22305c', { roughness: 1, metalness: 0 });
  add(box(3.2, .8, 1.6), fab, 0, .65, 0, sofa); add(box(3.2, 1.3, .45), fab, 0, 1.5, -.65, sofa);
  [-1.65, 1.65].forEach(x => add(box(.45, 1, 1.6), fab, x, 1.1, 0, sofa));
  add(box(.8, .7, .25), std('#111a3a'), -.6, 1.4, -.3, sofa).rotation.z = .2;
  function plant(x, y, z, s) {
    const p = new THREE.Group(); p.position.set(x, y, z); p.scale.setScalar(s); room.add(p);
    add(cyl(.4, .3, .7, 20), std('#dfe3ee'), 0, .35, 0, p);
    const leaf = std('#1f7a4d', { roughness: .8 });
    for (let i = 0; i < 22; i++) {
      const m = add(new THREE.SphereGeometry(.22, 8, 6), leaf, Math.cos(i * 2.4) * .35 * Math.random() * 1.6, .85 + Math.random() * .9, Math.sin(i * 2.4) * .35, p);
      m.scale.set(.6, 1.5, .25); m.rotation.set(Math.random() - .5, i, Math.random() - .5);
    }
  }
  plant(9.5, 0, -4, 1.5); plant(-9.5, 0, 4, 1.5); plant(-.1, 1.12, -2.5, .5); plant(4, 0, -10.8, 1);
  const robot = new THREE.Group(); robot.position.set(-4.6, 0, -9.6); robot.rotation.y = .4; room.add(robot);
  const white = std('#e8edf8', { roughness: .25 });
  add(cyl(.35, .45, .8), white, 0, .9, 0, robot);
  add(new THREE.SphereGeometry(.45, 24, 18), white, 0, 1.75, 0, robot);
  add(box(.55, .28, .1), glow('#061030'), 0, 1.75, .42, robot);
  [-.12, .12].forEach(x => add(new THREE.SphereGeometry(.05, 10, 8), glow('#5fd8ff'), x, 1.76, .48, robot));
  [-.18, .18].forEach(x => add(cyl(.1, .12, .5, 12), white, x, .25, 0, robot));

  /* Reflective floor: room ki ulti copy + halka transparent marble */
  if (!mobile) {
    const mirror = room.clone(); mirror.scale.y = -1; scene.add(mirror);
    // r128 clone instance colors copy nahi karta
    const from = [], to = [];
    room.traverse(o => o.isInstancedMesh && from.push(o));
    mirror.traverse(o => o.isInstancedMesh && to.push(o));
    to.forEach((m, i) => { m.instanceColor = from[i].instanceColor; });
  }
  const marble = texture(1024, 1024, (g, W) => {
    g.fillStyle = '#1d2547'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 70; i++) {
      let x = Math.random() * W, y = Math.random() * W;
      g.strokeStyle = `rgba(190,210,255,${Math.random() * .16})`; g.lineWidth = Math.random() * 3;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 6; j++) { x += Math.random() * 90; y += (Math.random() - .5) * 70; g.lineTo(x, y); }
      g.stroke();
    }
  });
  const floor = add(new THREE.CircleGeometry(14.2, 72), std('#ffffff', { map: marble, transparent: true, opacity: mobile ? 1 : .84, roughness: .25, metalness: .4 }), 0, 0, 0, scene);
  floor.rotation.x = -Math.PI / 2;

  /* Floating dust */
  const pts = [];
  for (let i = 0; i < (mobile ? 150 : 450); i++) { const a = Math.random() * 7, r = Math.random() * 12; pts.push(Math.cos(a) * r, Math.random() * 10, Math.sin(a) * r); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#8fd4ff', size: .045, transparent: true, opacity: .7 })); scene.add(dust);

  /* ---------- Camera & controls ---------- */
  const view = { yaw: 0, pitch: 0, dist: 5.5 };
  const goal = { yaw: 0, pitch: 0, dist: 5.5 };
  let auto = false, moved = 0, pinch = 0;
  const pointers = new Map(), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const clamp = THREE.MathUtils.clamp;
  const zoom = d => { goal.dist = clamp(goal.dist + d, -5, 7); };
  const setAuto = v => { auto = v; $('#auto').classList.toggle('on', v); };
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 76 : 58;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  function pick(e) {
    mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(clickable)[0];
    return hit && hit.object;
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) moved = 0;
    pinch = 0; setAuto(false); closePanels();
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) { canvas.style.cursor = !inspecting && pick(e) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (inspecting) { inspecting.mesh.rotation.y += dx * .012; inspecting.mesh.rotation.x += dy * .012; return; }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoom((pinch - d) * .03);
      pinch = d; return;
    }
    goal.yaw -= dx * .005;
    goal.pitch = clamp(goal.pitch + dy * .003, -.35, .7);
  });
  const up = e => {
    const tapped = pointers.size === 1 && moved < 8 && e.type === 'pointerup';
    pointers.delete(e.pointerId); pinch = 0;
    if (tapped && !inspecting) { const o = pick(e); if (o) choose(o.userData.id, o.userData.ch); }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (!inspecting) zoom(e.deltaY * .008); }, { passive: true });
  $('#left').onclick = () => { goal.yaw -= Math.PI / 4; };
  $('#right').onclick = () => { goal.yaw += Math.PI / 4; };
  $('#auto').onclick = () => setAuto(!auto);
  $('#spin').onclick = () => { closePanels(); putBack(); $('#inspect').hidden = true; setAuto(!auto); };
  $('#zin').onclick = () => zoom(-2);
  $('#zout').onclick = () => zoom(2);

  /* ---------- Book selection ---------- */
  let timeline = null;
  function putBack() {
    if (!inspecting) return;
    const { mesh, home } = inspecting;
    inspecting = null;
    if (timeline) timeline.kill();
    home.parent.attach(mesh);
    gsap.to(mesh.position, { ...home.pos, duration: .8, ease: 'power2.inOut' });
    gsap.to(mesh.rotation, { x: 0, y: 0, z: 0, duration: .8 });
    gsap.to(mesh.scale, { x: 1, y: 1, z: 1, duration: .8 });
  }
  function select(book, ch = 0) {
    $('#reader').hidden = true;
    putBack(); setAuto(false);
    const mesh = featured[book.id];
    gsap.killTweensOf([mesh.position, mesh.rotation, mesh.scale]);
    const home = { parent: mesh.parent, pos: { x: 0, y: 4.13, z: .32 } };
    // camera ko shelf ki taraf chhote raaste se ghumao
    let turn = THREE.MathUtils.degToRad(book.angle) - goal.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    goal.yaw += turn; goal.pitch = 0;
    inspecting = { book, ch, mesh, home };
    $('#inspectTitle').textContent = book.title;
    $('#inspect').hidden = false;
    timeline = gsap.timeline();
    timeline.to({}, { duration: .7 }).add(() => {
      camera.attach(mesh);
      const scale = camera.aspect < 1 ? .85 : 1.1;
      gsap.to(mesh.position, { x: 0, y: .05, z: -3, duration: 1, ease: 'power3.out' });
      gsap.to(mesh.scale, { x: scale, y: scale, z: scale, duration: 1 });
      gsap.fromTo(mesh.rotation, { x: 0, y: -Math.PI * 2, z: 0 }, { x: 0, y: -.35, z: 0, duration: 1.6, ease: 'power2.out' });
    });
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime, k = 1 - Math.pow(.001, dt);
    if (auto) goal.yaw += dt * .25;
    for (const key in view) view[key] += (goal[key] - view[key]) * k;
    const s = Math.sin(view.yaw), c = Math.cos(view.yaw);
    camera.position.set(-s * view.dist, 4.6, c * view.dist);
    camera.lookAt(camera.position.x + s * 10, 4.3 + view.pitch * 10, camera.position.z - c * 10);
    globe.rotation.y += dt * .25; crystal.rotation.y -= dt * .4;
    orbit.rotation.x = Math.PI / 2 + Math.sin(t * .6) * .25;
    galaxy.rotation.z += dt * .02; dust.rotation.y += dt * .015;
    renderer.render(scene, camera);
  });
  return { select, putBack };
}

try { library = buildLibrary(); }
catch (err) {
  console.error(err);
  $('#hint').textContent = '3D load nahi hua (internet / WebGL check karo). Menu se books khol sakte ho.';
}
$('#loader').classList.add('done');
