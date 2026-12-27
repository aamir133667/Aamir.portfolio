const $ = s => document.querySelector(s);
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const framed = window.self !== window.top; // preview ke andar auto redirect nahi chalta

let toastTimer;
function toast(msg) {
  $('#toast').textContent = msg; $('#toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 3500);
}

/* ---------- Side buttons ---------- */
document.querySelectorAll('[data-s]').forEach(a => {
  const key = a.dataset.s, value = (window.SOCIAL[key] || '').trim();
  const href = { email: 'mailto:' + value, phone: 'tel:' + value.replace(/\s/g, ''), whatsapp: 'https://wa.me/' + value.replace(/\D/g, '') }[key] || value;
  a.href = value ? href : '#';
  if (value && !['email', 'phone'].includes(key)) { a.target = '_blank'; a.rel = 'noopener'; }
  a.onclick = e => {
    if (!value) { e.preventDefault(); toast(a.getAttribute('aria-label') + ': links.js me add karo'); }
    else if (key === 'phone' || key === 'email') toast(value); // number / email dikh bhi jaye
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

  /* ---------- Lights (shuru me band) ---------- */
  const hemi = new THREE.HemisphereLight('#ffe9c8', '#2a1608', .06); scene.add(hemi);
  const point = (color, x, y, z) => { const l = new THREE.PointLight(color, 0, 30, 1); l.position.set(x, y, z); scene.add(l); return l; };
  const lampLight = point('#ffb45a', 0, 2.75, -3.6);
  const ceiling = point('#ffd9a0', 0, 7.2, 0);

  /* ---------- Kamra ---------- */
  const floorMap = woodMap('#5a3419', true);
  floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping; floorMap.repeat.set(3, 3);
  add(new THREE.PlaneGeometry(16, 16), std('#ffffff', { map: floorMap, roughness: .45 }), 0, 0, 0).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(16, 16), std('#3a2a1d'), 0, 8, 0).rotation.x = Math.PI / 2;
  for (let z = -6; z <= 6; z += 3) add(box(16, .25, .35), std('#2a1608'), 0, 7.88, z);
  add(new THREE.CircleGeometry(3.6, 48), std('#5e141c', { roughness: 1 }), 0, .02, -1).rotation.x = -Math.PI / 2;
  add(new THREE.RingGeometry(2.9, 3.1, 48), std('#b98a3a'), 0, .03, -1).rotation.x = -Math.PI / 2;
  add(new THREE.SphereGeometry(.5, 20, 12), std('#fff1d0', { emissive: '#ffcf80', emissiveIntensity: 0 }), 0, 7.5, 0).name = 'bulbTop';
  const topBulb = scene.getObjectByName('bulbTop');

  /* ---------- Shelves aur books ---------- */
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
  // order: saamne, daayein, baayein, peeche
  const walls = [0, -Math.PI / 2, Math.PI / 2, Math.PI].map(a => {
    const g = new THREE.Group(); g.rotation.y = a;
    g.position.set(-Math.sin(a) * 7.9, 0, -Math.cos(a) * 7.9);
    scene.add(g); return g;
  });
  const perWall = walls.map((_, w) => window.BOOKS.filter((b, i) => i % 4 === w));
  // har wall par linked books ki x jagah
  const slots = n => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * Math.min(2.4, 12 / n));

  walls.forEach((wall, w) => {
    add(box(16, 8, .1), std('#24140b'), 0, 4, -.15, wall);
    [...rows, 6.55].forEach(y => add(box(14.4, .12, .85), wood, 0, y, .35, wall));
    [-7.2, -3.6, 3.6, 7.2].forEach(x => add(box(.18, 6.6, .9), wood, x, 3.3, .37, wall));
    add(box(14.8, .3, 1), wood, 0, 6.75, .35, wall);

    const meshes = spines.map(m => {
      const mesh = new THREE.InstancedMesh(fillGeo, [paper, paper, paper, paper, m, m], 220);
      mesh.count = 0; mesh.frustumCulled = false; wall.add(mesh); return mesh;
    });
    const gaps = slots(perWall[w].length);
    rows.forEach((y, row) => {
      let x = -7.05;
      while (x < 6.9) {
        const t = .1 + Math.random() * .14, h = .72 + Math.random() * .34;
        const taken = row === 2 && gaps.some(s => x + t > s - .3 && x < s + .3);
        const post = [-3.6, 3.6].some(p => x + t > p - .12 && x < p + .12);
        if (!taken && !post) {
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

  /* Link wali books: cover, pages aur spine alag, taaki sach me khule */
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
  const books = [];
  walls.forEach((wall, w) => slots(perWall[w].length).forEach((x, i) => {
    const b = makeBook(perWall[w][i]);
    b.position.set(x, rows[2] + .06 + .575, .55);
    b.rotation.y = Math.PI / 2; // spine saamne
    b.userData.home = { parent: wall, pos: b.position.clone(), quat: b.quaternion.clone() };
    wall.add(b); books.push(b);
  }));

  /* Naam ki takhti */
  add(box(4.6, .85, .1), std('#ffffff', { map: texture(920, 170, (g, w, h) => {
    g.fillStyle = '#2a1608'; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#f4cf78'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 82px Georgia'; g.fillText('Aamir Abbas', w / 2, h / 2);
  }) }), 0, 7.3, .2, walls[0]);

  /* ---------- Table aur lamp ---------- */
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

  /* ---------- Light on / off ---------- */
  let lit = false, level = 0;
  function toggleLamp() {
    lit = !lit;
    document.body.classList.toggle('lit', lit);
    $('#lamp').textContent = lit ? '💡 Off' : '💡 Lamp on karo';
    $('#hint').textContent = lit ? 'Ghumne ke liye drag karo · book tap karo' : 'Andhera hai… lamp ka button dabao';
  }
  $('#lamp').onclick = toggleLamp;

  /* ---------- Book kholna ---------- */
  let active = null, anims = [];
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const tween = (dur, step, delay = 0) => anims.push({ t: -delay, dur, step });
  function fly(obj, pos, quat, dur, delay) {
    let p, q;
    tween(dur, k => { p ||= obj.position.clone(); q ||= obj.quaternion.clone(); obj.position.lerpVectors(p, pos, k); obj.quaternion.slerpQuaternions(q, quat, k); }, delay);
  }
  function openBook(b) {
    if (active || !lit) { if (!lit) toast('Pehle lamp on karo 💡'); return; }
    active = b;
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
      if (!url) return toast(data.title + ': link abhi nahi hai, links.js me daalo');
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
    fly(b, home.pos, home.quat, .9, .3);
  }
  $('#back').onclick = putBack;
  addEventListener('pageshow', e => { if (e.persisted) putBack(); }); // back button se lautne par

  /* ---------- Controls ---------- */
  let yaw = 0, pitch = 0, goalYaw = 0, goalPitch = 0, fov = 0, moved = 0, pinch = 0;
  const pointers = new Map(), ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  const clamp = THREE.MathUtils.clamp;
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
    pinch = 0;
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (active) return;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) fov = clamp(fov + (pinch - d) * .1, -35, 10);
      pinch = d; return;
    }
    goalYaw += dx * .005;
    goalPitch = clamp(goalPitch + dy * .004, -.6, .6);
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
  canvas.addEventListener('wheel', e => { if (!active) fov = clamp(fov + e.deltaY * .03, -35, 10); }, { passive: true });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') putBack();
    if (active) return;
    if (e.key === 'ArrowLeft') goalYaw += .25;
    if (e.key === 'ArrowRight') goalYaw -= .25;
  });
  function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; }
  addEventListener('resize', resize); resize();
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 3.4, 0);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05), k = 1 - Math.pow(.001, dt);
    yaw += (goalYaw - yaw) * k; pitch += (goalPitch - pitch) * k;
    camera.rotation.set(pitch, yaw, 0);
    camera.fov = (camera.aspect < 1 ? 78 : 60) + fov; camera.updateProjectionMatrix();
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
    renderer.render(scene, camera);
  });
}

/* 3D na chale to simple list */
start().catch(err => {
  console.error(err);
  $('#lamp').hidden = true; $('#scene').hidden = true;
  $('#hint').textContent = '3D load nahi hua (internet / WebGL check karo)';
  $('#list').hidden = false;
  window.BOOKS.forEach(b => {
    const btn = document.createElement('button');
    btn.textContent = b.title;
    btn.onclick = () => {
      if (!b.url) return toast(b.title + ': links.js me link daalo');
      const a = document.createElement('a'); a.href = b.url; a.target = '_blank'; a.rel = 'noopener'; a.click();
    };
    $('#list').appendChild(btn);
  });
});
