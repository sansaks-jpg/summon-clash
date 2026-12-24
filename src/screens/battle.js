/* =========================================================================
   SUMMON CLASH — Battle Screen (Pure Canvas 2D, Zero DOM)
   Handcrafted Storybook-Fantasy Battleground, HUD, Carved Oak Command Dock,
   and Crisp Draft / Pause / Victory / Defeat Modals.
   Exports: globalThis.SummonBattleScreen
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy module getters so load order never captures undefined references
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const GFX    = () => g.SummonGFX || {};
  const FX     = () => g.SummonFX || {};
  const Audio  = () => g.SummonAudio || {};
  const Combat = () => g.SummonCombat || {};
  const Plat   = () => g.SummonPlatform || {};
  const Engine = () => g.SummonEngine || {};

  function safeTop() {
    const RT = State().RT;
    return Math.max(0, (RT && RT.view && Number(RT.view.safeTop)) || 0);
  }

  function safeBottom() {
    const RT = State().RT;
    return Math.max(0, (RT && RT.view && Number(RT.view.safeBottom)) || 0);
  }

  function fmt(n) {
    return typeof State().fmt === 'function' ? State().fmt(n) : String(Math.floor(Number(n) || 0));
  }

  function playSfx(name, opt) {
    const A = Audio();
    if (typeof A.play === 'function') A.play(name, opt);
  }

  function requestAd(label, onReward) {
    const Eng = Engine();
    if (typeof Eng.requestAd === 'function') {
      Eng.requestAd(label, onReward);
      return;
    }
    const P = Plat();
    if (typeof P.showRewardedAd === 'function') {
      P.showRewardedAd(
        onReward,
        (msg) => { if (FX().toast) FX().toast(msg || 'Iklan dibatalkan', '#ffe078'); },
        (rewardFn) => { rewardFn(); }
      );
    } else if (typeof onReward === 'function') {
      onReward();
    }
  }

  function isModalOpen(B) {
    const RT = State().RT || {};
    if (RT.paused) return true;
    if (!B) return false;
    return B.state === 'draft' || B.state === 'win' || B.state === 'lose';
  }

  // ===================== Castle Cracks & Smoke Helper =====================
  function drawCastleCracks(ctx, cx, baseY, h, dmgRatio, T) {
    if (dmgRatio <= 0.08) return;
    const ink = State().INK || '#241810';
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Primary fracture line
    ctx.lineWidth = dmgRatio > 0.45 ? 2.4 : 1.7;
    ctx.globalAlpha = Math.min(0.88, 0.35 + dmgRatio * 0.65);
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY - h * 0.62);
    ctx.lineTo(cx - 2, baseY - h * 0.48);
    ctx.lineTo(cx - 7, baseY - h * 0.34);
    ctx.lineTo(cx + 3, baseY - h * 0.22);
    ctx.stroke();

    // Heavy damage secondary cracks
    if (dmgRatio > 0.45) {
      ctx.beginPath();
      ctx.moveTo(cx + 12, baseY - h * 0.56);
      ctx.lineTo(cx + 4, baseY - h * 0.42);
      ctx.lineTo(cx + 11, baseY - h * 0.29);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 2, baseY - h * 0.48);
      ctx.lineTo(cx + 8, baseY - h * 0.46);
      ctx.stroke();
    }

    // Rising dark smoke puffs when severely damaged (<50% HP)
    if (dmgRatio >= 0.5) {
      for (let i = 0; i < 4; i++) {
        const ph = (T * 0.85 + i * 0.25) % 1;
        const sx = cx - 12 + i * 9 + Math.sin(T * 2.4 + i * 1.9) * 6;
        const sy = baseY - h * 0.72 - ph * 44;
        const sr = 5 + ph * 9;
        ctx.globalAlpha = (1 - ph) * 0.42;
        ctx.fillStyle = i % 2 === 0 ? '#4A3B32' : '#6E5A4E';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ===================== Golden Star Crown (2★ / 3★ Evolved Allies) =====================
  function drawStarCrown(ctx, x, y, star, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const bob = Math.sin(T * 5 + x * 0.08) * 1.8;
    const cy = y + bob;

    ctx.save();
    if (star >= 3) {
      // Soft golden halo pill + 3 crisp stars
      G.box(ctx, x - 20, cy - 8, 40, 14, 7, 'rgba(62,36,12,0.82)', 1.5, '#FFE078');
      G.drawIcon(ctx, 'star', x - 11, cy - 1, 10.5, '#FFD447');
      G.drawIcon(ctx, 'star', x, cy - 2.5, 13, '#FFF099');
      G.drawIcon(ctx, 'star', x + 11, cy - 1, 10.5, '#FFD447');
    } else if (star === 2) {
      G.box(ctx, x - 14, cy - 7, 28, 13, 6.5, 'rgba(62,36,12,0.78)', 1.4, ink);
      G.drawIcon(ctx, 'star', x - 6.5, cy - 0.5, 10.5, '#FFD447');
      G.drawIcon(ctx, 'star', x + 6.5, cy - 0.5, 10.5, '#FFD447');
    }
    ctx.restore();
  }

  // ===================== Projectiles =====================
  function drawProjectiles(ctx, B) {
    const ink = State().INK || '#241810';
    for (const p of (B.projs || [])) {
      const k = Math.min(1, p.t / Math.max(0.01, p.dur));
      const x = p.x + (p.tx - p.x) * k;
      const y = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      const ang = Math.atan2(p.ty - p.y - Math.cos(k * Math.PI) * 28 * 0.55, p.tx - p.x);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (p.kind === 'fire') {
        ctx.fillStyle = '#FF6A1A';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE066';
        ctx.beginPath();
        ctx.arc(2, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ice') {
        ctx.fillStyle = '#7CE8FF';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(0, -5);
        ctx.lineTo(-8, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'dark') {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
        ctx.strokeStyle = '#C27DFF';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
      } else {
        // Arrow
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.strokeStyle = '#F5E6C4';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = '#8FE87A';
        ctx.beginPath();
        ctx.moveTo(10, 0); ctx.lineTo(4, -3.5); ctx.lineTo(4, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ===================== Boss Wind-Up Telegraph Ring =====================
  function drawBossTelegraph(ctx, u, T) {
    if (!u || !u.def || !u.def.boss || !(u.bossWindup > 0)) return;
    const G = GFX();
    const cx = u.x - 18;
    const cy = u.y - 4;
    const r = Math.max(10, u.bossRingR || 24);
    const pulse = 0.72 + Math.sin(T * 24) * 0.28;

    ctx.save();
    // Filled danger zone
    ctx.globalAlpha = 0.24 * pulse;
    ctx.fillStyle = '#DC443A';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 80, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expanding charge ring
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#FF5947';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer dashed boundary ring
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#FFE078';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 80, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Warning exclamation pill above boss
    const wy = u.y - (u.def.size || 88) - 22 + Math.sin(T * 20) * 3;
    G.outlined(ctx, '! AWAS !', u.x, wy, 13, '#FF6B57', 3.4, State().INK || '#241810');
    ctx.restore();
  }

  // ===================== Battleground Layer =====================
  function drawBattleground(ctx, B, st) {
    const St = State();
    const G = GFX();
    const W = St.W || 405;
    const H = St.H || 740;
    const LY = St.LANE_Y || 358;
    const PX = St.P_CASTLE_X || 58;
    const EX = St.E_CASTLE_X || 347;
    const RT = St.RT || {};
    const IMG = RT.IMG || {};
    const T = RT.T || 0;

    // 1) Background art + subtle biome tint
    if (IMG.bg) {
      ctx.drawImage(IMG.bg, 0, 0, W, H);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, st.sky || '#7fd0f5');
      grad.addColorStop(0.55, '#89b86c');
      grad.addColorStop(1, '#58412d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (st && st.tint) {
      ctx.fillStyle = st.tint;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle FEVER OVERDRIVE warm golden atmospheric glow
    if (B.feverT > 0) {
      const a = Math.min(1, B.feverT * 0.5) * (0.14 + Math.sin(T * 10) * 0.05);
      ctx.save();
      ctx.fillStyle = `rgba(245, 178, 34, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Ambient sunlit sparkles
    for (const a of (B.amb || [])) {
      ctx.save();
      ctx.globalAlpha = 0.45 + Math.sin(T * 3 + a.ph) * 0.35;
      ctx.fillStyle = a.col || '#fff7cc';
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) Castles (cleanly inside viewport at P_CASTLE_X=58 & E_CASTLE_X=347)
    const castleH = 108;
    const castleY = LY + 8;
    const pRatio = Math.max(0, Math.min(1, B.pHp / Math.max(1, B.pMax)));
    const eRatio = Math.max(0, Math.min(1, B.eHp / Math.max(1, B.eMax)));

    // Player castle
    G.drawSprite(ctx, IMG.castle_player, PX, castleY, castleH, false, 1, {
      hitFlash: B.pFlash > 0 ? Math.min(1, B.pFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (pRatio < 0.5) {
      drawCastleCracks(ctx, PX, castleY, castleH, 1 - pRatio, T);
    }

    // Enemy castle
    G.drawSprite(ctx, IMG.castle_enemy, EX, castleY, castleH, false, 1, {
      hitFlash: B.eFlash > 0 ? Math.min(1, B.eFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (eRatio < 0.85) {
      drawCastleCracks(ctx, EX, castleY, castleH, 1 - eRatio, T);
    }

    // Clean HP bars above both castles
    const barW = 86;
    const barH = 12;
    const barY = castleY - castleH - 22;
    const isBossWave = B.waveIdx >= (B.waves ? B.waves.length : 5) ||
      (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);

    // Player Castle HP bar
    G.drawProgressBar(ctx, PX - barW / 2 + 6, barY, barW, barH, pRatio,
      pRatio < 0.35 ? '#DC443A' : '#43B85A', '#2B1B11', { lw: 2 });
    G.outlined(ctx, fmt(B.pHp), PX + 6, barY - 9, 10.5, pRatio < 0.35 ? '#FF9A91' : '#D9FFE0', 2.8);

    // Enemy Castle HP bar (with 66%/33% gold notch markers on Boss wave)
    G.drawProgressBar(ctx, EX - barW / 2 - 6, barY, barW, barH, eRatio, '#DC443A', '#2B1B11', {
      lw: 2,
      ticks: isBossWave ? [0.33, 0.66] : null,
      tickColor: '#FFE078',
      tickW: 2
    });
    G.outlined(ctx, fmt(B.eHp), EX - 6, barY - 9, 10.5, '#FFD6CF', 2.8);

    // 3) Boss Telegraph Rings (drawn underneath units for ground readability)
    const sorted = (B.units || []).slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      if (u.def && u.def.boss && u.bossWindup > 0) {
        drawBossTelegraph(ctx, u, T);
      }
    }

    // 4) Depth-sorted Allies & Enemies
    for (const u of sorted) {
      const def = u.def;
      if (!def) continue;
      const img = IMG[def.img];
      const baseSize = (def.size || 54) * (u.sizeMult || 1);
      const isDragon = def.id === 'dragon';
      const star = u.star || 1;

      // Elastic spawn pop
      let sx = 1, sy = 1;
      if (u.spawnT > 0) {
        const k = 1 - Math.min(1, u.spawnT / 0.30);
        const pop = k < 0.65 ? (0.45 + (k / 0.65) * 0.72) : (1.17 - ((k - 0.65) / 0.35) * 0.17);
        sx = pop;
        sy = pop;
      }

      // Bouncy walk & attack lunge
      const walkBob = u.dying > 0 ? 0 : Math.abs(Math.sin((u.walk || 0) * 9.5)) * (isDragon ? 4 : 5.5);
      const hover = isDragon ? 10 + Math.sin(T * 5 + u.x * 0.05) * 3.5 : 0;
      const lunge = u.atkT > 0 ? Math.sin((u.atkT / 0.26) * Math.PI) * 9 * u.side : 0;
      const tilt = u.dying > 0
        ? (1 - u.dying / 0.28) * 1.45 * -u.side
        : (u.atkT > 0 ? 0.14 * u.side : Math.sin((u.walk || 0) * 9.5) * 0.05);
      const alpha = u.dying > 0 ? Math.max(0, u.dying / 0.28) : 1;

      const drawX = u.x + lunge;
      const drawY = u.y - walkBob - hover;

      G.drawSprite(ctx, img, drawX, drawY, baseSize, u.side === -1, alpha, {
        key: def.img,
        star: u.side === 1 ? star : 1,
        hitFlash: u.hitT > 0 ? 0.85 : 0,
        auraColor: (u.side === 1 && B.feverT > 0 && star < 2) ? 'rgba(255,214,70,0.65)' : undefined,
        tilt,
        sx,
        sy
      });

      // Frost tint indicator when slowed
      if (u.side === -1 && u.slowT > 0 && u.dying === 0) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        G.circ(ctx, drawX, drawY - baseSize * 0.72, 4.5, '#7CE8FF', 1.2, '#1D5FA8');
        ctx.restore();
      }

      // Golden Star Crowns above evolved allies (2★ / 3★)
      if (u.side === 1 && star >= 2 && u.dying === 0) {
        drawStarCrown(ctx, drawX, drawY - baseSize - 10, star, T);
      }

      // Unit HP bar (compact, only when injured or boss)
      if (u.dying === 0 && (u.hp < u.max || def.boss)) {
        const uhw = def.boss ? 54 : 28;
        const uhh = def.boss ? 7 : 4.5;
        const uhy = drawY - baseSize - (u.side === 1 && star >= 2 ? 22 : 8);
        G.drawProgressBar(ctx, drawX - uhw / 2, uhy, uhw, uhh, u.hp / Math.max(1, u.max),
          u.side === 1 ? '#43B85A' : (def.boss ? '#FF5947' : '#DC443A'), '#241810', {
            lw: 1.4,
            ticks: def.boss ? [0.33, 0.66] : null,
            tickColor: '#FFE078',
            tickW: 1.5
          });
      }
    }

    // 5) Projectiles
    drawProjectiles(ctx, B);

    // 6) World FX (particles, rings, slashes, rarity pillars, lightning, flying coins, floats)
    if (typeof FX().drawWorld === 'function') {
      FX().drawWorld(ctx);
    }
  }

  // ===================== Top HUD & Smart Ad Pills =====================
  function drawTopHUD(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const ink = St.INK || '#241810';
    const topY = 10 + safeTop();

    // 1) Gold Pill (Total + Round indicator)
    const totalGold = (S.gold || 0) + (B.goldRun || 0);
    const bump = B.goldBump > 0 ? 1 + Math.sin((B.goldBump / 0.16) * Math.PI) * 0.1 : 1;
    ctx.save();
    ctx.translate(64, topY + 16);
    ctx.scale(bump, bump);
    ctx.translate(-64, -(topY + 16));
    G.drawWoodPanel(ctx, 10, topY, 108, 32, 16, { dark: true, rivets: false, planks: false, lw: 2.4, shadowY: 2 });
    G.drawIcon(ctx, 'coin', 26, topY + 16, 17);
    G.txt(ctx, fmt(totalGold), 40, topY + 15.5, 13.5, '#FFE078', 'left', true, 900);
    if (B.goldRun > 0) {
      G.txt(ctx, '+' + fmt(B.goldRun), 111, topY + 16, 9.5, '#86E89B', 'right', true, 800);
    }
    ctx.restore();

    // 2) Wave Ribbon ('Gelombang X/5' or crimson 'BOS!')
    const totalWaves = (B.waves && B.waves.length) || 5;
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBoss = !!(curWave && curWave.isBoss);
    const waveLabel = isBoss ? 'BOS!' : `Gelombang ${Math.max(1, B.waveIdx)}/${totalWaves}`;
    G.drawRibbon(ctx, W / 2 + 2, topY + 2, 126, 28, waveLabel, isBoss ? '#DC443A' : '#6B4426', '#FFFDF5');

    // 3) Pause Button
    G.drawTactileBtn(ctx, W - 44, topY, 34, 32, {
      style: 'wood',
      icon: 'pause',
      iconSize: 16,
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        playSfx('click');
        St.RT.paused = true;
      }
    });

    // 4) Sub-HUD Row: Active Synergy Badges (left) + Combo Pill (right)
    const subY = topY + 42;
    const activeSyns = typeof Combat().getActiveSynergies === 'function' ? Combat().getActiveSynergies() : [];
    const synTable = D.SYNERGIES || {};
    let sx = 10;
    for (const key of activeSyns) {
      const sInfo = synTable[key] || { name: key, col: '#F5B222', icon: 'star' };
      const pw = 58;
      G.box(ctx, sx, subY, pw, 22, 11, sInfo.col || '#F5B222', 2, ink);
      G.drawIcon(ctx, sInfo.icon || 'star', sx + 12, subY + 11, 13, '#FFFDF5');
      G.outlined(ctx, key, sx + 37, subY + 11.5, 10, '#FFFDF5', 2.4, ink);
      sx += pw + 5;
    }

    // Combo Callout Pill (when combo >= 2)
    if (B.combo >= 2) {
      const pulse = 1 + Math.sin((St.RT.T || 0) * 14) * 0.05;
      const cw = 98;
      const cx = W - 10 - cw;
      ctx.save();
      ctx.translate(cx + cw / 2, subY + 11);
      ctx.scale(pulse, pulse);
      ctx.translate(-(cx + cw / 2), -(subY + 11));
      G.box(ctx, cx, subY, cw, 22, 11, B.combo >= 10 ? '#DC443A' : '#F5B222', 2.2, ink);
      G.outlined(ctx, `x${B.combo} COMBO!`, cx + cw / 2, subY + 11.5, 11, '#FFFDF5', 2.8, ink);
      ctx.restore();
    }

    // 5) Boss Phase HP Bar (on Boss wave while boss is alive)
    if (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead) {
      const bw = 200;
      const bx = (W - bw) / 2;
      const by = subY + 26;
      const bRatio = Math.max(0, Math.min(1, B.bossRef.hp / Math.max(1, B.bossRef.max)));
      G.drawProgressBar(ctx, bx, by, bw, 13, bRatio, '#DC443A', '#2B1512', {
        lw: 2.2,
        ticks: [0.33, 0.66],
        tickColor: '#FFE078',
        tickW: 2.2,
        label: 'RAJA IBLIS',
        labelSize: 9.5
      });
    }

    // 6) Smart Ad Pills: ONLY when !adsSuppressed() and NEVER behind/overlapping modals
    const suppressed = typeof Combat().adsSuppressed === 'function' ? Combat().adsSuppressed() : false;
    if (!modalOpen && !suppressed) {
      const adY = subY + (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead ? 46 : 30);

      // Left: x1.5 Speed Pill
      G.drawTactileBtn(ctx, 10, adY, 82, 26, {
        style: B.speedOn ? 'green' : 'blue',
        label: B.speedOn ? 'x1.5 ON' : 'x1.5',
        icon: B.speedOn ? 'play' : 'video',
        iconSize: 13,
        size: 11,
        r: 13,
        lip: 3,
        cb: () => {
          playSfx('click');
          if (B.speedOn) {
            B.speedOn = false;
            return;
          }
          requestAd('Kecepatan x1.5', () => {
            B.speedOn = true;
            if (FX().toast) FX().toast('Kecepatan x1.5 Aktif!', '#86E89B');
          });
        }
      });

      // Right: +12 Mana Pill (one-time per battle)
      if (!B.manaAdUsed) {
        G.drawTactileBtn(ctx, W - 102, adY, 92, 26, {
          style: 'cyan',
          label: '+12 Mana',
          icon: 'video',
          iconSize: 13,
          size: 10.5,
          r: 13,
          lip: 3,
          cb: () => {
            playSfx('click');
            requestAd('+12 Mana Instan', () => {
              B.manaAdUsed = true;
              B.mana = Math.min(B.manaMax || 30, (B.mana || 0) + 12);
              if (FX().floatTxt) FX().floatTxt(W / 2, (St.LANE_Y || 358) - 20, '+12 MANA!', '#87C9FF', 18, true);
              playSfx('altar');
            });
          }
        });
      }
    }
  }

  // ===================== Carved Oak Command Dock =====================
  function drawCommandDock(ctx, B, modalOpen) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const T = (St.RT && St.RT.T) || 0;
    const ink = St.INK || '#241810';
    const dockH = 172;
    const dockY = H - safeBottom() - dockH - 6;

    // Carved Oak Panel (NO flat brown box!)
    G.drawWoodPanel(ctx, 8, dockY, W - 16, dockH, 16, {
      rivets: true,
      planks: true,
      lw: 3.2,
      shadowY: 4
    });

    // ---- TOP ROW: Visual Rarity Odds + Lucky Star Pity Gauge ----
    const row1Y = dockY + 11;
    const pity = B.pity || 0;
    const pityMax = B.pityMax || Combat().PITY_MAX || 6;
    const pityFull = pity >= pityMax;
    const odds = typeof Combat().currentOdds === 'function' ? Combat().currentOdds(pityFull) : [68, 25, 6, 1];
    const rarList = D.RARITY || [
      { name: 'U', col: '#3B9BE8' },
      { name: 'L', col: '#43B85A' },
      { name: 'E', col: '#9654E8' },
      { name: 'M', col: '#F5B222' }
    ];

    // Left: 4 crisp rarity odds pills
    const oddsX = 18;
    const oddsW = 240;
    G.box(ctx, oddsX, row1Y, oddsW, 24, 8, '#3B2313', 2, ink);
    const chipW = (oddsW - 8) / 4;
    const letters = ['U', 'L', 'E', 'M'];
    for (let i = 0; i < 4; i++) {
      const cx = oddsX + 4 + i * chipW;
      G.circ(ctx, cx + 9, row1Y + 12, 4.5, (rarList[i] && rarList[i].col) || '#fff', 1.2, ink);
      G.txt(ctx, `${letters[i]} ${odds[i]}%`, cx + 17, row1Y + 12.5, 10.5,
        i === 3 ? '#FFE078' : '#FFF4DC', 'left', true, 900);
    }

    // Right: Lucky Star Pity Gauge ('HOKI ★ 3/6', glows gold at 6/6)
    const pX = 266;
    const pW = W - 18 - pX;
    if (pityFull) {
      const gp = 0.55 + Math.sin(T * 10) * 0.35;
      ctx.save();
      ctx.globalAlpha = gp;
      G.box(ctx, pX - 3, row1Y - 3, pW + 6, 30, 11, '#FFE078', 0);
      ctx.restore();
    }
    G.box(ctx, pX, row1Y, pW, 24, 8, pityFull ? '#F5B222' : '#3B2313', 2, pityFull ? '#FFF6CC' : ink);
    G.drawIcon(ctx, 'star', pX + 14, row1Y + 12, 13, pityFull ? '#FFFDF5' : '#FFD447');
    G.outlined(ctx, pityFull ? 'HOKI PENUH!' : `HOKI ${pity}/${pityMax}`,
      pX + pW / 2 + 7, row1Y + 12.5, pityFull ? 10 : 10.5, pityFull ? '#FFFDF5' : '#FFE078', 2.4, ink);

    // ---- MIDDLE ROW: Inked Crystal Mana Bar with Tick Marks + Fever Glow ----
    const manaY = dockY + 44;
    const manaMax = Math.max(1, B.manaMax || 30);
    const manaRatio = Math.max(0, Math.min(1, (B.mana || 0) / manaMax));
    const manaX = 18;
    const manaW = W - 36;
    const manaTicks = [4 / 30, 8 / 30, 12 / 30, 16 / 30, 20 / 30, 24 / 30, 28 / 30];

    if (B.feverT > 0) {
      // Golden FEVER OVERDRIVE aura behind mana bar
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(T * 12) * 0.3;
      G.box(ctx, manaX - 4, manaY - 4, manaW + 8, 30, 14, '#FFE078', 0);
      ctx.restore();
    }

    G.drawProgressBar(ctx, manaX, manaY, manaW, 22, manaRatio,
      B.feverT > 0 ? '#F5B222' : '#3B9BE8', '#29180D', {
        lw: 2.4,
        ticks: manaTicks,
        tickColor: 'rgba(36,24,16,0.55)',
        tickW: 1.5
      });
    // Subtle dark translucent pill behind mana label so text never collides with tick lines
    const manaLabel = B.feverT > 0
      ? `FEVER OVERDRIVE! ${B.feverT.toFixed(1)}d`
      : `MANA ${Math.floor(B.mana || 0)} / ${manaMax}`;
    const manaPillW = Math.min(manaW - 44, Math.max(96, G.txtW(ctx, manaLabel, 11.5, 900) + 18));
    G.box(ctx, manaX + (manaW - manaPillW) / 2, manaY + 3, manaPillW, 16, 8, 'rgba(28, 16, 8, 0.72)', 0);
    G.outlined(ctx, manaLabel, manaX + manaW / 2, manaY + 11.5, 11.5,
      B.feverT > 0 ? '#FFE88A' : '#FFFDF5', 2.4, ink);
    // Crystal mana emblem on left end
    G.drawIcon(ctx, B.feverT > 0 ? 'bolt' : 'mana', manaX + 14, manaY + 11, 16, B.feverT > 0 ? '#FFE066' : '#87C9FF');

    // ---- BOTTOM THUMB-ZONE: 3 Chunky Tactile Buttons ----
    const btnY = dockY + 78;
    const btnH = 74;

    // Distinct muted signature palettes when not ready (never identical flat grey!)
    const MUTED_ALTAR = { top: '#5D7D5C', base: '#466146', bot: '#2E402E', hi: 'rgba(210,240,210,0.22)', fg: '#DCE8DA' };
    const MUTED_SUMMON = { top: '#947439', base: '#735728', bot: '#4F3A18', hi: 'rgba(255,236,184,0.24)', fg: '#F5E5C4' };
    const MUTED_FEVER = { top: '#5B678E', base: '#444E6E', bot: '#2D344A', hi: 'rgba(205,218,255,0.22)', fg: '#DCE3F5' };

    // 1) Left: ALTAR Lv.X (pulsing cue on ftueStep === 3)
    const tiers = D.ALTAR_TIERS || [{ lv: 1, cost: 8 }];
    const isMaxAltar = B.altarLv >= tiers.length;
    const altarCost = isMaxAltar ? 0 : (tiers[Math.max(0, B.altarLv - 1)].cost || 8);
    const canAltar = !isMaxAltar && (B.mana || 0) >= altarCost;
    const pulseAltar = B.isFtue && B.ftueStep === 3 && canAltar;

    G.drawTactileBtn(ctx, 18, btnY, 102, btnH, {
      style: isMaxAltar ? 'purple' : (canAltar ? 'green' : MUTED_ALTAR),
      label: `ALTAR Lv.${B.altarLv}`,
      sub: isMaxAltar ? 'MAKS!' : `${altarCost} Mana`,
      subIcon: isMaxAltar ? 'crown' : 'mana',
      subColor: (!isMaxAltar && !canAltar) ? '#C1DAC0' : undefined,
      size: 12.5,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: pulseAltar,
      glow: pulseAltar ? 'rgba(255,224,120,0.65)' : false,
      cb: (modalOpen || (!isMaxAltar && !canAltar)) ? null : () => {
        if (typeof Combat().upgradeAltar === 'function') Combat().upgradeAltar();
      }
    });

    // 2) Center Hero: SUMMON! (pulsing pointer/glow on ftueStep <= 2, id:'summon_btn' for hold-to-summon)
    const canSummon = (B.mana || 0) >= 4;
    const summonCharge = Math.max(0, Math.min(1, (B.mana || 0) / 4));
    const pulseSummon = B.isFtue && B.ftueStep <= 2 && canSummon;
    const sBump = B.summonBump > 0 ? 1 + Math.sin((B.summonBump / 0.18) * Math.PI) * 0.06 : 1;
    const sX = 128;
    const sW = 149;

    ctx.save();
    ctx.translate(sX + sW / 2, btnY + btnH / 2);
    ctx.scale(sBump, sBump);
    ctx.translate(-(sX + sW / 2), -(btnY + btnH / 2));

    G.drawTactileBtn(ctx, sX, btnY - 2, sW, btnH + 2, {
      style: canSummon ? 'gold' : MUTED_SUMMON,
      label: canSummon ? 'SUMMON!' : '',
      sub: canSummon ? '4 Mana · Tahan' : '',
      subIcon: canSummon ? 'mana' : null,
      subColor: canSummon ? '#3A2108' : undefined,
      size: 17,
      subSize: 10.5,
      r: 16,
      lip: 6,
      pulse: pulseSummon,
      glow: (pulseSummon || (pityFull && canSummon)) ? 'rgba(255,224,120,0.72)' : false,
      id: modalOpen ? '' : 'summon_btn',
      cb: modalOpen ? null : () => {
        if (typeof Combat().doSummon === 'function') Combat().doSummon();
      }
    });

    // Live subtle mana-fill charge bar inside SUMMON! while recharging toward 4 mana
    if (!canSummon) {
      const fy = btnY - 2;
      const fh = btnH + 2;
      ctx.save();
      ctx.beginPath();
      G.rpath(ctx, sX + 2, fy + 2, sW - 4, fh - 4, 14);
      ctx.clip();
      const fillW = (sW - 4) * summonCharge;
      const cg = ctx.createLinearGradient(sX, fy, sX, fy + fh);
      cg.addColorStop(0, 'rgba(255,212,82,0.52)');
      cg.addColorStop(1, 'rgba(245,178,34,0.38)');
      ctx.fillStyle = cg;
      ctx.fillRect(sX + 2, fy + 2, fillW, fh - 4);
      if (summonCharge > 0.04 && summonCharge < 0.99) {
        ctx.fillStyle = 'rgba(255,244,196,0.55)';
        ctx.fillRect(sX + 2 + fillW - 2, fy + 2, 2.5, fh - 4);
      }
      ctx.restore();

      G.outlined(ctx, 'SUMMON!', sX + sW / 2, fy + fh / 2 - 8, 17, '#F5E5C4', 3.2, ink);
      const subText = `${Math.min(3.9, B.mana || 0).toFixed(1)} / 4 Mana`;
      const sw = G.txtW(ctx, subText, 10.5, 800);
      const sxSub = sX + (sW - (13 + 4 + sw)) / 2;
      G.drawIcon(ctx, 'mana', sxSub + 6.5, fy + fh - 12, 13, '#87C9FF');
      G.txt(ctx, subText, sxSub + 17, fy + fh - 11.6, 10.5, '#FFE09E', 'left', true, 800);
    }
    ctx.restore();

    // Animated bouncing FTUE pointer arrow cleanly ABOVE the entire command dock
    // (zero overlap on rarity odds or MANA gauge text)
    if (!modalOpen && B.isFtue) {
      const bounce = Math.sin(T * 8.5) * 5;
      const cueY = dockY - 12 + bounce;
      if (B.ftueStep <= 2 && canSummon) {
        drawPointerCue(ctx, sX + sW / 2, cueY, 'TAP!');
      } else if (B.ftueStep === 3 && canAltar) {
        drawPointerCue(ctx, 18 + 51, cueY, 'ALTAR!');
      }
    }

    // 3) Right: FEVER / PETIR button (glows electric gold at 100%, muted indigo w/ charge strip otherwise)
    const ultPct = Math.floor(Math.max(0, Math.min(100, B.ult || 0)));
    const ultReady = ultPct >= 100;
    const fX = 285;
    const fW = 102;
    G.drawTactileBtn(ctx, fX, btnY, fW, btnH, {
      style: ultReady ? 'amber' : MUTED_FEVER,
      icon: 'bolt',
      iconSize: ultReady ? 20 : 16,
      iconColor: ultReady ? undefined : '#A8B9EC',
      label: ultReady ? 'PETIR!' : 'FEVER',
      sub: ultReady ? 'SIAP 100%!' : `${ultPct}%`,
      subColor: ultReady ? '#3A2108' : '#C3D0F0',
      size: 13,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: ultReady,
      glow: ultReady ? 'rgba(255,230,90,0.78)' : false,
      cb: (modalOpen || !ultReady) ? null : () => {
        if (typeof Combat().fireUltimate === 'function') Combat().fireUltimate();
      }
    });
    if (!ultReady && ultPct > 0) {
      ctx.save();
      ctx.beginPath();
      G.rpath(ctx, fX + 6, btnY + btnH - 9, fW - 12, 5, 2.5);
      ctx.fillStyle = 'rgba(20, 24, 38, 0.55)';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#6AA3F8';
      ctx.fillRect(fX + 6, btnY + btnH - 9, (fW - 12) * (ultPct / 100), 5);
      ctx.restore();
    }
  }

  function drawPointerCue(ctx, cx, tipY, label) {
    const G = GFX();
    const ink = State().INK || '#241810';
    ctx.save();
    // Crisp pill badge
    G.box(ctx, cx - 28, tipY - 29, 56, 20, 10, '#FFE078', 2, ink);
    G.txt(ctx, label, cx, tipY - 18.5, 10.5, ink, 'center', false, 900);
    // Downward triangle pointer
    G.poly(ctx, [cx - 8, tipY - 9, cx + 8, tipY - 9, cx, tipY + 1], '#FFE078', 2, ink);
    ctx.restore();
  }

  // ===================== Modals (#181008 0.72 dim overlay) =====================
  function drawDimOverlay(ctx) {
    const St = State();
    ctx.save();
    ctx.fillStyle = 'rgba(24, 16, 8, 0.72)';
    ctx.fillRect(0, 0, St.W || 405, St.H || 740);
    ctx.restore();
  }

  function wrapText(ctx, text, maxW) {
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // (a) Roguelike Draft Modal
  function drawDraftModal(ctx, B) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const ink = St.INK || '#241810';
    const synTable = D.SYNERGIES || {};
    const rarTable = D.RARITY || [];

    drawDimOverlay(ctx);

    const top = Math.max(58, 48 + safeTop());
    G.drawRibbon(ctx, W / 2, top, 250, 38, 'GELOMBANG BERES!', '#F5B222', '#FFFDF5');
    G.outlined(ctx, 'Pilih 1 Buff · 2 Kartu sama = Sinergi!', W / 2, top + 54, 12.5, '#F6E9C9', 2.8, ink);

    const cards = B.draft || [];
    const draftSynCounts = {};
    for (const card of cards) {
      const k = (card && (card.synergy || card.tag)) || 'API';
      draftSynCounts[k] = (draftSynCounts[k] || 0) + 1;
    }

    const cardX = 24;
    const cardW = W - 48;
    const cardH = 112;
    const gap = 14;
    const startY = top + 76;

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const cy = startY + i * (cardH + gap);
      const synKey = c.synergy || c.tag || 'API';
      const syn = synTable[synKey] || { name: synKey, col: '#F5B222', icon: 'star' };
      const rar = rarTable[c.rarity || 0] || { col: '#3B9BE8' };
      const owned = (B.tags && B.tags[synKey]) || 0;
      const completesOwned = owned >= 1 && !(B.synergies && B.synergies[synKey]);
      const pairedInDraft = (draftSynCounts[synKey] || 0) >= 2;
      const hasComboHook = completesOwned || pairedInDraft;

      G.drawParchmentCard(ctx, cardX, cy, cardW, cardH, 14, {
        accent: hasComboHook ? '#F5B222' : rar.col,
        accentW: hasComboHook ? 2.8 : 2.2,
        sheen: (c.rarity || 0) >= 2 || completesOwned,
        shadowY: 4
      });

      // Synergy icon medallion on left
      G.circ(ctx, cardX + 38, cy + cardH / 2, 24, syn.col || '#F5B222', 2.4, ink);
      G.drawIcon(ctx, syn.icon || 'star', cardX + 38, cy + cardH / 2, 24, '#FFFDF5');

      // Synergy tag pill
      G.box(ctx, cardX + 72, cy + 16, 62, 19, 9.5, syn.col || '#F5B222', 1.8, ink);
      G.outlined(ctx, synKey, cardX + 103, cy + 26, 9.5, '#FFFDF5', 2.2, ink);

      // Crisp gold 'SINERGI!' / 'PASANGAN!' corner badge when card triggers or pairs synergy
      if (hasComboHook) {
        const badgeTxt = completesOwned ? 'SINERGI!' : 'PASANGAN!';
        const bw = completesOwned ? 74 : 84;
        const bx = cardX + cardW - bw - 10;
        G.box(ctx, bx, cy - 8, bw, 19, 9.5, '#FFD447', 1.9, ink);
        G.drawIcon(ctx, 'star', bx + 11, cy + 1.5, 10, '#FFFDF5');
        G.txt(ctx, badgeTxt, bx + bw / 2 + 5, cy + 2, 8.8, '#3A2108', 'center', false, 900);
      }

      // Title + wrapped Indonesian description
      G.txt(ctx, c.name || 'Buff', cardX + 72, cy + 49, 15.5, ink, 'left', false, 900);
      ctx.font = `700 11.5px ${St.FONT || 'sans-serif'}`;
      const lines = wrapText(ctx, c.desc || '', cardW - 168);
      for (let li = 0; li < Math.min(2, lines.length); li++) {
        G.txt(ctx, lines[li], cardX + 72, cy + 70 + li * 15, 11.5, '#5E4229', 'left', false, 700);
      }

      // Tactile PILIH button
      G.drawTactileBtn(ctx, cardX + cardW - 86, cy + cardH / 2 - 21, 74, 42, {
        style: 'green',
        label: 'PILIH',
        size: 12.5,
        r: 11,
        lip: 4,
        cb: () => {
          playSfx('card');
          if (typeof Combat().pickDraftCard === 'function') Combat().pickDraftCard(i);
        }
      });
    }

    // Bottom cleanly spaced 'AMBIL SEMUA (IKLAN)' button
    const allBtnY = Math.min(H - safeBottom() - 78, startY + cards.length * (cardH + gap) + 12);
    G.drawTactileBtn(ctx, 40, allBtnY, W - 80, 50, {
      style: 'gold',
      icon: 'video',
      iconSize: 18,
      label: 'AMBIL SEMUA (IKLAN)',
      sub: 'Aktifkan 3 Kartu Sekaligus!',
      subColor: '#3A2108',
      size: 14,
      subSize: 10.5,
      r: 14,
      lip: 5,
      pulse: true,
      glow: 'rgba(255,224,120,0.45)',
      cb: () => {
        playSfx('click');
        requestAd('Ambil Semua 3 Kartu Buff', () => {
          if (typeof Combat().pickDraftCard === 'function') Combat().pickDraftCard(-1);
        });
      }
    });
  }

  // (b) Pause Modal
  function drawPauseModal(ctx) {
    const St = State();
    const S = St.S || {};
    const settings = S.settings || { sfx: true, bgm: true };
    const G = GFX();
    const W = St.W || 405;
    const H = St.H || 740;

    drawDimOverlay(ctx);

    const pw = 310;
    const ph = 326;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 - 10;

    G.drawParchmentCard(ctx, px, py, pw, ph, 18, { shadowY: 6 });
    G.drawRibbon(ctx, W / 2, py - 18, 186, 36, 'JEDA', '#6B4426', '#FFFDF5');

    // Resume
    G.drawTactileBtn(ctx, px + 28, py + 42, pw - 56, 48, {
      style: 'green',
      icon: 'play',
      label: 'LANJUT',
      size: 15.5,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
      }
    });

    // Restart
    G.drawTactileBtn(ctx, px + 28, py + 102, pw - 56, 46, {
      style: 'gold',
      label: 'ULANGI BABAK',
      size: 14,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
        if (typeof Combat().startBattle === 'function') Combat().startBattle(S.stage || 0);
      }
    });

    // SFX & BGM toggles side-by-side
    const togW = (pw - 68) / 2;
    G.drawTactileBtn(ctx, px + 28, py + 162, togW, 48, {
      style: settings.sfx !== false ? 'blue' : 'gray',
      icon: settings.sfx !== false ? 'soundOn' : 'soundOff',
      label: 'SFX',
      sub: settings.sfx !== false ? 'NYALA' : 'MATI',
      size: 12.5,
      subSize: 9.5,
      r: 12,
      lip: 4,
      cb: () => {
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        S.settings.sfx = !(S.settings.sfx !== false);
        if (typeof St.save === 'function') St.save();
        if (typeof Audio().syncSettings === 'function') Audio().syncSettings();
        if (S.settings.sfx) playSfx('click');
      }
    });
    G.drawTactileBtn(ctx, px + 40 + togW, py + 162, togW, 48, {
      style: settings.bgm !== false ? 'blue' : 'gray',
      icon: settings.bgm !== false ? 'soundOn' : 'soundOff',
      label: 'BGM',
      sub: settings.bgm !== false ? 'NYALA' : 'MATI',
      size: 12.5,
      subSize: 9.5,
      r: 12,
      lip: 4,
      cb: () => {
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        S.settings.bgm = !(S.settings.bgm !== false);
        if (typeof St.save === 'function') St.save();
        if (typeof Audio().syncSettings === 'function') Audio().syncSettings();
        playSfx('click');
      }
    });

    // Main Menu
    G.drawTactileBtn(ctx, px + 28, py + 232, pw - 56, 46, {
      style: 'wood',
      icon: 'castle',
      label: 'MENU UTAMA',
      size: 14,
      r: 13,
      lip: 4.5,
      cb: () => {
        playSfx('click');
        St.RT.paused = false;
        St.RT.screen = 'menu';
        if (typeof Combat().initMenuDiorama === 'function') Combat().initMenuDiorama();
      }
    });
  }

  // (c) Victory / Defeat End Modal
  function drawEndModal(ctx, B) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const ink = St.INK || '#241810';
    const win = B.state === 'win';
    const stages = D.STAGES || [];
    const curIdx = B.stageIdx != null ? B.stageIdx : (S.stage || 0);
    const hasNext = curIdx < stages.length - 1;

    drawDimOverlay(ctx);

    const pw = 332;
    const ph = win ? 404 : 396;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 - 4;

    G.drawParchmentCard(ctx, px, py, pw, ph, 18, {
      accent: win ? '#F5B222' : '#DC443A',
      accentW: 2.8,
      sheen: win,
      shadowY: 6
    });

    G.drawRibbon(ctx, W / 2, py - 20, 232, 42,
      win ? 'MENANG!' : 'KALAH...', win ? '#F5B222' : '#DC443A', '#FFFDF5');

    if (win) {
      // 3 Stars Celebration Row
      const starsEarned = Math.max(1, Math.min(3, B.starsEarned || 1));
      const starY = py + 58;
      for (let i = 0; i < 3; i++) {
        const sx = W / 2 + (i - 1) * 56;
        const sy = starY + (i === 1 ? -10 : 0);
        const lit = i < starsEarned;
        G.drawIcon(ctx, lit ? 'star' : 'starEmpty', sx, sy, i === 1 ? 46 : 38, lit ? '#FFD447' : '#8C7A66');
      }

      // Stage Name
      const stName = (stages[curIdx] && stages[curIdx].name) || `Babak ${curIdx + 1}`;
      G.txt(ctx, stName, W / 2, py + 98, 13.5, '#5E4229', 'center', false, 800);

      // BOTH Gold AND Gems Rewards Panel
      G.box(ctx, px + 24, py + 116, pw - 48, 66, 12, '#EFE0B8', 2.2, ink);
      const rMid = W / 2;

      // Gold side
      G.drawIcon(ctx, 'coin', rMid - 72, py + 149, 26);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), rMid - 28, py + 149, 18, '#FFE078', 3.4, ink);

      // Divider
      ctx.strokeStyle = 'rgba(94,66,41,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rMid + 14, py + 128); ctx.lineTo(rMid + 14, py + 170); ctx.stroke();

      // Gems side
      G.drawIcon(ctx, 'gem', rMid + 42, py + 149, 24);
      G.outlined(ctx, '+' + fmt(B.rewardGems || 0), rMid + 84, py + 149, 18, '#FF9CE3', 3.4, ink);

      // KLAIM x2 (IKLAN)
      G.drawTactileBtn(ctx, px + 24, py + 200, pw - 48, 52, {
        style: 'gold',
        icon: 'video',
        label: 'KLAIM x2 EMAS (IKLAN)',
        sub: `+${fmt((B.rewardGold || 0) * 2)} Emas & +${fmt(B.rewardGems || 0)} Permata`,
        subColor: '#3A2108',
        size: 13.5,
        subSize: 10,
        r: 13,
        lip: 5,
        pulse: true,
        cb: () => {
          playSfx('click');
          requestAd('Klaim x2 Emas', () => {
            if (typeof Combat().claimEnd === 'function') Combat().claimEnd(true);
            if (hasNext) S.stage = curIdx + 1;
            if (typeof St.save === 'function') St.save();
            St.RT.screen = 'castle';
          });
        }
      });

      // LANJUT BABAK
      G.drawTactileBtn(ctx, px + 24, py + 266, pw - 48, 50, {
        style: 'green',
        icon: 'play',
        label: hasNext ? `LANJUT BABAK ${curIdx + 2}` : 'KLAIM & UPGRADE',
        size: 14.5,
        r: 13,
        lip: 5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          if (hasNext) {
            S.stage = curIdx + 1;
            if (typeof St.save === 'function') St.save();
            if (typeof Combat().startBattle === 'function') Combat().startBattle(S.stage);
          } else {
            St.RT.screen = 'castle';
          }
        }
      });

      // BAGIKAN button
      G.drawTactileBtn(ctx, px + 56, py + 330, pw - 112, 44, {
        style: 'blue',
        icon: 'share',
        label: 'BAGIKAN',
        size: 13,
        r: 12,
        lip: 4,
        cb: () => {
          playSfx('click');
          const P = Plat();
          if (typeof P.shareAppMessage === 'function') {
            P.shareAppMessage({
              title: `Aku baru menaklukkan ${stName} di Summon Clash!`
            });
          }
          if (FX().toast) FX().toast('Terima kasih sudah berbagi!', '#FFE078');
        }
      });
    } else {
      // DEFEAT: Loss recovery screen
      const pctLeft = Math.max(1, Math.min(100, B.enemyHpPctLeft || Math.round((B.eHp / Math.max(1, B.eMax)) * 100)));
      G.txt(ctx, `Kastil Musuh Sisa ${pctLeft}% HP!`, W / 2, py + 52, 16, '#8F201A', 'center', false, 900);

      G.drawProgressBar(ctx, px + 26, py + 72, pw - 52, 22, pctLeft / 100, '#DC443A', '#3B2313', {
        lw: 2.4,
        label: `${pctLeft}% TERSISA`,
        labelSize: 11
      });

      // Consolation gold pill
      G.box(ctx, px + 76, py + 106, pw - 152, 32, 16, '#EFE0B8', 2, ink);
      G.drawIcon(ctx, 'coin', W / 2 - 36, py + 122, 18);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), W / 2 + 12, py + 122.5, 14, '#FFE078', 3, ink);

      let by = py + 154;

      // BANGKIT +55% HP (IKLAN) if not yet revived
      if (!B.revived) {
        G.drawTactileBtn(ctx, px + 24, by, pw - 48, 54, {
          style: 'blue',
          icon: 'video',
          label: 'BANGKIT +55% HP (IKLAN)',
          sub: 'Sapu Musuh Dekat & Lanjut Tarung!',
          size: 13.5,
          subSize: 10,
          r: 13,
          lip: 5,
          pulse: true,
          glow: 'rgba(135,201,255,0.55)',
          cb: () => {
            playSfx('click');
            requestAd('Bangkit +55% HP', () => {
              if (typeof Combat().reviveBattle === 'function') Combat().reviveBattle();
            });
          }
        });
        by += 68;
      }

      // UPGRADE & COBA LAGI (goes to castle hub)
      G.drawTactileBtn(ctx, px + 24, by, pw - 48, 52, {
        style: 'gold',
        icon: 'castle',
        label: 'UPGRADE & COBA LAGI',
        size: 14,
        r: 13,
        lip: 5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          St.RT.screen = 'castle';
        }
      });
      by += 66;

      // ULANG CEPAT
      G.drawTactileBtn(ctx, px + 24, by, pw - 48, 48, {
        style: 'green',
        icon: 'play',
        label: 'ULANG CEPAT',
        size: 14,
        r: 13,
        lip: 4.5,
        cb: () => {
          playSfx('click');
          if (typeof Combat().claimEnd === 'function') Combat().claimEnd(false);
          if (typeof Combat().startBattle === 'function') Combat().startBattle(curIdx);
        }
      });
    }
  }

  // ===================== Main Entry =====================
  function draw(ctx) {
    const St = State();
    const RT = St.RT || {};
    const B = RT.B;
    if (!ctx || !B) return;

    const D = Data();
    const stages = D.STAGES || [];
    const st = stages[Math.min(stages.length - 1, Math.max(0, B.stageIdx || 0))] || {};
    const modalOpen = isModalOpen(B);

    // Subtle screen shake offset from SummonFX
    const sh = (typeof FX().getShakeOffset === 'function') ? FX().getShakeOffset() : { x: 0, y: 0 };
    ctx.save();
    if (sh.x || sh.y) ctx.translate(sh.x, sh.y);
    drawBattleground(ctx, B, st);
    ctx.restore();

    // HUD & Command Dock
    drawTopHUD(ctx, B, modalOpen);
    drawCommandDock(ctx, B, modalOpen);

    // Active Modal Overlay (mutually exclusive)
    if (RT.paused) {
      drawPauseModal(ctx);
    } else if (B.state === 'draft') {
      drawDraftModal(ctx, B);
    } else if (B.state === 'win' || B.state === 'lose') {
      drawEndModal(ctx, B);
    }
  }

  g.SummonBattleScreen = {
    draw,
    drawBattleground,
    drawTopHUD,
    drawCommandDock,
    drawDraftModal,
    drawPauseModal,
    drawEndModal,
    drawCastleCracks,
    drawStarCrown,
    drawBossTelegraph
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
