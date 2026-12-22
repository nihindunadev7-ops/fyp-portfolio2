/* The room at the top of the home page.
   Each wall panel shows one of the project's ten patterns, the camera on the
   car reads it (3 of 5 frames must agree), and then the car moves.
   Compass: north is the back wall. Block order: top-left, top-right, bottom-left, bottom-right. */
(function () {
  var PATTERNS = {
    NORTH: [1,0,1,0], SOUTH: [0,1,0,1], WEST: [1,0,0,1], EAST: [0,1,1,0],
    NORTHWEST: [0,0,0,1], SOUTHWEST: [0,1,0,0], NORTHEAST: [0,0,1,0], SOUTHEAST: [1,0,0,0],
    STOP: [1,1,1,1], IDLE: [0,0,0,0]
  };
  var COMPASS = ['NORTH','NORTHEAST','EAST','SOUTHEAST','SOUTH','SOUTHWEST','WEST','NORTHWEST'];
  function nice(n) { return n.charAt(0) + n.slice(1).toLowerCase(); }
  function nameOf(deg) { return COMPASS[((Math.round(deg / 45) % 8) + 8) % 8]; }

  var stage = document.getElementById('stage');
  if (!stage) return;
  var $ = function (id) { return document.getElementById(id); };
  var say = $('say'), votesEl = $('votes'), mini = $('mini'), pad = $('pad');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { stage.classList.add('no3d'); say.textContent = 'This browser cannot draw the 3D room, so the cars cannot be driven here.'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  var WALL_Z = -5;

  /* ---------- helpers ---------- */
  function mat(c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .75 }, o || {})); }
  function box(w, h, d, m, x, y, z, parent) {
    var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; (parent || scene).add(b); return b;
  }
  function cyl(r, h, m, x, y, z, parent, seg) {
    var b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 28), m);
    b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; (parent || scene).add(b); return b;
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function glowTex(stops) {
    return canvasTex(128, 128, function (g) {
      var r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      stops.forEach(function (s) { r.addColorStop(s[0], s[1]); });
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    });
  }
  var GLOW = glowTex([[0,'rgba(255,255,255,1)'],[.35,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);
  var SHADE = glowTex([[0,'rgba(18,48,74,.55)'],[.5,'rgba(18,48,74,.3)'],[1,'rgba(18,48,74,0)']]);

  /* ---------- light ---------- */
  scene.add(new THREE.HemisphereLight(0xf4faff, 0xb4d0e4, 3.05));
  var sun = new THREE.DirectionalLight(0xfff0d2, 1.55);
  sun.position.set(26, 21, 13.4); sun.target.position.set(0, 0, -.4);
  sun.castShadow = true; sun.shadow.mapSize.set(innerWidth < 860 ? 2048 : 4096, innerWidth < 860 ? 2048 : 4096);
  var sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 20; sc.bottom = -20; sc.near = 4; sc.far = 80;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  /* ---------- room ---------- */
  var floorTex = canvasTex(512, 512, function (g, w) {
    g.fillStyle = '#c3d9e8'; g.fillRect(0, 0, w, w);
    for (var i = 0; i < 2600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(60,100,130,.05)'; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
    g.strokeStyle = 'rgba(70,115,148,.30)'; g.lineWidth = 3; g.strokeRect(0, 0, w, w);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(40, 24);
  var floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 36), mat(0xffffff, { map: floorTex, roughness: .6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 13; floor.receiveShadow = true; scene.add(floor);
  var wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), mat(0xb9d8ec, { roughness: .95 }));
  wall.position.set(0, 12, WALL_Z); wall.receiveShadow = true; scene.add(wall);
  box(60, .28, .1, mat(0xeaf4fa), 0, .14, WALL_Z + .05);

  // window (outside the picture) that shapes the sunlight on the floor
  var ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  function blocker(y0, y1, z0, z1) { var b = box(.1, y1 - y0, z1 - z0, ghost, 9.6, (y0 + y1) / 2, (z0 + z1) / 2); b.receiveShadow = false; }
  blocker(-1, 4.6, -30, 40); blocker(10.4, 44, -30, 40);
  blocker(4.6, 10.4, -30, .6); blocker(4.6, 10.4, 7.6, 40);
  blocker(4.6, 10.4, 2.75, 3.0); blocker(4.6, 10.4, 5.2, 5.45); blocker(7.4, 7.62, .6, 7.6);
  box(40, 26, .1, ghost, 29.6, 12, -4.7).receiveShadow = false; box(40, .1, 40, ghost, 29.7, .3, 15.4).receiveShadow = false;

  // compass painted on the floor
  var comp = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, map: canvasTex(512, 512, function (g) {
    g.translate(256, 256); g.strokeStyle = '#f7fbfe'; g.fillStyle = '#f7fbfe'; g.lineWidth = 9;
    g.beginPath(); g.arc(0, 0, 150, 0, 7); g.stroke();
    for (var i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-4, -150, 8, i % 2 ? 24 : 44); g.restore(); }
    g.beginPath(); g.moveTo(0, -96); g.lineTo(30, 20); g.lineTo(0, 2); g.lineTo(-30, 20); g.fill();
    g.font = '700 62px "Anek Latin",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', 0, -204); g.fillText('S', 0, 212); g.fillText('E', 206, 5); g.fillText('W', -208, 5);
  }) }));
  comp.rotation.x = -Math.PI / 2; comp.position.set(.9, .012, 1.2); scene.add(comp);

  // cartons in the far corner
  var card = mat(0xc9a878, { roughness: 1 }), tape = mat(0xe3cda6, { roughness: 1 });
  var cartons = new THREE.Group(); scene.add(cartons);
  box(1.5, 1.05, 1.1, card, 0, .525, 0, cartons); box(.2, 1.06, 1.11, tape, 0, .53, 0, cartons);
  var up = box(.95, .7, .8, card, -.15, 1.4, .02, cartons); up.rotation.y = .32;
  var side = box(.8, .6, .8, card, 1.15, .3, .5, cartons); side.rotation.y = -.4;

  /* ---------- wall panels ---------- */
  var MARK = { 1: ['0000','1111','1001','1010'], 2: ['0011','0011','0010','1101'] };
  function patternTexture(p) {
    return canvasTex(128, 128, function (g) {
      g.fillStyle = 'rgba(18,40,58,.85)'; g.beginPath(); g.rect(2, 2, 124, 124); g.fill();
      p.forEach(function (on, i) { g.fillStyle = on ? '#fff' : 'rgba(120,150,170,.35)'; g.fillRect(10 + (i % 2) * 57, 10 + (i >> 1) * 57, 51, 51); });
    });
  }
  var texFor = {}; Object.keys(PATTERNS).forEach(function (k) { texFor[k] = patternTexture(PATTERNS[k]); });
  var OFF = new THREE.Color(0x8ba5a0), ON = new THREE.Color(0xffffff);

  function Panel(n) {
    var g = new THREE.Group(); scene.add(g);
    var S = 1.75, black = mat(0x1b2730, { roughness: .5 }), green = mat(0x2f7d5b, { roughness: .7 });
    box(S + .2, S + .2, .1, black, 0, 0, 0, g); box(S, S, .06, green, 0, 0, .04, g);
    box(.035, S, .02, black, 0, 0, .075, g); box(S, .035, .02, black, 0, 0, .075, g);
    // supply and controller box under the panel, with a cable down to the skirting
    box(.62, .34, .16, mat(0xeef5f9), 0, -1.32, .03, g); box(.26, .16, .02, mat(0x1f6fd6), -.12, -1.32, .12, g);
    var wire = mat(0x24384a); box(.04, .3, .04, wire, .12, -1.05, .02, g); box(.04, .5, .04, wire, -.12, -1.72, .02, g);
    // marker that tells the camera which panel this is
    var mk = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: canvasTex(160, 160, function (c) {
      c.fillStyle = '#fff'; c.fillRect(0, 0, 160, 160); c.fillStyle = '#111c26'; c.fillRect(20, 20, 120, 120); c.fillStyle = '#fff';
      MARK[n].forEach(function (r, y) { for (var x = 0; x < 4; x++) if (r[x] === '1') c.fillRect(40 + x * 20, 40 + y * 20, 20.5, 20.5); });
    }) }));
    mk.position.set(1.36, .62, .02); g.add(mk);
    this.blocks = [];
    var ledG = new THREE.SphereGeometry(.125, 20, 14);
    for (var b = 0; b < 4; b++) {
      var bx = (b % 2 ? 1 : -1) * S / 4, by = (b < 2 ? 1 : -1) * S / 4, m = new THREE.MeshBasicMaterial({ color: OFF.clone() });
      for (var i = 0; i < 4; i++) {
        var l = new THREE.Mesh(ledG, m); l.scale.z = .45;
        l.position.set(bx + (i % 2 ? .2 : -.2), by + (i < 2 ? .2 : -.2), .09); g.add(l);
      }
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.set(1.5, 1.5, 1); s.position.set(bx, by, .2); g.add(s);
      this.blocks.push({ m: m, s: s, v: 0 });
    }
    // light travelling to the car
    var geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(5 * 3); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1,1,1,.3, 1,1,1,.3, 1,1,1,.3, 1,1,1,.3, 1,1,1,.85]), 4));
    geo.setIndex([0,1,4, 1,2,4, 2,3,4, 3,0,4]);
    this.beamM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    this.beam = new THREE.Mesh(geo, this.beamM); this.beam.frustumCulled = false; scene.add(this.beam);
    this.frames = [];
    for (var f = 0; f < 3; f++) {
      var q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      scene.add(q); this.frames.push(q);
    }
    // board that can be slid in front of the panel
    this.board = box(2.5, 2.5, .08, card, 0, 6.5, .75, g); this.boardY = 6.5;
    box(2.5, .16, .09, tape, 0, 0, .002, this.board);
    this.g = g; this.S = S; this.cmd = 'IDLE'; this.n = n;
  }
  var panels = [new Panel(1), new Panel(2)];

  /* ---------- cars ---------- */
  function Car(n, x, z, h) {
    var g = new THREE.Group(); scene.add(g);
    var hub = n === 1 ? 0xf5b81f : 0xe8603c;
    var plate = mat(0x23394d, { roughness: .45 }), tyre = mat(0x1c262e, { roughness: .95 }), brass = mat(0xd2a748, { metalness: .5, roughness: .35 });
    box(1.0, .06, 1.6, plate, 0, .34, 0, g); box(1.0, .06, 1.42, plate, 0, .72, .04, g);
    [[-.4,-.58],[.4,-.58],[-.4,.66],[.4,.66]].forEach(function (p) { cyl(.035, .36, brass, p[0], .53, p[1], g, 10); });
    this.wheels = [];
    [[-1,-.5],[1,-.5],[-1,.52],[1,.52]].forEach(function (p) {
      box(.2, .2, .44, mat(hub), p[0] * .4, .26, p[1] * .8, g);
      var w = new THREE.Group(); w.position.set(p[0] * .64, .3, p[1]); g.add(w);
      var t = cyl(.3, .2, tyre, 0, 0, 0, w, 32); t.rotation.z = Math.PI / 2;
      var r = cyl(.2, .215, mat(hub, { roughness: .5 }), 0, 0, 0, w, 24); r.rotation.z = Math.PI / 2;
      for (var i = 0; i < 3; i++) { var sp = box(.222, .06, .34, mat(0xfff4d6), 0, 0, 0, w); sp.rotation.x = i * Math.PI / 3; }
      this.wheels.push(w);
    }, this);
    box(.52, .22, .8, mat(0x2a6fb8, { roughness: .4 }), 0, .49, .1, g);                 // battery pack
    box(.62, .04, .78, mat(0x1f8a5f, { roughness: .5 }), 0, .8, .26, g);                 // Orange Pi 5
    box(.2, .09, .2, mat(0x9fb0bb, { metalness: .6, roughness: .3 }), .02, .86, .2, g);
    box(.17, .13, .24, mat(0xd7dfe4, { metalness: .4, roughness: .4 }), -.2, .88, .52, g);
    box(.17, .13, .24, mat(0xd7dfe4, { metalness: .4, roughness: .4 }), .06, .88, .52, g);
    box(.05, .06, .56, mat(0x16212a), .28, .85, .2, g);
    cyl(.07, .52, mat(0xeef5f9), 0, 1.0, -.46, g, 16);
    var head = new THREE.Group(); head.position.set(0, 1.36, -.46); g.add(head);          // camera
    box(.46, .3, .2, mat(0xf4f9fc, { roughness: .35 }), 0, 0, 0, head);
    var lens = cyl(.115, .14, mat(0x101a22, { roughness: .2 }), 0, 0, -.15, head); lens.rotation.x = Math.PI / 2;
    var gl = cyl(.07, .15, mat(0x2f6fae, { roughness: .1 }), 0, 0, -.155, head); gl.rotation.x = Math.PI / 2;
    var tag = new THREE.Mesh(new THREE.CircleGeometry(.2, 32), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, function (c) {
      c.fillStyle = n === 1 ? '#f5b81f' : '#e8603c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#12304a';
      c.font = '700 96px "Anek Latin",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 70);
    }) }));
    tag.rotation.x = -Math.PI / 2; tag.position.set(0, .757, -.12); g.add(tag);
    var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.7), new THREE.MeshBasicMaterial({ map: SHADE, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .02; g.add(sh);
    var ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.27, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .025; g.add(ring);
    this.g = g; this.head = head; this.ring = ring; this.n = n;
    this.x = x; this.z = z; this.h = h; this.goal = h; this.mode = 'still'; this.dir = 1; this.v = 0; this.idleIn = 0;
  }
  var cars = [new Car(1, .1, .5, 90), new Car(2, 5.2, .6, 225)];
  cars.forEach(function (c, i) { c.panel = panels[i]; });
  var active = 0, blocked = false, job = null, route = null, bounds;

  /* ---------- reading a command ---------- */
  function show(p) { // small copy of the pattern in the controls
    Array.prototype.forEach.call(mini.children, function (el, i) { el.className = PATTERNS[p][i] ? 'on' : ''; });
  }
  function votes(list) {
    Array.prototype.forEach.call(votesEl.children, function (el, i) { el.className = list[i] === undefined ? '' : (list[i] ? 'yes' : 'no'); });
  }
  function send(act, fromRoute) {
    if (!fromRoute) route = null;
    var c = cars[active], to = c.goal, cmd;
    if (act === 'forward') cmd = nameOf(c.goal);
    else if (act === 'back') cmd = nameOf(c.goal + 180);
    else if (act === 'left') { to = c.goal - 45; cmd = nameOf(to); }
    else if (act === 'right') { to = c.goal + 45; cmd = nameOf(to); }
    else cmd = 'STOP';
    c.panel.cmd = cmd; c.idleIn = 0; show(cmd); votes([]);
    var odd = Math.random() < .35 ? Math.floor(Math.random() * 2) : -1; // now and then one frame is misread
    job = { c: c, act: act, to: to, cmd: cmd, t: 0, list: [], odd: odd, done: false };
    say.textContent = 'Panel ' + c.n + ' shows ' + nice(cmd) + '.';
    wake();
  }
  function act(j) {
    var c = j.c, who = 'Car ' + c.n;
    if (j.act === 'stop') { c.mode = 'still'; c.idleIn = 1.2; say.textContent = 'Stop received. ' + who + ' stands still.'; }
    else if (j.act === 'left' || j.act === 'right') { c.goal = j.to; c.mode = 'turn'; say.textContent = nice(j.cmd) + ' received. ' + who + ' turns ' + j.act + '.'; }
    else { c.mode = 'drive'; c.dir = j.act === 'forward' ? 1 : -1; say.textContent = nice(j.cmd) + ' received. ' + who + (c.dir > 0 ? ' drives forward.' : ' backs up.'); }
  }
  function choose(i) {
    active = i; job = null; route = null; votes([]); show(cars[i].panel.cmd);
    document.querySelectorAll('[data-car]').forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
    say.textContent = 'You are driving car ' + (i + 1) + '. It listens to panel ' + (i + 1) + '.'; wake();
  }
  function setBlocked(v) {
    blocked = v; var b = $('block'); b.setAttribute('aria-pressed', v); b.textContent = v ? 'Uncover the panels' : 'Cover the panels';
    if (v) {
      route = null; if (job) job.done = true; job = null; votes([0,0,0,0,0]);
      cars.forEach(function (c) { if (c.mode === 'drive') c.mode = 'still'; });
      say.textContent = 'The cameras cannot see the light, so both cars stop.';
    } else { votes([]); panels.forEach(function (p) { p.cmd = 'IDLE'; }); show('IDLE'); say.textContent = 'The panels are in view again.'; }
    wake();
  }

  pad.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b) send(b.getAttribute('data-act')); });
  document.querySelectorAll('[data-car]').forEach(function (b, i) { b.addEventListener('click', function () { choose(i); }); });
  $('block').addEventListener('click', function () { setBlocked(!blocked); });
  $('route').addEventListener('click', function () { if (blocked) setBlocked(false); startRoute(); });
  // arrow keys drive only while the controls have focus, so the page still scrolls normally
  $('remote').addEventListener('keydown', function (e) {
    var k = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', s: 'stop' }[e.key];
    if (k && !e.repeat) { e.preventDefault(); send(k); } else if (k) e.preventDefault();
  });
  function startRoute() {
    var c = cars[active], cx = (bounds.x0 + bounds.x1) / 2, steps = [];
    // turn until the car points at the middle of the room, then drive a loop
    var want = Math.atan2(cx - c.x, c.z - .4) * 180 / Math.PI, diff = ((want - c.goal + 540) % 360) - 180, n = Math.round(diff / 45);
    for (var i = 0; i < Math.abs(n); i++) steps.push([n > 0 ? 'right' : 'left', .95]);
    steps.push(['forward', 1.7], ['stop', .7], ['right', .95], ['right', .95], ['forward', 1.3], ['stop', .7], ['back', 1.2], ['stop', .4]);
    route = { steps: steps, wait: 0 }; wake();
  }

  /* ---------- framing ---------- */
  function resize() {
    var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    var small = w / h < 1.25;
    if (small) {
      bounds = { x0: -2.9, x1: 2.9, z0: -2.9, z1: 2.9 };
      panels[0].g.position.set(-1.75, 2.75, WALL_Z + .06); panels[1].g.position.set(1.45, 2.75, WALL_Z + .06);
      cartons.position.set(-20, 0, 0); comp.position.x = 0;
      camera.fov = 32; var d = Math.max(13.5, 11.2 / (camera.aspect * .62)); camera.position.set(0, d * .52, d * .92); camera.lookAt(0, .75, -.6);
    } else {
      bounds = { x0: -1.1, x1: 6.8, z0: -2.9, z1: 2.6 };
      panels[0].g.position.set(1.0, 2.75, WALL_Z + .06); panels[1].g.position.set(5.2, 2.75, WALL_Z + .06);
      cartons.position.set(-6.4, 0, -4.1); comp.position.x = .9;
      camera.fov = 32; var D = Math.max(1, 1.6 / camera.aspect); camera.position.set(.1, 6.6 * D, 14.6 * D); camera.lookAt(.1, 1.35, -1);
    }
    cars.forEach(function (c) { c.x = clamp(c.x, bounds.x0, bounds.x1); c.z = clamp(c.z, bounds.z0, bounds.z1); });
    camera.updateProjectionMatrix(); wake();
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- time ---------- */
  var eye = new THREE.Vector3(), from = new THREE.Vector3(), clock = 0;
  function update(dt) {
    var busy = false; clock += dt;
    if (route && !job) {
      route.wait -= dt; busy = true;
      if (route.wait <= 0) {
        var s = route.steps.shift();
        if (s) { route.wait = s[1]; send(s[0], true); } else route = null;
      }
    }
    if (job) {
      busy = true; job.t += dt;
      var seen = Math.floor((job.t - .22) / .1);
      while (job && job.list.length < Math.min(5, seen)) {
        job.list.push(blocked ? 0 : (job.list.length === job.odd ? 0 : 1)); votes(job.list);
        var yes = job.list.filter(Boolean).length;
        if (!job.done && yes >= 3) { job.done = true; act(job); }
        if (job.list.length === 5) {
          if (!job.done) { say.textContent = 'The camera cannot see the light, so car ' + job.c.n + ' does not move.'; job.c.mode = 'still'; }
          job = null;
        }
      }
    }
    cars.forEach(function (c, i) {
      var a = c.h * Math.PI / 180, target = 0;
      if (c.mode === 'turn') {
        busy = true; var d = c.goal - c.h, step = 105 * dt;
        if (Math.abs(d) <= step) { c.h = c.goal; c.mode = 'still'; c.idleIn = .9; } else c.h += Math.sign(d) * step;
        c.wheels.forEach(function (w, k) { w.rotation.x -= Math.sign(d) * (k % 2 ? -1 : 1) * 4 * dt; });
      }
      if (c.mode === 'drive') target = 1.9 * c.dir;
      c.v += (target - c.v) * Math.min(1, dt * 7); if (Math.abs(c.v) < .01 && !target) c.v = 0;
      if (c.v) {
        busy = true;
        var nx = c.x + Math.sin(a) * c.v * dt, nz = c.z - Math.cos(a) * c.v * dt, o = cars[1 - i];
        var wallHit = nx < bounds.x0 || nx > bounds.x1 || nz < bounds.z0 || nz > bounds.z1;
        var near = Math.hypot(nx - o.x, nz - o.z), carHit = near < 1.95 && near < Math.hypot(c.x - o.x, c.z - o.z);
        if (wallHit || carHit) {
          if (c.mode === 'drive') { c.mode = 'still'; c.idleIn = 1.4; c.panel.cmd = 'STOP'; if (i === active) { show('STOP'); if (!route) say.textContent = carHit ? 'The cars are close, so car ' + c.n + ' is told to stop.' : 'Car ' + c.n + ' reached the edge and is told to stop. Try back or turn.'; } }
          c.v = 0;
        } else { c.x = nx; c.z = nz; c.wheels.forEach(function (w) { w.rotation.x -= c.v * dt / .3; }); }
      }
      if (c.idleIn > 0) { busy = true; c.idleIn -= dt; if (c.idleIn <= 0 && c.mode === 'still' && !(job && job.c === c)) { c.panel.cmd = 'IDLE'; if (i === active) show('IDLE'); } }
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = -a;
      // the camera head turns to keep the panel in view
      c.g.updateMatrixWorld(); c.head.getWorldPosition(eye);
      var p = c.panel.g.position, yaw = Math.atan2(-(p.x - eye.x), -(p.z - eye.z)); c.head.rotation.y = yaw + a;
      c.head.rotation.x = 0; var ro = c.ring.material, want = i === active ? .95 : 0;
      if (Math.abs(ro.opacity - want) > .01) { ro.opacity += (want - ro.opacity) * Math.min(1, dt * 8); busy = true; }
      if (light(c.panel, eye, dt)) busy = true;
    });
    return busy;
  }
  function light(p, eye, dt) {
    var pat = PATTERNS[p.cmd], busy = false, any = 0;
    p.blocks.forEach(function (b, i) {
      var d = pat[i] - b.v; if (Math.abs(d) > .005) { b.v += d * Math.min(1, dt * 16); busy = true; } else b.v = pat[i];
      b.m.color.copy(OFF).lerp(ON, b.v); b.s.material.opacity = b.v * .8; any = Math.max(any, b.v);
    });
    var by = blocked ? 0 : 6.5; if (Math.abs(p.board.position.y - by) > .01) { p.board.position.y += (by - p.board.position.y) * Math.min(1, dt * 7); busy = true; }
    p.board.visible = p.board.position.y < 6.3;
    var vis = blocked ? 0 : any, q = p.g.position, r = p.S / 2, A = p.pos;
    [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(function (k, i) { A[i * 3] = q.x + k[0]; A[i * 3 + 1] = q.y + k[1]; A[i * 3 + 2] = q.z + .12; });
    A[12] = eye.x; A[13] = eye.y; A[14] = eye.z; p.beam.geometry.attributes.position.needsUpdate = true;
    p.beamM.opacity = vis * .55; p.beam.visible = vis > .02;
    from.set(q.x, q.y, q.z + .15);
    p.frames.forEach(function (f, i) {
      f.visible = vis > .05; if (!f.visible) return; busy = true;
      if (f.material.map !== texFor[p.cmd]) { f.material.map = texFor[p.cmd]; f.material.needsUpdate = true; }
      var t = reduced ? (i + 1) / 4 : (clock * .75 + i / 3) % 1;
      var k = .2 + t * .74;
      f.position.lerpVectors(from, eye, k); f.scale.setScalar(p.S * (1 - k * .95)); f.lookAt(eye);
      f.material.opacity = Math.min(1, t * 5, (1 - t) * 5) * .7 * vis;
    });
    return busy && !(reduced && !job);
  }

  var running = false, last = 0, visible = true, slow = 0;
  function wake() { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    var dt = Math.min(.1, (now - last) / 1000); last = now;
    // on a weak graphics chip, draw fewer pixels instead of stuttering
    if (dt > .045) slow++; else if (slow > 0) slow--;
    if (slow > 25 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); slow = 0; resize(); }
    var busy = update(dt); renderer.render(scene, camera);
    if (busy && visible) requestAnimationFrame(tick); else running = false;
  }
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) wake(); }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  window.__room = { cars: cars, send: send, panels: panels };

  show('IDLE'); resize();
  if (stage.clientWidth / stage.clientHeight < 1.25) { cars[0].x = -2; cars[1].x = 1.9; cars[1].z = -.4; }
  say.textContent = 'Press a direction. The panel lights up, and the car follows.';
  // one short drive when the page opens, so visitors see what the light does
  if (!reduced) setTimeout(function () { if (!job && !route && cars[0].mode === 'still' && active === 0 && !blocked) { route = { steps: [['forward', 1.25], ['stop', .5]], wait: 0 }; wake(); } }, 1100);
})();
