(() => {
  const TAU = Math.PI * 2;

  function progress(time, duration, delay) {
    if (duration <= 0) return -1;
    const t = time - delay;
    if (t < 0) return -1;
    return (t % duration) / duration;
  }

  function pulse(t) {
    return 0.5 - 0.5 * Math.cos(TAU * t);
  }

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function noise(input) {
    const v = Math.sin(input) * 43758.547;
    return v - Math.floor(v);
  }

  function createRng() {
    let seed = 1337;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }

  function count(base, densityPct) {
    return Math.max(1, Math.round(base * (Number(densityPct || 100) / 100)));
  }

  function hexAlpha(hex, a) {
    const c = hex.replace('#', '');
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
  }

  function halo(ctx, x, y, r, hex, a) {
    if (r <= 0 || a <= 0) return;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, hexAlpha(hex, a * 0.55));
    grad.addColorStop(1, hexAlpha(hex, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function createSnowScene(density) {
    const rand = createRng();
    const flakes = Array.from({ length: count(44, density) }, () => {
      const depth = rand();
      const layer = depth < 0.6 ? 0 : depth < 0.88 ? 1 : 2;
      const duration = layer === 0 ? 18 + rand() * 6 : layer === 1 ? 12 + rand() * 4 : 8 + rand() * 3;
      const swayDuration = 3 + rand() * 3;
      const glintDuration = 7 + rand() * 6;
      return {
        x: rand(),
        size: layer === 0 ? 1.4 + rand() * 0.8 : layer === 1 ? 2.2 + rand() : 3.4 + rand() * 1.4,
        duration,
        delay: -rand() * duration,
        sway: layer === 0 ? 6 : layer === 1 ? 12 : 20,
        swayDuration,
        swayDelay: -rand() * swayDuration,
        opacity: layer === 0 ? 0.35 + rand() * 0.15 : layer === 1 ? 0.6 + rand() * 0.2 : 0.85,
        crystal: layer === 2 && rand() < 0.45,
        spin: (rand() * 2 - 1) * 24,
        glints: rand() < 0.25,
        glintDuration,
        glintDelay: -rand() * glintDuration,
      };
    });

    return (ctx, time, w, h) => {
      const frost = ctx.createLinearGradient(0, 0, 0, 74);
      frost.addColorStop(0, 'rgba(159, 221, 240, 0.14)');
      frost.addColorStop(1, 'rgba(159, 221, 240, 0)');
      ctx.fillStyle = frost;
      ctx.fillRect(0, 0, w, 74);

      const fall = h + 20;
      for (const p of flakes) {
        const t = progress(time, p.duration, p.delay);
        const s = progress(time, p.swayDuration, p.swayDelay);
        if (t < 0 || s < 0) continue;
        const x = p.x * w + Math.sin(TAU * s) * p.sway;
        const y = -10 + fall * t;
        const r = p.size / 2;
        const opacity = p.opacity * (t > 0.9 ? (1 - t) / 0.1 : 1);

        let glint = 0;
        if (p.glints) {
          const g = progress(time, p.glintDuration, p.glintDelay);
          if (g >= 0 && g < 0.1) glint = pulse(g / 0.1);
        }
        if (glint > 0) halo(ctx, x, y, r * 4.5, '#F2C46D', opacity * glint);
        const color = glint > 0.35 ? '#F2C46D' : '#EAF6FF';

        if (p.crystal) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((p.spin * time * Math.PI) / 180);
          ctx.strokeStyle = hexAlpha(color, opacity);
          ctx.lineWidth = 1;
          ctx.lineCap = 'round';
          const cr = r * 2.4;
          const twig = cr * 0.38;
          for (let arm = 0; arm < 6; arm++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -cr);
            const at = -cr * 0.58;
            ctx.moveTo(0, at);
            ctx.lineTo(-twig * 0.7, at - twig * 0.7);
            ctx.moveTo(0, at);
            ctx.lineTo(twig * 0.7, at - twig * 0.7);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
          ctx.restore();
        } else {
          if (p.size > 3) halo(ctx, x, y, r * 1.8, color, opacity * 0.5);
          ctx.fillStyle = hexAlpha(color, opacity);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TAU);
          ctx.fill();
        }
      }
    };
  }

  function createStormScene(density) {
    const rand = createRng();
    const SLANT = 0.16;
    const STRIKE_SECONDS = 0.55;
    const STRIKE_EVERY = 11;
    const STRIKE_SWAY = 4;

    const drops = Array.from({ length: count(70, density) }, () => {
      const near = rand();
      return {
        x: rand(),
        phase: rand(),
        speed: 0.55 + near * 0.6,
        length: 10 + near * 18,
        opacity: 0.1 + near * 0.22,
      };
    });
    const rings = Array.from({ length: count(9, density) }, () => ({
      x: rand(),
      y: 0.8 + rand() * 0.18,
      size: 22 + rand() * 26,
      duration: 2.2 + rand() * 2.4,
      delay: -rand() * 4,
    }));

    let boltNum = -1;
    let boltPts = [];
    let forkPts = [];

    function strikeTime(num) {
      return num * STRIKE_EVERY + STRIKE_SWAY * noise(num * 12.9898);
    }

    function flash(since) {
      if (since < 0 || since >= STRIKE_SECONDS) return 0;
      if (since < 0.07) return 1 - (since / 0.07) * 0.4;
      if (since < 0.16) return 0.6 * (1 - (since - 0.07) / 0.09);
      if (since < 0.24) return ((since - 0.16) / 0.08) * 0.55;
      return 0.55 * (1 - (since - 0.24) / (STRIKE_SECONDS - 0.24));
    }

    function buildBolt(num, w, h) {
      boltNum = num;
      boltPts = [];
      forkPts = [];
      let x = w * (0.18 + noise(num * 3.1) * 0.64);
      let y = 0;
      const step = (h * 0.62) / 9;
      boltPts.push([x, y]);
      for (let i = 1; i <= 9; i++) {
        x += (noise(num * 7.3 + i) - 0.5) * w * 0.14;
        y += step;
        boltPts.push([x, y]);
        if (i === 3 || i === 6) {
          const side = noise(num + i * 5.7) < 0.5 ? -1 : 1;
          let fx = x;
          let fy = y;
          const branch = [[fx, fy]];
          for (let j = 1; j <= 4; j++) {
            fx += side * (0.02 + noise(num * 2.3 + i * j) * 0.05) * w;
            fy += step * 0.55;
            branch.push([fx, fy]);
          }
          forkPts.push(branch);
        }
      }
    }

    return (ctx, time, w, h) => {
      let strike = Math.floor(time / STRIKE_EVERY) + 1;
      while (strike >= 0 && strikeTime(strike) > time) strike--;
      const light = strike < 0 ? 0 : flash(time - strikeTime(strike));

      if (light > 0) {
        ctx.fillStyle = hexAlpha('#C7CCFF', light * 0.16);
        ctx.fillRect(0, 0, w, h);
        if (strike !== boltNum) buildBolt(strike, w, h);

        const drawPath = (pts, color, width) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          ctx.stroke();
        };
        drawPath(boltPts, hexAlpha('#8B7CFF', light * 0.3), 7);
        drawPath(boltPts, hexAlpha('#F2F0FF', light), 1.8);
        forkPts.forEach((b) => drawPath(b, hexAlpha('#D9D4FF', light * 0.7), 1));
      }

      const fall = h * 1.2;
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (const p of drops) {
        let t = p.phase + time * p.speed;
        t -= Math.floor(t);
        const y = t * fall - h * 0.1;
        const x = p.x * w * 1.2 - y * SLANT;
        ctx.strokeStyle = hexAlpha('#AEB8E8', Math.min(1, p.opacity + light * 0.5));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.length * SLANT, y + p.length);
        ctx.stroke();
      }

      for (const r of rings) {
        const t = progress(time, r.duration, r.delay);
        if (t < 0) continue;
        const rad = r.size * t;
        ctx.strokeStyle = hexAlpha('#AEB8E8', (1 - t) * 0.38);
        ctx.beginPath();
        ctx.ellipse(r.x * w, r.y * h, rad, rad * 0.32, 0, 0, TAU);
        ctx.stroke();
      }
    };
  }

  function createSparksScene(density) {
    const rand = createRng();
    const sparks = Array.from({ length: count(18, density) }, () => {
      const duration = 6 + rand() * 5;
      return {
        x: rand(),
        size: 2 + rand() * 2.5,
        duration,
        delay: -rand() * duration,
        dx: rand() * 60 - 30,
        color: rand() > 0.5 ? '#FF5A3C' : '#E5242E',
      };
    });
    return (ctx, time, w, h) => {
      const breathe = 0.35 + 0.35 * pulse(progress(time, 5, 0));
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.98, 0, w * 0.5, h * 0.98, Math.max(w, h) * 0.55);
      grad.addColorStop(0, hexAlpha('#E5242E', breathe * 0.4));
      grad.addColorStop(1, hexAlpha('#E5242E', 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, h * 0.45, w, h * 0.55);

      for (const p of sparks) {
        const t = progress(time, p.duration, p.delay);
        if (t < 0) continue;
        const opacity = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
        const scale = 1 - 0.7 * t;
        const x = p.x * w + p.dx * t;
        const y = h + 10 - h * 0.85 * t;
        const r = (p.size / 2) * scale;
        halo(ctx, x, y, r + 4 * scale, '#E5242E', opacity * 0.8);
        ctx.fillStyle = hexAlpha(p.color, opacity);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    };
  }

  function createStarsScene(density) {
    const rand = createRng();
    const stars = Array.from({ length: count(28, density) }, () => ({
      x: rand(),
      y: rand() * 0.75,
      size: 1 + rand() * 1.8,
      duration: 2 + rand() * 4,
      delay: -rand() * 6,
    }));
    return (ctx, time, w, h) => {
      for (const p of stars) {
        const t = progress(time, p.duration, p.delay);
        if (t < 0) continue;
        const f = pulse(t);
        const opacity = 0.15 + 0.85 * f;
        const scale = 0.6 + 0.4 * f;
        const x = p.x * w;
        const y = p.y * h;
        const r = (p.size / 2) * scale;
        halo(ctx, x, y, r + 3 * scale, '#78AAFF', opacity * 0.7);
        ctx.fillStyle = hexAlpha('#CFE0FF', opacity);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      for (let i = 0; i < 2; i++) {
        const t = progress(time, 8 + i * 3, 1 + i * 4);
        if (t < 0 || t > 0.12) continue;
        const opacity = t < 0.02 ? t / 0.02 : 1 - (t - 0.02) / 0.1;
        const move = t / 0.12;
        const x = (0.7 + i * 0.22) * w + 45 - 260 * move;
        const y = (0.06 + i * 0.14) * h + 180 * move;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((-35 * Math.PI) / 180);
        const g = ctx.createLinearGradient(-45, 0, 45, 0);
        g.addColorStop(0, hexAlpha('#CFE0FF', opacity));
        g.addColorStop(1, hexAlpha('#4C8DFF', 0));
        ctx.fillStyle = g;
        ctx.fillRect(-45, -1, 90, 1.5);
        ctx.restore();
      }
    };
  }

  function createFirefliesScene(density) {
    const rand = createRng();
    const flies = Array.from({ length: count(12, density) }, () => {
      const a = rand() * 60 - 30;
      const b = rand() * 60 - 30;
      const c = rand() * 60 - 30;
      const d = rand() * 60 - 30;
      return {
        x: 0.05 + rand() * 0.9,
        y: 0.15 + rand() * 0.8,
        xs: [0, a, c, b, 0],
        ys: [0, b, d, a, 0],
        duration: 8 + rand() * 6,
        delay: -rand() * 10,
        glowDuration: 2.5 + rand() * 3,
        glowDelay: -rand() * 4,
      };
    });
    return (ctx, time, w, h) => {
      for (const p of flies) {
        const t = progress(time, p.duration, p.delay);
        const g = progress(time, p.glowDuration, p.glowDelay);
        if (t < 0 || g < 0) continue;
        const seg = Math.min(3, Math.floor(t * 4));
        const local = ease(t * 4 - seg);
        const dx = p.xs[seg] + (p.xs[seg + 1] - p.xs[seg]) * local;
        const dy = p.ys[seg] + (p.ys[seg + 1] - p.ys[seg]) * local;
        const opacity = 0.1 + 0.85 * pulse(g);
        const x = p.x * w + dx;
        const y = p.y * h + dy;
        halo(ctx, x, y, 9, '#3EE0A0', opacity * 0.55);
        ctx.fillStyle = hexAlpha('#7AF5C4', opacity);
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, TAU);
        ctx.fill();
      }
    };
  }

  function createPetalsScene(density) {
    const rand = createRng();
    const petals = Array.from({ length: count(16, density) }, () => {
      const duration = 9 + rand() * 6;
      return {
        x: -0.05 + rand() * 1.05,
        size: 8 + rand() * 6,
        duration,
        delay: -rand() * duration,
        opacity: 0.55 + rand() * 0.4,
        swayDuration: 3 + rand() * 2,
        swayDelay: -rand() * 3,
      };
    });
    return (ctx, time, w, h) => {
      const fall = h + 40;
      for (const p of petals) {
        const t = progress(time, p.duration, p.delay);
        const s = progress(time, p.swayDuration, p.swayDelay);
        if (t < 0 || s < 0) continue;
        const f = pulse(s);
        const x = p.x * w + (-18 + 36 * f);
        const y = -40 + fall * t;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((-30 + 80 * f) * Math.PI) / 180);
        const g = ctx.createLinearGradient(-p.size / 2, 0, p.size / 2, p.size * 0.75);
        g.addColorStop(0, hexAlpha('#FFD0E6', p.opacity));
        g.addColorStop(1, hexAlpha('#F28AC0', p.opacity));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.5, p.size * 0.34, 0.3, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    };
  }

  function createSquaresScene(density) {
    const rand = createRng();
    const squares = Array.from({ length: count(10, density) }, () => {
      const duration = 10 + rand() * 6;
      return {
        x: rand() * 0.95,
        size: 6 + rand() * 7,
        duration,
        delay: -rand() * duration,
        filled: rand() > 0.7,
      };
    });
    return (ctx, time, w, h) => {
      const scanY = -10 + (h + 20) * progress(time, 5, 0);
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(166,255,59,0)');
      g.addColorStop(0.5, 'rgba(166,255,59,0.45)');
      g.addColorStop(1, 'rgba(166,255,59,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, scanY, w, 1.5);

      for (const p of squares) {
        const t = progress(time, p.duration, p.delay);
        if (t < 0) continue;
        const opacity = 0.7 * (t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1);
        const cx = p.x * w + p.size / 2;
        const cy = h + 20 - p.size / 2 - (h + 40) * t;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI * t);
        const half = p.size / 2;
        if (p.filled) {
          ctx.fillStyle = hexAlpha('#A6FF3B', opacity * 0.5);
          ctx.fillRect(-half, -half, p.size, p.size);
        }
        ctx.strokeStyle = hexAlpha('#A6FF3B', opacity);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-half, -half, p.size, p.size);
        ctx.restore();
      }
    };
  }

  function createVinylScene(density) {
    const rand = createRng();
    const dust = Array.from({ length: count(16, density) }, () => ({
      x: rand(),
      y: rand(),
      size: 1 + rand() * 1.6,
      duration: 9 + rand() * 12,
      delay: -rand() * 20,
    }));
    let lastTime = -1;
    let speed = 0;
    let angle = 0;
    let arm = 50;

    return (ctx, time, w, h) => {
      const dt = lastTime < 0 ? 0 : Math.min(0.25, Math.max(0, time - lastTime));
      lastTime = time;
      const scPlaying = !!document.querySelector('.playControl.playing');
      const wavePlaying = !!window.__ARSOUND_WAVE_PLAYING__;
      const playing = scPlaying || wavePlaying;
      const step = (100 / 1.5) * dt;
      speed = playing ? Math.min(100, speed + step) : Math.max(0, speed - step);
      angle = (angle + speed * dt) % 360;
      const targetArm = playing ? 25 : 50;
      const armStep = (25 / 1.5) * dt;
      arm = arm < targetArm ? Math.min(targetArm, arm + armStep) : Math.max(targetArm, arm - armStep);

      const radius = Math.min(w, h) * 0.44;
      const cx = w * 0.9;
      const cy = h * 0.84;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.strokeStyle = 'rgba(255, 217, 160, 0.09)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * (0.4 + (0.58 * i) / 8), 0, TAU);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 217, 160, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(232, 163, 61, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.26, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx + radius * 0.72, cy - radius * 0.65);
      ctx.rotate((arm * Math.PI) / 180);
      ctx.strokeStyle = 'rgba(255, 217, 160, 0.35)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, radius * 0.75);
      ctx.stroke();
      ctx.restore();

      for (const p of dust) {
        const t = progress(time, p.duration, p.delay);
        if (t < 0) continue;
        const opacity = 0.22 * Math.sin(Math.PI * t);
        ctx.fillStyle = hexAlpha('#FFD9A0', opacity);
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.size, 0, TAU);
        ctx.fill();
      }
    };
  }

  const SCENE_FACTORIES = {
    winter: createSnowScene,
    storm: createStormScene,
    scarlet: createSparksScene,
    cobalt: createStarsScene,
    mint: createFirefliesScene,
    sakura: createPetalsScene,
    lime: createSquaresScene,
    vinyl: createVinylScene,
  };

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let activeKey = null;
  let drawScene = null;
  let startTime = performance.now();

  function stopEffect() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (canvas) {
      canvas.remove();
      canvas = null;
      ctx = null;
    }
    activeKey = null;
    drawScene = null;
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(now) {
    if (!canvas || !drawScene) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    drawScene(ctx, (now - startTime) / 1000, w, h);
    rafId = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);

  window.__ARSOUND_APPLY_EFFECT__ = function (settings) {
    const enabled = settings?.themeEffectEnabled !== false;
    const theme = settings?.theme;
    const density = Number(settings?.themeEffectDensity || 100);
    const factory = enabled ? SCENE_FACTORIES[theme] : null;

    if (!factory) {
      stopEffect();
      return;
    }
    const key = `${theme}:${density}`;
    if (activeKey === key && canvas) return;

    stopEffect();
    activeKey = key;
    drawScene = factory(density);

    canvas = document.createElement('canvas');
    canvas.id = 'arsound-effect-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2;';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    startTime = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  // Directional SVG Motion Blur on scroll (web equivalent of Android RenderEffect MotionBlur.java)
  let mbCfg = { enabled: false, scroll: true, amount: 45, stretch: 200 };
  let mbVelocity = 0;
  let mbLastScrollY = window.scrollY;
  let mbRaf = null;
  let mbNode = null;

  function ensureMotionBlurSvg() {
    if (mbNode) return mbNode;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'arsound-mb-svg';
    svg.setAttribute('style', 'position:fixed;width:0;height:0;pointer-events:none;');
    svg.innerHTML = '<defs><filter id="arsound-motion-blur"><feGaussianBlur id="arsound-mb-node" in="SourceGraphic" stdDeviation="0 0"/></filter></defs>';
    document.body.appendChild(svg);
    mbNode = svg.querySelector('#arsound-mb-node');
    return mbNode;
  }

  function tickMotionBlur() {
    mbVelocity *= 0.82;
    const target = document.getElementById('content') || document.querySelector('.arsound-settings-body');
    if (mbVelocity < 0.35 || !mbCfg.enabled || !mbCfg.scroll) {
      mbVelocity = 0;
      if (mbNode) mbNode.setAttribute('stdDeviation', '0 0');
      if (target && target.style.filter === 'url("#arsound-motion-blur")') {
        target.style.filter = '';
      }
      mbRaf = null;
      return;
    }
    const node = ensureMotionBlurSvg();
    const maxBlur = (mbCfg.amount / 100) * 14;
    const blurY = Math.min(maxBlur, (mbVelocity / 45) * maxBlur);
    const stretch = Math.max(1, (mbCfg.stretch || 200) / 100);
    const blurX = blurY / stretch;
    node.setAttribute('stdDeviation', `${blurX.toFixed(2)} ${blurY.toFixed(2)}`);
    if (target) target.style.filter = 'url(#arsound-motion-blur)';
    mbRaf = requestAnimationFrame(tickMotionBlur);
  }

  function bumpVelocity(deltaY) {
    if (!mbCfg.enabled || !mbCfg.scroll) return;
    mbVelocity = Math.min(120, mbVelocity + Math.abs(deltaY) * 0.45);
    if (!mbRaf) mbRaf = requestAnimationFrame(tickMotionBlur);
  }

  window.addEventListener('scroll', () => {
    const cur = window.scrollY;
    bumpVelocity(cur - mbLastScrollY);
    mbLastScrollY = cur;
  }, { passive: true });

  window.addEventListener('wheel', (e) => bumpVelocity(e.deltaY * 0.35), { passive: true });

  window.__ARSOUND_APPLY_MOTION_BLUR__ = function (settings) {
    mbCfg = {
      enabled: !!settings?.motionBlur,
      scroll: settings?.motionBlurScroll !== false,
      amount: Number(settings?.motionBlurAmount ?? 45),
      stretch: Number(settings?.motionBlurStretch ?? 200),
    };
    if (!mbCfg.enabled && mbRaf) {
      mbVelocity = 0;
      tickMotionBlur();
    }
  };
})();
