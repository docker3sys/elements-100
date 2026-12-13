// Трёхмерная схема электронных оболочек. Траектории и размеры условны.
(() => {
  'use strict';
  const {sin, cos, PI, hypot, min, max} = Math;
  const TAU = 2 * PI;
  const clamp = (x, a, b) => min(b, max(a, x));

  // Пример изотопа по CIAAW (https://ciaaw.org/isotopic-abundances.htm).
  // Для элементов без стандартного атомного веса — массовое число из таблицы.
  const isotope = {
    H:1, He:4, Li:7, Be:9, B:11, C:12, N:14, O:16, F:19, Ne:20,
    Na:23, Mg:24, Al:27, Si:28, P:31, S:32, Cl:35, Ar:40, K:39, Ca:40,
    Sc:45, Ti:48, V:51, Cr:52, Mn:55, Fe:56, Co:59, Ni:58, Cu:63, Zn:64,
    Ga:69, Ge:74, As:75, Se:80, Br:79, Kr:84, Rb:85, Sr:88, Y:89, Zr:90,
    Nb:93, Mo:98, Ru:102, Rh:103, Pd:106, Ag:107, Cd:114, In:115, Sn:120,
    Sb:121, Te:130, I:127, Xe:132, Cs:133, Ba:138, La:139, Ce:140, Pr:141,
    Nd:142, Sm:152, Eu:153, Gd:158, Tb:159, Dy:164, Ho:165, Er:166, Tm:169,
    Yb:174, Lu:175, Hf:180, Ta:181, W:184, Re:187, Os:192, Ir:193, Pt:195,
    Au:197, Hg:202, Tl:205, Pb:208, Bi:209, Th:232, Pa:231, U:238
  };
  window.atomMassNumber = card => isotope[card.symbol] ?? card.atomicMass;

  // Текстуры вращательно-симметричных шаров кэшируются в экранных координатах.
  function sphere(stops, halo) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 192;
    const pen = sheet.getContext('2d');
    const r = halo ? 24 : 86;
    pen.translate(96, 96);
    if (halo) {
      const aura = pen.createRadialGradient(0, 0, 0, 0, 0, 96);
      aura.addColorStop(0, '#5ecfff');
      aura.addColorStop(.26, '#4bb7ff9a');
      aura.addColorStop(.53, '#369cfd3a');
      aura.addColorStop(1, '#258cff00');
      pen.fillStyle = aura;
      pen.fillRect(-96, -96, 192, 192);
    }
    const body = pen.createRadialGradient(-r * .34, -r * .47, 0, 0, 0, r);
    stops.forEach(([at, color]) => body.addColorStop(at, color));
    pen.fillStyle = body;
    pen.beginPath();
    pen.arc(0, 0, r, 0, TAU);
    pen.fill();
    const rim = pen.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#ffffffcc');
    rim.addColorStop(.34, '#ffffff00');
    rim.addColorStop(.72, '#bce6ff11');
    rim.addColorStop(1, '#bce6ff99');
    pen.strokeStyle = rim;
    pen.lineWidth = r * .035;
    pen.stroke();
    return {sheet, scale:96 / r};
  }

  let sprites;
  function artwork() {
    return sprites ||= [
      sphere([[0,'#ffffff'],[.11,'#e1f3ff'],[.36,'#98b5cd'],[.68,'#517290'],[.9,'#24374b'],[1,'#455f77']]),
      sphere([[0,'#fffdf1'],[.11,'#ffc397'],[.36,'#ff794c'],[.69,'#d33e1f'],[.9,'#671909'],[1,'#962f19']]),
      sphere([[0,'#ffffff'],[.51,'#f1ffff'],[.87,'#80e4ff'],[1,'#63beff']], true)
    ];
  }

  function nucleus(count, protons) {
    // Упаковываем ровно A частиц в плотное ядро с небольшим разбросом.
    let seed = count * 137 + protons;
    const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
    const lattice = [];
    for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) for (let z = -6; z <= 6; z++) {
      if ((x + y + z) % 2) continue;
      const jitter = () => (rand() - .5) * .17;
      lattice.push({x:x+jitter(), y:y+jitter(), z:z+jitter(), distance:x*x+y*y+z*z+rand()});
    }
    const points = lattice.sort((a,b) => a.distance - b.distance).slice(0, count);
    for (const axis of ['x', 'y', 'z']) {
      const center = points.reduce((s,p) => s + p[axis], 0) / count;
      for (const p of points) p[axis] -= center;
    }
    const reach = max(...points.map(p => hypot(p.x, p.y, p.z)));
    const factor = (.19 + min(.09, .022 * Math.cbrt(count))) / (reach + .84);
    points.forEach((p,i) => {
      p.x *= factor; p.y *= factor; p.z *= factor;
      p.radius = .84 * factor;
      p.kind = Number(rand() < protons / (count - i));
      protons -= p.kind;
    });
    return points;
  }

  // Ортонормированный базис каждой круговой орбиты, до поворота камеры.
  function shell(n, i, shells) {
    const r = shells.length === 1 ? 1 : .445 + .555 * i / (shells.length - 1);
    const tilt = [.94, -.73, .85, -.95, .76, -.86, .65][i];
    const a = [-.38, 1.12, .48, -.82, 1.81, .12, -.46][i];
    return {
      n, r,
      u:{x:r*cos(a), y:r*sin(a), z:0},
      v:{x:-r*sin(a)*cos(tilt), y:r*cos(a)*cos(tilt), z:r*sin(tilt)},
      speed:(.78 - .06 * i) * (i % 2 ? -1 : 1),
      offset:.55 + i * 1.84
    };
  }

  window.createAtom = function createAtom(canvas, card) {
    const ctx = canvas.getContext('2d');
    const core = nucleus(window.atomMassNumber(card), card.atomicNumber);
    const levels = card.shells.map(shell);
    const sprites = artwork();
    const points = new Map();
    const events = new AbortController();
    const listen = (event, fn, opts) => canvas.addEventListener(event, fn, {...opts, signal:events.signal});
    let yaw = 0, pitch = 0, zoom = 1, elapsed = 0, last = 0;
    let width = 0, height = 0, ratio = 1, frame = 0, dead = false;
    let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const previous = {
      cursor:canvas.style.cursor, touchAction:canvas.style.touchAction,
      tab:canvas.getAttribute('tabindex'), label:canvas.getAttribute('aria-label')
    };
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Модель атома ' + card.symbol + '. Стрелки вращают, плюс и минус меняют масштаб, ноль сбрасывает вид.');

    function render() {
      if (!width || !height || dead) return;
      const scale = min(width, height) * .449 * zoom;
      const yawAngle = yaw + .135 * sin(elapsed * .28);
      const cy = cos(yawAngle), sy = sin(yawAngle), cp = cos(pitch), sp = sin(pitch);
      function rotate(p) {
        const z = cy * p.z - sy * p.x;
        return {x:cy * p.x + sy * p.z, y:cp * p.y - sp * z, z:sp * p.y + cp * z};
      }
      function project(x, y, z) {
        const k = scale / (1 - z * .185);
        return {x:x*k, y:y*k, z, k};
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width * .5, height * .5);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * .72);
      glow.addColorStop(0, 'rgba(255,124,80,.22)');
      glow.addColorStop(.5, 'rgba(203,112,83,.06)');
      glow.addColorStop(1, 'rgba(145,164,203,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

      const electrons = [];
      const orbits = levels.map(level => {
        const u = rotate(level.u), v = rotate(level.v);
        const sample = t => {
          const c = cos(t), s = sin(t);
          return project(u.x*c + v.x*s, u.y*c + v.y*s, u.z*c + v.z*s);
        };
        for (let j = 0; j < level.n; j++) {
          const t = level.offset + elapsed * level.speed + TAU * j / level.n;
          const p = sample(t);
          p.t = t;
          p.trail = min(.52, 3.8 / level.n) * Math.sign(level.speed);
          p.sample = sample;
          p.radius = clamp(.043 - .004 * levels.length, .017, .032) + .003 * level.r;
          electrons.push(p);
        }
        return {sample, start:Math.atan2(-u.z, v.z)};
      });
      electrons.sort((a,b) => a.z-b.z);
      function drawSphere(p, kind, opacity) {
        const sprite = sprites[kind], r = sprite.scale * p.radius * p.k;
        ctx.globalAlpha = opacity;
        ctx.drawImage(sprite.sheet, p.x-r, p.y-r, 2*r, 2*r);
        ctx.globalAlpha = 1;
      }
      function drawOrbits(front) {
        ctx.strokeStyle = front ? 'rgba(161,211,243,.54)' : 'rgba(152,193,228,.29)';
        ctx.lineWidth = (front ? 1.1 : .88) * Math.sqrt(zoom);
        for (const {sample, start} of orbits) {
          const from = start + (front ? 0 : PI);
          ctx.beginPath();
          for (let i=0; i<=80; i++) {
            const p = sample(from + i * PI / 80);
            ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
        for (const p of electrons) {
          if ((p.z >= 0) !== front) continue;
          const tail = p.sample(p.t-p.trail);
          const trace = ctx.createLinearGradient(p.x, p.y, tail.x, tail.y);
          trace.addColorStop(0, front ? '#88dcffde' : '#72c1ffa0');
          trace.addColorStop(1, '#79bdff00');
          ctx.strokeStyle = trace;
          ctx.lineWidth = max(.9, p.radius * p.k * .59);
          ctx.beginPath();
          for (let i=0; i<=8; i++) {
            const q = p.sample(p.t-p.trail*i/8);
            ctx.lineTo(q.x, q.y);
          }
          ctx.stroke();
          drawSphere(p, 2, clamp(.88 + p.z * .43, .52, 1));
        }
      }
      drawOrbits(false);
      const ca = cos(elapsed * .16 + .28), sa = sin(elapsed * .16 + .28);
      const particles = core.map(p => {
        const q = rotate({x:p.x*ca - p.z*sa, y:p.y, z:p.z*ca + p.x*sa});
        return {...project(q.x,q.y,q.z), kind:p.kind, radius:p.radius};
      });
      particles.sort((a,b) => a.z-b.z);
      for (const p of particles) drawSphere(p, p.kind, clamp(1+p.z*1.1, .7, 1));
      drawOrbits(true);
    }

    function schedule() {
      if (frame || dead || !width || !height) return;
      frame = requestAnimationFrame(now => {
        frame = 0;
        if (playing && last) elapsed += min(.05, (now-last) / 1000);
        last = now;
        render();
        if (playing) schedule();
      });
    }
    function fit() {
      if (dead) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      ratio = min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.imageSmoothingQuality = 'medium';
      schedule();
    }
    function reset() {
      yaw = pitch = elapsed = last = 0;
      zoom = 1;
      schedule();
    }
    function zoomBy(factor) {
      zoom = clamp(zoom * factor, .52, 3.9);
      schedule();
    }
    function span() {
      const [a,b] = points.values();
      return max(8,hypot(a.x-b.x,a.y-b.y));
    }
    listen('pointerdown', e => {
      if (e.button !== 0 || points.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, {x:e.clientX, y:e.clientY});
      canvas.style.cursor = 'grabbing';
    });
    listen('pointermove', e => {
      const p = points.get(e.pointerId);
      if (!p) return;
      const distance = points.size === 2 ? span() : 0;
      if (!distance) {
        const rate = PI / max(100,min(width,height)*.8);
        yaw += (e.clientX-p.x) * rate;
        pitch -= (e.clientY-p.y) * rate;
      }
      p.x = e.clientX; p.y = e.clientY;
      if (distance) zoomBy(span()/distance);
      schedule();
    });
    function release(e) {
      points.delete(e.pointerId);
      if (!points.size) canvas.style.cursor = 'grab';
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) listen(type, release);
    listen('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      zoomBy(Math.exp(clamp(-delta * .0016, -.28, .28)));
    }, {passive:false});
    listen('dblclick', reset);
    listen('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case 'ArrowLeft': yaw -= .16; break;
        case 'ArrowRight': yaw += .16; break;
        case 'ArrowUp': pitch += .16; break;
        case 'ArrowDown': pitch -= .16; break;
        case '0': case 'Home': reset(); break;
        case '=': case '+': zoomBy(1.13); break;
        case '-': zoomBy(1/1.13); break;
        default: return;
      }
      e.preventDefault();
      e.stopPropagation();
      schedule();
    });
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    fit();
    return {
      reset, zoomBy,
      get playing() { return playing; },
      toggle() {
        playing = !playing;
        last = 0;
        schedule();
        return playing;
      },
      destroy() {
        dead = true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        events.abort();
        for (const id of points.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        points.clear();
        canvas.style.cursor = previous.cursor;
        canvas.style.touchAction = previous.touchAction;
        for (const [name,val] of [['tabindex',previous.tab],['aria-label',previous.label]]) {
          if (val == null) canvas.removeAttribute(name);
          else canvas.setAttribute(name,val);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
  };
})();
