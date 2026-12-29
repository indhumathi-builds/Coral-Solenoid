// Procedural bioluminescent underwater reef background & props for Coral Solenoid

class ReefEnvironment {
  constructor(bounds) {
    this.bounds = bounds;
    this.backRidge = [];
    this.frontRidge = [];
    this.rocks = [];
    this.kelp = [];
    this.corals = [];
    this.structures = [];
    this.spores = [];
    this.build(bounds.w, bounds.h);
  }

  build(w, h) {
    this.bounds = { w, h };
    this.backRidge = this.makeRidge(w, h * 0.78, 38, 12);
    this.frontRidge = this.makeRidge(w, h * 0.89, 26, 16);

    // Layered seabed rocks
    this.rocks = [];
    const rockCount = Math.max(6, Math.floor(w / 180));
    for (let i = 0; i < rockCount; i++) {
      this.rocks.push({
        x: (i + 0.3 + Math.random() * 0.4) * (w / rockCount),
        y: h - 18 - Math.random() * 36,
        rx: 34 + Math.random() * 44,
        ry: 16 + Math.random() * 20,
        shade: i % 2 === 0 ? '#061b2c' : '#082338',
      });
    }

    // Swaying bioluminescent kelp / ocean plants
    this.kelp = [];
    const kelpCount = Math.max(8, Math.floor(w / 115));
    for (let i = 0; i < kelpCount; i++) {
      this.kelp.push({
        x: (i + 0.15 + Math.random() * 0.7) * (w / kelpCount),
        baseY: h + 6,
        height: 85 + Math.random() * 145,
        segments: 5 + Math.floor(Math.random() * 3),
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#14b8a6' : i % 3 === 1 ? '#0ea5e9' : '#2dd4bf',
      });
    }

    // Glowing branching & fan corals
    this.corals = [];
    const coralCount = Math.max(7, Math.floor(w / 135));
    const palette = ['#ff6b6b', '#fb7185', '#38bdf8', '#c084fc', '#2dd4bf'];
    for (let i = 0; i < coralCount; i++) {
      const color = palette[i % palette.length];
      this.corals.push({
        x: (i + 0.5) * (w / coralCount) + (Math.random() - 0.5) * 40,
        baseY: h - 10 - Math.random() * 18,
        size: 38 + Math.random() * 46,
        type: i % 2 === 0 ? 'branch' : 'fan',
        color,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Submerged mechanical solenoid pylons / power arches
    this.structures = [];
    const structCount = Math.max(2, Math.floor(w / 460));
    for (let i = 0; i < structCount; i++) {
      const x = (i + 0.5) * (w / structCount) + (Math.random() - 0.5) * 60;
      const height = 115 + Math.random() * 65;
      this.structures.push({
        x,
        baseY: h,
        width: 34 + Math.random() * 16,
        height,
        phase: Math.random() * Math.PI * 2,
        color: i % 2 === 0 ? '#38bdf8' : '#ff6b6b',
      });
    }

    // Floating bioluminescent plankton / spores
    this.spores = [];
    const sporeCount = Math.min(54, Math.max(28, Math.floor(w / 28)));
    for (let i = 0; i < sporeCount; i++) {
      this.spores.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.4,
        speed: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        color: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#ff8a80' : '#a78bfa',
      });
    }

    // Horizontal drifting water particles (current & marine snow)
    this.waterParticles = [];
    const wpCount = Math.min(60, Math.max(30, Math.floor(w / 24)));
    for (let i = 0; i < wpCount; i++) {
      this.waterParticles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 4 + Math.random() * 10,
        speed: 18 + Math.random() * 34,
        alpha: 0.06 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Vent bubbles rising directly from pylons and coral clusters
    this.ventBubbles = [];
    for (const s of this.structures) {
      for (let i = 0; i < 4; i++) {
        this.ventBubbles.push({
          originX: s.x + (Math.random() - 0.5) * 20,
          originY: h - s.height - 6,
          offset: Math.random() * 1,
          speed: 0.14 + Math.random() * 0.12,
          r: 2 + Math.random() * 3.2,
          phase: Math.random() * Math.PI * 2,
          color: s.color,
        });
      }
    }
  }

  makeRidge(w, baseY, amp, steps) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      const y = baseY + Math.sin(i * 1.3) * amp * 0.6 + (Math.random() - 0.5) * amp;
      pts.push({ x, y });
    }
    return pts;
  }

