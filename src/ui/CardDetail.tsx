import { useEffect, useState } from "react";
import { CARDS, DECK_SIZE, MAX_CARD_LEVEL, PLAYER_CARDS, RARITY, UNLOCK_AT, cardPower, copiesNeeded, rarityOf, upgradeCost, type CardId } from "../game/data";
import { ELITE_BOOST, ELITE_CHARGE } from "../game/engine";
import { cardCopies, cardLevel, isUnlocked, upgradeCard, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { VOICE } from "../game/battle-audio";
import { CardFace, CopyBar, Cost, Gold, Icon, Modal, type IconName } from "./bits";
import DemoArena from "./DemoArena";
import { useStage } from "./stage";

interface Props {
  id: CardId;
  save: Save;
  onChange: (s: Save) => void;
  onClose: () => void;
  onOpen: (id: CardId) => void;
}

interface Stat { label: string; icon: IconName; base: number; max: number; scales: boolean; show?: (v: number) => string; fill?: (v: number) => number }

function statsOf(id: CardId): Stat[] {
  const { unit: u, spell: s } = CARDS[id];
  if (s) {
    return [
      ...(s.dmg ? [{ label: "Serangan", icon: "sword" as const, base: s.dmg, max: 320, scales: true }] : []),
      { label: "Luas area", icon: "map", base: s.radius, max: 80, scales: false },
      ...(s.heal ? [{ label: "Pemulihan", icon: "up" as const, base: s.heal, max: 320, scales: true }] : []),
      ...(s.freeze ? [{ label: "Lama beku", icon: "lock" as const, base: s.freeze, max: 5, scales: false, show: (v: number) => `${v} dtk` }] : []),
    ];
  }
  if (!u) return [];
  return [
    { label: u.count > 1 ? `Nyawa ×${u.count}` : "Nyawa", icon: "shield", base: u.hp, max: 1100, scales: true },
    ...(u.dmg ? [{ label: "Serangan", icon: "sword" as const, base: u.dmg, max: 160, scales: true }] : []),
    ...(u.explode ? [{ label: "Ledakan", icon: "sword" as const, base: u.explode.dmg, max: 320, scales: true }] : []),
    ...(u.heal ? [{ label: "Pemulihan", icon: "up" as const, base: u.heal.amount, max: 80, scales: true }] : []),
    ...(u.dmg ? [{ label: "Jeda serang", icon: "pause" as const, base: u.cd, max: 1, scales: false, show: (v: number) => `${v.toFixed(2).replace(".", ",")} dtk`, fill: (v: number) => 0.8 / v }] : []),
    { label: "Jangkauan", icon: "map", base: u.range, max: 110, scales: false },
    { label: "Laju", icon: "right", base: u.speed, max: 42, scales: false },
    ...(u.shield ? [{ label: "Perisai", icon: "shield" as const, base: u.shield, max: 400, scales: true }] : []),
  ];
}

/** Kemampuan khusus, dijelaskan dengan bahasa sederhana. */
function powersOf(id: CardId): [string, string][] {
  const { unit: u, spell: s } = CARDS[id];
  if (s) {
    const text: Record<typeof s.kind, [string, string][]> = {
      freeze: [["Membekukan", `Lawan di area diam ${s.freeze} detik`]],
      meteor: [["Hujan batu api", "Menghantam area, juga menggores benteng"]],
      log: [["Menggilas", "Menggelinding lurus, melukai pasukan darat"], ["Mendorong", "Lawan terpental ke belakang"]],
      bless: [["Pemulihan", "Menyembuhkan kawan di area"], ["Penawar", "Menghapus racun, kutukan, jaring, dan beku"]],
      zap: [["Sambaran", `Mengenai ${s.targets} musuh ber-HP terbanyak`], ["Setrum", `Terhenti ${s.stun} detik`]],
      vortex: [["Sedot", "Menarik musuh ke satu titik"], ["Pusing", `Terhenti ${s.stun} detik, siap dihujani mantra`]],
    };
    return text[s.kind];
  }
  if (!u) return [];
  const out: [string, string][] = [];
  if (u.life) out.push(["Bangunan", `Diam di tempat, bertahan ±${u.life} detik`], ["Umpan", "Pendobrak akan menghantamnya lebih dulu"]);
  if (u.groundOnly) out.push(["Darat saja", "Tak bisa menembak yang terbang"]);
  if (u.pierce) out.push(["Menembus", "Satu lemparan mengenai seluruh barisan"]);
  if (u.thorns) out.push(["Duri", `Memantulkan ${Math.round(u.thorns * 100)}% pukulan jarak dekat`]);
  if (u.knock) out.push(["Telapak Gempa", `Pukulan ke-${u.knock.every} mementalkan lawan`]);
  if (u.leap) out.push(["Lompatan Bayangan", "Meloncat ke penembak, tikaman pertama 2×"]);
  if (u.aura) out.push(["Genderang", `Kawan di dekatnya ${Math.round(u.aura.haste * 100)}% lebih cepat`]);
  if (u.berserk) out.push(["Mengamuk", "HP di bawah separuh: serang jauh lebih cepat"]);
  if (u.poison) out.push(["Racun", "Menembus perisai dan menghentikan pemulihan"]);
  if (u.revive) out.push(["Bangkit", "Sekali menjadi telur; pecahkan sebelum menetas"]);
  if (u.count > 1) out.push([`Regu ${u.count}`, "Mengeroyok satu sasaran bersama"]);
  if (u.flying) out.push(["Terbang", "Petarung darat jarak dekat tak bisa menyentuhnya"]);
  if (u.ranged) out.push(["Jarak jauh", "Menembak dari belakang barisan"]);
  if (u.splash) out.push(["Serangan area", "Mengenai musuh di sekitar sasaran"]);
  if (u.slow) out.push(["Pelambat", `Musuh melambat ${u.slow} detik`]);
  if (u.explode) out.push(["Meledak", "Sekali pakai, ledakan besar saat sampai"]);
  if (u.heal) out.push(["Tabib", `Menyembuhkan kawan tiap ${u.heal.every} detik`]);
  if (u.armor) out.push(["Perisai", `Menahan ${u.armor * 100}% damage tembakan`]);
  if (u.charge) out.push(["Seruduk", `Lari kencang, hantaman pertama ${u.charge}×`]);
  if (u.siege) out.push(["Pendobrak", "Mengabaikan pasukan, hanya incar benteng"]);
  if (!out.length) out.push(["Petarung", "Maju dan menebas musuh terdekat"]);
  return out;
}

export default function CardDetail({ id, save, onChange, onClose, onOpen }: Props) {
  const { w, wide } = useStage();
  const [preview, setPreview] = useState(false);
  const [picking, setPicking] = useState(false);
  const [elite, setElite] = useState(false);
  const [burst, setBurst] = useState(0);
  const card = CARDS[id];
  const rarity = RARITY[rarityOf(id)];
  const lvl = cardLevel(save, id);
  const have = cardCopies(save, id);
  const unlocked = isUnlocked(save, id);
  const inDeck = save.deck.includes(id);
  const maxed = lvl >= MAX_CARD_LEVEL;
  const cost = upgradeCost(lvl);
  const need = copiesNeeded(lvl);
  const lack = have < need ? `Kurang ${need - have} salinan kartu` : save.gold < cost ? `Kurang ${cost - save.gold} emas` : "";

  // tiap kartu "menyapa" dengan suaranya sendiri & reset state saat ganti kartu
  useEffect(() => {
    setPreview(false);
    setPicking(false);
    setElite(false);
    sfx(card.unit ? `voice_${VOICE[card.unit.sprite] ?? card.unit.sprite}` : card.spell!.kind === "freeze" ? "freeze_cast" : card.spell!.kind === "meteor" ? "meteor_cast" : card.spell!.kind === "bless" ? "heal" : "bolt", { delay: 180 });
  }, [card]);

  const sibling = (d: number) => PLAYER_CARDS[(PLAYER_CARDS.indexOf(id) + d + PLAYER_CARDS.length) % PLAYER_CARDS.length];
  const go = (d: number) => {
    sfx("tab");
    onOpen(sibling(d));
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        sfx("click");
        if (picking) setPicking(false);
        else onClose();
      } else if (!picking && e.key === "ArrowLeft") go(-1);
      else if (!picking && e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const upgrade = () => {
    if (maxed || lack) {
      sfx("error");
      return;
    }
    if (!preview) {
      sfx("open");
      setPreview(true);
      return;
    }
    sfx("upgrade");
    onChange(upgradeCard(save, id));
    setPreview(false);
    setBurst((b) => b + 1);
  };

  const equip = () => {
    if (save.deck.length < DECK_SIZE) {
      sfx("deploy");
      onChange({ ...save, deck: [...save.deck, id] });
    } else {
      sfx("open");
      setPicking(true);
    }
  };

  const replaceSlot = (oldId: CardId) => {
    sfx("deploy");
    onChange({ ...save, deck: save.deck.map((d) => (d === oldId ? id : d)) });
    setPicking(false);
  };

  const panelW = 440;
  const demoW = wide ? w - panelW - 60 : 430;
  const demoH = wide ? 380 : 215;

  // Header bersih: tanpa tombol back/close ganda di atas, status "Dipakai" rapi di samping rarity
  const header = (
    <header className="flex shrink-0 items-center gap-2.5 text-[#fff1cc]">
      <Cost value={card.cost} size={wide ? 40 : 34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className={`truncate font-display font-extrabold leading-none ${wide ? "text-4xl" : "text-[26px]"}`}>{card.name}</h3>
          {inDeck && (
            <span className="shrink-0 rounded-md border border-[#8fd36a] bg-[#214526] px-1.5 py-0.5 font-display text-[12px] font-bold leading-none text-[#b7f08f]">
              Dipakai
            </span>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[13px]">
          <span className="rounded-[4px] px-1.5 text-white" style={{ background: rarity.color }}>{rarity.name}</span>
          <span className="truncate text-[#c9d0ea]">{card.role}</span>
        </div>
      </div>
      <div className="num shrink-0 rounded-md border-2 border-ink bg-[#202a4a] px-2.5 py-1 text-lg leading-none text-[#ffe39a] shadow-[inset_0_0_0_1px_#b98a35]">
        Lv {lvl}{preview && !maxed && <span className="text-[#8dfa7a]"> → {lvl + 1}</span>}
      </div>
      <div className="flex shrink-0 gap-1">
        <button onClick={() => go(-1)} aria-label="Kartu sebelumnya" className="btn btn-night flex h-10 w-9 items-center justify-center"><Icon name="left" size={14} /></button>
        <button onClick={() => go(1)} aria-label="Kartu berikutnya" className="btn btn-night flex h-10 w-9 items-center justify-center"><Icon name="right" size={14} /></button>
      </div>
    </header>
  );

  const matchup = card.good && (
    <section className="panel shrink-0 overflow-hidden p-0">
      <div className="grid h-full grid-cols-2 divide-x-2 divide-[#cdb078]/80">
        {/* Unggul lawan */}
        <div className="flex flex-col justify-center bg-[linear-gradient(135deg,rgba(76,154,51,0.14),transparent_72%)] px-3 py-2 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink bg-[#3b822a] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
              <svg viewBox="0 0 12 12" className="h-3 w-3 fill-[#f6ffe8]" aria-hidden>
                <path d="M6 1.5 11 7H7.8v3.5H4.2V7H1L6 1.5Z" />
              </svg>
            </span>
            <span className="font-display text-[15px] font-extrabold text-[#2a6219]">
              Unggul lawan
            </span>
          </div>
          <p className="mt-1 pl-[26px] text-[13px] font-bold leading-snug text-ink/90">
            {card.good}
          </p>
        </div>

        {/* Lemah lawan */}
        <div className="flex flex-col justify-center bg-[linear-gradient(135deg,rgba(185,58,46,0.14),transparent_72%)] px-3 py-2 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink bg-[#9c2b22] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
              <svg viewBox="0 0 12 12" className="h-3 w-3 fill-[#fff0ed]" aria-hidden>
                <path d="M6 10.5 1 5h3.2V1.5h3.6V5H11l-5 5.5Z" />
              </svg>
            </span>
            <span className="font-display text-[15px] font-extrabold text-[#8f251f]">
              Lemah lawan
            </span>
          </div>
          <p className="mt-1 pl-[26px] text-[13px] font-bold leading-snug text-ink/90">
            {card.bad}
          </p>
        </div>
      </div>
    </section>
  );

  const lorePanel = card.lore && (
    <section className="panel flex shrink-0 items-center gap-3 px-3 py-2.5">
      <div className="shrink-0 drop-shadow-[0_4px_6px_rgba(36,21,12,0.3)]">
        <CardFace
          id={id}
          w={wide ? 72 : 62}
          level={lvl}
          locked={!unlocked}
          elite={elite}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="h-[2px] w-3 rounded-full bg-gold-dark/60" />
          <h4 className="font-display text-[15px] font-extrabold uppercase tracking-wider text-wood">
            Cerita
          </h4>
          <span className="h-[2px] flex-1 rounded-full bg-parch-deep/80" />
        </div>
        <p className="mt-1 font-body text-[13.5px] font-medium italic leading-[1.35] text-ink/90">
          “{card.lore}”
        </p>
      </div>
    </section>
  );

  const eliteBar = (
    <button
      type="button"
      onClick={() => {
        sfx(elite ? "click" : "open");
        setElite((e) => !e);
      }}
      aria-pressed={elite}
      className={`flex w-full shrink-0 items-center justify-between gap-2.5 rounded-[10px] border-2 px-3 py-2 text-left transition-all ${
        elite
          ? "border-[#f2b83b] bg-[linear-gradient(110deg,#3b1d5e_0%,#5b21b6_58%,#2b1745_100%)] text-[#fff3d1] shadow-[0_0_16px_rgba(168,85,247,0.45),inset_0_0_0_1.5px_rgba(242,184,59,0.7)]"
          : "border-ink bg-[linear-gradient(#293660,#161e36)] text-[#f6e8c2] shadow-[inset_0_0_0_1.5px_#b98a35]"
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-display text-[12px] font-extrabold uppercase leading-none ${
              elite
                ? "bg-[#f2b83b] text-ink"
                : "bg-white/10 text-[#ffe39a]"
            }`}
          >
            {elite ? "★ Elit Aktif" : "Mode Elit"}
          </span>
          <span className="font-display text-[14px] font-bold leading-none text-[#ffe39a]">
            Tiap main ke-{ELITE_CHARGE + 1}
          </span>
        </div>
        <div className={`mt-1 text-[12px] leading-tight ${elite ? "text-[#f3e8ff]" : "text-[#c9d0ea]"}`}>
          {elite
            ? "+45% Nyawa, Serangan, Pemulihan & Ledakan" + (card.unit ? " · Ukuran +18%" : "") + " · Jeda, jarak & laju tetap"
            : "Ketuk untuk uji +45% stat di arena & tabel ini"}
        </div>
      </div>

      {/* Visual toggle switch */}
      <span
        className={`relative flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-ink p-0.5 transition-colors ${
          elite ? "bg-[#f2b83b]" : "bg-[#111626]"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full border border-ink bg-white shadow-sm transition-transform ${
            elite ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );

  const powers = (
    <section className="panel shrink-0 p-3">
      <h4 className="font-display text-xl font-extrabold leading-none">Kekuatan</h4>
      <ul className="mt-2 space-y-1">
        {powersOf(id).map(([name, desc]) => (
          <li key={name} className="flex items-baseline gap-2 text-[14px] leading-tight">
            <span className="mt-0.5 h-2 w-2 shrink-0 rotate-45 bg-blood" />
            <span><b className="font-display text-[17px] font-extrabold">{name}.</b> {desc}</span>
          </li>
        ))}
      </ul>
    </section>
  );

  const mult = elite ? ELITE_BOOST : 1;

  const stats = (
    <section
      className={`panel shrink-0 px-3 py-2.5 transition-all ${
        elite
          ? "!border-[#7c3aed] shadow-[inset_0_0_0_3px_#f5e8ff,inset_0_0_0_4.5px_#c084fc,0_0_18px_rgba(147,51,234,0.32),0_8px_24px_rgba(0,0,0,0.4)]"
          : ""
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <h4 className="font-display text-[17px] font-extrabold leading-none text-ink">
          Statistik
        </h4>
        {elite && (
          <span className="rounded border border-[#6b21a8] bg-[linear-gradient(90deg,#6b21a8,#9333ea)] px-1.5 py-0.5 font-num text-[11px] leading-none text-[#ffe89a]">
            ELIT ×1,45
          </span>
        )}
      </div>

      {statsOf(id).map((st) => {
        const baseLvl = st.scales ? Math.round(st.base * cardPower(lvl)) : st.base;
        const now = st.scales ? Math.round(st.base * cardPower(lvl) * mult) : st.base;
        const eliteGain = elite && st.scales ? now - baseLvl : 0;
        const next = st.scales && !maxed ? Math.round(st.base * cardPower(lvl + 1) * mult) : now;
        const gain = next - now;
        const ratio = (v: number) => Math.min(1, st.fill ? st.fill(v) : v / st.max);

        return (
          <div
            key={st.label}
            className={`flex items-center gap-2 rounded-md px-1 py-[3px] text-[14px] transition-colors ${
              preview && gain
                ? "bg-[#d6f0b4]"
                : elite && st.scales
                  ? "bg-[linear-gradient(90deg,rgba(147,51,234,0.12),rgba(242,184,59,0.16))]"
                  : ""
            }`}
          >
            <Icon name={st.icon} size={18} />
            <span className="w-[82px] shrink-0 leading-none">{st.label}</span>
            <div className="flex h-3 flex-1 gap-[2px]">
              {Array.from({ length: 12 }, (_, i) => {
                const baseOn = i < Math.round(ratio(baseLvl) * 12);
                const eliteOn = elite && st.scales && !baseOn && i < Math.round(ratio(now) * 12);
                const on = i < Math.round(ratio(now) * 12);
                const plus = preview && gain > 0 && !on && i < Math.ceil(ratio(next) * 12);
                return (
                  <span
                    key={i}
                    className={`h-full flex-1 -skew-x-12 rounded-[1px] ${
                      eliteOn
                        ? "bg-[linear-gradient(#f2b83b,#9333ea)]"
                        : baseOn
                          ? elite && st.scales
                            ? "bg-[#7c3aed]"
                            : "bg-[#a4571c]"
                          : plus
                            ? "bg-[#4a9e2f]"
                            : "bg-ink/15"
                    }`}
                  />
                );
              })}
            </div>
            <span
              className={`num shrink-0 text-right leading-none ${
                preview && gain > 0 ? "w-[92px]" : eliteGain > 0 ? "w-[96px]" : "w-[74px]"
              } ${elite && st.scales ? "text-[#5b21b6]" : ""}`}
            >
              {st.show ? st.show(now) : now}
              {preview && gain > 0 ? (
                <span className="text-[#2c7d16]"> +{gain}</span>
              ) : eliteGain > 0 ? (
                <span className="text-[11px] text-[#9c6a18]"> (+{eliteGain})</span>
              ) : null}
            </span>
          </div>
        );
      })}
      {preview && !maxed && inDeck && (
        <div className="mt-1 text-center text-[13px] text-[#2c6b17]">HP bentengmu juga naik +{Math.round(180 / save.deck.length)}</div>
      )}
    </section>
  );

  const backBtn = (
    <button
      onClick={onClose}
      data-sfx="click"
      aria-label="Kembali"
      title="Kembali (Esc)"
      className="btn btn-night flex h-[54px] shrink-0 items-center justify-center gap-1.5 px-3.5 text-lg"
    >
      <Icon name="left" size={18} />
      {wide && <span>Kembali</span>}
    </button>
  );

  const actions = !unlocked ? (
    <div className="shrink-0">
      <div className="mb-2 flex justify-end">
        <div className="shrink-0"><Gold value={save.gold} /></div>
      </div>
      <div className="flex items-center gap-2 pb-1">
        {backBtn}
        <div className="plate flex h-[54px] flex-1 items-center justify-center gap-2 px-3 font-display text-lg font-bold leading-tight">
          <Icon name="lock" size={22} /> Terbuka di stage {UNLOCK_AT[id]}
        </div>
      </div>
    </div>
  ) : (
    <div className="shrink-0">
      <div className="mb-2 flex items-center gap-2.5">
        <div className="min-w-0 flex-1"><CopyBar have={have} level={lvl} /></div>
        <div className="shrink-0"><Gold value={save.gold} /></div>
      </div>
      {lack && !maxed && <div className="mb-1 text-center text-[13px] text-[#ff9a88]">{lack}. Dapatkan dari stage dan peti.</div>}
      <div className="flex items-center gap-2 pb-1">
        {backBtn}
        {!inDeck && !preview && (
          <button onClick={equip} className="btn btn-blue flex h-[54px] shrink-0 items-center justify-center px-4 text-xl">
            Pakai
          </button>
        )}
        <button
          onClick={upgrade}
          disabled={maxed || !!lack}
          className={`btn shine flex h-[54px] flex-1 items-center justify-center gap-2.5 px-3 py-1 leading-tight ${preview ? "btn-green" : ""}`}
        >
          <span className="flex items-center gap-1.5 text-[20px]">
            {maxed ? "Level maksimal" : preview ? "Konfirmasi" : <><Icon name="up" size={22} /> Tingkatkan</>}
          </span>
          {!maxed && <span className="num flex items-center gap-1 text-base"><Icon name="coin" size={18} /> {cost}</span>}
        </button>
        {preview && (
          <button onClick={() => setPreview(false)} className="btn btn-parch h-[54px] shrink-0 px-3 text-base">
            Batal
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="pop absolute inset-0 z-30 bg-[radial-gradient(circle_at_40%_30%,#33457a,#141a30_75%)]"
      onClick={() => {
        sfx("click");
        onClose();
      }}
    >
      <div className="relative h-full w-full" onClick={(e) => e.stopPropagation()}>
        {wide ? (
          <div className="flex h-full gap-5 p-5">
            <div className="flex min-w-0 flex-col gap-3.5" style={{ width: demoW }}>
              {header}
              <DemoArena id={id} level={lvl} width={demoW} height={demoH} elite={elite} />
              <div className={`grid min-w-0 items-stretch gap-3 ${matchup ? "grid-cols-[1.25fr_1fr]" : "grid-cols-1"}`}>
                {lorePanel}
                {matchup}
              </div>
            </div>
            <div className="flex min-h-0 flex-col gap-3" style={{ width: panelW }}>
              {eliteBar}
              {powers}
              {stats}
              <div className="mt-auto">{actions}</div>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col gap-2.5 p-2.5">
            {header}
            <DemoArena id={id} level={lvl} width={demoW} height={demoH} elite={elite} />
            <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pb-3.5">
              {eliteBar}
              {stats}
              {powers}
              {matchup}
              {lorePanel}
            </div>
            {actions}
          </div>
        )}

        {/* Modal tukar 1-ketukan saat menekan Pakai di dek penuh */}
        {picking && (
          <Modal onClose={() => setPicking(false)}>
            <h3 className="font-display text-2xl font-extrabold">Tukar pasukan</h3>
            <p className="mt-0.5 text-sm">Pilih kartu di pasukan untuk diganti dengan <b>{card.name}</b></p>
            <div className="mt-3 grid grid-cols-3 justify-items-center gap-2.5">
              {save.deck.map((d) => (
                <button
                  key={d}
                  onClick={() => replaceSlot(d)}
                  className="group flex flex-col items-center rounded-xl p-1 transition-transform hover:-translate-y-1 active:scale-95"
                >
                  <div className="rounded-xl ring-2 ring-transparent transition group-hover:ring-gold">
                    <CardFace id={d} w={82} level={cardLevel(save, d)} />
                  </div>
                </button>
              ))}
            </div>
            <button onClick={() => setPicking(false)} className="btn btn-parch mt-4 w-full py-2 text-lg">
              Batal
            </button>
          </Modal>
        )}

        {burst > 0 && (
          <div key={burst} className="banner pointer-events-none absolute inset-x-0 top-[120px] flex flex-col items-center">
            <CardFace id={id} w={140} level={lvl} elite />
            <div className="outline-text mt-2 font-display text-5xl font-extrabold !text-gold">Naik level!</div>
          </div>
        )}
      </div>
    </div>
  );
}
