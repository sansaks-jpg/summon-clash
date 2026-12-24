/* =========================================================================
   SUMMON CLASH — Handcrafted Storybook Comic VFX Manager
   Pure Canvas 2D + JS (Zero DOM dependencies, crisp #241810 ink outlines)
   Global: SummonFX
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const MAX_FX = 180;
  const MAX_FLOATS = 32;
  const MAX_CONFETTI = 110;
  const CONFETTI_COLORS = ['#F5B222', '#FF6B57', '#3B9BE8', '#43B85A', '#C27DFF', '#FFE078', '#FFF7E8'];

  function _W() { return (g.SummonState && g.SummonState.W) || 405; }
  function _H() { return (g.SummonState && g.SummonState.H) || 740; }
  function _INK() { return (g.SummonState && g.SummonState.INK) || '#241810'; }
  function _FONT() { return (g.SummonState && g.SummonState.FONT) || '"Trebuchet MS","Nunito","Segoe UI",system-ui,sans-serif'; }

  function _rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function _outlined(ctx, text, x, y, size, color, lw) {
    ctx.font = `900 ${size}px ${_FONT()}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw || 3.6;
    ctx.strokeStyle = _INK();
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color || '#FFFFFF';
    ctx.fillText(text, x, y);
  }

  function _drawCoin(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B222';
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE078';
    ctx.fill();

    ctx.fillStyle = '#A86800';
    ctx.fillRect(x - r * 0.14, y - r * 0.36, r * 0.28, r * 0.72);
  }

  function _drawGem(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.12);
    ctx.lineTo(x + r * 0.85, y - r * 0.15);
    ctx.lineTo(x, y + r * 1.06);
    ctx.lineTo(x - r * 0.85, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#38C8FF';
    ctx.fill();
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.68);
    ctx.lineTo(x + r * 0.38, y - r * 0.15);
    ctx.lineTo(x, y + r * 0.45);
    ctx.lineTo(x - r * 0.38, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#C9F2FF';
    ctx.fill();
  }

  // Hand-inked 4-point comic spark diamond
  function _drawSpark(ctx, x, y, r, rot, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(r * 0.38, -r * 0.38);
    ctx.lineTo(r * 1.35, 0);
    ctx.lineTo(r * 0.38, r * 0.38);
    ctx.lineTo(0, r * 1.35);
    ctx.lineTo(-r * 0.38, r * 0.38);
    ctx.lineTo(-r * 1.35, 0);
    ctx.lineTo(-r * 0.38, -r * 0.38);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (r > 2.4) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Spiky comic starburst flash with crisp #241810 ink outline
  function _drawStarburst(ctx, x, y, outerR, innerR, spikes, rot, fill, coreFill, ink) {
    const n = spikes || 9;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = (i % 2 === 0) ? outerR : innerR;
      const a = (i * Math.PI) / n;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Inner bright core star
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = ((i % 2 === 0) ? outerR : innerR) * 0.52;
      const a = (i * Math.PI) / n;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = coreFill;
    ctx.fill();
    ctx.restore();
  }

  // Billowing multi-circle storybook smoke/soul cloud with clean outer ink rim
  function _drawCloudPuff(ctx, puffs, x, y, k, fill, ink) {
    ctx.save();
    ctx.translate(x, y);
    // Pass 1: thick ink silhouette
    ctx.fillStyle = ink;
    for (const pf of puffs) {
      const r = pf.r * (0.72 + 0.55 * k);
      const px = pf.ox * (0.55 + 0.9 * k);
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.5, r + 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
    // Pass 2: crisp warm cloud interior (merges circles cleanly!)
    ctx.fillStyle = fill;
    for (const pf of puffs) {
      const r = pf.r * (0.72 + 0.55 * k);
      const px = pf.ox * (0.55 + 0.9 * k);
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fill();
    }
    // Pass 3: top-left highlight arcs
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha *= 0.55;
    for (let i = 0; i < Math.min(3, puffs.length); i++) {
      const pf = puffs[i];
      const r = pf.r * (0.72 + 0.55 * k) * 0.42;
      const px = pf.ox * (0.55 + 0.9 * k) - r * 0.45;
      const py = pf.oy * (0.55 + 0.9 * k) - k * 14 - r * 0.45;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.4, r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Faceted jagged comic bolt polygon
  function _buildBoltPolygon(segs, baseHalfW) {
    const left = [];
    const right = [];
    const last = segs.length - 1;
    for (let i = 0; i < segs.length; i++) {
      const p = segs[i];
      const t = i / Math.max(1, last);
      const hw = Math.max(1.2, baseHalfW * (1 - t * 0.72));
      left.push({ x: p.x - hw, y: p.y });
      right.push({ x: p.x + hw, y: p.y });
    }
    return left.concat(right.reverse());
  }

  function _drawBoltShape(ctx, poly) {
    if (!poly || poly.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
  }

  // Shared helper to push safely within MAX_FX
  function _push(arr, item) {
    if (arr.length >= MAX_FX) arr.shift();
    arr.push(item);
  }

  const FX = {
    fx: [],
    floats: [],
    banners: [],
    coinsFx: [],
    confetti: [],
    _toast: null,
    shakeAmount: 0,
    hitStop: 0,

    reset() {
      this.fx = [];
      this.floats = [];
      this.banners = [];
      this.coinsFx = [];
      this.confetti = [];
      this._toast = null;
      this.shakeAmount = 0;
      this.hitStop = 0;
    },

    isFrozen() {
      return this.hitStop > 0;
    },

    getShakeOffset() {
      if (this.shakeAmount <= 0.1) return { x: 0, y: 0 };
      return {
        x: (Math.random() - 0.5) * this.shakeAmount,
        y: (Math.random() - 0.5) * this.shakeAmount
      };
    },

    shake(amount) {
      const a = Math.max(0, Number(amount) || 0);
      this.shakeAmount = Math.min(20, Math.max(this.shakeAmount, a));
    },

    freeze(sec) {
      const s = Math.max(0, Math.min(0.35, Number(sec) || 0));
      this.hitStop = Math.max(this.hitStop, s);
    },

    toast(msg, color) {
      if (!msg) return;
      this._toast = {
        txt: String(msg),
        color: color || '#FFE078',
        t: 2.3,
        max: 2.3
      };
    },

    floatTxt(x, y, text, color, size, isCrit) {
      if (this.floats.length >= MAX_FLOATS) {
        this.floats.shift();
      }
      const crit = !!isCrit;
      this.floats.push({
        x: x + (Math.random() - 0.5) * 8,
        y,
        vy: crit ? -46 : -30,
        t: String(text),
        col: color || (crit ? '#FFE078' : '#FFFFFF'),
        size: size || (crit ? 18 : 13.5),
        life: crit ? 0.95 : 0.78,
        max: crit ? 0.95 : 0.78,
        crit
      });
    },

    // Spiky comic starburst flash (gold/white for crit, warm ivory for normal)
    starburst(x, y, isCrit, dir) {
      const crit = !!isCrit;
      _push(this.fx, {
        type: 'starburst',
        x, y,
        dir: dir === -1 ? -1 : 1,
        crit,
        rot: Math.random() * Math.PI,
        outerR: crit ? 23 : 14,
        innerR: crit ? 10 : 6.5,
        spikes: crit ? 10 : 7,
        t: crit ? 0.24 : 0.17,
        max: crit ? 0.24 : 0.17
      });
    },

    // Handcrafted billowing death smoke/soul puff + rising golden sparkle
    deathPuff(x, y, tintColor) {
      const puffs = [];
      const count = 6;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const dist = 5 + Math.random() * 9;
        puffs.push({
          ox: Math.cos(a) * dist,
          oy: Math.sin(a) * dist * 0.65 - 6,
          r: 7 + Math.random() * 5.5
        });
      }
      puffs.push({ ox: 0, oy: -10, r: 10.5 });
      _push(this.fx, {
        type: 'deathpuff',
        x, y,
        puffs,
        fill: tintColor || '#F6E9C9',
        t: 0.52,
        max: 0.52
      });
      // Rising golden coin sparkle
      _push(this.fx, {
        type: 'p',
        shape: 'spark',
        x, y: y - 14,
        vx: (Math.random() - 0.5) * 26,
        vy: -78,
        g: 45,
        t: 0.55,
        max: 0.55,
        col: '#FFE078',
        r: 4.4,
        rot: 0,
        vr: 5.2
      });
    },

    // Faceted cyan crystal splinters for ice/frost impacts
    iceBurst(x, y, count) {
      const n = Math.max(3, Math.min(14, count || 7));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 45 + Math.random() * 95;
        const dur = 0.34 + Math.random() * 0.18;
        _push(this.fx, {
          type: 'p',
          shape: 'shard',
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 28,
          g: 210,
          t: dur,
          max: dur,
          col: i % 2 === 0 ? '#7CE8FF' : '#D9F8FF',
          r: 4.2 + Math.random() * 2.8,
          rot: a,
          vr: (Math.random() - 0.5) * 10
        });
      }
    },

    // Layered flame embers for fireball/dragon impacts
    fireBurst(x, y, count) {
      const n = Math.max(3, Math.min(14, count || 7));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 38 + Math.random() * 88;
        const dur = 0.32 + Math.random() * 0.22;
        _push(this.fx, {
          type: 'p',
          shape: 'spark',
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 52,
          g: 130,
          t: dur,
          max: dur,
          col: i % 3 === 0 ? '#FFE066' : (i % 3 === 1 ? '#FF6A1A' : '#DC443A'),
          r: 3.4 + Math.random() * 2.6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 8
        });
      }
    },

    burst(x, y, color, count, speed) {
      const n = Math.max(1, Math.min(36, count || 8));
      const sp = speed || 95;
      const col = color || '#FFE078';
      const lowCol = String(col).toLowerCase();

      // Context-aware comic impact flair while staying 100% backward-compatible
      if (lowCol === '#ffdd66' || lowCol === '#ffe078' || lowCol === '#ffe066') {
        if (n >= 7) this.starburst(x, y, true, 1);
      } else if (lowCol === '#ffffff' || lowCol === '#fff4cc' || lowCol === '#ffd8a6') {
        if (n >= 4) this.starburst(x, y, false, 1);
      } else if (lowCol === '#7ce8ff' || lowCol === '#38c8ff' || lowCol === '#8fe8ff') {
        this.iceBurst(x, y, Math.min(8, Math.max(4, Math.round(n * 0.7))));
        return;
      } else if (lowCol === '#ff6a1a' || lowCol === '#ff7733' || lowCol === '#ff5a1a') {
        this.fireBurst(x, y, Math.min(8, Math.max(4, Math.round(n * 0.7))));
        return;
      } else if (lowCol === '#c7a98b' || lowCol === '#d8c5aa' || lowCol === '#e8dcc4') {
        // Enemy/ally defeat dust cloud feel
        if (n >= 6) {
          this.deathPuff(x, y, '#F6E9C9');
          return;
        }
      }

      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 26 + Math.random() * sp;
        const dur = 0.30 + Math.random() * 0.22;
        _push(this.fx, {
          type: 'p',
          shape: (i % 3 === 0) ? 'spark' : 'puff',
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 32,
          g: 235,
          t: dur,
          max: dur,
          col,
          r: 2.6 + Math.random() * 2.4,
          rot: a,
          vr: (Math.random() - 0.5) * 9
        });
      }
    },

    ring(x, y, color, rMax, lw) {
      _push(this.fx, {
        type: 'ring',
        x, y,
        r: 7,
        maxR: rMax || 42,
        lw: lw || 3.8,
        t: 0.32,
        max: 0.32,
        col: color || '#FFE078'
      });
    },

    // Sharp tapered crescent blade slash + 3 steel sparks
    slash(x, y, dir, color) {
      const d = dir === -1 ? -1 : 1;
      _push(this.fx, {
        type: 'slash',
        x, y,
        dir: d,
        r: 25,
        t: 0.21,
        max: 0.21,
        col: color || '#FFF8E1'
      });
      // 3 crisp steel sparks shooting toward target
      for (let i = 0; i < 3; i++) {
        const ang = (i - 1) * 0.42 + (Math.random() - 0.5) * 0.16;
        const sp = 75 + Math.random() * 55;
        _push(this.fx, {
          type: 'p',
          shape: 'spark',
          x: x + d * 12,
          y: y + (i - 1) * 5,
          vx: Math.cos(ang) * sp * d,
          vy: Math.sin(ang) * sp - 18,
          g: 160,
          t: 0.18 + Math.random() * 0.08,
          max: 0.24,
          col: i === 1 ? '#FFFFFF' : '#FFE078',
          r: 3.0 + (i === 1 ? 1.1 : 0),
          rot: ang,
          vr: 10 * d
        });
      }
    },

    pillar(x, y, color, label) {
      const motes = [];
      for (let i = 0; i < 8; i++) {
        motes.push({
          dx: (Math.random() - 0.5) * 44,
          sway: 6 + Math.random() * 8,
          freq: 2.2 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          startY: 4 + Math.random() * 18,
          rise: 72 + Math.random() * 92,
          r: 2.2 + Math.random() * 2.4,
          delay: Math.random() * 0.24,
          warm: i % 2 === 0
        });
      }
      _push(this.fx, {
        type: 'pillar',
        x, y,
        col: color || '#F5B222',
        label: label || '',
        motes,
        t: 1.15,
        max: 1.15
      });
    },

    // Jagged comic thunderbolt pillar + ground scorch crack ring
    lightning(x, y) {
      const segs = [];
      const topY = 24;
      const steps = 7;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const amp = (i === 0 || i === steps) ? 0 : (1 - k * 0.45) * 28;
        const jx = (i % 2 === 0 ? -1 : 1) * (0.45 + Math.random() * 0.55) * amp;
        segs.push({ x: x + (i === 0 || i === steps ? 0 : jx), y: topY + (y - topY) * k });
      }
      const cracks = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        const len = 18 + Math.random() * 16;
        cracks.push({
          mx: Math.cos(a + 0.14) * len * 0.5,
          my: Math.sin(a + 0.14) * len * 0.24,
          ex: Math.cos(a) * len,
          ey: Math.sin(a) * len * 0.45
        });
      }
      _push(this.fx, {
        type: 'bolt',
        x, y,
        segs,
        cracks,
        t: 0.36,
        max: 0.36
      });
      this.starburst(x, y - 4, true, 1);
      this.ring(x, y, '#FFE078', 42, 4);
      this.burst(x, y, '#FFE078', 6, 120);
    },

    // Handcrafted storybook projectile renderer (usable from battle.js or standalone)
    drawProjectile(ctx, p, x, y, ang) {
      if (!ctx || !p) return;
      const ink = _INK();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang || 0);

      if (p.kind === 'fire') {
        // Layered comic teardrop flame + trailing ember sparks
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.quadraticCurveTo(4, -9.5, -5, -6.2);
        ctx.quadraticCurveTo(-13, -3, -15, 0);
        ctx.quadraticCurveTo(-13, 3, -5, 6.2);
        ctx.quadraticCurveTo(4, 9.5, 11, 0);
        ctx.closePath();
        ctx.fillStyle = '#FF6A1A';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Mid flame layer
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.quadraticCurveTo(3, -5.6, -4, -3.5);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-4, 3.5);
        ctx.quadraticCurveTo(3, 5.6, 8, 0);
        ctx.closePath();
        ctx.fillStyle = '#FFA828';
        ctx.fill();

        // Bright sun-gold core
        ctx.beginPath();
        ctx.arc(2.5, 0, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FFF08A';
        ctx.fill();

        // Tiny trailing ember sparks
        ctx.fillStyle = '#FFE066';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(-18, -3.5, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-15, 4.2, 1.4, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'ice') {
        // Faceted diamond icicle with crisp #241810 outline
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(1, -5.5);
        ctx.lineTo(-10, -2.2);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-10, 2.2);
        ctx.lineTo(1, 5.5);
        ctx.closePath();
        ctx.fillStyle = '#47C9FF';
        ctx.fill();
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Top sunlit icy facet
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(1, -4.6);
        ctx.lineTo(-9, -1.5);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fillStyle = '#E0FAFF';
        ctx.fill();

        // Tiny crisp frost glint
        _drawSpark(ctx, -14, -1.5, 2.3, 0.3, '#C9F6FF', ink);
      } else {
        // Real wooden arrow (emerald/white fletching for allies, purple energy fletching for 'dark' enemy arrows)
        const isDark = p.kind === 'dark';

        // Crisp wind-streak lines trailing arrow
        ctx.strokeStyle = isDark ? 'rgba(194,125,255,0.75)' : 'rgba(255,255,255,0.78)';
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-21, -3.5); ctx.lineTo(-12, -3.5);
        ctx.moveTo(-19, 3.5);  ctx.lineTo(-11, 3.5);
        ctx.stroke();

        // Wooden shaft with ink outline
        ctx.lineWidth = 4.6;
        ctx.strokeStyle = ink;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();

        ctx.lineWidth = 2.1;
        ctx.strokeStyle = isDark ? '#59425F' : '#C8925A';
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();

        // Fletching feathers (emerald/white for allies, purple energy for skeleton enemy)
        const fCol1 = isDark ? '#B96BFF' : '#43B85A';
        const fCol2 = isDark ? '#E9CCFF' : '#FFFDF5';
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = ink;
        ctx.fillStyle = fCol1;
        ctx.beginPath();
        ctx.moveTo(-11.5, 0); ctx.lineTo(-16.5, -4.5); ctx.lineTo(-9.5, -4.2); ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = fCol2;
        ctx.beginPath();
        ctx.moveTo(-11.5, 0); ctx.lineTo(-16.5, 4.5); ctx.lineTo(-9.5, 4.2); ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Silver triangular arrowhead with ink border
        ctx.beginPath();
        ctx.moveTo(12.5, 0);
        ctx.lineTo(3.5, -4.5);
        ctx.lineTo(5.2, 0);
        ctx.lineTo(3.5, 4.5);
        ctx.closePath();
        ctx.fillStyle = isDark ? '#DFB3FF' : '#DCE4EC';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = ink;
        ctx.stroke();

        // Upper bevel highlight on arrowhead
        ctx.beginPath();
        ctx.moveTo(10.5, 0);
        ctx.lineTo(4.6, -2.9);
        ctx.lineTo(5.4, 0);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      }
      ctx.restore();
    },

    confettiBurst(cx, cy, count) {
      const n = Math.max(4, Math.min(70, count || 28));
      const baseX = cx !== undefined ? cx : _W() / 2;
      const baseY = cy !== undefined ? cy : _H() * 0.32;
      for (let i = 0; i < n; i++) {
        if (this.confetti.length >= MAX_CONFETTI) this.confetti.shift();
        const side = (i % 2 === 0) ? -1 : 1;
        const spreadX = 48 + Math.random() * 68;
        const ang = -Math.PI / 2 + side * (0.42 + Math.random() * 0.72);
        const spd = 120 + Math.random() * 195;
        const dur = 1.6 + Math.random() * 1.1;
        this.confetti.push({
          x: baseX + side * spreadX,
          y: baseY + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 25,
          g: 260 + Math.random() * 80,
          w: 6 + Math.random() * 5,
          h: 3.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 12,
          col: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          t: dur,
          max: dur
        });
      }
    },

    spawnCoinArc(x, y, tx, ty, isGem, val) {
      this.coinsFx.push({
        x, y,
        sx: x, sy: y,
        tx: tx !== undefined ? tx : 48,
        ty: ty !== undefined ? ty : 36,
        isGem: !!isGem,
        val: val || 0,
        t: 0,
        dur: isGem ? 0.65 : 0.52,
        arcH: 38 + Math.random() * 26
      });
    },

    banner(title, sub, color, dur) {
      if (!title) return;
      const d = Math.max(0.6, dur || 1.6);
      if (this.banners.length >= 2) this.banners.shift();
      this.banners.push({
        title: String(title),
        sub: sub ? String(sub) : '',
        color: color || '#F5B222',
        t: d,
        max: d
      });
    },

    update(dt) {
      const d = Math.min(0.05, Math.max(0, dt || 0));

      if (this.shakeAmount > 0) {
        this.shakeAmount = Math.max(0, this.shakeAmount - d * 28);
      }

      if (this._toast) {
        this._toast.t -= d;
        if (this._toast.t <= 0) this._toast = null;
      }

      for (const b of this.banners) b.t -= d;
      this.banners = this.banners.filter(b => b.t > 0);

      for (const c of this.confetti) {
        c.t -= d;
        c.x += c.vx * d;
        c.y += c.vy * d;
        c.vy += c.g * d;
        c.vx *= (1 - d * 0.8);
        c.rot += c.vr * d;
      }
      this.confetti = this.confetti.filter(c => c.t > 0);

      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - d);
        return true;
      }

      for (const f of this.fx) {
        f.t -= d;
        if (f.type === 'p') {
          f.x += f.vx * d;
          f.y += f.vy * d;
          f.vy += f.g * d;
          if (f.vr) f.rot = (f.rot || 0) + f.vr * d;
        }
      }
      this.fx = this.fx.filter(f => f.t > 0);

      for (const fl of this.floats) {
        fl.life -= d;
        fl.y += fl.vy * d;
        fl.vy *= (1 - d * 2.2);
      }
      this.floats = this.floats.filter(fl => fl.life > 0);

      for (const c of this.coinsFx) {
        c.t += d;
        const k = Math.min(1, c.t / c.dur);
        const ease = k * k * (3 - 2 * k);
        c.x = c.sx + (c.tx - c.sx) * ease;
        c.y = c.sy + (c.ty - c.sy) * ease - Math.sin(k * Math.PI) * c.arcH;
      }
      this.coinsFx = this.coinsFx.filter(c => c.t < c.dur);

      return false;
    },

    drawWorld(ctx) {
      if (!ctx) return;
      const ink = _INK();

      for (const f of this.fx) {
        if (f.type === 'p') {
          const a = Math.max(0, Math.min(1, (f.t / f.max) * 1.5));
          const rad = Math.max(0.8, f.r * (0.45 + 0.55 * a));
          ctx.globalAlpha = a;
          if (f.shape === 'spark') {
            _drawSpark(ctx, f.x, f.y, rad, f.rot || 0, f.col, ink);
          } else if (f.shape === 'shard') {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.rot || 0);
            ctx.beginPath();
            ctx.moveTo(rad * 1.5, 0);
            ctx.lineTo(0, -rad * 0.65);
            ctx.lineTo(-rad * 1.2, 0);
            ctx.lineTo(0, rad * 0.65);
            ctx.closePath();
            ctx.fillStyle = f.col;
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = ink;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
            ctx.fillStyle = f.col;
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = ink;
            ctx.stroke();
          }
        } else if (f.type === 'deathpuff') {
          const k = 1 - f.t / f.max;
          ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 1.65));
          _drawCloudPuff(ctx, f.puffs, f.x, f.y, k, f.fill, ink);
        } else if (f.type === 'starburst') {
          const k = 1 - f.t / f.max;
          const sc = k < 0.25 ? 0.5 + (k / 0.25) * 0.72 : 1.22 - (k - 0.25) * 0.48;
          ctx.globalAlpha = Math.max(0, (1 - k) * 1.35);
          _drawStarburst(
            ctx, f.x, f.y,
            f.outerR * sc, f.innerR * sc,
            f.spikes, f.rot + k * 0.35,
            f.crit ? '#F5B222' : '#FFE8C2',
            '#FFFFFF',
            ink
          );
          // Directional comic hit lines
          if (f.crit) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.38;
              const r0 = f.outerR * sc * 0.92;
              const r1 = r0 + 8 * (1 - k * 0.5);
              ctx.beginPath();
              ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0);
              ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1);
              ctx.stroke();
            }
          }
        } else if (f.type === 'ring') {
          const k = 1 - f.t / f.max;
          const rr = f.r + (f.maxR - f.r) * k;
          const w = Math.max(1.2, f.lw * (1 - k * 0.45));
          ctx.globalAlpha = Math.max(0, 1 - k);
          // Crisp dark ink outer contour
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
          ctx.lineWidth = w + 3.2;
          ctx.strokeStyle = ink;
          ctx.stroke();
          // Vibrant color band
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, 0, Math.PI * 2);
          ctx.lineWidth = w;
          ctx.strokeStyle = f.col;
          ctx.stroke();
          // Bright top-left glint arc
          ctx.beginPath();
          ctx.arc(f.x, f.y, rr, -2.5, -1.1);
          ctx.lineWidth = Math.max(0.8, w * 0.42);
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else if (f.type === 'slash') {
          // Sharp tapered crescent blade slash with ivory core & #241810 ink border
          const k = 1 - f.t / f.max;
          const rOut = f.r + k * 7;
          const rIn = Math.max(4, rOut - (13.5 * (1 - k * 0.55)));
          const a0 = -1.22 + k * 0.36;
          const a1 = 0.96 + k * 0.22;
          const cx = -5;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(f.dir, 1);
          ctx.globalAlpha = Math.max(0, 1 - k * 0.92);

          ctx.beginPath();
          ctx.arc(cx, 0, rOut, a0, a1, false);
          ctx.arc(cx - 4, 0, rIn, a1, a0, true);
          ctx.closePath();

          ctx.fillStyle = f.col || '#FFF8E1';
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = ink;
          ctx.stroke();

          // Bright pure ivory leading edge streak
          ctx.beginPath();
          ctx.arc(cx, 0, rOut - 2.0, a0 + 0.14, a1 - 0.12, false);
          ctx.lineWidth = Math.max(1, 2.8 * (1 - k * 0.6));
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        } else if (f.type === 'pillar') {
          const life = Math.max(0, Math.min(1, f.t / f.max));
          const p = 1 - life;
          // Quick silky swell-in (first 15%), long gentle feathered dissolve-out (last 85%)
          const env = p < 0.15
            ? 1 - Math.pow(1 - p / 0.15, 2.5)
            : Math.pow(1 - (p - 0.15) / 0.85, 1.45);

          // Safe hex-to-RGB parse for rgba() feathering
          const rawHex = String(f.col || '#F5B222').trim();
          let cr = 245, cg = 178, cb = 34;
          if (/^#([0-9a-f]{3})$/i.test(rawHex)) {
            cr = parseInt(rawHex[1] + rawHex[1], 16);
            cg = parseInt(rawHex[2] + rawHex[2], 16);
            cb = parseInt(rawHex[3] + rawHex[3], 16);
          } else if (/^#([0-9a-f]{6})$/i.test(rawHex)) {
            cr = parseInt(rawHex.slice(1, 3), 16);
            cg = parseInt(rawHex.slice(3, 5), 16);
            cb = parseInt(rawHex.slice(5, 7), 16);
          }
          const rgba = (alpha) => `rgba(${cr},${cg},${cb},${Math.max(0, alpha).toFixed(3)})`;

          const beamH = 195 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 18;
          const outerW = 62 * (0.82 + env * 0.28);
          const curtainHalfW = 46 * (0.8 + env * 0.25);

          ctx.save();

          // 1. Soft stretched radial outer aura bloom (feathers to 0 on all sides)
          ctx.save();
          ctx.translate(f.x, f.y - beamH * 0.44);
          ctx.scale(1, (beamH * 0.58) / outerW);
          const bloomG = ctx.createRadialGradient(0, 0, outerW * 0.08, 0, 0, outerW);
          bloomG.addColorStop(0, rgba(env * 0.34));
          bloomG.addColorStop(0.42, rgba(env * 0.20));
          bloomG.addColorStop(0.75, rgba(env * 0.06));
          bloomG.addColorStop(1, rgba(0));
          ctx.fillStyle = bloomG;
          ctx.beginPath();
          ctx.arc(0, 0, outerW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2. Seamless soft feathered light curtain (stretched radial gradient — zero seams or hard edges)
          ctx.save();
          ctx.translate(f.x, f.y - beamH * 0.42);
          ctx.scale(1, (beamH * 0.52) / curtainHalfW);
          const curtainG = ctx.createRadialGradient(0, 0, curtainHalfW * 0.04, 0, 0, curtainHalfW);
          curtainG.addColorStop(0, rgba(env * 0.44));
          curtainG.addColorStop(0.28, rgba(env * 0.30));
          curtainG.addColorStop(0.60, rgba(env * 0.11));
          curtainG.addColorStop(1, rgba(0));
          ctx.fillStyle = curtainG;
          ctx.beginPath();
          ctx.arc(0, 0, curtainHalfW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 3. Soft warm-white feathered inner core ray (stretched radial gradient, no hard edges)
          ctx.save();
          const coreW = 24 * (0.75 + env * 0.35);
          ctx.translate(f.x, f.y - beamH * 0.38);
          ctx.scale(1, (beamH * 0.48) / coreW);
          const coreG = ctx.createRadialGradient(0, 0, coreW * 0.05, 0, 0, coreW);
          coreG.addColorStop(0, `rgba(255,252,238,${(env * 0.52).toFixed(3)})`);
          coreG.addColorStop(0.38, rgba(env * 0.24));
          coreG.addColorStop(1, rgba(0));
          ctx.fillStyle = coreG;
          ctx.beginPath();
          ctx.arc(0, 0, coreW, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 4. Soft feathered radial glow pool on the ground (zero dark ink border)
          ctx.save();
          const poolR = 54 * (0.72 + p * 0.48);
          ctx.translate(f.x, f.y);
          ctx.scale(1, 0.34);
          const poolG = ctx.createRadialGradient(0, 0, poolR * 0.04, 0, 0, poolR);
          poolG.addColorStop(0, `rgba(255,250,232,${(env * 0.62).toFixed(3)})`);
          poolG.addColorStop(0.32, rgba(env * 0.42));
          poolG.addColorStop(0.68, rgba(env * 0.14));
          poolG.addColorStop(1, rgba(0));
          ctx.fillStyle = poolG;
          ctx.beginPath();
          ctx.arc(0, 0, poolR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 5. Gentle expanding soft shimmer ring (no ink stroke)
          const ringP = Math.min(1, p * 1.15);
          const ringEase = 1 - Math.pow(1 - ringP, 2.2);
          const ringEnv = Math.sin(ringP * Math.PI) * env;
          if (ringEnv > 0.01) {
            const rx = 20 + ringEase * 44;
            const ry = rx * 0.32;
            ctx.beginPath();
            ctx.ellipse(f.x, f.y, rx, ry, 0, 0, Math.PI * 2);
            ctx.lineWidth = 4.5 * (1 - ringEase * 0.55);
            ctx.strokeStyle = rgba(ringEnv * 0.38);
            ctx.stroke();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = `rgba(255,252,240,${(ringEnv * 0.62).toFixed(3)})`;
            ctx.stroke();
          }

          // 6. Delicate rising luminous motes/glints with gentle sway & smooth fade
          const motes = f.motes || [];
          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            const span = Math.max(0.2, 1 - m.delay);
            const mp = (p - m.delay) / span;
            if (mp <= 0 || mp >= 1) continue;
            const mEase = 1 - Math.pow(1 - mp, 1.6);
            const mAlpha = Math.sin(mp * Math.PI) * (0.68 + 0.32 * env);
            const mx = f.x + m.dx + Math.sin(mp * m.freq + m.phase) * m.sway;
            const my = f.y - m.startY - mEase * m.rise;
            const mr = m.r * (0.75 + 0.45 * Math.sin(mp * Math.PI));

            const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 2.8);
            if (m.warm) {
              mg.addColorStop(0, `rgba(255,253,242,${(mAlpha * 0.95).toFixed(3)})`);
              mg.addColorStop(0.4, rgba(mAlpha * 0.48));
            } else {
              mg.addColorStop(0, `rgba(255,255,255,${(mAlpha * 0.92).toFixed(3)})`);
              mg.addColorStop(0.42, rgba(mAlpha * 0.36));
            }
            mg.addColorStop(1, rgba(0));
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();

          if (f.label) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, env * 1.45);
            _outlined(ctx, f.label, f.x, f.y - 74 - p * 28, 15, f.col, 4);
            ctx.restore();
          }
        } else if (f.type === 'bolt') {
          const a = Math.max(0, f.t / f.max);
          const segs = f.segs || [{ x: f.x, y: 24 }, { x: f.x, y: f.y }];
          const poly = _buildBoltPolygon(segs, 9.5 * (0.55 + 0.45 * a));
          ctx.save();
          ctx.globalAlpha = Math.min(1, a * 1.35);

          // Ground scorch mark + jagged comic crack lines
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 1, 22, 8, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(36,24,16,0.68)';
          ctx.fill();
          ctx.lineWidth = 2.0;
          ctx.strokeStyle = ink;
          ctx.stroke();

          ctx.strokeStyle = ink;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          for (const cr of (f.cracks || [])) {
            ctx.beginPath();
            ctx.moveTo(f.x, f.y + 1);
            ctx.lineTo(f.x + cr.mx, f.y + 1 + cr.my);
            ctx.lineTo(f.x + cr.ex, f.y + 1 + cr.ey);
            ctx.stroke();
          }

          // Outer jagged ink contour
          _drawBoltShape(ctx, poly);
          ctx.fillStyle = '#FFE055';
          ctx.fill();
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = ink;
          ctx.stroke();

          // Electric white core zig-zag
          ctx.beginPath();
          ctx.moveTo(segs[0].x, segs[0].y);
          for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(1.4, 3.6 * a);
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // Flying coins & gems
      for (const c of this.coinsFx) {
        if (c.isGem) _drawGem(ctx, c.x, c.y, 7.2);
        else _drawCoin(ctx, c.x, c.y, 6.8);
      }

      // Floating numbers & callouts
      for (const fl of this.floats) {
        const k = 1 - fl.life / fl.max;
        const pop = fl.crit ? (k < 0.16 ? 0.65 + (k / 0.16) * 0.72 : 1.37 - Math.min(0.37, (k - 0.16) * 1.1)) : 1;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.scale(pop, pop);
        ctx.globalAlpha = Math.max(0, Math.min(1, fl.life * 2.4));
        _outlined(ctx, fl.t, 0, 0, fl.size, fl.col, fl.crit ? 4.2 : 3.2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },

    drawOverlay(ctx) {
      if (!ctx) return;
      const W = _W();
      const H = _H();
      const ink = _INK();

      // 1) Celebratory Confetti
      for (const c of this.confetti) {
        const a = Math.max(0, Math.min(1, (c.t / c.max) * 1.8));
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.scale(1, Math.cos(c.rot * 2.2) * 0.65 + 0.35);
        ctx.globalAlpha = a;
        ctx.fillStyle = c.col;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.lineWidth = 1.0;
        ctx.strokeStyle = ink;
        ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 2) Dramatic Storybook Ribbon Banners (Boss warning, Mythic pull, Fever, Wave Clear)
      const isPaused = !!(g.SummonState && g.SummonState.RT && g.SummonState.RT.paused);
      if (!isPaused && this.banners.length > 0) {
        const b = this.banners[this.banners.length - 1];
        const age = b.max - b.t;
        const enter = Math.min(1, age / 0.18);
        const exit = Math.min(1, b.t / 0.25);
        const ease = 1 - Math.pow(1 - enter, 3);
        const alpha = Math.min(1, enter * 2, exit);
        const slideX = (1 - ease) * -W * 0.45 + (1 - exit) * W * 0.12;
        const bw = 304;
        const bh = b.sub ? 60 : 44;
        const bx = (W - bw) / 2 + slideX;
        const by = H * 0.23 - bh / 2;

        ctx.save();
        ctx.globalAlpha = alpha;
        _rrect(ctx, bx, by + 5, bw, bh, 14);
        ctx.fillStyle = 'rgba(36,24,16,0.55)';
        ctx.fill();
        _rrect(ctx, bx, by, bw, bh, 14);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        _rrect(ctx, bx + 10, by + 4, bw - 20, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
        ctx.fillStyle = '#FFE078';
        for (const rx of [bx + 12, bx + bw - 12]) {
          ctx.beginPath(); ctx.arc(rx, by + bh / 2, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 1.4; ctx.strokeStyle = ink; ctx.stroke();
        }
        if (b.sub) {
          _outlined(ctx, b.title, bx + bw / 2, by + 23, 21, '#FFFFFF', 4.2);
          _outlined(ctx, b.sub, bx + bw / 2, by + 45, 12.5, '#FFF5D6', 3);
        } else {
          _outlined(ctx, b.title, bx + bw / 2, by + bh / 2 + 1, 21, '#FFFFFF', 4.2);
        }
        ctx.restore();
      }

      // 3) Crisp Toast Notification
      if (this._toast) {
        const ts = this._toast;
        const alpha = Math.min(1, ts.t * 2.2, (ts.max - ts.t) * 6 + 0.25);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 12.5px ${_FONT()}`;
        const tw = Math.min(W - 44, Math.max(150, ctx.measureText(ts.txt).width + 32));
        const tx = (W - tw) / 2;
        const ty = H * 0.14;
        _rrect(ctx, tx, ty + 3, tw, 32, 16);
        ctx.fillStyle = 'rgba(20,12,8,0.45)';
        ctx.fill();
        _rrect(ctx, tx, ty, tw, 32, 16);
        ctx.fillStyle = '#472B17';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = ink;
        ctx.stroke();

        ctx.fillStyle = ts.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ts.txt, W / 2, ty + 16.5);
        ctx.restore();
      }
    }
  };

  g.SummonFX = FX;
})(typeof globalThis !== 'undefined' ? globalThis : window);