  drawRidge(ctx, pts, h, color) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(this.bounds.w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  draw(ctx, time, currentStrength = 1) {
    const { w, h } = this.bounds;

    // 1. Deep ocean gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#07314a');
    bg.addColorStop(0.45, '#041c2f');
    bg.addColorStop(0.85, '#02101d');
    bg.addColorStop(1, '#010a13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Surface underwater shimmer & caustic light shafts
    const shimmer = ctx.createRadialGradient(w * 0.5, -h * 0.12, 40, w * 0.5, -h * 0.12, w * 0.72);
    shimmer.addColorStop(0, `rgba(125, 211, 252, ${0.14 + Math.sin(time * 0.9) * 0.03})`);
    shimmer.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, 0, w, h * 0.65);

    for (let i = 0; i < 5; i++) {
      const rx = w * (0.1 + i * 0.2) + Math.sin(time * 0.35 + i * 1.1) * 44;
      const beamAlpha = 0.055 + Math.sin(time * 0.8 + i) * 0.025;
      const beam = ctx.createLinearGradient(rx, 0, rx + 70, h * 0.88);
      beam.addColorStop(0, `rgba(125, 211, 252, ${beamAlpha})`);
      beam.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(rx - 45, 0);
      ctx.lineTo(rx + 65, 0);
      ctx.lineTo(rx + 210, h);
      ctx.lineTo(rx - 15, h);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Distant seabed ridge
    this.drawRidge(ctx, this.backRidge, h, 'rgba(4, 24, 40, 0.72)');

    // 4. Submerged mechanical solenoid pylons (behind corals)
    for (const s of this.structures) {
      this.drawStructure(ctx, s, time);
    }

    // 5. Swaying kelp fronds
    for (const k of this.kelp) {
      this.drawKelp(ctx, k, time);
    }

    // 6. Foreground seabed ridge & rocks
    this.drawRidge(ctx, this.frontRidge, h, 'rgba(3, 17, 29, 0.92)');
    for (const r of this.rocks) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = r.shade;
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Glowing corals with ambient bioluminescent halo
    for (const c of this.corals) {
      const halo = ctx.createRadialGradient(c.x, c.baseY - c.size * 0.45, 4, c.x, c.baseY - c.size * 0.45, c.size * 1.35);
      halo.addColorStop(0, c.color);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.08 + Math.sin(time * 1.8 + c.phase) * 0.03;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(c.x, c.baseY - c.size * 0.45, c.size * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (c.type === 'branch') {
        this.drawBranchCoral(ctx, c, time);
      } else {
        this.drawFanCoral(ctx, c, time);
      }
    }

    // 8. Rising vent bubbles from solenoid pylons
    for (const vb of this.ventBubbles) {
      const t = (vb.offset + time * vb.speed) % 1;
      const x = vb.originX + Math.sin(time * 2.2 + vb.phase + t * 8) * 14;
      const y = vb.originY - t * (h * 0.58);
      const a = (1 - t) * 0.42;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = vb.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, vb.r * (0.65 + t * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Moving water current particles (marine snow streaks flowing with Ebb/Flood tide)
    ctx.save();
    ctx.lineCap = 'round';
    for (const wp of this.waterParticles) {
      const span = w + 40;
      const rawX = wp.x + time * wp.speed * currentStrength;
      const x = ((rawX % span) + span) % span - 20;
      const y = wp.y + Math.sin(time * 1.1 + wp.phase) * 12;
      const dir = currentStrength >= 0 ? 1 : -1;
      ctx.strokeStyle = `rgba(186, 230, 253, ${wp.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + wp.len * dir, y + Math.sin(time * 1.1 + wp.phase) * 1.5);
      ctx.stroke();
    }
    ctx.restore();

    // 10. Drifting bioluminescent spores
    for (const sp of this.spores) {
      const x = sp.x + Math.sin(time * 0.8 + sp.phase) * 14;
      const y = (sp.y - time * sp.speed) % h;
      const drawY = y < 0 ? y + h : y;
      const alpha = 0.22 + Math.sin(time * 2.4 + sp.phase) * 0.16;
      ctx.save();
      ctx.globalAlpha = Math.max(0.05, alpha);
      ctx.fillStyle = sp.color;
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(x, drawY, sp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawKelp(ctx, k, time) {
    const segH = k.height / k.segments;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(k.x, k.baseY);
    let px = k.x;
    let py = k.baseY;
    for (let i = 1; i <= k.segments; i++) {
      const sway = Math.sin(time * 1.3 + k.phase + i * 0.65) * (5 + i * 2.5);
      px = k.x + sway;
      py = k.baseY - segH * i;
      ctx.lineTo(px, py);
    }
    ctx.strokeStyle = k.color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glowing tip bulb
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = k.color;
    ctx.shadowColor = k.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBranchCoral(ctx, c, time) {
    const glow = 0.45 + Math.sin(time * 2.1 + c.phase) * 0.16;
    const drawBranch = (x, y, len, angle, depth) => {
      if (depth <= 0) return;
      const sway = Math.sin(time * 1.15 + c.phase + depth) * 0.035;
      const a = angle + sway;
      const nx = x + Math.sin(a) * len;
      const ny = y - Math.cos(a) * len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.lineWidth = depth * 2.2;
      ctx.stroke();

      if (depth === 1) {
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2 + Math.sin(time * 3 + c.phase) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawBranch(nx, ny, len * 0.72, a - 0.42, depth - 1);
        drawBranch(nx, ny, len * 0.72, a + 0.38, depth - 1);
      }
    };

    ctx.save();
    ctx.globalAlpha = glow;
    ctx.strokeStyle = c.color;
    ctx.fillStyle = c.color;
    ctx.lineCap = 'round';
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;
    drawBranch(c.x, c.baseY, c.size * 0.52, Math.sin(time * 0.7 + c.phase) * 0.04, 3);
    ctx.restore();
  }

  drawFanCoral(ctx, c, time) {
    const glow = 0.38 + Math.sin(time * 1.8 + c.phase) * 0.14;
    ctx.save();
    ctx.translate(c.x, c.baseY);
    ctx.rotate(Math.sin(time * 0.9 + c.phase) * 0.04);
    ctx.globalAlpha = glow;
    ctx.strokeStyle = c.color;
    ctx.fillStyle = c.color;
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;

    const ribs = 6;
    for (let i = 0; i < ribs; i++) {
      const a = -0.9 + (i / (ribs - 1)) * 1.8;
      const tx = Math.sin(a) * c.size;
      const ty = -Math.cos(a) * c.size * 0.92;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(tx * 0.4, ty * 0.6, tx, ty);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tx, ty, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawStructure(ctx, s, time) {
    const topY = s.baseY - s.height;
    const pulse = 0.45 + Math.sin(time * 3 + s.phase) * 0.25;

    ctx.save();
    // Metallic pylon body
    ctx.fillStyle = '#071c2d';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x - s.width * 0.65, s.baseY);
    ctx.lineTo(s.x - s.width * 0.38, topY);
    ctx.lineTo(s.x + s.width * 0.38, topY);
    ctx.lineTo(s.x + s.width * 0.65, s.baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing horizontal solenoid coils
    ctx.strokeStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 3;
    const rings = 4;
    for (let i = 0; i < rings; i++) {
      const y = topY + 22 + i * ((s.height - 40) / rings);
      const half = s.width * 0.38 + (i / rings) * (s.width * 0.14);
      ctx.beginPath();
      ctx.moveTo(s.x - half, y);
      ctx.lineTo(s.x + half, y);
      ctx.stroke();
    }

    // Beacon node on top
    ctx.globalAlpha = 0.65 + Math.sin(time * 4 + s.phase) * 0.25;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, topY - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSolenoidNodes(ctx, time, player, plungerState = { left: 0, right: 0 }, pulseInfo = null) {
    const { w, h } = this.bounds;
    const isSmall = w < 640;
    const housingW = isSmall ? 34 : 52;
    const housingH = isSmall ? 78 : 112;
    const centerY = h * 0.5;
    const marginX = isSmall ? 8 : 18;

    const nodes = [
      {
        id: 'A',
        label: 'NODE A [Q]',
        pole: 'S',
        polarity: POLARITY.SOUTH,
        color: COLORS.south,
        glow: COLORS.southGlow,
        x: marginX,
        dir: 1,
        ext: plungerState.left || 0,
      },
      {
        id: 'B',
        label: 'NODE B [R]',
        pole: 'N',
        polarity: POLARITY.NORTH,
        color: COLORS.north,
        glow: COLORS.northGlow,
        x: w - marginX - housingW,
        dir: -1,
        ext: plungerState.right || 0,
      },
    ];

    const chargeRatio = player ? player.pulseCharge / 100 : 0.35;

    for (const n of nodes) {
      const active = (player && player.polarity === n.polarity) || n.ext > 0.1;
      const pulse = Math.sin(time * 4.2 + (n.dir > 0 ? 0 : Math.PI)) * 0.5 + 0.5;
      const strokeExt =
        (isSmall ? 14 : 26) +
        (active ? 10 + pulse * 6 : 4) +
        n.ext * (isSmall ? 52 : 92) +
        chargeRatio * 6;
      const rodY = centerY;
      const rodStartX = n.dir > 0 ? n.x + housingW : n.x;
      const tipX = rodStartX + n.dir * strokeExt;

      ctx.save();

      // Subtle magnetic energy tether toward player when node is active
      if (active && player) {
        ctx.save();
        ctx.strokeStyle = n.color;
        ctx.globalAlpha = 0.18 + pulse * 0.1;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -time * 40 * n.dir;
        ctx.beginPath();
        ctx.moveTo(tipX, rodY);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Connected plunger shaft
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = active ? n.color : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.5;
      const shaftH = isSmall ? 12 : 16;
      const shaftX = n.dir > 0 ? rodStartX : tipX;
      ctx.fillRect(shaftX, rodY - shaftH / 2, Math.abs(tipX - rodStartX), shaftH);
      ctx.strokeRect(shaftX, rodY - shaftH / 2, Math.abs(tipX - rodStartX), shaftH);

      // Plunger glowing head cap
      ctx.beginPath();
      ctx.arc(tipX, rodY, isSmall ? 9 : 12, 0, Math.PI * 2);
      ctx.fillStyle = '#072438';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = n.color;
      ctx.shadowColor = n.color;
      ctx.shadowBlur = active ? 18 : 8;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${isSmall ? 9 : 11}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.pole, tipX, rodY + 0.5);

      // Glowing radial aura around each solenoid housing (grows with activation & charge)
      const auraR = (isSmall ? 54 : 78) + n.ext * 34 + chargeRatio * 18;
      const aura = ctx.createRadialGradient(
        n.x + housingW / 2,
        centerY,
        8,
        n.x + housingW / 2,
        centerY,
        auraR
      );
      aura.addColorStop(0, n.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = active ? 0.55 + pulse * 0.2 : 0.24;
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(n.x + housingW / 2, centerY, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Solenoid coil housing
      ctx.fillStyle = 'rgba(7, 28, 45, 0.92)';
      ctx.strokeStyle = active ? n.color : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = active ? 2.4 : 1.5;
      ctx.shadowColor = n.color;
      ctx.shadowBlur = active ? 20 : 6;
      ctx.beginPath();
      ctx.roundRect(n.x, centerY - housingH / 2, housingW, housingH, 10);
      ctx.fill();
      ctx.stroke();

      // Coil winding bars
      ctx.shadowBlur = active ? 10 : 0;
      ctx.strokeStyle = n.color;
      ctx.globalAlpha = active ? 0.95 : 0.42;
      ctx.lineWidth = 3;
      const windings = 5;
      for (let i = 0; i < windings; i++) {
        const wy = centerY - housingH * 0.34 + i * (housingH * 0.17);
        ctx.beginPath();
        ctx.moveTo(n.x + 7, wy);
        ctx.lineTo(n.x + housingW - 7, wy);
        ctx.stroke();
      }

      // Node label badge
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.fillStyle = active ? n.color : 'rgba(226, 232, 240, 0.78)';
      ctx.font = `800 ${isSmall ? 9 : 11}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(n.label, n.x + housingW / 2, centerY - housingH / 2 - 12);

      // Timed pulse charge bar beneath the next node to fire
      if (pulseInfo && pulseInfo.next === n.id) {
        const barW = housingW;
        const barH = 5;
        const barX = n.x;
        const barY = centerY + housingH / 2 + 10;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = n.color;
        ctx.shadowColor = n.color;
        ctx.shadowBlur = 8;
        ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, pulseInfo.progress)), barH);
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }
  }

  drawPinLocks(ctx, time, pinLock) {
    if (!pinLock || !pinLock.sequence.length) return;
    const { w, h } = this.bounds;
    const isSmall = w < 720;
    const count = pinLock.sequence.length;
    const spacing = isSmall ? 34 : 42;
    const totalW = (count - 1) * spacing;
    const panelW = totalW + 76;
    const panelH = 44;
    const cx = w * 0.5 + (pinLock.errorFlash > 0 ? Math.sin(time * 55) * 6 : 0);
    const cy = h - (isSmall ? 112 : 44);

    ctx.save();
    ctx.translate(cx, cy);

    // Housing bar
    ctx.fillStyle = 'rgba(5, 25, 41, 0.82)';
    ctx.strokeStyle =
      pinLock.solvedFlash > 0
        ? COLORS.gold
        : pinLock.errorFlash > 0
          ? COLORS.north
          : 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = pinLock.solvedFlash > 0 ? 2.5 : 1.5;
    ctx.shadowColor = pinLock.solvedFlash > 0 ? COLORS.gold : 'transparent';
    ctx.shadowBlur = pinLock.solvedFlash > 0 ? 18 : 0;
    ctx.beginPath();
    ctx.roundRect(-panelW / 2, -panelH / 2, panelW, panelH, 22);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Label with live status feedback
    ctx.fillStyle =
      pinLock.solvedFlash > 0
        ? COLORS.gold
        : pinLock.errorFlash > 0
          ? COLORS.north
          : 'rgba(186, 230, 253, 0.78)';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const statusLabel =
      (pinLock.solvedFlash > 0 || pinLock.errorFlash > 0) && pinLock.statusText
        ? pinLock.statusText
        : 'PIN-LOCK SEQUENCE';
    ctx.fillText(statusLabel, 0, -panelH / 2 - 7);

    // Pins
    for (let i = 0; i < count; i++) {
      const node = pinLock.sequence[i];
      const locked = i < pinLock.progress;
      const isNext = i === pinLock.progress;
      const color = node === 'A' ? COLORS.south : COLORS.north;
      const px = -totalW / 2 + i * spacing;
      const py = locked ? -3 : 1;

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, isNext ? 12 + Math.sin(time * 6) * 1.2 : 11, 0, Math.PI * 2);
      ctx.fillStyle = locked ? color : 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = locked ? '#ffffff' : color;
      ctx.lineWidth = isNext ? 2.6 : 1.8;
      ctx.shadowColor = color;
      ctx.shadowBlur = locked || isNext ? 12 : 0;
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = locked ? '#02131f' : color;
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node, px, py + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }
}
