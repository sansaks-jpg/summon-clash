// Panduan "Cara Main" (bisa dibuka kapan saja) dan penjelasan fitur baru tiap stage.
import { useEffect, useState, type ReactNode } from "react";
import { CloseButton, Icon, Modal, type IconName } from "./bits";

function Row({ icon, title, children }: { icon?: IconName; title: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 rounded-lg border-2 border-ink bg-parch-light px-2.5 py-2">
      {icon && <Icon name={icon} size={24} className="mt-0.5" />}
      <span className="min-w-0 leading-snug">
        <b className="block font-display text-[18px] font-extrabold leading-tight">{title}</b>
        <span className="text-[14px]">{children}</span>
      </span>
    </li>
  );
}

function Num({ n, title, children }: { n: number | string; title: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 rounded-lg border-2 border-ink bg-parch-light px-2.5 py-2">
      <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-gold text-[15px]">{n}</span>
      <span className="min-w-0 leading-snug">
        <b className="block font-display text-[18px] font-extrabold leading-tight">{title}</b>
        <span className="text-[14px]">{children}</span>
      </span>
    </li>
  );
}

export const GUIDE_STAGES = 3;

const PAGES: { title: string; body: ReactNode }[] = [
  {
    title: "Alur permainan",
    body: (
      <>
        <Num n={1} title="Tekan Main di Beranda">Kamu langsung masuk ke stage yang sedang kamu hadapi.</Num>
        <Num n={2} title="Hancurkan benteng lawan">Bentengmu biru di kiri, benteng lawan merah di kanan.</Num>
        <Num n={3} title="Menang, lalu ambil hadiah">Pilih 1 kartu. Stage berikutnya terbuka.</Num>
        <Num n={4} title="Perkuat pasukan">Buka menu Kartu untuk menaikkan level dan mengganti kartu.</Num>
        <Row icon="pause" title="Kalau waktu habis">Benteng dengan sisa darah lebih banyak menang. Jika selisihnya tipis, waktu ditambah 45 detik.</Row>
      </>
    ),
  },
  {
    title: "Cara mengirim pasukan",
    body: (
      <>
        <Num n={1} title="Lihat kristalmu">Bar biru di bawah terisi sendiri. Angka di pojok kartu adalah harganya.</Num>
        <Num n={2} title="Pilih kartu">Ketuk kartu yang menyala. Kartu yang gelap belum cukup kristal.</Num>
        <Num n={3} title="Ketuk jalur atas atau bawah">Atau seret kartu langsung ke jalur. Pasukan jalan dan menyerang sendiri.</Num>
        <Row icon="star" title="Mantra (Meteor, Beku)">Ketuk tepat di kumpulan musuh yang ingin dikenai.</Row>
        <Row icon="shield" title="Di komputer">Tombol 1–4 pilih kartu, W atau S pilih jalur, klik kanan batal, Esc jeda.</Row>
      </>
    ),
  },
  {
    title: "Tombol di pertempuran",
    body: (
      <>
        <Row icon="sword" title="Serbu / Tahan / Mundur (stage 2)">Serbu maju terus. Tahan menunggu di depan bentengmu. Mundur kembali dan memulihkan diri.</Row>
        <Row icon="gem" title="Penambang (stage 2)">Bayar kristal sekali, pengisian kristal jadi lebih cepat.</Row>
        <Row icon="crown" title="Jurus hero">Tombol bulat bergambar hero. Tekan saat amarah sudah 100%.</Row>
        <Row icon="up" title="Altar (stage 3)">Tempatkan pasukan di tengah arena untuk merebutnya: kristal +35%.</Row>
        <Row icon="coin" title="Peti jatuh (stage 4)">Ketuk peti sebelum hilang untuk mendapat bonus.</Row>
        <Row icon="star" title="Kartu ELIT">Mainkan kartu yang sama 2 kali, yang ke-3 jauh lebih kuat.</Row>
      </>
    ),
  },
  {
    title: "Stage dan Bab",
    body: (
      <>
        <p className="text-[14px] leading-snug">1 Bab berisi 10 stage. Selesaikan berurutan. Di Peta, stage biru adalah giliranmu, kuning sudah menang, abu-abu belum terbuka.</p>
        <Num n="3·9" title="Serbuan Kilat">Waktu singkat, benteng rapuh, kristal deras.</Num>
        <Num n={5} title="Panglima Elit">Lawan lebih kuat, hadiah kartu lebih banyak.</Num>
        <Num n={6} title="Berburu Harta">Peti sering jatuh, emas 2x.</Num>
        <Num n={10} title="Bos Bab">Kalahkan Raja Iblis untuk membuka bab berikutnya.</Num>
        <Row icon="shield" title="Kalau kalah">Ulangi stage itu. Bentengmu dan kristal awal diberi tambahan (maksimal 3 tingkat).</Row>
      </>
    ),
  },
  {
    title: "Bintang, hadiah, kartu",
    body: (
      <>
        <Row icon="star" title="Bintang">1 bintang: menang. 2 bintang: benteng sisa 50% lebih. 3 bintang: sisa 85% lebih.</Row>
        <Row icon="crown" title="Peti Mahkota">Tiap bintang jadi 1 mahkota. Kumpulkan 6 untuk membuka peti.</Row>
        <Row icon="up" title="Naik level kartu">Butuh salinan kartu dan emas. Di menu Kartu, ketuk kartunya lalu Tingkatkan.</Row>
        <Row icon="cards" title="Ganti isi pasukan">Di menu Kartu, ketuk kartu cadangan, tekan Pakai, lalu ketuk kartu yang diganti.</Row>
        <Row icon="coin" title="Peti harian">Gratis sekali sehari di Beranda, mulai stage 2.</Row>
      </>
    ),
  },
  {
    title: "Arena hidup & Menara",
    body: (
      <>
        <Row icon="coin" title="Goblin Emas">Muncul tiba-tiba. Tumbangkan sebelum kabur untuk emas tambahan.</Row>
        <Row icon="sword" title="Serbuan dan Murka">Lawan mengirim gelombang, dan mengamuk saat bentengnya tinggal separuh. Sisakan kristal!</Row>
        <Row icon="star" title="Tantangan stage">Target tambahan berhadiah emas. Ulangi stage lama untuk menuntaskannya.</Row>
        <Row icon="crown" title="Menara Abadi">Terbuka setelah stage 4. Pilih berkah tiap lantai dan kejar rekor setinggi mungkin.</Row>
        <Row icon="cards" title="Misi harian">Tiga misi baru tiap hari, plus kalender hadiah.</Row>
      </>
    ),
  },
];

