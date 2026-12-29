// Main Game Engine for Coral Solenoid

class GameEngine {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.sound = new SoundEngine();

    this.bounds = { w: window.innerWidth, h: window.innerHeight };
    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'

    this.time = 0;
    this.lastFrame = 0;
    this.rafId = null;

    this.score = 0;
    this.elapsedTime = 0;
    this.levelDuration = 60;
    this.timeRemaining = this.levelDuration;
    this.gameOverReason = 'COIL OVERLOADED';
    this.bestScore = Number(localStorage.getItem(CONFIG.storageKey) || 0);
    this.level2Unlocked = localStorage.getItem('coral_solenoid_l2_unlocked_v1') === 'true';
    this.level1CompletedThisRun = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.wave = 1;

    this.shake = 0;
    this.pulseWave = null;

    this.pearlSpawnTimer = 0;
    this.mineSpawnTimer = 0;

    // Timed magnetic node pulse cycle
    this.nodePulseInterval = 4.0;
    // Reset finale announcement on new game
    this.finaleAnnounced = false;
    this.nodePulseTimer = 2.6;
    this.nextPulseNode = 'A'; // alternates 'A' (left/south) and 'B' (right/north)
    this.nodePulseWaves = [];

    // Interactive pin-lock sequence state (starts easy on Level 1)
    this.pinLock = {
      sequence: ['A', 'B'],
      progress: 0,
      solvedFlash: 0,
      errorFlash: 0,
      statusText: '',
    };

    // Ebb & Flood tidal current state
    this.tideInterval = 12.0;
    this.tideTimer = 12.0;
    this.tideDir = 1; // +1 = FLOOD (right), -1 = EBB (left)
    this.tideStrength = 1; // smoothly lerped current velocity factor

    this.input = { left: false, right: false, up: false, down: false, plungerA: false, plungerB: false };
    this.plungerState = { left: 0, right: 0 };
    this.touchStick = { active: false, id: null, startX: 0, startY: 0, x: 0, y: 0, dx: 0, dy: 0 };
    this.player = new Player(this.bounds.w / 2, this.bounds.h / 2);
    this.pearls = [];
    this.mines = [];
    this.barriers = [];
    this.barrierSpawnTimer = 5.5;
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = Array.from({ length: 34 }, () => new AmbientBubble(this.bounds.w, this.bounds.h));
    this.reef = new ReefEnvironment(this.bounds);

