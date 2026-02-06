/* June’s Bunny — Candy Celestial Runner
   Vanilla JS + HTML Canvas. Mobile-first. Single control: Jump.
   Art: generated in-code (Canvas paths/gradients) — Candy-Celestial Marshmallow World.
*/

(() => {
  'use strict';

  // ───────────────────────────────────────────────────────────────
  // TUNABLE CONSTANTS
  // ───────────────────────────────────────────────────────────────
  const GRAVITY = 1600;           // px/s^2
  const JUMP_SHORT = 520;         // px/s
  const JUMP_LONG  = 760;         // px/s
  const MAX_HOLD   = 0.200;       // seconds
  const COYOTE_TIME = 0.080;      // seconds
  const BASE_SPEED = 120;         // px/s
  const SPEED_LEVEL_MULT = 1.10;  // +10% per level

  const CAMERA_LERP = 0.12;       // smoothing
  const GROUND_VOID_Y = 240;      // extra below screen before reset
  const STAR_POWER_DURATION = 6.0;

  const OUTLINE = '#7A1B5E';      // deep berry/magenta (not black)
  const DEEP_PURPLE = '#3D1A5C';

  const DEBUG_KEY = 'KeyD';

  // Physics feel
  const FLOOR_BOUNCE_VY = 90;     // tiny comedic bounce
  const PLATFORM_SQUASH_SPEED = 14;

  // Slime reset animation
  const RESET_SHAKE_TIME = 0.20;
  const RESET_SHAKE_MAG  = 10;

  // Particle budgets
  const MAX_PARTICLES = 220;

  // ───────────────────────────────────────────────────────────────
  // CANVAS + RESIZE
  // ───────────────────────────────────────────────────────────────
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  let DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  let W = 0, H = 0;

  function resize() {
    DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    W = Math.floor(window.innerWidth);
    H = Math.floor(window.innerHeight);
    canvas.width  = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize, { passive: true });
  resize();

  // Prevent iOS rubber-band scroll
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // ───────────────────────────────────────────────────────────────
  // HELPERS
  // ───────────────────────────────────────────────────────────────
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp  = (a, b, t) => a + (b - a) * t;
  const rand  = (a, b) => a + Math.random() * (b - a);

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function ellipsePath(ctx, cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.closePath();
  }

  function drawShine(ctx, x, y, w, h, rot=0) {
    ctx.save();
    ctx.translate(x + w*0.5, y + h*0.5);
    ctx.rotate(rot);
    ctx.translate(-w*0.5, -h*0.5);
    ctx.beginPath();
    ctx.moveTo(w*0.18, h*0.55);
    ctx.quadraticCurveTo(w*0.14, h*0.20, w*0.48, h*0.16);
    ctx.quadraticCurveTo(w*0.86, h*0.18, w*0.82, h*0.55);
    ctx.quadraticCurveTo(w*0.74, h*0.80, w*0.46, h*0.78);
    ctx.quadraticCurveTo(w*0.22, h*0.76, w*0.18, h*0.55);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();
    ctx.restore();
  }

  function drawSparkle(ctx, x, y, s, alpha=1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }

  // A gentle, candy-ish gradient fill helper
  function candyGradient(x, y, w, h, c1, c2) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    return g;
  }

  // ───────────────────────────────────────────────────────────────
  // LEVEL DATA (platforms/stars/obstacles/enemies/finishX)
  // Platforms are a single elevated line of marshmallow segments (not stacked).
  // Units: pixels in world space.
  // ───────────────────────────────────────────────────────────────
  const LEVELS = [
    {
      name: 'Training',
      finishX: 2900,
      platforms: buildPlatforms([
        // [x, w, y]
        [0,   520, 350],
        [620, 460, 350],
        [1180, 520, 350],
        [1780, 480, 350],
        [2360, 520, 350],
      ]),
      stars: [
        { x: 740,  y: 270 },
        { x: 1280, y: 260 },
        { x: 2100, y: 265 },
        { x: 2520, y: 260 },
      ],
      geysers: [],
      enemies: [],
    },
    {
      name: 'Timing',
      finishX: 3600,
      platforms: buildPlatforms([
        [0,   520, 360],
        [650, 420, 340],
        [1180, 380, 360],
        [1660, 420, 320],
        [2220, 390, 350],
        [2700, 420, 330],
        [3220, 520, 360],
      ]),
      stars: [
        { x: 760,  y: 250 },
        { x: 1210, y: 245 },
        { x: 1740, y: 220 },
        { x: 2320, y: 240 },
        { x: 2800, y: 220 },
        { x: 3320, y: 250 },
      ],
      geysers: [
        // blue sour slime sprays up from below (timed)
        { x: 1470, y: 420, period: 2.0, on: 0.45, phase: 0.1 },
        { x: 2600, y: 420, period: 2.0, on: 0.45, phase: 1.1 },
      ],
      enemies: [],
    },
    {
      name: 'Enemies',
      finishX: 4200,
      platforms: buildPlatforms([
        [0,   520, 360],
        [640, 420, 340],
        [1160, 420, 360],
        [1680, 360, 330],
        [2140, 420, 350],
        [2660, 360, 320],
        [3120, 420, 350],
        [3640, 520, 360],
      ]),
      stars: [
        // placed so you can reasonably hit 3 before first enemy
        { x: 700,  y: 250 },
        { x: 1240, y: 245 },
        { x: 1760, y: 220 },
        { x: 2300, y: 240 },
        { x: 3220, y: 220 },
        { x: 3700, y: 250 },
      ],
      geysers: [],
      enemies: [
        { x: 2480, y: 0, type: 'tube', cooldown: 1.35, phase: 0.4, alive: true },
        { x: 3380, y: 0, type: 'tube', cooldown: 1.20, phase: 0.2, alive: true },
      ],
    }
  ];

  function buildPlatforms(raw) {
    // also compute bounds + helper Y
    return raw.map(([x, w, y]) => ({
      x, y, w, h: 64,
      squash: 0, // visual squash amount 0..1
      bounce: 0, // bounce timer
    }));
  }

  // ───────────────────────────────────────────────────────────────
  // GAME STATE
  // ───────────────────────────────────────────────────────────────
  const overlay = document.getElementById('overlay');
  const hudLeft = document.getElementById('hudLeft');
  const hudRight = document.getElementById('hudRight');
  const hint = document.getElementById('hint');

  let levelIndex = 0;
  let level = null;

  const player = {
    x: 60,
    y: 0,
    vx: 0,
    vy: 0,
    w: 46,
    h: 58,
    onGround: false,
    coyote: 0,
    hold: 0,
    holding: false,
    faceDir: 1,
    squash: 0,
    stretch: 0,
    earWobble: 0,
    glow: 0,
  };

  const camera = {
    x: 0,
    y: 0,
    shakeT: 0,
    shakeMag: 0,
  };

  let starCount = 0; // 0..3 displayed
  let starPower = false;
  let starPowerT = 0;
  let collected = new Set(); // per level star ids

  let debug = false;
  let finished = false;
  let confettiT = 0;

  const particles = [];
  const blobs = []; // green enemy slime blobs

  // Background procedural layers
  const bg = {
    farStars: [],
    midClouds: [],
    nearDust: []
  };

  function initBackground() {
    bg.farStars.length = 0;
    bg.midClouds.length = 0;
    bg.nearDust.length = 0;

    // Stars: small dots + some sparkles
    for (let i = 0; i < 220; i++) {
      bg.farStars.push({
        x: Math.random() * 6000,
        y: Math.random() * 420,
        r: rand(0.8, 2.2),
        a: rand(0.25, 0.9),
        tw: rand(0.2, 1.0),
      });
    }

    // Clouds: pastel puffs
    for (let i = 0; i < 24; i++) {
      bg.midClouds.push({
        x: Math.random() * 6000,
        y: rand(40, 260),
        s: rand(0.7, 1.5),
        hue: rand(250, 320),
        a: rand(0.10, 0.22)
      });
    }

    // Near floating particles
    for (let i = 0; i < 70; i++) {
      bg.nearDust.push({
        x: Math.random() * 6000,
        y: Math.random() * 420,
        r: rand(1.2, 3.5),
        a: rand(0.05, 0.18),
        vx: rand(-6, -18),
      });
    }
  }
  initBackground();

  // ───────────────────────────────────────────────────────────────
  // INPUT (single control: jump; variable height via hold up to 200ms)
  // ───────────────────────────────────────────────────────────────
  let pointerDown = false;
  let pointerDownAt = 0;

  function requestJumpStart() {
    pointerDown = true;
    pointerDownAt = performance.now();
    player.holding = true;
    player.hold = 0;
    // attempt immediate jump
    tryJump();
    // fade hint
    hint.classList.add('hidden');
  }

  function requestJumpEnd() {
    pointerDown = false;
    player.holding = false;
  }

  window.addEventListener('pointerdown', (e) => {
    // iOS Safari: ensure canvas gets focus-ish
    e.preventDefault();
    requestJumpStart();
  }, { passive: false });

  window.addEventListener('pointerup', (e) => {
    e.preventDefault();
    requestJumpEnd();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!pointerDown) requestJumpStart();
    }
    if (e.code === DEBUG_KEY) {
      debug = !debug;
    }
  }, { passive: false });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      requestJumpEnd();
    }
  }, { passive: false });

  // ───────────────────────────────────────────────────────────────
  // LEVEL INIT / RESET
  // ───────────────────────────────────────────────────────────────
  function loadLevel(i) {
    levelIndex = clamp(i, 0, LEVELS.length - 1);
    level = JSON.parse(JSON.stringify(LEVELS[levelIndex])); // deep-ish clone for alive flags
    collected = new Set();
    blobs.length = 0;
    particles.length = 0;

    // start line
    player.x = 80;
    player.vx = 0;
    player.vy = 0;
    player.hold = 0;
    player.holding = false;
    player.coyote = 0;
    player.onGround = false;
    player.squash = 0;
    player.stretch = 0;
    player.earWobble = 0;

    // place on first platform
    const p0 = level.platforms[0];
    player.y = p0.y - player.h - 2;

    camera.x = 0;
    camera.y = 0;
    camera.shakeT = 0;
    camera.shakeMag = 0;

    starCount = 0;
    starPower = false;
    starPowerT = 0;

    finished = false;
    confettiT = 0;

    // show hint briefly each level
    hint.classList.remove('hidden');
    setTimeout(() => hint.classList.add('hidden'), 3000);

    // cute start bottles puff
    for (let k = 0; k < 16; k++) {
      spawnParticle({
        x: 60 + rand(-10, 10),
        y: p0.y + rand(10, 30),
        vx: rand(-60, 60),
        vy: rand(-260, -80),
        r: rand(3, 8),
        life: rand(0.5, 1.0),
        color: 'rgba(120,220,255,0.85)',
        shine: true
      });
    }
  }

  function resetToStart(withSlam=true) {
    // Blue sour slime shoots you upward and returns you to start line.
    const p0 = level.platforms[0];
    const fromX = player.x;
    const fromY = player.y;

    if (withSlam) {
      camera.shakeT = RESET_SHAKE_TIME;
      camera.shakeMag = RESET_SHAKE_MAG;
    }

    // Slime geyser animation at fall location
    for (let i = 0; i < 38; i++) {
      spawnParticle({
        x: fromX + rand(-20, 20),
        y: clamp(fromY + rand(-10, 40), -9999, H + 9999),
        vx: rand(-120, 120),
        vy: rand(-520, -180),
        r: rand(3, 12),
        life: rand(0.6, 1.2),
        color: 'rgba(90,205,255,0.95)',
        shine: true
      });
    }
    // little "boing" sparkles
    for (let i = 0; i < 8; i++) {
      spawnParticle({
        x: fromX + rand(-30, 30),
        y: fromY + rand(-20, 20),
        vx: rand(-60, 60),
        vy: rand(-200, -50),
        r: rand(2, 4),
        life: rand(0.3, 0.6),
        color: 'rgba(255,255,255,0.75)',
        sparkle: true
      });
    }

    // Reset counters
    starCount = 0;
    starPower = false;
    starPowerT = 0;
    collected = new Set();
    blobs.length = 0;

    // Teleport back to start, with a tiny upward pop
    player.x = 90;
    player.y = p0.y - player.h - 2;
    player.vx = 0;
    player.vy = -260; // boing
    player.onGround = false;
    player.coyote = 0;
    player.squash = 0.12;
    player.stretch = 0.28;
    player.earWobble = 0.6;

    // Camera snaps back
    camera.x = 0;
  }

  loadLevel(0);

  // ───────────────────────────────────────────────────────────────
  // COLLISION HELPERS
  // ───────────────────────────────────────────────────────────────
  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function findGroundPlatform(px, py, pw, ph, prevY) {
    // returns platform the player landed on this frame if any
    for (const p of level.platforms) {
      const top = p.y;
      const withinX = (px + pw*0.25) < (p.x + p.w) && (px + pw*0.75) > p.x;
      if (!withinX) continue;

      // downward crossing of top surface
      if (prevY + ph <= top && py + ph >= top) {
        return p;
      }
    }
    return null;
  }

  function platformAtX(x) {
    for (const p of level.platforms) {
      if (x >= p.x && x <= p.x + p.w) return p;
    }
    return null;
  }

  // ───────────────────────────────────────────────────────────────
  // PARTICLES
  // ───────────────────────────────────────────────────────────────
  function spawnParticle(p) {
    if (particles.length > MAX_PARTICLES) particles.shift();
    particles.push({
      x: p.x, y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      r: p.r || 4,
      life: p.life || 1,
      t: 0,
      color: p.color || 'rgba(255,255,255,0.7)',
      shine: !!p.shine,
      sparkle: !!p.sparkle,
      grav: p.grav ?? 900,
    });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt * 0.35;

      // subtle drag
      p.vx *= 0.99;
      p.vy *= 0.99;

      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  // ───────────────────────────────────────────────────────────────
  // ENEMY BLOBS
  // ───────────────────────────────────────────────────────────────
  function spawnBlob(x, y, vx, vy) {
    blobs.push({
      x, y, vx, vy,
      r: 14,
      life: 3.0,
      wob: Math.random() * Math.PI * 2
    });
  }

  function updateBlobs(dt) {
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      b.life -= dt;
      b.wob += dt * 6;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += GRAVITY * dt * 0.42;

      // pop if hits ground/platform top
      const p = platformAtX(b.x);
      if (p && b.y + b.r >= p.y && b.y < p.y + 40) {
        blobPop(b.x, p.y - 8);
        blobs.splice(i, 1);
        continue;
      }

      // despawn
      if (b.life <= 0 || b.y > H + 900) blobs.splice(i, 1);
    }
  }

  function blobPop(x, y) {
    for (let i = 0; i < 14; i++) {
      spawnParticle({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: rand(-160, 160),
        vy: rand(-300, -90),
        r: rand(2, 7),
        life: rand(0.4, 0.9),
        color: 'rgba(110, 255, 160, 0.92)',
        shine: true
      });
    }
    for (let i = 0; i < 5; i++) {
      spawnParticle({
        x: x + rand(-12, 12),
        y: y + rand(-12, 12),
        vx: rand(-80, 80),
        vy: rand(-200, -40),
        r: rand(2, 4),
        life: rand(0.25, 0.55),
        color: 'rgba(255,255,255,0.70)',
        sparkle: true,
        grav: 0
      });
    }
  }

  // ───────────────────────────────────────────────────────────────
  // JUMP LOGIC
  // ───────────────────────────────────────────────────────────────
  function tryJump() {
    const can = player.onGround || player.coyote > 0;
    if (!can) return false;

    player.vy = -JUMP_SHORT;
    player.onGround = false;
    player.coyote = 0;
    player.squash = 0.0;
    player.stretch = 0.35;
    player.earWobble = 0.85;

    // tiny sparkle puff
    for (let i = 0; i < 6; i++) {
      spawnParticle({
        x: player.x + player.w * 0.5 + rand(-10, 10),
        y: player.y + player.h + rand(-6, 6),
        vx: rand(-70, 70),
        vy: rand(-220, -90),
        r: rand(2, 5),
        life: rand(0.25, 0.55),
        color: 'rgba(255,255,255,0.65)',
        sparkle: true,
        grav: 0
      });
    }
    return true;
  }

  // Hold-boost to reach JUMP_LONG over MAX_HOLD
  const HOLD_BOOST = (JUMP_LONG - JUMP_SHORT) / MAX_HOLD; // px/s per second of hold

  // ───────────────────────────────────────────────────────────────
  // UPDATE LOOP
  // ───────────────────────────────────────────────────────────────
  let lastT = performance.now();

  function step(now) {
    const dt = clamp((now - lastT) / 1000, 0, 0.033);
    lastT = now;

    update(dt);
    render(dt);

    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  function update(dt) {
    if (!level) return;

    const levelSpeed = BASE_SPEED * Math.pow(SPEED_LEVEL_MULT, levelIndex);
    player.vx = levelSpeed;

    // Update star power timer
    if (starPower) {
      starPowerT -= dt;
      player.glow = lerp(player.glow, 1, 0.12);
      if (starPowerT <= 0) {
        starPower = false;
        starPowerT = 0;
        starCount = 0;
      }
    } else {
      player.glow = lerp(player.glow, 0, 0.10);
    }

    // Hold for variable jump
    if (player.holding && player.hold < MAX_HOLD && player.vy < 0) {
      const add = HOLD_BOOST * dt;
      player.vy -= add; // more upward for longer hold
      player.hold += dt;
    }

    // Gravity
    player.vy += GRAVITY * dt;

    const prevY = player.y;
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Ear wobble decay
    player.earWobble = lerp(player.earWobble, 0, 0.08);
    // Stretch/squash settle
    player.stretch = lerp(player.stretch, 0, 0.12);
    player.squash  = lerp(player.squash, 0, 0.18);

    // Coyote time
    if (!player.onGround) {
      player.coyote = Math.max(0, player.coyote - dt);
    }

    // Ground collision
    player.onGround = false;
    const landed = findGroundPlatform(player.x, player.y, player.w, player.h, prevY);
    if (landed) {
      player.y = landed.y - player.h;
      // comedic bounce if coming in hot
      if (player.vy > 240) {
        player.vy = -FLOOR_BOUNCE_VY;
      } else {
        player.vy = 0;
      }
      player.onGround = true;
      player.coyote = COYOTE_TIME;

      // Visual squash for platform + bunny
      landed.squash = Math.min(1, landed.squash + clamp(player.vy / 380, 0.2, 0.6));
      player.squash = Math.min(0.28, player.squash + 0.22);
      player.earWobble = Math.min(1, player.earWobble + 0.25);

      // Landing sparkle
      for (let i = 0; i < 4; i++) {
        spawnParticle({
          x: player.x + player.w*0.5 + rand(-14, 14),
          y: landed.y + rand(-4, 6),
          vx: rand(-60, 60),
          vy: rand(-160, -70),
          r: rand(2, 4),
          life: rand(0.2, 0.5),
          color: 'rgba(255,255,255,0.60)',
          sparkle: true,
          grav: 0
        });
      }
    }

    // If not on platform: void falling => reset
    const camY = camera.y;
    if (player.y - camY > H + GROUND_VOID_Y) {
      resetToStart(true);
    }

    // Update platform squashes
    for (const p of level.platforms) {
      p.squash = lerp(p.squash, 0, dt * PLATFORM_SQUASH_SPEED);
    }

    // Stars: collect
    for (let i = 0; i < level.stars.length; i++) {
      const s = level.stars[i];
      if (collected.has(i)) continue;
      if (aabb(player.x, player.y, player.w, player.h, s.x - 14, s.y - 14, 28, 28)) {
        collected.add(i);
        starCount = clamp(starCount + 1, 0, 3);

        // star burst
        for (let k = 0; k < 12; k++) {
          spawnParticle({
            x: s.x + rand(-6, 6),
            y: s.y + rand(-6, 6),
            vx: rand(-200, 200),
            vy: rand(-380, -120),
            r: rand(2, 6),
            life: rand(0.45, 0.95),
            color: 'rgba(255,215,100,0.95)',
            shine: true
          });
        }
        for (let k = 0; k < 7; k++) {
          spawnParticle({
            x: s.x + rand(-12, 12),
            y: s.y + rand(-12, 12),
            vx: rand(-90, 90),
            vy: rand(-220, -60),
            r: rand(2, 4),
            life: rand(0.25, 0.60),
            color: 'rgba(255,255,255,0.70)',
            sparkle: true,
            grav: 0
          });
        }

        // Star power activation at 3
        if (starCount >= 3 && !starPower) {
          starPower = true;
          starPowerT = STAR_POWER_DURATION;

          // celebratory glow ring burst
          for (let k = 0; k < 28; k++) {
            const ang = (k / 28) * Math.PI * 2;
            spawnParticle({
              x: player.x + player.w*0.5 + Math.cos(ang) * 16,
              y: player.y + player.h*0.5 + Math.sin(ang) * 8,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 140 - 160,
              r: rand(2, 5),
              life: rand(0.35, 0.75),
              color: 'rgba(255,240,170,0.92)',
              shine: true,
              grav: 400
            });
          }
        }
      }
    }

    // Level 2 timed blue geysers
    for (const g of level.geysers) {
      const t = (nowSec() + g.phase) % g.period;
      const active = t < g.on;
      if (active) {
        // spawn splash particles occasionally
        if (Math.random() < dt * 18) {
          spawnParticle({
            x: g.x + rand(-12, 12),
            y: g.y + rand(0, 10),
            vx: rand(-60, 60),
            vy: rand(-520, -240),
            r: rand(3, 10),
            life: rand(0.35, 0.8),
            color: 'rgba(90,205,255,0.92)',
            shine: true
          });
        }

        // collision with player (simple column)
        if (aabb(player.x, player.y, player.w, player.h, g.x - 26, g.y - 220, 52, 220)) {
          resetToStart(true);
        }
      }
    }

    // Enemies (Level 3)
    for (const e of level.enemies) {
      if (!e.alive) continue;
      // place enemy on a platform's top at its x
      const p = platformAtX(e.x);
      if (p) e.y = p.y - 54;
      // shoot blobs
      e.t = (e.t ?? 0) + dt;
      const cd = e.cooldown;
      if (e.t > cd) {
        e.t = 0;
        // green blob arcs left-ish toward player
        const sx = e.x + 20;
        const sy = e.y + 14;
        const vx = -rand(110, 170);
        const vy = -rand(520, 660);
        spawnBlob(sx, sy, vx, vy);
      }

      // collision with enemy body
      const ex = e.x - 22, ey = e.y - 6, ew = 64, eh = 56;

      if (aabb(player.x, player.y, player.w, player.h, ex, ey, ew, eh)) {
        if (starPower && player.vy > 0 && (player.y + player.h) - ey < 22) {
          // stomp defeat
          e.alive = false;
          player.vy = -420;
          player.stretch = 0.25;

          blobPop(e.x + 12, e.y + 20);
          for (let k = 0; k < 10; k++) {
            spawnParticle({
              x: e.x + rand(-18, 26),
              y: e.y + rand(6, 34),
              vx: rand(-210, 210),
              vy: rand(-360, -120),
              r: rand(2, 6),
              life: rand(0.35, 0.75),
              color: 'rgba(255,240,170,0.85)',
              sparkle: true,
              grav: 450
            });
          }
        } else {
          resetToStart(true);
        }
      }
    }

    // Green blob collision
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      if (aabb(player.x, player.y, player.w, player.h, b.x - b.r, b.y - b.r, b.r*2, b.r*2)) {
        // star power does NOT negate slime touch (spec says touching slime triggers reset)
        resetToStart(true);
        blobs.splice(i, 1);
      }
    }

    // Finish line
    if (!finished && player.x > level.finishX) {
      finished = true;
      confettiT = 1.6;

      // star burst celebration
      for (let i = 0; i < 36; i++) {
        const ang = (i/36) * Math.PI * 2;
        spawnParticle({
          x: player.x + Math.cos(ang) * 14,
          y: player.y + player.h*0.3 + Math.sin(ang) * 10,
          vx: Math.cos(ang) * rand(160, 320),
          vy: Math.sin(ang) * rand(90, 240) - 260,
          r: rand(2, 6),
          life: rand(0.5, 1.2),
          color: 'rgba(255,215,100,0.95)',
          shine: true,
          grav: 420
        });
      }
      for (let i = 0; i < 14; i++) {
        spawnParticle({
          x: player.x + rand(-18, 18),
          y: player.y + rand(-10, 30),
          vx: rand(-90, 90),
          vy: rand(-200, -50),
          r: rand(2, 4),
          life: rand(0.25, 0.6),
          color: 'rgba(255,255,255,0.75)',
          sparkle: true,
          grav: 0
        });
      }

      // auto-advance after short delay
      setTimeout(() => {
        if (levelIndex < LEVELS.length - 1) loadLevel(levelIndex + 1);
        else loadLevel(0);
      }, 1200);
    }

    if (confettiT > 0) confettiT -= dt;

    // Update blobs and particles
    updateBlobs(dt);
    updateParticles(dt);

    // Camera follow (smooth lerp)
    const targetX = player.x - W * 0.30;
    camera.x = lerp(camera.x, targetX, CAMERA_LERP);
    camera.x = Math.max(0, camera.x);

    // Camera shake
    if (camera.shakeT > 0) {
      camera.shakeT -= dt;
      camera.shakeMag = lerp(camera.shakeMag, 0, 0.2);
    }

    // HUD
    hudRight.textContent = `Level ${levelIndex+1}/3`;
    hudLeft.innerHTML = renderHudLeft();
  }

  function nowSec() { return performance.now() / 1000; }

  function renderHudLeft() {
    const stars = new Array(3).fill(0).map((_, i) => {
      const on = i < starCount;
      return `<span style="display:inline-block; width:14px; height:14px; margin-right:4px; transform: translateY(2px);">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="${on ? '#FFD06A' : 'rgba(255,255,255,0.22)'}" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2.6l2.77 5.63 6.21.9-4.49 4.38 1.06 6.19L12 17.9 6.45 19.7l1.06-6.19L3.02 9.13l6.21-.9L12 2.6z"/>
        </svg>
      </span>`;
    }).join('');

    const power = starPower ? `<span style="display:inline-flex; align-items:center; gap:6px;">
      <span style="display:inline-block; width:12px; height:12px; border-radius:999px; background: rgba(255,240,170,0.95); box-shadow: 0 0 10px rgba(255,240,170,0.55);"></span>
      <span style="opacity:0.95;">${starPowerT.toFixed(1)}s</span>
    </span>` : `<span style="opacity:0.55;">—</span>`;

    return `${stars} <span style="opacity:0.85; margin-right:10px;">Stars</span> <span style="opacity:0.85;">Power</span> ${power}`;
  }

  // ───────────────────────────────────────────────────────────────
  // RENDERING
  // ───────────────────────────────────────────────────────────────
  function render(dt) {
    // clear with night gradient
    drawBackground();

    // world transform
    const shakeX = camera.shakeT > 0 ? rand(-camera.shakeMag, camera.shakeMag) : 0;
    const shakeY = camera.shakeT > 0 ? rand(-camera.shakeMag, camera.shakeMag) : 0;

    ctx.save();
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);

    // Draw start line props (slime bottles)
    drawStartLine(level.platforms[0]);

    // Platforms
    for (const p of level.platforms) drawMarshmallowPlatform(p);

    // Geysers
    for (const g of level.geysers) drawBlueGeyser(g);

    // Stars
    drawStars();

    // Enemies + blobs
    for (const e of level.enemies) if (e.alive) drawEnemyTube(e);
    for (const b of blobs) drawGreenBlob(b);

    // Finish banner
    drawFinishBanner(level.finishX);

    // Bunny (June’s Bunny)
    drawBunny(ctx, player.x, player.y, 1, {
      vy: player.vy,
      onGround: player.onGround,
      squash: player.squash,
      stretch: player.stretch,
      earWobble: player.earWobble,
      glow: player.glow,
      starPower,
      time: nowSec()
    });

    // Debug hitboxes
    if (debug) drawDebug();

    // Particles on top
    drawParticles();

    ctx.restore();

    // UI progress bar (screen space)
    drawProgressBar();
  }

  function drawBackground() {
    // base gradient
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#12073A');
    g.addColorStop(0.55, '#0B0620');
    g.addColorStop(1, '#080418');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // far stars parallax
    const px = camera.x * 0.15;
    for (const s of bg.farStars) {
      const x = (s.x - px) % 6000;
      const y = s.y;
      if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;

      const tw = 0.6 + 0.4 * Math.sin(nowSec() * 1.2 + s.tw * 5);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();

      // occasional sparkle cross
      if (s.r > 1.8 && (Math.floor(s.x) % 13 === 0)) {
        ctx.globalAlpha = s.a * 0.55 * tw;
        drawSparkle(ctx, x, y, 3, s.a * 0.55 * tw);
      }
    }
    ctx.globalAlpha = 1;

    // pastel crescent moon (fixed-ish)
    drawMoon(W * 0.82, H * 0.18, 44);

    // mid clouds parallax
    const cx = camera.x * 0.35;
    for (const c of bg.midClouds) {
      const x = (c.x - cx) % 6000;
      const y = c.y;
      if (x < -200 || x > W + 200) continue;
      drawCloud(x, y, 120 * c.s, 54 * c.s, c.hue, c.a);
    }

    // near dust particles
    const dx = camera.x * 0.60;
    for (const d of bg.nearDust) {
      d.x += d.vx * (1/60);
      const x = (d.x - dx) % 6000;
      const y = d.y + Math.sin(nowSec() * 0.6 + d.r) * 6;
      if (x < -20 || x > W + 20) continue;
      ctx.globalAlpha = d.a;
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // soft ambient glow
    const ag = ctx.createRadialGradient(W*0.25, H*0.25, 20, W*0.25, H*0.25, Math.max(W,H)*0.75);
    ag.addColorStop(0, 'rgba(200,170,255,0.10)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, W, H);
  }

  function drawMoon(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(255,240,210,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // cut-out for crescent
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(18,7,58,1)';
    ctx.beginPath();
    ctx.arc(r*0.40, -r*0.10, r*0.88, 0, Math.PI * 2);
    ctx.fill();

    // tiny shine
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.35;
    drawShine(ctx, -r*0.6, -r*0.45, r*1.1, r*0.9, -0.25);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawCloud(x, y, w, h, hue, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    const c1 = `hsla(${hue}, 85%, 80%, 1)`;
    const c2 = `hsla(${hue+10}, 80%, 72%, 1)`;
    const fill = candyGradient(-w/2, -h/2, w, h, c1, c2);

    ctx.fillStyle = fill;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // puffy multi-ellipse
    const bumps = [
      [-w*0.20, 0, w*0.28, h*0.26],
      [0, -h*0.06, w*0.34, h*0.32],
      [w*0.24, 0, w*0.28, h*0.24],
      [-w*0.05, h*0.10, w*0.38, h*0.28],
    ];
    ctx.beginPath();
    for (const [bx, by, rx, ry] of bumps) {
      ctx.moveTo(bx + rx, by);
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // subtle highlight
    ctx.globalAlpha *= 0.8;
    drawShine(ctx, -w*0.35, -h*0.24, w*0.45, h*0.30, -0.15);

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ───────────────────────────────────────────────────────────────
  // WORLD OBJECT DRAWING
  // ───────────────────────────────────────────────────────────────
  function drawStartLine(p0) {
    // candy tubes/bottles at start
    const baseX = 10;
    const y = p0.y - 6;
    for (let i = 0; i < 3; i++) {
      const x = baseX + i*38;
      drawSlimeBottle(x, y, 28, 44);
    }
  }

  function drawSlimeBottle(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y);

    const bodyFill = candyGradient(0, -h, w, h, '#D9FBFF', '#A8EFFF');
    const slimeFill = candyGradient(0, -h*0.4, w, h*0.7, '#7AE8FF', '#2CC8FF');

    // body
    roundRectPath(ctx, 0, -h, w, h, 12);
    ctx.fillStyle = bodyFill;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // slime inside
    roundRectPath(ctx, 5, -h*0.55, w-10, h*0.50, 10);
    ctx.fillStyle = slimeFill;
    ctx.fill();

    // glossy shine
    drawShine(ctx, 5, -h*0.92, w*0.55, h*0.55, -0.2);

    // cap
    roundRectPath(ctx, w*0.22, -h-10, w*0.56, 18, 9);
    ctx.fillStyle = candyGradient(0, -h-10, w, 18, '#FFB3E6', '#FF78C8');
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.restore();
  }

  function drawMarshmallowPlatform(p) {
    const x = p.x, y = p.y, w = p.w, h = p.h;
    const squash = p.squash;

    // soft shadow
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000';
    roundRectPath(ctx, x + 8, y + h*0.70, w - 16, h*0.40, 26);
    ctx.fill();
    ctx.restore();

    // puffy base with gradient (top-left highlight, bottom-right shadow)
    const topY = y + squash * 10;         // squash effect
    const height = h - squash * 12;

    const fill = candyGradient(x, topY, w, height, '#FFF5E9', '#F0D8FF');
    roundRectPath(ctx, x, topY, w, height, 28);
    ctx.fillStyle = fill;
    ctx.fill();

    // outline
    ctx.lineWidth = 8;
    ctx.strokeStyle = OUTLINE;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // dimples (pillowy cues)
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#7A1B5E';
    for (let i = 0; i < Math.floor(w / 90); i++) {
      const dx = x + 40 + i*90 + rand(-4, 4);
      const dy = topY + 18 + rand(-3, 3);
      ellipsePath(ctx, dx, dy, 14, 7);
      ctx.fill();
    }
    ctx.restore();

    // glossy shine
    ctx.save();
    ctx.globalAlpha = 1;
    drawShine(ctx, x + 18, topY + 6, w*0.42, height*0.40, -0.12);
    ctx.restore();

    // subtle bottom shadow band
    ctx.save();
    ctx.globalAlpha = 0.10;
    roundRectPath(ctx, x + 8, topY + height*0.60, w - 16, height*0.32, 24);
    ctx.fillStyle = '#5A1670';
    ctx.fill();
    ctx.restore();
  }

  function drawStars() {
    for (let i = 0; i < level.stars.length; i++) {
      if (collected.has(i)) continue;
      const s = level.stars[i];
      const bob = Math.sin(nowSec()*3 + i) * 5;
      drawGoldenStar(s.x, s.y + bob, 16);
    }
  }

  function drawGoldenStar(x, y, r) {
    ctx.save();
    ctx.translate(x, y);

    // glow
    ctx.globalAlpha = 0.32;
    const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, r*3);
    gg.addColorStop(0, 'rgba(255,220,120,0.8)');
    gg.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, r*2.4, 0, Math.PI * 2);
    ctx.fill();

    // star shape
    ctx.globalAlpha = 1;
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = candyGradient(-r, -r, r*2, r*2, '#FFE38A', '#FFB84D');

    ctx.beginPath();
    const spikes = 5;
    for (let i = 0; i < spikes*2; i++) {
      const ang = (i / (spikes*2)) * Math.PI * 2 - Math.PI/2;
      const rr = (i % 2 === 0) ? r : r*0.45;
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // shine
    drawShine(ctx, -r*0.65, -r*0.70, r*1.1, r*0.85, -0.25);
    ctx.restore();
  }

  function drawBlueGeyser(g) {
    const t = (nowSec() + g.phase) % g.period;
    const active = t < g.on;
    if (!active) {
      // tiny idle bubbles
      if (Math.random() < 0.04) {
        spawnParticle({
          x: g.x + rand(-12, 12),
          y: g.y + rand(12, 24),
          vx: rand(-12, 12),
          vy: rand(-60, -30),
          r: rand(2, 6),
          life: rand(0.8, 1.4),
          color: 'rgba(90,205,255,0.35)',
          shine: true,
          grav: 120
        });
      }
      return;
    }

    // main column
    ctx.save();
    ctx.globalAlpha = 0.9;
    const col = candyGradient(g.x-26, g.y-220, 52, 220, '#9AF3FF', '#2CC8FF');
    roundRectPath(ctx, g.x - 20, g.y - 220, 40, 220, 18);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // wet shine + bubbles
    ctx.globalAlpha = 0.55;
    drawShine(ctx, g.x - 18, g.y - 200, 28, 70, -0.15);

    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(g.x + rand(-8, 8), g.y - rand(30, 190), rand(3, 7), 0, Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawEnemyTube(e) {
    // "Bad guy with giant slime tube" — friendly, not scary.
    const x = e.x;
    const y = e.y;

    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000';
    roundRectPath(ctx, -18, 46, 70, 16, 12);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Base body (candy canister)
    const bodyFill = candyGradient(-18, 0, 60, 54, '#FFE7F6', '#E5B7FF');
    roundRectPath(ctx, -18, 0, 60, 54, 18);
    ctx.fillStyle = bodyFill;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Giant slime tube (green)
    const tubeFill = candyGradient(14, -34, 32, 40, '#B7FFB8', '#56E07D');
    roundRectPath(ctx, 12, -34, 36, 42, 16);
    ctx.fillStyle = tubeFill;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Slime window
    ctx.save();
    ctx.globalAlpha = 0.85;
    roundRectPath(ctx, -6, 10, 36, 20, 10);
    ctx.fillStyle = candyGradient(-6, 10, 36, 20, '#86FFB5', '#2FD872');
    ctx.fill();
    ctx.restore();

    // Friendly face
    ctx.fillStyle = DEEP_PURPLE;
    ctx.beginPath(); ctx.arc(4, 28, 3.3, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, 28, 3.3, 0, Math.PI*2); ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(12, 34, 9, 0, Math.PI);
    ctx.strokeStyle = DEEP_PURPLE;
    ctx.stroke();

    // gloss
    drawShine(ctx, -12, 3, 28, 22, -0.15);
    drawShine(ctx, 14, -30, 20, 18, -0.10);

    // bubbles / sparkles in tube
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.70)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(30 + rand(-6, 6), -12 + rand(-10, 10), rand(2, 5), 0, Math.PI*2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawGreenBlob(b) {
    ctx.save();
    ctx.translate(b.x, b.y);

    const wob = 1 + 0.08 * Math.sin(b.wob);
    const r = b.r * wob;

    // glow
    ctx.globalAlpha = 0.25;
    const gg = ctx.createRadialGradient(0, 0, 2, 0, 0, r*2.2);
    gg.addColorStop(0, 'rgba(120,255,170,0.65)');
    gg.addColorStop(1, 'rgba(120,255,170,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, r*2.1, 0, Math.PI*2);
    ctx.fill();

    // blob
    ctx.globalAlpha = 1;
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = candyGradient(-r, -r, r*2, r*2, '#B8FFC7', '#56E07D');
    ctx.beginPath();
    ctx.ellipse(0, 0, r*1.05, r*0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // wet shine
    ctx.globalAlpha = 0.55;
    drawShine(ctx, -r*0.55, -r*0.60, r*0.9, r*0.65, -0.18);

    // bubbles
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.70)';
    ctx.beginPath(); ctx.arc(r*0.15, -r*0.05, r*0.18, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(-r*0.25, r*0.10, r*0.14, 0, Math.PI*2); ctx.fill();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFinishBanner(x) {
    const p = platformAtX(x);
    const y = p ? p.y - 150 : 220;

    ctx.save();
    ctx.translate(x, y);

    // poles
    ctx.lineWidth = 8;
    ctx.strokeStyle = OUTLINE;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-40, 10); ctx.lineTo(-40, 150);
    ctx.moveTo( 90, 10); ctx.lineTo( 90, 150);
    ctx.stroke();

    // banner cloth
    const w = 140, h = 60;
    const wave = Math.sin(nowSec()*2.2) * 4;
    ctx.save();
    ctx.translate(-40, 12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w*0.25, 8 + wave, w*0.5, 0);
    ctx.quadraticCurveTo(w*0.75, -8 - wave, w, 0);
    ctx.lineTo(w, h);
    ctx.quadraticCurveTo(w*0.75, h+8+wave, w*0.5, h);
    ctx.quadraticCurveTo(w*0.25, h-8-wave, 0, h);
    ctx.closePath();

    ctx.fillStyle = candyGradient(0, 0, w, h, '#FFB3E6', '#8AE8FF');
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // text-ish candy stripes (simple)
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 6; i++) {
      roundRectPath(ctx, 16 + i*20, 14, 10, 32, 6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // shine
    drawShine(ctx, 12, 8, 60, 28, -0.15);

    ctx.restore();
    ctx.restore();
  }

  // ───────────────────────────────────────────────────────────────
  // PARTICLE DRAW
  // ───────────────────────────────────────────────────────────────
  function drawParticles() {
    for (const p of particles) {
      const a = clamp(p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;

      if (p.sparkle) {
        drawSparkle(ctx, p.x, p.y, 4, a);
      } else {
        // glossy droplet or dot
        ctx.lineWidth = 5;
        ctx.strokeStyle = OUTLINE;
        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx.fill();
        ctx.stroke();

        if (p.shine) {
          ctx.globalAlpha = a * 0.55;
          drawShine(ctx, p.x - p.r*0.8, p.y - p.r*0.9, p.r*1.2, p.r*0.9, -0.2);
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ───────────────────────────────────────────────────────────────
  // UI PROGRESS BAR
  // ───────────────────────────────────────────────────────────────
  function drawProgressBar() {
    const pad = 14;
    const barW = Math.min(280, W - pad*2);
    const barH = 10;
    const x = W/2 - barW/2;
    const y = 52 + (isIPhoneNotch() ? 16 : 0);

    // track
    ctx.save();
    ctx.globalAlpha = 0.85;
    roundRectPath(ctx, x, y, barW, barH, 999);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();

    const prog = clamp(player.x / level.finishX, 0, 1);
    roundRectPath(ctx, x, y, barW * prog, barH, 999);
    ctx.fillStyle = candyGradient(x, y, barW, barH, 'rgba(255,220,140,0.95)', 'rgba(120,240,255,0.95)');
    ctx.fill();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function isIPhoneNotch() {
    // cheap heuristic; not critical
    return /iPhone/.test(navigator.userAgent) && H > 700;
  }

  // ───────────────────────────────────────────────────────────────
  // DEBUG DRAW
  // ───────────────────────────────────────────────────────────────
  function drawDebug() {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,255,255,0.8)';
    ctx.strokeRect(player.x, player.y, player.w, player.h);

    ctx.strokeStyle = 'rgba(255,0,255,0.8)';
    for (const p of level.platforms) ctx.strokeRect(p.x, p.y, p.w, p.h);

    ctx.strokeStyle = 'rgba(255,255,0,0.8)';
    for (let i = 0; i < level.stars.length; i++) {
      if (collected.has(i)) continue;
      const s = level.stars[i];
      ctx.strokeRect(s.x - 14, s.y - 14, 28, 28);
    }

    ctx.strokeStyle = 'rgba(0,255,0,0.8)';
    for (const g of level.geysers) {
      ctx.strokeRect(g.x - 26, g.y - 220, 52, 220);
    }

    ctx.strokeStyle = 'rgba(255,80,80,0.85)';
    for (const e of level.enemies) {
      if (!e.alive) continue;
      const ex = e.x - 22, ey = e.y - 6, ew = 64, eh = 56;
      ctx.strokeRect(ex, ey, ew, eh);
    }

    ctx.strokeStyle = 'rgba(60,255,120,0.85)';
    for (const b of blobs) {
      ctx.strokeRect(b.x - b.r, b.y - b.r, b.r*2, b.r*2);
    }

    ctx.restore();
  }

  // ───────────────────────────────────────────────────────────────
  // MAIN CHARACTER — June’s Bunny
  // drawBunny(ctx,x,y,scale,state) with candy shading, shine, and squash/stretch.
  // ───────────────────────────────────────────────────────────────
  function drawBunny(ctx, x, y, scale, state) {
    const s = scale;

    // Bunny geometry (keep exact relationships)
    const headR = 22 * s;
    const bodyW = 34 * s;
    const bodyH = 28 * s;
    const earW  = 12 * s;
    const earH  = 32 * s;

    // Squash / stretch
    const squash = clamp(state.squash || 0, 0, 0.35);
    const stretch = clamp(state.stretch || 0, 0, 0.45);
    const sx = 1 + squash * 0.9 - stretch * 0.25;
    const sy = 1 - squash * 0.6 + stretch * 0.8;

    const earWob = (state.earWobble || 0) * Math.sin(state.time * 10) * 0.12;

    // Colors
    const furA = '#FFF3E7';     // warm off-white
    const furB = '#F2D6FF';     // soft lavender shadow
    const earInA = '#FF7CCB';
    const earInB = '#D94FAE';
    const bellyA = '#FF74C7';
    const bellyB = '#B940A6';

    const outlineW = 8 * s;

    // Drop shadow
    const shadowY = y + 62 * s;
    ctx.save();
    const shW = 42 * sx * s;
    const shH = 12 * (1 + squash*1.8) * s;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000';
    roundRectPath(ctx, x + 2, shadowY + 6, shW, shH, 999);
    ctx.fill();
    ctx.restore();

    // Star Power glow ring + sparkles
    if (state.starPower) {
      const cx = x + player.w*0.5;
      const cy = y + player.h*0.45;
      ctx.save();
      ctx.globalAlpha = 0.42;
      const rg = ctx.createRadialGradient(cx, cy, 6, cx, cy, 58);
      rg.addColorStop(0, 'rgba(255,245,180,0.85)');
      rg.addColorStop(1, 'rgba(255,245,180,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI*2); ctx.fill();

      // ring
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255,240,170,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, 38 + Math.sin(state.time*4)*2, 0, Math.PI*2); ctx.stroke();

      // twinkle sparkles
      for (let i = 0; i < 3; i++) {
        const ang = state.time*2 + i*2.1;
        drawSparkle(ctx, cx + Math.cos(ang)*36, cy + Math.sin(ang)*20, 3.5, 0.6);
      }
      ctx.restore();
    }

    ctx.save();
    // Apply squash/stretch around bunny's bottom center
    const pivotX = x + 20 * s;
    const pivotY = y + 62 * s;
    ctx.translate(pivotX, pivotY);
    ctx.scale(sx, sy);
    ctx.translate(-pivotX, -pivotY);

    // Body position
    const bodyX = x + 3 * s;
    const bodyY = y + 30 * s;

    // Ears (two tall ovals angled slightly outward)
    const earBaseX1 = x + 10 * s;
    const earBaseX2 = x + 30 * s;
    const earTopY = y + 2 * s;

    function drawEar(cx, outward) {
      ctx.save();
      ctx.translate(cx, earTopY + earH*0.5);
      const rot = outward * (0.20 + earWob);
      ctx.rotate(rot);
      ctx.translate(-earW*0.5, -earH*0.5);

      // ear outer
      const fill = candyGradient(0, 0, earW, earH, furA, furB);
      roundRectPath(ctx, 0, 0, earW, earH, earW*0.6);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();

      // ear inner
      ctx.save();
      ctx.globalAlpha = 0.95;
      const inset = 3.5 * s;
      const inner = candyGradient(inset, inset, earW-inset*2, earH-inset*2, earInA, earInB);
      roundRectPath(ctx, inset, inset + 4*s, earW-inset*2, earH-inset*2 - 6*s, earW*0.45);
      ctx.fillStyle = inner;
      ctx.fill();
      ctx.restore();

      // shine
      ctx.save();
      ctx.globalAlpha = 0.38;
      drawShine(ctx, earW*0.08, earH*0.10, earW*0.65, earH*0.35, -0.12);
      ctx.restore();

      ctx.restore();
    }
    drawEar(earBaseX1, -1);
    drawEar(earBaseX2, +1);

    // Head (perfect circle, large)
    const headCx = x + 20 * s;
    const headCy = y + 24 * s;

    // head fill
    ctx.save();
    const headFill = candyGradient(headCx - headR, headCy - headR, headR*2, headR*2, furA, furB);
    ctx.fillStyle = headFill;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = outlineW;
    ctx.beginPath();
    ctx.arc(headCx, headCy, headR, 0, Math.PI*2);
    ctx.fill();
    ctx.stroke();

    // head shine
    ctx.globalAlpha = 0.42;
    drawShine(ctx, headCx - headR*0.80, headCy - headR*0.78, headR*1.25, headR*0.9, -0.25);
    ctx.globalAlpha = 1;

    ctx.restore();

    // Arms (lifted upward, like cheering)
    ctx.save();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = candyGradient(0, 0, 40, 40, furA, furB);

    function drawArm(ax, ay, dir) {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(dir * 0.32);
      roundRectPath(ctx, -6*s, -10*s, 12*s, 26*s, 10*s);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawArm(x + 5*s,  y + 28*s, -1);
    drawArm(x + 35*s, y + 28*s, +1);
    ctx.restore();

    // Body (rounded rectangle/bean shape smaller than head)
    ctx.save();
    const bodyFill = candyGradient(bodyX, bodyY, bodyW, bodyH, furA, furB);
    roundRectPath(ctx, bodyX, bodyY, bodyW, bodyH, 14*s);
    ctx.fillStyle = bodyFill;
    ctx.fill();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // Belly patch: richer pink with vertical stripe texture
    const bellyX = bodyX + 6*s;
    const bellyY = bodyY + 7*s;
    const bellyW = bodyW - 12*s;
    const bellyH = bodyH - 10*s;

    roundRectPath(ctx, bellyX, bellyY, bellyW, bellyH, 12*s);
    ctx.fillStyle = candyGradient(bellyX, bellyY, bellyW, bellyH, bellyA, bellyB);
    ctx.fill();
    ctx.lineWidth = outlineW * 0.85;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // stripes (stylized vertical scribble)
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 3.5*s;
    ctx.strokeStyle = 'rgba(255,255,255,0.70)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const sxp = bellyX + 4*s + i*(bellyW-8*s)/5;
      ctx.beginPath();
      ctx.moveTo(sxp, bellyY + 4*s);
      ctx.lineTo(sxp + Math.sin(i*2.1)*1.2*s, bellyY + bellyH - 4*s);
      ctx.stroke();
    }
    ctx.restore();

    // belly shine
    ctx.save();
    ctx.globalAlpha = 0.40;
    drawShine(ctx, bellyX + 1*s, bellyY + 1*s, bellyW*0.70, bellyH*0.55, -0.2);
    ctx.restore();

    ctx.restore();

    // Feet (short oval “marshmallow feet.”)
    ctx.save();
    const footFill = candyGradient(0, 0, 50, 20, furA, furB);
    ctx.fillStyle = footFill;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = outlineW;

    function drawFoot(fx) {
      ctx.beginPath();
      ctx.ellipse(fx, y + 60*s, 10*s, 7*s, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.30;
      drawShine(ctx, fx - 8*s, y + 56*s, 12*s, 8*s, -0.2);
      ctx.restore();
    }
    drawFoot(x + 14*s);
    drawFoot(x + 30*s);
    ctx.restore();

    // Face (two purple dots, single curved smile)
    ctx.save();
    ctx.fillStyle = DEEP_PURPLE;

    ctx.beginPath(); ctx.arc(headCx - 7*s, headCy + 3*s, 2.9*s, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(headCx + 7*s, headCy + 3*s, 2.9*s, 0, Math.PI*2); ctx.fill();

    ctx.lineWidth = 4*s;
    ctx.strokeStyle = DEEP_PURPLE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(headCx, headCy + 8*s, 7*s, 0.1*Math.PI, 0.9*Math.PI);
    ctx.stroke();
    ctx.restore();

    // Hands: each has three small dot marks
    ctx.save();
    ctx.fillStyle = OUTLINE;
    function handDots(hx, hy) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(hx + i*3.2*s, hy, 1.0*s, 0, Math.PI*2);
        ctx.fill();
      }
    }
    handDots(x + 2*s,  y + 22*s);
    handDots(x + 34*s, y + 22*s);
    ctx.restore();

    ctx.restore(); // end squash/stretch transform

    // Star power shimmer over bunny
    if (state.starPower) {
      if (Math.random() < 0.18) {
        spawnParticle({
          x: x + rand(0, player.w),
          y: y + rand(0, player.h),
          vx: rand(-20, 20),
          vy: rand(-60, -20),
          r: rand(2, 4),
          life: rand(0.25, 0.55),
          color: 'rgba(255,255,255,0.75)',
          sparkle: true,
          grav: 0
        });
      }
    }
  }

  // ───────────────────────────────────────────────────────────────
  // END
  // ───────────────────────────────────────────────────────────────
})();
