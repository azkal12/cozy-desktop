// Cozy Desktop — builds the repetitive parts of the pegboard scene and keeps
// the date pill, clock and calendar in sync with the real system date/time.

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

  // ------------------------------------------------------------ bunting
  function buildBunting() {
    const g = $('bunting');
    const x0 = 590;
    const x1 = 1000;
    const sag = 46;
    const yAt = (x) => {
      const t = (x - x0) / (x1 - x0);
      return 58 + 4 * sag * t * (1 - t);
    };
    el('path', { d: `M${x0} 58 Q${(x0 + x1) / 2} ${58 + sag * 2} ${x1} 58`, fill: 'none', stroke: '#FFF8EC', 'stroke-width': 2.5 }, g);
    el('use', { href: '#hook', x: x0 - 8, y: 40 }, g);
    el('use', { href: '#hook', x: x1 + 8, y: 40 }, g);
    const colors = ['#E0533D', '#FFF8EC', '#5D9AAE', '#F6C3C6', '#FDE68A'];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const xa = x0 + 18 + i * ((x1 - x0 - 36) / count);
      const xb = xa + 36;
      const ya = yAt(xa);
      const yb = yAt(xb);
      const mx = (xa + xb) / 2;
      el('path', {
        d: `M${xa} ${ya} L${xb} ${yb} L${mx} ${(ya + yb) / 2 + 46}Z`,
        fill: colors[i % colors.length],
        filter: 'url(#f-small)',
      }, g);
    }
  }

  // ------------------------------------------------------------ to-do rows (empty lines)
  function buildTodoRows() {
    const g = $('todo-rows');
    for (let i = 0; i < 7; i++) {
      const y = 510 + i * 56;
      el('rect', { x: 212, y: y - 20, width: 24, height: 24, rx: 6, fill: 'none', stroke: '#E0A3A8', 'stroke-width': 2.5 }, g);
      el('line', { x1: 248, y1: y + 10, x2: 508, y2: y + 10, stroke: '#EADCC8', 'stroke-width': 2, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' }, g);
    }
  }

  // ------------------------------------------------------------ radio speaker grille
  function buildSpeaker() {
    const g = $('speaker');
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        el('circle', { cx: 1596 + c * 20, cy: 300 + r * 20, r: 5 }, g);
      }
    }
  }

  // ------------------------------------------------------------ daisy petals
  function buildDaisy() {
    const g = $('daisy');
    for (let i = 0; i < 12; i++) {
      el('ellipse', { cx: 1150, cy: 746, rx: 9, ry: 22, transform: `rotate(${i * 30} 1150 770)` }, g);
    }
  }

  // ------------------------------------------------------------ calendar
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const WEEK_HEAD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  function buildRings() {
    const g = $('rings');
    for (let i = 0; i < 7; i++) {
      const x = 1086 + i * 61;
      el('circle', { cx: x, cy: 92, r: 6, fill: '#9E3424' }, g);
      el('path', { d: `M${x} 92 V66 Q${x} 58 ${x + 6} 58`, fill: 'none', stroke: '#3A2F28', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    }
  }

  function buildCalendar(now) {
    $('cal-month').textContent = MONTHS[now.getMonth()];
    $('cal-year').textContent = String(now.getFullYear());

    const g = $('cal-grid');
    g.replaceChildren();
    const colX = (c) => 1094 + c * 59;

    WEEK_HEAD.forEach((d, c) => {
      el('text', {
        x: colX(c), y: 204, 'text-anchor': 'middle', class: 'ui', 'font-size': 18, 'font-weight': 700,
        style: `fill:${c === 6 ? '#E0533D' : '#8A7B6C'}`,
      }, g).textContent = d;
    });

    const year = now.getFullYear();
    const month = now.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil((offset + daysInMonth) / 7);
    const rowH = rows > 5 ? 46 : 54;

    for (let d = 1; d <= daysInMonth; d++) {
      const idx = offset + d - 1;
      const c = idx % 7;
      const r = Math.floor(idx / 7);
      const x = colX(c);
      const y = 252 + r * rowH;
      const isToday = d === now.getDate();
      if (isToday) {
        el('circle', { cx: x, cy: y - 8, r: 21, fill: '#E0533D' }, g);
      }
      el('text', {
        x, y, 'text-anchor': 'middle', class: 'ui', 'font-size': 22, 'font-weight': isToday ? 800 : 600,
        style: `fill:${isToday ? '#FFF8EC' : c === 6 ? '#E0533D' : '#3A2F28'}`,
      }, g).textContent = d;
    }
  }

  // ------------------------------------------------------------ week dots (empty: nothing tracked yet)
  function buildWeekDots(now) {
    const g = $('week-dots');
    g.replaceChildren();
    const todayIdx = (now.getDay() + 6) % 7;
    ['S', 'S', 'R', 'K', 'J', 'S', 'M'].forEach((d, i) => {
      const x = 1310 + i * 28;
      el('circle', {
        cx: x, cy: 836, r: 10, fill: i === todayIdx ? '#FFF8EC' : 'none',
        stroke: '#2F5F6E', 'stroke-width': 2.5,
      }, g);
      el('text', { x, y: 870, 'text-anchor': 'middle', class: 'ui', 'font-size': 14, 'font-weight': 700, style: 'fill:#2F5F6E' }, g).textContent = d;
    });
  }

  // ------------------------------------------------------------ date + clock
  let lastDay = -1;
  const pad = (n) => String(n).padStart(2, '0');

  function tick() {
    const now = new Date();
    $('time-text').textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    if (now.getDate() !== lastDay) {
      lastDay = now.getDate();
      $('date-text').textContent = `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
      buildCalendar(now);
      buildWeekDots(now);
    }
  }

  // ------------------------------------------------------------ responsive fit
  // The composition lives in a 1920×1080 box. Instead of cropping it on other
  // aspect ratios, widen/heighten the viewBox so more pegboard shows around it.
  function fitViewBox() {
    const aspect = window.innerWidth / window.innerHeight;
    let w = 1920;
    let h = 1080;
    if (aspect > 1920 / 1080) w = 1080 * aspect;
    else h = 1920 / aspect;
    const vb = `${(1920 - w) / 2} ${(1080 - h) / 2} ${w} ${h}`;
    document.querySelectorAll('svg.layer').forEach((svg) => svg.setAttribute('viewBox', vb));
  }
  window.addEventListener('resize', fitViewBox);
  fitViewBox();

  buildBunting();
  buildTodoRows();
  buildSpeaker();
  buildDaisy();
  buildRings();
  tick();
  setTimeout(() => {
    tick();
    setInterval(tick, 1000);
  }, 1000 - (Date.now() % 1000));
})();