    this.resize();
    this.bindEvents();
    this.syncUI();
    this.startLoop();
  }

  buildCorals() {
    if (this.reef) {
      this.reef.build(this.bounds.w, this.bounds.h);
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    this.bounds.w = Math.max(320, Math.round(w));
    this.bounds.h = Math.max(320, Math.round(h));
    this.canvas.width = Math.floor(this.bounds.w * dpr);
    this.canvas.height = Math.floor(this.bounds.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside new bounds after rotation / resize
    const pad = this.player.radius + 10;
    this.player.x = Math.max(pad, Math.min(this.bounds.w - pad, this.player.x));
    this.player.y = Math.max(pad, Math.min(this.bounds.h - pad, this.player.y));

    this.buildCorals();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.resize());
    }

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
      if (code === 'KeyW' || code === 'ArrowUp') this.input.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') this.input.down = true;
      if (code === 'KeyQ' || code === 'Digit1') {
        if (!this.input.plungerA && this.state === 'playing') {
          this.sound.activateNode(true);
          this.registerPinInput('A');
        }
        this.input.plungerA = true;
      }
      if (code === 'KeyR' || code === 'Digit2') {
        if (!this.input.plungerB && this.state === 'playing') {
          this.sound.activateNode(false);
          this.registerPinInput('B');
        }
        this.input.plungerB = true;
      }

      if (code === 'Space' && !e.repeat && this.state === 'playing') {
        this.flipPolarity();
      }
      if (code === 'KeyE' && !e.repeat && this.state === 'playing') {
        this.triggerPulse();
      }
      if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
        this.togglePause();
      }
      if (code === 'KeyM' && !e.repeat) {
        this.toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') this.input.right = false;
      if (code === 'KeyW' || code === 'ArrowUp') this.input.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') this.input.down = false;
      if (code === 'KeyQ' || code === 'Digit1') this.input.plungerA = false;
      if (code === 'KeyR' || code === 'Digit2') this.input.plungerB = false;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      this.sound.ensureContext();
      if (e.button === 2) {
        this.triggerPulse();
        return;
      }
      if (e.button === 0) {
        // Clicking directly on Node A / Node B activates that plunger & validates pin-lock sequence
        const nodeHit = this.hitTestNode(e.clientX, e.clientY);
        if (nodeHit === 'A') {
          this.sound.activateNode(true);
          this.input.plungerA = true;
          this.registerPinInput('A');
          setTimeout(() => { this.input.plungerA = false; }, 220);
          return;
        }
        if (nodeHit === 'B') {
          this.sound.activateNode(false);
          this.input.plungerB = true;
          this.registerPinInput('B');
          setTimeout(() => { this.input.plungerB = false; }, 220);
          return;
        }
        this.flipPolarity();
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch drag steering (virtual joystick anywhere on canvas)
    this.canvas.addEventListener('touchstart', (e) => {
      if (this.state !== 'playing' || this.touchStick.active) return;
      this.sound.ensureContext();
      const t = e.changedTouches[0];
      if (!t) return;
      this.touchStick.active = true;
      this.touchStick.id = t.identifier;
      this.touchStick.startX = t.clientX;
      this.touchStick.startY = t.clientY;
      this.touchStick.x = t.clientX;
      this.touchStick.y = t.clientY;
      this.touchStick.dx = 0;
      this.touchStick.dy = 0;
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.touchStick.active) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.touchStick.id) {
          e.preventDefault();
          const maxR = 46;
          const rawX = t.clientX - this.touchStick.startX;
          const rawY = t.clientY - this.touchStick.startY;
          const dist = Math.hypot(rawX, rawY);
          const clamped = Math.min(maxR, dist);
          const nx = dist > 0 ? rawX / dist : 0;
          const ny = dist > 0 ? rawY / dist : 0;
          this.touchStick.x = this.touchStick.startX + nx * clamped;
          this.touchStick.y = this.touchStick.startY + ny * clamped;
          this.touchStick.dx = (nx * clamped) / maxR;
          this.touchStick.dy = (ny * clamped) / maxR;
          break;
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touchStick.id) {
          this.touchStick.active = false;
          this.touchStick.id = null;
          this.touchStick.dx = 0;
          this.touchStick.dy = 0;
          break;
        }
      }
    };
    this.canvas.addEventListener('touchend', endTouch, { passive: true });
    this.canvas.addEventListener('touchcancel', endTouch, { passive: true });
  }

  startGame() {
    this.sound.ensureContext();
    this.state = 'playing';
    this.score = 0;
    this.elapsedTime = 0;
    this.levelDuration = 60;
    this.timeRemaining = this.levelDuration;
    this.gameOverReason = 'COIL OVERLOADED';
    this.level1CompletedThisRun = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.wave = 1;
    this.shake = 0;
    this.pulseWave = null;
    this.pearls = [];
    this.mines = [];
    this.barriers = [];
    this.barrierSpawnTimer = 5.5;
    this.particles = [];
    this.floatingTexts = [];
    this.player = new Player(this.bounds.w / 2, this.bounds.h / 2);

    this.pearlSpawnTimer = 0.2;
    this.mineSpawnTimer = 1.1;
    // Reset finale announcement on new game
    this.finaleAnnounced = false;
    this.nodePulseTimer = 2.6;
    this.nextPulseNode = 'A';
    this.nodePulseWaves = [];
    this.resetPinLock(true);
    this.tideTimer = this.tideInterval;
    this.tideDir = 1;
    this.tideStrength = 1;

    // Seed initial pearls so the arena feels alive immediately
    for (let i = 0; i < 6; i++) this.spawnPearl();
    this.spawnMine();
    this.syncUI();
  }

  continueNextLevel() {
    this.sound.ensureContext();
    this.level2Unlocked = true;
    this.wave = this.nextWaveTarget || this.wave + 1;
    this.timeRemaining = this.levelDuration;
    this.barrierSpawnTimer = 2.2;
    this.resetPinLock(false);
    this.state = 'playing';
    const label = this.wave >= 5 ? 'FINALE: CORE OVERDRIVE!' : `LEVEL ${this.wave} START`;
    this.floatingTexts.push(new FloatingText(this.bounds.w * 0.5, this.bounds.h * 0.28, label, COLORS.gold));
    this.sound.pulse();
    this.syncUI();
  }

  returnToMenu() {
    this.state = 'menu';
    this.syncUI();
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.syncUI();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.syncUI();
    }
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.ui.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  hitTestNode(x, y) {
    const isSmall = this.bounds.w < 640;
    const housingW = isSmall ? 34 : 52;
    const housingH = isSmall ? 78 : 112;
    const centerY = this.bounds.h * 0.5;
    const marginX = isSmall ? 8 : 18;
    const pad = 24;

    if (y >= centerY - housingH / 2 - pad && y <= centerY + housingH / 2 + pad) {
      if (x >= marginX - pad && x <= marginX + housingW + 40) return 'A';
      if (x >= this.bounds.w - marginX - housingW - 40 && x <= this.bounds.w - marginX + pad) return 'B';
    }
    return null;
  }

  flipPolarity() {
    const next = this.player.flipPolarity();
    this.sound.flip(next);
    this.spawnBurst(this.player.x, this.player.y, this.player.color(), 10, 120);
    this.syncUI();
  }

  resetPinLock(isStart = false) {
    if (isStart || this.wave === 1) {
      // Easy introductory 2-step sequence for Level 1
      this.pinLock.sequence = Math.random() < 0.5 ? ['A', 'B'] : ['B', 'A'];
      this.pinLock.progress = 0;
      return;
    }
    // Challenging finale (Level 5+): complex 5-6 step solenoid sequences
    const len = this.wave >= 5
      ? Math.min(6, 5 + (this.wave >= 7 ? 1 : 0))
      : Math.min(4, 3 + Math.floor((this.wave - 2) / 2));
    const seq = [];
    for (let i = 0; i < len; i++) {
      seq.push(Math.random() < 0.5 ? 'A' : 'B');
    }
    this.pinLock.sequence = seq;
    this.pinLock.progress = 0;
  }

  registerPinInput(nodeId) {
    const expected = this.pinLock.sequence[this.pinLock.progress];
    const centerX = this.bounds.w * 0.5;
    const panelY = this.bounds.h - (this.bounds.w < 720 ? 112 : 48);

    // Check if input is synced close to the timed magnetic pulse beat
    const timeToBeat = Math.min(this.nodePulseTimer, this.nodePulseInterval - this.nodePulseTimer);
    const isSynced = timeToBeat <= 0.9;

    if (nodeId === expected) {
      this.pinLock.progress += 1;
      const color = nodeId === 'A' ? COLORS.south : COLORS.north;
      this.spawnBurst(centerX, panelY, color, isSynced ? 14 : 8, isSynced ? 150 : 110);
      this.sound.collect(this.pinLock.progress + (isSynced ? 2 : 0), isSynced);

      if (isSynced) {
        this.player.pulseCharge = Math.min(100, this.player.pulseCharge + 10);
        this.addScore(150, centerX, panelY - 44, `SYNC ${nodeId} +150`, COLORS.gold);
      } else {
        this.floatingTexts.push(new FloatingText(centerX, panelY - 34, `LOCKED ${nodeId}`, color));
      }

      if (this.pinLock.progress >= this.pinLock.sequence.length) {
        this.pinLock.solvedFlash = 0.95;
        this.pinLock.statusText = 'UNLOCKED!';
        this.player.pulseCharge = Math.min(100, this.player.pulseCharge + 30);
        this.addScore(400, centerX, panelY - 26, 'SEQUENCE UNLOCKED +400', COLORS.gold);
        this.spawnBurst(centerX, panelY, COLORS.gold, 24, 220);
        this.nodePulseWaves.push({ x: centerX, y: panelY, r: 16, maxR: 150, life: 0.5, maxLife: 0.5, color: COLORS.gold });
        this.sound.collect(7, true);
        this.shake = Math.max(this.shake, 6);
        this.resetPinLock(false);
      } else {
        this.pinLock.statusText = isSynced ? 'IN SYNC!' : 'LOCKED';
      }
    } else {
      // Clear feedback for incorrect magnetic action (even on step 1)
      this.pinLock.errorFlash = 0.55;
      this.pinLock.statusText = `EXPECTED ${expected}`;
      this.pinLock.progress = 0;
      this.floatingTexts.push(new FloatingText(centerX, panelY - 34, `WRONG! NEED ${expected}`, COLORS.north));
      this.spawnBurst(centerX, panelY, COLORS.north, 10, 120);
      this.sound.mineCrash();
      this.shake = Math.max(this.shake, 3);
    }
  }

  fireNodePulse(nodeId) {
    const isA = nodeId === 'A';
    const polarity = isA ? POLARITY.SOUTH : POLARITY.NORTH;
    const color = isA ? COLORS.south : COLORS.north;
    const x = isA ? 82 : this.bounds.w - 82;
    const y = this.bounds.h * 0.5;
    const maxR = Math.min(340, Math.max(220, this.bounds.w * 0.34));

    // Visually kick the plunger forward smoothly
    if (isA) {
      this.plungerState.left = 1;
    } else {
      this.plungerState.right = 1;
    }

    this.nodePulseWaves.push({ x, y, r: 18, maxR, life: 0.7, maxLife: 0.7, color });
    this.spawnBurst(x, y, color, 16, 190);
    this.floatingTexts.push(new FloatingText(x + (isA ? 34 : -34), y - 62, `NODE ${nodeId} PULSE`, color));
    this.sound.repel();
    this.shake = Math.max(this.shake, 4.5);

    // Apply radial magnetic impulse to mines and matching pearls
    for (const m of this.mines) {
      const dx = m.x - x;
      const dy = m.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < maxR) {
        const force = (m.polarity === polarity ? 340 : -150) * (1 - dist / maxR);
        m.vx += (dx / dist) * force;
        m.vy += (dy / dist) * force;
      }
    }
    for (const p of this.pearls) {
      const dx = x - p.x;
      const dy = y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < maxR && (p.kind === polarity || p.kind === 'gold')) {
        const pull = 220 * (1 - dist / maxR);
        p.vx += (dx / dist) * pull;
        p.vy += (dy / dist) * pull;
      }
    }
  }

  triggerPulse() {
    if (this.player.pulseCharge < 100) return;
    this.player.pulseCharge = 0;
    this.pulseWave = {
      x: this.player.x,
      y: this.player.y,
      r: 20,
      maxR: CONFIG.pulse.radius,
      life: CONFIG.pulse.duration,
      color: this.player.color(),
    };
    this.shake = 10;
    this.sound.pulse();

    // Blast away mines & pull pearls inward
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      const dx = m.x - this.player.x;
      const dy = m.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < CONFIG.pulse.radius) {
        this.spawnBurst(m.x, m.y, m.color(), 12, 160);
        this.addScore(150, m.x, m.y, 'EMP +150', COLORS.gold);
        this.mines.splice(i, 1);
      }
    }
    this.syncUI();
  }

  addScore(points, x, y, label = null, color = COLORS.gold) {
    if (this.state !== 'playing' || this.player.shield <= 0 || this.timeRemaining <= 0) {
      return;
    }
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(CONFIG.storageKey, String(this.bestScore));
    }
    // Show victory screen after each completed level (keeping Level 2 locked until L1 complete)
    const nextWave = 1 + Math.floor(this.score / 1200);
    if (nextWave > this.wave) {
      if (this.wave === 1) {
        this.level1CompletedThisRun = true;
        this.level2Unlocked = true;
        localStorage.setItem('coral_solenoid_l2_unlocked_v1', 'true');
      }
      this.nextWaveTarget = nextWave;
      this.state = 'level_victory';
      this.sound.collect(7, true);
      this.syncUI();
      return;
    }
    if (this.wave >= 5 && !this.finaleAnnounced) {
      this.finaleAnnounced = true;
      this.floatingTexts.push(new FloatingText(this.bounds.w * 0.5, this.bounds.h * 0.3, 'FINALE: CORE OVERDRIVE!', COLORS.gold));
      this.shake = Math.max(this.shake, 10);
      this.sound.pulse();
    }
    if (label) {
      this.floatingTexts.push(new FloatingText(x, y, label, color));
    }
  }

  spawnBurst(x, y, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * speed;
      this.particles.push(new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, color, 2.5 + Math.random() * 2.5, 0.45 + Math.random() * 0.25));
    }
  }

  spawnEdgePosition() {
    const pad = 28;
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: Math.random() * this.bounds.w, y: pad };
    if (side === 1) return { x: this.bounds.w - pad, y: Math.random() * this.bounds.h };
    if (side === 2) return { x: Math.random() * this.bounds.w, y: this.bounds.h - pad };
    return { x: pad, y: Math.random() * this.bounds.h };
  }

  spawnPearl() {
    if (this.pearls.length >= 14) return;
    const pos = this.spawnEdgePosition();
    const angle = Math.atan2(this.bounds.h / 2 - pos.y, this.bounds.w / 2 - pos.x) + (Math.random() - 0.5) * 0.9;
    const spd = 45 + Math.random() * 55;
    const roll = Math.random();
    const kind = roll < 0.14 ? 'gold' : roll < 0.57 ? POLARITY.SOUTH : POLARITY.NORTH;
    this.pearls.push(new Pearl(pos.x, pos.y, Math.cos(angle) * spd, Math.sin(angle) * spd, kind));
  }

  resolveCircleRect(circle, rect, bounce = 0.7) {
    const halfW = rect.w / 2;
    const halfH = rect.h / 2;
    const cx = Math.max(rect.x - halfW, Math.min(circle.x, rect.x + halfW));
    const cy = Math.max(rect.y - halfH, Math.min(circle.y, rect.y + halfH));
    const dx = circle.x - cx;
    const dy = circle.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist >= circle.radius) return null;

    const nx = dist > 0.001 ? dx / dist : rect.vx >= 0 ? 1 : -1;
    const ny = dist > 0.001 ? dy / dist : 0;
    const overlap = circle.radius - dist;

    // Push object completely outside the barrier
    circle.x += nx * overlap;
    circle.y += ny * overlap;

    const vn = circle.vx * nx + circle.vy * ny;
    if (vn < 0) {
      circle.vx -= (1 + bounce) * vn * nx;
      circle.vy -= (1 + bounce) * vn * ny;
    }
    return { nx, ny, cx, cy };
  }

  resolveCircleStatic(circle, fixed, bounce = 0.7) {
    const dx = circle.x - fixed.x;
    const dy = circle.y - fixed.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const minDist = circle.radius + fixed.r;
    if (dist >= minDist) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = minDist - dist;
    circle.x += nx * overlap;
    circle.y += ny * overlap;

    const vn = circle.vx * nx + circle.vy * ny;
    if (vn < 0) {
      circle.vx -= (1 + bounce) * vn * nx;
      circle.vy -= (1 + bounce) * vn * ny;
    }
    return true;
  }

  spawnBarrier() {
    // Introductory Level 1 has no active tide barriers
    if (this.wave <= 1) return;
    // Finale (Level 5+): up to 3 faster moving calcifying tide barriers
    const maxBarriers = this.wave >= 5 ? 3 : 2;
    if (this.barriers.length >= maxBarriers) return;
    const dir = this.tideDir >= 0 ? 1 : -1;
    const width = 26;
    const height = Math.min(180, Math.max(105, this.bounds.h * 0.24));
    const startX = dir > 0 ? -width : this.bounds.w + width;
    const marginY = height * 0.65 + 75;
    const y = marginY + Math.random() * Math.max(40, this.bounds.h - marginY * 2);
    const speed = (105 + this.wave * (this.wave >= 5 ? 14 : 10)) * dir;
    this.barriers.push(new TideBarrier(startX, y, width, height, speed));
    this.sound.barrierWarn();
  }

  spawnMine() {
    const maxMines = this.wave === 1 ? 2 : Math.min(12, 3 + this.wave);
    if (this.mines.length >= maxMines) return;
    const pos = this.spawnEdgePosition();
    // Avoid spawning right on top of the player
    if (Math.hypot(pos.x - this.player.x, pos.y - this.player.y) < 150) return;

    const angle = Math.atan2(this.player.y - pos.y, this.player.x - pos.x) + (Math.random() - 0.5) * 0.6;
    const spd = 65 + this.wave * 10 + Math.random() * 35;
    const polarity = Math.random() < 0.5 ? POLARITY.SOUTH : POLARITY.NORTH;
    this.mines.push(new Mine(pos.x, pos.y, Math.cos(angle) * spd, Math.sin(angle) * spd, polarity));
  }

  update(dt) {
    this.time += dt;

    // Ambient bubbles always animate
    for (const b of this.bubbles) {
      b.update(dt, this.bounds.w, this.bounds.h, this.time);
    }

    if (this.state !== 'playing') return;

    this.elapsedTime += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.gameOverReason = "TIME'S UP!";
      this.state = 'gameover';
      this.sound.hit();
      this.syncUI();
      return;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    // Combo decay
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Periodic Ebb & Flood tidal current reversal (faster & stronger in Finale)
    const activeTideInterval = this.wave >= 5 ? 6.5 : this.tideInterval;
    this.tideTimer -= dt;
    if (this.tideTimer <= 0) {
      this.tideTimer = activeTideInterval;
      this.tideDir *= -1;
      const label = this.tideDir > 0 ? 'FLOOD CURRENT ⟶' : '⟵ EBB CURRENT';
      const color = this.tideDir > 0 ? COLORS.south : COLORS.north;
      this.floatingTexts.push(new FloatingText(this.bounds.w * 0.5, this.bounds.h * 0.24, label, color));
      this.sound.flip(this.tideDir > 0 ? POLARITY.SOUTH : POLARITY.NORTH);
    }
    this.tideStrength += (this.tideDir - this.tideStrength) * (1 - Math.exp(-2.2 * dt));
    const currentForce = this.tideStrength * (this.wave >= 5 ? 82 : 52); // px/s² horizontal push

    // Spawning
    this.pearlSpawnTimer -= dt;
    if (this.pearlSpawnTimer <= 0) {
      this.spawnPearl();
      this.pearlSpawnTimer = Math.max(0.55, 1.35 - this.wave * 0.06);
    }

    this.mineSpawnTimer -= dt;
    if (this.mineSpawnTimer <= 0) {
      this.spawnMine();
      this.mineSpawnTimer = Math.max(0.95, 2.4 - this.wave * 0.14);
    }

    this.barrierSpawnTimer -= dt;
    if (this.barrierSpawnTimer <= 0) {
      this.spawnBarrier();
      this.barrierSpawnTimer = Math.max(4.5, 8.5 - this.wave * 0.35);
    }

    // Player update (keyboard + touch joystick + tidal current)
    this.player.vx += currentForce * 0.85 * dt;
    if (this.touchStick.active && Math.hypot(this.touchStick.dx, this.touchStick.dy) > 0.08) {
      this.player.vx += this.touchStick.dx * CONFIG.player.accel * dt;
      this.player.vy += this.touchStick.dy * CONFIG.player.accel * dt;
    }
    this.player.update(dt, this.input, this.bounds);

    // Smoothly animate controllable 2-node magnetic plungers
    const targetLeft = this.input.plungerA ? 1 : 0;
    const targetRight = this.input.plungerB ? 1 : 0;
    const lerpRate = 1 - Math.exp(-12 * dt);
    this.plungerState.left += (targetLeft - this.plungerState.left) * lerpRate;
    this.plungerState.right += (targetRight - this.plungerState.right) * lerpRate;

    // Timed magnetic pulse cycle activating Node A and Node B alternately
    this.nodePulseTimer -= dt;
    if (this.nodePulseTimer <= 0) {
      this.nodePulseTimer = this.nodePulseInterval;
      this.fireNodePulse(this.nextPulseNode);
      this.nextPulseNode = this.nextPulseNode === 'A' ? 'B' : 'A';
    }

    // Update expanding node pulse visual waves
    for (let i = this.nodePulseWaves.length - 1; i >= 0; i--) {
      const nw = this.nodePulseWaves[i];
      nw.life -= dt;
      const progress = 1 - Math.max(0, nw.life / nw.maxLife);
      nw.r = 18 + progress * nw.maxR;
      if (nw.life <= 0) this.nodePulseWaves.splice(i, 1);
    }

    if (this.pinLock.solvedFlash > 0) this.pinLock.solvedFlash = Math.max(0, this.pinLock.solvedFlash - dt);
    if (this.pinLock.errorFlash > 0) this.pinLock.errorFlash = Math.max(0, this.pinLock.errorFlash - dt);

    // Apply magnetic force from activated plungers to pearls and mines
    const nodeY = this.bounds.h * 0.5;
    if (this.plungerState.left > 0.25) {
      const tipX = 70 + this.plungerState.left * 95;
      for (const m of this.mines) {
        const dx = m.x - tipX;
        const dy = m.y - nodeY;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220) {
          const push = (m.polarity === POLARITY.SOUTH ? 680 : -320) * this.plungerState.left * (1 - dist / 220);
          m.vx += (dx / dist) * push * dt;
          m.vy += (dy / dist) * push * dt;
        }
      }
      for (const p of this.pearls) {
        const dx = tipX - p.x;
        const dy = nodeY - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220 && (p.kind === POLARITY.SOUTH || p.kind === 'gold')) {
          const pull = 360 * this.plungerState.left * (1 - dist / 220);
          p.vx += (dx / dist) * pull * dt;
          p.vy += (dy / dist) * pull * dt;
        }
      }
    }
    if (this.plungerState.right > 0.25) {
      const tipX = this.bounds.w - 70 - this.plungerState.right * 95;
      for (const m of this.mines) {
        const dx = m.x - tipX;
        const dy = m.y - nodeY;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220) {
          const push = (m.polarity === POLARITY.NORTH ? 680 : -320) * this.plungerState.right * (1 - dist / 220);
          m.vx += (dx / dist) * push * dt;
          m.vy += (dy / dist) * push * dt;
        }
      }
      for (const p of this.pearls) {
        const dx = tipX - p.x;
        const dy = nodeY - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 220 && (p.kind === POLARITY.NORTH || p.kind === 'gold')) {
          const pull = 360 * this.plungerState.right * (1 - dist / 220);
          p.vx += (dx / dist) * pull * dt;
          p.vy += (dy / dist) * pull * dt;
        }
      }
    }

    // Pulse wave animation
    if (this.pulseWave) {
      this.pulseWave.life -= dt;
      const progress = 1 - Math.max(0, this.pulseWave.life / CONFIG.pulse.duration);
      this.pulseWave.r = 20 + progress * this.pulseWave.maxR;
      if (this.pulseWave.life <= 0) this.pulseWave = null;
    }

    // Pearls physics & magnetic attraction
    for (let i = this.pearls.length - 1; i >= 0; i--) {
      const p = this.pearls[i];
      const dx = this.player.x - p.x;
      const dy = this.player.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist < CONFIG.player.magnetRadius) {
        const strength = (1 - dist / CONFIG.player.magnetRadius);
        const nx = dx / dist;
        const ny = dy / dist;
        if (p.kind === 'gold' || p.kind === this.player.polarity) {
          // Attract!
          const pull = (p.kind === 'gold' ? 680 : 620) * strength;
          p.vx += nx * pull * dt;
          p.vy += ny * pull * dt;
        } else {
          // Repel opposite pearls gently
          const push = 360 * strength;
          p.vx -= nx * push * dt;
          p.vy -= ny * push * dt;
        }
      }

      p.vx += currentForce * 0.65 * dt;
      p.update(dt, this.bounds);

      // Collect
      if (dist < this.player.radius + p.radius + 4) {
        const isGold = p.kind === 'gold';
        if (isGold || p.kind === this.player.polarity) {
          this.combo = Math.min(CONFIG.combo.maxMultiplier, this.combo + 1);
          this.comboTimer = CONFIG.combo.window;
          const basePts = isGold ? 200 : 100;
          const earned = basePts * this.combo;
          this.player.pulseCharge = Math.min(
            100,
            this.player.pulseCharge + (isGold ? CONFIG.pulse.chargePerGold : CONFIG.pulse.chargePerPearl)
          );
          this.addScore(earned, p.x, p.y, `+${earned}`, p.color());
          this.spawnBurst(p.x, p.y, p.color(), isGold ? 16 : 9, 140);
          this.sound.collect(this.combo, isGold);
        } else {
          // Minor bump if forced into opposite pearl
          this.spawnBurst(p.x, p.y, p.color(), 6, 90);
        }
        this.pearls.splice(i, 1);
        continue;
      }

      if (p.life <= 0) this.pearls.splice(i, 1);
    }

    // Mines physics & magnetic defense
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      const dx = this.player.x - m.x;
      const dy = this.player.y - m.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist < CONFIG.player.magnetRadius) {
        const strength = 1 - dist / CONFIG.player.magnetRadius;
        const nx = dx / dist;
        const ny = dy / dist;
        if (m.polarity === this.player.polarity) {
          // Matching polarity REPELS mines!
          const push = 780 * strength;
          m.vx -= nx * push * dt;
          m.vy -= ny * push * dt;
          if (m.repelledTimer <= 0 && dist < 110) {
            m.repelledTimer = 0.8;
            this.sound.repel();
          }
        } else {
          // Opposite polarity pulls mines in dangerously
          const pull = 300 * strength;
          m.vx += nx * pull * dt;
          m.vy += ny * pull * dt;
        }
      }

      m.vx += currentForce * 0.55 * dt;
      m.update(dt, this.bounds);

      // Player collision
      if (dist < this.player.radius + m.radius - 2) {
        if (this.player.invulnTimer <= 0) {
          this.player.shield -= 1;
          this.player.invulnTimer = CONFIG.player.invulnTime;
          this.combo = 1;
          this.shake = 14;
          this.sound.hit();
          this.spawnBurst(this.player.x, this.player.y, COLORS.north, 20, 220);
          this.mines.splice(i, 1);

          if (this.player.shield <= 0) {
            this.state = 'gameover';
          }
          this.syncUI();
          continue;
        }
      }
    }

    // Mine-vs-mine collisions (chain knockouts!)
    for (let i = this.mines.length - 1; i >= 0; i--) {
      for (let j = i - 1; j >= 0; j--) {
        const a = this.mines[i];
        const b = this.mines[j];
        if (!a || !b) continue;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < a.radius + b.radius) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          this.spawnBurst(mx, my, COLORS.gold, 18, 200);
          this.addScore(250, mx, my, 'CRASH +250', COLORS.gold);
          this.sound.mineCrash();
          this.shake = 7;
          this.mines.splice(i, 1);
          this.mines.splice(j, 1);
          break;
        }
      }
    }

    // Update moving calcifying tide barriers & resolve collisions (prevent overlapping)
    for (let i = this.barriers.length - 1; i >= 0; i--) {
      const b = this.barriers[i];
      b.update(dt);
      if (b.isActive()) {
        // Player vs Barrier (positional separation + damage)
        const hitPlayer = this.resolveCircleRect(this.player, b, 0.4);
        if (hitPlayer) {
          this.player.vx += hitPlayer.nx * 240;
          this.player.vy += hitPlayer.ny * 140;
          if (this.player.invulnTimer <= 0) {
            this.player.shield -= 1;
            this.player.invulnTimer = CONFIG.player.invulnTime;
            this.combo = 1;
            this.shake = 14;
            this.sound.barrierHit();
            this.spawnBurst(hitPlayer.cx, hitPlayer.cy, COLORS.gold, 16, 180);
            if (this.player.shield <= 0) {
              this.state = 'gameover';
            }
            this.syncUI();
          }
        }

        // Pearls vs Barrier (solid bounce, no overlap)
        for (const p of this.pearls) {
          this.resolveCircleRect(p, b, 0.75);
        }

        // Mines vs Barrier (solid bounce, no overlap)
        for (const m of this.mines) {
          const hitMine = this.resolveCircleRect(m, b, 0.85);
          if (hitMine && m.repelledTimer <= 0) {
            this.spawnBurst(hitMine.cx, hitMine.cy, COLORS.gold, 5, 80);
          }
        }
      }
      if (b.isOffscreen(this.bounds)) {
        this.barriers.splice(i, 1);
      }
    }

    // Plunger head caps vs Player, Pearls, and Mines (solid contact, no overlap)
    const isSmall = this.bounds.w < 640;
    const housingW = isSmall ? 34 : 52;
    const marginX = isSmall ? 8 : 18;
    const capR = isSmall ? 9 : 12;
    const extA = (isSmall ? 14 : 26) + (this.plungerState.left > 0.1 ? 10 : 4) + this.plungerState.left * (isSmall ? 52 : 92);
    const extB = (isSmall ? 14 : 26) + (this.plungerState.right > 0.1 ? 10 : 4) + this.plungerState.right * (isSmall ? 52 : 92);
    const plungerCaps = [
      { x: marginX + housingW + extA, y: this.bounds.h * 0.5, r: capR },
      { x: this.bounds.w - marginX - housingW - extB, y: this.bounds.h * 0.5, r: capR },
    ];
    for (const cap of plungerCaps) {
      this.resolveCircleStatic(this.player, cap, 0.5);
      for (const p of this.pearls) this.resolveCircleStatic(p, cap, 0.8);
      for (const m of this.mines) this.resolveCircleStatic(m, cap, 0.9);
    }

    // Prevent pearl-to-pearl overlap
    for (let i = 0; i < this.pearls.length; i++) {
      for (let j = i + 1; j < this.pearls.length; j++) {
        const a = this.pearls[i];
        const b = this.pearls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = a.radius + b.radius + 2;
        if (dist < minDist) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    // Particles & floating text
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.syncUI();
  }

  render() {
    const ctx = this.ctx;
    const { w, h } = this.bounds;

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    // Bioluminescent underwater reef backdrop (rocks, kelp, glowing corals, solenoid pylons, spores)
    this.reef.draw(ctx, this.time, this.tideStrength);

    // Subtle Ebb / Flood current badge during gameplay
    if (this.state === 'playing') {
      const isFlood = this.tideDir > 0;
      const color = isFlood ? COLORS.south : COLORS.north;
      const progress = 1 - Math.max(0, this.tideTimer / this.tideInterval);
      const bx = w * 0.5;
      const by = w < 720 ? 114 : 84;
      ctx.save();
      ctx.fillStyle = 'rgba(5, 25, 41, 0.75)';
      ctx.strokeStyle = isFlood ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 107, 107, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx - 68, by - 11, 136, 22, 11);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isFlood ? 'FLOOD TIDE ⟶' : '⟵ EBB TIDE', bx, by - 1);

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(bx - 52, by + 7, 104 * progress, 2.5);
      ctx.restore();
    }

    // 2-Node Magnetic Solenoid System with connected animated plungers & timed pulse indicator
    const pulseProgress = 1 - Math.max(0, Math.min(1, this.nodePulseTimer / this.nodePulseInterval));
    this.reef.drawSolenoidNodes(
      ctx,
      this.time,
      this.state !== 'menu' ? this.player : null,
      this.plungerState,
      { next: this.nextPulseNode, progress: pulseProgress }
    );

    // Expanding timed node pulse shockwaves
    for (const nw of this.nodePulseWaves) {
      const a = Math.max(0, nw.life / nw.maxLife);
      ctx.save();
      ctx.beginPath();
      ctx.arc(nw.x, nw.y, nw.r, 0, Math.PI * 2);
      ctx.strokeStyle = nw.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 4.5 * a + 1.5;
      ctx.shadowColor = nw.color;
      ctx.shadowBlur = 16;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nw.x, nw.y, nw.r * 0.72, 0, Math.PI * 2);
      ctx.globalAlpha = a * 0.35;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Interactive pin-lock panel showing magnetic pulse sequence
    if (this.state !== 'menu') {
      this.reef.drawPinLocks(ctx, this.time, this.pinLock);
    }

    ctx.restore();
    }

    // Ambient bubbles
    for (const b of this.bubbles) b.draw(ctx);

    // EMP pulse ring
    if (this.pulseWave) {
      const a = Math.max(0, this.pulseWave.life / CONFIG.pulse.duration);
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.pulseWave.x, this.pulseWave.y, this.pulseWave.r, 0, Math.PI * 2);
      ctx.strokeStyle = this.pulseWave.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 6 * a + 2;
      ctx.stroke();
      // Interactive pin-lock panel showing magnetic pulse sequence
    if (this.state !== 'menu') {
      this.reef.drawPinLocks(ctx, this.time, this.pinLock);
    }

    ctx.restore();
    }

    // Entities
    for (const b of this.barriers) b.draw(ctx, this.time, this.bounds);
    for (const p of this.pearls) p.draw(ctx, this.time);
    for (const m of this.mines) m.draw(ctx);
    if (this.state !== 'menu') {
      this.player.draw(ctx, this.time);
    }
    for (const pt of this.particles) pt.draw(ctx);
    for (const ft of this.floatingTexts) ft.draw(ctx);

    // Subtle virtual joystick indicator on touch devices
    if (this.touchStick.active && this.state === 'playing') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.touchStick.startX, this.touchStick.startY, 46, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.touchStick.x, this.touchStick.y, 18, 0, Math.PI * 2);
      ctx.fillStyle = this.player.glow();
      ctx.fill();
      ctx.strokeStyle = this.player.color();
      ctx.lineWidth = 2;
      ctx.stroke();
      // Interactive pin-lock panel showing magnetic pulse sequence
    if (this.state !== 'menu') {
      this.reef.drawPinLocks(ctx, this.time, this.pinLock);
    }

    ctx.restore();
    }

    // Interactive pin-lock panel showing magnetic pulse sequence
    if (this.state !== 'menu') {
      this.reef.drawPinLocks(ctx, this.time, this.pinLock);
    }

    ctx.restore();
  }

  syncUI() {
    this.ui.scoreValue.textContent = String(this.score);
    this.ui.comboValue.textContent = `x${this.combo}`;
    this.ui.waveValue.textContent = String(this.wave);
    this.ui.startBest.textContent = String(this.bestScore);

    if (this.ui.timerValue) {
      const totalSec = Math.ceil(Math.max(0, this.timeRemaining || 0));
      const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
      const secs = String(totalSec % 60).padStart(2, '0');
      this.ui.timerValue.textContent = `${mins}:${secs}`;
    }

    if (this.ui.hudTideValue) {
      const isFlood = this.tideDir >= 0;
      this.ui.hudTideValue.textContent = isFlood ? 'FLOOD ⟶' : '⟵ EBB';
      this.ui.hudTideValue.className = `hud-pill ${isFlood ? 'tide-flood' : 'tide-ebb'}`;
    }

    if (this.ui.hudPinValue) {
      this.ui.hudPinValue.textContent = `PIN ${this.pinLock.progress}/${this.pinLock.sequence.length}`;
    }

    // Live Objectives panel updates automatically
    if (this.ui.objectivesPanel) {
      this.ui.objectivesPanel.classList.toggle('hidden', this.state !== 'playing');
    }
    if (this.ui.objSequence) {
      this.ui.objSequence.innerHTML = '';
      this.pinLock.sequence.forEach((node, idx) => {
        const chip = document.createElement('span');
        const cls = node === 'A' ? 'a' : 'b';
        const stateCls = idx < this.pinLock.progress ? 'done' : idx === this.pinLock.progress ? 'next' : '';
        chip.className = `obj-step ${cls} ${stateCls}`;
        chip.textContent = node;
        this.ui.objSequence.appendChild(chip);
      });
    }
    if (this.ui.objNodeA) {
      this.ui.objNodeA.className = `obj-node ${this.plungerState.left > 0.25 ? 'active-a' : ''}`;
    }
    if (this.ui.objNodeB) {
      this.ui.objNodeB.className = `obj-node ${this.plungerState.right > 0.25 ? 'active-b' : ''}`;
    }

    const pct = Math.floor(this.player.pulseCharge);
    this.ui.chargeFill.style.width = `${pct}%`;
    this.ui.chargeLabel.textContent = pct >= 100 ? 'PULSE READY [E]' : `PULSE ${pct}%`;

    const isSouth = this.player.polarity === POLARITY.SOUTH;
    this.ui.polarityBadge.className = `polarity-badge ${isSouth ? 'south' : 'north'}`;
    this.ui.polarityText.textContent = isSouth ? 'SOUTH (CYAN)' : 'NORTH (CORAL)';

    // Shield pips
    this.ui.shieldPips.innerHTML = '';
    for (let i = 0; i < CONFIG.player.maxShield; i++) {
      const pip = document.createElement('span');
      pip.className = i < this.player.shield ? 'shield-pip' : 'shield-pip empty';
      this.ui.shieldPips.appendChild(pip);
    }

    // Screen visibility
    this.ui.hud.classList.toggle('hidden', this.state === 'menu');
    this.ui.startScreen.classList.toggle('hidden', this.state !== 'menu');
    this.ui.pauseScreen.classList.toggle('hidden', this.state !== 'paused');
    if (this.ui.levelVictoryScreen) {
      this.ui.levelVictoryScreen.classList.toggle('hidden', this.state !== 'level_victory');
      if (this.state === 'level_victory') {
        const totalSec = Math.ceil(Math.max(0, this.timeRemaining || 0));
        const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
        const secs = String(totalSec % 60).padStart(2, '0');
        if (this.ui.victoryEyebrow) this.ui.victoryEyebrow.textContent = `LEVEL ${this.wave} COMPLETE`;
        if (this.ui.victorySubtitle) {
          this.ui.victorySubtitle.textContent =
            this.wave === 1
              ? 'Level 2 is now unlocked with active calcifying tide barriers!'
              : `Sector ${this.wave} stabilized. Proceed to Level ${this.wave + 1}?`;
        }
        if (this.ui.victoryStatus) this.ui.victoryStatus.textContent = 'CLEAR';
        if (this.ui.victoryTime) this.ui.victoryTime.textContent = `${mins}:${secs}`;
        if (this.ui.victoryLives) this.ui.victoryLives.textContent = `${this.player.shield}/${CONFIG.player.maxShield}`;
      }
    }
    if (this.ui.levelLockStatus) {
      this.ui.levelLockStatus.textContent = this.level2Unlocked ? 'Level 2: Unlocked' : 'Level 2: Locked';
    }
    this.ui.gameOverScreen.classList.toggle('hidden', this.state !== 'gameover');
    if (this.ui.mobileControls) {
      this.ui.mobileControls.classList.toggle('hidden', this.state !== 'playing');
    }
    if (this.ui.mobilePulseBtn) {
      this.ui.mobilePulseBtn.classList.toggle('ready', pct >= 100);
    }

    if (this.state === 'gameover') {
      if (this.ui.gameOverEyebrow) {
        this.ui.gameOverEyebrow.textContent = this.player.shield <= 0 ? 'OUT OF LIVES' : (this.gameOverReason || 'COIL OVERLOADED');
      }
      this.ui.finalScore.textContent = String(this.score);
      this.ui.finalBest.textContent = String(this.bestScore);
      this.ui.finalWave.textContent = String(this.wave);
    }
  }

  startLoop() {
    this.lastFrame = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
