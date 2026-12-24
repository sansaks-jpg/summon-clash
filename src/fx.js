/* =========================================================================
   SUMMON CLASH — Juice, Particles, Banners & HitStop FX Manager
   Pure Canvas 2D + JS (Zero DOM dependencies)
   Global: SummonFX
   ========================================================================= */
(function (root) {
  'use strict';

  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const MAX_FX = 160;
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
    ctx.fillStyle = color || '#fff';
    ctx.fillText(text, x, y);
  }

  function _drawCoin(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B222'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();

    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE078'; ctx.fill();

    // Small star/shine glint
    ctx.fillStyle = '#A86800';
    ctx.fillRect(x - r * 0.14, y - r * 0.36, r * 0.28, r * 0.72);
  }

  function _drawGem(ctx, x, y, r) {
    const ink = _INK();
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.1);
    ctx.lineTo(x + r * 0.85, y - r * 0.15);
    ctx.lineTo(x, y + r * 1.05);
    ctx.lineTo(x - r * 0.85, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#38C8FF'; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.65);
    ctx.lineTo(x + r * 0.38, y - r * 0.15);
    ctx.lineTo(x, y + r * 0.45);
    ctx.lineTo(x - r * 0.38, y - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#C9F2FF'; ctx.fill();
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

    burst(x, y, color, count, speed) {
      const n = Math.max(1, Math.min(36, count || 8));
      const sp = speed || 95;
      const col = color || '#FFE078';
      for (let i = 0; i < n; i++) {
        if (this.fx.length >= MAX_FX) this.fx.shift();
        const a = Math.random() * Math.PI * 2;
        const s = 22 + Math.random() * sp;
        const dur = 0.34 + Math.random() * 0.24;
        this.fx.push({
          type: 'p',
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 30,
          g: 230,
          t: dur,
          max: dur,
          col,
          r: 2.4 + Math.random() * 2.6
        });
      }
    },

    ring(x, y, color, rMax, lw) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'ring',
        x, y,
        r: 6,
        maxR: rMax || 42,
        lw: lw || 3.4,
        t: 0.32,
        max: 0.32,
        col: color || '#FFE078'
      });
    },

    slash(x, y, dir, color) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'slash',
        x, y,
        dir: dir === -1 ? -1 : 1,
        r: 24,
        t: 0.2,
        max: 0.2,
        col: color || '#FFF4CC'
      });
    },

    pillar(x, y, color, label) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      this.fx.push({
        type: 'pillar',
        x, y,
        col: color || '#F5B222',
        label: label || '',
        t: 0.85,
        max: 0.85
      });
    },

    lightning(x, y) {
      if (this.fx.length >= MAX_FX) this.fx.shift();
      const segs = [];
      const topY = 30;
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const jx = (i === 0 || i === steps) ? 0 : (Math.random() - 0.5) * 30;
        segs.push({ x: x + jx, y: topY + (y - topY) * k });
      }
      this.fx.push({
        type: 'bolt',
        x, y,
        segs,
        t: 0.28,
        max: 0.28
      });
      this.ring(x, y, '#FFE078', 36, 3);
      this.burst(x, y, '#FFE078', 8, 120);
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
      // Keep max 2 queued banners so screen never stacks clutter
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

      // Shake decays continuously even during hitStop for snappy feel
      if (this.shakeAmount > 0) {
        this.shakeAmount = Math.max(0, this.shakeAmount - d * 28);
      }

      if (this._toast) {
        this._toast.t -= d;
        if (this._toast.t <= 0) this._toast = null;
      }

      for (const b of this.banners) {
        b.t -= d;
      }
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

      // HitStop pauses world-space particles/coins/combat feel briefly
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - d);
        return true; // frozen
      }

      for (const f of this.fx) {
        f.t -= d;
        if (f.type === 'p') {
          f.x += f.vx * d;
          f.y += f.vy * d;
          f.vy += f.g * d;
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

      for (const f of this.fx) {
        if (f.type === 'p') {
          const a = Math.max(0, Math.min(1, (f.t / f.max) * 1.4));
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * (0.5 + 0.5 * a), 0, Math.PI * 2);
          ctx.fillStyle = f.col;
          ctx.fill();
        } else if (f.type === 'ring') {
          const k = 1 - f.t / f.max;
          ctx.globalAlpha = Math.max(0, 1 - k);
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + (f.maxR - f.r) * k, 0, Math.PI * 2);
          ctx.lineWidth = Math.max(1, f.lw * (1 - k * 0.45));
          ctx.strokeStyle = f.col;
          ctx.stroke();
        } else if (f.type === 'slash') {
          const k = 1 - f.t / f.max;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(f.dir, 1);
          ctx.globalAlpha = Math.max(0, 1 - k);
          ctx.lineCap = 'round';
          // Outer ink edge for crisp storybook feel
          ctx.strokeStyle = _INK();
          ctx.lineWidth = 8.5 * (1 - k * 0.45);
          ctx.beginPath();
          ctx.arc(-6, 0, f.r + k * 4, -1.15 + k * 0.45, 0.95 + k * 0.25);
          ctx.stroke();
          // Bright inner crescent
          ctx.strokeStyle = f.col;
          ctx.lineWidth = 4.6 * (1 - k * 0.45);
          ctx.beginPath();
          ctx.arc(-6, 0, f.r + k * 4, -1.15 + k * 0.45, 0.95 + k * 0.25);
          ctx.stroke();
          ctx.restore();
        } else if (f.type === 'pillar') {
          const a = Math.max(0, f.t / f.max);
          const halfW = 28 * (0.4 + 0.6 * a);
          const topY = 40;
          const beamH = Math.max(20, f.y - topY);
          // Outer glow beam
          ctx.globalAlpha = a * 0.46;
          ctx.fillStyle = f.col;
          ctx.fillRect(f.x - halfW, topY, halfW * 2, beamH);
          // Bright inner core
          ctx.globalAlpha = a * 0.62;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(f.x - halfW * 0.35, topY, halfW * 0.7, beamH);
          // Ground ring base
          ctx.globalAlpha = a * 0.85;
          ctx.strokeStyle = f.col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, 30 * (1.2 - a * 0.3), 10 * (1.2 - a * 0.3), 0, 0, Math.PI * 2);
          ctx.stroke();

          if (f.label) {
            ctx.globalAlpha = Math.min(1, a * 1.8);
            _outlined(ctx, f.label, f.x, f.y - 74 - (1 - a) * 26, 15, f.col, 4);
          }
        } else if (f.type === 'bolt') {
          const a = Math.max(0, f.t / f.max);
          ctx.globalAlpha = a;
          const segs = f.segs || [{ x: f.x, y: 30 }, { x: f.x, y: f.y }];
          // Outer gold glow
          ctx.beginPath();
          ctx.moveTo(segs[0].x, segs[0].y);
          for (let i = 1; i < segs.length; i++) ctx.lineTo(segs[i].x, segs[i].y);
          ctx.strokeStyle = '#FFE078';
          ctx.lineWidth = 6.5 * a + 1.5;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke();
          // Inner white core
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.4 * a + 0.6;
          ctx.stroke();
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
        ctx.lineWidth = 0.9;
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
        // Drop shadow lip
        _rrect(ctx, bx, by + 5, bw, bh, 14);
        ctx.fillStyle = 'rgba(36,24,16,0.55)';
        ctx.fill();
        // Main inked ribbon plate
        _rrect(ctx, bx, by, bw, bh, 14);
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Top highlight strip
        _rrect(ctx, bx + 10, by + 4, bw - 20, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();
        // Corner gold rivets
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
