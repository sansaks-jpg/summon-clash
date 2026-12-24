(function (root) {
  'use strict';

  // Handcrafted Storybook-Fantasy Canvas 2D UI Kit for Summon Clash.
  // Matches assets/ thick-ink (#241810) illustrated art.
  // Zero DOM dependencies (pure Canvas 2D, TikTok Mini Game safe).

  const DEFAULT_INK = '#241810';
  const DEFAULT_FONT = '"Trebuchet MS", "Segoe UI", system-ui, -apple-system, sans-serif';

  const BTN_STYLES = {
    gold:      { top: '#FFD452', base: '#F5B222', bot: '#C47C08', hi: 'rgba(255,250,214,0.72)', fg: '#FFFDF5' },
    amber:     { top: '#FFBF47', base: '#E88E1A', bot: '#A85606', hi: 'rgba(255,244,200,0.65)', fg: '#FFFDF5' },
    blue:      { top: '#66C2FF', base: '#3B9BE8', bot: '#1D5FA8', hi: 'rgba(220,245,255,0.68)', fg: '#FFFDF5' },
    cyan:      { top: '#78E2FF', base: '#2EB8E6', bot: '#146B94', hi: 'rgba(225,252,255,0.72)', fg: '#FFFDF5' },
    green:     { top: '#6FE084', base: '#43B85A', bot: '#257A36', hi: 'rgba(220,255,226,0.66)', fg: '#FFFDF5' },
    red:       { top: '#FF7066', base: '#DC443A', bot: '#8F201A', hi: 'rgba(255,224,218,0.62)', fg: '#FFFDF5' },
    purple:    { top: '#BC84FF', base: '#9654E8', bot: '#5E2BA3', hi: 'rgba(242,226,255,0.65)', fg: '#FFFDF5' },
    wood:      { top: '#8A5B36', base: '#6B4426', bot: '#472B17', hi: 'rgba(255,226,184,0.34)', fg: '#FFF5DC' },
    parchment: { top: '#FBF3DE', base: '#F0DFB6', bot: '#C7A972', hi: 'rgba(255,252,240,0.75)', fg: '#3B2514' },
    gray:      { top: '#A8A095', base: '#877F74', bot: '#5A534B', hi: 'rgba(240,236,228,0.38)', fg: '#EFE9DE' }
  };

  function getInk() {
    const st = root.SummonState;
    if (st && st.PAL && st.PAL.ink) return st.PAL.ink;
    return DEFAULT_INK;
  }

  function getFont() {
    const st = root.SummonState;
    return (st && st.FONT) ? st.FONT : DEFAULT_FONT;
  }

  function getTime() {
    const st = root.SummonState;
    return (st && st.RT && typeof st.RT.T === 'number') ? st.RT.T : 0;
  }

  // Deterministic pseudo-random helper for wood grain & paper speckle
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // ===================== Core Primitives =====================

  function rpath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function box(ctx, x, y, w, h, r, fill, lw, stroke) {
    const lineW = (lw === undefined) ? 2.4 : lw;
    ctx.beginPath();
    rpath(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function circ(ctx, x, y, r, fill, lw, stroke) {
    const lineW = (lw === undefined) ? 2.2 : lw;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function poly(ctx, pts, fill, lw, stroke) {
    if (!pts || pts.length < 4) return;
    const lineW = (lw === undefined) ? 2.2 : lw;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) {
      ctx.lineTo(pts[i], pts[i + 1]);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lineW > 0) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = lineW;
      ctx.strokeStyle = stroke || getInk();
      ctx.stroke();
    }
  }

  function txt(ctx, text, x, y, size, color, align, shadow, weight) {
    const sz = size || 14;
    const wt = weight || 800;
    ctx.font = wt + ' ' + sz + 'px ' + getFont();
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    const str = String(text === undefined || text === null ? '' : text);
    if (shadow) {
      ctx.fillStyle = typeof shadow === 'string' ? shadow : 'rgba(36,24,16,0.52)';
      ctx.fillText(str, x, y + Math.max(1.2, sz * 0.1));
    }
    ctx.fillStyle = color || '#FFF8E8';
    ctx.fillText(str, x, y);
  }

  function txtW(ctx, text, size, weight) {
    ctx.font = (weight || 800) + ' ' + (size || 14) + 'px ' + getFont();
    return ctx.measureText(String(text === undefined || text === null ? '' : text)).width;
  }

  function outlined(ctx, text, x, y, size, color, lw, stroke, align) {
    const sz = size || 16;
    const lineW = (lw === undefined) ? 4 : lw;
    const str = String(text === undefined || text === null ? '' : text);
    ctx.font = '900 ' + sz + 'px ' + getFont();
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = lineW;
    ctx.strokeStyle = stroke || getInk();
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color || '#FFFDF5';
    ctx.fillText(str, x, y);
  }

  // ===================== Tactile Storybook Surfaces =====================

  function drawRivet(ctx, cx, cy, r) {
    circ(ctx, cx, cy + 0.6, r + 0.4, 'rgba(20,12,6,0.45)', 0);
    circ(ctx, cx, cy, r, '#D8A23E', 1.3, getInk());
    circ(ctx, cx - r * 0.28, cy - r * 0.28, r * 0.36, '#FFE394', 0);
  }

  function drawWoodPanel(ctx, x, y, w, h, r, opts) {
    const o = opts || {};
    const rad = (r === undefined) ? 12 : r;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 3 : o.lw;
    const darkBase = o.dark ? '#472B17' : '#57361D';
    const topCol = o.dark ? '#5E3B20' : '#7C5130';
    const botCol = o.dark ? '#382010' : '#472B17';

    ctx.save();
    // Optional grounded drop shadow
    if (o.shadow !== false) {
      box(ctx, x, y + (o.shadowY || 4), w, h, rad, 'rgba(22,13,7,0.42)', 0);
    }

    // Outer thick-inked wood body
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, o.fill || (o.dark ? '#4C2E18' : '#6B4426'));
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fill();

    // Clipped subtle wood grain & inner carved bevels
    ctx.save();
    ctx.clip();

    // Plank seam lines if tall enough
    if (o.planks !== false && h >= 54) {
      const plankCount = Math.max(2, Math.min(6, Math.round(h / 46)));
      ctx.strokeStyle = 'rgba(30,17,8,0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 1; i < plankCount; i++) {
        const py = y + (h * i) / plankCount;
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,170,0.1)';
        ctx.beginPath();
        ctx.moveTo(x, py + 1.4);
        ctx.lineTo(x + w, py + 1.4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30,17,8,0.28)';
      }
    }

    // Horizontal organic grain lines
    const grainLines = Math.max(3, Math.min(18, Math.floor(h / 9)));
    for (let i = 0; i < grainLines; i++) {
      const gy = y + 5 + (h - 10) * (i / Math.max(1, grainLines - 1));
      const amp = 1.2 + hash(i + x * 0.1) * 1.8;
      const phase = hash(i * 3.1 + y * 0.05) * Math.PI * 2;
      ctx.strokeStyle = (i % 2 === 0) ? 'rgba(32,18,8,0.18)' : 'rgba(255,214,158,0.09)';
      ctx.lineWidth = 1 + (hash(i + 7) * 0.9);
      ctx.beginPath();
      ctx.moveTo(x - 2, gy);
      for (let gx = x; gx <= x + w + 24; gx += 28) {
        const wave = Math.sin(gx * 0.045 + phase) * amp;
        ctx.lineTo(gx, gy + wave);
      }
      ctx.stroke();
    }

    // Warm top bevel highlight
    ctx.strokeStyle = 'rgba(255,224,174,0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    rpath(ctx, x + 2.5, y + 2.5, w - 5, h - 5, Math.max(0, rad - 2));
    ctx.stroke();

    // Inner bottom recessed shadow
    ctx.fillStyle = 'rgba(26,14,6,0.32)';
    ctx.fillRect(x, y + h - 6, w, 6);

    // Optional inner recessed well
    if (o.inset) {
      const pad = typeof o.inset === 'number' ? o.inset : 7;
      box(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.max(3, rad - 4), darkBase, 1.8, 'rgba(28,16,8,0.65)');
    }
    ctx.restore();

    // Thick ink border
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Brass rivets in corners
    if (o.rivets !== false && w >= 48 && h >= 32) {
      const off = Math.max(8, Math.min(13, rad * 0.8 + 4));
      const rr = o.rivetR || (Math.min(w, h) < 56 ? 2.6 : 3.2);
      drawRivet(ctx, x + off, y + off, rr);
      drawRivet(ctx, x + w - off, y + off, rr);
      drawRivet(ctx, x + off, y + h - off, rr);
      drawRivet(ctx, x + w - off, y + h - off, rr);
    }

    ctx.restore();
  }

  function drawParchmentCard(ctx, x, y, w, h, r, opts) {
    const o = opts || {};
    const rad = (r === undefined) ? 12 : r;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.8 : o.lw;
    const topCol = o.light || '#F6E9C9';
    const botCol = o.base || '#E9D3A3';

    ctx.save();
    if (o.shadow !== false) {
      box(ctx, x, y + (o.shadowY || 3.5), w, h, rad, 'rgba(36,24,16,0.32)', 0);
    }

    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, topCol);
    g.addColorStop(0.65, '#F0DEB4');
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Subtle warm paper speckles & aged fiber dashes
    const dots = Math.min(28, Math.floor((w * h) / 1400));
    for (let i = 0; i < dots; i++) {
      const dx = x + hash(i * 1.7 + x * 0.03) * w;
      const dy = y + hash(i * 2.9 + y * 0.03) * h;
      const dr = 0.8 + hash(i * 5.3) * 1.6;
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,250,235,0.45)' : 'rgba(138,104,58,0.12)';
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional accent tint band (e.g. rarity or synergy top wash)
    if (o.tint) {
      ctx.fillStyle = o.tint;
      ctx.fillRect(x, y, w, o.tintH || 8);
    }

    // Soft inner edge vignette for genuine paper thickness
    ctx.strokeStyle = 'rgba(128,88,40,0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    rpath(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(0, rad - 1));
    ctx.stroke();

    // Crisp inner cream highlight
    ctx.strokeStyle = 'rgba(255,251,240,0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    rpath(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(0, rad - 2));
    ctx.stroke();

    // Optional corner decorative notches / stitched frame
    if (o.notches !== false && w >= 46 && h >= 46) {
      const n = 7;
      ctx.strokeStyle = 'rgba(120,82,38,0.38)';
      ctx.lineWidth = 1.4;
      const c = o.notchInset || 6;
      // Top-left
      ctx.beginPath(); ctx.moveTo(x + c, y + c + n); ctx.lineTo(x + c, y + c); ctx.lineTo(x + c + n, y + c); ctx.stroke();
      // Top-right
      ctx.beginPath(); ctx.moveTo(x + w - c - n, y + c); ctx.lineTo(x + w - c, y + c); ctx.lineTo(x + w - c, y + c + n); ctx.stroke();
      // Bottom-left
      ctx.beginPath(); ctx.moveTo(x + c, y + h - c - n); ctx.lineTo(x + c, y + h - c); ctx.lineTo(x + c + n, y + h - c); ctx.stroke();
      // Bottom-right
      ctx.beginPath(); ctx.moveTo(x + w - c - n, y + h - c); ctx.lineTo(x + w - c, y + h - c); ctx.lineTo(x + w - c, y + h - c - n); ctx.stroke();
    }

    // Optional diagonal mythic sheen
    if (o.sheen) {
      const T = getTime();
      const sx = x + ((T * 85) % (w + 90)) - 45;
      ctx.save();
      ctx.translate(sx, y + h / 2);
      ctx.rotate(0.32);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-14, -h, 24, h * 2);
      ctx.restore();
    }

    ctx.restore();

    // Thick ink outline
    ctx.beginPath();
    rpath(ctx, x, y, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Optional colored inner rim (e.g. rarity frame)
    if (o.accent) {
      ctx.beginPath();
      rpath(ctx, x + 2.2, y + 2.2, w - 4.4, h - 4.4, Math.max(0, rad - 2));
      ctx.lineWidth = o.accentW || 2.2;
      ctx.strokeStyle = o.accent;
      ctx.stroke();
    }

    ctx.restore();
  }

  function resolveBtnStyle(opts) {
    if (opts.disabled || opts.off) {
      if (opts.mutedStyle) {
        if (typeof opts.mutedStyle === 'string' && BTN_STYLES[opts.mutedStyle]) return BTN_STYLES[opts.mutedStyle];
        if (typeof opts.mutedStyle === 'object' && opts.mutedStyle.base) return opts.mutedStyle;
      }
      return BTN_STYLES.gray;
    }
    const key = opts.style || opts.palette || opts.color || 'gold';
    if (typeof key === 'string' && BTN_STYLES[key]) return BTN_STYLES[key];
    if (typeof key === 'object' && key.base) return key;
    if (Array.isArray(key) && key.length >= 3) {
      return { top: key[2], base: key[0], bot: key[1], hi: 'rgba(255,255,255,0.45)', fg: '#FFFDF5' };
    }
    return { top: opts.top || '#FFD452', base: key || '#F5B222', bot: opts.bot || '#A86806', hi: 'rgba(255,250,220,0.62)', fg: opts.fg || '#FFFDF5' };
  }

  function drawTactileBtn(ctx, x, y, w, h, opts) {
    const o = opts || {};
    const st = resolveBtnStyle(o);
    const rad = (o.r === undefined) ? Math.min(13, h * 0.3) : o.r;
    const lip = (o.lip === undefined) ? 4.5 : o.lip;
    const pressed = !!o.pressed;
    const pressY = pressed ? Math.max(2, lip - 1.5) : 0;
    const T = getTime();
    const scale = (o.pulse && !o.disabled) ? 1 + Math.sin(T * 5.2) * 0.032 : 1;
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.6 : o.lw;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + w / 2), -(y + h / 2));

    // Optional soft warm outer glow (NOT neon glassmorphism)
    if (o.glow && !o.disabled) {
      const gCol = typeof o.glow === 'string' ? o.glow : 'rgba(245,178,34,0.42)';
      const p = 0.72 + Math.sin(T * 6) * 0.28;
      ctx.save();
      ctx.globalAlpha = p;
      box(ctx, x - 3.5, y - 3.5, w + 7, h + lip + 7, rad + 3, gCol, 0);
      ctx.restore();
    }

    // Bottom 3D lip
    if (lip > 0) {
      box(ctx, x, y + lip, w, h, rad, st.bot, lw, ink);
    }

    // Main push face
    const fy = y + pressY;
    ctx.beginPath();
    rpath(ctx, x, fy, w, h, rad);
    const fgGrad = ctx.createLinearGradient(x, fy, x, fy + h);
    fgGrad.addColorStop(0, st.top);
    fgGrad.addColorStop(0.52, st.base);
    fgGrad.addColorStop(1, st.base);
    ctx.fillStyle = fgGrad;
    ctx.fill();

    // Specular curved top highlight bar
    ctx.save();
    ctx.clip();
    box(ctx, x + 5, fy + 3, w - 10, Math.max(4, h * 0.16), Math.max(2, rad * 0.35), st.hi, 0);
    // Subtle dark bottom edge inside face
    ctx.fillStyle = 'rgba(36,24,16,0.16)';
    ctx.fillRect(x, fy + h - 4, w, 4);
    ctx.restore();

    // Thick ink stroke
    ctx.beginPath();
    rpath(ctx, x, fy, w, h, rad);
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Optional label + icon + sub text
    const fgCol = o.fg || st.fg || '#FFFDF5';
    const hasSub = o.sub !== undefined && o.sub !== null && o.sub !== '';
    const hasLabel = o.label !== undefined && o.label !== null && o.label !== '';
    const hasIcon = !!o.icon;
    const labelSize = o.size || Math.max(11, Math.min(18, Math.round(h * 0.34)));
    const iconSize = o.iconSize || Math.max(14, Math.min(24, Math.round(h * 0.42)));
    const contentY = fy + h / 2 + (hasSub ? -Math.max(5.5, h * 0.12) : 0);

    if (hasIcon && hasLabel) {
      const gap = o.iconGap || 6;
      const lwPx = txtW(ctx, o.label, labelSize, o.weight || 900);
      const total = iconSize + gap + lwPx;
      const startX = x + (w - total) / 2;
      drawIcon(ctx, o.icon, startX + iconSize / 2, contentY, iconSize, o.iconColor);
      if (o.outlined !== false && st !== BTN_STYLES.parchment) {
        outlined(ctx, o.label, startX + iconSize + gap + lwPx / 2, contentY + 0.5, labelSize, fgCol, 3.2, ink);
      } else {
        txt(ctx, o.label, startX + iconSize + gap, contentY + 0.5, labelSize, fgCol, 'left', st !== BTN_STYLES.parchment, o.weight || 900);
      }
    } else if (hasIcon) {
      drawIcon(ctx, o.icon, x + w / 2, contentY, iconSize, o.iconColor);
    } else if (hasLabel) {
      if (o.outlined !== false && st !== BTN_STYLES.parchment) {
        outlined(ctx, o.label, x + w / 2, contentY + 0.5, labelSize, fgCol, 3.2, ink);
      } else {
        txt(ctx, o.label, x + w / 2, contentY + 0.5, labelSize, fgCol, 'center', st !== BTN_STYLES.parchment, o.weight || 900);
      }
    }

    if (hasSub) {
      const subSize = o.subSize || Math.max(9, Math.min(12, Math.round(h * 0.21)));
      const subY = fy + h - Math.max(9, subSize * 0.92);
      const isGoldLight = !o.disabled && !o.off && (st === BTN_STYLES.gold || o.style === 'gold');
      const isLightFace = st === BTN_STYLES.parchment || isGoldLight;
      const subCol = o.subColor || (st === BTN_STYLES.parchment ? '#5E3D1E' : (isGoldLight ? '#3A2108' : 'rgba(255,252,240,0.95)'));
      if (o.subIcon) {
        const sw = txtW(ctx, o.sub, subSize, 800);
        const si = subSize + 3;
        const sx = x + (w - (si + 4 + sw)) / 2;
        drawIcon(ctx, o.subIcon, sx + si / 2, subY, si, o.subIconColor);
        txt(ctx, o.sub, sx + si + 4, subY + 0.4, subSize, subCol, 'left', !isLightFace, 800);
      } else {
        txt(ctx, o.sub, x + w / 2, subY + 0.4, subSize, subCol, 'center', !isLightFace, 800);
      }
    }

    ctx.restore();

    if (typeof o.cb === 'function' && !o.disabled) {
      registerBtn(x, y, w, h + lip, o.cb, o.id);
    }
  }

  function drawRibbon(ctx, cx, y, w, h, label, bg, fg) {
    const ink = getInk();
    const fill = bg || '#DC443A';
    const textCol = fg || '#FFFDF5';
    const tailW = Math.max(12, h * 0.48);
    const tailDrop = Math.max(4, h * 0.16);
    const half = w / 2;

    ctx.save();
    // Left notched swallow-tail
    poly(ctx, [
      cx - half + 4, y + tailDrop,
      cx - half - tailW, y + tailDrop,
      cx - half - tailW + 8, y + tailDrop + h / 2,
      cx - half - tailW, y + tailDrop + h,
      cx - half + 4, y + tailDrop + h
    ], shadeHex(fill, -26), 2.3, ink);

    // Right notched swallow-tail
    poly(ctx, [
      cx + half - 4, y + tailDrop,
      cx + half + tailW, y + tailDrop,
      cx + half + tailW - 8, y + tailDrop + h / 2,
      cx + half + tailW, y + tailDrop + h,
      cx + half - 4, y + tailDrop + h
    ], shadeHex(fill, -26), 2.3, ink);

    // Main center banner drop shadow
    box(ctx, cx - half, y + 3, w, h, 6, 'rgba(36,24,16,0.34)', 0);

    // Main center banner face
    box(ctx, cx - half, y, w, h, 6, fill, 2.6, ink);
    // Subtle top sheen
    box(ctx, cx - half + 5, y + 3, w - 10, Math.max(3.5, h * 0.18), 2, 'rgba(255,255,255,0.28)', 0);

    // Corner gold pins
    circ(ctx, cx - half + 7, y + h / 2, 2.2, '#FFE078', 1.1, ink);
    circ(ctx, cx + half - 7, y + h / 2, 2.2, '#FFE078', 1.1, ink);

    if (label) {
      outlined(ctx, label, cx, y + h / 2 + 0.5, Math.max(11, Math.min(18, Math.round(h * 0.46))), textCol, 3.4, ink);
    }
    ctx.restore();
  }

  function shadeHex(hex, amt) {
    if (typeof hex !== 'string' || hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return '#6B201A';
    }
    let h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const num = parseInt(h, 16);
    const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (num & 255) + amt));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  function drawProgressBar(ctx, x, y, w, h, ratio, fill, bg, opts) {
    const o = opts || {};
    const ink = o.stroke || getInk();
    const lw = (o.lw === undefined) ? 2.2 : o.lw;
    const rad = (o.r === undefined) ? Math.min(h / 2, 9) : o.r;
    const r = Math.max(0, Math.min(1, isNaN(ratio) ? 0 : ratio));

    ctx.save();
    // Recessed track
    box(ctx, x, y, w, h, rad, bg || '#362214', lw, ink);

    // Fill
    if (r > 0.005) {
      const innerPad = Math.min(2, lw * 0.7);
      const fw = Math.max(h * 0.45, (w - innerPad * 2) * r);
      const clampedW = Math.min(w - innerPad * 2, fw);
      ctx.save();
      ctx.beginPath();
      rpath(ctx, x + innerPad, y + innerPad, w - innerPad * 2, h - innerPad * 2, Math.max(0, rad - 1.5));
      ctx.clip();

      ctx.fillStyle = fill || '#3B9BE8';
      ctx.fillRect(x + innerPad, y + innerPad, clampedW, h - innerPad * 2);

      // Gloss highlight strip
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x + innerPad + 1, y + innerPad + 1, Math.max(0, clampedW - 2), Math.max(2, (h - innerPad * 2) * 0.34));

      // Subtle darker bottom lip inside bar
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + innerPad, y + h - innerPad - Math.max(2, h * 0.16), clampedW, Math.max(2, h * 0.16));

      ctx.restore();
    }

    // Optional tick marks (e.g. mana cost thresholds or boss 66%/33% notches)
    if (Array.isArray(o.ticks)) {
      ctx.strokeStyle = o.tickColor || 'rgba(36,24,16,0.72)';
      ctx.lineWidth = o.tickW || 1.8;
      for (let i = 0; i < o.ticks.length; i++) {
        const t = o.ticks[i];
        if (t <= 0 || t >= 1) continue;
        const tx = x + w * t;
        ctx.beginPath();
        ctx.moveTo(tx, y + 1);
        ctx.lineTo(tx, y + h - 1);
        ctx.stroke();
      }
    } else if (o.segments && o.segments > 1) {
      ctx.strokeStyle = o.tickColor || 'rgba(36,24,16,0.58)';
      ctx.lineWidth = o.tickW || 1.5;
      for (let i = 1; i < o.segments; i++) {
        const tx = x + (w * i) / o.segments;
        ctx.beginPath();
        ctx.moveTo(tx, y + 1.5);
        ctx.lineTo(tx, y + h - 1.5);
        ctx.stroke();
      }
    }

    // Crisp outer border pass on top of ticks
    if (lw > 0) {
      ctx.beginPath();
      rpath(ctx, x, y, w, h, rad);
      ctx.lineWidth = lw;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }

    if (o.label) {
      outlined(ctx, o.label, x + w / 2, y + h / 2 + 0.5, o.labelSize || Math.max(9.5, Math.min(13, h * 0.68)), o.labelColor || '#FFFDF5', 2.8, ink);
    }

    ctx.restore();
  }

  // ===================== Crisp Vector Icon Bank (27 icons) =====================

  function drawStarShape(ctx, cx, cy, outerR, innerR, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / pts;
      const rad = (i % 2 === 0) ? outerR : innerR;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  const ICON_PNG_MAP = {
    soundOn: 'icon_sound_on',
    soundOff: 'icon_sound_off',
    starEmpty: 'icon_star_empty',
    mana: 'icon_elixir',
    arrowL: 'icon_arrow_l',
    arrowR: 'icon_arrow_r'
  };

  function resolveIconPngKey(name) {
    if (!name) return '';
    if (ICON_PNG_MAP[name]) return ICON_PNG_MAP[name];
    return 'icon_' + name;
  }

  function drawIcon(ctx, name, x, y, s, color) {
    const size = s || 18;
    const st = root.SummonState;
    const imgs = (st && st.RT && st.RT.IMG) ? st.RT.IMG : null;
    if (imgs) {
      const pngKey = resolveIconPngKey(name);
      const png = imgs[pngKey] || imgs['icon_' + name];
      if (png && png.width && png.height) {
        const drawSize = size * 1.12;
        const scImg = Math.min(drawSize / png.width, drawSize / png.height);
        const dw = png.width * scImg;
        const dh = png.height * scImg;
        ctx.save();
        ctx.drawImage(png, x - dw / 2, y - dh / 2, dw, dh);
        ctx.restore();
        return;
      }
    }

    const sc = size / 20;
    const ink = getInk();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (name) {
      case 'coin':
        circ(ctx, 0, 0, 8.8, color || '#FFBE26', 2, ink);
        circ(ctx, 0, 0, 5.8, '#FFE27D', 0);
        poly(ctx, [-3.6, 2.4, -4, -1.8, -1.6, 0, 0, -3.1, 1.6, 0, 4, -1.8, 3.6, 2.4], '#A86800', 0);
        break;

      case 'gem':
        poly(ctx, [-5, -7.5, 5, -7.5, 9, -2, 0, 9, -9, -2], color || '#E052B8', 2, ink);
        poly(ctx, [-3.5, -5.5, 3.5, -5.5, 5.8, -2, 0, 5.8, -5.8, -2], 'rgba(255,220,255,0.45)', 0);
        poly(ctx, [-2, -5.5, 2, -5.5, 0, -1], '#FFFFFF', 0);
        break;

      case 'mana':
        poly(ctx, [0, -9.2, 6.8, -1.2, 0, 9.2, -6.8, -1.2], color || '#2EB8FF', 2, ink);
        poly(ctx, [0, -5.6, 3.3, -1.2, 0, 4.4, -3.3, -1.2], '#B0E8FF', 0);
        break;

      case 'sword':
        ctx.strokeStyle = ink; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.stroke();
        ctx.strokeStyle = color || '#E6ECF2'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(7, -7); ctx.stroke();
        // Guard
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(1, 6); ctx.stroke();
        ctx.strokeStyle = '#F5B222'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(1, 6); ctx.stroke();
        // Pommel
        circ(ctx, -7, 7, 2.1, '#F5B222', 1.3, ink);
        break;

      case 'shield':
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, -5.5);
        ctx.lineTo(7.2, 1.5);
        ctx.quadraticCurveTo(5.2, 6.8, 0, 9.2);
        ctx.quadraticCurveTo(-5.2, 6.8, -7.2, 1.5);
        ctx.lineTo(-8, -5.5);
        ctx.closePath();
        ctx.fillStyle = color || '#3B9BE8';
        ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
        // Inner emblem line
        ctx.beginPath();
        ctx.moveTo(0, -5.5); ctx.lineTo(0, 6);
        ctx.strokeStyle = 'rgba(255,250,220,0.65)'; ctx.lineWidth = 2; ctx.stroke();
        break;

      case 'crown':
        poly(ctx, [-8.5, 5.5, -9.5, -4, -4, 0.5, 0, -7, 4, 0.5, 9.5, -4, 8.5, 5.5], color || '#FFBE26', 2, ink);
        circ(ctx, 0, 2.2, 1.5, '#DC443A', 1, ink);
        circ(ctx, -5, 2.5, 1.2, '#3B9BE8', 0.9, ink);
        circ(ctx, 5, 2.5, 1.2, '#3B9BE8', 0.9, ink);
        break;

      case 'star':
        drawStarShape(ctx, 0, 0.3, 9, 4.2, 5);
        ctx.fillStyle = color || '#FFD447';
        ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
        drawStarShape(ctx, -0.8, -0.8, 4.2, 2, 5);
        ctx.fillStyle = 'rgba(255,255,235,0.6)';
        ctx.fill();
        break;

      case 'starEmpty':
        drawStarShape(ctx, 0, 0.3, 9, 4.2, 5);
        ctx.fillStyle = color || '#5A432E';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        break;

      case 'clover':
        circ(ctx, -4, -3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 4, -3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, -4, 3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 4, 3.5, 4.4, color || '#43B85A', 1.8, ink);
        circ(ctx, 0, 0, 2.3, '#A8F5B6', 0);
        break;

      case 'gear': {
        ctx.beginPath();
        const teeth = 8;
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i * Math.PI) / teeth;
          const r = (i % 2 === 0) ? 9 : 6.4;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = color || '#E2D4B8';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        circ(ctx, 0, 0, 3.2, '#6B4426', 1.7, ink);
        break;
      }

      case 'soundOn':
        poly(ctx, [-8.5, -3.5, -4, -3.5, 1, -8, 1, 8, -4, 3.5, -8.5, 3.5], color || '#FFF4D8', 1.9, ink);
        ctx.strokeStyle = color || '#FFE078'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(1.5, 0, 4.2, -0.8, 0.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(1.5, 0, 7.2, -0.85, 0.85); ctx.stroke();
        break;

      case 'soundOff':
        poly(ctx, [-8.5, -3.5, -4, -3.5, 1, -8, 1, 8, -4, 3.5, -8.5, 3.5], color || '#C7BBAE', 1.9, ink);
        ctx.strokeStyle = '#DC443A'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(4, -3.5); ctx.lineTo(9, 3.5); ctx.moveTo(9, -3.5); ctx.lineTo(4, 3.5); ctx.stroke();
        break;

      case 'play':
        poly(ctx, [-5.5, -8, 8.5, 0, -5.5, 8], color || '#FFFDF5', 2, ink);
        break;

      case 'pause':
        box(ctx, -6.5, -7.5, 4.6, 15, 1.5, color || '#FFFDF5', 1.8, ink);
        box(ctx, 1.9, -7.5, 4.6, 15, 1.5, color || '#FFFDF5', 1.8, ink);
        break;

      case 'video':
        box(ctx, -9, -5.8, 12.6, 11.6, 2.2, color || '#FFFDF5', 1.8, ink);
        poly(ctx, [3.8, -2.5, 9.5, -5.5, 9.5, 5.5, 3.8, 2.5], color || '#FFFDF5', 1.8, ink);
        poly(ctx, [-4.5, -3, -4.5, 3, 1.2, 0], '#2694E8', 0);
        break;

      case 'castle':
        box(ctx, -7.5, -4.2, 15, 12.2, 1.8, color || '#D6C8B0', 1.9, ink);
        box(ctx, -8.5, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, -2.4, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, 3.7, -8.2, 4.8, 4.8, 1, '#EAE0CB', 1.6, ink);
        box(ctx, -2.8, 1.2, 5.6, 6.8, 2, '#5C3C24', 1.5, ink);
        break;

      case 'book':
        box(ctx, -8.2, -7.2, 16.4, 14.4, 2, color || '#F6E9C9', 2, ink);
        box(ctx, -8.2, -7.2, 3.6, 14.4, 1, '#8F201A', 1.6, ink);
        ctx.strokeStyle = '#6B4426'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(5.5, -3); ctx.moveTo(-2, 0.5); ctx.lineTo(5.5, 0.5); ctx.moveTo(-2, 4); ctx.lineTo(3.5, 4); ctx.stroke();
        break;

      case 'share':
        ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, -5.8); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, 5.8); ctx.stroke();
        ctx.strokeStyle = color || '#FFFDF5'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, -5.8); ctx.moveTo(-5.5, 0); ctx.lineTo(5.2, 5.8); ctx.stroke();
        circ(ctx, -5.5, 0, 2.8, color || '#FFFDF5', 1.6, ink);
        circ(ctx, 5.2, -5.8, 2.8, color || '#FFFDF5', 1.6, ink);
        circ(ctx, 5.2, 5.8, 2.8, color || '#FFFDF5', 1.6, ink);
        break;

      case 'bolt':
        poly(ctx, [2.2, -9.2, -5.2, 1.4, -0.4, 1.4, -2.2, 9.2, 5.2, -1.4, 0.4, -1.4], color || '#FFE066', 1.9, ink);
        break;

      case 'fire':
        ctx.beginPath();
        ctx.moveTo(0, -9.2);
        ctx.bezierCurveTo(6.8, -3.6, 8.8, 2.5, 5.2, 7);
        ctx.quadraticCurveTo(0, 10, -5.2, 7);
        ctx.bezierCurveTo(-8.8, 2.5, -6.8, -2.5, -2.5, -5.5);
        ctx.quadraticCurveTo(-2.5, -2.2, -0.2, -2);
        ctx.quadraticCurveTo(-0.5, -6.2, 0, -9.2);
        ctx.closePath();
        ctx.fillStyle = color || '#F26419';
        ctx.fill();
        ctx.lineWidth = 1.9; ctx.strokeStyle = ink; ctx.stroke();
        poly(ctx, [0, -1.8, 3.2, 3.5, 0, 6.8, -3.2, 3.5], '#FFE066', 0);
        break;

      case 'ice': {
        ctx.strokeStyle = ink; ctx.lineWidth = 4.4;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -8, Math.sin(a) * -8);
          ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.stroke();
        }
        ctx.strokeStyle = color || '#7CE8FF'; ctx.lineWidth = 2.1;
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -8, Math.sin(a) * -8);
          ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.stroke();
        }
        circ(ctx, 0, 0, 2.4, '#FFFFFF', 1.2, ink);
        break;
      }

      case 'arrowL':
        poly(ctx, [-6.5, 0, 4.5, -7.8, 4.5, 7.8], color || '#FFF4D8', 2, ink);
        break;

      case 'arrowR':
        poly(ctx, [6.5, 0, -4.5, -7.8, -4.5, 7.8], color || '#FFF4D8', 2, ink);
        break;

      case 'lock':
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.arc(0, -3.2, 4.4, Math.PI, 0); ctx.stroke();
        ctx.strokeStyle = '#E0D6C5'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -3.2, 4.4, Math.PI, 0); ctx.stroke();
        box(ctx, -6.5, -2.5, 13, 10.5, 2.2, color || '#D9A74A', 1.9, ink);
        circ(ctx, 0, 2.2, 1.8, ink, 0);
        break;

      case 'check':
        ctx.strokeStyle = ink; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(-7, 0.5); ctx.lineTo(-2, 5.8); ctx.lineTo(7.5, -5.5); ctx.stroke();
        ctx.strokeStyle = color || '#6FE084'; ctx.lineWidth = 3.1;
        ctx.beginPath(); ctx.moveTo(-7, 0.5); ctx.lineTo(-2, 5.8); ctx.lineTo(7.5, -5.5); ctx.stroke();
        break;

      case 'gift':
        box(ctx, -7.8, -1.8, 15.6, 9.8, 1.8, color || '#DC443A', 1.9, ink);
        box(ctx, -8.8, -5.2, 17.6, 4.2, 1.4, shadeHex(color || '#DC443A', 22), 1.9, ink);
        ctx.fillStyle = '#FFE066';
        ctx.fillRect(-1.8, -5, 3.6, 12.8);
        circ(ctx, -3, -6.8, 2.2, '#FFE066', 1.4, ink);
        circ(ctx, 3, -6.8, 2.2, '#FFE066', 1.4, ink);
        break;

      case 'music': {
        // Crisp beamed eighth-notes icon in warm storybook style
        const noteCol = color || '#FFE078';
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-2.5, 4.2); ctx.lineTo(-2.5, -6.5);
        ctx.lineTo(6.2, -8.2); ctx.lineTo(6.2, 2.6);
        ctx.stroke();
        ctx.strokeStyle = noteCol; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-2.5, 4.2); ctx.lineTo(-2.5, -6.5);
        ctx.lineTo(6.2, -8.2); ctx.lineTo(6.2, 2.6);
        ctx.stroke();
        // Thick beam bar
        ctx.strokeStyle = ink; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(-2.5, -6.5); ctx.lineTo(6.2, -8.2); ctx.stroke();
        ctx.strokeStyle = noteCol; ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.moveTo(-2.5, -6.5); ctx.lineTo(6.2, -8.2); ctx.stroke();
        // Note heads
        ctx.save();
        ctx.translate(-5.2, 4.6); ctx.rotate(-0.35);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = noteCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(3.5, 3.0); ctx.rotate(-0.35);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = noteCol; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore();
        break;
      }

      case 'tiktok':
        // Crisp stylized musical note emblem in storybook ink frame
        circ(ctx, -2.8, 4.8, 3.8, color || '#FFFDF5', 1.9, ink);
        ctx.strokeStyle = ink; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(0.8, 4.8); ctx.lineTo(0.8, -7.5); ctx.quadraticCurveTo(2.5, -4, 7.2, -3.5); ctx.stroke();
        ctx.strokeStyle = '#38D9D6'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-0.2, 4.4); ctx.lineTo(-0.2, -7.8); ctx.stroke();
        ctx.strokeStyle = '#FF3B6B'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(1.8, 4.8); ctx.lineTo(1.8, -7.2); ctx.quadraticCurveTo(3.5, -4.2, 7.4, -3.6); ctx.stroke();
        ctx.strokeStyle = '#FFFDF5'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(0.8, 4.8); ctx.lineTo(0.8, -7.5); ctx.quadraticCurveTo(2.5, -4, 7.2, -3.5); ctx.stroke();
        break;

      case 'elixir': {
        const dropCol = color || '#D26BFF';
        const gEl = ctx.createLinearGradient(0, -9.2, 0, 9.2);
        gEl.addColorStop(0, shadeHex(dropCol, 34));
        gEl.addColorStop(0.55, dropCol);
        gEl.addColorStop(1, shadeHex(dropCol, -28));
        ctx.beginPath();
        ctx.moveTo(0, -9.2);
        ctx.bezierCurveTo(3.2, -4.8, 7.6, -0.6, 7.4, 3.2);
        ctx.quadraticCurveTo(7.2, 8.8, 0, 9.1);
        ctx.quadraticCurveTo(-7.2, 8.8, -7.4, 3.2);
        ctx.bezierCurveTo(-7.6, -0.6, -3.2, -4.8, 0, -9.2);
        ctx.closePath();
        ctx.fillStyle = gEl;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Faceted inner shine
        poly(ctx, [-2.2, -1.8, -3.8, 2.2, -1.2, 4.4, -0.5, 1.2], 'rgba(255,245,255,0.68)', 0);
        circ(ctx, 2.6, 3.5, 1.4, 'rgba(255,255,255,0.42)', 0);
        break;
      }

      case 'swap': {
        const swCol = color || '#FFE078';
        // Top arrow pointing right
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(-7.5, -3.8); ctx.lineTo(4.2, -3.8); ctx.stroke();
        ctx.strokeStyle = swCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-7.5, -3.8); ctx.lineTo(4.2, -3.8); ctx.stroke();
        poly(ctx, [2.8, -7.8, 8.6, -3.8, 2.8, 0.2], swCol, 1.6, ink);
        // Bottom arrow pointing left
        ctx.strokeStyle = ink; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(7.5, 3.8); ctx.lineTo(-4.2, 3.8); ctx.stroke();
        ctx.strokeStyle = swCol; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(7.5, 3.8); ctx.lineTo(-4.2, 3.8); ctx.stroke();
        poly(ctx, [-2.8, -0.2, -8.6, 3.8, -2.8, 7.8], swCol, 1.6, ink);
        break;
      }

      case 'skull': {
        const skCol = color || '#F2E7D2';
        ctx.beginPath();
        ctx.arc(0, -1.8, 7.4, Math.PI * 0.82, Math.PI * 0.18, false);
        ctx.lineTo(4.8, 5.2);
        ctx.lineTo(4.2, 8.2);
        ctx.lineTo(-4.2, 8.2);
        ctx.lineTo(-4.8, 5.2);
        ctx.closePath();
        ctx.fillStyle = skCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Eye sockets
        circ(ctx, -3.1, -1.2, 2.1, ink, 0);
        circ(ctx, 3.1, -1.2, 2.1, ink, 0);
        // Nose triangle
        poly(ctx, [0, 1.2, 1.3, 3.6, -1.3, 3.6], ink, 0);
        // Tooth dividers
        ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-1.6, 5.8); ctx.lineTo(-1.6, 8.1);
        ctx.moveTo(1.6, 5.8); ctx.lineTo(1.6, 8.1);
        ctx.stroke();
        break;
      }

      case 'heart': {
        const htCol = color || '#E8484E';
        ctx.beginPath();
        ctx.moveTo(0, 8.4);
        ctx.bezierCurveTo(-9.6, 2.4, -9.8, -6.2, -4.4, -7.8);
        ctx.bezierCurveTo(-1.8, -8.5, 0, -6.2, 0, -4.5);
        ctx.bezierCurveTo(0, -6.2, 1.8, -8.5, 4.4, -7.8);
        ctx.bezierCurveTo(9.8, -6.2, 9.6, 2.4, 0, 8.4);
        ctx.closePath();
        ctx.fillStyle = htCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();
        // Highlight lobe
        ctx.save();
        ctx.translate(-3.4, -3.5); ctx.rotate(-0.55);
        ctx.beginPath(); ctx.ellipse(0, 0, 2.3, 1.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,235,235,0.68)'; ctx.fill();
        ctx.restore();
        break;
      }

      default:
        circ(ctx, 0, 0, 6.5, color || '#F5B222', 2, ink);
        break;
    }

    ctx.restore();
  }

  // ===================== Sprite Renderer (Shadow + Aura + Flash + Auto-Flip) =====================

  function drawSprite(ctx, img, x, y, h, flip, alpha, opts) {
    const o = opts || {};
    const targetH = h || 48;
    const star = o.star || 1;
    const T = getTime();
    const useFlip = (o.nativeDir && o.facing) ? (o.nativeDir !== o.facing) : !!flip;

    if (!img || !img.width || !img.height) {
      ctx.save();
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      circ(ctx, x, y - targetH * 0.5, targetH * 0.34, '#D9C8A6', 2, getInk());
      ctx.restore();
      return;
    }

    const isSheet = !!(o.sheetCols && o.sheetRows && o.sheetCols > 0 && o.sheetRows > 0);
    let sx0 = 0;
    let sy0 = 0;
    let sw = img.width;
    let sh = img.height;
    if (isSheet) {
      const fw = img.width / o.sheetCols;
      const fh = img.height / o.sheetRows;
      const totalFrames = o.sheetCols * o.sheetRows;
      const frameIdx = Math.max(0, Math.floor(o.frameIdx || 0)) % totalFrames;
      const col = frameIdx % o.sheetCols;
      const row = Math.floor(frameIdx / o.sheetCols);
      sx0 = col * fw;
      sy0 = row * fh;
      sw = fw;
      sh = fh;
    }

    const drawScaleH = isSheet ? (o.sheetScale || 1.12) : 1;
    const dh = targetH * drawScaleH;
    const dw = dh * (sw / sh);

    const hurtF = (o.hurtFlash && o.hurtFlash > 0) ? Math.min(1, Number(o.hurtFlash)) : 0;
    const recoilDir = o.facing === 'right' ? -1 : (o.facing === 'left' ? 1 : (useFlip ? 1 : -1));
    const recoilX = hurtF > 0 ? recoilDir * hurtF * 4.5 : 0;

    ctx.save();
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Grounded elliptical shadow
    if (o.shadow !== false) {
      ctx.save();
      ctx.fillStyle = o.shadowColor || 'rgba(36,24,16,0.34)';
      ctx.beginPath();
      ctx.ellipse(x + recoilX * 0.4, y + (o.shadowOffsetY || 0), dw * 0.36 * (o.shadowScale || 1), Math.max(4, dh * 0.11), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Golden evolution aura for 2★ / 3★ units (or custom auraColor)
    if (star >= 2 || o.auraColor) {
      const auraCol = o.auraColor || (star >= 3 ? '#FFB81C' : '#FFE066');
      const pulse = 0.85 + Math.sin(T * (star >= 3 ? 7.5 : 5)) * 0.15;
      const rx = dw * (star >= 3 ? 0.58 : 0.48) * pulse;
      const ry = dh * (star >= 3 ? 0.2 : 0.16) * pulse;

      ctx.save();
      ctx.translate(x + recoilX * 0.5, y);
      // Soft radial glow behind body
      const rg = ctx.createRadialGradient(0, -dh * 0.46, dh * 0.08, 0, -dh * 0.46, dh * (star >= 3 ? 0.72 : 0.56));
      rg.addColorStop(0, star >= 3 ? 'rgba(255,214,70,0.52)' : 'rgba(255,228,112,0.36)');
      rg.addColorStop(1, 'rgba(255,214,70,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -dh * 0.46, dh * (star >= 3 ? 0.72 : 0.56), 0, Math.PI * 2);
      ctx.fill();

      // Ground halo ring
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = star >= 3 ? 2.6 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 1, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (star >= 3) {
        ctx.strokeStyle = 'rgba(255,250,210,0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 1, rx * 1.18, ry * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw the sprite
    ctx.save();
    ctx.translate(x + recoilX, y);
    if (o.tilt) ctx.rotate(o.tilt);
    ctx.scale((o.sx || 1) * (useFlip ? -1 : 1), o.sy || 1);
    ctx.drawImage(img, sx0, sy0, sw, sh, -dw / 2, -dh, dw, dh);

    // Hit/hurt flash highlight (pure Canvas 2D, no DOM canvas allocation, no box artifacts)
    const flashAmt = Math.max(
      o.hitFlash ? (typeof o.hitFlash === 'number' ? Math.min(1, o.hitFlash) : 0.72) : 0,
      hurtF
    );
    if (flashAmt > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= flashAmt * (hurtF > 0 ? 0.85 : 0.75);
      ctx.drawImage(img, sx0, sy0, sw, sh, -dw / 2, -dh, dw, dh);
      ctx.restore();
    }
    ctx.restore();

    ctx.restore();
  }

  // ===================== Clash Royale Hand & Deck Card =====================

  const RARITY_THEMES = {
    common:    { frameTop: '#EADCC2', frameBase: '#C8B088', frameBot: '#8D734C', bgTop: '#FBF3E0', bgBot: '#E8D5B0', glow: '#FFE078' },
    rare:      { frameTop: '#FCD47A', frameBase: '#E5A128', frameBot: '#995E08', bgTop: '#FFF6DC', bgBot: '#F2DDA8', glow: '#FFD452' },
    epic:      { frameTop: '#D3A2FF', frameBase: '#9850E0', frameBot: '#56218E', bgTop: '#F7EEFF', bgBot: '#E3CCF7', glow: '#D98CFF' },
    legendary: { frameTop: '#FFF2A6', frameBase: '#F5B222', frameBot: '#A86204', bgTop: '#FFF9DF', bgBot: '#F5DC8E', glow: '#FFE45E' },
    mythic:    { frameTop: '#FFF2A6', frameBase: '#F5B222', frameBot: '#A86204', bgTop: '#FFF9DF', bgBot: '#F5DC8E', glow: '#FFE45E' }
  };
  const RARITY_BY_IDX = ['common', 'rare', 'epic', 'legendary'];

  function drawClashCard(ctx, x, y, w, h, opts) {
    const o = opts || {};
    const ink = getInk();
    const T = getTime();
    const st = root.SummonState;
    const imgs = (st && st.RT && st.RT.IMG) ? st.RT.IMG : null;
    const cost = (o.cost !== undefined && o.cost !== null) ? Number(o.cost) : 0;
    const elixir = (typeof o.elixir === 'number') ? o.elixir : (o.ready === false ? 0 : cost);
    const isReady = (o.ready !== undefined) ? !!o.ready : (elixir >= cost);
    const chargeFrac = cost > 0 ? Math.max(0, Math.min(1, elixir / cost)) : 1;
    const rawRarity = (typeof o.rarity === 'number') ? RARITY_BY_IDX[o.rarity] : o.rarity;
    const rarityKey = (rawRarity && RARITY_THEMES[rawRarity]) ? rawRarity : 'common';
    const th = RARITY_THEMES[rarityKey];
    const compact = !!o.compact;
    const r = Math.max(6, Math.min(12, Math.min(w, h) * 0.14));

    // Ready lift & cycle slide-in pop scale (opts.animT in 0..1)
    const liftY = (isReady && !compact) ? (o.selected ? -5 : -2.5) : 0;
    let popScale = 1;
    let slideY = 0;
    if (typeof o.animT === 'number' && o.animT < 1) {
      const t = Math.max(0, Math.min(1, o.animT));
      // Smooth overshoot pop-in
      const easeOut = 1 - Math.pow(1 - t, 3);
      const overshoot = Math.sin(t * Math.PI) * 0.14;
      popScale = 0.72 + 0.28 * easeOut + overshoot;
      slideY = (1 - easeOut) * 18;
    }

    const cx = x + w / 2;
    const cy = y + h / 2 + liftY + slideY;

    ctx.save();
    ctx.translate(cx, cy);
    if (popScale !== 1) ctx.scale(popScale, popScale);
    const lx = -w / 2;
    const ly = -h / 2;

    // Ground drop shadow
    ctx.save();
    ctx.fillStyle = isReady ? 'rgba(36,24,16,0.44)' : 'rgba(36,24,16,0.28)';
    ctx.beginPath();
    rpath(ctx, lx + 1, ly + (isReady ? 5 : 3), w, h, r);
    ctx.fill();
    ctx.restore();

    // Ready gold rim glow (pulsing softly)
    if ((isReady || o.selected) && !compact) {
      const pulse = 0.65 + Math.sin(T * 5.2) * 0.35;
      ctx.save();
      ctx.strokeStyle = o.selected ? '#FFF099' : (o.isFever || o.doubleElixir ? '#FFD452' : th.glow);
      ctx.globalAlpha = o.selected ? 0.92 : (0.45 + pulse * 0.38);
      ctx.lineWidth = o.selected ? 5.5 : 4.2;
      ctx.beginPath();
      rpath(ctx, lx - 1.5, ly - 1.5, w + 3, h + 3, r + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    // Outer rarity/wood bevel frame
    const fg = ctx.createLinearGradient(0, ly, 0, ly + h);
    fg.addColorStop(0, th.frameTop);
    fg.addColorStop(0.5, th.frameBase);
    fg.addColorStop(1, th.frameBot);
    box(ctx, lx, ly, w, h, r, fg, 2.5, ink);

    // Inner parchment art plate
    const pad = compact ? 3.5 : 4.5;
    const ix = lx + pad;
    const iy = ly + pad;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    const ir = Math.max(4, r - 3);
    const bg = ctx.createLinearGradient(0, iy, 0, iy + ih);
    bg.addColorStop(0, th.bgTop);
    bg.addColorStop(1, th.bgBot);
    box(ctx, ix, iy, iw, ih, ir, bg, 1.5, 'rgba(36,24,16,0.55)');

    // Clip inside inner plate for portrait & charge sweep
    ctx.save();
    ctx.beginPath();
    rpath(ctx, ix, iy, iw, ih, ir);
    ctx.clip();

    // Unit sprite centered cleanly
    const img = o.img || (imgs && o.key ? imgs[o.key] : null);
    const spriteAreaH = compact ? ih * 0.78 : ih * 0.70;
    const spriteCenterY = compact ? (iy + ih * 0.86) : (iy + ih * 0.72);
    const spriteAlpha = isReady ? 1 : 0.62;
    drawSprite(ctx, img, 0, spriteCenterY, spriteAreaH, false, spriteAlpha, {
      key: o.key,
      nativeDir: o.nativeDir || 'right',
      facing: o.facing || 'right',
      star: o.star || 1,
      shadow: !compact,
      shadowScale: 0.78
    });

    // Optional short name strip above badge (non-compact)
    if (o.name && !compact && h >= 88) {
      const stripH = 15;
      const stripY = iy + ih - 24;
      ctx.fillStyle = 'rgba(36,24,16,0.58)';
      ctx.fillRect(ix, stripY, iw, stripH);
      outlined(ctx, o.name, 0, stripY + stripH / 2 + 0.5, Math.min(9.5, w * 0.14), '#FFF8E6', 2.2, ink, 'center');
    }

    // Dark vertical charge-fill sweep when Elixir < cost
    if (!isReady && !compact) {
      const chargedH = ih * chargeFrac;
      const unchargedH = ih - chargedH;
      // Dark overlay over the uncharged top portion
      ctx.fillStyle = 'rgba(24,16,12,0.52)';
      ctx.fillRect(ix, iy, iw, unchargedH);
      // Soft glowing meniscus line at the fill frontier
      if (chargeFrac > 0.03 && chargeFrac < 0.99) {
        const lineY = iy + unchargedH;
        ctx.fillStyle = (o.isFever || o.doubleElixir) ? 'rgba(255,216,84,0.85)' : 'rgba(218,120,255,0.85)';
        ctx.fillRect(ix, lineY - 1.5, iw, 2.6);
      }
    }

    // Subtle top glossy rim highlight
    ctx.fillStyle = isReady ? 'rgba(255,255,245,0.34)' : 'rgba(255,255,245,0.14)';
    ctx.fillRect(ix, iy, iw, Math.max(4, ih * 0.12));
    ctx.restore();

    // Level tag (top-left pill)
    if (o.level !== undefined && o.level !== null && !compact) {
      const lvText = 'Lv.' + o.level;
      const lw = Math.max(26, txtW(ctx, lvText, 8.5, 800) + 8);
      box(ctx, lx + 3, ly + 3, lw, 14, 5, '#3B2514', 1.4, ink);
      txt(ctx, lvText, lx + 3 + lw / 2, ly + 10.5, 8.2, '#FFE078', 'center', false, 800);
    }

    // Star pips (top-right) if star >= 2
    if (o.star && o.star >= 2 && !compact) {
      const scCount = Math.min(3, o.star);
      for (let i = 0; i < scCount; i++) {
        drawIcon(ctx, 'star', lx + w - 9 - i * 9, ly + 10, 10, '#FFD447');
      }
    }

    // Bottom-center glowing Elixir crystal badge with cost number
    if (cost > 0 || o.showCost) {
      const badgeSize = compact ? 18 : 26;
      const bx = 0;
      const by = ly + h - (compact ? 4 : 6);
      const isGold = !!(o.isFever || o.doubleElixir);
      const elixirCol = isGold ? '#FFC826' : (isReady ? '#D26BFF' : '#8A679E');

      if (isReady && !compact) {
        ctx.save();
        const rg = ctx.createRadialGradient(bx, by, 2, bx, by, badgeSize * 0.92);
        rg.addColorStop(0, isGold ? 'rgba(255,212,82,0.65)' : 'rgba(218,108,255,0.68)');
        rg.addColorStop(1, 'rgba(218,108,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, badgeSize * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawIcon(ctx, 'elixir', bx, by, badgeSize, elixirCol);
      outlined(
        ctx,
        String(cost),
        bx,
        by + 1.5,
        compact ? 9.5 : 13,
        isReady ? '#FFFFFF' : '#E0D6E6',
        compact ? 2.6 : 3.4,
        ink,
        'center'
      );
    }

    // Optional pulsing FTUE "TAP!" cue (seated cleanly inside top-center below Elixir bar & Lv pill)
    if (o.ftueTap && !compact) {
      const bob = Math.sin(T * 8.5) * 1.8;
      const py = ly + 25 + bob;
      box(ctx, -21, py - 8, 42, 16, 8, '#FFD452', 1.8, ink);
      outlined(ctx, 'TAP!', 0, py + 0.5, 9.5, '#FFFDF5', 2.6, ink, 'center');
      // Small downward pointer triangle
      poly(ctx, [-4, py + 7.5, 4, py + 7.5, 0, py + 12.5], '#FFD452', 1.5, ink);
    }

    ctx.restore();

    // Register clickable hit region if callback provided
    if (typeof o.cb === 'function') {
      registerBtn(x, y + liftY, w, h, o.cb, o.id || '');
    }
  }

  // ===================== Button Hit-Region Registry =====================

  function registerBtn(x, y, w, h, fn, id) {
    const st = root.SummonState;
    if (!st || !st.RT) return;
    if (!Array.isArray(st.RT.btns)) st.RT.btns = [];
    if (typeof fn !== 'function') return;
    st.RT.btns.push({ x: x, y: y, w: w, h: h, cb: fn, fn: fn, id: id || '' });
  }

  // ===================== Public API =====================

  const SummonGFX = {
    BTN_STYLES: BTN_STYLES,
    rpath: rpath,
    box: box,
    circ: circ,
    poly: poly,
    txt: txt,
    txtW: txtW,
    outlined: outlined,
    drawWoodPanel: drawWoodPanel,
    drawParchmentCard: drawParchmentCard,
    drawTactileBtn: drawTactileBtn,
    drawRibbon: drawRibbon,
    drawProgressBar: drawProgressBar,
    drawIcon: drawIcon,
    drawSprite: drawSprite,
    drawClashCard: drawClashCard,
    registerBtn: registerBtn
  };

  root.SummonGFX = SummonGFX;
})(typeof globalThis !== 'undefined' ? globalThis : this);
