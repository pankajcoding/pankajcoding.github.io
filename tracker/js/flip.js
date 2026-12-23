'use strict';
// The food month's calendar pad: grab the page and turn it, or use the arrows. Later months are up, earlier ones down.
// The real calendar stays on the pad, so days are still buttons; a WebGL copy of the page appears only while it turns.
// js/food.js calls flipPad.attach() after drawing a month, and flipPad.turn(dir) from the arrows.
const flipPad = (() => {
  const FLIP_MS = 1000, ROWS = 64, COLS = 12, RING_X = 28, HOLE = 'rgba(0,0,0,.28)';
  const LEAD = .5, SKEW = .05, TURN = Math.PI * 1.9, DEPTH = 1800;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp01 = v => Math.min(1, Math.max(0, v));
  // How far a point has turned: s runs down the page, across runs over it, t is the flip (0 flat, 1 over the rings)
  const angleAt = (s, across, t) => TURN * clamp01(t * (1 + LEAD + SKEW) - LEAD * (1 - s) - SKEW * across);

  let pad, page, shade, W = 0, H = 0;
  let flight = null;       // { from, to: months back, dir, limit, t, goal, frame, timer } while a page is in the air
  let drag = null;         // { id, y0, lastY, lastTime, speed, follow }
  let sheet;               // made the first time a month opens; null without WebGL

  // ─── The page as a picture, read off the real calendar so the two match ──────
  function picture(canvas, dpr) {
    canvas.width = W * dpr; canvas.height = H * dpr;
    const c = canvas.getContext('2d'), o = page.getBoundingClientRect();
    c.scale(dpr, dpr);
    c.fillStyle = getComputedStyle(pad).backgroundColor;
    c.beginPath(); c.roundRect(0, 0, W, H, 20); c.fill();
    c.fillStyle = HOLE;
    ringXs().forEach(x => { c.beginPath(); c.arc(x, 13, 4.5, 0, 7); c.fill(); });

    const text = el => {
      const range = document.createRange(); range.selectNodeContents(el);
      const r = range.getBoundingClientRect(), cs = getComputedStyle(el);
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      c.fillStyle = cs.color; c.globalAlpha = +cs.opacity;
      c.fillText(el.textContent, r.left - o.left, r.top - o.top + c.measureText(el.textContent).fontBoundingBoxAscent);
      c.globalAlpha = 1;
    };
    page.querySelectorAll('.fm-day').forEach(day => {
      const r = day.getBoundingClientRect(), x = r.left - o.left + r.width / 2, y = r.top - o.top + r.height / 2;
      c.fillStyle = getComputedStyle(day).backgroundColor;
      c.beginPath(); c.ellipse(x, y, r.width / 2, r.height / 2, 0, 0, 7); c.fill();
      day.querySelectorAll('circle').forEach(ring => {
        const cs = getComputedStyle(ring), k = Math.min(r.width, r.height) / 40, dash = ring.getAttribute('stroke-dasharray');
        c.strokeStyle = cs.stroke; c.lineWidth = 3.5 * k; c.lineCap = cs.strokeLinecap;
        const part = dash ? parseFloat(dash) / (2 * Math.PI * 17) : 1;
        c.beginPath(); c.arc(x, y, 17 * k, -Math.PI / 2, -Math.PI / 2 + part * 2 * Math.PI); c.stroke();
      });
    });
    page.querySelectorAll('.fm-nav b, .fm-nav button, .fm-grid small, .fm-day b').forEach(text);
  }

  function ringXs() {
    const n = Math.round((W - RING_X * 2) / 30);
    return Array.from({ length: n + 1 }, (_, i) => RING_X + i * (W - RING_X * 2) / n);
  }

  // ─── The turning sheet (WebGL) ───────────────────────────────────────────────
  function makeSheet() {
    const canvas = document.createElement('canvas');
    canvas.className = 'ff-sheet';
    const gl = canvas.getContext('webgl', { antialias: true });
    if (!gl) return null;                     // no WebGL: the arrows change the month without the flip
    const vert = `
      attribute vec2 uv; attribute vec3 bend;   // bend = y, z, angle
      uniform vec2 size, room; uniform vec2 origin;
      varying vec2 vUv; varying vec3 vBend;
      void main() {
        vUv = uv; vBend = bend;
        vec2 eye = vec2(size.x / 2.0, 80.0);
        float w = 1.0 - bend.y / ${DEPTH}.0;    // perspective; exactly 1 for a flat page
        vec2 p = eye + (vec2(uv.x * size.x, bend.x) - eye) / w + origin;
        gl_Position = vec4(vec2(p.x / room.x * 2.0 - 1.0, 1.0 - p.y / room.y * 2.0) * w, -bend.y / 1200.0 * w, w);
      }`;
    const frag = `
      precision highp float;
      uniform sampler2D art; uniform vec2 room, origin; uniform float dpr, ringStep, ringLast, dark; uniform vec3 paper;
      varying vec2 vUv; varying vec3 vBend;
      void main() {
        float y = vBend.x, z = vBend.y, angle = vBend.z;
        if (z < -0.01 && y > 0.0) discard;      // gone behind the pad
        // The rings sit under this canvas; leave gaps so they stay in front of the sheet's bound edge
        vec2 p = vec2(gl_FragCoord.x / dpr, room.y - gl_FragCoord.y / dpr) - origin;
        float n = clamp(floor((p.x - ${RING_X}.0) / ringStep + 0.5), 0.0, ringLast);
        if (z < 12.0 && length(vec2(p.x - ${RING_X}.0 - n * ringStep, p.y - clamp(p.y, -12.0, 12.0))) < 3.0) discard;
        vec4 ink = texture2D(art, vUv);
        if (ink.a < 0.01) discard;
        float light = 0.5 * sin(angle) + 0.86 * cos(angle);
        vec3 color = ink.rgb;
        if (!gl_FrontFacing) {                  // blank back, the print only faintly through it
          light = -light;
          color = mix(mix(paper * 0.98, paper + 0.07, dark) * ink.a, ink.rgb, 0.03);
        }
        float shade = min(1.0, 0.72 + 0.28 * light / 0.86);
        color *= mix(mix(vec3(0.80, 0.83, 0.92), vec3(0.45), dark), vec3(1.0), (shade - 0.5) * 2.0);
        color += dark * 0.09 * pow(max(sin(angle), 0.0), 4.0) * ink.a;   // a dark page needs a lit edge to read as bent
        gl_FragColor = vec4(color, ink.a);
      }`;
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program); gl.useProgram(program);
    const u = name => gl.getUniformLocation(program, name);

    const index = [];
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      const a = c * (ROWS + 1) + r, b = a + ROWS + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [name, size, at] of [['uv', 2, 0], ['bend', 3, 8]]) {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 20, at);
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const verts = new Float32Array((COLS + 1) * (ROWS + 1) * 5), art = document.createElement('canvas');
    const clear = () => gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    return {
      canvas, clear, lost: () => gl.isContextLost(),
      load() {   // copy the page as it is now
        const dpr = Math.min(devicePixelRatio || 1, 3), side = parseFloat(getComputedStyle($('foodDlg')).paddingRight), top = H + 40;
        const room = [W + side * 2, H + top + 30];   // no wider than the pop-up, or it would scroll sideways
        canvas.width = Math.round(room[0] * dpr); canvas.height = Math.round(room[1] * dpr);
        canvas.style.cssText = `left:${-side}px;top:${-top}px;width:${room[0]}px;height:${room[1]}px`;
        gl.viewport(0, 0, canvas.width, canvas.height);
        picture(art, dpr);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
        const [r, g, b] = art.getContext('2d').getImageData(art.width / 2, art.height - 4 * dpr, 1, 1).data, rings = ringXs();
        gl.uniform2f(u('size'), W, H); gl.uniform2f(u('room'), ...room); gl.uniform2f(u('origin'), side, top);
        gl.uniform1f(u('dpr'), dpr); gl.uniform1f(u('ringStep'), rings[1] - rings[0]); gl.uniform1f(u('ringLast'), rings.length - 1);
        gl.uniform3f(u('paper'), r / 255, g / 255, b / 255); gl.uniform1f(u('dark'), r + g + b < 380 ? 1 : 0);
      },
      draw(t) {   // adding up the angles down the page gives the curved shape
        let k = 0, fold = 0, lift = 0;
        for (let c = 0; c <= COLS; c++) {
          let y = 0, z = 0;
          for (let r = 0; r <= ROWS; r++) {
            const angle = angleAt(r / ROWS, c / COLS, t);
            if (r) { y += Math.cos(angle) * H / ROWS; z += Math.sin(angle) * H / ROWS; }
            verts.set([c / COLS, r / ROWS, y, z, angle], k); k += 5;
            if (z >= 0) fold = Math.max(fold, y);
            lift = Math.max(lift, z);
          }
        }
        gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
        clear();
        gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
        return { fold, lift };
      },
    };
  }

  // ─── The pad around the calendar ─────────────────────────────────────────────
  function attach() {
    if (flight) { still(flight); flight = drag = null; }
    if (sheet === undefined || sheet?.lost()) sheet = makeSheet();   // a sleeping laptop can lose the WebGL context
    pad = $('foodCard').querySelector('.ff-pad');
    page = pad.querySelector('.ff-page');
    fitRows();
    pad.insertAdjacentHTML('beforeend', '<div class="ff-over"><div class="ff-shade"></div></div>');
    shade = pad.querySelector('.ff-shade');
    addRings();
  }
  function addRings() {
    W = pad.clientWidth; H = pad.clientHeight;
    pad.querySelectorAll('.ff-ring').forEach(r => r.remove());
    pad.insertAdjacentHTML('beforeend', ringXs().map(x => `<i class="ff-ring" style="left:${x - 3}px"></i>`).join(''));
    if (sheet) pad.append(sheet.canvas);
  }
  addEventListener('resize', () => { if (pad?.isConnected && !flight) addRings(); });

  const fitRows = () => { page.className = 'ff-page' + (page.querySelectorAll('.fm-grid > :not(small)').length > 35 ? ' six' : ''); };
  function showPage(back) {   // null = blank paper
    if (back === null) return page.replaceChildren();
    const was = fdBack, dates = fdMonthDays(back), box = document.createElement('template');
    fdBack = back;
    box.innerHTML = fdMonthHtml(dates, fdTally(dates));
    fdBack = was;
    page.replaceChildren(...box.content.querySelector('.ff-page').childNodes);
    fitRows();
  }

  // ─── Turning ─────────────────────────────────────────────────────────────────
  const hasEarlier = () => dateStr(fdMonthStart(fdBack)) > (fdFirstDay() || todayStr());

  // dir 1 = later: this page lifts off. dir -1 = earlier: the last page comes back over the rings.
  function lift(dir) {
    const from = fdBack, limit = dir > 0 && !fdBack;   // no page after this month: it only lifts a little
    if (dir < 0 && !hasEarlier()) return false;
    addRings();
    page.style.height = H + 'px';
    if (dir < 0) showPage(from + 1);
    sheet.load();
    showPage(limit ? null : dir > 0 ? from - 1 : from);
    flight = { from, to: limit ? from : from - dir, dir, limit, t: dir > 0 ? 0 : 1, goal: null, frame: 0 };
    pose(flight.t);
    return true;
  }

  function pose(t) {
    flight.t = t;
    const { fold, lift } = sheet.draw(t);
    shade.style.transform = `translateY(${fold}px)`;
    shade.style.opacity = Math.min(1, lift / 70) * Math.min(1, fold / 90);
  }

  const still = f => { cancelAnimationFrame(f.frame); clearTimeout(f.timer); };

  function settle(goal, ms, ease) {
    const f = flight, month = (goal === 1) === (f.dir > 0) ? f.to : f.from;
    f.goal = goal;
    if (month !== fdBack) {                   // the ring, title and counts change as the page commits
      const old = readNumbers(), focused = $('foodCard').contains(document.activeElement);
      fdBack = month;
      flight = null; fdRenderCard(); flight = f;
      page.style.height = H + 'px';
      if (f.dir < 0) showPage(f.from);        // the old month stays underneath until the page lands on it
      if (!calm.matches) rollNumbers(old);
      f.focus = focused;
    }
    const start = performance.now(), t0 = f.t;
    const step = () => {
      const p = calm.matches ? 1 : clamp01((performance.now() - start) / ms);
      if (p === 1) return land();
      pose(t0 + (goal - t0) * ease(p));
      f.frame = requestAnimationFrame(step);
    };
    f.timer = setTimeout(step, ms + 50);      // a tab in the background may draw no frames; land anyway
    step();
  }

  function land() {
    const f = flight;
    still(f);
    flight = null;
    showPage(fdBack);
    page.style.height = '';
    sheet.clear();
    shade.style.opacity = 0;
    if (f.focus) (page.querySelector(`[data-back="${-f.dir}"]:not(:disabled)`) || page.querySelector('[data-back]:not(:disabled)'))?.focus({ preventScroll: true });
  }

  // From the arrows. False = no flip here (no WebGL, or reduced motion): just draw the month.
  function turn(dir) {
    if (!sheet || calm.matches) return false;
    if (flight) land();                       // a quick second tap finishes the first turn
    if ((dir > 0 ? fdBack > 0 : hasEarlier()) && lift(dir)) settle(dir > 0 ? 1 : 0, FLIP_MS, p => p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p));
    return true;
  }

  // ─── Grabbing the page ───────────────────────────────────────────────────────
  function pointY(s, t) {   // on-screen height of the point s down the page
    let y = 0, z = 0;
    for (let r = 1; r <= s * ROWS; r++) {
      const angle = angleAt(r / ROWS, .5, t);
      y += Math.cos(angle) * H / ROWS; z += Math.sin(angle) * H / ROWS;
    }
    return 80 + (y - 80) / (1 - z / DEPTH);
  }
  function stickTo(grabbed) {   // turn just far enough that the grabbed point stays under the finger
    const s = Math.max(.6, grabbed), y0 = pointY(s, 0);   // near the rings the paper barely moves, so use a lower point
    return dy => {
      let t = 0;
      while (t < .5 && pointY(s, t) > y0 + dy) t += .0025;
      return t;
    };
  }

  $('foodDlg').addEventListener('pointerdown', e => {
    if (!sheet || drag || e.button || !e.target.closest('.ff-pad') || e.target.closest('[data-back]')) return;
    drag = { id: e.pointerId, y0: e.clientY, lastY: e.clientY, lastTime: e.timeStamp, speed: 0, follow: null };
    if (flight) {                             // caught in mid-air: carry on from where it is
      still(flight);
      const t0 = flight.t, max = flight.limit ? .14 : 1;
      drag.follow = dy => Math.min(max, clamp01(t0 - dy / 460));
    }
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y0;
    if (!drag.follow) {
      if (Math.abs(dy) < 6) return;           // still a tap on a day
      const at = (drag.y0 - pad.getBoundingClientRect().top) / pad.clientHeight;
      if (!lift(dy < 0 ? 1 : -1)) { drag = null; return; }
      const stick = stickTo(at);
      drag.follow = flight.limit ? d => .14 * (1 - Math.exp(d / 160)) * (d < 0) : dy < 0 ? stick : d => clamp01(1 - d / 300);
      pad.setPointerCapture(e.pointerId);
      pad.classList.add('held');
    }
    const ms = e.timeStamp - drag.lastTime;
    if (ms > 0) drag.speed = (e.clientY - drag.lastY) / ms;
    drag.lastY = e.clientY; drag.lastTime = e.timeStamp;
    pose(drag.follow(dy));
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { follow, lastTime } = drag, speed = e.timeStamp - lastTime < 80 ? drag.speed : 0;   // px per ms; 0 if held still first
    drag = null;
    pad.classList.remove('held');
    if (!follow || !flight) return;
    // The click that ends a drag must not open a day or close the pop-up
    const swallow = c => { c.stopImmediatePropagation(); c.preventDefault(); };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, true), 0);
    const goal = flight.limit ? 0 : Math.abs(speed) > .4 ? (speed < 0 ? 1 : 0) : flight.t > (flight.dir > 0 ? .25 : .75) ? 1 : 0;
    settle(goal, Math.max(250, FLIP_MS * .8 * Math.abs(goal - flight.t)), p => 1 - (1 - p) ** 3);
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  // ─── The numbers roll to the new month ───────────────────────────────────────
  const numberParts = () => ({ pct: $('foodCard').querySelector('.fw-ring b'), arc: $('foodCard').querySelector('.fw-ring .on'), bars: [...$('foodCard').querySelectorAll('.fm-meals i')] });
  function readNumbers() {
    const n = numberParts();
    return { pct: fdTally(fdMonthDays(fdBack)).pct || 0, dash: n.arc?.getAttribute('stroke-dasharray'), bars: n.bars.map(b => b.style.width) };
  }
  function rollNumbers(old) {
    const n = numberParts(), how = { duration: 800, easing: 'cubic-bezier(.3, 1.2, .4, 1)' }, smooth = { duration: 700, easing: 'ease-out' };
    if (n.arc && old.dash) n.arc.animate([{ strokeDasharray: old.dash }, { strokeDasharray: n.arc.getAttribute('stroke-dasharray') }], smooth);
    n.bars.forEach((b, i) => b.animate([{ width: old.bars[i] }, { width: b.style.width }], smooth));
    const plain = n.pct.innerHTML, now = parseInt(n.pct.textContent);
    if (isNaN(now)) return;
    const to = String(now), from = String(old.pct).padStart(to.length, '0').slice(-to.length);
    n.pct.innerHTML = [...to].map(() => `<span class="ff-digit"><span>${[...'0123456789'].map(d => `<i>${d}</i>`).join('')}</span></span>`).join('') + '<sup>%</sup>';
    [...n.pct.querySelectorAll('.ff-digit > span')].forEach((strip, i) => {
      strip.style.display = 'block';
      strip.animate([{ transform: `translateY(${from[i] * -10}%)` }, { transform: `translateY(${to[i] * -10}%)` }], { ...how, delay: i * 70, fill: 'both' });
    });
    setTimeout(() => { n.pct.innerHTML = plain; }, 1000);
  }

  return { attach, turn };
})();
