/* The taped road on the home page: drawn through the .stop markers,
   with a car that drives along it as you scroll. */
(function () {
  var road = document.querySelector('.road'); if (!road) return;
  var svg = document.getElementById('lane'), car = document.getElementById('roadcar');
  var lines = svg.querySelectorAll('path[data-lane]'), main = lines[0], len = 0, H = 0;
  function build() {
    var r = road.getBoundingClientRect(), pts = [];
    road.querySelectorAll('.stop').forEach(function (s) { var b = s.getBoundingClientRect(); pts.push([b.left - r.left, b.top - r.top]); });
    H = r.height; pts.unshift([pts[0][0], 0]);
    var d = 'M' + pts[0];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], m = (b[1] - a[1]) * .5;
      d += 'C' + a[0] + ',' + (a[1] + m) + ' ' + b[0] + ',' + (b[1] - m) + ' ' + b[0] + ',' + b[1];
    }
    lines.forEach(function (p) { p.setAttribute('d', d); });
    len = main.getTotalLength(); place();
  }
  function place() {
    if (!len) return;
    var y = window.innerHeight * .55 - road.getBoundingClientRect().top, lo = 0, hi = len;
    for (var i = 0; i < 18; i++) { var mid = (lo + hi) / 2; if (main.getPointAtLength(mid).y < y) lo = mid; else hi = mid; }
    lo = Math.max(30, Math.min(len - 34, lo));
    var p = main.getPointAtLength(lo), q = main.getPointAtLength(lo + 4);
    var a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI - 90;
    car.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') rotate(' + a + ')');
  }
  var due = false;
  addEventListener('scroll', function () { if (!due) { due = true; requestAnimationFrame(function () { due = false; place(); }); } }, { passive: true });
  new ResizeObserver(build).observe(road);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();
})();

/* The commands page */
(function () {
  var big = document.getElementById('big'); if (!big) return;
  var picks = document.querySelectorAll('.picks button'), name = document.getElementById('cname'), what = document.getElementById('cwhat'), turner = document.getElementById('turner'), at = 0;
  function pick(b) {
    var p = b.dataset.p, deg = b.dataset.deg;
    Array.prototype.forEach.call(big.children, function (k, i) { k.classList.toggle('on', p[i] === '1'); });
    picks.forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
    name.textContent = b.dataset.n; what.textContent = b.dataset.t;
    if (deg !== '') { var d = ((deg - at) % 360 + 540) % 360 - 180; at += d; turner.style.transform = 'rotate(' + at + 'deg)'; }
  }
  picks.forEach(function (b) { b.addEventListener('click', function () { pick(b); }); });
  pick(picks[0]);
})();

