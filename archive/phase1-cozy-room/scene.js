// Cozy Desktop — procedural details for the room scene.
// Builds the repetitive / organic parts of the illustration (floor planks,
// books, leaves, trees, fringes) once at load, and runs the real-time wall clock.
// A fixed seed keeps the room identical on every launch.

(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  let seed = 20261128;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const range = (a, b) => a + (b - a) * rnd();
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  // ---------------------------------------------------------------- floor
  // One-point perspective: plank seams converge on the vanishing point.
  const VP = { x: 960, y: 380 };
  const WALL_Y = 790;
  const xAt = (xWall, y) => VP.x + (xWall - VP.x) * ((y - VP.y) / (WALL_Y - VP.y));

  function buildFloor() {
    const g = $('planks');
    const tones = ['#C9A271', '#C49A6C', '#BE9264', '#C79F6F', '#BB8E5F', '#CCA676'];
    const lanes = 24;
    const x0 = 200;
    const width = (1720 - x0) / lanes;

    for (let i = 0; i < lanes; i++) {
      const a = x0 + i * width;
      const b = a + width;
      el('path', {
        d: `M${a} ${WALL_Y} L${b} ${WALL_Y} L${xAt(b, 1080)} 1080 L${xAt(a, 1080)} 1080Z`,
        fill: pick(tones),
      }, g);

      // subtle grain running along the plank
      for (let k = 0; k < 3; k++) {
        const x = a + width * range(0.12, 0.88);
        el('path', {
          d: `M${x} ${WALL_Y} L${xAt(x, 1080)} 1080`,
          stroke: '#76543A',
          'stroke-opacity': range(0.05, 0.11).toFixed(3),
          'stroke-width': range(0.6, 1.4).toFixed(2),
        }, g);
      }

      // seam + highlight
      el('path', { d: `M${a} ${WALL_Y} L${xAt(a, 1080)} 1080`, stroke: '#7A5A3E', 'stroke-opacity': 0.4, 'stroke-width': 1.3 }, g);
      el('path', { d: `M${a + 1.5} ${WALL_Y} L${xAt(a + 1.5, 1080) + 1} 1080`, stroke: '#E6C9A0', 'stroke-opacity': 0.25, 'stroke-width': 1 }, g);

      // staggered butt joints, spaced wider as they come closer
      let y = WALL_Y + range(4, 90);
      while (y < 1080) {
        el('path', {
          d: `M${xAt(a, y)} ${y} L${xAt(b, y)} ${y}`,
          stroke: '#6E5038', 'stroke-opacity': 0.22, 'stroke-width': 0.9,
        }, g);
        y += (y - VP.y) * range(0.45, 0.9);
      }
    }
  }

  // ---------------------------------------------------------------- fringes
  function buildFringes() {
    const rug = $('rug-fringe');
    for (let x = 352; x <= 1488; x += 7) {
      el('path', { d: `M${x} 1042 L${x + range(-1.5, 1.5)} ${1050 + range(0, 4)}` }, rug);
    }
    const throwG = $('throw-fringe');
    for (let x = 690; x <= 780; x += 5) {
      el('path', { d: `M${x} 811 L${x + range(-1, 1)} ${818 + range(0, 3)}` }, throwG);
    }
  }

  // ---------------------------------------------------------------- bookshelf
  const BOOK_COLORS = ['#C98262', '#A7AD92', '#E8DCC8', '#76543A', '#38332E', '#C49A6C',
    '#F1E7D6', '#8E9A8C', '#B8A48A', '#D9B79A', '#6F7A6E', '#B06F52'];

  function book(g, x, bottom, w, h, color, lean) {
    const grp = el('g', lean ? { transform: `rotate(${lean} ${lean > 0 ? x : x + w} ${bottom})` } : {}, g);
    el('rect', { x, y: bottom - h, width: w, height: h, rx: 1, fill: color }, grp);
    el('rect', { x, y: bottom - h, width: w * 0.28, height: h, fill: '#FFFFFF', opacity: 0.12 }, grp);
    el('rect', { x, y: bottom - h + h * 0.14, width: w, height: 2, fill: '#FFFFFF', opacity: 0.28 }, grp);
    el('rect', { x, y: bottom - h * 0.2, width: w, height: 1.6, fill: '#000000', opacity: 0.12 }, grp);
    return x + w;
  }

  function bookRun(g, x, xEnd, bottom, maxH) {
    while (x < xEnd) {
      const w = Math.round(range(9, 17));
      if (x + w > xEnd) break;
      const h = Math.round(range(maxH * 0.68, maxH));
      x = book(g, x, bottom, w, h, pick(BOOK_COLORS)) + (rnd() < 0.2 ? 1 : 0);
    }
    return x;
  }

  function buildShelf() {
    const g = $('shelf-cells');
    // cell interiors: top-of-cell shadow
    [[336, 436], [448, 540], [552, 644], [656, 748]].forEach(([top]) => {
      el('rect', { x: 1434, y: top, width: 212, height: 22, fill: 'url(#g-under-shadow)' }, g);
    });

    // cell 1 — books, a leaning book, small vase with a sprig
    let x = bookRun(g, 1440, 1556, 436, 88);
    book(g, x + 2, 436, 12, 80, '#A7AD92', 14);
    el('path', { d: 'M1604 404 C1600 390 1596 378 1590 368 M1604 404 C1608 388 1614 378 1622 372', stroke: '#7D8A6A', 'stroke-width': 1.4, fill: 'none' }, g);
    el('ellipse', { cx: 1596, cy: 372, rx: 4, ry: 7, fill: '#8E9A78', transform: 'rotate(-25 1596 372)' }, g);
    el('ellipse', { cx: 1618, cy: 376, rx: 4, ry: 7, fill: '#A7AD92', transform: 'rotate(40 1618 376)' }, g);
    el('path', { d: 'M1592 436 C1584 420 1590 406 1604 404 C1618 406 1624 420 1616 436Z', fill: 'url(#g-stoneware)' }, g);

    // cell 2 — horizontal stack with a ceramic bowl, then upright books
    el('rect', { x: 1442, y: 528, width: 70, height: 12, rx: 1, fill: '#76543A' }, g);
    el('rect', { x: 1446, y: 518, width: 62, height: 10, rx: 1, fill: '#E8DCC8' }, g);
    el('rect', { x: 1444, y: 509, width: 66, height: 9, rx: 1, fill: '#C98262' }, g);
    el('path', { d: 'M1458 509 Q1458 494 1476 494 Q1494 494 1494 509Z', fill: '#A7AD92' }, g);
    el('path', { d: 'M1463 500 Q1470 496 1478 496', stroke: '#FFFFFF', 'stroke-opacity': 0.35, 'stroke-width': 1.5, fill: 'none' }, g);
    bookRun(g, 1522, 1642, 540, 84);

    // cell 3 — upright books + a small framed photo leaning
    bookRun(g, 1440, 1584, 644, 84);
    el('g', { transform: 'rotate(-6 1600 644)' }, g).innerHTML =
      '<rect x="1592" y="590" width="44" height="54" rx="1.5" fill="#76543A"/>' +
      '<rect x="1597" y="595" width="34" height="44" fill="#F4EBDD"/>' +
      '<path d="M1597 639 V624 C1606 616 1614 622 1620 616 C1625 612 1629 616 1631 618 V639Z" fill="#A7AD92"/>' +
      '<circle cx="1622" cy="604" r="4" fill="#C98262"/>';

    // cell 4 — woven storage box + books
    el('rect', { x: 1442, y: 690, width: 88, height: 58, rx: 3, fill: 'url(#g-basket)' }, g);
    el('rect', { x: 1442, y: 690, width: 88, height: 58, rx: 3, fill: 'url(#p-weave)' }, g);
    el('rect', { x: 1442, y: 690, width: 88, height: 7, rx: 3, fill: '#B08C62' }, g);
    bookRun(g, 1540, 1642, 748, 86);
  }

  // ---------------------------------------------------------------- leaves
  const TEARDROP = 'M0 0 C-9 -6 -10 -18 0 -26 C10 -18 9 -6 0 0Z';
  const FIG = 'M0 0 C-24 -10 -32 -52 -20 -78 C-12 -96 12 -96 20 -78 C32 -52 24 -10 0 0Z';

  function leaf(g, shape, x, y, rot, scale, fill, vein) {
    const grp = el('g', { transform: `translate(${x} ${y}) rotate(${rot}) scale(${scale})` }, g);
    el('path', { d: shape, fill }, grp);
    if (vein) {
      el('path', { d: shape === FIG ? 'M0 -2 L0 -84' : 'M0 -1 L0 -22', stroke: '#E3E6D4', 'stroke-opacity': 0.35, 'stroke-width': shape === FIG ? 1.6 : 1, fill: 'none' }, grp);
    }
  }

  function buildPothos() {
    const g = $('pothos');
    const vines = [
      'M1462 302 C1440 320 1430 362 1427 420 C1425 470 1430 500 1424 540',
      'M1476 304 C1494 330 1472 372 1452 404 C1444 418 1442 432 1446 446',
      'M1458 300 C1434 300 1414 316 1404 350 C1398 372 1400 392 1396 410',
    ];
    vines.forEach((d) => el('path', { d, fill: 'none', stroke: '#6F7C5E', 'stroke-width': 1.5 }, g));
    const greens = ['#7D8A6A', '#8E9A78', '#A7AD92', '#97A283'];
    const spots = [
      [1440, 318, 150], [1432, 345, 200], [1428, 372, 160], [1428, 400, 210], [1426, 428, 165],
      [1427, 456, 205], [1428, 484, 160], [1425, 512, 200], [1424, 538, 175],
      [1484, 326, 140], [1476, 352, 210], [1462, 378, 150], [1450, 404, 205], [1446, 430, 160], [1447, 448, 190],
      [1418, 312, 220], [1408, 338, 150], [1402, 364, 210], [1399, 390, 160], [1396, 410, 185],
    ];
    spots.forEach(([x, y, r]) => leaf(g, TEARDROP, x, y, r + range(-12, 12), range(0.6, 0.8), pick(greens), true));
    // pot
    el('path', { d: 'M1449 294 H1493 L1488 320 H1454Z', fill: 'url(#g-terracotta)' }, g);
    el('rect', { x: 1446, y: 290, width: 50, height: 7, rx: 2, fill: '#B87455' }, g);
    // leaves spilling over the rim
    [[1456, 292, -40], [1468, 291, -5], [1482, 292, 30], [1462, 294, -75], [1488, 296, 70]].forEach(([x, y, r]) =>
      leaf(g, TEARDROP, x, y, r, range(0.7, 0.85), pick(greens), true));
  }

  function buildFig() {
    const g = $('fig-leaves');
    const greens = ['#6F7C5E', '#7D8A6A', '#87936F', '#93A07E'];
    const leaves = [
      [1746, 566, -8, 0.9], [1738, 600, -48, 0.85], [1754, 604, 42, 0.85], [1744, 650, -70, 0.8],
      [1750, 660, 64, 0.85], [1696, 654, -30, 0.8], [1706, 690, -78, 0.75], [1722, 716, -55, 0.7],
      [1814, 594, 20, 0.8], [1800, 628, 60, 0.75], [1782, 660, 82, 0.7], [1818, 744, 30, 0.7],
      [1806, 772, 74, 0.65], [1756, 740, -100, 0.7], [1748, 790, -60, 0.65], [1772, 820, 90, 0.6],
      [1752, 860, -80, 0.55],
    ];
    leaves.forEach(([x, y, r, s]) => leaf(g, FIG, x, y, r, s, pick(greens), true));
  }

  // ---------------------------------------------------------------- outside
  function buildOutside() {
    const trees = $('treeline');
    const tones = ['#8C9478', '#7E8769', '#97A085', '#868F72'];
    for (let x = 884; x < 1380; x += range(10, 20)) {
      const h = range(12, 28);
      const base = 500 + range(-3, 4);
      if (rnd() < 0.45) {
        el('path', { d: `M${x} ${base - h} L${x + h * 0.32} ${base} L${x - h * 0.32} ${base}Z`, fill: pick(tones) }, trees);
      } else {
        el('ellipse', { cx: x, cy: base - h * 0.45, rx: h * 0.42, ry: h * 0.55, fill: pick(tones) }, trees);
      }
    }
    // tiny cottage with a warm window, far away by the lake
    trees.insertAdjacentHTML('beforeend',
      '<path d="M1012 500 V490 L1020 483 L1028 490 V500Z" fill="#E8DCC8"/>' +
      '<path d="M1010 491 L1020 481 L1030 491" fill="none" stroke="#76543A" stroke-width="2.4"/>' +
      '<rect x="1016" y="492" width="4" height="4" fill="#F7C88C"/>');

    const maple = $('maple-leaves');
    const warm = ['#C98262', '#D69A6E', '#B9704F', '#E0B07E', '#A7AD92'];
    const spots = [[912, 176], [930, 170], [948, 184], [962, 196], [978, 210], [992, 220], [1000, 188], [1018, 180],
      [1030, 168], [1044, 160], [1056, 172], [970, 178], [940, 196], [1024, 192], [904, 186], [986, 172]];
    spots.forEach(([x, y]) => {
      const grp = el('g', { transform: `translate(${x} ${y}) rotate(${range(0, 360)}) scale(${range(0.55, 0.8)})` }, maple);
      el('path', {
        d: 'M0 -13 L3 -5 L11 -8 L7 0 L13 4 L4 4 L5 12 L0 6 L-5 12 L-4 4 L-13 4 L-7 0 L-11 -8 L-3 -5Z',
        fill: pick(warm), 'stroke-linejoin': 'round',
      }, grp);
    });
  }

  // ---------------------------------------------------------------- clock
  function buildClock() {
    const ticks = $('clock-ticks');
    const cx = 1540;
    const cy = 225;
    for (let i = 0; i < 60; i++) {
      const hour = i % 5 === 0;
      const a = (i / 60) * Math.PI * 2;
      const r1 = hour ? 40 : 44;
      const r2 = 46;
      if (!hour && i % 1 !== 0) continue;
      el('line', {
        x1: cx + Math.sin(a) * r1, y1: cy - Math.cos(a) * r1,
        x2: cx + Math.sin(a) * r2, y2: cy - Math.cos(a) * r2,
        'stroke-width': hour ? 2.6 : 0.9,
        'stroke-opacity': hour ? 0.85 : 0.35,
      }, ticks);
    }

    const hourHand = $('hand-hour');
    const minuteHand = $('hand-minute');
    const secondHand = $('hand-second');
    const tick = () => {
      const now = new Date();
      const s = now.getSeconds();
      const m = now.getMinutes() + s / 60;
      const h = (now.getHours() % 12) + m / 60;
      hourHand.setAttribute('transform', `rotate(${h * 30} ${cx} ${cy})`);
      minuteHand.setAttribute('transform', `rotate(${m * 6} ${cx} ${cy})`);
      secondHand.setAttribute('transform', `rotate(${s * 6} ${cx} ${cy})`);
    };
    tick();
    // align updates to the start of each second
    setTimeout(() => {
      tick();
      setInterval(tick, 1000);
    }, 1000 - (Date.now() % 1000));
  }

  buildFloor();
  buildFringes();
  buildShelf();
  buildPothos();
  buildFig();
  buildOutside();
  buildClock();
})();
