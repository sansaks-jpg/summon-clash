/* =========================================================================
   SUMMON CLASH — Battle Screen (Pure Canvas 2D, Zero DOM)
   Clash Royale 4-Card Hand + NEXT Preview + 0-10 Segmented Elixir Dock,
   Calibrated Facing/Scale Arena, Clean Top HUD, & Crisp Modals.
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

  const RARITY_KEYS = ['common', 'rare', 'epic', 'legendary'];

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

  function getAllyDef(id) {
    const D = Data();
    if (D.ALLIES_BY_ID && D.ALLIES_BY_ID[id]) return D.ALLIES_BY_ID[id];
    const list = D.ALLIES || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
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

  // ===================== Golden Star Crown (Lv2 / Lv3 Evolved Allies) =====================
  function drawStarCrown(ctx, x, y, star, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const bob = Math.sin(T * 5 + x * 0.08) * 1.8;
    const cy = y + bob;

    ctx.save();
    if (star >= 3) {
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

      if (typeof FX().drawProjectile === 'function') {
        FX().drawProjectile(ctx, p, x, y, ang);
        continue;
      }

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

    // Warning callout above boss
    const wy = u.y - (u.def.size || 88) - 22 + Math.sin(T * 20) * 3;
    G.outlined(ctx, '! AWAS !', u.x, wy, 13, '#FF6B57', 3.4, State().INK || '#241810');
    ctx.restore();
  }

  // ===================== Battleground Layer =====================
  function drawBattleground(ctx, B, st) {
    const St = State();
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const LY = St.LANE_Y || 358;
    const PX = St.P_CASTLE_X || 58;
    const EX = St.E_CASTLE_X || 347;
    const RT = St.RT || {};
    const IMG = RT.IMG || {};
    const T = RT.T || 0;
    const isFever = (B.feverT || 0) > 0;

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
    if (isFever) {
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

    // 2) Castles with calibrated heights from SummonData.CASTLE_SIZES (player: 112, enemy: 108)
    const castleSizes = D.CASTLE_SIZES || { player: 112, enemy: 108 };
    const pCastleH = castleSizes.player || 112;
    const eCastleH = castleSizes.enemy || 108;
    const castleY = LY + 8;
    const pRatio = Math.max(0, Math.min(1, B.pHp / Math.max(1, B.pMax)));
    const eRatio = Math.max(0, Math.min(1, B.eHp / Math.max(1, B.eMax)));

    // Player castle
    G.drawSprite(ctx, IMG.castle_player, PX, castleY, pCastleH, false, 1, {
      key: 'castle_player',
      hitFlash: B.pFlash > 0 ? Math.min(1, B.pFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (pRatio < 0.5) {
      drawCastleCracks(ctx, PX, castleY, pCastleH, 1 - pRatio, T);
    }

    // Enemy castle
    G.drawSprite(ctx, IMG.castle_enemy, EX, castleY, eCastleH, false, 1, {
      key: 'castle_enemy',
      hitFlash: B.eFlash > 0 ? Math.min(1, B.eFlash * 7) : 0,
      shadowScale: 1.05
    });
    if (eRatio < 0.85) {
      drawCastleCracks(ctx, EX, castleY, eCastleH, 1 - eRatio, T);
    }

    // Clean HP bars with castle icons above both castles
    const barW = 86;
    const barH = 12;
    const pBarY = castleY - pCastleH - 22;
    const eBarY = castleY - eCastleH - 22;
    const barY = Math.min(pBarY, eBarY);
    const isBossWave = B.waveIdx >= (B.waves ? B.waves.length : 5) ||
      (B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);

    // Player Castle HP bar
    G.drawProgressBar(ctx, PX - barW / 2 + 8, barY, barW, barH, pRatio,
      pRatio < 0.35 ? '#DC443A' : '#43B85A', '#2B1B11', { lw: 2 });
    G.drawIcon(ctx, 'castle', PX - barW / 2 + 2, barY + barH / 2, 22, '#87C9FF');
    G.outlined(ctx, fmt(B.pHp), PX + 8, barY - 9, 10.5, pRatio < 0.35 ? '#FF9A91' : '#D9FFE0', 2.8);

    // Enemy Castle HP bar (with 66%/33% gold notch markers on Boss wave)
    G.drawProgressBar(ctx, EX - barW / 2 - 8, barY, barW, barH, eRatio, '#DC443A', '#2B1B11', {
      lw: 2,
      ticks: isBossWave ? [0.33, 0.66] : null,
      tickColor: '#FFE078',
      tickW: 2
    });
    G.drawIcon(ctx, 'castle', EX + barW / 2 - 2, barY + barH / 2, 22, '#FF8F85');
    G.outlined(ctx, fmt(B.eHp), EX - 8, barY - 9, 10.5, '#FFD6CF', 2.8);

    // 3) Boss Telegraph Rings (drawn underneath units for ground readability)
    const sorted = (B.units || []).slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      if (u.def && u.def.boss && u.bossWindup > 0) {
        drawBossTelegraph(ctx, u, T);
      }
    }

    // 4) Depth-sorted Allies & Enemies (CRITICAL: nativeDir + facing ensures ZERO backwards sprites!)
    for (const u of sorted) {
      const def = u.def;
      if (!def) continue;
      const sheetImg = def.sheet ? IMG[def.sheet] : null;
      const useSheet = !!(sheetImg && sheetImg.width > 0 && sheetImg.height > 0);
      const img = useSheet ? sheetImg : IMG[def.img];
      const baseSize = (def.size || 54) * (u.sizeMult || 1);
      const isDragon = def.id === 'dragon';
      const star = u.star || 1;
      const nativeDir = def.nativeDir || (u.side === 1 ? 'right' : 'left');
      const facing = u.side === 1 ? 'right' : 'left';

      // Sprite sheet frame selection (4x2: Row 0 walk 0..3, Row 1 attack 4..7)
      let frameIdx = 0;
      const atkAnim = (u.attackAnimT !== undefined) ? u.attackAnimT : 0;
      if (useSheet) {
        if (atkAnim > 0) {
          const progress = 1 - Math.min(1, atkAnim / 0.56);
          frameIdx = 4 + Math.min(3, Math.floor(progress * 4));
        } else {
          frameIdx = Math.floor((u.animPhase || 0) * 4.8) % 4;
        }
      }

      // Elastic spawn pop
      let sx = 1, sy = 1;
      if (u.spawnT > 0) {
        const k = 1 - Math.min(1, u.spawnT / 0.30);
        const pop = k < 0.65 ? (0.45 + (k / 0.65) * 0.72) : (1.17 - ((k - 0.65) / 0.35) * 0.17);
        sx = pop;
        sy = pop;
      }

      // Clean natural motion for hand-drawn sprite sheets; fallback bounce/tilt for static sprites
      const walkBob = (useSheet || u.dying > 0) ? 0 : Math.abs(Math.sin((u.walk || 0) * 9.5)) * (isDragon ? 4 : 5.5);
      const hover = isDragon ? (useSheet ? (8 + Math.sin(T * 4 + u.x * 0.05) * 2.5) : (10 + Math.sin(T * 5 + u.x * 0.05) * 3.5)) : 0;
      const lunge = useSheet
        ? (atkAnim > 0 ? Math.sin(Math.min(1, atkAnim / 0.56) * Math.PI) * 3.5 * u.side : 0)
        : (u.atkT > 0 ? Math.sin((u.atkT / 0.26) * Math.PI) * 9 * u.side : 0);
      const tilt = u.dying > 0
        ? (1 - u.dying / 0.28) * 1.45 * -u.side
        : (useSheet ? 0 : (u.atkT > 0 ? 0.14 * u.side : Math.sin((u.walk || 0) * 9.5) * 0.05));
      const alpha = u.dying > 0 ? Math.max(0, u.dying / 0.28) : 1;

      const drawX = u.x + lunge;
      const drawY = u.y - walkBob - hover;

      G.drawSprite(ctx, img, drawX, drawY, baseSize, false, alpha, {
        key: useSheet ? def.sheet : def.img,
        sheetCols: useSheet ? 4 : undefined,
        sheetRows: useSheet ? 2 : undefined,
        frameIdx: useSheet ? frameIdx : undefined,
        nativeDir: nativeDir,
        facing: facing,
        star: u.side === 1 ? star : 1,
        hurtFlash: u.hurtT || 0,
        hitFlash: u.hitT > 0 ? 0.85 : 0,
        auraColor: (u.side === 1 && isFever && star < 2) ? 'rgba(255,214,70,0.65)' : undefined,
        tilt: tilt,
        sx: sx,
        sy: sy,
        shadowOffsetY: walkBob + hover
      });

      // Frost tint indicator when slowed
      if (u.side === -1 && u.slowT > 0 && u.dying === 0) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        G.drawIcon(ctx, 'ice', drawX, drawY - baseSize * 0.76, 11, '#7CE8FF');
        ctx.restore();
      }

      // Golden Star Crowns above evolved allies (Lv2 / Lv3)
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

  // ===================== Top HUD & Smart Ad Pills (y=10+sT..96+sT) =====================
  function drawTopHUD(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const ink = St.INK || '#241810';
    const topY = 10 + safeTop();
    const set = S.settings || { sfx: true, bgm: true };
    const anyAudio = (set.sfx !== false) || (set.bgm !== false);

    // 1) Gold Pill (Total + Round delta)
    const totalGold = (S.gold || 0) + (B.goldRun || 0);
    const bump = B.goldBump > 0 ? 1 + Math.sin((B.goldBump / 0.16) * Math.PI) * 0.1 : 1;
    ctx.save();
    ctx.translate(62, topY + 16);
    ctx.scale(bump, bump);
    ctx.translate(-62, -(topY + 16));
    G.drawWoodPanel(ctx, 10, topY, 104, 32, 16, { dark: true, rivets: false, planks: false, lw: 2.4, shadowY: 2 });
    G.drawIcon(ctx, 'coin', 26, topY + 16, 22);
    G.txt(ctx, fmt(totalGold), 41, topY + 15.5, 13, '#FFE078', 'left', true, 900);
    if (B.goldRun > 0) {
      G.txt(ctx, '+' + fmt(B.goldRun), 108, topY + 16, 9, '#86E89B', 'right', true, 800);
    }
    ctx.restore();

    // 2) Stage/Wave Ribbon ('Gelombang X/5' or crimson 'BOS!')
    const totalWaves = (B.waves && B.waves.length) || 5;
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBoss = !!(curWave && curWave.isBoss);
    const waveLabel = isBoss ? 'BOS!' : `Gelombang ${Math.max(1, B.waveIdx)}/${totalWaves}`;
    G.drawRibbon(ctx, W / 2 - 2, topY + 2, 126, 28, waveLabel, isBoss ? '#DC443A' : '#6B4426', '#FFFDF5');

    // 3) Quick Sound Toggle (brightened #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 84, topY, 34, 32, {
      style: anyAudio ? 'wood' : 'gray',
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        const A = Audio();
        if (typeof A.unlock === 'function') A.unlock();
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        const next = !anyAudio;
        S.settings.sfx = next;
        S.settings.bgm = next;
        if (typeof St.save === 'function') St.save();
        if (typeof A.syncSettings === 'function') A.syncSettings();
        if (next) playSfx('click');
      }
    });
    if (anyAudio) {
      G.box(ctx, W - 81, topY + 3, 28, 26, 7, '#5E3D24', 0);
    }
    G.drawIcon(ctx, anyAudio ? 'soundOn' : 'soundOff', W - 67, topY + 16, 22, '#FFF5DC');

    // 4) Pause Button (brightened #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 44, topY, 34, 32, {
      style: 'wood',
      r: 10,
      lip: 3,
      cb: modalOpen ? null : () => {
        playSfx('click');
        St.RT.paused = true;
      }
    });
    G.box(ctx, W - 41, topY + 3, 28, 26, 7, '#5E3D24', 0);
    G.drawIcon(ctx, 'pause', W - 27, topY + 16, 22, '#FFF5DC');

    // 5) Sub-HUD Row: Active Synergy Badges (left) + Combo Pill (right)
    const subY = topY + 38;
    const activeSyns = typeof Combat().getActiveSynergies === 'function' ? Combat().getActiveSynergies() : [];
    const synTable = D.SYNERGIES || {};
    let sx = 10;
    for (const key of activeSyns) {
      const sInfo = synTable[key] || { name: key, col: '#F5B222', icon: 'star' };
      const pw = 56;
      G.box(ctx, sx, subY, pw, 21, 10.5, sInfo.col || '#F5B222', 2, ink);
      G.drawIcon(ctx, sInfo.icon || 'star', sx + 12, subY + 10.5, 12.5, '#FFFDF5');
      G.outlined(ctx, key, sx + 36, subY + 11, 9.5, '#FFFDF5', 2.4, ink);
      sx += pw + 4;
    }

    // Combo Callout Pill (when combo >= 2)
    if (B.combo >= 2) {
      const pulse = 1 + Math.sin((St.RT.T || 0) * 14) * 0.05;
      const cw = 96;
      const cx = W - 10 - cw;
      ctx.save();
      ctx.translate(cx + cw / 2, subY + 10.5);
      ctx.scale(pulse, pulse);
      ctx.translate(-(cx + cw / 2), -(subY + 10.5));
      G.box(ctx, cx, subY, cw, 21, 10.5, B.combo >= 10 ? '#DC443A' : '#F5B222', 2.2, ink);
      G.outlined(ctx, `x${B.combo} COMBO!`, cx + cw / 2, subY + 11, 10.5, '#FFFDF5', 2.8, ink);
      ctx.restore();
    }

    // 6) Boss Phase HP Bar (on Boss wave while boss is alive)
    const hasBossBar = !!(B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);
    if (hasBossBar) {
      const bw = 200;
      const bx = (W - bw) / 2;
      const by = subY + 25;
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

    // 7) Smart Ad Pills: ONLY when !adsSuppressed() and NEVER behind/overlapping modals
    const suppressed = typeof Combat().adsSuppressed === 'function' ? Combat().adsSuppressed() : false;
    if (!modalOpen && !suppressed) {
      const adY = subY + (hasBossBar ? 44 : 26);

      // Left: x1.5 Speed Pill
      G.drawTactileBtn(ctx, 10, adY, 84, 28, {
        style: B.speedOn ? 'green' : 'blue',
        label: B.speedOn ? 'x1.5 ON' : 'x1.5',
        icon: B.speedOn ? 'play' : 'video',
        iconSize: 20,
        iconGap: 5,
        size: 10.5,
        r: 14,
        lip: 2.5,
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

      // Right: +4 Eliksir Pill (one-time per battle)
      if (!B.manaAdUsed) {
        G.drawTactileBtn(ctx, W - 114, adY, 104, 28, {
          style: 'purple',
          label: '+4 Eliksir',
          icon: 'video',
          iconSize: 20,
          iconGap: 5,
          size: 10.5,
          r: 14,
          lip: 2.5,
          cb: () => {
            playSfx('click');
            requestAd('+4 Eliksir Instan', () => {
              B.manaAdUsed = true;
              const maxEl = B.elixirMax || Combat().ELIXIR_MAX || 10;
              B.elixir = Math.min(maxEl, (B.elixir || 0) + 4);
              B.mana = B.elixir;
              if (FX().floatTxt) FX().floatTxt(W / 2, (St.LANE_Y || 358) - 24, '+4 ELIKSIR!', '#E2A6FF', 18, true);
              playSfx('altar');
            });
          }
        });
      }
    }
  }

  // ===================== Ultimate PETIR Circular Orb =====================
  function drawUltimateOrb(ctx, cx, cy, r, ultPct, modalOpen, T) {
    const G = GFX();
    const ink = State().INK || '#241810';
    const ready = ultPct >= 100;
    const pulse = ready ? (1 + Math.sin(T * 10) * 0.06) : 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // Glowing golden aura when ready
    if (ready) {
      const rg = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r + 11);
      rg.addColorStop(0, 'rgba(255,220,70,0.72)');
      rg.addColorStop(1, 'rgba(255,190,40,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(20,12,6,0.5)';
    ctx.beginPath();
    ctx.arc(0, 3, r + 2, 0, Math.PI * 2);
    ctx.fill();

    // Base orb body
    const bg = ctx.createLinearGradient(0, -r, 0, r);
    if (ready) {
      bg.addColorStop(0, '#FFE478');
      bg.addColorStop(0.55, '#F5A623');
      bg.addColorStop(1, '#B86606');
    } else {
      bg.addColorStop(0, '#536088');
      bg.addColorStop(0.6, '#394262');
      bg.addColorStop(1, '#242A40');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = ready ? '#FFF5CC' : ink;
    ctx.stroke();

    // Charge ring arc (when < 100%)
    if (!ready && ultPct > 0) {
      const startA = -Math.PI / 2;
      const endA = startA + (Math.PI * 2) * (ultPct / 100);
      ctx.strokeStyle = '#7CE8FF';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r - 3, startA, endA);
      ctx.stroke();
    }

    // Clean dark circular backing behind bolt so it stays crisp at 0%-24% charge
    ctx.fillStyle = ready ? 'rgba(66, 36, 8, 0.38)' : 'rgba(16, 20, 34, 0.62)';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Crisp lightning bolt icon (30px even while charging)
    G.drawIcon(ctx, 'bolt', 0, -5, 30, ready ? '#FFFDF5' : '#D2E2FF');
    // Label / %
    G.outlined(ctx, ready ? 'PETIR!' : `${ultPct}%`, 0, r - 8, ready ? 9.5 : 8.5,
      ready ? '#FFFDF5' : '#DCE4FA', 2.4, ink);

    ctx.restore();

    // Register clickable hit region
    if (!modalOpen && ready && typeof G.registerBtn === 'function') {
      G.registerBtn(cx - r - 4, cy - r - 4, (r + 4) * 2, (r + 4) * 2, () => {
        if (typeof Combat().fireUltimate === 'function') Combat().fireUltimate();
      }, 'ult_orb_btn');
    }
  }

  // ===================== Clash Royale 4-Card Hand + Elixir Dock (y=542..734-sB) =====================
  function drawCommandDock(ctx, B, modalOpen) {
    const St = State();
    const S = St.S || {};
    const G = GFX();
    const D = Data();
    const W = St.W || 405;
    const H = St.H || 740;
    const T = (St.RT && St.RT.T) || 0;
    const ink = St.INK || '#241810';
    const dockH = 192;
    const dockY = H - safeBottom() - dockH - 6;

    const elixirMax = Math.max(1, B.elixirMax || Combat().ELIXIR_MAX || 10);
    const elixirCur = Math.max(0, Math.min(elixirMax, B.elixir || 0));
    const elixirFloor = Math.floor(elixirCur);
    const elixirFrac = elixirCur - elixirFloor;
    const isFever = (B.feverT || 0) > 0;
    const isDouble = !!B.doubleElixir || isFever;

    // 1) Optional floating pills cleanly ABOVE the dock (never crowding cards)
    if (!modalOpen) {
      // Left: Evolution 2/3 live candidate hint
      const evoCands = typeof Combat().getEvoCandidates === 'function' ? Combat().getEvoCandidates() : [];
      if (evoCands.length > 0) {
        const topEvo = evoCands[0];
        const evoName = (topEvo.def && topEvo.def.name) || topEvo.id;
        const nextLv = (topEvo.star || 1) + 1;
        const ew = Math.min(188, Math.max(122, G.txtW(ctx, `${evoName} 2/3 -> Lv.${nextLv}`, 9.5, 900) + 28));
        G.box(ctx, 12, dockY - 25, ew, 20, 10, '#3B2313', 2, '#FFE078');
        G.drawIcon(ctx, 'star', 24, dockY - 15, 11.5, '#FFD447');
        G.outlined(ctx, `${evoName} 2/3`, 34, dockY - 14.5, 9.5, '#FFE88A', 2.2, ink, 'left');
      }

      // Right: Glowing '2x ELIKSIR!' / 'FEVER!' gold pill
      if (isDouble) {
        const pulse = 1 + Math.sin(T * 10) * 0.05;
        const label = isFever ? `FEVER ${B.feverT.toFixed(1)}d` : '2x ELIKSIR!';
        const pw = 104;
        const px = W - 12 - pw;
        ctx.save();
        ctx.translate(px + pw / 2, dockY - 15);
        ctx.scale(pulse, pulse);
        ctx.translate(-(px + pw / 2), -(dockY - 15));
        G.box(ctx, px, dockY - 25, pw, 20, 10, '#F5B222', 2.2, '#FFF5CC');
        G.drawIcon(ctx, isFever ? 'bolt' : 'elixir', px + 14, dockY - 15, 12.5, isFever ? '#FFFDF5' : '#FFF099');
        G.outlined(ctx, label, px + pw / 2 + 7, dockY - 14.5, 9.8, '#FFFDF5', 2.4, ink);
        ctx.restore();
      }
    }

    // 2) Carved Oak Panel with Brass Corner Rivets
    G.drawWoodPanel(ctx, 6, dockY, W - 12, dockH, 16, {
      rivets: true,
      planks: true,
      lw: 3.2,
      shadowY: 4
    });

    // Brass corner accent studs
    const brassCol = '#E6B24C';
    G.circ(ctx, 16, dockY + 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, W - 16, dockY + 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, 16, dockY + dockH - 10, 3.2, brassCol, 1.2, ink);
    G.circ(ctx, W - 16, dockY + dockH - 10, 3.2, brassCol, 1.2, ink);

    // 3) Top of Dock: Segmented 0–10 Elixir Bar with glowing crystal icon & big number
    const barRowY = dockY + 10;
    const iconCX = 32;
    const iconCY = barRowY + 14;

    // Soft glow behind elixir emblem
    ctx.save();
    const erg = ctx.createRadialGradient(iconCX, iconCY, 3, iconCX, iconCY, 22);
    erg.addColorStop(0, isDouble ? 'rgba(255,212,70,0.62)' : 'rgba(210,107,255,0.58)');
    erg.addColorStop(1, 'rgba(210,107,255,0)');
    ctx.fillStyle = erg;
    ctx.beginPath();
    ctx.arc(iconCX, iconCY, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    G.drawIcon(ctx, 'elixir', iconCX, iconCY, 28, isDouble ? '#FFC826' : '#D26BFF');
    G.outlined(ctx, String(elixirFloor), iconCX, iconCY + 2, 14, '#FFFFFF', 3.4, ink);

    // 10 segmented pips
    const trackX = 52;
    const trackY = barRowY + 5;
    const trackW = W - 68;
    const trackH = 18;
    const segGap = 3;
    const segW = (trackW - segGap * (elixirMax - 1)) / elixirMax;

    // Outer recessed oak trough
    G.box(ctx, trackX - 3, trackY - 3, trackW + 6, trackH + 6, 8, '#2B180C', 2.2, ink);

    for (let i = 0; i < elixirMax; i++) {
      const sx = trackX + i * (segW + segGap);
      // Empty dark slot
      G.box(ctx, sx, trackY, segW, trackH, 4, '#3F281A', 1.2, '#241810');

      const fill = i < elixirFloor ? 1 : (i === elixirFloor ? elixirFrac : 0);
      if (fill > 0.01) {
        const fw = segW * fill;
        ctx.save();
        ctx.beginPath();
        G.rpath(ctx, sx, trackY, segW, trackH, 4);
        ctx.clip();

        const sg = ctx.createLinearGradient(sx, trackY, sx, trackY + trackH);
        if (isDouble) {
          sg.addColorStop(0, '#FFF099');
          sg.addColorStop(0.5, '#F5B222');
          sg.addColorStop(1, '#C47608');
        } else {
          sg.addColorStop(0, '#E89BFF');
          sg.addColorStop(0.5, '#C044F0');
          sg.addColorStop(1, '#8420B5');
        }
        ctx.fillStyle = sg;
        ctx.fillRect(sx, trackY, fw, trackH);

        // Top gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fillRect(sx, trackY + 1, fw, 4.5);

        // Active frontier shine on charging pip
        if (fill < 0.99) {
          ctx.fillStyle = 'rgba(255,255,255,0.78)';
          ctx.fillRect(sx + fw - 2, trackY, 2.2, trackH);
        }
        ctx.restore();
      }
    }

    // 4) Main Dock Row: 4 Playable Clash Royale Cards (68x108)
    const hand = Array.isArray(B.hand) ? B.hand : [];
    const cardAnims = Array.isArray(B.cardAnim) ? B.cardAnim : [];
    const cardW = 68;
    const cardH = 108;
    const cardGap = 8;
    const handStartX = 14;
    const cardY = dockY + 56;
    const showFtue = !modalOpen && !!B.isFtue && (B.summonCount || 0) < 2;
    let ftueAssigned = false;

    for (let i = 0; i < 4; i++) {
      const cardId = hand[i];
      const def = getAllyDef(cardId);
      const cx = handStartX + i * (cardW + cardGap);

      if (!def) {
        G.box(ctx, cx, cardY, cardW, cardH, 10, '#3B2313', 2, ink);
        continue;
      }

      const cost = Math.max(1, Number(def.cost) || 3);
      const ready = elixirCur >= cost;
      const animObj = cardAnims[i];
      const animT = (animObj && animObj.max > 0)
        ? Math.max(0, Math.min(1, 1 - (animObj.t || 0) / animObj.max))
        : 1;
      const rarityKey = RARITY_KEYS[def.rarity || 0] || 'common';
      const unitLv = (S.unitLv && S.unitLv[def.id]) || 1;
      const isFtueCard = showFtue && ready && !ftueAssigned;
      if (isFtueCard) ftueAssigned = true;

      G.drawClashCard(ctx, cx, cardY, cardW, cardH, {
        key: def.img,
        name: (def.name || '').split(' ')[0],
        rarity: rarityKey,
        cost: cost,
        elixir: elixirCur,
        ready: ready,
        level: unitLv,
        nativeDir: def.nativeDir || 'right',
        facing: 'right',
        isFever: isFever,
        doubleElixir: isDouble,
        animT: animT,
        ftueTap: isFtueCard,
        id: modalOpen ? '' : `clash_card_${i}`,
        cb: (modalOpen || !ready) ? null : () => {
          if (typeof Combat().playCard === 'function') Combat().playCard(i);
        }
      });
    }

    // 5) Right Column: Compact 'NEXT' Preview Card (top) + PETIR Ultimate Orb (bottom)
    const rightCX = 356;
    const nextDef = typeof Combat().getNextCard === 'function' ? Combat().getNextCard() : null;
    G.outlined(ctx, 'NEXT', rightCX, dockY + 51, 9.5, '#FFE8B8', 2.4, ink);

    const nextW = 48;
    const nextH = 60;
    const nextX = rightCX - nextW / 2;
    const nextY = dockY + 59;
    if (nextDef) {
      G.drawClashCard(ctx, nextX, nextY, nextW, nextH, {
        key: nextDef.img,
        rarity: RARITY_KEYS[nextDef.rarity || 0] || 'common',
        cost: Math.max(1, Number(nextDef.cost) || 3),
        elixir: elixirCur,
        ready: true,
        compact: true,
        nativeDir: nextDef.nativeDir || 'right',
        facing: 'right',
        isFever: isFever,
        doubleElixir: isDouble
      });
    } else {
      G.box(ctx, nextX, nextY, nextW, nextH, 8, '#3B2313', 2, ink);
    }

    const ultPct = Math.floor(Math.max(0, Math.min(100, B.ult || 0)));
    drawUltimateOrb(ctx, rightCX, dockY + 153, 25, ultPct, modalOpen, T);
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
    G.outlined(ctx, 'Pilih 1 Buff', W / 2, top + 52, 13, '#F6E9C9', 2.8, ink);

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

      // Synergy icon medallion on left (subtle warm dark inner rim + 35px rich painted icon)
      G.circ(ctx, cardX + 38, cy + cardH / 2, 24, syn.col || '#F5B222', 2.4, ink);
      G.circ(ctx, cardX + 38, cy + cardH / 2, 20.5, 'rgba(36,24,16,0.22)', 1.5, 'rgba(36,24,16,0.38)');
      G.drawIcon(ctx, syn.icon || 'star', cardX + 38, cy + cardH / 2, 35, '#FFFDF5');

      // Synergy tag pill
      G.box(ctx, cardX + 72, cy + 16, 62, 19, 9.5, syn.col || '#F5B222', 1.8, ink);
      G.outlined(ctx, synKey, cardX + 103, cy + 26, 9.5, '#FFFDF5', 2.2, ink);

      // Crisp gold 'SINERGI!' / 'PASANGAN!' corner badge
      if (hasComboHook) {
        const badgeTxt = completesOwned ? 'SINERGI!' : 'PASANGAN!';
        const bw = completesOwned ? 82 : 92;
        const bx = cardX + cardW - bw - 10;
        G.box(ctx, bx, cy - 8, bw, 20, 10, '#FFD447', 1.9, ink);
        G.drawIcon(ctx, 'star', bx + 12, cy + 2, 15, '#FFFDF5');
        G.txt(ctx, badgeTxt, bx + bw / 2 + 8, cy + 2.5, 8.8, '#3A2108', 'center', false, 900);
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
      iconSize: 24,
      iconGap: 8,
      label: 'AMBIL SEMUA (IKLAN)',
      size: 14.5,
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
      icon: 'swap',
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
      icon: settings.bgm !== false ? 'music' : 'soundOff',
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
        if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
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

      // Gold & Gems Rewards Panel
      G.box(ctx, px + 24, py + 116, pw - 48, 66, 12, '#EFE0B8', 2.2, ink);
      const rMid = W / 2;

      G.drawIcon(ctx, 'coin', rMid - 72, py + 149, 26);
      G.outlined(ctx, '+' + fmt(B.rewardGold || 0), rMid - 28, py + 149, 18, '#FFE078', 3.4, ink);

      ctx.strokeStyle = 'rgba(94,66,41,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(rMid + 14, py + 128); ctx.lineTo(rMid + 14, py + 170); ctx.stroke();

      G.drawIcon(ctx, 'gem', rMid + 42, py + 149, 24);
      G.outlined(ctx, '+' + fmt(B.rewardGems || 0), rMid + 84, py + 149, 18, '#FF9CE3', 3.4, ink);

      // KLAIM x2 (IKLAN)
      G.drawTactileBtn(ctx, px + 24, py + 200, pw - 48, 52, {
        style: 'gold',
        icon: 'video',
        label: 'KLAIM x2 EMAS (IKLAN)',
        size: 14,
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

      if (!B.revived) {
        G.drawTactileBtn(ctx, px + 24, by, pw - 48, 54, {
          style: 'blue',
          icon: 'video',
          label: 'BANGKIT +55% HP (IKLAN)',
          size: 14,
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

    // Suppress FX banners whenever B.state !== 'battle' or paused so banners never bleed over modals
    const fxObj = FX();
    if ((modalOpen || B.state !== 'battle') && fxObj && Array.isArray(fxObj.banners)) {
      fxObj.banners.length = 0;
    }

    // Subtle screen shake offset from SummonFX
    const sh = (typeof FX().getShakeOffset === 'function') ? FX().getShakeOffset() : { x: 0, y: 0 };
    ctx.save();
    if (sh.x || sh.y) ctx.translate(sh.x, sh.y);
    drawBattleground(ctx, B, st);
    ctx.restore();

    // HUD & Clash Royale Command Dock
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
    drawUltimateOrb,
    drawDraftModal,
    drawPauseModal,
    drawEndModal,
    drawCastleCracks,
    drawStarCrown,
    drawBossTelegraph
  };
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
