/* =========================================================================
   SUMMON CLASH — Thin Orchestrator & Game Loop
   Exports: globalThis.SummonEngine = { startGame, requestAd }
   Debug:   globalThis._debug
   Zero DOM dependencies (pure Canvas 2D + TikTok Mini Game runtime safe)
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  const Plat   = () => g.SummonPlatform || {};
  const Data   = () => g.SummonData || {};
  const State  = () => g.SummonState || {};
  const Audio  = () => g.SummonAudio || {};
  const FX     = () => g.SummonFX || {};
  const GFX    = () => g.SummonGFX || {};
  const Combat = () => g.SummonCombat || {};
  const Menu   = () => g.SummonMenuScreen || {};
  const Battle = () => g.SummonBattleScreen || {};
  const Hub    = () => g.SummonHubScreen || {};

  const HOLD_CADENCE = 0.22;
  const AUTOSAVE_SEC = 15.0;
  const AD_SIM_DUR   = 1.2;

  let _started = false;
  let _lastTs = 0;
  let _saveTimer = 0;
  let _holdTimer = 0;
  let _loadingPct = 0;

  function rt() { return State().RT; }
  function W()  { return State().W || 405; }
  function H()  { return State().H || 740; }

  // ===================== Rewarded Ad Wrapper =====================
  function requestAd(label, onReward) {
    const P = Plat();
    const rewardCb = typeof onReward === 'function' ? onReward : function () {};
    const onCancel = (msg) => {
      if (FX().toast) FX().toast(msg || 'Iklan dibatalkan', '#DC443A');
    };
    const onSimulate = (ok) => {
      const r = rt();
      if (!r || r.adSim) return;
      r.adSim = { label: label || 'Iklan Hadiah', t: AD_SIM_DUR, dur: AD_SIM_DUR, onOk: ok };
    };
    if (typeof P.showRewardedAd === 'function') {
      P.showRewardedAd(rewardCb, onCancel, onSimulate);
    } else {
      onSimulate(rewardCb);
    }
  }

  // ===================== Loading Screen =====================
  function drawLoading(ctx, pct) {
    const w = W(), h = H(), G = GFX(), PAL = State().PAL || {};
    ctx.fillStyle = PAL.parch || '#F6E9C9';
    ctx.fillRect(0, 0, w, h);
    if (G.drawWoodPanel) {
      G.drawWoodPanel(ctx, 36, h * 0.36, w - 72, 168, 18, { rivets: true });
    }
    if (G.drawParchmentCard) {
      G.drawParchmentCard(ctx, 50, h * 0.36 + 14, w - 100, 140, 12);
    }
    if (G.outlined) {
      G.outlined(ctx, 'SUMMON CLASH', w / 2, h * 0.36 + 52, 26, '#F5B222', 5, '#241810', 'center');
    }
    if (G.drawProgressBar) {
      G.drawProgressBar(ctx, 74, h * 0.36 + 88, w - 148, 22, pct, '#3B9BE8', '#3A281A', { ticks: 4 });
    }
    if (G.txt) {
      G.txt(ctx, `Memuat arena... ${Math.round(pct * 100)}%`, w / 2, h * 0.36 + 128, 12, '#786048', 'center');
    }
  }

  // ===================== Overlays: Welcome & AdSim =====================
  function drawWelcomeModal(ctx) {
    const r = rt(), G = GFX(), w = W(), h = H();
    if (!r.welcome) return;
    ctx.fillStyle = 'rgba(24,16,8,0.72)';
    ctx.fillRect(0, 0, w, h);
    const mw = 310, mh = 224, mx = (w - mw) / 2, my = (h - mh) / 2;
    G.drawWoodPanel(ctx, mx, my, mw, mh, 18, { rivets: true });
    G.drawParchmentCard(ctx, mx + 12, my + 12, mw - 24, mh - 24, 12);
    G.drawRibbon(ctx, w / 2, my - 10, 220, 34, 'HADIAH KUNJUNGAN', '#F5B222', '#241810');
    G.txt(ctx, r.welcome.title || 'Selamat Datang Kembali!', w / 2, my + 58, 15, '#241810', 'center', false, '900');
    G.txt(ctx, `+${r.welcome.gold} Emas   +${r.welcome.gems} Permata`, w / 2, my + 98, 18, '#B87606', 'center', false, '900');
    G.drawTactileBtn(ctx, w / 2 - 80, my + 136, 160, 48, {
      style: 'green',
      label: 'KLAIM!',
      id: 'welcome_claim',
      cb: () => {
        const S = State().S;
        S.gold = (S.gold || 0) + (r.welcome.gold || 0);
        S.gems = (S.gems || 0) + (r.welcome.gems || 0);
        r.welcome = null;
        if (Audio().play) Audio().play('gem');
        if (FX().confettiBurst) FX().confettiBurst(w / 2, h / 2, 42);
        if (State().save) State().save();
      }
    });
  }

  function drawAdSimModal(ctx) {
    const r = rt(), G = GFX(), w = W(), h = H();
    if (!r.adSim) return;
    const sim = r.adSim;
    const ratio = 1 - Math.max(0, sim.t / (sim.dur || AD_SIM_DUR));
    ctx.fillStyle = 'rgba(24,16,8,0.82)';
    ctx.fillRect(0, 0, w, h);
    const mw = 300, mh = 186, mx = (w - mw) / 2, my = (h - mh) / 2;
    G.drawWoodPanel(ctx, mx, my, mw, mh, 16, { rivets: true });
    G.drawParchmentCard(ctx, mx + 10, my + 10, mw - 20, mh - 20, 10);
    G.txt(ctx, 'IKLAN HADIAH (SIMULASI)', w / 2, my + 44, 13, '#786048', 'center', false, '900');
    G.txt(ctx, sim.label || 'Memuat hadiah...', w / 2, my + 74, 16, '#241810', 'center', false, '900');
    G.drawProgressBar(ctx, mx + 30, my + 100, mw - 60, 20, ratio, '#43B85A', '#3A281A');
    G.drawTactileBtn(ctx, w / 2 - 70, my + 132, 140, 34, {
      style: 'gold',
      label: 'SELESAIKAN',
      fontSize: 12,
      id: 'adsim_skip',
      cb: () => {
        const ok = sim.onOk;
        r.adSim = null;
        if (typeof ok === 'function') ok();
      }
    });
  }

  function _unlockAudioAndBgm() {
    const A = Audio();
    if (typeof A.unlock === 'function') A.unlock();
    const s = State().S;
    if (!s || !s.settings || s.settings.bgm !== false) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        const r = rt();
        const sc = r && r.screen;
        if (!sc || sc === 'menu' || sc === 'castle' || sc === 'roster' || sc === 'codex' || sc === 'shop' || sc === 'perks') {
          g.SummonAudio.playBgm('menu');
        } else if (sc === 'battle' && r.B && r.B.state === 'battle') {
          const curWave = r.B.waves && r.B.waves[Math.max(0, r.B.waveIdx - 1)];
          const isBoss = !!(curWave && curWave.isBoss) || !!(r.B.bossRef && r.B.bossRef.hp > 0 && !r.B.bossRef.dead);
          g.SummonAudio.playBgm(isBoss ? 'boss' : 'battle');
        }
      } else if (typeof A.startBgm === 'function') {
        A.startBgm();
      }
    }
  }

  // ===================== Input Dispatch =====================
  function handleDown(pt) {
    _unlockAudioAndBgm();
    const r = rt();
    if (!pt || !r) return;
    if (r.adSim) {
      for (let i = r.btns.length - 1; i >= 0; i--) {
        const b = r.btns[i];
        if (b && b.id === 'adsim_skip' && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          (b.cb || b.fn)();
          return;
        }
      }
      return;
    }
    for (let i = r.btns.length - 1; i >= 0; i--) {
      const b = r.btns[i];
      if (!b || pt.x < b.x || pt.x > b.x + b.w || pt.y < b.y || pt.y > b.y + b.h) continue;
      if (b.id === 'summon_btn') {
        r.holdSummon = true;
        _holdTimer = HOLD_CADENCE;
      }
      const fn = b.cb || b.fn;
      if (typeof fn === 'function') fn();
      return;
    }
  }

  function handleMove(pt) {
    const r = rt();
    if (!r || !r.holdSummon || !pt) return;
    const sb = r.btns.find((b) => b && b.id === 'summon_btn');
    if (sb && (pt.x < sb.x || pt.x > sb.x + sb.w || pt.y < sb.y || pt.y > sb.y + sb.h)) {
      r.holdSummon = false;
    }
  }

  function handleUp() {
    const r = rt();
    if (r) r.holdSummon = false;
    _holdTimer = 0;
  }

  // ===================== Lifecycle =====================
  function bindLifecycle() {
    Plat().bindLifecycle(
      () => {
        const r = rt();
        r.hidden = true;
        r.holdSummon = false;
        if (Audio().setHidden) Audio().setHidden(true);
        if (State().save) State().save();
      },
      () => {
        const r = rt();
        r.hidden = false;
        if (Audio().setHidden) Audio().setHidden(false);
        if (typeof Plat().checkRevisitReward === 'function') {
          Plat().checkRevisitReward((sceneKey) => {
            const isDesk = sceneKey === 'ADD_TO_DESKTOP';
            r.welcome = {
              title: isDesk ? 'Bonus Pintasan Layar Utama!' : 'Bonus Kembali Bermain!',
              gold: isDesk ? 150 : 100,
              gems: isDesk ? 15 : 10
            };
          });
        }
      }
    );
  }

  // ===================== Main Loop =====================
  function renderFrame(ctx, view) {
    const r = rt(), w = W(), h = H();
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#241810';
    ctx.fillRect(0, 0, view.winW, view.winH);
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    r.btns = [];
    const sc = r.screen;
    if (r._prevScreen === 'battle' && sc !== 'battle') {
      const fx = FX();
      if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
    }
    r._prevScreen = sc;
    if (sc === 'menu' && Menu().draw) Menu().draw(ctx);
    else if (sc === 'battle' && Battle().draw) Battle().draw(ctx);
    else if (sc === 'castle' && Hub().drawCastle) Hub().drawCastle(ctx);
    else if (sc === 'roster' && Hub().drawRoster) Hub().drawRoster(ctx);
    else if (sc === 'codex' && Hub().drawCodex) Hub().drawCodex(ctx);
    else if ((sc === 'shop' || sc === 'perks') && Hub().drawShop) Hub().drawShop(ctx);
    else if (Menu().draw) Menu().draw(ctx);

    if (Menu().drawModals) Menu().drawModals(ctx);
    if (r.welcome) drawWelcomeModal(ctx);
    if (r.adSim) drawAdSimModal(ctx);
    if (FX().drawOverlay) FX().drawOverlay(ctx);
    ctx.restore();
  }

  function tick(ts) {
    const r = rt();
    const dt = _lastTs ? Math.min(0.05, Math.max(0, (ts - _lastTs) / 1000)) : 0.016;
    _lastTs = ts;
    r.T = (r.T || 0) + dt;

    if (r.adSim) {
      r.adSim.t -= dt;
      if (r.adSim.t <= 0) {
        const ok = r.adSim.onOk;
        r.adSim = null;
        if (typeof ok === 'function') ok();
      }
    }

    const frozen = FX().update ? FX().update(dt) : false;

    if (!r.hidden && !r.welcome && !r.paused && !r.adSim) {
      if (r.screen === 'menu' && Combat().updateMenuDiorama) {
        Combat().updateMenuDiorama(dt);
      } else if (r.screen === 'battle' && r.B) {
        if (r.B.state === 'draft') {
          r.B.draftT = (r.B.draftT || 0) + dt;
        } else if (r.B.state === 'battle') {
          if (r.holdSummon && Combat().doSummon) {
            _holdTimer -= dt;
            if (_holdTimer <= 0) {
              _holdTimer = HOLD_CADENCE;
              Combat().doSummon();
            }
          }
          if (!frozen && Combat().simBattle) {
            Combat().simBattle(dt * (r.B.speedOn ? 1.5 : 1));
          }
        }
      }
    }

    _saveTimer += dt;
    if (_saveTimer >= AUTOSAVE_SEC) {
      _saveTimer = 0;
      if (State().save) State().save();
    }

    renderFrame(r.ctx, r.view);
    if (Plat().reportTTIOnce) Plat().reportTTIOnce();

    const raf = g.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
    raf(tick);
  }

  // ===================== Asset Preload & Boot =====================
  function startGame() {
    if (_started) return;
    _started = true;

    const r = rt();
    const view = Plat().createScreenCanvas(W(), H());
    r.view = view;
    r.ctx = view.ctx;
    State().S = State().load();

    Plat().bindTouch(view, W(), H(), {
      onDown: handleDown,
      onMove: handleMove,
      onUp: handleUp,
      onGestureUnlock: _unlockAudioAndBgm
    });
    bindLifecycle();

    const assets = Data().ASSETS || {};
    const keys = Object.keys(assets);
    let loaded = 0;
    const drawLoad = () => {
      const c = r.ctx;
      c.save();
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      c.translate(view.ox, view.oy);
      c.scale(view.scale, view.scale);
      drawLoading(c, _loadingPct);
      c.restore();
    };
    drawLoad();

    Promise.all(
      keys.map((k) =>
        Plat().loadImage(k, assets[k])
          .then((img) => {
            r.IMG[k] = img || null;
          })
          .catch(() => {
            r.IMG[k] = null;
          })
          .then(() => {
            loaded++;
            _loadingPct = keys.length ? loaded / keys.length : 1;
            drawLoad();
          })
      )
    ).then(() => {
      if (Combat().initMenuDiorama) Combat().initMenuDiorama();
      r.screen = 'menu';
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
      else if (Audio().startBgm) Audio().startBgm();
      _lastTs = 0;
      const raf = g.requestAnimationFrame || ((fn) => setTimeout(() => fn(Date.now()), 16));
      raf(tick);
    });
  }

  // ===================== Debug Hook for Automated Verification =====================
  const debugApi = {
    getState() { return { S: State().S, RT: rt() }; },
    getBattle() { return rt() ? rt().B : null; },
    getHand() {
      const b = rt() ? rt().B : null;
      return b && Array.isArray(b.hand) ? b.hand.slice() : [];
    },
    getDeck() {
      const s = State().S;
      return s && Array.isArray(s.deck) ? s.deck.slice() : [];
    },
    playCard(slotIdx, targetY) {
      return Combat().playCard ? Combat().playCard(slotIdx, targetY) : false;
    },
    setElixir(n) {
      const b = rt() ? rt().B : null;
      if (!b) return null;
      const maxE = State().ELIXIR_MAX || 10;
      b.elixir = Math.max(0, Math.min(maxE, Number(n) || 0));
      return b.elixir;
    },
    getAudioStatus() {
      return Audio().getStatus ? Audio().getStatus() : {};
    },
    playBgm(track) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm(track);
    },
    startNextWave() {
      if (Combat().startNextWave) Combat().startNextWave();
    },
    toggleDeckUnit(id) {
      return State().toggleDeckUnit ? State().toggleDeckUnit(id) : null;
    },
    setScreen(sc) {
      const r = rt();
      const fx = FX();
      if (fx && Array.isArray(fx.banners)) fx.banners.length = 0;
      r.screen = sc;
      r.settingsOpen = false;
      r.dailyOpen = false;
      r.paused = false;
      if (sc === 'menu' || sc === 'castle' || sc === 'roster' || sc === 'codex' || sc === 'shop' || sc === 'perks') {
        if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('menu');
      }
    },
    startBattle(idx) { if (Combat().startBattle) Combat().startBattle(idx != null ? idx : (State().S.stage || 0)); },
    doSummon() { if (Combat().doSummon) Combat().doSummon(); },
    upgradeAltar() { if (Combat().upgradeAltar) Combat().upgradeAltar(); },
    fireUltimate() { if (rt().B) rt().B.ult = 100; if (Combat().fireUltimate) Combat().fireUltimate(); },
    openDraft() { if (Combat().openRoguelikeDraft) Combat().openRoguelikeDraft(); },
    forceWin() { if (Combat().finishBattle) Combat().finishBattle(true); },
    forceLose() { if (Combat().finishBattle) Combat().finishBattle(false); },
    openSettings(v) { rt().settingsOpen = v !== false; },
    openDaily(v) { rt().dailyOpen = v !== false; },
    triggerEvo() {
      const r = rt();
      if (!r.B || !Combat().spawnAlly || !Combat().checkAutoEvolution) return;
      const cat = (Data().ALLIES || []).find((a) => a.id === 'cat');
      if (cat) {
        Combat().spawnAlly(cat, 1, 1);
        Combat().spawnAlly(cat, 1, 1);
        Combat().spawnAlly(cat, 1, 1);
        Combat().checkAutoEvolution();
      }
    }
  };
  g._debug = debugApi;
  g.__SUMMON_DEBUG__ = debugApi;

  g.SummonEngine = { startGame, requestAd };
})(typeof globalThis !== 'undefined' ? globalThis : window);
