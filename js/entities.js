// Game entity definitions for Coral Solenoid

class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = CONFIG.player.radius;
    this.polarity = POLARITY.SOUTH;
    this.shield = CONFIG.player.maxShield;
    this.invulnTimer = 0;
    this.pulseCharge = 0;
    this.angle = 0;
    this.trail = [];
  }

  flipPolarity() {
    this.polarity = this.polarity === POLARITY.SOUTH ? POLARITY.NORTH : POLARITY.SOUTH;
    return this.polarity;
  }

  color() {
    return this.polarity === POLARITY.SOUTH ? COLORS.south : COLORS.north;
  }

  glow() {
    return this.polarity === POLARITY.SOUTH ? COLORS.southGlow : COLORS.northGlow;
  }

  update(dt, input, bounds) {
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;

    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      ax /= len;
      ay /= len;
      this.vx += ax * CONFIG.player.accel * dt;
      this.vy += ay * CONFIG.player.accel * dt;
    }

    const damping = Math.pow(CONFIG.player.drag, dt * 60);
    this.vx *= damping;
    this.vy *= damping;

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > CONFIG.player.maxSpeed) {
      const s = CONFIG.player.maxSpeed / speed;
      this.vx *= s;
      this.vy *= s;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const pad = this.radius + 8;
    if (this.x < pad) {
      this.x = pad;
      this.vx *= -0.45;
    } else if (this.x > bounds.w - pad) {
      this.x = bounds.w - pad;
      this.vx *= -0.45;
    }
    if (this.y < pad) {
      this.y = pad;
      this.vy *= -0.45;
    } else if (this.y > bounds.h - pad) {
      this.y = bounds.h - pad;
      this.vy *= -0.45;
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    this.angle += dt * (2.6 + speed * 0.008);
    this.trail.push({ x: this.x, y: this.y, color: this.color() });
    if (this.trail.length > 14) {
      this.trail.shift();
    }
  }

  draw(ctx, time) {
    const color = this.color();
    const glow = this.glow();

    // Soft magnetic field ring
    const fieldPulse = 1 + Math.sin(time * 4.5) * 0.04;
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, CONFIG.player.magnetRadius * fieldPulse, 0, Math.PI * 2);
    ctx.strokeStyle = this.polarity === POLARITY.SOUTH
      ? 'rgba(56, 189, 248, 0.14)'
      : 'rgba(255, 107, 107, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 10]);
    ctx.lineDashOffset = -time * 28 * (this.polarity === POLARITY.SOUTH ? 1 : -1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Motion trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = (i / this.trail.length) * 0.28;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.radius * (i / this.trail.length) * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = t.color;
      ctx.globalAlpha = alpha;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Blink during invulnerability
    if (this.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // Outer halo
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, this.radius * 2.1);
    grad.addColorStop(0, glow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Rotating solenoid coil arcs
    ctx.rotate(this.angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    for (let i = 0; i < 2; i++) {
      const start = i * Math.PI + 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5, start, start + Math.PI - 0.7);
      ctx.stroke();
    }

    // Core shell
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#072438';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();

    // Inner pole symbol
    ctx.rotate(-this.angle);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.polarity === POLARITY.SOUTH ? 'S' : 'N', 0, 0.5);

    ctx.restore();
  }
}

class Pearl {
  constructor(x, y, vx, vy, kind) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.kind = kind; // 'south' | 'north' | 'gold'
    this.radius = kind === 'gold' ? 12 : 10;
    this.life = 14;
    this.phase = Math.random() * Math.PI * 2;
  }

  color() {
    if (this.kind === 'gold') return COLORS.gold;
    return this.kind === POLARITY.SOUTH ? COLORS.south : COLORS.north;
  }

  update(dt, bounds) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gentle bounce off edges
    if (this.x < 18 || this.x > bounds.w - 18) this.vx *= -0.9;
    if (this.y < 18 || this.y > bounds.h - 18) this.vy *= -0.9;
    this.x = Math.max(18, Math.min(bounds.w - 18, this.x));
    this.y = Math.max(18, Math.min(bounds.h - 18, this.y));
  }

  draw(ctx, time) {
    const color = this.color();
    const pulse = 1 + Math.sin(time * 5 + this.phase) * 0.1;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(pulse, pulse);

    ctx.shadowColor = color;
    ctx.shadowBlur = this.kind === 'gold' ? 18 : 12;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Specular pearl glint
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(-this.radius * 0.3, -this.radius * 0.3, this.radius * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();

    ctx.restore();
  }
}

