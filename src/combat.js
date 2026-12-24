/* =========================================================================
   SUMMON CLASH — Combat, FTUE, Synergy Draft & Diorama Engine
   Pure JS (zero DOM dependencies). Uses SummonData, SummonState,
   SummonAudio, SummonFX, and SummonPlatform.
   ========================================================================= */
(function (root) {
  'use strict';
  const g = typeof globalThis !== 'undefined' ? globalThis : root;

  // Lazy getters so load order / parallel edits never capture undefined refs
  const Plat  = () => g.SummonPlatform || {};
  const Data  = () => g.SummonData || {};
  const State = () => g.SummonState || {};
  const Audio = () => g.SummonAudio || {};
  const FX    = () => g.SummonFX || {};

  // Fixed spawn positions cleanly in front of castles (zero edge clipping)
  const PLAYER_SPAWN_X = 88;
  const ENEMY_SPAWN_X  = 300;

  const STAR_STAT_MULT = [1.0, 1.0, 1.8, 3.0];
  const STAR_SIZE_MULT = [1.0, 1.0, 1.22, 1.38];

  const PITY_MAX = 6;
  const ELIXIR_MAX = 10;
  const ELIXIR_START = 6.0;
  const CARD_ANIM_DUR = 0.22;
  const FEVER_DURATION = 6.0;
  const COMBO_WINDOW = 2.6;
  const COMBO_MAX = 20;
  const BOSS_TELEGRAPH_DUR = 0.8;
  const FTUE_AD_SUPPRESS_SEC = 15.0;

  let holdTimer = 0;

  // ===================== Safe Helpers =====================
  function rt() {
    const St = State();
    if (!St.RT) St.RT = { screen: 'menu', T: 0, paused: false, hidden: false, B: null, diorama: null, holdSummon: false };
    return St.RT;
  }

  function saveObj() {
    return State().S || {};
  }

  function persist() {
    const St = State();
    if (typeof St.save === 'function') St.save();
  }

  function laneY() {
    return typeof State().LANE_Y === 'number' ? State().LANE_Y : 358;
  }

  function screenW() {
    return typeof State().W === 'number' ? State().W : 405;
  }

  function pCastleX() {
    return typeof State().P_CASTLE_X === 'number' ? State().P_CASTLE_X : 58;
  }

  function eCastleX() {
    return typeof State().E_CASTLE_X === 'number' ? State().E_CASTLE_X : 347;
  }

  function manaRateBase() {
    const St = State();
    if (typeof St.manaRateBase === 'function') return St.manaRateBase();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.mana) || (S.up && S.up.mana) || 0;
    return 0.72 + lv * 0.15;
  }

  function elixirRateBase() {
    const St = State();
    if (typeof St.elixirRateBase === 'function') return St.elixirRateBase();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.mana) || (S.up && S.up.mana) || 0;
    return 0.85 + lv * 0.14;
  }

  function luckBonus() {
    const St = State();
    if (typeof St.luckBonus === 'function') return St.luckBonus();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.luck) || (S.up && S.up.luck) || 0;
    return lv * 3;
  }

  function globalPow() {
    const St = State();
    if (typeof St.globalPow === 'function') return St.globalPow();
    const S = saveObj();
    const lv = (S.upgrades && S.upgrades.atk) || (S.up && S.up.atk) || 0;
    return 1 + lv * 0.18;
  }

  function castleMaxHp() {
    const St = State();
    if (typeof St.castleMaxHp === 'function') return St.castleMaxHp();
    const S = saveObj();
    const hpLv = (S.upgrades && S.upgrades.hp) || (S.up && S.up.hp) || 0;
    return Math.round(130 + hpLv * 60 + (S.stage || 0) * 90);
  }

  function unitPow(def) {
    const St = State();
    if (typeof St.unitPow === 'function') return St.unitPow(def);
    const S = saveObj();
    const lv = (S.units && S.units[def.id]) || (S.unitLv && S.unitLv[def.id]) || 1;
    return Math.pow(1.16, lv - 1) * globalPow();
  }

  function sfx(name, opt) {
    const A = Audio();
    if (typeof A.play === 'function') A.play(name, opt);
  }

  function vib(type) {
    const P = Plat();
    if (typeof P.vibrateShort === 'function') {
      try { P.vibrateShort(type || 'medium'); } catch (_) { try { P.vibrateShort(); } catch (__) {} }
    }
  }

  function fxBurst(x, y, col, count, speed) {
    const F = FX();
    if (typeof F.burst === 'function') F.burst(x, y, col, count, speed);
  }

  function fxRing(x, y, col, rMax, lw) {
    const F = FX();
    if (typeof F.ring === 'function') F.ring(x, y, col, rMax, lw);
  }

  function fxFloat(x, y, text, col, size, isCrit) {
    const F = FX();
    if (typeof F.floatTxt === 'function') F.floatTxt(x, y, text, col, size, isCrit);
  }

  function fxSlash(x, y, dir, col) {
    const F = FX();
    if (typeof F.slash === 'function') F.slash(x, y, dir, col);
  }

  function fxPillar(x, y, col, label) {
    const F = FX();
    if (typeof F.pillar === 'function') F.pillar(x, y, col, label);
  }

  function fxLightning(x, y) {
    const F = FX();
    if (typeof F.lightning === 'function') F.lightning(x, y);
  }

  function fxShake(amount) {
    const F = FX();
    if (typeof F.shake === 'function') F.shake(amount);
  }

  function fxFreeze(sec) {
    const F = FX();
    if (typeof F.freeze === 'function') F.freeze(sec);
  }

  function fxToast(msg, col) {
    const F = FX();
    if (typeof F.toast === 'function') F.toast(msg, col);
    else rt().toast = { msg, col: col || '#ffe078', t: 1.6 };
  }

  function fxBanner(title, sub, col, dur) {
    const F = FX();
    if (typeof F.banner === 'function') F.banner(title, sub, col, dur);
    const B = rt().B;
    if (B) B.popBanner = { txt: title, sub: sub || '', col: col || '#ffe078', t: dur || 1.5 };
  }

  function fxCoinArc(x, y, tx, ty, isGem, val) {
    const F = FX();
    if (typeof F.spawnCoinArc === 'function') F.spawnCoinArc(x, y, tx, ty, isGem, val);
    const B = rt().B;
    if (B && Array.isArray(B.coinsFx)) {
      B.coinsFx.push({ x, y, sx: x, sy: y, tx, ty, t: 0, dur: 0.55, isGem: !!isGem, val: val || 0 });
    }
  }

  function fxConfetti(cx, cy, count) {
    const F = FX();
    if (typeof F.confettiBurst === 'function') F.confettiBurst(cx, cy, count);
  }

  function fxDeathPuff(x, y, isEnemy) {
    const F = FX();
    if (typeof F.deathPuff === 'function') F.deathPuff(x, y, isEnemy);
    else fxBurst(x, y, isEnemy ? '#c29cff' : '#87c9ff', 9, 85);
  }

  function recordStat(key, delta) {
    const S = saveObj();
    if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
    S.stats[key] = (S.stats[key] || 0) + delta;
  }

  function markSeen(bucket, id) {
    const S = saveObj();
    if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
    if (!S.stats[bucket]) S.stats[bucket] = {};
    S.stats[bucket][id] = (S.stats[bucket][id] || 0) + 1;
  }

  function getCardPool() {
    const D = Data();
    return D.DRAFT_CARDS || D.ROGUE_CARDS || [];
  }

  function getSynergyTable() {
    const D = Data();
    return D.SYNERGIES || {
      API:  { name: 'Sinergi API',  desc: '+20% ATK & efek bakar',   apply: (b) => { b.buff.atk += 0.20; b.buff.burn = (b.buff.burn || 0) + 1; } },
      ES:   { name: 'Sinergi ES',   desc: '+20% Slow & +15% Mana',   apply: (b) => { b.buff.slow = Math.min(0.65, b.buff.slow + 0.20); b.buff.mana += 0.15; } },
      HOKI: { name: 'Sinergi HOKI', desc: '+10% Luck & +20% Emas',   apply: (b) => { b.buff.luck += 10; b.buff.gold += 0.20; } },
      BAJA: { name: 'Sinergi BAJA', desc: '+25% HP & pulih kastil',  apply: (b) => { b.buff.hp += 0.25; b.pHp = Math.min(b.pMax, b.pHp + b.pMax * 0.15); } }
    };
  }

  // ===================== Public Helpers =====================
  function getSpawnPositions() {
    return {
      playerX: PLAYER_SPAWN_X,
      enemyX: ENEMY_SPAWN_X,
      laneY: laneY()
    };
  }

  function adsSuppressed() {
    const B = rt().B;
    if (!B) return false;
    return !!(B.isFtue && B.waveIdx === 1 && B.t < FTUE_AD_SUPPRESS_SEC);
  }

  function getActiveSynergies() {
    const B = rt().B;
    if (!B || !B.synergies) return [];
    return Object.keys(B.synergies).filter(k => B.synergies[k]);
  }

  // ===================== Odds & Summoning =====================
  function currentOdds(isPityBoost) {
    const D = Data();
    const B = rt().B;
    const tiers = D.ALTAR_TIERS || [{ lv: 1, cost: 8, odds: [68, 25, 6, 1] }];
    const lv = B ? B.altarLv : 1;
    const tier = tiers[Math.min(tiers.length - 1, Math.max(0, lv - 1))];
    const bonus = luckBonus() + (B ? B.buff.luck : 0);
    const o = tier.odds.slice();
    const shift = Math.min(o[0] - 4, bonus);
    if (shift > 0) {
      o[0] -= shift;
      o[1] += Math.round(shift * 0.35);
      o[2] += Math.round(shift * 0.40);
      o[3] += Math.max(1, shift - Math.round(shift * 0.35) - Math.round(shift * 0.40));
    }
    if (isPityBoost) {
      // Guarantee Rare+ (common=0) and double Epic/Mythic odds
      o[0] = 0;
      o[2] = Math.max(12, Math.round(o[2] * 2));
      o[3] = Math.max(6, Math.round(o[3] * 2));
    }
    return o;
  }

  function rollAllyUnit(opts) {
    const D = Data();
    const allies = D.ALLIES || [];
    if (!allies.length) return null;

    const options = (typeof opts === 'boolean') ? { forceMythic: opts } : (opts || {});
    if (options.forceId) {
      const found = allies.find(u => u.id === options.forceId);
      if (found) return found;
    }
    if (options.forceMythic) {
      return allies.find(u => u.rarity === 3) || allies[allies.length - 1];
    }
    if (options.forceLuckySpark) {
      const high = allies.filter(u => u.id === 'dragon' || u.id === 'lion');
      if (high.length) return high[Math.floor(Math.random() * high.length)];
    }

    const o = currentOdds(!!options.pityBoost);
    const total = o[0] + o[1] + o[2] + o[3];
    const r = Math.random() * total;
    let rar = 0, acc = o[0];
    if (r >= acc) { acc += o[1]; rar = 1; }
    if (r >= acc) { acc += o[2]; rar = 2; }
    if (r >= acc) { rar = 3; }

    if (options.pityBoost && rar < 1) rar = 1;
    let pool = allies.filter(u => u.rarity === rar);
    if (!pool.length) pool = allies;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnAlly(def, star, customX, customY) {
    const B = rt().B;
    const D = Data();
    if (!B || !def) return null;
    const st = Math.max(1, Math.min(3, star || 1));
    const statM = STAR_STAT_MULT[st] || 1.0;
    const sizeM = STAR_SIZE_MULT[st] || 1.0;
    const hp = def.hp * unitPow(def) * (1 + B.buff.hp) * statM;
    const x = (typeof customX === 'number') ? customX : PLAYER_SPAWN_X + (Math.random() - 0.5) * 10;
    const y = (typeof customY === 'number') ? customY : laneY() + (Math.random() - 0.5) * 62;

    const unit = {
      side: 1, def, star: st, sizeMult: sizeM,
      x, y,
      hp, max: hp, cd: 0.22, walk: Math.random() * 6,
      atkT: 0, hitT: 0, slowT: 0, burnT: 0,
      animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0,
      spawnT: 0.30, stepPrev: 0, dying: 0,
      evolveGlow: st >= 2 ? 1 : 0
    };
    B.units.push(unit);
    markSeen('seenUnits', def.id);
    recordStat('totalSummons', 1);

    const rc = (D.RARITY && D.RARITY[def.rarity]) || { col: '#ffe078', light: '#fff7cc' };
    fxRing(x, y, rc.col, def.rarity >= 2 ? 56 : 28, def.rarity >= 2 ? 4 : 2.5);
    fxBurst(x, y - 12, rc.light, def.rarity >= 2 ? 16 : 6, def.rarity >= 2 ? 110 : 80);

    if (def.rarity >= 3) {
      fxPillar(x, y, rc.col, 'MITOS!');
      fxBanner('MITOS! ' + def.name.toUpperCase(), 'Kekuatan Legenda!', rc.col, 1.75);
      fxShake(9);
      fxFreeze(0.08);
      fxConfetti(x, y - 30, 18);
      vib('heavy');
      sfx('summon_mythic');
      recordStat('mythicPulled', 1);
    } else if (def.rarity === 2) {
      fxPillar(x, y, rc.col, 'EPIK!');
      fxBanner('EPIK! ' + def.name.toUpperCase(), '', rc.col, 1.45);
      fxShake(5);
      fxFreeze(0.045);
      vib('medium');
      sfx('summon_epic');
    } else if (def.rarity === 1) {
      sfx('summon_rare');
    } else {
      sfx('summon_common');
    }

    return unit;
  }

  // ===================== Auto Star Evolution (3-of-a-kind) =====================
  function checkAutoEvolution() {
    const B = rt().B;
    if (!B) return false;
    let evolvedAny = false;

    for (let star = 1; star < 3; star++) {
      const buckets = {};
      for (const u of B.units) {
        if (u.side === 1 && u.hp > 0 && u.dying === 0 && !u.dead && (u.star || 1) === star) {
          const k = u.def.id;
          if (!buckets[k]) buckets[k] = [];
          buckets[k].push(u);
        }
      }
      for (const k of Object.keys(buckets)) {
        const list = buckets[k];
        if (list.length >= 3) {
          // Consume 3 matching units, spawn 1 evolved unit at centroid
          const chosen = list.slice(0, 3);
          const avgX = (chosen[0].x + chosen[1].x + chosen[2].x) / 3;
          const avgY = (chosen[0].y + chosen[1].y + chosen[2].y) / 3;
          const def = chosen[0].def;
          const nextStar = star + 1;

          for (const c of chosen) {
            c.dead = true;
            c.hp = 0;
            c.dying = 0;
            fxBurst(c.x, c.y - 16, '#ffe078', 10, 95);
          }

          B.units = B.units.filter(u => !chosen.includes(u));
          const merged = spawnAlly(def, nextStar, avgX, avgY);
          if (merged) {
            merged.spawnT = 0.42;
            merged.evolveGlow = 1;
            fxRing(avgX, avgY, '#ffe078', 74, 5);
            fxPillar(avgX, avgY, '#ffe078', `LV ${nextStar}!`);
            fxBurst(avgX, avgY - 22, '#fff2b0', 22, 130);
            fxFloat(avgX, avgY - 56, `EVOLUSI ${nextStar}!`, '#ffe078', 18, true);
            fxShake(nextStar === 3 ? 10 : 7);
            fxFreeze(nextStar === 3 ? 0.09 : 0.06);
            vib('heavy');
            sfx('evolve');
            evolvedAny = true;
          }
        }
      }
    }
    return evolvedAny;
  }

  function getAllyDefById(id) {
    const D = Data();
    if (D.ALLIES_BY_ID && D.ALLIES_BY_ID[id]) return D.ALLIES_BY_ID[id];
    const list = D.ALLIES || [];
    return list.find(u => u.id === id) || null;
  }

  function getNextCard() {
    const B = rt().B;
    if (!B || !Array.isArray(B.deckQueue) || !B.deckQueue.length) return null;
    return getAllyDefById(B.deckQueue[0]);
  }

  function getEvoCandidates() {
    const B = rt().B;
    if (!B) return [];
    const counts = {};
    for (const u of B.units) {
      if (u.side === 1 && u.hp > 0 && u.dying === 0 && !u.dead && (u.star || 1) < 3) {
        const key = `${u.def.id}:${u.star || 1}`;
        if (!counts[key]) counts[key] = { id: u.def.id, def: u.def, star: u.star || 1, count: 0 };
        counts[key].count++;
      }
    }
    return Object.keys(counts)
      .map(k => counts[k])
      .filter(c => c.count >= 2)
      .sort((a, b) => b.count - a.count || b.star - a.star);
  }

  function playCard(slotIdx, targetY) {
    const B = rt().B;
    if (!B || B.state !== 'battle') return false;
    if (!Array.isArray(B.hand) || slotIdx < 0 || slotIdx >= B.hand.length) return false;

    const cardId = B.hand[slotIdx];
    const def = getAllyDefById(cardId);
    if (!def) return false;

    const cost = Math.max(1, Number(def.cost) || 3);
    if ((B.elixir || 0) < cost) return false;

    // Deduct Elixir & mirror legacy mana fields
    B.elixir = Math.max(0, (B.elixir || 0) - cost);
    B.mana = B.elixir;
    B.manaMax = B.elixirMax || ELIXIR_MAX;
    B.summonBump = 0.18;
    B.summonCount = (B.summonCount || 0) + 1;
    B.ult = Math.min(100, (B.ult || 0) + Math.round(cost * 3.5));

    const ly = laneY();
    const spawnY = (typeof targetY === 'number')
      ? Math.max(ly - 30, Math.min(ly + 30, targetY))
      : ly + (Math.random() - 0.5) * 58;

    spawnAlly(def, 1, PLAYER_SPAWN_X + (Math.random() - 0.5) * 8, spawnY);

    // Advance FTUE step smoothly without locking cards
    if (B.isFtue) {
      if (B.ftueStep < 3) B.ftueStep++;
      if (B.summonCount === 1) {
        fxFloat(PLAYER_SPAWN_X + 12, ly - 52, 'KERJA BAGUS!', '#ffe078', 15, true);
      }
    }

    // Twin card proc from draft buff
    if (B.buff.twin > 0 && Math.random() < B.buff.twin) {
      const bonusY = spawnY + (spawnY > ly ? -18 : 18);
      spawnAlly(def, 1, PLAYER_SPAWN_X + 14, Math.max(ly - 30, Math.min(ly + 30, bonusY)));
      fxFloat(PLAYER_SPAWN_X + 16, ly - 54, 'KEMBAR x2!', '#ffe078', 15, true);
    }

    // Clash Royale Cycle: push played card to back of deckQueue, slide NEXT into slotIdx
    if (!Array.isArray(B.deckQueue)) B.deckQueue = [];
    B.deckQueue.push(cardId);
    const nextId = B.deckQueue.shift() || cardId;
    B.hand[slotIdx] = nextId;

    if (!Array.isArray(B.cardAnim)) B.cardAnim = [null, null, null, null];
    B.cardAnim[slotIdx] = {
      t: CARD_ANIM_DUR,
      max: CARD_ANIM_DUR,
      oldId: cardId,
      newId: nextId
    };

    checkAutoEvolution();
    return true;
  }

  function doSummon() {
    // Backward-compat alias: plays the first affordable card in hand
    const B = rt().B;
    if (!B || B.state !== 'battle' || !Array.isArray(B.hand)) return false;
    for (let i = 0; i < B.hand.length; i++) {
      const def = getAllyDefById(B.hand[i]);
      if (def && (B.elixir || 0) >= (Number(def.cost) || 3)) {
        return playCard(i);
      }
    }
    return false;
  }

  function upgradeAltar() {
    const B = rt().B;
    const D = Data();
    const tiers = D.ALTAR_TIERS || [];
    if (!B || B.state !== 'battle' || B.altarLv >= tiers.length) return false;
    const cost = tiers[B.altarLv - 1].cost;
    if (B.mana < cost) {
      fxToast(`Butuh ${cost} Mana untuk naik Altar!`, '#ffe078');
      return false;
    }
    B.mana -= cost;
    B.altarLv++;
    if (B.isFtue && B.ftueStep === 3) {
      B.ftueStep = 4; // Done prompting altar
    }
    fxRing(pCastleX() + 18, laneY() - 10, '#ffe078', 72, 4);
    fxBurst(pCastleX() + 18, laneY() - 24, '#ffe078', 16, 100);
    fxFloat(pCastleX() + 36, laneY() - 68, `ALTAR Lv.${B.altarLv}!`, '#ffe078', 18, true);
    sfx('altar');
    vib('light');
    return true;
  }

  function fireUltimate() {
    const B = rt().B;
    const D = Data();
    if (!B || B.state !== 'battle' || B.ult < 100) return false;

    B.ult = 0;
    B.feverT = FEVER_DURATION;
    fxShake(11);
    fxFreeze(0.08);
    vib('heavy');
    sfx('fever');

    const stages = D.STAGES || [{ mul: 1 }];
    const st = stages[Math.min(stages.length - 1, saveObj().stage || 0)] || { mul: 1 };
    const dmg = 64 * globalPow() * (1 + B.buff.atk) * st.mul;

    for (const u of B.units) {
      if (u.side === -1 && u.hp > 0 && !u.dead) {
        fxLightning(u.x, u.y);
        u.hp -= dmg;
        u.hitT = 0.22;
        u.slowT = Math.max(u.slowT, 2.2);
        // Heavy knockback push!
        u.x = Math.min(ENEMY_SPAWN_X + 12, u.x + 56);
        fxBurst(u.x, u.y - 14, '#ffe078', 10, 110);
      }
    }
    fxRing(PLAYER_SPAWN_X, laneY() - 10, '#6ec4ff', 220, 6);
    fxBanner('FEVER OVERDRIVE!', '+45% Serang · +30% Mana (6d)', '#ffe078', 1.8);
    return true;
  }

  // ===================== Synergy-Tagged Roguelike Draft =====================
  function openRoguelikeDraft() {
    const B = rt().B;
    if (!B) return;
    const pool = getCardPool().slice().sort(() => Math.random() - 0.5);
    B.draft = pool.slice(0, 3);
    B.draftT = 0;
    B.state = 'draft';
    sfx('card');
  }

  function applyDraftCardObj(B, card) {
    if (!card) return;
    if (typeof card.apply === 'function') card.apply(B);
    const tag = card.tag || card.synergy;
    if (tag) {
      if (!B.tags) B.tags = {};
      if (!B.synergies) B.synergies = {};
      B.tags[tag] = (B.tags[tag] || 0) + 1;
      if (B.tags[tag] >= 2 && !B.synergies[tag]) {
        const synTable = getSynergyTable();
        const syn = synTable[tag];
        if (syn) {
          B.synergies[tag] = true;
          if (typeof syn.apply === 'function') syn.apply(B);
          fxBanner(`${syn.name} AKTIF!`, syn.desc || '', '#ffe078', 1.9);
          sfx('evolve');
          fxConfetti(screenW() / 2, laneY() - 40, 20);
        }
      }
    }
  }

  function pickDraftCard(idx) {
    const B = rt().B;
    if (!B || !B.draft) return;
    if (idx === -1) {
      B.draft.forEach(c => applyDraftCardObj(B, c));
      fxToast('Semua 3 Kartu & Buff Aktif!', '#ffe078');
    } else {
      const c = B.draft[idx];
      applyDraftCardObj(B, c);
      if (c) fxToast((c.name || 'Buff') + ' aktif!', '#7ae8a4');
    }
    B.draft = null;
    B.state = 'battle';
    startNextWave();
  }

  // ===================== Waves & Boss =====================
  function startNextWave() {
    const B = rt().B;
    if (!B || B.waveIdx >= B.waves.length) return;
    const w = B.waves[B.waveIdx];
    B.waveIdx++;
    B.waveQueue = w.enemies.map(k => ({ key: k, mul: w.mul, gap: w.gap }));
    B.nextSpawn = 0.6;

    // Auto-activate 2x Elixir on Wave 4-5 or Boss wave
    if (!B.doubleElixir && (B.waveIdx >= 4 || w.isBoss)) {
      B.doubleElixir = true;
      fxBanner('2x ELIKSIR!', 'Isi Eliksir 2x Lebih Cepat!', '#E870FF', 2.2);
      sfx('altar');
      fxShake(5);
    } else if (w.isBoss) {
      fxBanner('BOSS DATANG!', 'Waspadai Tebasan Merah!', '#ff5947', 2.4);
      fxShake(8);
      sfx('boss');
      vib('heavy');
    } else {
      fxBanner(`GELOMBANG ${B.waveIdx} / ${B.waves.length}`, '', '#ffe078', 1.5);
    }

    if (w && w.isBoss) {
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') g.SummonAudio.playBgm('boss');
    }
    if (w.isBoss && B.doubleElixir) {
      fxBanner('BOSS DATANG!', '2x ELIKSIR AKTIF!', '#ff5947', 2.4);
      fxShake(8);
      sfx('boss');
      vib('heavy');
    }
  }

  function spawnEnemy(key, mul) {
    const B = rt().B;
    const D = Data();
    if (!B) return null;
    const enemies = D.ENEMIES || {};
    const def = enemies[key] || enemies.goblin;
    if (!def) return null;

    const hp = def.hp * mul;
    const x = ENEMY_SPAWN_X + (Math.random() - 0.5) * 10;
    const y = laneY() + (Math.random() - 0.5) * 58;
    const unit = {
      side: -1, def, mul, x, y,
      hp, max: hp, cd: 0.4, walk: Math.random() * 6,
      atkT: 0, hitT: 0, slowT: 0, burnT: 0,
      animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0,
      spawnT: 0.25, stepPrev: 0, dying: 0,
      // Boss telegraph & phase burst state
      atkCount: 0, bossWindup: 0, bossRingR: 0,
      phase66: false, phase33: false
    };
    B.units.push(unit);
    markSeen('seenEnemies', key);
    fxRing(x, y, def.boss ? '#dc443a' : '#c27dff', def.boss ? 62 : 24, 3);
    if (def.boss) {
      B.bossRef = unit;
      fxShake(7);
      sfx('boss');
    }
    return unit;
  }

  // ===================== Battle Lifecycle =====================
  function startBattle(stageIdx) {
    const St = rt();
    const S = saveObj();
    const D = Data();
    const StateMod = State();
    const stages = D.STAGES || [];
    if (typeof stageIdx === 'number' && stageIdx >= 0 && stageIdx < stages.length) {
      S.stage = stageIdx;
      persist();
    }
    const idx = Math.max(0, Math.min(stages.length - 1, S.stage || 0));
    const st = stages[idx] || { eHp: 1400, mul: 1.32, reward: 85, gems: 15 };

    St.screen = 'battle';
    St.paused = false;
    St.holdSummon = false;
    holdTimer = 0;

    const amb = [];
    for (let i = 0; i < 12; i++) {
      amb.push({
        x: Math.random() * screenW(),
        y: 60 + Math.random() * 480,
        vx: 10 + Math.random() * 14,
        ph: Math.random() * 6.28,
        r: 2 + Math.random() * 2.2,
        col: i % 3 ? '#fff7cc' : '#b8ff9e'
      });
    }

    const isFtue = (idx === 0 && !S.ftueDone);
    const maxHp = castleMaxHp();

    // Build Clash Royale 4-card Hand + Next Deck Queue from S.deck
    const defaultDeck = ['cat', 'owl', 'fox', 'golem', 'dragon', 'lion'];
    let deckIds = (typeof StateMod.sanitizeDeck === 'function')
      ? StateMod.sanitizeDeck(S.deck)
      : (Array.isArray(S.deck) && S.deck.length >= 4 ? S.deck.slice(0, 6) : defaultDeck.slice());

    let hand, deckQueue;
    if (isFtue) {
      // Seed exact thrilling opening hand for first 15s FTUE
      hand = ['cat', 'owl', 'golem', 'dragon'];
      deckQueue = ['fox', 'lion'];
      // If user somehow customized deck before FTUE, ensure all queued ids are unique
      for (const id of deckIds) {
        if (hand.indexOf(id) === -1 && deckQueue.indexOf(id) === -1) deckQueue.push(id);
      }
    } else {
      const shuffled = deckIds.slice().sort(() => Math.random() - 0.5);
      hand = shuffled.slice(0, 4);
      deckQueue = shuffled.slice(4);
      if (deckQueue.length === 0) deckQueue = shuffled.slice(0, 2);
    }

    St.B = {
      t: 0,
      stageIdx: idx,
      elixir: ELIXIR_START,
      elixirMax: ELIXIR_MAX,
      doubleElixir: false,
      mana: ELIXIR_START,
      manaMax: ELIXIR_MAX,
      hand,
      deckQueue,
      cardAnim: [null, null, null, null],
      altarLv: 1,
      pHp: maxHp, pMax: maxHp,
      eHp: st.eHp, eMax: st.eHp,
      pFlash: 0, eFlash: 0, goldBump: 0,
      units: [], projs: [], coinsFx: [], amb,
      waves: typeof D.getStageWaves === 'function' ? D.getStageWaves(idx) : [],
      waveIdx: 0, waveQueue: [], nextSpawn: 1.2,
      endlessT: 0, wavePauseT: 0,
      buff: { atk: 0, hp: 0, mana: 0, luck: 0, twin: 0, slow: 0, crit: 0.08, gold: 0, burn: 0, hokiPity: false },
      tags: {}, synergies: {},
      draft: null, draftT: 0,
      ult: 0, feverT: 0,
      pity: 0, pityMax: PITY_MAX,
      combo: 0, comboT: 0,
      goldRun: 0, kills: 0, summonCount: 0,
      speedOn: (S.speedRuns || 0) > 0,
      manaAdUsed: false, mythicAdUsed: false, revived: false,
      isFtue, ftueStep: 0,
      bossRef: null,
      enemyHpPctLeft: 100,
      starsEarned: 0,
      summonBump: 0, popBanner: null,
      state: 'battle',
      rewardGold: 0, rewardGems: 0
    };

    if ((S.speedRuns || 0) > 0) {
      S.speedRuns--;
      persist();
    }
    if (typeof FX().reset === 'function') FX().reset();
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm('battle', { restart: true });
    }
    startNextWave();
    return St.B;
  }

  function finishBattle(win) {
    const B = rt().B;
    const S = saveObj();
    const D = Data();
    if (!B) return;

    B.state = win ? 'win' : 'lose';
    const fxObj = FX();
    if (fxObj && Array.isArray(fxObj.banners)) fxObj.banners.length = 0;
    S.runs = (S.runs || 0) + 1;
    B.enemyHpPctLeft = win ? 0 : Math.max(1, Math.min(100, Math.round((B.eHp / Math.max(1, B.eMax)) * 100)));

    const stages = D.STAGES || [];
    const st = stages[Math.min(stages.length - 1, B.stageIdx || S.stage || 0)] || { reward: 85, gems: 15 };
    B.rewardGold = Math.round((B.goldRun + (win ? st.reward : 12)) * (1 + B.buff.gold));

    const bgmMuted = !!(S.settings && S.settings.bgm === false);
    let stars = 0;
    if (win) {
      stars = 1;
      if (B.pHp >= B.pMax * 0.5) stars = 2;
      if (B.pHp >= B.pMax * 0.8 || B.t <= 115) stars = 3;
      B.starsEarned = stars;
      B.rewardGems = st.gems || 15;

      S.wins = (S.wins || 0) + 1;
      recordStat('wins', 1);
      if (Array.isArray(S.stageStars)) {
        const sIdx = B.stageIdx || S.stage || 0;
        S.stageStars[sIdx] = Math.max(S.stageStars[sIdx] || 0, stars);
      }
      const best = typeof S.bestStage === 'number' ? S.bestStage : (S.maxStage || 0);
      const sIdx = B.stageIdx || S.stage || 0;
      if (sIdx === best && best < stages.length - 1) {
        if (typeof S.bestStage === 'number') S.bestStage = best + 1;
        S.maxStage = best + 1;
      }
      fxConfetti(screenW() / 2, 220, 36);
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        g.SummonAudio.playBgm('victory', { loop: false, restart: true });
      }
      if (bgmMuted) sfx('victory');
    } else {
      B.starsEarned = 0;
      B.rewardGems = 0;
      if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
        g.SummonAudio.playBgm('defeat', { loop: false, restart: true });
      }
      if (bgmMuted) sfx('defeat');
    }
    persist();
    vib(win ? 'heavy' : 'medium');
  }

  function reviveBattle() {
    const B = rt().B;
    if (!B || B.revived) return false;
    B.revived = true;
    B.state = 'battle';
    B.pHp = Math.min(B.pMax, Math.round(B.pMax * 0.55));
    B.pFlash = 0.25;

    // Clear / heavily push back nearby enemies threatening the castle
    const clearLine = PLAYER_SPAWN_X + 125;
    for (const u of B.units) {
      if (u.side === -1 && u.hp > 0 && !u.dead) {
        if (u.x <= clearLine && !u.def.boss) {
          u.hp = 0;
          fxBurst(u.x, u.y - 16, '#6ec4ff', 10, 110);
        } else {
          u.x = Math.min(ENEMY_SPAWN_X + 12, u.x + 85);
          u.slowT = Math.max(u.slowT, 2.0);
          fxBurst(u.x, u.y - 16, '#ffe078', 8, 90);
        }
      }
    }
    fxRing(PLAYER_SPAWN_X, laneY(), '#6ec4ff', 160, 6);
    fxBanner('BANGKIT!', '55% HP Kastil Pulih!', '#6ec4ff', 1.8);
    fxShake(8);
    sfx('fever');
    const curWave = B.waves && B.waves[Math.max(0, B.waveIdx - 1)];
    const isBossWave = !!(curWave && curWave.isBoss) || !!(B.bossRef && B.bossRef.hp > 0 && !B.bossRef.dead);
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm(isBossWave ? 'boss' : 'battle');
    }
    vib('heavy');
    return true;
  }

  function claimEnd(doubleGold) {
    const B = rt().B;
    const S = saveObj();
    if (!B) return { gold: 0, gems: 0 };
    const goldGain = doubleGold ? B.rewardGold * 2 : B.rewardGold;
    const gemGain = B.rewardGems || 0;
    S.gold = (S.gold || 0) + goldGain;
    S.gems = (S.gems || 0) + gemGain;
    persist();
    sfx(gemGain > 0 ? 'gem' : 'coin');
    if (g.SummonAudio && typeof g.SummonAudio.playBgm === 'function') {
      g.SummonAudio.playBgm('menu');
    }
    return { gold: goldGain, gems: gemGain };
  }

  // ===================== Boss Phase Bursts =====================
  function checkBossPhaseBursts(u) {
    if (!u.def || !u.def.boss || u.max <= 0) return;
    const pct = u.hp / u.max;
    const B = rt().B;
    if (!B) return;

    if (!u.phase66 && pct <= 0.66) {
      u.phase66 = true;
      const gVal = Math.round((u.def.gold || 60) * 0.45 * u.mul);
      B.goldRun += gVal;
      fxCoinArc(u.x, u.y - 24, 52, 82, false, gVal);
      fxBurst(u.x, u.y - 20, '#ffe078', 18, 125);
      fxFloat(u.x, u.y - 52, `PHASE! +${gVal}`, '#ffe078', 16, true);
      fxShake(6);
      sfx('coin');
    }
    if (!u.phase33 && pct <= 0.33) {
      u.phase33 = true;
      const gVal = Math.round((u.def.gold || 60) * 0.6 * u.mul);
      B.goldRun += gVal;
      fxCoinArc(u.x, u.y - 24, 52, 82, false, gVal);
      fxBurst(u.x, u.y - 20, '#ff8778', 22, 135);
      fxFloat(u.x, u.y - 52, `MURKA! +${gVal}`, '#ff8778', 16, true);
      fxShake(8);
      sfx('boss');
    }
  }

  // ===================== Hit Application =====================
  function applyHit(u, tgt, dmg, isCrit) {
    const B = rt().B;
    if (!B) return;
    if (u.def.splash) {
      fxRing(tgt.x, tgt.y - 12, u.side === 1 ? '#ffe078' : '#ff5947', u.def.splash, 3);
      for (const o of B.units) {
        if (o.side !== u.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - tgt.x, o.y - tgt.y) <= u.def.splash) {
          o.hp -= dmg;
          o.hitT = 0.12;
          o.hurtT = 0.14;
          const kb = u.def.knock || 3;
          o.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, o.x + u.side * kb));
          if (u.side === 1 && B.buff.burn > 0) o.burnT = Math.max(o.burnT || 0, 2.5);
          checkBossPhaseBursts(o);
        }
      }
    } else {
      tgt.hp -= dmg;
      tgt.hitT = 0.12;
      tgt.hurtT = 0.14;
      const kb = u.def.knock || 3;
      tgt.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, tgt.x + u.side * kb));
      if (u.side === 1 && B.buff.burn > 0) tgt.burnT = Math.max(tgt.burnT || 0, 2.5);
      checkBossPhaseBursts(tgt);
    }
    fxBurst(tgt.x - u.side * 8, tgt.y - 16, isCrit ? '#ffe078' : '#fff0cc', isCrit ? 7 : 4, isCrit ? 85 : 60);
    if (isCrit) {
      fxFloat(tgt.x, tgt.y - 38, Math.round(dmg) + '!', '#ffe078', 15, true);
      sfx('crit');
      fxFreeze(0.02);
    } else {
      sfx(u.def.id === 'dragon' ? 'fire' : (u.def.id === 'fox' ? 'ice' : 'hit'));
    }
  }

  // ===================== Main Battle Simulation =====================
  function simBattle(dt) {
    const St = rt();
    const B = St.B;
    const S = saveObj();
    const D = Data();
    if (!B) return;

    B.t += dt;

    // Fever Overdrive countdown
    if (B.feverT > 0) B.feverT = Math.max(0, B.feverT - dt);
    const feverManaMult = B.feverT > 0 ? 1.30 : 1.0;
    const feverAtkMult  = B.feverT > 0 ? 1.45 : 1.0;

    // Combo window decay
    if (B.comboT > 0) {
      B.comboT -= dt;
      if (B.comboT <= 0) {
        B.combo = 0;
        B.comboT = 0;
      }
    }

    // Elixir regeneration (0..10, with 2x Elixir & Fever overdrive boost)
    const doubleMult = B.doubleElixir ? 2.0 : 1.0;
    const eRate = elixirRateBase() * (1 + B.buff.mana) * doubleMult * feverManaMult;
    const eMax = B.elixirMax || ELIXIR_MAX;
    if ((B.elixir || 0) < eMax) B.elixir = Math.min(eMax, (B.elixir || 0) + eRate * dt);
    B.mana = B.elixir;
    B.manaMax = eMax;

    // Tick card cycle slide/pop animations
    if (Array.isArray(B.cardAnim)) {
      for (let i = 0; i < B.cardAnim.length; i++) {
        const a = B.cardAnim[i];
        if (a && a.t > 0) {
          a.t -= dt;
          if (a.t <= 0) B.cardAnim[i] = null;
        }
      }
    }

    B.pFlash = Math.max(0, B.pFlash - dt);
    B.eFlash = Math.max(0, B.eFlash - dt);
    B.goldBump = Math.max(0, B.goldBump - dt);
    B.summonBump = Math.max(0, B.summonBump - dt);
    if (B.popBanner) {
      B.popBanner.t -= dt;
      if (B.popBanner.t <= 0) B.popBanner = null;
    }

    // Ambient sunlit sparkles
    for (const a of B.amb) {
      a.x += a.vx * dt;
      a.y += Math.sin(St.T * 2 + a.ph) * 8 * dt;
      if (a.x > screenW() + 10) {
        a.x = -10;
        a.y = 60 + Math.random() * 480;
      }
    }

    // Flying coin arcs
    for (const c of B.coinsFx) {
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      const e = 1 - Math.pow(1 - k, 2);
      c.x = c.sx + (c.tx - c.sx) * e;
      c.y = c.sy + (c.ty - c.sy) * e - Math.sin(k * Math.PI) * 65;
      if (k >= 1) {
        c.done = true;
        B.goldBump = 0.16;
      }
    }
    B.coinsFx = B.coinsFx.filter(c => !c.done);

    // Hold-to-summon
    if (St.holdSummon) {
      holdTimer -= dt;
      if (holdTimer <= 0) {
        if (doSummon()) holdTimer = 0.24;
        else holdTimer = 0.08;
      }
    }

    // Wave spawning
    if (B.waveQueue.length > 0) {
      B.nextSpawn -= dt;
      if (B.nextSpawn <= 0) {
        const q = B.waveQueue.shift();
        spawnEnemy(q.key, q.mul);
        B.nextSpawn = q.gap;
      }
    } else {
      const enemiesAlive = B.units.some(u => u.side === -1 && u.hp > 0 && !u.dead);
      if (!enemiesAlive) {
        // Mark FTUE done once Wave 1 is cleared
        if (B.isFtue && B.waveIdx === 1 && !S.ftueDone) {
          S.ftueDone = true;
          B.isFtue = false;
          persist();
        }
        if (B.waveIdx < B.waves.length) {
          B.wavePauseT += dt;
          if (B.wavePauseT >= 0.7) {
            B.wavePauseT = 0;
            openRoguelikeDraft();
            return;
          }
        } else {
          B.endlessT += dt;
          if (B.endlessT >= 5.5) {
            B.endlessT = 0;
            const stages = D.STAGES || [{ mul: 1 }];
            const m = (stages[Math.min(stages.length - 1, B.stageIdx || 0)] || { mul: 1 }).mul;
            B.waveQueue.push(
              { key: 'orc', mul: m, gap: 0.9 },
              { key: 'skel', mul: m, gap: 0.9 },
              { key: 'goblin', mul: m, gap: 0.9 }
            );
          }
        }
      }
    }

    // Combat AI
    const ly = laneY();
    const pbx = pCastleX() + 30;
    const ebx = eCastleX() - 30;

    for (const u of B.units) {
      if (u.dying > 0) {
        u.dying -= dt;
        u.x -= u.side * 55 * dt;
        u.y -= 20 * dt;
        continue;
      }
      if (u.hp <= 0) continue;

      u.spawnT = Math.max(0, u.spawnT - dt);
      u.hitT = Math.max(0, u.hitT - dt);
      u.atkT = Math.max(0, u.atkT - dt);
      u.attackAnimT = Math.max(0, (u.attackAnimT || 0) - dt);
      u.hurtT = Math.max(0, (u.hurtT || 0) - dt);
      u.slowT = Math.max(0, u.slowT - dt);

      // Burn DoT from API synergy
      if (u.side === -1 && u.burnT > 0) {
        u.burnT -= dt;
        u.hp -= 12 * globalPow() * dt;
        if (Math.random() < 0.14) fxBurst(u.x, u.y - 18, '#ff8a2b', 1, 35);
      }

      // Boss AoE Slam Telegraph countdown (0.8s crimson charge ring)
      if (u.def.boss && u.bossWindup > 0) {
        u.bossWindup -= dt;
        u.bossRingR = (1 - Math.max(0, u.bossWindup / BOSS_TELEGRAPH_DUR)) * 78;
        if (u.bossWindup <= 0) {
          u.bossWindup = 0;
          u.bossRingR = 0;
          const slamDmg = u.def.dmg * u.mul * 1.45;
          fxRing(u.x - 18, u.y - 6, '#dc443a', 82, 5.5);
          fxBurst(u.x - 18, u.y - 12, '#ff5947', 16, 120);
          fxShake(9);
          sfx('boss');
          for (const o of B.units) {
            if (o.side === 1 && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - (u.x - 18), o.y - u.y) <= 84) {
              o.hp -= slamDmg;
              o.hitT = 0.2;
              o.hurtT = 0.14;
              o.x = Math.max(PLAYER_SPAWN_X - 18, o.x - 26);
            }
          }
          u.atkT = 0.32;
          u.attackAnimT = 0.52;
          u.cd = u.def.cd;
        }
        continue;
      }

      // Dragon trailing embers
      if (u.def.id === 'dragon' && Math.random() < 0.22) {
        fxBurst(u.x - 16, u.y - 26, '#ff8a2b', 1, 25);
      }

      const slowFactor = (u.side === -1)
        ? Math.max(0.38, 1 - B.buff.slow - (u.slowT > 0 ? 0.35 : 0))
        : 1;
      const hasteFactor = u.side === 1 ? feverAtkMult : 1;

      let tgt = null, best = 1e9;
      for (const o of B.units) {
        if (o.side === u.side || o.hp <= 0 || o.dying > 0) continue;
        const d = (o.x - u.x) * u.side;
        if (d > -12 && d < best) { best = d; tgt = o; }
      }
      const bx = u.side === 1 ? ebx : pbx;
      const dB = (bx - u.x) * u.side;
      u.cd -= dt * slowFactor * hasteFactor;

      if (tgt && best <= u.def.range) {
        u.animPhase = (u.animPhase || 0) + dt * 1.2;
        if (u.cd <= 0) {
          // Boss telegraphs AoE slam on every 3rd attack!
          if (u.def.boss) {
            u.atkCount = (u.atkCount || 0) + 1;
            if (u.atkCount % 3 === 0) {
              u.bossWindup = BOSS_TELEGRAPH_DUR;
              u.bossRingR = 8;
              sfx('boss');
              continue;
            }
          }
          u.cd = u.def.cd;
          u.atkT = 0.26;
          u.attackAnimT = 0.52;
          const starM = u.side === 1 ? (STAR_STAT_MULT[u.star || 1] || 1.0) : 1.0;
          const baseDmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk) * starM
            : u.def.dmg * u.mul;
          const isCrit = u.side === 1 && Math.random() < B.buff.crit;
          const dmg = isCrit ? baseDmg * 2 : baseDmg;

          if (u.def.proj) {
            B.projs.push({
              side: u.side, kind: u.def.proj,
              x: u.x + u.side * 12, y: u.y - 24, tx: tgt.x, ty: tgt.y - 18,
              t: 0, dur: 0.24, dmg, crit: isCrit, splash: u.def.splash || 0, slow: u.def.slow || 0
            });
            sfx(u.def.proj === 'ice' ? 'ice' : (u.def.proj === 'fire' ? 'fire' : 'arrow'));
          } else {
            fxSlash(tgt.x - u.side * 6, tgt.y - 22, u.side, u.def.rarity === 3 ? '#ffe078' : (u.def.boss ? '#ff5947' : '#ffffff'));
            sfx('slash');
            applyHit(u, tgt, dmg, isCrit);
          }
        }
      } else if (dB <= u.def.range) {
        u.animPhase = (u.animPhase || 0) + dt * 1.2;
        if (u.cd <= 0) {
          u.cd = u.def.cd;
          u.atkT = 0.26;
          u.attackAnimT = 0.52;
          const starM = u.side === 1 ? (STAR_STAT_MULT[u.star || 1] || 1.0) : 1.0;
          const dmg = u.side === 1
            ? u.def.dmg * unitPow(u.def) * (1 + B.buff.atk) * starM
            : u.def.dmg * u.mul;
          if (u.side === 1) {
            B.eHp -= dmg;
            B.eFlash = 0.12;
            fxSlash(ebx + 6, ly - 12, 1, '#ffe078');
            fxBurst(ebx + 6, ly - 12, '#c29cff', 5, 70);
          } else {
            B.pHp -= dmg;
            B.pFlash = 0.12;
            fxShake(4);
            fxSlash(pbx - 6, ly - 12, -1, '#ff6b57');
            fxBurst(pbx - 6, ly - 12, '#87c9ff', 5, 70);
          }
          sfx('hit');
        }
      } else {
        u.x += u.side * u.def.spd * slowFactor * dt;
        const prevSin = Math.sin(u.walk * 9.5);
        u.walk += dt * slowFactor;
        u.animPhase = (u.animPhase || 0) + dt * slowFactor * 3.8;
        const curSin = Math.sin(u.walk * 9.5);
        if (u.def.id !== 'dragon' && prevSin > 0 && curSin <= 0) {
          fxBurst(u.x - u.side * 8, u.y, '#d9c29c', 1, 20);
        }
      }
    }

    // Projectiles
    for (const p of B.projs) {
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      const px = p.x + (p.tx - p.x) * k;
      const py = p.y + (p.ty - p.y) * k - Math.sin(k * Math.PI) * 28;
      if ((p.kind === 'fire' || p.kind === 'ice') && Math.random() < 0.55) {
        fxBurst(px, py, p.kind === 'ice' ? '#a6f0ff' : '#ff9f38', 1, 18);
      }
      if (p.t >= p.dur) {
        p.dead = true;
        if (p.splash > 0) {
          fxRing(p.tx, p.ty, p.kind === 'ice' ? '#70e0ff' : '#ff7b29', p.splash, 3);
          fxBurst(p.tx, p.ty, p.kind === 'ice' ? '#70e0ff' : '#ff7b29', 9, 85);
          for (const o of B.units) {
            if (o.side !== p.side && o.hp > 0 && o.dying === 0 && Math.hypot(o.x - p.tx, o.y - p.ty) <= p.splash + 16) {
              o.hp -= p.dmg;
              o.hitT = 0.12;
              o.hurtT = 0.14;
              o.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, o.x + p.side * 2.5));
              if (p.slow > 0) o.slowT = Math.max(o.slowT, p.slow);
              if (p.side === 1 && B.buff.burn > 0) o.burnT = Math.max(o.burnT || 0, 2.5);
              checkBossPhaseBursts(o);
            }
          }
        } else {
          let hit = null, bd = 48;
          for (const o of B.units) {
            if (o.side !== p.side && o.hp > 0 && o.dying === 0) {
              const d = Math.hypot(o.x - p.tx, o.y - p.ty);
              if (d < bd) { bd = d; hit = o; }
            }
          }
          if (hit) {
            hit.hp -= p.dmg;
            hit.hitT = 0.12;
            hit.hurtT = 0.14;
            hit.x = Math.min(ENEMY_SPAWN_X + 16, Math.max(PLAYER_SPAWN_X - 16, hit.x + p.side * 2.5));
            fxBurst(hit.x, hit.y - 16, p.kind === 'arrow' ? '#92ff73' : '#c27dff', 4, 55);
            if (p.crit) fxFloat(hit.x, hit.y - 34, Math.round(p.dmg) + '!', '#ffe078', 15, true);
            checkBossPhaseBursts(hit);
          }
        }
      }
    }
    B.projs = B.projs.filter(p => !p.dead);

    // Deaths + Combo Counter (x2..x20) + bonus gold
    for (const u of B.units) {
      if (u.hp <= 0 && !u.dead) {
        u.dead = true;
        u.dying = 0.28;
        fxDeathPuff(u.x, u.y - 16, u.side === -1);
        if (u.def.boss) {
          fxBurst(u.x, u.y - 16, '#c29cff', 26, 155);
        }
        if (u.side === -1) {
          // Combo escalation
          B.combo = Math.min(COMBO_MAX, (B.combo || 0) + 1);
          B.comboT = COMBO_WINDOW;
          if (!S.stats) S.stats = { wins: 0, totalSummons: 0, bestCombo: 0, mythicPulled: 0, seenUnits: {}, seenEnemies: {} };
          if (B.combo > (S.stats.bestCombo || 0)) S.stats.bestCombo = B.combo;

          const comboBonus = B.combo >= 2 ? 1 + Math.min(0.6, (B.combo - 1) * 0.04) : 1;
          const gVal = Math.round(u.def.gold * u.mul * comboBonus);
          B.goldRun += gVal;
          B.kills++;
          B.ult = Math.min(100, B.ult + (u.def.boss ? 40 : 12));
          fxCoinArc(u.x, u.y - 20, 46, 84, false, gVal);
          fxFloat(u.x, u.y - 32, '+' + gVal, '#ffe078', 14, false);
          if (B.combo >= 2) {
            fxFloat(u.x, u.y - 50, `COMBO x${B.combo}!`, '#ffe078', B.combo >= 10 ? 17 : 14, true);
          }
          sfx('coin');
          if (u.def.boss) {
            fxFreeze(0.1);
            fxShake(12);
            fxConfetti(u.x, u.y - 20, 26);
          }
        }
      }
    }
    B.units = B.units.filter(u => !u.dead || u.dying > 0);

    if (B.eHp <= 0) {
      B.eHp = 0;
      finishBattle(true);
    } else if (B.pHp <= 0) {
      B.pHp = 0;
      finishBattle(false);
    }
  }

  // ===================== Live Menu Diorama (Background Skirmish) =====================
  function initMenuDiorama() {
    const D = Data();
    const ly = laneY();
    const allies = D.ALLIES || [];
    const enemies = D.ENEMIES || {};
    const cat = allies.find(u => u.id === 'cat') || { id: 'cat', img: 'ally_cat', size: 54, spd: 32 };
    const fox = allies.find(u => u.id === 'fox') || { id: 'fox', img: 'ally_fox', size: 56, spd: 28 };
    const gob = enemies.goblin || { id: 'goblin', img: 'enemy_goblin', size: 50, spd: 30 };

    const d = {
      t: 0,
      units: [
        { side: 1, def: cat, x: 112, y: ly - 6,  baseX: 112, walk: 0.4, atkT: 0, cd: 1.1, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: 1, def: fox, x: 146, y: ly + 14, baseX: 146, walk: 1.8, atkT: 0, cd: 1.6, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: -1, def: gob, x: 266, y: ly - 4, baseX: 266, walk: 0.9, atkT: 0, cd: 1.3, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 },
        { side: -1, def: gob, x: 294, y: ly + 12, baseX: 294, walk: 2.2, atkT: 0, cd: 1.7, animPhase: Math.random() * 4, attackAnimT: 0, hurtT: 0 }
      ],
      sparks: []
    };
    for (let i = 0; i < 14; i++) {
      d.sparks.push({
        x: Math.random() * screenW(),
        y: 60 + Math.random() * 520,
        vx: 8 + Math.random() * 12,
        ph: Math.random() * 6.28,
        r: 1.8 + Math.random() * 2.2,
        col: i % 2 ? '#fff7cc' : '#b8ff9e'
      });
    }
    rt().diorama = d;
    return d;
  }

  function updateMenuDiorama(dt) {
    const St = rt();
    if (!St.diorama) initMenuDiorama();
    const d = St.diorama;
    d.t += dt;

    for (const s of d.sparks) {
      s.x += s.vx * dt;
      s.y += Math.sin(d.t * 1.8 + s.ph) * 7 * dt;
      if (s.x > screenW() + 10) {
        s.x = -10;
        s.y = 60 + Math.random() * 520;
      }
    }

    for (const u of d.units) {
      u.walk += dt;
      u.animPhase = (u.animPhase || 0) + dt * 3.0;
      u.atkT = Math.max(0, u.atkT - dt);
      u.attackAnimT = Math.max(0, (u.attackAnimT || 0) - dt);
      u.hurtT = Math.max(0, (u.hurtT || 0) - dt);
      u.cd -= dt;
      // Gentle looping skirmish patrol around the center bridge
      u.x = u.baseX + Math.sin(d.t * 0.9 + (u.side === 1 ? 0 : 1.5)) * 18;
      if (u.cd <= 0) {
        u.cd = 1.2 + Math.random() * 0.9;
        u.atkT = 0.24;
        u.attackAnimT = 0.52;
      }
    }
  }

  // ===================== Frame Update Entry =====================
  function update(dt) {
    const St = rt();
    St.T = (St.T || 0) + dt;

    if (typeof FX().update === 'function') {
      FX().update(dt);
    }

    if (St.adSim) {
      St.adSim.t -= dt;
      if (St.adSim.t <= 0) {
        const ok = St.adSim.onOk;
        St.adSim = null;
        if (typeof ok === 'function') ok();
      }
      return;
    }

    if (St.hidden || St.welcome || St.paused) return;

    if (St.screen === 'menu') {
      updateMenuDiorama(dt);
      return;
    }

    if (St.screen === 'battle' && St.B) {
      if (St.B.state === 'draft') {
        St.B.draftT += dt;
      } else if (St.B.state === 'battle') {
        const P = Plat();
        if (typeof P.reportTTIOnce === 'function') P.reportTTIOnce();
        // Respect hitStop freeze frames from FX if active
        const hitStop = FX().hitStop || 0;
        if (hitStop > 0) return;
        simBattle(dt * (St.B.speedOn ? 1.5 : 1));
      }
    }
  }

  g.SummonCombat = {
    PLAYER_SPAWN_X,
    ENEMY_SPAWN_X,
    ELIXIR_MAX,
    ELIXIR_START,
    PITY_MAX,
    FEVER_DURATION,
    getSpawnPositions,
    adsSuppressed,
    getActiveSynergies,
    currentOdds,
    rollAllyUnit,
    spawnAlly,
    checkAutoEvolution,
    getNextCard,
    getEvoCandidates,
    playCard,
    doSummon,
    upgradeAltar,
    fireUltimate,
    openRoguelikeDraft,
    pickDraftCard,
    startNextWave,
    spawnEnemy,
    startBattle,
    finishBattle,
    reviveBattle,
    claimEnd,
    simBattle,
    initMenuDiorama,
    updateMenuDiorama,
    update
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