/* The weekly progress page: a taped road with one stop for each week */
(function () {
  var map = document.getElementById('map'); if (!map || typeof WEEKS === 'undefined') return;
  var svg = map.querySelector('svg'), lanes = svg.querySelectorAll('path[data-lane]'), car = document.getElementById('mapcar'), note = document.getElementById('note');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var byNo = {}; WEEKS.forEach(function (w) { byNo[w.week] = w; });
  var has = function (w) { return w && w.text && w.text.length; };
  var stops = [], at = [], cur = 0, pos = 0, raf = 0, total = 0;
  for (var i = 0; i <= TOTAL_WEEKS; i++) (function (i) {
    var b = document.createElement('button'), w = byNo[i];
    b.type = 'button'; b.className = 'stopbtn' + (i === 0 ? ' start' : has(w) ? ' done' : w ? ' open' : ' ahead');
    b.innerHTML = i === 0 ? 'Semester 1' : '<span>Week</span> ' + i;
    if (i > 0 && !w) b.disabled = true;
    b.addEventListener('click', function () { go(i); history.replaceState(null, '', i ? '#week-' + i : '#semester-1'); });
    map.appendChild(b); stops.push(b);
  })(i);
  function layout() {
    var W = map.clientWidth, cols = W < 560 ? 3 : 5, rowH = W < 560 ? 118 : 150, r = W < 560 ? 44 : 78, pad = r + (W < 560 ? 14 : 34);
    var P = stops.map(function (_, i) { var row = Math.floor(i / cols), c = i % cols; if (row % 2) c = cols - 1 - c; return [pad + c * (W - 2 * pad) / (cols - 1), 62 + row * rowH, row]; });
    map.style.height = 62 + (P[P.length - 1][2]) * rowH + 76 + 'px';
    var d = 'M' + P[0][0] + ',' + P[0][1], probe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); at = [0];
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i];
      if (a[2] === b[2]) d += 'L' + b[0] + ',' + b[1];
      else { var k = r * 1.34 * (a[2] % 2 ? -1 : 1); d += 'C' + (a[0] + k) + ',' + a[1] + ' ' + (b[0] + k) + ',' + b[1] + ' ' + b[0] + ',' + b[1]; }
      probe.setAttribute('d', d); at.push(probe.getTotalLength());
    }
    lanes.forEach(function (l) { l.setAttribute('d', d); }); total = at[at.length - 1];
    stops.forEach(function (b, i) { b.style.left = P[i][0] + 'px'; b.style.top = P[i][1] + 'px'; });
    pos = at[cur]; put(1);
  }
  function put(dir) {
    var p = lanes[0].getPointAtLength(pos), q = lanes[0].getPointAtLength(Math.min(total, pos + 2)), o = lanes[0].getPointAtLength(Math.max(0, pos - 2));
    var a = Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI - 90 + (dir < 0 ? 180 : 0);
    car.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') rotate(' + a + ')');
  }
  function el(tag, text, parent) { var e = document.createElement(tag); if (text) e.textContent = text; parent.appendChild(e); return e; }
  function show(i) {
    stops.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
    if (i === 0) { note.innerHTML = document.getElementById('s1note').innerHTML; return; }
    var w = byNo[i]; note.innerHTML = '';
    var words = el('div', '', note);
    el('h2', w.title || 'Week ' + i, words);
    if (!has(w)) { el('p', 'The notes for this week have not been added yet.', words); return; }
    w.text.forEach(function (t) { el('p', t, words); });
    if (w.points && w.points.length) { var u = el('ul', '', words); w.points.forEach(function (t) { el('li', t, u); }); }
    if (w.photos && w.photos.length) {
      var side = el('div', '', note);
      w.photos.forEach(function (f) { var g = el('figure', '', side), m = el('img', '', g); m.src = f.src; m.alt = f.caption || ''; if (f.caption) el('figcaption', f.caption, g); });
    }
  }
  function go(i) {
    show(i); cancelAnimationFrame(raf);
    var from = pos, to = at[i], t0 = 0, dir = to < from ? -1 : 1, ms = Math.min(1700, 350 + Math.abs(to - from) * 1.6); cur = i;
    if (still || from === to) { pos = to; put(1); return; }
    (function step(t) {
      if (!t0) t0 = t || performance.now();
      var k = Math.max(0, Math.min(1, ((t || t0) - t0) / ms)), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      pos = from + (to - from) * e; put(k < 1 ? dir : 1); if (k < 1) raf = requestAnimationFrame(step);
    })();
  }
  WEEKS.forEach(function (w) { if (has(w)) cur = Math.max(cur, w.week); });
  var h = /^#week-(\d+)$/.exec(location.hash); if (h && byNo[+h[1]]) cur = +h[1];
  show(cur); new ResizeObserver(layout).observe(map); layout();
})();

/* The real board: a light that points at each part */
(function () {
  var b = document.getElementById('board'); if (!b) return;
  var btns = document.querySelectorAll('[data-spot]');
  function on(x) {
    btns.forEach(function (o) { o.setAttribute('aria-pressed', o === x); });
    b.querySelectorAll('mask g').forEach(function (g) { g.style.opacity = g.id === 's-' + x.dataset.spot ? 1 : 0; });
    document.getElementById('spottext').textContent = x.dataset.t;
  }
  btns.forEach(function (x) { x.addEventListener('click', function () { on(x); }); }); on(btns[0]);
})();
