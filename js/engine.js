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
    this.bestScore = Number(localStorage.getItem(CONFIG.storageKey) || 0);
    this.combo = 1;
    this.comboTimer = 0;
    this.wave = 1;

    this.shake = 0;
    this.pulseWave = null;

    this.pearlSpawnTimer = 0;
    this.mineSpawnTimer = 0;

    this.input = { left: false, right: false, up: false, down: false };
    this.player = new Player(this.bounds.w / 2, this.bounds.h / 2);
    this.pearls = [];
    this.mines = [];
    this.particles = [];
    this.floatingTexts = [];
    this.bubbles = Array.from({ length: 34 }, () => new AmbientBubble(this.bounds.w, this.bounds.h));
    this.corals = [];

    this.resize();
    this.bindEvents();
    this.syncUI();
    this.startLoop();
  }

  buildCorals() {
    this.corals = [];
    const count = Math.max(8, Math.floor(this.bounds.w / 140));
    for (let i = 0; i < count; i++) {
      this.corals.push({
        x: (i + 0.5) * (this.bounds.w / count) + (Math.random() - 0.5) * 45,
        h: 65 + Math.random() * 110,
        w: 22 + Math.random() * 28,
        hue: i % 2 === 0 ? 'rgba(56, 189, 248, 0.08)' : 'rgba(255, 107, 107, 0.075)',
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.bounds.w = window.innerWidth;
    this.bounds.h = window.innerHeight;
    this.canvas.width = Math.floor(this.bounds.w * dpr);
    this.canvas.height = Math.floor(this.bounds.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.buildCorals();
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') this.input.right = true;
      if (code === 'KeyW' || code === 'ArrowUp') this.input.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') this.input.down = true;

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
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing') return;
      this.sound.ensureContext();
      if (e.button === 0) this.flipPolarity();
      if (e.button === 2) this.triggerPulse();
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  startGame() {
    this.sound.ensureContext();
    this.state = 'playing';
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.wave = 1;
    this.shake = 0;
    this.pulseWave = null;
    this.pearls = [];
    this.mines = [];
    this.particles = [];
    this.floatingTexts = [];
    this.player = new Player(this.bounds.w / 2, this.bounds.h / 2);

    this.pearlSpawnTimer = 0.2;
    this.mineSpawnTimer = 1.1;

    // Seed initial pearls so the arena feels alive immediately
    for (let i = 0; i < 6; i++) this.spawnPearl();
    this.spawnMine();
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

  flipPolarity() {
    const next = this.player.flipPolarity();
    this.sound.flip(next);
    this.spawnBurst(this.player.x, this.player.y, this.player.color(), 10, 120);
    this.syncUI();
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
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(CONFIG.storageKey, String(this.bestScore));
    }
    this.wave = 1 + Math.floor(this.score / 1200);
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

  spawnMine() {
    const maxMines = Math.min(12, 3 + this.wave);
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

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    // Combo decay
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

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

    // Player update
    this.player.update(dt, this.input, this.bounds);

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

    // Deep ocean backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#072a40');
    bg.addColorStop(0.55, '#041a2b');
    bg.addColorStop(1, '#020d17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle light shafts from surface
    for (let i = 0; i < 4; i++) {
      const rx = w * (0.15 + i * 0.24) + Math.sin(this.time * 0.35 + i) * 35;
      const beam = ctx.createLinearGradient(rx, 0, rx + 70, h * 0.8);
      beam.addColorStop(0, 'rgba(125, 211, 252, 0.065)');
      beam.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(rx - 40, 0);
      ctx.lineTo(rx + 60, 0);
      ctx.lineTo(rx + 180, h);
      ctx.lineTo(rx - 10, h);
      ctx.closePath();
      ctx.fill();
    }

    // Swaying coral silhouettes along the seafloor
    for (const c of this.corals) {
      const sway = Math.sin(this.time * 1.1 + c.phase) * 10;
      ctx.fillStyle = c.hue;
      ctx.beginPath();
      ctx.moveTo(c.x - c.w, h);
      ctx.quadraticCurveTo(c.x - c.w * 0.4, h - c.h * 0.6, c.x + sway, h - c.h);
      ctx.quadraticCurveTo(c.x + c.w * 0.5, h - c.h * 0.55, c.x + c.w, h);
      ctx.closePath();
      ctx.fill();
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
      ctx.restore();
    }

    // Entities
    for (const p of this.pearls) p.draw(ctx, this.time);
    for (const m of this.mines) m.draw(ctx);
    if (this.state !== 'menu') {
      this.player.draw(ctx, this.time);
    }
    for (const pt of this.particles) pt.draw(ctx);
    for (const ft of this.floatingTexts) ft.draw(ctx);

    ctx.restore();
  }

  syncUI() {
    this.ui.scoreValue.textContent = String(this.score);
    this.ui.comboValue.textContent = `x${this.combo}`;
    this.ui.waveValue.textContent = String(this.wave);
    this.ui.startBest.textContent = String(this.bestScore);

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
    this.ui.gameOverScreen.classList.toggle('hidden', this.state !== 'gameover');

    if (this.state === 'gameover') {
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
