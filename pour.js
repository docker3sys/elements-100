/* Две мензурки. Все объёмы в мл, время в секундах. */
(() => {
  'use strict';
  const R = 74, H = 184, INNER = 69, DEPTH = 177, E = 0.235, CAP = 150;
  const TAU = Math.PI * 2;
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => (t = clamp(t), t * t * (3 - 2 * t));

  // Integrate a linearly varying water column over a circular segment.
  // Plane is the gap below the low lip; plane = 0 gives the spill limit.
  function volumeBelow(plane, slope) {
    const h = 1 - plane / DEPTH;
    const a = INNER * slope / DEPTH;
    if (2 * a <= h) return CAP * (h - a);
    const u = 1 - h / a;
    const z = Math.sqrt(Math.max(0, 1 - u * u));
    const area = Math.acos(u) - u * z;
    return CAP * ((h - a) * area + 2 * a * z ** 3 / 3) / Math.PI;
  }
  function spillAngle(volume) {
    if (volume >= CAP / 2) return Math.atan((1 - volume / CAP) * DEPTH / INNER);
    let low = 0, high = Math.PI / 2;
    for (let i = 0; i < 15; i++) {
      const a = (low + high) / 2;
      if (volumeBelow(0, Math.tan(a)) > volume) low = a;
      else high = a;
    }
    return (low + high) / 2;
  }

  window.createPour = function createPour(canvas, {color = '#bfc6ce', symbol = ''} = {}) {
    const ctx = canvas.getContext('2d');
    let width, height, dpr, scale, baseline, spacing, pointer;
    let frame = 0, previous = 0, dead = false;
    let source = 0, target = 0, progress = 0, auto = false, clock = 0;
    let stream = [], spray = [], ripples = [], nextSplash = 0;
    let amounts = [100, 20], waves = [0, 0];
    let jetNumber = 0, flowing = false;
    const oldTouch = canvas.style.touchAction, oldCursor = canvas.style.cursor;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    let hex = String(color).replace('#', '');
    if (hex.length === 3) hex = hex.replace(/./g, c => c + c);
    if (!/^[\da-f]{6}$/i.test(hex)) hex = 'bfc6ce';
    const base = hex.match(/../g).map(s => parseInt(s, 16));
    const silver = Math.max(...base) - Math.min(...base) < 46;
    function tint(lum, opacity = 1) {
      const rgb = base.map((v, i) => Math.round(lum > 0
        ? mix(v, 255, lum) : mix(v, [7, 11, 17][i], -lum)));
      return 'rgba(' + rgb.join(',') + ',' + opacity + ')';
    }
    const ice = alpha => 'rgba(217,235,248,' + alpha + ')';
    const white = alpha => 'rgba(255,255,255,' + alpha + ')';
    function gradient(x, y, x2, y2, stops) {
      const g = ctx.createLinearGradient(x, y, x2, y2);
      for (const [offset, c] of stops) g.addColorStop(offset, c);
      return g;
    }
    function oval(x, y, rx, ry, fill, stroke, weight = 1) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      paint(fill, stroke, weight);
    }
    function paint(fill, stroke, weight = 1) {
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
    }
    function glow(x, y, rx, ry, color) {
      ctx.save();
      ctx.translate(x, y); ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    function outline(r = R, h = H) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * E, 0, Math.PI, TAU);
      ctx.lineTo(r, h - 4);
      ctx.ellipse(0, h - 4, r, r * E + 4, 0, 0, Math.PI);
      ctx.closePath();
    }
    function glassBack() {
      outline();
      paint(gradient(-R, 0, R, 0, [
        [0, ice(.34)], [.035, ice(.12)], [.09, ice(.025)], [.12, ice(.12)],
        [.18, ice(.055)], [.47, ice(.016)], [.79, ice(.06)], [.92, ice(.19)],
        [.96, ice(.02)], [1, ice(.34)]
      ]), ice(.42), 1.15);
      oval(0, H - 4, R - 1, E * R + 4, ice(.06), ice(.4), 1.5);
      oval(0, H - 7, R - 5, E * (R - 5), '#0e121795', ice(.29), 1.4);
      oval(0, 0, R + 2.5, R * E, 'rgba(21,27,34,.48)', ice(.5), 3);
      oval(0, 1, R - 2.5, R * E - 1, null, ice(.23), 1);
    }
    function markings(side) {
      ctx.save();
      // Text remains readable on the mirrored beaker.
      ctx.scale(side, 1);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = '500 12px "Segoe UI",sans-serif';
      ctx.fillStyle = white(.86);
      ctx.shadowColor = '#10141b99'; ctx.shadowBlur = 2;
      for (let n = 5; n <= 130; n += 5) {
        const major = n % 25 === 0;
        const y = DEPTH * (1 - n / CAP);
        const start = -54, end = major ? -24 : -41;
        ctx.beginPath();
        for (let x = start; x <= end; x++) ctx.lineTo(x, y + E * Math.sqrt(R * R - x * x));
        paint(null, white(major ? .9 : .57), major ? 1.55 : 1);
        if (major) ctx.fillText(n, end + 5, y + E * R);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = white(.87);
      ctx.font = '600 23px "Segoe UI",sans-serif';
      ctx.fillText(symbol, 30, 65);
      ctx.font = '500 10px "Segoe UI",sans-serif';
      ctx.fillStyle = ice(.74);
      ctx.fillText('150 мл', 30, 85);
      ctx.restore();
    }
    function glassFront(side) {
      ctx.save();
      outline(); ctx.clip();
      ctx.fillStyle = gradient(-R, 0, R, 0, [
        [0, ice(.55)], [.018, ice(.09)], [.04, white(.22)], [.05, white(.1)],
        [.065, ice(.38)], [.092, ice(.13)], [.096, ice(.02)], [.22, white(.01)],
        [.62, white(0)], [.77, white(.03)], [.87, ice(.16)],
        [.89, white(.42)], [.9, white(.1)], [.94, ice(.05)], [.969, ice(.25)], [1, ice(.46)]
      ]);
      ctx.fillRect(-R, -R, R * 2, H + R * 2);
      for (const [x, w, strength] of [[-66, 4, .5], [-59, 1.2, .28], [54, 2, .3], [67, 1.5, .45]]) {
        const g = gradient(0, 10, 0, H, [
          [0, white(.05)], [.14, white(strength)], [.25, white(strength * .7)],
          [.78, white(strength * .25)], [.98, white(0)]
        ]);
        ctx.fillStyle = g;
        ctx.fillRect(x, 12, w, H - 14);
      }
      ctx.restore();
      markings(side);
      const rim = gradient(-R, 0, R, 0, [
        [0, ice(.9)], [.08, white(.48)], [.14, white(.96)], [.31, ice(.24)],
        [.52, ice(.6)], [.68, white(.35)], [.83, white(.94)],
        [.92, ice(.33)], [1, ice(.86)]
      ]);
      ctx.beginPath();
      ctx.ellipse(0, 1, R + 2.5, R * E, 0, 0, Math.PI);
      paint(null, rim, 3.5);
      ctx.beginPath(); ctx.ellipse(0, -1, R + 2.5, R * E, 0, 0, TAU);
      paint(null, rim, 1.15);
      ctx.beginPath(); ctx.ellipse(0, 3.5, R + 2, R * E, 0, 0, Math.PI);
      paint(null, ice(.28), 1.1);
      ctx.beginPath(); ctx.ellipse(0, H - 4, R - 1, R * E + 4, 0, 0, Math.PI);
      paint(null, rim, 2.2);
      ctx.beginPath(); ctx.ellipse(0, H - 7, R - 4, R * E + 1, 0, 0, Math.PI);
      paint(null, ice(.38), 1.7);
    }

    function liquid(index, angle) {
      const volume = amounts[index];
      if (volume < .001) return;
      const slope = Math.tan(angle);
      let a = 0, b = DEPTH;
      for (let n = 0; n < 14; n++) {
        const plane = (a + b) / 2;
        if (volumeBelow(plane, slope) > volume) a = plane;
        else b = plane;
      }
      const plane = (a + b) / 2;
      const dark = silver ? .74 : .53;
      const left = Math.max(-INNER, INNER - (DEPTH - plane) / Math.max(slope, 1e-8));
      const fluid = gradient(-INNER, 0, INNER, 0, [
        [0, tint(-.73)], [.028, tint(-.34)], [.067, tint(.22)], [.095, tint(-.07)],
        [.135, tint(-dark)], [.2, tint(-.48)], [.33, tint(-.15)], [.49, tint(.05)],
        [.69, tint(-.36)], [.78, tint(-dark)], [.84, tint(-.28)], [.885, tint(.62)],
        [.906, tint(-.07)], [.96, tint(-.69)], [1, tint(.09)]
      ]);
      // Sample the liquid boundary at the front and back of the cylinder.
      // At a steep tilt it intersects the bottom before reaching the far wall.
      const upper = [], lower = [], bottom = [];
      for (let j = 0; j <= 70; j++) {
        const x = mix(left, INNER, (1 - Math.cos(j * Math.PI / 70)) / 2);
        const z = Math.sqrt(Math.max(0, INNER * INNER - x * x)) * E;
        const slosh = waves[index] * (Math.cos(x * .075 + clock * 9) * 1.6
          + Math.sin(x * .13 - clock * 13) * .7 + Math.sin(x * .032) * Math.sin(clock * 10) * 1.45);
        const y = clamp(plane + (INNER - x) * slope + slosh - 2.3 * Math.pow(x / INNER, 12), 0, DEPTH);
        upper.push([x, y - z]);
        lower.push([x, y + z]);
        bottom.push([x, DEPTH + z]);
      }
      ctx.save();
      ctx.beginPath();
      for (const p of upper) ctx.lineTo(...p);
      for (let n = bottom.length - 1; n >= 0; n--) ctx.lineTo(...bottom[n]);
      ctx.closePath();
      paint(fluid); ctx.clip();
      ctx.fillStyle = gradient(0, DEPTH - 32, 0, DEPTH + 18, [
        [0, tint(-.68, 0)], [.56, tint(-.89, .22)], [.8, tint(-.86, .65)],
        [.92, tint(.1, .6)], [1, tint(-.77, .98)]
      ]);
      ctx.fillRect(-R, 0, R * 2, H + 20);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      for (const p of upper) ctx.lineTo(...p);
      for (let n = lower.length - 1; n >= 0; n--) ctx.lineTo(...lower[n]);
      ctx.closePath();
      paint(gradient(left, 0, INNER, 0, [
        [0, tint(-.15)], [.09, tint(.69)], [.22, tint(.24)], [.45, tint(.12)],
        [.74, tint(-.26)], [.87, tint(.41)], [1, tint(.76)]
      ]), tint(.6, .9), 1.25);
      ctx.clip();
      glow(5, plane + INNER * slope - 11, 81, 19, white(.52));
      for (const r of ripples) {
        if (r.index !== index) continue;
        const t = r.age / .44;
        oval(r.x, plane, 3 + t * 70, 1 + t * 14, null, tint(-.61, .8 * (1 - t)), 3 * (1 - t));
        oval(r.x, plane + 1, 3 + t * 70, 1 + t * 14, null, white(.9 * (1 - t)), 1.6);
      }
      ctx.restore();
      ctx.beginPath();
      for (const p of lower) ctx.lineTo(...p);
      paint(null, gradient(-INNER, 0, INNER, 0, [
        [0, white(.58)], [.1, white(.9)], [.32, white(.42)], [.54, white(.19)],
        [.7, white(.85)], [.95, white(.62)], [1, white(.24)]
      ]), 1.7);
    }

    function place(i) {
      const dir = i ? -1 : 1;
      const p = i === source ? progress : 0;
      const travel = ease(p / .68);
      const angle = p > 0 && amounts[i] > 0 ? spillAngle(amounts[i]) * ease(p / .7)
        : ease(p / .7) * Math.PI / 2;
      // On a narrow screen, move the base inwards before it hits the edge.
      const clearance = 152 * Math.cos(angle) + 205 * Math.sin(angle) - spacing - 96;
      const x = Math.max(clearance, mix(-spacing + R, spacing - 56, travel));
      const y = -76 * ease(p / .45) - Math.sin(Math.PI * travel) * 45;
      return {dir, x, y, angle};
    }
    function glass(i, front) {
      const {dir, x, y, angle} = place(i);
      ctx.save();
      ctx.scale(dir, 1); ctx.translate(x, y); ctx.rotate(angle); ctx.translate(-R, 0);
      if (front) glassFront(dir);
      else { glassBack(); liquid(i, angle); }
      ctx.restore();
    }
    function ribbon(points) {
      if (points.length === 1) {
        const {x, y, w} = points[0];
        oval(x, y, w, w * 1.5, tint(.22));
        return;
      }
      for (const [dx, size, c] of [
        [0, 1, tint(-.55)], [0, .85, tint(.1)], [-.42, .27, tint(.72)], [.4, .26, tint(-.35)]
      ]) {
        ctx.beginPath();
        for (const p of points) ctx.lineTo(p.x + (dx + size) * p.w, p.y);
        for (let j = points.length - 1; j >= 0; j--) {
          const p = points[j];
          ctx.lineTo(p.x + (dx - size) * p.w, p.y);
        }
        ctx.closePath();
        paint(c);
      }
    }
    function drawJet() {
      for (let end = stream.length; end > 0;) {
        let start = end - 1;
        const group = stream[start].group;
        while (start > 0 && stream[start - 1].group === group) start--;
        const points = stream.slice(start, end).reverse();
        if (flowing && group === jetNumber) {
          const {dir, x, y} = place(source);
          points.unshift({x: dir * (x - 3), y: y + 1, w: points[0].w * 1.2});
        }
        ribbon(points);
        end = start;
      }
      for (const d of spray) {
        oval(d.x, d.y, d.r, d.r * 1.13, tint(.1), tint(.52), .5);
        oval(d.x - d.r * .2, d.y - d.r * .48, d.r * .55, d.r * .3, white(.85));
      }
    }
    function draw() {
      // The camera must clear the returning empty beaker as it arcs upright.
      const top = -48 - 225 * ease(progress / .47);
      const bottom = H + 81;
      scale = Math.min(width / 424, height / (bottom - top));
      baseline = (height - (top + bottom) * scale) / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width / 2, baseline);
      ctx.scale(scale, scale);
      for (let i = 0; i < 2; i++) {
        const cx = i ? spacing : -spacing;
        const contact = 1 - (source === i ? ease(progress / .22) : 0);
        glow(cx, H + 3, 113, 24, ice(.12 * contact));
        glow(cx, H + 4, 99, 22, 'rgba(0,0,0,' + .9 * contact + ')');
        glow(cx, H + 15, 98, 18, tint(.12, .17 * contact * amounts[i] / 120));
      }
      glass(1 - source, false);
      glass(source, false);
      drawJet();
      glass(1 - source, true);
      glass(source, true);
      ctx.font = '500 ' + clamp(16 / scale, 16, 25) + 'px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = source === i && progress > .05 ? '#ffc857' : ice(.92);
        ctx.fillText(Math.round(amounts[i]) + ' мл', i ? spacing : -spacing, H + 54);
      }
    }
    function splash(p, dest) {
      const dir = dest ? -1 : 1;
      ripples.push({x: p.x * dir + spacing, index: dest, age: 0});
      for (let i = 0; i < 3; i++) {
        spray.push({x: p.x, y: p.y, vx: (Math.random() - .5) * 270,
          vy: -95 - Math.random() * 240, r: 1 + Math.random() * 2.2});
      }
      nextSplash = .076;
    }
    function update(dt) {
      clock += dt;
      const dest = 1 - source;
      nextSplash -= dt;
      waves = waves.map(w => w * Math.exp(-dt * 3.5));
      progress += clamp(target - progress, -dt * 1.9, dt * 1.6);
      if (Math.abs(target - progress) < .00001) progress = target;
      const wasFlowing = flowing;
      flowing = progress > .7 && amounts[source] > 0;
      if (flowing && !wasFlowing) jetNumber++;
      if (flowing) {
        const {dir, x, y} = place(source);
        const rate = 14 + 43 * ease((progress - .7) / .3);
        const amount = Math.min(dt * rate, amounts[source]);
        amounts[source] -= amount;
        stream.push({x: dir * (x - 3), y: y + 1, vx: dir * (132 + rate * 1.45),
          vy: 90, amount, radius: 3.3 + rate / 12, group: jetNumber});
        if (!amounts[source]) { target = 0; auto = false; }
      }
      for (const p of stream) {
        p.x += p.vx * dt; p.y += p.vy * dt + 1450 * dt * dt; p.vy += 2900 * dt;
        p.w = p.radius * Math.sqrt(145 / (p.vy + 55)) * (1 + .095 * Math.sin(p.y * .14 - clock * 12));
      }
      // Parcels keep their volume until they actually reach the receiving liquid.
      stream = stream.filter(p => {
        const surface = DEPTH * (1 - amounts[dest] / CAP);
        if (p.y < surface) return true;
        amounts[dest] += p.amount;
        p.y = surface;
        waves[dest] = Math.min(1, waves[dest] + p.amount * .22);
        if (nextSplash <= 0) splash(p, dest);
        return false;
      });
      spray = spray.filter(d => {
        d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 2700 * dt;
        return d.y < DEPTH * (1 - amounts[dest] / CAP) || d.vy < 0;
      });
      ripples = ripples.filter(r => (r.age += dt) < .44);
    }
    function animate(now) {
      frame = 0;
      let dt = previous ? Math.min((now - previous) / 1000, .058) : 0;
      previous = now;
      while (dt > .000001) {
        const step = Math.min(.006, dt);
        update(step); dt -= step;
      }
      draw();
      if (progress !== target || flowing || stream.length || spray.length || ripples.length
          || waves.some(w => w > .003)) schedule();
      else previous = 0;
    }
    function schedule() {
      if (!frame && !dead) frame = requestAnimationFrame(animate);
    }
    function resize() {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      dpr = Math.min(2.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      spacing = clamp(width / (2 * Math.min(width / 424, height / 313)) - 107, 108, 210);
      draw();
    }
    function pour() {
      if (pointer || dead) return;
      if (auto || target > .7) { target = 0; auto = false; }
      else if (!progress && !stream.length) {
        source = amounts[0] >= amounts[1] ? 0 : 1;
        target = 1; auto = true;
      }
      schedule();
    }
    function reset() {
      if (dead) return;
      pointer = null; canvas.style.cursor = 'grab';
      source = 0; target = progress = 0; auto = flowing = false;
      amounts = [100, 20]; waves = [0, 0]; stream = []; spray = []; ripples = [];
      schedule();
    }
    function down(e) {
      if (e.button !== 0 || pointer) return;
      if (auto) { target = 0; auto = false; schedule(); return; }
      if (progress > .001 || stream.length) return;
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left - width / 2) / scale;
      const y = (e.clientY - rect.top - baseline) / scale;
      if (Math.abs(Math.abs(x) - spacing) > R + 28 || y < -40 || y > H + 74) return;
      source = x > 0 ? 1 : 0;
      if (amounts[source] < .001) source = 1 - source;
      pointer = {id: e.pointerId, x: e.clientX, y: e.clientY, moved: false};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      target = .13; schedule();
    }
    function move(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      const x = (e.clientX - pointer.x) * (source ? -1 : 1);
      const y = pointer.y - e.clientY;
      if (Math.hypot(x, y) > 5) pointer.moved = true;
      if (!amounts[source]) return;
      target = clamp(.13 + Math.max(x / Math.min(width * .29, 185), y / (height * .32)), 0, 1);
      schedule();
    }
    function end(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      auto = e.type === 'pointerup' && !pointer.moved && amounts[source] > 0;
      target = auto ? 1 : 0;
      pointer = null; canvas.style.cursor = 'grab'; schedule();
    }
    const listeners = {pointerdown: down, pointermove: move, pointerup: end, pointercancel: end, lostpointercapture: end};
    for (const [event, fn] of Object.entries(listeners)) canvas.addEventListener(event, fn);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas); resize();
    function destroy() {
      dead = true;
      cancelAnimationFrame(frame); observer.disconnect();
      for (const [event, fn] of Object.entries(listeners)) canvas.removeEventListener(event, fn);
      canvas.style.touchAction = oldTouch; canvas.style.cursor = oldCursor;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    return {pour, reset, destroy};
  };
})();
