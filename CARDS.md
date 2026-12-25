# Kartu & Musuh Ekspansi

## Kartu pemain baru
| Kartu | Kristal | Terbuka setelah stage | Mekanik |
|---|---|---|---|
| Landak Duri | 3 | 7 | Memantulkan 70% pukulan jarak dekat |
| Gelondong (mantra) | 2 | 9 | Menggelinding 160 langkah, melukai & mendorong pasukan darat |
| Meriam Berang | 4 | 11 | Bangunan 28 detik; memancing Golem/Pendobrak; hanya sasaran darat |
| Monyet Bumerang | 4 | 13 | Lemparan menembus seluruh barisan |
| Hujan Berkah (mantra) | 3 | 15 | Pulihkan area + hapus racun, kutukan, jaring, beku |
| Ular Bisa | 3 | 16 | Racun 4 detik: tembus perisai, hentikan pemulihan |
| Biksu Panda | 4 | 18 | Pukulan ke-3 mementalkan + pusing |
| Ayam Genderang | 4 | 19 | Aura: kawan di jalur yang sama 35% lebih cepat |
| Petir Cabang (mantra) | 4 | 21 | Menyambar 3 musuh ber-HP terbesar + setrum |
| Rakun Ninja | 3 | 22 | Melompat ke penembak belakang, tikaman pertama 2x |
| Beruang Amuk | 5 | 24 | HP < 50%: serang 1,7x lebih cepat, +20% damage |
| Pusaran (mantra) | 3 | 26 | Menyedot musuh jadi satu (kombo dengan Meteor) |
| Burung Phoenix | 6 | 28 | Terbang; sekali jadi telur lalu bangkit 60% HP (telur bisa dipecah) |

## Musuh baru
| Musuh | Muncul | Mekanik | Cara lawan |
|---|---|---|---|
| Goblin Perisai | 4 | Perisai menyerap damage sebelum HP | Ular Bisa, keroyok |
| Goblin Pelempar Bom | 6 | Lemparan area jarak jauh | Rakun, jangan menumpuk |
| Lendir Besar | 5 | Pecah jadi 2 Lendir Kecil | Serangan area |
| Orc Penabuh | 6 | Aura mempercepat lawan 25% | Petir |
| Laba-laba Jaring | 7 | Ludah ke-2 mengikat dengan jaring | Hujan Berkah |
| Tikus Tanah Penggali | 9 | Jalan di bawah tanah (kebal), muncul di belakang | Sisakan penjaga |
| Hantu Lentera | 11 | Berkala tak bisa disentuh (dan tak menyerang) | Tunggu muncul |
| Vampir Bangsawan | 12 | Menghisap 60% damage jadi HP | Keroyok, racun |
| Nenek Kutukan | 13 | Kutukan: damage sasaran -40% | Hujan Berkah |
| Yeti Puncak | 14 | Hantaman ke-3 membekukan area | Serang dari jauh |

## Bos (bergiliran tiap bab)
| Bos | Stage | Mekanik |
|---|---|---|
| Raja Iblis | 10, 50, ... | Hantaman area (bos lama) |
| Raja Lendir | 20 | Pecah jadi 2 Lendir Besar, lalu 4 Lendir Kecil |
| Ratu Laba-laba | 30 | Menetaskan anak tiap 5,5 detik + jaring |
| Naga Tulang | 40 | Terbang, semburan gelap area |

## Panglima baru
Kapten Tameng, Tuan Lendir, Nyai Arak, Tok Gali, Nyonya Kelam, Si Salju.

## Mencoba cepat
Pengaturan → **Mode uji: buka semua kartu**. Daftar musuh ada di menu Kartu → **Buku Musuh**.

## Mengatur angka
Statistik kartu baru: `src/game/expansion.ts`. Jadwal terbuka & panglima: `src/game/data.ts`.
