export type PromptCategory =
  | 'Marketing UMKM'
  | 'Konten Sosmed'
  | 'Email & Copywriting'
  | 'Riset Produk';

export type PromptTier = 'free' | 'premium';

export interface PromptVariable {
  key: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  multiline?: boolean;
}

export interface PromptTemplateItem {
  id: string;
  title: string;
  category: PromptCategory;
  tier: PromptTier;
  summary: string;
  modelHint: string;
  teaserBullets?: string[];
  variables: PromptVariable[];
  template: string;
}

export const PROMPT_CATEGORIES: PromptCategory[] = [
  'Marketing UMKM',
  'Konten Sosmed',
  'Email & Copywriting',
  'Riset Produk',
];

export const PROMPT_LIBRARY: PromptTemplateItem[] = [
  {
    id: 'umkm-promo-caption',
    title: 'Caption Promo WhatsApp & Instagram UMKM',
    category: 'Marketing UMKM',
    tier: 'free',
    summary: 'Ubah info singkat produk menjadi caption promosi persuasif yang ramah, jelas, dan siap kirim ke status WA atau Instagram.',
    modelHint: 'Cocok untuk Gemini, ChatGPT, Claude',
    variables: [
      {
        key: 'nama_produk',
        label: 'Nama Produk / Layanan',
        placeholder: 'Contoh: Paket Website UMKM Siap Jualan',
        defaultValue: 'Kopi Susu Gula Aren Botol 500ml',
      },
      {
        key: 'target_audiens',
        label: 'Target Pembeli',
        placeholder: 'Contoh: Pekerja kantoran usia 22-35 tahun',
        defaultValue: 'Mahasiswa dan pekerja muda di perkotaan',
      },
      {
        key: 'keunggulan',
        label: 'Keunggulan Utama',
        placeholder: 'Contoh: Tanpa bahan pengawet, tahan 5 hari di kulkas',
        defaultValue: 'Biji arabika segar, manis pas, siap minum tanpa repot',
      },
      {
        key: 'promo',
        label: 'Penawaran / Promo',
        placeholder: 'Contoh: Diskon 15% hingga akhir minggu',
        defaultValue: 'Promo bundling 2 botol lebih hemat Rp10.000 minggu ini',
      },
    ],
    template: `Bertindaklah sebagai copywriter spesialis UMKM Indonesia yang hangat, lugas, dan persuasif.

Buat 3 variasi caption promosi siap pakai untuk produk berikut:
- Nama produk: {{nama_produk}}
- Target pembeli: {{target_audiens}}
- Keunggulan utama: {{keunggulan}}
- Promo saat ini: {{promo}}

Format jawaban:
1. Variasi 1 (Gaya ramah untuk Status WhatsApp, maksimal 50 kata)
2. Variasi 2 (Gaya storytelling singkat untuk Instagram Feed)
3. Variasi 3 (Gaya langsung ke manfaat untuk Broadcast WA)

Aturan penting:
- Gunakan bahasa Indonesia yang natural dan tidak kaku.
- Sertakan 1 ajakan bertindak (CTA) yang jelas di akhir setiap caption.
- Hindari klaim berlebihan atau bahasa yang terdengar seperti iklan spam.`,
  },
  {
    id: 'sosmed-carousel-7slide',
    title: 'Kerangka Konten Carousel Edukasi 7 Slide',
    category: 'Konten Sosmed',
    tier: 'free',
    summary: 'Susun naskah carousel edukatif yang memancing simpan (save) dan komentar tanpa terkesan menggurui.',
    modelHint: 'Cocok untuk Instagram & LinkedIn',
    variables: [
      {
        key: 'topik',
        label: 'Topik Utama',
        placeholder: 'Contoh: Cara menentukan harga jual agar tidak rugi',
        defaultValue: 'Kesalahan mengatur gaji pertama yang sering tidak disadari',
      },
      {
        key: 'audiens',
        label: 'Target Audiens',
        placeholder: 'Contoh: Pemilik usaha kuliner pemula',
        defaultValue: 'Gen Z dan karyawan muda',
      },
      {
        key: 'cta_tujuan',
        label: 'Tujuan / Ajakan Akhir',
        placeholder: 'Contoh: Simpan postingan atau klik link kalkulator gratis',
        defaultValue: 'Simpan postingan ini dan coba kalkulator alokasi gaji di bio',
      },
    ],
    template: `Kamu adalah content strategist media sosial yang ahli membuat konten edukatif singkat dan mudah dipahami.

Susun naskah carousel 7 slide dengan detail:
- Topik: {{topik}}
- Target audiens: {{audiens}}
- CTA akhir: {{cta_tujuan}}

Struktur tiap slide:
- Slide 1 (Hook): Judul tajam maksimal 9 kata + subjudul pancingan.
- Slide 2 (Masalah): Gambaran situasi nyata yang sering dialami audiens.
- Slide 3–5 (Inti Solusi): 3 poin praktis (masing-masing maksimal 25 kata + 1 contoh singkat).
- Slide 6 (Ringkasan Cepat): Checklist 3 langkah yang bisa dilakukan hari ini.
- Slide 7 (Penutup & CTA): Kalimat penguat + ajakan {{cta_tujuan}}.

Tambahkan juga 1 saran caption pendek dan 5 hashtag relevan di bagian bawah.`,
  },
  {
    id: 'email-follow-up-wa',
    title: 'Pesan Follow-Up Halus untuk Calon Pembeli',
    category: 'Email & Copywriting',
    tier: 'free',
    summary: 'Tulis ulang pesan tindak lanjut untuk prospek yang sudah bertanya harga namun belum melakukan pembayaran.',
    modelHint: 'Cocok untuk WhatsApp & Email',
    variables: [
      {
        key: 'nama_produk',
        label: 'Produk yang Ditanyakan',
        placeholder: 'Contoh: E-Book Keuangan Gen Z',
        defaultValue: 'E-Course Optimasi Bisnis UMKM',
      },
      {
        key: 'kendala',
        label: 'Perkiraan Keraguan Pembeli',
        placeholder: 'Contoh: Belum yakin sempat belajar atau cocok untuk pemula',
        defaultValue: 'Masih membandingkan harga dan bertanya apakah cocok untuk pemula',
      },
      {
        key: 'nilai_tambah',
        label: 'Jaminan / Bonus Tambahan',
        placeholder: 'Contoh: Akses selamanya + template siap pakai',
        defaultValue: 'Akses selamanya, update materi gratis, dan grup konsultasi awal',
      },
    ],
    template: `Bertindaklah sebagai customer relation officer yang sopan, empatik, dan tidak memaksa.

Buatkan 3 tahap pesan follow-up WhatsApp untuk calon pembeli yang belum melanjutkan checkout:
- Produk yang diminati: {{nama_produk}}
- Kemungkinan keraguan: {{kendala}}
- Nilai tambah utama: {{nilai_tambah}}

Susun menjadi:
1. Follow-up Hari ke-1 (Pengingat ringan + tanyakan kendala)
2. Follow-up Hari ke-3 (Bantu menjawab keraguan "{{kendala}}" + tekankan {{nilai_tambah}})
3. Follow-up Hari ke-7 (Pesan penutup ramah tanpa tekanan)

Setiap pesan maksimal 4 kalimat, hangat, gunakan sapaan [Nama], dan jangan terlihat mendesak.`,
  },
  {
    id: 'riset-persona-pembeli',
    title: 'Analisis Masalah & Persona Pembeli Produk',
    category: 'Riset Produk',
    tier: 'free',
    summary: 'Petakan keluhan utama, bahasa yang sering dipakai, dan pemicu keputusan beli sebelum meluncurkan produk.',
    modelHint: 'Cocok untuk Riset & Validasi Ide',
    variables: [
      {
        key: 'ide_produk',
        label: 'Ide Produk / Jasa',
        placeholder: 'Contoh: Jasa pembuatan landing page UMKM',
        defaultValue: 'Template pembukuan keuangan sederhana untuk UMKM kuliner',
      },
      {
        key: 'segmen',
        label: 'Segmen Pasar',
        placeholder: 'Contoh: Pemilik warung kopi & katering rumahan',
        defaultValue: 'Pemilik usaha makanan rumahan dengan omzet 5-30 juta/bulan',
      },
      {
        key: 'kisaran_harga',
        label: 'Kisaran Harga Jual',
        placeholder: 'Contoh: Rp99.000 - Rp149.000',
        defaultValue: 'Rp79.000 - Rp129.000',
      },
    ],
    template: `Berperanlah sebagai product researcher berpengalaman di pasar UMKM Indonesia.

Lakukan analisis persona pembeli yang tajam untuk rencana produk berikut:
- Ide produk: {{ide_produk}}
- Target segmen: {{segmen}}
- Perkiraan harga: {{kisaran_harga}}

Sajikan hasil dalam format tabel & poin terstruktur:
1. Profil Singkat Persona (kebiasaan harian & perangkat yang paling sering dipakai)
2. 5 Masalah Terbesar (urutkan dari yang paling mengganggu secara finansial/waktu)
3. 5 Kalimat Keluhan Nyata (seolah-olah diucapkan langsung oleh pembeli)
4. 3 Alasan Utama Mereka Menunda Membeli + cara menjawabnya di halaman penawaran
5. Rekomendasi 3 judul produk yang terdengar lebih bernilai dan mudah dijual.`,
  },
  {
    id: 'sosmed-hook-reels',
    title: 'Generator 10 Hook Video Pendek (Reels & TikTok)',
    category: 'Konten Sosmed',
    tier: 'free',
    summary: 'Dapatkan 10 kalimat pembuka 3 detik pertama yang membuat penonton berhenti scroll dan menonton sampai selesai.',
    modelHint: 'Cocok untuk TikTok, Reels & Shorts',
    variables: [
      {
        key: 'topik_video',
        label: 'Topik Video',
        placeholder: 'Contoh: Cara hitung HPP agar promo diskon tidak rugi',
        defaultValue: 'Tips bikin landing page jualan tanpa sewa programmer mahal',
      },
      {
        key: 'gaya_bahasa',
        label: 'Gaya Bahasa',
        placeholder: 'Contoh: Santai seperti ngobrol dengan teman',
        defaultValue: 'Tegas, santai, langsung ke inti masalah',
      },
    ],
    template: `Kamu adalah scriptwriter video pendek dengan tingkat retensi tinggi.

Buatkan 10 variasi hook pembuka (durasi 2-4 detik pertama) untuk topik berikut:
- Topik video: {{topik_video}}
- Gaya bahasa: {{gaya_bahasa}}

Kelompokkan menjadi:
- 3 Hook berbasis masalah/kesalahan umum
- 3 Hook berbasis rasa penasaran & angka spesifik
- 2 Hook berbasis perbandingan "Sebelum vs Sesudah"
- 2 Hook berbasis pernyataan kontras yang jujur

Tambahkan saran teks singkat (overlay layar) untuk 3 hook terbaik.`,
  },
  {
    id: 'umkm-lp-conversion',
    title: 'Arsitektur Landing Page Konversi Tinggi (Full Framework)',
    category: 'Marketing UMKM',
    tier: 'premium',
    summary: 'Blueprint lengkap halaman penawaran dari Hero, Problem-Agitation, Social Proof, Offer Stack, hingga FAQ penangkal keraguan.',
    modelHint: 'Framework Lengkap · Akses Pembeli',
    teaserBullets: [
      'Struktur 8 seksi landing page siap tempel ke website atau Canva',
      'Prompt variasi headline A/B testing untuk meningkatkan klik CTA',
      'Penyusunan tabel FAQ dan garansi untuk menekan keraguan pembeli',
    ],
    variables: [
      {
        key: 'nama_produk',
        label: 'Nama Produk',
        placeholder: 'Contoh: Kelas Praktis Website UMKM',
        defaultValue: 'E-Course Sistem Penjualan Digital UMKM',
      },
      {
        key: 'target',
        label: 'Target Audiens',
        placeholder: 'Contoh: Pemilik usaha jasa & produk lokal',
        defaultValue: 'Pemilik brand lokal yang ingin naikkan repeat order',
      },
      {
        key: 'harga',
        label: 'Harga & Promo',
        placeholder: 'Contoh: Rp299.000 (normal Rp599.000)',
        defaultValue: 'Rp249.000 (normal Rp499.000)',
      },
      {
        key: 'bonus',
        label: 'Bonus & Garansi',
        placeholder: 'Contoh: Template WhatsApp + Grup Diskusi',
        defaultValue: 'Bonus 30 template follow-up WA dan akses update materi',
      },
    ],
    template: `Bertindaklah sebagai conversion copywriter senior. Susun naskah lengkap landing page 8 seksi untuk:
- Produk: {{nama_produk}}
- Target pembeli: {{target}}
- Harga & penawaran: {{harga}}
- Bonus & nilai tambah: {{bonus}}

Buat lengkap tiap seksi:
1. Hero Section (Eyebrow, 3 opsi Headline H1 untuk A/B test, Subheadline, Label Tombol CTA)
2. Problem & Agitation (3 titik sakit yang spesifik dan relevan)
3. Transformasi / Hasil yang Diharapkan (sebelum vs sesudah memakai produk)
4. Detail Isi & Value Stack (breakdown manfaat nyata setiap komponen)
5. Siapa yang Cocok & Tidak Cocok (filter pembeli agar tingkat kepuasan tinggi)
6. Rangkuman Penawaran ({{harga}} + {{bonus}} + alasan bertindak sekarang)
7. 5 Pertanyaan FAQ Penutup Keraguan (harga, cara akses, waktu belajar, dukungan)
8. Penutup CTA Akhir + 1 kalimat pengingat risiko rendah.`,
  },
  {
    id: 'email-launch-sequence',
    title: 'Rangkaian 5 Email / Broadcast Peluncuran Produk',
    category: 'Email & Copywriting',
    tier: 'premium',
    summary: 'Skenario kampanye peluncuran 5 hari berturut-turut: edukasi, cerita studi kasus, buka penawaran, FAQ, dan closing terakhir.',
    modelHint: 'Kampanye 5 Hari · Akses Pembeli',
    teaserBullets: [
      'Rangkaian 5 hari siap pakai untuk daftar email maupun WhatsApp Broadcast',
      'Subjek email dengan gaya rasa penasaran tanpa terasa clickbait',
      'Pola penulisan yang menjaga kepercayaan pembaca jangka panjang',
    ],
    variables: [
      {
        key: 'produk',
        label: 'Nama Produk Baru',
        placeholder: 'Contoh: Paket E-Book + Kalkulator Keuangan',
        defaultValue: 'Finansia Bundle: E-Book + Template Pelacak Gaji',
      },
      {
        key: 'manfaat_utama',
        label: 'Hasil Utama yang Dijanjikan',
        placeholder: 'Contoh: Bisa merapikan arus kas bulanan dalam 1 malam',
        defaultValue: 'Membantu menyusun pos tabungan & dana darurat dalam 15 menit',
      },
      {
        key: 'deadline',
        label: 'Batas Waktu Promo',
        placeholder: 'Contoh: Minggu pukul 23.59 WIB',
        defaultValue: 'Minggu, pukul 23.59 WIB',
      },
    ],
    template: `Bertindaklah sebagai email marketing strategist untuk brand produk digital Indonesia.

Buatkan rangkaian 5 pesan peluncuran berurutan (bisa untuk email atau WA broadcast):
- Produk: {{produk}}
- Manfaat utama: {{manfaat_utama}}
- Batas promo: {{deadline}}

Rincian per hari:
- Hari 1 (Pemanasan): Mengangkat masalah utama tanpa langsung berjualan.
- Hari 2 (Cerita & Bukti Konsep): Gambaran nyata perubahan setelah menerapkan {{manfaat_utama}}.
- Hari 3 (Pembukaan Promo): Perkenalan {{produk}}, isi paket, dan cara akses mudah.
- Hari 4 (Menjawab Keraguan): Jawab 3 keberatan tersering dengan bahasa tenang dan logis.
- Hari 5 (Pengingat Terakhir): Reminder batas promo {{deadline}} secara sopan.

Sertakan 2 alternatif subjek untuk setiap hari.`,
  },
  {
    id: 'riset-diferensiasi-kompetitor',
    title: 'Audit Kompetitor & Strategi Diferensiasi Produk',
    category: 'Riset Produk',
    tier: 'premium',
    summary: 'Bedah celah pasar dari 3 kompetitor agar produk Anda punya positioning unik dan tidak terjebak perang harga.',
    modelHint: 'Strategi Positioning · Akses Pembeli',
    teaserBullets: [
      'Matriks perbandingan value proposition & celah pasar yang belum tergarap',
      'Rumusan 1 kalimat Unique Selling Proposition (USP) yang mudah diingat',
      'Rekomendasi paket harga bertingkat (Starter, Utama, VIP)',
    ],
    variables: [
      {
        key: 'produk_anda',
        label: 'Produk Anda',
        placeholder: 'Contoh: Kelas bikin website UMKM pakai AI',
        defaultValue: 'Portal e-book interaktif dan tools bisnis untuk UMKM',
      },
      {
        key: 'kompetitor',
        label: 'Gambaran Kompetitor',
        placeholder: 'Contoh: E-book PDF statis murah, kursus video mahal',
        defaultValue: 'Penjual PDF statis tanpa tools dan agensi berbiaya jutaan',
      },
      {
        key: 'kelebihan_khusus',
        label: 'Aset / Kelebihan Unik Anda',
        placeholder: 'Contoh: Dilengkapi kalkulator langsung & panduan ringkas',
        defaultValue: 'Kombinasi panduan interaktif, kalkulator siap pakai, dan konsultasi WA',
      },
    ],
    template: `Berperanlah sebagai business strategist untuk produk digital & SaaS UMKM.

Susun dokumen analisis diferensiasi untuk:
- Produk saya: {{produk_anda}}
- Kondisi kompetitor: {{kompetitor}}
- Kekuatan unik saya: {{kelebihan_khusus}}

Sertakan:
1. Tabel Perbandingan (Dimensi: Kemudahan Pakai, Harga, Hasil Praktis, Dukungan)
2. 3 Celah Pasar yang luput dari {{kompetitor}}
3. 3 Alternatif Kalimat Positioning (USP) maksimal 15 kata yang tajam dan spesifik
4. Struktur Paket Harga 3 Tingkat (Starter, Pro, Bundling) supaya nilai rata-rata transaksi meningkat tanpa perang harga.`,
  },
];

export function renderPromptTemplate(
  template: string,
  values: Record<string, string>
): string {
  return template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, key: string) => {
    const val = values[key]?.trim();
    return val ? val : `[${key.replace(/_/g, ' ')}]`;
  });
}