class Mine {
  constructor(x, y, vx, vy, polarity) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.polarity = polarity;
    this.radius = 16;
    this.rot = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 1.8;
    this.repelledTimer = 0;
  }

  color() {
    return this.polarity === POLARITY.SOUTH ? COLORS.south : COLORS.north;
  }

  update(dt, bounds) {
    this.rot += this.rotSpeed * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.repelledTimer > 0) this.repelledTimer -= dt;

    // Gentle speed cap
    const spd = Math.hypot(this.vx, this.vy);
    const maxSpd = this.repelledTimer > 0 ? 440 : 210;
    if (spd > maxSpd) {
      this.vx = (this.vx / spd) * maxSpd;
      this.vy = (this.vy / spd) * maxSpd;
    }

    if (this.x < 20 || this.x > bounds.w - 20) this.vx *= -1;
    if (this.y < 20 || this.y > bounds.h - 20) this.vy *= -1;
    this.x = Math.max(20, Math.min(bounds.w - 20, this.x));
    this.y = Math.max(20, Math.min(bounds.h - 20, this.y));
  }

  draw(ctx) {
    const color = this.color();
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);

    // Spikes
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    const spikes = 8;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (this.radius - 3), Math.sin(a) * (this.radius - 3));
      ctx.lineTo(Math.cos(a) * (this.radius + 7), Math.sin(a) * (this.radius + 7));
      ctx.stroke();
    }

    // Core
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.stroke();

    // Inner dot
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.polarity === POLARITY.SOUTH ? 'S' : 'N', 0, 0.5);

    ctx.restore();
  }
}

class Particle {
  constructor(x, y, vx, vy, color, size = 3, life = 0.5) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
  }

  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * a, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class FloatingText {
  constructor(x, y, text, color) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.85;
    this.maxLife = 0.85;
  }

  update(dt) {
    this.life -= dt;
    this.y -= 42 * dt;
  }

  draw(ctx) {
    const a = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = this.color;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

class AmbientBubble {
  constructor(w, h) {
    this.reset(w, h, true);
  }

  reset(w, h, randomY = false) {
    this.x = Math.random() * w;
    this.y = randomY ? Math.random() * h : h + 16;
    this.r = 1.5 + Math.random() * 4.5;
    this.vy = 18 + Math.random() * 34;
    this.sway = Math.random() * Math.PI * 2;
    this.alpha = 0.08 + Math.random() * 0.16;
  }

  update(dt, w, h, time) {
    this.y -= this.vy * dt;
    this.x += Math.sin(time * 1.4 + this.sway) * 10 * dt;
    if (this.y < -12) this.reset(w, h, false);
  }

  draw(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(186, 230, 253, ${this.alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle specular glint matching the reef lighting
    if (this.r > 2.2) {
      ctx.beginPath();
      ctx.arc(this.x - this.r * 0.32, this.y - this.r * 0.32, this.r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha * 1.4})`;
      ctx.fill();
    }
    ctx.restore();
  }
}

class TideBarrier {
  constructor(x, y, width, height, vx) {
    this.x = x;
    this.y = y;
    this.w = width;
    this.h = height;
    this.vx = vx;
    this.warningTimer = 1.1;
    this.phase = Math.random() * Math.PI * 2;
  }

  isActive() {
    return this.warningTimer <= 0;
  }

  isOffscreen(bounds) {
    return this.x + this.w < -80 || this.x - this.w > bounds.w + 80;
  }

  update(dt) {
    if (this.warningTimer > 0) {
      this.warningTimer = Math.max(0, this.warningTimer - dt);
      return;
    }
    this.x += this.vx * dt;
  }

  draw(ctx, time, bounds) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 8 + this.phase);

    if (!this.isActive()) {
      // Glowing pre-arrival warning lane
      const warnX = this.vx > 0 ? 18 : bounds.w - 18;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.35 + pulse * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(0, this.y);
      ctx.lineTo(bounds.w, this.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning diamond marker on incoming edge
      ctx.translate(warnX, this.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.25 + pulse * 0.5})`;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();
      return;
    }

    const left = this.x - this.w / 2;
    const top = this.y - this.h / 2;

    ctx.save();
    // Outer warning aura
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 12 + pulse * 10;

    // Calcified crystalline body
    const grad = ctx.createLinearGradient(left, top, left + this.w, top + this.h);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.roundRect(left, top, this.w, this.h, 8);
    ctx.fill();
    ctx.stroke();

    // Glowing diagonal warning stripes
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255, 107, 107, ${0.32 + pulse * 0.35})`;
    const stripes = 3;
    for (let i = 0; i < stripes; i++) {
      const sy = top + 14 + i * ((this.h - 28) / Math.max(1, stripes - 1));
      ctx.beginPath();
      ctx.roundRect(left + 5, sy - 4, this.w - 10, 8, 3);
      ctx.fill();
    }

    // End-cap caution nodes
    ctx.fillStyle = COLORS.gold;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, top + 6, 4.5, 0, Math.PI * 2);
    ctx.arc(this.x, top + this.h - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
