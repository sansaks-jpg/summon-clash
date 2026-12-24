/* =========================================================================
   SUMMON CLASH — Hub Screens & Shared Chrome
   Exports: SummonHubScreen = { drawBottomNav, drawCastle, drawRoster, drawCodex, drawShop }
   Pure Canvas 2D, Zero DOM Dependencies (TikTok Mini Game Safe)
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  function D() { return g.SummonData; }
  function ST() { return g.SummonState; }
  function G() { return g.SummonGFX; }
  function FX() { return g.SummonFX; }
  function AU() { return g.SummonAudio; }
  function PL() { return g.SummonPlatform; }
  function CB() { return g.SummonCombat; }
  function EN() { return g.SummonEngine; }

  function playSfx(name, opt) {
    const a = AU();
    if (a && typeof a.play === 'function') a.play(name, opt);
  }

  function unlockAudio() {
    const a = AU();
    if (a && typeof a.unlock === 'function') a.unlock();
  }

  function getSafeTop() {
    const st = ST();
    const v = st && st.RT && st.RT.view;
    return Math.min(44, Math.max(0, (v && Number(v.safeTop)) || 0));
  }

  function getSafeBottom() {
    const st = ST();
    const v = st && st.RT && st.RT.view;
    return Math.min(28, Math.max(0, (v && Number(v.safeBottom)) || 0));
  }

  function getNavMetrics() {
    const H = ST().H;
    const sb = getSafeBottom();
    const navH = 66 + sb;
    const navY = H - navH;
    const activeLipY = navY - 8;
    return { navH, navY, activeLipY, safeBottom: sb };
  }

  function getTopMetrics() {
    const st = getSafeTop();
    const barH = 50 + st;
    return { safeTop: st, barH, contentTop: barH + 10 };
  }

  function canAffordAnyUpgrade() {
    const st = ST();
    const keys = ['mana', 'luck', 'atk', 'hp'];
    return keys.some((k) => st.S.gold >= st.upCost(k));
  }

  function canAffordAnyUnit() {
    const st = ST();
    const allies = D().ALLIES || [];
    return allies.some((u) => st.S.gold >= st.unitUpCost(u));
  }

  function isDailyClaimable() {
    const st = ST();
    const today = new Date().toISOString().slice(0, 10);
    return !st.S.daily || st.S.daily.lastClaim !== today;
  }

  function canAffordAnyGemItem() {
    const st = ST();
    const items = D().GEM_SHOP || [];
    return items.some((it) => st.S.gems >= it.cost);
  }

  function drawRedDot(ctx, x, y, r) {
    const gfx = G();
    gfx.circ(ctx, x, y + 1, r + 0.5, 'rgba(36,24,16,0.42)', 0);
    gfx.circ(ctx, x, y, r, '#DC443A', 1.8, '#241810');
    gfx.circ(ctx, x - r * 0.28, y - r * 0.28, r * 0.3, '#FFB0A8', 0);
  }

  // Soft line wrapper for concise Indonesian Codex lore
  function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines, size, color, align, weight) {
    const gfx = G();
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? (cur + ' ' + words[i]) : words[i];
      if (gfx.txtW(ctx, test, size, weight || 700) <= maxW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    for (let i = 0; i < lines.length; i++) {
      gfx.txt(ctx, lines[i], x, y + i * lineH, size, color, align || 'left', false, weight || 700);
    }
  }

  // Warm handcrafted parchment background (replaces flat cream SaaS bg)
  function drawParchmentBackdrop(ctx) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const H = st.H;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F1DEB4');
    bg.addColorStop(0.5, '#E7CCA0');
    bg.addColorStop(1, '#D6B176');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal parchment weave lines (deterministic, anti-polka-dot)
    ctx.save();
    ctx.strokeStyle = 'rgba(116,80,38,0.055)';
    ctx.lineWidth = 1;
    const step = 18;
    ctx.beginPath();
    for (let d = -H; d < W + H; d += step) {
      ctx.moveTo(d, 0);
      ctx.lineTo(d + H * 0.45, H);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,235,0.09)';
    ctx.beginPath();
    for (let d = -H; d < W + H; d += step * 2) {
      ctx.moveTo(d + 2, 0);
      ctx.lineTo(d + 2 + H * 0.45, H);
    }
    ctx.stroke();

    // Soft side edge vignette
    const vg = ctx.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(92,58,26,0.16)');
    vg.addColorStop(0.08, 'rgba(92,58,26,0)');
    vg.addColorStop(0.92, 'rgba(92,58,26,0)');
    vg.addColorStop(1, 'rgba(92,58,26,0.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // Decorative corner inner frame line
    ctx.strokeStyle = 'rgba(107,68,38,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    gfx.rpath(ctx, 7, 56 + getSafeTop(), W - 14, H - 56 - getSafeTop() - getNavMetrics().navH - 12, 12);
    ctx.stroke();
    ctx.restore();
  }

  // ===================== Shared Top Resource Bar =====================
  function drawTopBar(ctx, title) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const { safeTop, barH } = getTopMetrics();
    const cy = safeTop + 25;

    // Carved oak header strip
    gfx.drawWoodPanel(ctx, -4, -4, W + 8, barH + 6, 0, {
      rivets: false,
      planks: false,
      shadow: true,
      shadowY: 3,
      lw: 2.8,
      dark: false
    });

    // Gold pill
    gfx.box(ctx, 10, cy - 13, 84, 26, 13, '#3E2513', 2, st.INK);
    gfx.drawIcon(ctx, 'coin', 24, cy, 21);
    gfx.txt(ctx, st.fmt(st.S.gold), 38, cy + 0.5, 13, '#FFE078', 'left', true, 900);

    // Gem pill
    gfx.box(ctx, 99, cy - 13, 64, 26, 13, '#3E2513', 2, st.INK);
    gfx.drawIcon(ctx, 'gem', 113, cy, 20);
    gfx.txt(ctx, st.fmt(st.S.gems), 126, cy + 0.5, 13, '#FFB8EC', 'left', true, 900);

    // Center-right title (compact so it never collides with pills or gear)
    gfx.outlined(ctx, title, 262, cy + 0.5, 14.5, '#FFF7E0', 3.4, st.INK, 'center');

    // Settings gear button (top-right safe corner, warm #5E3D24 inner wood fill + 22px icon)
    gfx.drawTactileBtn(ctx, W - 44, cy - 16, 34, 30, {
      style: 'wood',
      r: 9,
      lip: 3,
      id: 'hub_settings_btn',
      cb: () => {
        unlockAudio();
        playSfx('click');
        st.RT.settingsOpen = true;
      }
    });
    gfx.box(ctx, W - 41, cy - 13, 28, 24, 6.5, '#5E3D24', 0);
    gfx.drawIcon(ctx, 'gear', W - 27, cy - 1, 22, '#FFF5DC');
  }

  // ===================== Shared Carved Oak Bottom Nav =====================
  function drawBottomNav(ctx) {
    const st = ST();
    const gfx = G();
    const W = st.W;
    const { navH, navY } = getNavMetrics();
    const curScreen = st.RT.screen;

    // Base carved oak plank anchored to bottom
    gfx.drawWoodPanel(ctx, -4, navY, W + 8, navH + 8, 0, {
      rivets: false,
      planks: false,
      shadow: false,
      lw: 3,
      dark: true
    });

    // Top brass trim line
    ctx.fillStyle = '#C9963A';
    ctx.fillRect(0, navY + 1, W, 2.2);

    // Clash Royale-style center-Perang layout (index 2 = exact center)
    const tabs = [
      { id: 'shop',   label: 'Toko',    icon: 'gift',   active: curScreen === 'shop' || curScreen === 'perks', badge: isDailyClaimable() || canAffordAnyGemItem(), isCenter: false },
      { id: 'roster', label: 'Pasukan', icon: 'sword',  active: curScreen === 'roster', badge: canAffordAnyUnit(), isCenter: false },
      { id: 'menu',   label: 'Perang',  icon: 'castle', active: curScreen === 'menu',   badge: false, isCenter: true },
      { id: 'castle', label: 'Upgrade', icon: 'crown',  active: curScreen === 'castle', badge: canAffordAnyUpgrade(), isCenter: false },
      { id: 'codex',  label: 'Kodeks',  icon: 'book',   active: curScreen === 'codex',  badge: false, isCenter: false }
    ];

    // Slightly wider heroic center slot for Perang
    const sideW = W / 5.18;
    const centerW = W - sideW * 4;
    let curX = 0;

    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const slotW = tab.isCenter ? centerW : sideW;
      const tx = curX;
      const cx = tx + slotW / 2;
      curX += slotW;

      if (tab.isCenter) {
        // Heroic raised Clash Royale center crest pill (always raised -6px above bar edge)
        const crestH = 66;
        const crestY = navY - 6;
        if (tab.active) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,212,82,0.55)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          gfx.rpath(ctx, tx + 2, crestY - 1, slotW - 4, crestH + 2, 14);
          ctx.stroke();
          ctx.restore();
          gfx.box(ctx, tx + 3, crestY, slotW - 6, crestH, 13, '#9A5F2E', 2.8, st.INK);
          gfx.box(ctx, tx + 8, crestY + 4, slotW - 16, 4.5, 2.2, '#FFD452', 0);
          gfx.drawIcon(ctx, tab.icon, cx, navY + 18, 34);
          gfx.outlined(ctx, tab.label, cx, navY + 46, 11.4, '#FFE27D', 3.0, st.INK, 'center');
        } else {
          gfx.box(ctx, tx + 4, crestY, slotW - 8, crestH, 13, '#663E20', 2.6, st.INK);
          gfx.box(ctx, tx + 9, crestY + 4, slotW - 18, 3.5, 1.8, '#C9963A', 0);
          gfx.drawIcon(ctx, tab.icon, cx, navY + 19, 34);
          gfx.outlined(ctx, tab.label, cx, navY + 47, 10.8, '#F6E9C9', 2.4, st.INK, 'center');
        }
      } else if (tab.active) {
        // Raised carved oak + gold arch active side tab
        gfx.box(ctx, tx + 3, navY - 6, slotW - 6, 64, 12, '#8F5B31', 2.6, st.INK);
        gfx.box(ctx, tx + 8, navY - 2, slotW - 16, 4, 2, '#FFD452', 0);
        gfx.drawIcon(ctx, tab.icon, cx, navY + 19, 28);
        gfx.outlined(ctx, tab.label, cx, navY + 45, 10.6, '#FFE27D', 2.8, st.INK, 'center');
      } else {
        gfx.drawIcon(ctx, tab.icon, cx, navY + 21, 28, '#DFCFAF');
        gfx.txt(ctx, tab.label, cx, navY + 47, 10.2, '#EEDEC0', 'center', true, 800);
      }

      if (tab.badge) {
        drawRedDot(ctx, cx + 16, navY + (tab.active ? 5 : 8), 5.5);
      }

      gfx.registerBtn(tx + 1, navY - 8, slotW - 2, navH + 8, () => {
        unlockAudio();
        playSfx('click');
        const fx = FX();
        if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
        st.RT.screen = tab.id;
      }, 'nav_' + tab.id);
    }
  }

  // ===================== Synergy Pill Helper =====================
  function drawSynergyBadge(ctx, synKey, x, y, w, h) {
    const gfx = G();
    const syn = (D().SYNERGIES && D().SYNERGIES[synKey]) || null;
    if (!syn) return;
    gfx.box(ctx, x, y, w, h, h / 2, syn.bg || '#FFF2CC', 1.6, syn.col || '#6B4426');
    gfx.drawIcon(ctx, syn.icon || 'star', x + 9, y + h / 2, Math.max(12, h - 1), syn.col);
    gfx.txt(ctx, syn.name, x + 17 + (w - 19) / 2, y + h / 2 + 0.4, 8.2, '#241810', 'center', false, 900);
  }

  // ===================== 1. Castle Upgrade Screen =====================
  function drawCastle(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const padX = 14;
    const innerW = W - padX * 2;
    const S = st.S;
    const stageInfo = data.STAGES[S.stage] || data.STAGES[0];
    const totalStars = (S.stageStars || []).reduce((a, b) => a + (b || 0), 0);

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'UPGRADE KASTIL');

    // Illustrated Castle Header Card
    const hdrY = contentTop;
    const hdrH = 122;
    gfx.drawWoodPanel(ctx, padX, hdrY, innerW, hdrH, 14, { rivets: true, shadowY: 4 });
    // Recessed parchment stage info pane on right
    gfx.drawParchmentCard(ctx, padX + 98, hdrY + 12, innerW - 110, hdrH - 24, 10, {
      notches: false,
      shadow: false,
      lw: 2.2
    });

    // Player castle sprite (cleanly framed, zero clipping)
    const castleImg = st.RT.IMG && st.RT.IMG.castle_player;
    gfx.drawSprite(ctx, castleImg, padX + 54, hdrY + hdrH - 12, 90, false, 1, { shadowScale: 0.9 });

    // Stats inside header card
    const rx = padX + 109;
    gfx.outlined(ctx, 'KASTIL BABAK ' + (S.stage + 1), rx, hdrY + 26, 12.5, '#F5B222', 3, st.INK, 'left');
    gfx.txt(ctx, stageInfo.name, rx, hdrY + 42, 10.5, '#6B4426', 'left', false, 800);

    // Compact stat chips: Power, HP, Stars
    gfx.drawIcon(ctx, 'sword', rx + 8, hdrY + 60, 18);
    gfx.txt(ctx, 'x' + st.globalPow().toFixed(2), rx + 21, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'shield', rx + 82, hdrY + 60, 18);
    gfx.txt(ctx, st.fmt(st.castleMaxHp()) + ' HP', rx + 95, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    gfx.drawIcon(ctx, 'star', rx + 186, hdrY + 60, 18);
    gfx.txt(ctx, totalStars + '/15', rx + 199, hdrY + 60.5, 11.5, st.INK, 'left', false, 900);

    // Quick battle button
    gfx.drawTactileBtn(ctx, rx, hdrY + 74, innerW - 130, 30, {
      style: 'green',
      icon: 'play',
      iconSize: 18,
      label: 'PERANG BABAK ' + (S.stage + 1),
      size: 11.5,
      r: 9,
      lip: 3,
      id: 'castle_quick_play',
      cb: () => {
        unlockAudio();
        playSfx('click');
        const cb = CB();
        if (cb && typeof cb.startBattle === 'function') cb.startBattle(S.stage);
      }
    });

    // 4 Tactile Parchment Upgrade Cards
    const items = [
      {
        key: 'mana',
        title: 'Regen Eliksir',
        icon: 'elixir',
        accent: '#A64CE8',
        cur: (st.elixirRateBase ? st.elixirRateBase() : st.manaRateBase()).toFixed(2) + '/d',
        nxt: ((st.elixirRateBase ? st.elixirRateBase() : st.manaRateBase()) + 0.14).toFixed(2) + '/d'
      },
      {
        key: 'luck',
        title: 'Keberuntungan Hoki',
        icon: 'clover',
        accent: '#43B85A',
        cur: '+' + st.luckBonus() + '%',
        nxt: '+' + (st.luckBonus() + 3) + '%'
      },
      {
        key: 'atk',
        title: 'Kekuatan Pasukan',
        icon: 'sword',
        accent: '#DC443A',
        cur: 'x' + st.globalPow().toFixed(2),
        nxt: 'x' + (st.globalPow() + 0.18).toFixed(2)
      },
      {
        key: 'hp',
        title: 'Pertahanan Kastil',
        icon: 'shield',
        accent: '#F5B222',
        cur: st.fmt(st.castleMaxHp()),
        nxt: st.fmt(st.castleMaxHp() + 60)
      }
    ];

    const listTop = hdrY + hdrH + 14;
    const adBtnH = 44;
    const adBtnGap = 14;
    const bottomSafeEdge = activeLipY - 16; // >=16px gap above raised bottom nav lip
    const adBtnY = bottomSafeEdge - adBtnH;
    const availH = adBtnY - adBtnGap - listTop;
    const gap = 10;
    const cardH = Math.max(72, Math.min(108, Math.floor((availH - gap * 3) / 4)));

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const cy = listTop + i * (cardH + gap);
      const lv = S.upgrades[it.key] || 0;
      const cost = st.upCost(it.key);
      const canBuy = S.gold >= cost;

      gfx.drawParchmentCard(ctx, padX, cy, innerW, cardH, 12, {
        accent: it.accent,
        accentW: 1.8,
        notches: false,
        shadowY: 3
      });

      // Left icon medallion
      gfx.circ(ctx, padX + 34, cy + cardH / 2, 23, '#3E2513', 2.2, st.INK);
      gfx.circ(ctx, padX + 34, cy + cardH / 2, 18.5, '#F6E9C9', 1.6, it.accent);
      gfx.drawIcon(ctx, it.icon, padX + 34, cy + cardH / 2, 28);

      // Title & Level pill
      const tx = padX + 66;
      const rowTop = cy + Math.max(17, Math.floor(cardH * 0.24));
      const rowMid = cy + Math.floor(cardH * 0.51);
      gfx.txt(ctx, it.title, tx, rowTop, 13.5, st.INK, 'left', false, 900);
      gfx.box(ctx, tx, rowMid - 8, 44, 16, 8, it.accent, 1.5, st.INK);
      gfx.txt(ctx, 'Lv.' + lv, tx + 22, rowMid + 0.3, 9.5, '#FFFDF5', 'center', false, 900);

      // Delta text (current [bold chevron] emerald next)
      const curX = tx + 52;
      gfx.txt(ctx, it.cur, curX, rowMid + 0.3, 11, '#5C3A1E', 'left', false, 800);
      const curW = gfx.txtW(ctx, it.cur, 11, 800);
      const chevX = curX + curW + 8;
      gfx.poly(ctx, [chevX, rowMid - 4.2, chevX + 5.5, rowMid, chevX, rowMid + 4.2], '#257A36', 0);
      gfx.txt(ctx, it.nxt, chevX + 10, rowMid + 0.3, 11.4, '#257A36', 'left', false, 900);

      // Sleek beveled brass-socket progress bar (10 levels per tier)
      const tierCount = 10;
      const filled = lv % tierCount === 0 && lv > 0 ? tierCount : (lv % tierCount);
      const barW = Math.min(182, innerW - 182);
      const barY = cy + cardH - 20;
      // Brass outer bezel socket
      gfx.box(ctx, tx - 1.5, barY - 1.5, barW + 3, 13, 6.5, '#B8872F', 1.5, st.INK);
      gfx.drawProgressBar(ctx, tx, barY, barW, 10, filled / tierCount, it.accent, '#362214', {
        r: 5,
        lw: 1.3,
        segments: tierCount,
        tickColor: 'rgba(24,14,6,0.55)',
        tickW: 1.2
      });

      // Chunky Buy button on right
      const bw = 96;
      const bh = 42;
      gfx.drawTactileBtn(ctx, padX + innerW - bw - 10, cy + (cardH - bh) / 2 - 2, bw, bh, {
        style: canBuy ? 'gold' : 'gray',
        label: 'UPGRADE',
        size: 10.5,
        sub: st.fmt(cost),
        subIcon: 'coin',
        subSize: 11,
        r: 10,
        lip: 4,
        pulse: canBuy && i === 0,
        disabled: !canBuy,
        id: 'up_' + it.key,
        cb: () => {
          if (S.gold < cost) return;
          unlockAudio();
          S.gold -= cost;
          S.upgrades[it.key] = (S.upgrades[it.key] || 0) + 1;
          st.save();
          playSfx('altar');
          if (PL() && PL().vibrateShort) PL().vibrateShort('light');
          const fx = FX();
          if (fx) {
            fx.burst(padX + 32, cy + cardH / 2, it.accent, 14, 110);
            fx.floatTxt(padX + innerW - 58, cy + 12, '+1 Lv!', '#FFE066', 14, true);
          }
        }
      });
    }

    // Free Gold Chest Ad Button (neatly spaced above bottom nav)
    const adReward = Math.round(90 + (S.bestStage || 0) * 85);
    gfx.drawTactileBtn(ctx, padX, adBtnY, innerW, adBtnH, {
      style: 'blue',
      icon: 'video',
      iconSize: 22,
      label: 'PETI EMAS +' + st.fmt(adReward),
      sub: 'Iklan',
      size: 13,
      r: 12,
      lip: 4,
      id: 'castle_free_gold_ad',
      cb: () => {
        unlockAudio();
        playSfx('click');
        const en = EN();
        const grant = () => {
          S.gold += adReward;
          st.save();
          playSfx('coin');
          const fx = FX();
          if (fx) {
            fx.confettiBurst(W / 2, adBtnY, 26);
            fx.spawnCoinArc(W / 2, adBtnY, 50, getSafeTop() + 25, false, 10);
            fx.toast('+' + st.fmt(adReward) + ' Emas dari Peti Gratis!', '#FFE078');
          }
        };
        if (en && typeof en.requestAd === 'function') {
          en.requestAd('Peti Emas +' + st.fmt(adReward), grant);
        } else {
          grant();
        }
      }
    });

    drawBottomNav(ctx);
  }

  // ===================== 2. Pasukan & Deck Builder Screen =====================
  function rarityKeyOf(rarityIdx) {
    if (rarityIdx === 3) return 'legendary';
    if (rarityIdx === 2) return 'epic';
    if (rarityIdx === 1) return 'rare';
    return 'common';
  }

  function drawRoster(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const allies = data.ALLIES || [];
    const byId = data.ALLIES_BY_ID || {};
    const deck = (typeof st.sanitizeDeck === 'function')
      ? st.sanitizeDeck(S.deck)
      : (Array.isArray(S.deck) ? S.deck.slice(0, 6) : []);
    const selectedId = (st.RT && st.RT.selectedDeckId && deck.indexOf(st.RT.selectedDeckId) !== -1)
      ? st.RT.selectedDeckId
      : null;

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'PASUKAN & DEK');

    const padX = 12;
    const innerW = W - padX * 2;

    // ---- Top Section: DEK PERTEMPURAN Oak Tray ----
    const trayY = contentTop;
    const trayH = 114;
    gfx.drawWoodPanel(ctx, padX, trayY, innerW, trayH, 14, { rivets: true, shadowY: 3 });
    gfx.drawParchmentCard(ctx, padX + 7, trayY + 28, innerW - 14, trayH - 36, 9, {
      notches: false,
      shadow: false,
      lw: 1.8
    });

    // Tray Header: Title + Rata-rata Eliksir + Count Badge
    gfx.drawIcon(ctx, 'swap', padX + 18, trayY + 15, 18, '#FFE078');
    gfx.outlined(ctx, 'DEK PERTEMPURAN', padX + 30, trayY + 15.5, 11.2, '#FFE078', 2.8, st.INK, 'left');

    const avgVal = (typeof st.avgElixir === 'function') ? st.avgElixir(deck) : 0;
    const avgW = 104;
    const avgX = padX + innerW - avgW - 50;
    gfx.box(ctx, avgX, trayY + 5.5, avgW, 19, 9.5, '#3E2513', 1.6, st.INK);
    gfx.drawIcon(ctx, 'elixir', avgX + 11, trayY + 15, 18, '#D26BFF');
    gfx.txt(ctx, 'Eliksir: ' + avgVal.toFixed(1), avgX + 20, trayY + 15.5, 9.2, '#F4C6FF', 'left', false, 900);

    const cntX = padX + innerW - 44;
    gfx.box(ctx, cntX, trayY + 5.5, 36, 19, 9.5, deck.length >= 4 ? '#257A36' : '#8F201A', 1.6, st.INK);
    gfx.txt(ctx, deck.length + '/6', cntX + 18, trayY + 15.5, 9.5, '#FFFDF5', 'center', false, 900);

    // 6 Active Deck Slots rendered with GFX.drawClashCard
    const slotCount = 6;
    const slotAreaX = padX + 12;
    const slotAreaW = innerW - 24;
    const slotGap = 5;
    const slotW = Math.floor((slotAreaW - slotGap * (slotCount - 1)) / slotCount);
    const slotH = 70;
    const slotY = trayY + 32;

    for (let s = 0; s < slotCount; s++) {
      const sx = slotAreaX + s * (slotW + slotGap);
      const uid = deck[s];
      const u = uid ? (byId[uid] || allies.find((a) => a.id === uid)) : null;

      if (u) {
        const isSel = selectedId === u.id;
        const lv = (S.units && S.units[u.id]) || 1;
        const star = (S.unitStars && S.unitStars[u.id]) || 1;
        const img = st.RT.IMG && st.RT.IMG[u.img];

        gfx.drawClashCard(ctx, sx, slotY, slotW, slotH, {
          compact: true,
          key: u.img,
          img: img,
          cost: u.cost || 3,
          rarity: rarityKeyOf(u.rarity),
          nativeDir: u.nativeDir || 'right',
          facing: 'right',
          level: lv,
          star: star,
          ready: true,
          selected: isSel,
          id: 'deck_slot_' + s,
          cb: () => {
            unlockAudio();
            const fx = FX();
            if (selectedId && selectedId !== u.id) {
              // Move/swap selected unit into slot s
              const fromIdx = deck.indexOf(selectedId);
              if (fromIdx !== -1 && typeof st.moveDeckUnit === 'function') {
                const step = s > fromIdx ? 1 : -1;
                let cur = fromIdx;
                while (cur !== s) {
                  st.moveDeckUnit(selectedId, step);
                  cur += step;
                }
                playSfx('summon_rare');
                if (fx) {
                  fx.burst(sx + slotW / 2, slotY + slotH / 2, '#FFE066', 10, 80);
                  fx.toast('Urutan dek diubah!', '#FFE078');
                }
              }
              st.RT.selectedDeckId = null;
            } else if (selectedId === u.id) {
              // Tap same selected card again -> remove if > 4 cards
              if (deck.length > 4 && typeof st.toggleDeckUnit === 'function' && st.toggleDeckUnit(u.id)) {
                playSfx('click');
                if (fx) fx.toast(u.name + ' dilepas dari dek', '#E9D3A3');
              } else {
                playSfx('click');
                if (fx) fx.toast('Minimal 4 kartu wajib di dek!', '#FF8A80');
              }
              st.RT.selectedDeckId = null;
            } else {
              playSfx('click');
              st.RT.selectedDeckId = u.id;
            }
          }
        });

        // Selected highlight ring + reorder indicator
        if (isSel) {
          ctx.save();
          ctx.strokeStyle = '#F5B222';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          gfx.rpath(ctx, sx - 1.5, slotY - 1.5, slotW + 3, slotH + 3, 9);
          ctx.stroke();
          ctx.restore();

          // Quick left/right arrow nudge buttons under selected card
          if (s > 0) {
            gfx.drawTactileBtn(ctx, sx - 2, slotY + slotH - 19, 22, 19, {
              style: 'gold', icon: 'arrowL', iconSize: 14, r: 5, lip: 2,
              id: 'deck_move_l_' + u.id,
              cb: () => {
                unlockAudio();
                if (typeof st.moveDeckUnit === 'function' && st.moveDeckUnit(u.id, -1)) {
                  playSfx('summon_rare');
                }
              }
            });
          }
          if (s < deck.length - 1) {
            gfx.drawTactileBtn(ctx, sx + slotW - 20, slotY + slotH - 19, 22, 19, {
              style: 'gold', icon: 'arrowR', iconSize: 14, r: 5, lip: 2,
              id: 'deck_move_r_' + u.id,
              cb: () => {
                unlockAudio();
                if (typeof st.moveDeckUnit === 'function' && st.moveDeckUnit(u.id, 1)) {
                  playSfx('summon_rare');
                }
              }
            });
          }
        }
      } else {
        // Empty deck slot socket
        gfx.box(ctx, sx, slotY, slotW, slotH, 8, 'rgba(62,37,19,0.16)', 1.5, 'rgba(107,68,38,0.45)');
        gfx.txt(ctx, '+', sx + slotW / 2, slotY + slotH / 2 - 4, 18, 'rgba(107,68,38,0.55)', 'center', false, 900);
        gfx.txt(ctx, 'KOSONG', sx + slotW / 2, slotY + slotH / 2 + 12, 6.8, '#786048', 'center', false, 800);
      }
    }

    // ---- Bottom Section: 2x3 Collection Grid ----
    const gridTop = trayY + trayH + 9;
    const colGap = 10;
    const rowGap = 8;
    const cardW = (innerW - colGap) / 2;
    const bottomLimit = activeLipY - 12;
    const availH = bottomLimit - gridTop;
    const cardH = Math.max(132, Math.min(152, Math.floor((availH - rowGap * 2) / 3)));

    for (let i = 0; i < allies.length; i++) {
      const u = allies[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const rar = data.RARITY[u.rarity] || data.RARITY[0];
      const lv = (S.units && S.units[u.id]) || 1;
      const star = (S.unitStars && S.unitStars[u.id]) || 1;
      const cost = st.unitUpCost(u);
      const canBuy = S.gold >= cost;
      const pow = st.unitPow(u, star);
      const hpVal = Math.round(u.hp * pow);
      const atkVal = Math.round(u.dmg * pow);
      const inDeck = deck.indexOf(u.id) !== -1;

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 11, {
        accent: inDeck ? rar.col : '#8A7B68',
        accentW: inDeck ? 2.4 : 1.8,
        tint: rar.col,
        tintH: 4,
        sheen: u.rarity >= 3,
        notches: false,
        shadowY: 3
      });

      // Top-left Elixir crystal cost pill
      gfx.box(ctx, x + 7, y + 7, 36, 18, 9, '#3B2514', 1.5, st.INK);
      gfx.drawIcon(ctx, 'elixir', x + 17, y + 16, 18, '#D26BFF');
      gfx.outlined(ctx, String(u.cost || 3), x + 31, y + 16.5, 10.5, '#FFFFFF', 2.4, st.INK, 'center');

      // Top-right Rarity pill
      gfx.box(ctx, x + cardW - 56, y + 8, 49, 15, 7, rar.col, 1.3, st.INK);
      gfx.txt(ctx, rar.name, x + cardW - 31.5, y + 15.8, 7.6, '#FFFDF5', 'center', false, 900);

      // Left sprite frame with pedestal halo for Epic/Mythic
      const sx = x + 37;
      const spriteBaseY = y + Math.min(92, cardH - 46);
      if (u.rarity >= 2) {
        const glowCol = u.rarity >= 3 ? 'rgba(245,178,34,0.40)' : 'rgba(150,84,232,0.32)';
        const rg = ctx.createRadialGradient(sx, spriteBaseY - 22, 3, sx, spriteBaseY - 22, 30);
        rg.addColorStop(0, glowCol);
        rg.addColorStop(1, 'rgba(245,178,34,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(sx, spriteBaseY - 22, 30, 0, Math.PI * 2);
        ctx.fill();
      } else {
        gfx.circ(ctx, sx, spriteBaseY - 2, 18, 'rgba(107,68,38,0.12)', 0);
      }
      const img = st.RT.IMG && st.RT.IMG[u.img];
      gfx.drawSprite(ctx, img, sx, spriteBaseY, Math.min(54, cardH * 0.38), false, 1, {
        key: u.img,
        nativeDir: u.nativeDir || 'right',
        facing: 'right',
        star: star
      });

      // Right info column: Name, Level, Synergy, HP & ATK
      const infoX = x + 70;
      gfx.txt(ctx, u.name, infoX, y + 36, 10.6, st.INK, 'left', false, 900);
      gfx.txt(ctx, 'Lv.' + lv, infoX, y + 51, 9.4, '#6B4426', 'left', false, 900);
      drawSynergyBadge(ctx, u.synergy, infoX + 34, y + 43.5, 48, 14);

      // HP & ATK with icons
      gfx.drawIcon(ctx, 'shield', infoX + 6, y + 68, 15, '#257A36');
      gfx.txt(ctx, st.fmt(hpVal), infoX + 15, y + 68.5, 9.5, '#3E2513', 'left', false, 800);
      gfx.drawIcon(ctx, 'sword', infoX + 52, y + 68, 15, '#DC443A');
      gfx.txt(ctx, st.fmt(atkVal), infoX + 61, y + 68.5, 9.5, '#3E2513', 'left', false, 800);

      // Bottom action row: Toggle Deck pill + Coin Upgrade button
      const btnY = y + cardH - 35;
      const btnH = 28;
      const deckBtnW = 72;
      const upBtnW = cardW - deckBtnW - 20;

      gfx.drawTactileBtn(ctx, x + 7, btnY, deckBtnW, btnH, {
        style: inDeck ? 'green' : 'gold',
        icon: inDeck ? 'check' : 'swap',
        iconSize: 15,
        label: inDeck ? 'LEPAS' : 'PASANG',
        size: 8.6,
        r: 7,
        lip: 3,
        id: 'roster_deck_' + u.id,
        cb: () => {
          unlockAudio();
          const fx = FX();
          if (typeof st.toggleDeckUnit === 'function') {
            const ok = st.toggleDeckUnit(u.id);
            if (ok) {
              const nowIn = (st.S.deck || []).indexOf(u.id) !== -1;
              playSfx(nowIn ? 'summon_rare' : 'click');
              if (st.RT.selectedDeckId === u.id) st.RT.selectedDeckId = null;
              if (fx) fx.toast(nowIn ? (u.name + ' masuk dek!') : (u.name + ' dilepas'), nowIn ? '#86E89B' : '#FFE078');
            } else {
              playSfx('click');
              if (fx) fx.toast(inDeck ? 'Minimal 4 kartu di dek!' : 'Maksimal 6 kartu di dek!', '#FF8A80');
            }
          }
        }
      });

      gfx.drawTactileBtn(ctx, x + 7 + deckBtnW + 6, btnY, upBtnW, btnH, {
        style: canBuy ? 'gold' : 'gray',
        icon: 'coin',
        iconSize: 16,
        label: st.fmt(cost),
        size: 10.5,
        r: 7,
        lip: 3,
        disabled: !canBuy,
        id: 'roster_up_' + u.id,
        cb: () => {
          if (S.gold < cost) return;
          unlockAudio();
          S.gold -= cost;
          S.units[u.id] = (S.units[u.id] || 1) + 1;
          st.save();
          playSfx('evolve');
          if (PL() && PL().vibrateShort) PL().vibrateShort('light');
          const fx = FX();
          if (fx) {
            fx.burst(sx, spriteBaseY - 20, rar.col, 14, 95);
            fx.floatTxt(sx, spriteBaseY - 36, 'Lv.' + S.units[u.id] + '!', '#FFE066', 13, true);
          }
        }
      });
    }

    drawBottomNav(ctx);
  }

  // ===================== 3. Codex Screen (Pasukan vs Musuh) =====================
  function drawCodex(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const tab = st.RT.codexTab === 'enemies' ? 'enemies' : 'allies';

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'KODEKS');

    const padX = 14;
    const innerW = W - padX * 2;
    const tabH = 34;
    const tabW = (innerW - 8) / 2;

    const allies = data.ALLIES || [];
    const enemies = Object.keys(data.ENEMIES || {}).map((k) => data.ENEMIES[k]);
    const seenU = (S.stats && S.stats.seenUnits) || {};
    const seenE = (S.stats && S.stats.seenEnemies) || {};
    const seenUCount = allies.filter((u) => seenU[u.id]).length;
    const seenECount = enemies.filter((e) => seenE[e.id]).length;

    // Toggle tabs: Pasukan vs Musuh
    gfx.drawTactileBtn(ctx, padX, contentTop, tabW, tabH, {
      style: tab === 'allies' ? 'gold' : 'parchment',
      icon: 'sword',
      iconSize: 18,
      label: 'Pasukan (' + seenUCount + '/' + allies.length + ')',
      size: 11.5,
      r: 10,
      lip: 3,
      id: 'codex_tab_allies',
      cb: () => { unlockAudio(); playSfx('click'); st.RT.codexTab = 'allies'; }
    });
    gfx.drawTactileBtn(ctx, padX + tabW + 8, contentTop, tabW, tabH, {
      style: tab === 'enemies' ? 'red' : 'parchment',
      icon: 'fire',
      iconSize: 18,
      label: 'Musuh (' + seenECount + '/' + enemies.length + ')',
      size: 11.5,
      r: 10,
      lip: 3,
      id: 'codex_tab_enemies',
      cb: () => { unlockAudio(); playSfx('click'); st.RT.codexTab = 'enemies'; }
    });

    const list = tab === 'allies' ? allies : enemies;
    const rows = Math.ceil(list.length / 2);
    const gridTop = contentTop + tabH + 14;
    const bottomLimit = activeLipY - 16;
    const showMilestone = rows <= 2;
    const milestoneH = showMilestone ? 64 : 0;
    const milestoneGap = showMilestone ? 14 : 0;
    const colGap = 11;
    const rowGap = 11;
    const cardW = (innerW - colGap) / 2;
    const cardH = Math.min(showMilestone ? 212 : 162, Math.floor((bottomLimit - milestoneH - milestoneGap - gridTop - rowGap * (rows - 1)) / Math.max(1, rows)));

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const isAlly = tab === 'allies';
      const seen = isAlly ? !!seenU[item.id] : !!seenE[item.id];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const rar = isAlly ? (data.RARITY[item.rarity] || data.RARITY[0]) : null;
      const accent = isAlly ? rar.col : (item.boss ? '#DC443A' : '#6B4426');

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 12, {
        accent: seen ? accent : '#8A7B68',
        accentW: 2,
        tint: seen ? accent : '#7A6C5C',
        tintH: 5,
        notches: false,
        shadowY: 3
      });

      const spriteBaseY = y + Math.min(82, cardH * 0.44);
      const img = st.RT.IMG && st.RT.IMG[item.img];
      if (seen) {
        if (isAlly) {
          gfx.box(ctx, x + 7, y + 9, 50, 14, 7, rar.col, 1.3, st.INK);
          gfx.txt(ctx, rar.name, x + 32, y + 16.4, 7.8, '#FFFDF5', 'center', false, 900);
          drawSynergyBadge(ctx, item.synergy, x + cardW - 57, y + 9, 50, 14);
        } else {
          const tag = item.boss ? 'BOS' : ('+' + item.gold + 'g');
          gfx.box(ctx, x + 7, y + 9, 52, 14, 7, item.boss ? '#DC443A' : '#6B4426', 1.3, st.INK);
          gfx.txt(ctx, tag, x + 33, y + 16.4, 8, '#FFE078', 'center', false, 900);
        }

        gfx.drawSprite(ctx, img, x + cardW / 2, spriteBaseY, Math.min(58, cardH * 0.32), !isAlly, 1, {
          key: item.img
        });

        gfx.txt(ctx, item.name, x + cardW / 2, spriteBaseY + 11, 11.4, st.INK, 'center', false, 900);
        gfx.txt(ctx, item.role || '', x + cardW / 2, spriteBaseY + 24, 9, accent, 'center', false, 800);

        drawWrappedText(
          ctx,
          isAlly ? item.flavor : item.lore,
          x + cardW / 2,
          spriteBaseY + 37,
          cardW - 18,
          10.5,
          showMilestone ? 3 : 2,
          8.4,
          '#543A22',
          'center',
          700
        );

        // Compact HP / ATK stat strip anchoring the card bottom
        const stripH = 19;
        const stripY = y + cardH - stripH - 7;
        gfx.box(ctx, x + 8, stripY, cardW - 16, stripH, 6, 'rgba(107,68,38,0.14)', 1.2, 'rgba(107,68,38,0.34)');
        const extra = isAlly ? (item.proj ? 'JAUH' : 'DEKAT') : ('SPD ' + item.spd);
        gfx.txt(ctx, 'HP ' + st.fmt(item.hp) + ' • ATK ' + st.fmt(item.dmg) + ' • ' + extra, x + cardW / 2, stripY + stripH / 2 + 0.5, 8.2, '#472B17', 'center', false, 800);
      } else {
        // Real dark-ink silhouette preview (pure Canvas filter, zero DOM createElement)
        gfx.circ(ctx, x + cardW / 2, spriteBaseY - 24, 28, 'rgba(36,24,16,0.10)', 0);
        if (img && img.width && img.height) {
          ctx.save();
          if ('filter' in ctx) ctx.filter = 'brightness(0.06) sepia(0.35)';
          gfx.drawSprite(ctx, img, x + cardW / 2, spriteBaseY, Math.min(58, cardH * 0.32), !isAlly, 0.88, {
            key: item.img,
            shadow: false
          });
          ctx.restore();
        } else {
          gfx.circ(ctx, x + cardW / 2, spriteBaseY - 24, 24, 'rgba(36,24,16,0.28)', 2, '#5C4A38');
        }
        // Subtle corner lock badge
        gfx.circ(ctx, x + cardW - 16, y + 17, 9, '#5C4A38', 1.4, st.INK);
        gfx.drawIcon(ctx, 'lock', x + cardW - 16, y + 17, 14, '#F6E9C9');

        gfx.outlined(ctx, '???', x + cardW / 2, spriteBaseY + 14, 15, '#E9D3A3', 3.2, st.INK);
        gfx.txt(ctx, 'Belum Ditemukan', x + cardW / 2, spriteBaseY + 32, 9.5, '#786048', 'center', false, 800);
      }
    }

    // Collection Milestone Bar on 2x2 Enemies view to eliminate dead bottom void
    if (showMilestone) {
      const totalSeen = seenUCount + seenECount;
      const totalAll = allies.length + enemies.length;
      const my = gridTop + rows * (cardH + rowGap) + 4;
      const mh = Math.min(milestoneH, bottomLimit - my);
      if (mh >= 48) {
        gfx.drawWoodPanel(ctx, padX, my, innerW, mh, 12, { rivets: true, shadowY: 3 });
        gfx.drawParchmentCard(ctx, padX + 8, my + 8, innerW - 16, mh - 16, 8, { notches: false, shadow: false, lw: 1.8 });
        gfx.drawIcon(ctx, 'book', padX + 26, my + mh / 2, 24);
        const mx = padX + 44;
        const mw = innerW - 64;
        gfx.txt(ctx, 'Koleksi Kodeks: ' + totalSeen + ' / ' + totalAll, mx, my + 20, 11.5, st.INK, 'left', false, 900);
        gfx.txt(ctx, Math.round((totalSeen / Math.max(1, totalAll)) * 100) + '%', mx + mw, my + 20, 11, '#257A36', 'right', false, 900);
        gfx.drawProgressBar(ctx, mx, my + 31, mw, 13, totalSeen / Math.max(1, totalAll), '#43B85A', '#362214', {
          r: 6.5,
          lw: 1.8,
          segments: Math.max(2, totalAll)
        });
      }
    }

    drawBottomNav(ctx);
  }

  // ===================== 4. Shop & TikTok Perks Screen =====================
  function purchaseGemItem(item, cx, cy) {
    const st = ST();
    const data = D();
    const fx = FX();
    const S = st.S;

    if (S.gems < item.cost) {
      playSfx('click');
      if (fx) fx.toast('Permata tidak cukup!', '#FF8A80');
      return;
    }

    unlockAudio();
    S.gems -= item.cost;
    let msg = item.name + ' dibeli!';

    if (item.type === 'gold') {
      S.gold += item.gold || 0;
      msg = '+' + st.fmt(item.gold) + ' Emas!';
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, false, 12);
    } else if (item.type === 'upgrade') {
      const k = item.upKey || 'mana';
      S.upgrades[k] = (S.upgrades[k] || 0) + 1;
      msg = 'Regen Eliksir Lv.' + S.upgrades[k] + '!';
    } else if (item.type === 'chest') {
      const gMin = item.goldMin || 100;
      const gMax = item.goldMax || 180;
      const gainGold = Math.round(gMin + Math.random() * (gMax - gMin));
      const pool = data.ALLIES || [];
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        S.units[picked.id] = (S.units[picked.id] || 1) + (item.unitLevels || 1);
        S.stats.seenUnits[picked.id] = 1;
        msg = picked.name + ' +1 Lv & +' + gainGold + 'g!';
      } else {
        msg = '+' + gainGold + ' Emas!';
      }
      S.gold += gainGold;
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, false, 10);
    } else if (item.type === 'mythic_chest') {
      const poolIds = item.pool || ['dragon', 'lion'];
      const pid = poolIds[Math.floor(Math.random() * poolIds.length)];
      const picked = (data.ALLIES || []).find((u) => u.id === pid) || data.ALLIES[0];
      if (picked) {
        S.units[picked.id] = (S.units[picked.id] || 1) + 1;
        S.stats.seenUnits[picked.id] = 1;
        msg = picked.name + ' +1 Lv & +' + item.gold + 'g!';
      }
      S.gold += item.gold || 350;
      if (fx) fx.spawnCoinArc(cx, cy, 48, getSafeTop() + 25, true, 12);
    }

    st.save();
    playSfx('gem');
    if (PL() && PL().vibrateShort) PL().vibrateShort('medium');
    if (fx) {
      fx.confettiBurst(cx, cy, 24);
      fx.burst(cx, cy, '#FFE066', 14, 120);
      fx.banner('BERHASIL!', msg, '#F5B222', 1.8);
      fx.toast(msg, '#FFE078');
    }
  }

  function drawShop(ctx) {
    const st = ST();
    const gfx = G();
    const data = D();
    const plat = PL();
    const W = st.W;
    const { contentTop } = getTopMetrics();
    const { activeLipY } = getNavMetrics();
    const S = st.S;
    const padX = 14;
    const innerW = W - padX * 2;

    drawParchmentBackdrop(ctx);
    drawTopBar(ctx, 'TOKO & PERKS');

    // Compact header ribbon
    gfx.drawRibbon(ctx, W / 2, contentTop + 2, 224, 28, 'TOKO PERMATA', '#9654E8', '#FFFDF5');

    // 2x2 Gem Shop Grid
    const items = data.GEM_SHOP || [];
    const gridTop = contentTop + 42;
    const colGap = 11;
    const rowGap = 12;
    const cardW = (innerW - colGap) / 2;
    const perkPanelH = 118;
    const bottomLimit = activeLipY - 16;
    const perkY = bottomLimit - perkPanelH;
    const cardH = Math.min(184, Math.floor((perkY - 14 - gridTop - rowGap) / 2));

    for (let i = 0; i < Math.min(4, items.length); i++) {
      const it = items[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + colGap);
      const y = gridTop + row * (cardH + rowGap);
      const canBuy = S.gems >= it.cost;
      const accentMap = { gold: '#F5B222', green: '#43B85A', blue: '#3B9BE8', purple: '#9654E8' };
      const acc = accentMap[it.color] || '#F5B222';
      const isPopular = it.id === 'mythic_relic';

      gfx.drawParchmentCard(ctx, x, y, cardW, cardH, 12, {
        accent: acc,
        accentW: isPopular ? 2.6 : 2.1,
        tint: acc,
        tintH: 6,
        sheen: isPopular,
        notches: false,
        shadowY: 3
      });

      // Subtle radial sparkle rays behind medallion
      const medX = x + cardW / 2;
      const medY = y + Math.max(36, Math.floor(cardH * 0.27));
      ctx.save();
      ctx.translate(medX, medY);
      ctx.strokeStyle = isPopular ? 'rgba(245,178,34,0.42)' : 'rgba(107,68,38,0.16)';
      ctx.lineWidth = isPopular ? 2.4 : 1.6;
      const rays = 8;
      for (let r = 0; r < rays; r++) {
        const a = (r * Math.PI * 2) / rays + (st.RT.T || 0) * (isPopular ? 0.45 : 0);
        const r0 = 26;
        const r1 = (r % 2 === 0) ? 38 : 32;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();

      // Icon medallion (r: 24 presence)
      gfx.circ(ctx, medX, medY, 24, '#3E2513', 2.2, st.INK);
      gfx.circ(ctx, medX, medY, 19.5, '#FBF3DF', 1.6, acc);
      gfx.drawIcon(ctx, it.icon || 'gift', medX, medY, 30);

      // 'TERPOPULER' mini ribbon badge on Peti Mitos
      if (isPopular) {
        gfx.box(ctx, x + cardW / 2 - 42, y - 7, 84, 16, 8, '#DC443A', 1.8, st.INK);
        gfx.txt(ctx, 'TERPOPULER', x + cardW / 2, y + 1.3, 8.2, '#FFE078', 'center', false, 900);
      }

      const cleanDesc = String(it.desc || '').replace(/^Langsung dapat\s+/i, '');
      gfx.txt(ctx, it.name, medX, y + Math.floor(cardH * 0.52), 12.6, st.INK, 'center', false, 900);
      drawWrappedText(ctx, cleanDesc, medX, y + Math.floor(cardH * 0.63), cardW - 18, 12, 2, 9.2, '#5E4124', 'center', 700);

      gfx.drawTactileBtn(ctx, x + 12, y + cardH - 39, cardW - 24, 30, {
        style: canBuy ? (it.color || 'gold') : 'gray',
        icon: 'gem',
        iconSize: 18,
        label: String(it.cost),
        size: 12.5,
        r: 9,
        lip: 3,
        disabled: !canBuy,
        id: 'shop_buy_' + it.id,
        cb: () => purchaseGemItem(it, medX, y + cardH / 2)
      });
    }

    // Bonus TikTok Panel
    gfx.drawWoodPanel(ctx, padX, perkY, innerW, perkPanelH, 14, { rivets: true, shadowY: 4 });
    gfx.drawParchmentCard(ctx, padX + 10, perkY + 10, innerW - 20, perkPanelH - 20, 10, {
      notches: false,
      shadow: false,
      lw: 2
    });

    const px = padX + 20;
    const pw = innerW - 40;
    gfx.drawIcon(ctx, 'tiktok', px + 11, perkY + 29, 24);
    gfx.outlined(ctx, 'BONUS TIKTOK', px + 28, perkY + 29.5, 13.5, '#F5B222', 3, st.INK, 'left');

    // Revisit Status Badge
    const revisitActive = !!(plat && plat._revisitGrantedScenes && Object.keys(plat._revisitGrantedScenes).length > 0);
    const badgeW = 114;
    gfx.box(ctx, px + pw - badgeW, perkY + 19, badgeW, 20, 10, revisitActive ? '#43B85A' : '#6B4426', 1.6, st.INK);
    gfx.drawIcon(ctx, revisitActive ? 'check' : 'star', px + pw - badgeW + 11, perkY + 29, 15, '#FFE078');
    gfx.txt(ctx, revisitActive ? 'Revisit Aktif!' : 'Bonus Kunjungan', px + pw - badgeW + 22, perkY + 29.5, 8.8, '#FFFDF5', 'left', false, 800);

    // Share buttons row
    const sBtnW = (pw - 10) / 2;
    gfx.drawTactileBtn(ctx, px, perkY + 52, sBtnW, 44, {
      style: 'cyan',
      icon: 'share',
      iconSize: 20,
      label: 'Bagikan',
      size: 12.5,
      r: 10,
      lip: 4,
      id: 'tiktok_share_friend',
      cb: () => {
        unlockAudio();
        playSfx('click');
        if (plat && typeof plat.shareAppMessage === 'function') {
          plat.shareAppMessage({ title: 'Ayo adu pasukan di Summon Clash!' });
        }
        const fx = FX();
        if (fx) fx.toast('Membagikan ke teman...', '#87E8FF');
      }
    });

    gfx.drawTactileBtn(ctx, px + sBtnW + 10, perkY + 52, sBtnW, 44, {
      style: 'purple',
      icon: 'tiktok',
      iconSize: 20,
      label: 'TikTok Story',
      size: 12.5,
      r: 10,
      lip: 4,
      id: 'tiktok_share_story',
      cb: () => {
        unlockAudio();
        playSfx('click');
        if (plat && typeof plat.shareToStory === 'function') {
          plat.shareToStory({ title: 'Pasukanku siap di Summon Clash!' });
        }
        const fx = FX();
        if (fx) fx.toast('Membuka TikTok Story...', '#E6C2FF');
      }
    });

    drawBottomNav(ctx);
  }

  g.SummonHubScreen = {
    drawBottomNav,
    drawCastle,
    drawRoster,
    drawCodex,
    drawShop
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
