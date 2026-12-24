/* =========================================================================
   SUMMON CLASH — First-Impression Main Menu & Modals
   Pure Canvas 2D (Zero DOM Dependencies, TikTok Mini Game Safe)
   Global: SummonMenuScreen
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy getters so load order never captures undefined globals
  const Plat   = () => g.SummonPlatform || {};
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const Audio  = () => g.SummonAudio || {};
  const FX     = () => g.SummonFX || {};
  const GFX    = () => g.SummonGFX || {};
  const Combat = () => g.SummonCombat || {};
  const Hub    = () => g.SummonHubScreen || {};

  // Local UI state for chapter browsing & 2-tap reset confirm
  let _browseStage = null;
  let _resetConfirmT = 0;

  function _W() { return State().W || 405; }
  function _H() { return State().H || 740; }
  function _LANE_Y() { return State().LANE_Y || 358; }
  function _P_CASTLE_X() { return State().P_CASTLE_X || 58; }
  function _E_CASTLE_X() { return State().E_CASTLE_X || 347; }
  function _INK() { return State().INK || '#241810'; }
  function _RT() { return State().RT || {}; }
  function _S() { return State().S || {}; }
  function _fmt(n) {
    return typeof State().fmt === 'function' ? State().fmt(n) : String(Math.floor(n || 0));
  }
  function _safeTop() {
    const rt = _RT();
    return Math.max(0, (rt.view && Number(rt.view.safeTop)) || 0);
  }

  function _todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isDailyClaimable() {
    const S = _S();
    const daily = S.daily || { day: 0, lastClaim: '' };
    return daily.lastClaim !== _todayKey();
  }

  function _currentDailyIdx() {
    const S = _S();
    const daily = S.daily || { day: 0, lastClaim: '' };
    const rewards = Data().DAILY_REWARDS || [];
    const len = rewards.length || 7;
    return Math.max(0, Math.min(len - 1, Number(daily.day) || 0));
  }

  function _syncBrowseStage() {
    const stages = Data().STAGES || [];
    const S = _S();
    if (_browseStage === null || _browseStage < 0 || _browseStage >= stages.length) {
      _browseStage = Math.max(0, Math.min(Math.max(0, stages.length - 1), S.stage || 0));
    }
    return _browseStage;
  }

  function _sfxClick() {
    const A = Audio();
    if (typeof A.unlock === 'function') A.unlock();
    if (typeof A.play === 'function') A.play('click');
  }

  function _drawBgCover(ctx, img, W, H) {
    if (!img || !img.width || !img.height) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#78C7F0');
      grad.addColorStop(0.55, '#86C96E');
      grad.addColorStop(1, '#5A7B47');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const iw = img.width;
    const ih = img.height;
    const scale = Math.max(W / iw, H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  // ===================== 1) Live Animated Diorama =====================
  function _drawDiorama(ctx, stage) {
    const G = GFX();
    const rt = _RT();
    const IMG = rt.IMG || {};
    const W = _W();
    const H = _H();
    const laneY = _LANE_Y();
    const T = rt.T || 0;

    _drawBgCover(ctx, IMG.bg, W, H);

    // Subtle biome mood tint matching selected chapter
    if (stage && stage.tint) {
      ctx.fillStyle = stage.tint;
      ctx.fillRect(0, 0, W, H);
    }

    // Warm storybook vignettes at top and bottom for crisp UI readability
    const topV = ctx.createLinearGradient(0, 0, 0, 175);
    topV.addColorStop(0, 'rgba(32, 18, 9, 0.52)');
    topV.addColorStop(0.65, 'rgba(32, 18, 9, 0.16)');
    topV.addColorStop(1, 'rgba(32, 18, 9, 0)');
    ctx.fillStyle = topV;
    ctx.fillRect(0, 0, W, 175);

    const botV = ctx.createLinearGradient(0, 405, 0, H);
    botV.addColorStop(0, 'rgba(32, 18, 9, 0)');
    botV.addColorStop(0.28, 'rgba(32, 18, 9, 0.24)');
    botV.addColorStop(1, 'rgba(28, 15, 7, 0.62)');
    ctx.fillStyle = botV;
    ctx.fillRect(0, 405, W, H - 405);

    // Castles cleanly framed at P_CASTLE_X=58 and E_CASTLE_X=347 with calibrated sizes
    const pCastX = _P_CASTLE_X();
    const eCastX = _E_CASTLE_X();
    const cs = Data().CASTLE_SIZES || {};
    G.drawSprite(ctx, IMG.castle_player, pCastX, laneY + 12, cs.player || 112, false, 1, {
      key: 'castle_player',
      shadowScale: 1.15
    });
    G.drawSprite(ctx, IMG.castle_enemy, eCastX, laneY + 12, cs.enemy || 108, false, 1, {
      key: 'castle_enemy',
      shadowScale: 1.15
    });

    // Live skirmish units from RT.diorama
    const d = rt.diorama;
    if (d && Array.isArray(d.units)) {
      const sorted = d.units.slice().sort((a, b) => a.y - b.y);
      for (let i = 0; i < sorted.length; i++) {
        const u = sorted[i];
        const def = u.def || {};
        const sheetImg = def.sheet ? IMG[def.sheet] : null;
        const useSheet = !!(sheetImg && sheetImg.width > 0 && sheetImg.height > 0);
        const spr = useSheet ? sheetImg : IMG[def.img];
        const atkAnim = (u.attackAnimT !== undefined ? u.attackAnimT : (u.atkT || 0));
        const isAtk = atkAnim > 0;
        let frameIdx = 0;
        if (useSheet) {
          if (isAtk) {
            const denom = u.attackAnimT !== undefined ? 0.56 : 0.24;
            const prog = 1 - Math.min(1, atkAnim / denom);
            frameIdx = 4 + Math.min(3, Math.floor(prog * 4));
          } else {
            frameIdx = Math.floor((u.animPhase || 0) * 4.8) % 4;
          }
        }
        const bob = useSheet ? 0 : Math.abs(Math.sin((u.walk || 0) * 6.5)) * 4.5;
        const lunge = isAtk ? (u.side === 1 ? 4 : -4) * Math.sin(Math.min(1, atkAnim / (useSheet ? 0.56 : 0.24)) * Math.PI) : 0;
        const tilt = useSheet ? 0 : (isAtk ? (u.side === 1 ? 0.14 : -0.14) : Math.sin((u.walk || 0) * 6.5) * 0.04);
        const h = (def.size || 52) * 0.96;
        const facing = u.side === 1 ? 'right' : 'left';
        const nativeDir = def.nativeDir || facing;

        G.drawSprite(ctx, spr, u.x + lunge, u.y - bob, h, false, 1, {
          key: useSheet ? def.sheet : def.img,
          sheetCols: useSheet ? 4 : undefined,
          sheetRows: useSheet ? 2 : undefined,
          frameIdx: useSheet ? frameIdx : undefined,
          nativeDir,
          facing,
          tilt,
          shadowOffsetY: bob
        });

        // Subtle tiny clash spark on attack apex
        if (isAtk && u.atkT > 0.16 && u.atkT < 0.23) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          G.circ(ctx, u.x + (u.side === 1 ? 20 : -20), u.y - h * 0.48, 4.5, '#FFE88A', 1.4, _INK());
          ctx.restore();
        }
      }
    }

    // Floating ambient meadow sparkles
    const sparks = (d && Array.isArray(d.sparks)) ? d.sparks : [];
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const pulse = 0.45 + 0.55 * Math.sin(T * 2.8 + (sp.ph || 0));
      ctx.save();
      ctx.globalAlpha = pulse * 0.75;
      ctx.fillStyle = sp.col || '#FFF7CC';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r || 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ===================== 2) Top Bar (Respecting safeTop) =====================
  function _drawTopBar(ctx, safeTop) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const y = safeTop + 10;
    const h = 32;

    // Gold pill
    G.drawWoodPanel(ctx, 10, y, 106, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'coin', 27, y + h / 2, 22);
    G.txt(ctx, _fmt(S.gold || 0), 43, y + h / 2 + 0.5, 13.5, '#FFE89B', 'left', true, 900);

    // Gem pill
    G.drawWoodPanel(ctx, 122, y, 82, h, 14, { rivets: false, shadowY: 2.5, lw: 2.4 });
    G.drawIcon(ctx, 'gem', 139, y + h / 2, 22, '#E052B8');
    G.txt(ctx, _fmt(S.gems || 0), 155, y + h / 2 + 0.5, 13.5, '#FFD6F2', 'left', true, 900);

    // Sound quick toggle (warm #5E3D24 inner wood fill + 22px icon)
    const set = S.settings || { sfx: true, bgm: true };
    const anyAudio = (set.sfx !== false) || (set.bgm !== false);
    G.drawTactileBtn(ctx, W - 92, y - 1, 36, 32, {
      style: anyAudio ? 'wood' : 'gray',
      r: 10,
      lip: 3.5,
      id: 'menu_sound_btn',
      cb: () => {
        const A = Audio();
        if (typeof A.unlock === 'function') A.unlock();
        if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
        const next = !anyAudio;
        S.settings.sfx = next;
        S.settings.bgm = next;
        if (typeof State().save === 'function') State().save();
        if (typeof A.syncSettings === 'function') A.syncSettings();
        if (next && typeof A.play === 'function') A.play('click');
        if (typeof FX().toast === 'function') {
          FX().toast(next ? 'Suara & Musik Aktif' : 'Suara Dimatikan', '#FFE078');
        }
      }
    });
    if (anyAudio) {
      G.box(ctx, W - 89, y + 2, 30, 26, 7, '#5E3D24', 0);
    }
    G.drawIcon(ctx, anyAudio ? 'soundOn' : 'soundOff', W - 74, y + 15, 22, '#FFF5DC');

    // Settings gear button (warm #5E3D24 inner wood fill + 22px icon)
    G.drawTactileBtn(ctx, W - 48, y - 1, 36, 32, {
      style: 'wood',
      r: 10,
      lip: 3.5,
      id: 'menu_settings_btn',
      cb: () => {
        _sfxClick();
        rt.settingsOpen = true;
        rt.dailyOpen = false;
        _resetConfirmT = 0;
      }
    });
    G.box(ctx, W - 45, y + 2, 30, 26, 7, '#5E3D24', 0);
    G.drawIcon(ctx, 'gear', W - 30, y + 15, 22, '#FFF5DC');
  }

  // ===================== 3) Handcrafted Medieval Title Crest =====================
  function _drawTitleCrest(ctx, safeTop) {
    const G = GFX();
    const W = _W();
    const T = _RT().T || 0;
    const cx = W / 2;
    const bob = Math.sin(T * 2.15) * 3.2;
    const cy = Math.max(108, safeTop + 102) + bob;

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle warm golden sunburst glow behind crest (storybook, NOT neon)
    const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 108);
    rg.addColorStop(0, 'rgba(255, 226, 120, 0.34)');
    rg.addColorStop(0.6, 'rgba(245, 178, 34, 0.12)');
    rg.addColorStop(1, 'rgba(245, 178, 34, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fill();

    // Decorative crown perched atop crest (32px crisp)
    G.drawIcon(ctx, 'crown', 0, -45, 32, '#FFD447');

    // Warm carved emblem backing behind 'SUMMON'
    G.poly(ctx, [
      -128, -28,
      128, -28,
      138, -2,
      122, 18,
      -122, 18,
      -138, -2
    ], '#5C371C', 3, _INK());
    // Gold inner trim
    G.poly(ctx, [
      -122, -23,
      122, -23,
      131, -2,
      117, 13,
      -117, 13,
      -131, -2
    ], '#7D4E2A', 1.6, '#E8B84A');

    // 'SUMMON' chunky gold/ink title
    G.outlined(ctx, 'SUMMON', 0, -5, 36, '#FFE169', 6.2, _INK());
    // Warm top specular tint pass
    G.txt(ctx, 'SUMMON', 0, -7, 36, 'rgba(255,253,235,0.45)', 'center', false, 900);

    ctx.restore();

    // 'CLASH' crimson medieval ribbon banner right below
    G.drawRibbon(ctx, cx, cy + 12, 178, 34, 'CLASH', '#C9382E', '#FFF8E0');
  }

  // ===================== 4) Warm Parchment Chapter Selector Card =====================
  function _drawChapterSelector(ctx, stageIdx) {
    const G = GFX();
    const DataObj = Data();
    const stages = DataObj.STAGES || [];
    if (!stages.length) return;

    const S = _S();
    const IMG = _RT().IMG || {};
    const W = _W();
    const idx = Math.max(0, Math.min(stages.length - 1, stageIdx));
    const st = stages[idx];
    const bestStage = typeof S.bestStage === 'number' ? S.bestStage : 0;
    const locked = idx > bestStage;
    const stars = Array.isArray(S.stageStars) ? (S.stageStars[idx] || 0) : 0;

    // Deliberate 6px gap outside the card on both sides so arrows never overlap the border
    const arrowW = 30;
    const arrowGap = 6;
    const arrowPadX = 8;
    const cardX = arrowPadX + arrowW + arrowGap; // 44
    const cardY = 398;
    const cardW = W - cardX * 2; // 317
    const cardH = 102;

    // Warm parchment card
    G.drawParchmentCard(ctx, cardX, cardY, cardW, cardH, 14, {
      tint: st.accent || '#43b85a',
      tintH: 7,
      accent: locked ? 'rgba(120,96,72,0.4)' : (st.accent || '#C79B44'),
      accentW: 2,
      sheen: idx === 4 && !locked
    });

    // Biome badge pill
    const badgeTxt = `BABAK ${idx + 1} · ${(st.biome || '').toUpperCase()}`;
    const badgeW = Math.min(204, Math.max(120, G.txtW(ctx, badgeTxt, 9.5, 900) + 18));
    G.box(ctx, cardX + 12, cardY + 14, badgeW, 20, 10, locked ? '#786655' : (st.accent || '#43b85a'), 1.8, _INK());
    G.txt(ctx, badgeTxt, cardX + 12 + badgeW / 2, cardY + 24.5, 9.5, '#FFFDF5', 'center', true, 900);

    // Stage name
    G.txt(ctx, st.name || `Babak ${idx + 1}`, cardX + 13, cardY + 50, 16, locked ? '#6B5A48' : _INK(), 'left', false, 900);

    // 3-star progress row
    for (let s = 0; s < 3; s++) {
      const earned = s < stars;
      G.drawIcon(ctx, earned ? 'star' : 'starEmpty', cardX + 23 + s * 22, cardY + 76, 19, earned ? '#FFD447' : '#A89474');
    }

    // Locked requirement (omit redundant Target Daya clutter)
    if (locked) {
      G.txt(ctx, `Selesaikan Babak ${idx}`, cardX + 94, cardY + 76.5, 10, '#9A3A30', 'left', false, 800);
    }

    // Chapter sprite preview inside inked medallion
    const bossKeys = ['enemy_goblin', 'enemy_skel', 'enemy_skel', 'enemy_orc', 'enemy_boss'];
    const previewKey = idx === 4 ? 'enemy_boss' : (bossKeys[idx] || 'enemy_boss');
    const medX = cardX + cardW - 46;
    const medY = cardY + cardH / 2 + 2;
    G.circ(ctx, medX, medY, 32, locked ? '#B8A68C' : '#E3CE9E', 2.4, _INK());
    G.circ(ctx, medX, medY, 27, locked ? '#9E8D74' : 'rgba(255,248,224,0.45)', 0);

    G.drawSprite(ctx, IMG[previewKey], medX, medY + 25, previewKey === 'enemy_boss' ? 52 : 46, false, locked ? 0.45 : 1, {
      key: previewKey,
      shadow: false
    });

    if (locked) {
      G.circ(ctx, medX, medY, 15, '#472B17', 2, _INK());
      G.drawIcon(ctx, 'lock', medX, medY, 17, '#FFD452');
    }

    // Mini chapter dots along bottom edge of card
    const dotGap = 13;
    const dotsW = (stages.length - 1) * dotGap;
    const dotStartX = W / 2 - dotsW / 2;
    const dotY = cardY + cardH - 12;
    for (let i = 0; i < stages.length; i++) {
      const active = i === idx;
      const isLk = i > bestStage;
      G.circ(ctx, dotStartX + i * dotGap, dotY, active ? 4.2 : 2.8, active ? '#F5B222' : (isLk ? '#A39278' : '#785A3A'), active ? 1.5 : 1, _INK());
    }

    // Crisp '<' and '>' arrows flanking the card with a clean 6px gap outside the border
    const canPrev = idx > 0;
    const canNext = idx < stages.length - 1;
    G.drawTactileBtn(ctx, arrowPadX, cardY + cardH / 2 - 21, arrowW, 40, {
      style: canPrev ? 'wood' : 'gray',
      disabled: !canPrev,
      icon: 'arrowL',
      iconSize: 15,
      r: 10,
      lip: 3.5,
      id: 'menu_stage_prev',
      cb: () => {
        if (!canPrev) return;
        _sfxClick();
        _browseStage = idx - 1;
      }
    });
    G.drawTactileBtn(ctx, W - arrowPadX - arrowW, cardY + cardH / 2 - 21, arrowW, 40, {
      style: canNext ? 'wood' : 'gray',
      disabled: !canNext,
      icon: 'arrowR',
      iconSize: 15,
      r: 10,
      lip: 3.5,
      id: 'menu_stage_next',
      cb: () => {
        if (!canNext) return;
        _sfxClick();
        _browseStage = idx + 1;
      }
    });
  }

  // ===================== 4b) Active Battle Deck Strip =====================
  function _drawDeckStrip(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const IMG = rt.IMG || {};
    const W = _W();
    const byId = Data().ALLIES_BY_ID || {};
    const allies = Data().ALLIES || [];
    const deck = Array.isArray(S.deck) && S.deck.length ? S.deck.slice(0, 6) : ['cat', 'owl', 'fox', 'golem', 'dragon', 'lion'];

    const stripW = 317;
    const stripH = 44;
    const stripX = (W - stripW) / 2;
    const stripY = 508;

    // Carved oak tray with brass rivets off so it feels sleek and compact
    G.drawWoodPanel(ctx, stripX, stripY, stripW, stripH, 12, { rivets: false, shadowY: 2.5, lw: 2.4 });

    // Unit mini cards (up to 6)
    const slotW = 34;
    const slotH = 34;
    const slotGap = 5;
    const slotsStartX = stripX + 7;
    const slotY = stripY + 5;
    const rarityCols = ['#B5A48A', '#3B9BE8', '#9654E8', '#F5B222'];

    for (let i = 0; i < deck.length; i++) {
      const id = deck[i];
      const def = byId[id] || allies.find((a) => a.id === id);
      if (!def) continue;
      const sx = slotsStartX + i * (slotW + slotGap);
      const rCol = rarityCols[def.rarity || 0] || '#B5A48A';
      G.box(ctx, sx, slotY, slotW, slotH, 7, '#F6E9C9', 1.8, rCol);
      G.drawSprite(ctx, IMG[def.img], sx + slotW / 2, slotY + slotH - 3, 27, false, 1, {
        key: def.img,
        nativeDir: def.nativeDir || 'right',
        facing: 'right',
        shadow: false
      });
      // Tiny Elixir cost dot in bottom-right corner
      G.circ(ctx, sx + slotW - 5, slotY + slotH - 5, 7, '#7D3FC9', 1.3, _INK());
      G.txt(ctx, String(def.cost || def.elixir || 2), sx + slotW - 5, slotY + slotH - 4.5, 8.5, '#FFFDF5', 'center', false, 900);
    }

    // Right-side Avg Elixir + UBAH DEK badge (clean spacing so crystal never touches 'U')
    const avg = typeof State().avgElixir === 'function' ? State().avgElixir(deck) : 0;
    const badgeW = 70;
    const badgeX = stripX + stripW - badgeW - 6;
    const badgeY = stripY + 6;
    G.box(ctx, badgeX, badgeY, badgeW, 32, 8, '#3B2314', 1.6, '#C89B4B');
    G.drawIcon(ctx, 'elixir', badgeX + 19, badgeY + 11, 18, '#D47AFF');
    G.txt(ctx, avg.toFixed(1), badgeX + 33, badgeY + 11.5, 12, '#FFE8FF', 'left', true, 900);
    G.txt(ctx, 'UBAH DEK', badgeX + badgeW / 2, badgeY + 25.5, 7.2, '#FFE078', 'center', false, 800);

    // Whole strip is clickable -> opens Deck Builder ('roster')
    G.registerBtn(stripX, stripY, stripW, stripH, () => {
      _sfxClick();
      rt.screen = 'roster';
      rt.settingsOpen = false;
      rt.dailyOpen = false;
    }, 'menu_deck_strip');
  }

  // ===================== 5) Big Pulsing Sun-Gold 'MAINKAN!' Button =====================
  function _drawPlayAndPills(ctx, stageIdx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const stages = Data().STAGES || [];
    const idx = Math.max(0, Math.min(Math.max(0, stages.length - 1), stageIdx));
    const bestStage = typeof S.bestStage === 'number' ? S.bestStage : 0;
    const locked = idx > bestStage;
    const W = _W();

    // Main hero CTA in thumb zone
    const btnW = 296;
    const btnH = 52;
    const btnX = (W - btnW) / 2;
    const btnY = 562;

    if (locked) {
      G.drawTactileBtn(ctx, btnX, btnY, btnW, btnH, {
        style: 'gray',
        icon: 'lock',
        iconSize: 22,
        label: 'TERKUNCI',
        sub: `Selesaikan Babak ${idx} dulu`,
        size: 19,
        subSize: 10.5,
        r: 16,
        lip: 5,
        id: 'menu_play_btn',
        cb: () => {
          _sfxClick();
          if (typeof FX().toast === 'function') {
            FX().toast(`Selesaikan Babak ${idx} dulu!`, '#FFE078');
          }
        }
      });
    } else {
      G.drawTactileBtn(ctx, btnX, btnY, btnW, btnH, {
        style: 'gold',
        pulse: true,
        glow: 'rgba(255, 206, 68, 0.45)',
        icon: 'play',
        iconSize: 26,
        label: 'MAINKAN!',
        size: 22,
        r: 16,
        lip: 5,
        id: 'menu_play_btn',
        cb: () => {
          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.play === 'function') A.play('click');
          S.stage = idx;
          if (typeof State().save === 'function') State().save();
          if (typeof Combat().startBattle === 'function') {
            Combat().startBattle(S.stage);
          }
        }
      });
    }

    // Two compact tactile pills right above the bottom nav: HARIAN & BAGIKAN
    const pillY = 626;
    const pillW = 142;
    const pillH = 34;
    const gap = 12;
    const leftX = (W - (pillW * 2 + gap)) / 2;
    const rightX = leftX + pillW + gap;
    const claimable = isDailyClaimable();

    G.drawTactileBtn(ctx, leftX, pillY, pillW, pillH, {
      style: claimable ? 'amber' : 'parchment',
      icon: 'gift',
      iconSize: 22,
      label: 'HARIAN',
      size: 13.5,
      r: 12,
      lip: 4,
      id: 'menu_daily_btn',
      cb: () => {
        _sfxClick();
        rt.dailyOpen = true;
        rt.settingsOpen = false;
      }
    });

    // Red notification dot if daily login reward is claimable today
    if (claimable) {
      const T = rt.T || 0;
      const dotR = 6.5 + Math.sin(T * 7) * 0.8;
      G.circ(ctx, leftX + pillW - 5, pillY + 3, dotR, '#E63930', 2, _INK());
      G.circ(ctx, leftX + pillW - 6.5, pillY + 1.5, 1.8, '#FFD2CC', 0);
    }

    G.drawTactileBtn(ctx, rightX, pillY, pillW, pillH, {
      style: 'blue',
      icon: 'share',
      iconSize: 22,
      label: 'BAGIKAN',
      size: 13.5,
      r: 12,
      lip: 4,
      id: 'menu_share_btn',
      cb: () => {
        _sfxClick();
        const P = Plat();
        if (typeof P.shareAppMessage === 'function') {
          P.shareAppMessage({
            title: 'Summon Clash — Kumpulkan Pasukan Fantasi & Kalahkan Raja Iblis!',
            query: `stage=${S.stage || 0}`,
            success: () => {
              if (typeof FX().toast === 'function') FX().toast('Berhasil dibagikan!', '#86E89B');
            },
            fail: () => {
              if (typeof FX().toast === 'function') FX().toast('Tautan siap dibagikan!', '#FFE078');
            }
          });
        } else if (typeof FX().toast === 'function') {
          FX().toast('Berbagi belum tersedia di perangkat ini', '#FFE078');
        }
      }
    });
  }

  // ===================== Settings Modal =====================
  function _drawSettingsModal(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const H = _H();
    const T = rt.T || 0;

    // Reset 2-tap confirm after 4 seconds
    if (_resetConfirmT > 0 && T > _resetConfirmT) {
      _resetConfirmT = 0;
    }

    // Dim backdrop (absorbs taps and closes on outside tap)
    ctx.fillStyle = 'rgba(24, 16, 8, 0.72)';
    ctx.fillRect(0, 0, W, H);
    G.registerBtn(0, 0, W, H, () => {
      _sfxClick();
      rt.settingsOpen = false;
      _resetConfirmT = 0;
    }, 'settings_backdrop');

    const pw = 336;
    const ph = 424;
    const px = (W - pw) / 2;
    const py = Math.round((H - ph) / 2);

    // Outer carved oak frame + warm parchment interior
    G.drawWoodPanel(ctx, px, py, pw, ph, 18, { rivets: true, lw: 3.2 });
    G.drawParchmentCard(ctx, px + 14, py + 24, pw - 28, ph - 38, 12, { shadow: false, lw: 2.4 });
    // Swallow clicks inside modal so backdrop doesn't close it
    G.registerBtn(px, py, pw, ph, () => {}, 'settings_card_block');

    // Title ribbon
    G.drawRibbon(ctx, W / 2, py - 14, 196, 36, 'PENGATURAN', '#6B4426', '#FFE89B');

    if (!S.settings) S.settings = { sfx: true, bgm: true, haptics: true };
    const rows = [
      { key: 'sfx',     label: 'Efek Suara (SFX)', icon: S.settings.sfx !== false ? 'soundOn' : 'soundOff' },
      { key: 'bgm',     label: 'Musik Latar (BGM)', icon: 'music' },
      { key: 'haptics', label: 'Getar (Haptics)',  icon: 'bolt' }
    ];

    let ry = py + 52;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const on = S.settings[r.key] !== false;
      const rx = px + 26;
      const rw = pw - 52;
      const rh = 56;

      // Subtle parchment row tile
      G.box(ctx, rx, ry, rw, rh, 11, '#EED9AA', 2, 'rgba(36,24,16,0.45)');
      G.drawIcon(ctx, r.icon, rx + 26, ry + rh / 2, 22, on ? '#6B4426' : '#8C7E70');
      G.txt(ctx, r.label, rx + 48, ry + rh / 2 + 0.5, 14, _INK(), 'left', false, 800);

      G.drawTactileBtn(ctx, rx + rw - 92, ry + 11, 80, 32, {
        style: on ? 'green' : 'gray',
        label: on ? 'AKTIF' : 'MATI',
        size: 12,
        r: 9,
        lip: 3,
        id: `settings_toggle_${r.key}`,
        cb: () => {
          S.settings[r.key] = !on;
          if (typeof State().save === 'function') State().save();
          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.syncSettings === 'function') A.syncSettings();
          if (r.key === 'haptics' && !on && typeof Plat().vibrateShort === 'function') {
            Plat().vibrateShort('light');
          }
          if (typeof A.play === 'function') A.play('click');
        }
      });

      ry += 68;
    }

    // Subtle divider
    ctx.strokeStyle = 'rgba(107, 68, 38, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + 34, ry + 4);
    ctx.lineTo(px + pw - 34, ry + 4);
    ctx.stroke();

    // Compact crimson-outlined warning pill for Reset Progress (2-tap confirm)
    const confirming = _resetConfirmT > 0 && T <= _resetConfirmT;
    const resetW = confirming ? 192 : 148;
    const resetH = 30;
    const resetX = px + (pw - resetW) / 2;
    const resetY = ry + 20;
    const onResetTap = () => {
      if (!confirming) {
        _sfxClick();
        _resetConfirmT = (rt.T || 0) + 4.0;
        if (typeof FX().toast === 'function') {
          FX().toast('Ketuk lagi untuk reset!', '#FF9E94');
        }
        return;
      }
      _resetConfirmT = 0;
      if (typeof State().resetSave === 'function') State().resetSave();
      _browseStage = 0;
      const A = Audio();
      if (typeof A.syncSettings === 'function') A.syncSettings();
      if (typeof A.play === 'function') A.play('click');
      if (typeof FX().toast === 'function') {
        FX().toast('Progres direset', '#FFE078');
      }
    };
    if (confirming) {
      G.drawTactileBtn(ctx, resetX, resetY, resetW, resetH, {
        style: 'red',
        label: 'YAKIN RESET?',
        size: 11.5,
        r: 15,
        lip: 2.5,
        id: 'settings_reset_btn',
        cb: onResetTap
      });
    } else {
      G.box(ctx, resetX, resetY, resetW, resetH, 15, 'rgba(186, 48, 40, 0.10)', 1.8, '#B8342C');
      G.txt(ctx, 'Reset Progres', resetX + resetW / 2, resetY + resetH / 2 + 0.5, 12, '#9E261E', 'center', false, 800);
      G.registerBtn(resetX, resetY, resetW, resetH, onResetTap, 'settings_reset_btn');
    }

    // Close button
    G.drawTactileBtn(ctx, px + 68, py + ph - 72, pw - 136, 44, {
      style: 'gold',
      label: 'TUTUP',
      size: 15.5,
      r: 12,
      lip: 4,
      id: 'settings_close_btn',
      cb: () => {
        _sfxClick();
        rt.settingsOpen = false;
        _resetConfirmT = 0;
      }
    });
  }

  // ===================== 7-Day Daily Login Modal =====================
  function _drawDailyModal(ctx) {
    const G = GFX();
    const S = _S();
    const rt = _RT();
    const W = _W();
    const H = _H();
    const rewards = Data().DAILY_REWARDS || [];
    const claimable = isDailyClaimable();
    const curIdx = _currentDailyIdx();

    // Dim backdrop (absorbs taps and closes on outside tap)
    ctx.fillStyle = 'rgba(24, 16, 8, 0.74)';
    ctx.fillRect(0, 0, W, H);
    G.registerBtn(0, 0, W, H, () => {
      _sfxClick();
      rt.dailyOpen = false;
    }, 'daily_backdrop');

    const pw = 362;
    const ph = 422;
    const px = (W - pw) / 2;
    const py = Math.round((H - ph) / 2);

    G.drawWoodPanel(ctx, px, py, pw, ph, 18, { rivets: true, lw: 3.2 });
    G.drawParchmentCard(ctx, px + 13, py + 22, pw - 26, ph - 35, 12, { shadow: false, lw: 2.4 });
    G.registerBtn(px, py, pw, ph, () => {}, 'daily_card_block');

    G.drawRibbon(ctx, W / 2, py - 14, 214, 36, 'HADIAH HARIAN', '#D97B18', '#FFFDF5');

    // Concise day indicator
    const displayDay = claimable ? (curIdx + 1) : Math.max(1, curIdx === 0 ? 7 : curIdx);
    G.txt(ctx, `Hari ${displayDay} / 7`, W / 2, py + 46, 12.5, '#6B4426', 'center', false, 800);

    // 7 Parchment Day Tiles
    // Row 1: Days 1-4 (4 tiles)
    const startX = px + 24;
    const tileW = 73;
    const tileH = 104;
    const gap = 8;
    const row1Y = py + 64;
    const row2Y = row1Y + tileH + 10;

    for (let i = 0; i < Math.min(7, rewards.length); i++) {
      const rw = rewards[i];
      const isRow2 = i >= 4;
      const isDay7 = i === 6;
      const tx = isRow2 ? startX + (i - 4) * (tileW + gap) : startX + i * (tileW + gap);
      const ty = isRow2 ? row2Y : row1Y;
      const tw = isDay7 ? tileW * 2 + gap : tileW;
      const th = tileH;

      const claimed = claimable ? (i < curIdx) : (i < curIdx || (curIdx === 0 && !claimable && i === 6));
      const isToday = claimable && i === curIdx;

      G.drawParchmentCard(ctx, tx, ty, tw, th, 11, {
        light: isToday ? '#FFF4C8' : (claimed ? '#DFCFA9' : '#F6E9C9'),
        base: isToday ? '#F5D374' : (claimed ? '#C9B58C' : '#E5CFA0'),
        accent: isToday ? '#E88E1A' : (isDay7 ? '#F5B222' : null),
        accentW: isToday ? 3 : 2,
        sheen: isToday || (isDay7 && !claimed),
        notches: false,
        shadowY: 2.5
      });

      // Header strip
      G.box(ctx, tx + 2, ty + 2, tw - 4, 22, 8, isToday ? '#E88E1A' : (claimed ? '#6E8F64' : '#785A3A'), 0);
      G.txt(ctx, rw.label || `Hari ${i + 1}`, tx + tw / 2, ty + 13.5, 10, '#FFFDF5', 'center', true, 900);

      if (isDay7) {
        const d7Cx = tx + tw / 2;
        // Centered warm sunburst halo + larger crown emblem
        const rg = ctx.createRadialGradient(d7Cx, ty + 47, 4, d7Cx, ty + 47, 26);
        rg.addColorStop(0, 'rgba(255, 220, 96, 0.58)');
        rg.addColorStop(1, 'rgba(255, 220, 96, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(d7Cx, ty + 47, 26, 0, Math.PI * 2);
        ctx.fill();
        G.drawIcon(ctx, 'crown', d7Cx, ty + 46, 30, '#FFD447');

        // Two symmetric reward chips evenly centered below the crown
        const chipW = 68;
        const chipH = 24;
        const chipGap = 6;
        const chipY = ty + 70;
        const leftChipX = d7Cx - chipW - chipGap / 2;
        const rightChipX = d7Cx + chipGap / 2;

        G.box(ctx, leftChipX, chipY, chipW, chipH, 8, '#FFF3CC', 1.6, '#A87624');
        G.drawIcon(ctx, 'coin', leftChipX + 14, chipY + chipH / 2, 17);
        G.txt(ctx, `+${rw.gold}`, leftChipX + 26, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);

        G.box(ctx, rightChipX, chipY, chipW, chipH, 8, '#FCE8F7', 1.6, '#9B4D88');
        G.drawIcon(ctx, 'gem', rightChipX + 14, chipY + chipH / 2, 16.5, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, rightChipX + 26, chipY + chipH / 2 + 0.5, 11.5, _INK(), 'left', false, 900);
      } else {
        G.drawIcon(ctx, 'coin', tx + 21, ty + 49, 20);
        G.txt(ctx, `+${rw.gold}`, tx + 35, ty + 49.5, 11.5, _INK(), 'left', false, 900);
        G.drawIcon(ctx, 'gem', tx + 21, ty + 75, 19, '#E052B8');
        G.txt(ctx, `+${rw.gems}`, tx + 35, ty + 75.5, 11.5, _INK(), 'left', false, 900);
      }

      if (claimed) {
        G.circ(ctx, tx + tw - 12, ty + th - 12, 11, '#43B85A', 1.8, _INK());
        G.drawIcon(ctx, 'check', tx + tw - 12, ty + th - 12, 15, '#FFFDF5');
      } else if (isToday) {
        const pulse = 0.7 + 0.3 * Math.sin((rt.T || 0) * 6);
        ctx.save();
        ctx.globalAlpha = pulse;
        G.box(ctx, tx - 2, ty - 2, tw + 4, th + 4, 12, null, 2.6, '#FFE066');
        ctx.restore();
      }
    }

    // Tightly spaced Claim & Close buttons (zero dead parchment gap!)
    const claimY = row2Y + tileH + 16;
    if (claimable) {
      G.drawTactileBtn(ctx, px + 36, claimY, pw - 72, 46, {
        style: 'gold',
        pulse: true,
        glow: 'rgba(255, 206, 68, 0.45)',
        icon: 'gift',
        iconSize: 22,
        label: 'KLAIM HADIAH!',
        size: 16,
        r: 13,
        lip: 4.5,
        id: 'daily_claim_btn',
        cb: () => {
          const rw = rewards[curIdx] || { gold: 60, gems: 5 };
          S.gold = (S.gold || 0) + (rw.gold || 0);
          S.gems = (S.gems || 0) + (rw.gems || 0);
          if (!S.daily) S.daily = { day: 0, lastClaim: '' };
          S.daily.lastClaim = _todayKey();
          S.daily.day = (curIdx + 1) % (rewards.length || 7);
          if (typeof State().save === 'function') State().save();

          const A = Audio();
          if (typeof A.unlock === 'function') A.unlock();
          if (typeof A.play === 'function') A.play('gem');

          const F = FX();
          if (typeof F.confettiBurst === 'function') F.confettiBurst(W / 2, py + 180, 32);
          if (typeof F.spawnCoinArc === 'function') {
            for (let k = 0; k < 5; k++) {
              F.spawnCoinArc(W / 2 + (k - 2) * 14, py + 240, 56, 28 + _safeTop(), false, rw.gold);
            }
            for (let k = 0; k < 3; k++) {
              F.spawnCoinArc(W / 2 + (k - 1) * 16, py + 240, 150, 28 + _safeTop(), true, rw.gems);
            }
          }
          if (typeof F.toast === 'function') {
            F.toast(`+${rw.gold} Emas & +${rw.gems} Permata!`, '#FFE078');
          }
          if (typeof Plat().vibrateShort === 'function') Plat().vibrateShort('medium');
        }
      });
    } else {
      G.drawTactileBtn(ctx, px + 36, claimY, pw - 72, 44, {
        style: 'gray',
        disabled: true,
        icon: 'check',
        iconSize: 20,
        label: 'SUDAH DIKLAIM',
        size: 13.5,
        r: 12,
        lip: 3.5
      });
    }

    G.drawTactileBtn(ctx, px + 92, claimY + 56, pw - 184, 36, {
      style: 'wood',
      label: 'TUTUP',
      size: 13.5,
      r: 11,
      lip: 3.5,
      id: 'daily_close_btn',
      cb: () => {
        _sfxClick();
        rt.dailyOpen = false;
      }
    });
  }

  // ===================== Public Screen API =====================
  function draw(ctx) {
    if (!ctx) return;
    const stages = Data().STAGES || [];
    const idx = _syncBrowseStage();
    const stage = stages[idx] || null;
    const safeTop = _safeTop();

    _drawDiorama(ctx, stage);
    _drawTopBar(ctx, safeTop);
    _drawTitleCrest(ctx, safeTop);
    _drawChapterSelector(ctx, idx);
    _drawDeckStrip(ctx);
    _drawPlayAndPills(ctx, idx);

    // Bottom navigation bar owned by SummonHubScreen
    const hub = Hub();
    if (hub && typeof hub.drawBottomNav === 'function') {
      hub.drawBottomNav(ctx);
    }
  }

  function drawModals(ctx) {
    if (!ctx) return;
    const rt = _RT();
    if (rt.settingsOpen) {
      _drawSettingsModal(ctx);
    } else if (rt.dailyOpen) {
      _drawDailyModal(ctx);
    }
  }

  g.SummonMenuScreen = {
    draw,
    drawModals,
    isDailyClaimable
  };
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {}));
