import { useEffect, useState } from "react";
import { CARDS, DECK_SIZE, MAX_CARD_LEVEL, PLAYER_CARDS, RARITY, UNLOCK_AT, cardPower, copiesNeeded, rarityOf, upgradeCost, type CardId } from "../game/data";
import { cardCopies, cardLevel, isUnlocked, upgradeCard, type Save } from "../game/save";
import { sfx } from "../game/audio";
import { CardFace, CopyBar, Cost, Icon, Modal, type IconName } from "./bits";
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
      { label: "Serangan", icon: "sword", base: s.dmg, max: 320, scales: true },
      { label: "Luas area", icon: "map", base: s.radius, max: 80, scales: false },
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
  ];
}

/** Kemampuan khusus, dijelaskan dengan bahasa sederhana. */
function powersOf(id: CardId): [string, string][] {
  const { unit: u, spell: s } = CARDS[id];
  if (s) return s.freeze ? [["Membekukan", `Lawan di area diam ${s.freeze} detik`]] : [["Hujan batu api", "Menghantam area, juga menggores benteng"]];
  if (!u) return [];
  const out: [string, string][] = [];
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
    sfx(card.unit ? `voice_${card.unit.sprite}` : `${card.spell!.kind}_cast`, { delay: 180 });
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

  const panelW = 420;
  const demoW = wide ? w - panelW - 60 : 430;
  const demoH = wide ? 470 : 230;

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
    <div className="grid shrink-0 grid-cols-2 gap-2">
      <div className="rounded-lg border-2 border-ink bg-[#dcefc0] px-2.5 py-1.5 leading-tight">
        <div className="flex items-center gap-1 font-display text-[16px] font-extrabold text-[#2c6b17]"><Icon name="up" size={16} /> Unggul lawan</div>
        <div className="text-[13px]">{card.good}</div>
      </div>
      <div className="rounded-lg border-2 border-ink bg-[#f4cfc0] px-2.5 py-1.5 leading-tight">
        <div className="flex items-center gap-1 font-display text-[16px] font-extrabold text-blood"><Icon name="up" size={16} className="rotate-180 hue-rotate-[250deg]" /> Lemah lawan</div>
        <div className="text-[13px]">{card.bad}</div>
      </div>
    </div>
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

  const stats = (
    <section className="panel shrink-0 px-3 py-2.5">
      {statsOf(id).map((st) => {
        const now = st.scales ? Math.round(st.base * cardPower(lvl)) : st.base;
        const next = st.scales && !maxed ? Math.round(st.base * cardPower(lvl + 1)) : now;
        const gain = next - now;
        const ratio = (v: number) => Math.min(1, st.fill ? st.fill(v) : v / st.max);
        return (
          <div key={st.label} className={`flex items-center gap-2 rounded-md px-1 py-[3px] text-[14px] ${preview && gain ? "bg-[#d6f0b4]" : ""}`}>
            <Icon name={st.icon} size={18} />
            <span className="w-[82px] shrink-0 leading-none">{st.label}</span>
            <div className="flex h-3 flex-1 gap-[2px]">
              {Array.from({ length: 12 }, (_, i) => {
                const on = i < Math.round(ratio(now) * 12);
                const plus = preview && gain > 0 && !on && i < Math.ceil(ratio(next) * 12);
                return <span key={i} className={`h-full flex-1 -skew-x-12 rounded-[1px] ${on ? "bg-[#a4571c]" : plus ? "bg-[#4a9e2f]" : "bg-ink/15"}`} />;
              })}
            </div>
            <span className="num w-[82px] shrink-0 text-right leading-none">
              {st.show ? st.show(now) : now}
              {preview && gain > 0 && <span className="text-[#2c7d16]"> +{gain}</span>}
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
    <div className="flex shrink-0 items-center gap-2 pb-1">
      {backBtn}
      <div className="plate flex h-[54px] flex-1 items-center justify-center gap-2 px-3 font-display text-lg font-bold leading-tight">
        <Icon name="lock" size={22} /> Terbuka di stage {UNLOCK_AT[id]}
      </div>
    </div>
  ) : (
    <div className="shrink-0">
      <div className="mb-2"><CopyBar have={have} level={lvl} /></div>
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
            <div className="flex min-w-0 flex-col gap-4" style={{ width: demoW }}>
              {header}
              <DemoArena id={id} level={lvl} width={demoW} height={demoH} />
              <div className="flex gap-3">
                <CardFace id={id} w={82} level={lvl} locked={!unlocked} />
                <div className="flex min-w-0 flex-1 flex-col justify-center">{matchup}</div>
              </div>
            </div>
            <div className="flex min-h-0 flex-col gap-3" style={{ width: panelW }}>
              {powers}
              {stats}
              <div className="mt-auto">{actions}</div>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col gap-2.5 p-2.5">
            {header}
            <DemoArena id={id} level={lvl} width={demoW} height={demoH} />
            <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
              {matchup}
              {powers}
              {stats}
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