export default function Guide({ start = 0, onClose, onPractice }: { start?: number; onClose: () => void; onPractice?: () => void }) {
  const [page, setPage] = useState(start);
  const last = page === PAGES.length - 1;

  useEffect(() => {
    // tahap capture: tombol tidak diteruskan ke pertempuran di belakang panduan
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") return e.stopPropagation();
      e.stopPropagation();
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setPage((p) => Math.min(PAGES.length - 1, p + 1));
      else if (e.key === "ArrowLeft") setPage((p) => Math.max(0, p - 1));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50">
      <Modal onClose={onClose}>
        <CloseButton onClick={onClose} />
        <div className="text-[13px] font-extrabold text-blood">Cara Main · {page + 1}/{PAGES.length}</div>
        <h2 className="px-8 font-display text-[28px] font-extrabold leading-tight">{PAGES[page].title}</h2>
        <ul key={page} className="scroll-y mt-3 min-h-0 flex-1 space-y-2 pr-1 text-left">{PAGES[page].body}</ul>
        <div className="mt-2 flex justify-center gap-1">
          {PAGES.map((p, i) => (
            <button key={p.title} onClick={() => setPage(i)} aria-label={`Halaman ${i + 1}: ${p.title}`} aria-current={i === page} className="p-1.5">
              <span className={`block h-2.5 rounded-full border border-ink ${i === page ? "w-6 bg-blood" : "w-2.5 bg-parch-deep"}`} />
            </button>
          ))}
        </div>
        <div className="mt-1 flex gap-3 pb-1.5">
          <button onClick={() => setPage(page - 1)} disabled={page === 0} className="btn btn-parch flex-1 py-2 text-lg">Kembali</button>
          <button onClick={() => (last ? onClose() : setPage(page + 1))} className="btn btn-green flex-1 py-2 text-lg">{last ? "Selesai" : "Lanjut"}</button>
        </div>
        {onPractice && (
          <button onClick={onPractice} className="mt-2 text-[14px] font-extrabold text-royal underline">Coba latihan interaktif</button>
        )}
      </Modal>
    </div>
  );
}

const TIPS: Record<number, ReactNode> = {
  2: (
    <>
      <Row icon="gem" title="Penambang">Tombol di kiri bawah. Bayar kristal sekali, pengisian jadi 20% lebih cepat per penambang.</Row>
      <Row icon="sword" title="Serbu">Pasukan maju menyerang (bawaan).</Row>
      <Row icon="shield" title="Tahan">Pasukan menunggu di depan bentengmu. Kumpulkan dulu, lalu Serbu.</Row>
      <Row icon="left" title="Mundur">Pasukan kembali ke benteng dan memulihkan diri.</Row>
    </>
  ),
  3: (
    <>
      <Num n={1} title="Kirim pasukan ke tengah">Altar Kristal ada di antara dua jalur.</Num>
      <Num n={2} title="Tunggu lingkarannya penuh">Pasukanmu harus lebih banyak daripada lawan di dekat altar.</Num>
      <Num n={3} title="Kristal terisi +35%">Berlaku sampai lawan merebutnya.</Num>
    </>
  ),
  4: (
    <>
      <Num n={1} title="Peti turun di jalur">Muncul sesekali selama pertempuran.</Num>
      <Num n={2} title="Ketuk petinya">Cepat, peti hilang setelah beberapa detik.</Num>
      <Num n={3} title="Dapat bonus">Kristal, bom, pemulihan, atau amarah.</Num>
    </>
  ),
};

export const hasTip = (level: number) => level in TIPS;

export function NewFeature({ level, onClose }: { level: number; onClose: () => void }) {
  return (
    <Modal>
      <div className="text-[13px] font-extrabold text-blood">Baru di stage {level}</div>
      <h2 className="font-display text-[28px] font-extrabold leading-tight">{level === 2 ? "Penambang dan komando" : level === 3 ? "Altar Kristal" : "Peti dari langit"}</h2>
      <ul className="scroll-y mt-3 min-h-0 space-y-2 pr-1 text-left">{TIPS[level]}</ul>
      <button onClick={onClose} className="btn btn-green mb-1.5 mt-4 w-full shrink-0 py-2 text-2xl">Mulai bertempur</button>
    </Modal>
  );
}
