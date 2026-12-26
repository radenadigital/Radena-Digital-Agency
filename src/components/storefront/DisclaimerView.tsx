import { ArrowRight, Mail, MessageCircle, ShieldAlert } from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import { normalizeWhatsAppNumber } from '../../lib/formatters';

interface DisclaimerViewProps {
  settings: SiteSettings;
  onNavigate: (view: AppView) => void;
}

interface DisclaimerSection {
  id: string;
  number: string;
  title: string;
  accent: string;
  summary: string;
  points: string[];
}

const DISCLAIMER_SECTIONS: DisclaimerSection[] = [
  {
    id: 'edukasi',
    number: '01',
    title: 'Tujuan Edukasi & Informasi',
    accent: 'text-[#B91C1C]',
    summary:
      'Seluruh konten, e-book, e-course, artikel, template, pustaka prompt AI, maupun tools yang tersedia di Radena Digital disusun semata-mata untuk tujuan edukasi, referensi, dan pengembangan keterampilan digital.',
    points: [
      'Materi yang disajikan bukan merupakan nasihat keuangan, investasi, hukum, pajak, atau konsultasi profesional berlisensi.',
      'Untuk keputusan finansial atau hukum yang berdampak besar, pengguna tetap disarankan berkonsultasi dengan tenaga ahli atau perencana bersertifikat yang relevan.',
    ],
  },
  {
    id: 'bukan-instan',
    number: '02',
    title: 'Bukan Janji Hasil Instan',
    accent: 'text-[#A16207]',
    summary:
      'Radena Digital tidak menjanjikan kekayaan instan, jalan pintas, atau jaminan nominal pendapatan tertentu dari produk digital maupun panduan yang dipublikasikan.',
    points: [
      'Setiap materi dirancang sebagai peta jalan (roadmap) dan kerangka kerja bertahap yang membutuhkan konsistensi serta penyesuaian di lapangan.',
      'Hasil yang dicapai setiap individu atau UMKM dapat berbeda-beda tergantung kondisi pasar, modal, pengalaman, dan tingkat eksekusi masing-masing.',
    ],
  },
  {
    id: 'risiko',
    number: '03',
    title: 'Tanggung Jawab & Risiko Pengguna',
    accent: 'text-[#1D4ED8]',
    summary:
      'Segala bentuk keputusan pengelolaan keuangan, pemilihan instrumen investasi, pembangunan aset digital, maupun strategi bisnis yang diambil setelah membaca atau menggunakan materi kami sepenuhnya menjadi tanggung jawab pengguna.',
    points: [
      'Setiap aktivitas bisnis, investasi, dan transaksi digital memiliki risiko yang perlu dipertimbangkan secara sadar dan mandiri.',
      'Radena Digital tidak bertanggung jawab atas kerugian langsung maupun tidak langsung yang timbul dari penerapan informasi tanpa evaluasi dan pertimbangan pribadi.',
    ],
  },
  {
    id: 'kalkulator-ai',
    number: '04',
    title: 'Akurasi Simulasi, Kalkulator & Output AI',
    accent: 'text-[#B91C1C]',
    summary:
      'Fitur interaktif seperti Kalkulator Keuangan Gen Z, Kalkulator HPP & Margin UMKM, dan Pustaka Prompt AI disediakan sebagai alat bantu estimasi serta eksplorasi ide.',
    points: [
      'Hasil perhitungan kalkulator bersifat simulasi berdasarkan angka asumsi yang dimasukkan pengguna, bukan proyeksi pasti.',
      'Keluaran (output) dari kecerdasan buatan (AI) dapat mengandung ketidakakuratan; pengguna wajib memeriksa ulang fakta, data, bahasa, dan hak cipta sebelum mempublikasikan atau menggunakannya secara komersial.',
    ],
  },
  {
    id: 'kepatuhan-lisensi',
    number: '05',
    title: 'Kepatuhan Regulasi, Etika & Lisensi',
    accent: 'text-[#A16207]',
    summary:
      'Panduan yang kami susun mengutamakan koridor etika profesi dan hukum yang berlaku di Indonesia, termasuk mendorong penggunaan platform atau instrumen keuangan resmi yang diawasi otoritas berwenang (seperti OJK).',
    points: [
      'Kecuali dinyatakan lain pada deskripsi produk, lisensi e-book, template, prompt pack, dan Extra Bonus diberikan hanya untuk penggunaan pribadi atau bisnis internal pembeli.',
      'Pengguna dilarang memperjualbelikan ulang (resell), menyebarluaskan tautan akses berbayar, atau menggandakan materi untuk didistribusikan tanpa izin tertulis dari Radena Digital.',
    ],
  },
  {
    id: 'akses-transaksi',
    number: '06',
    title: 'Produk Digital, Extra Bonus & Pembayaran',
    accent: 'text-[#1D4ED8]',
    summary:
      'Produk digital yang ditawarkan di Radena Digital diberikan dalam bentuk akses daring, tautan file, template, atau layanan digital sesuai keterangan pada masing-masing halaman produk.',
    points: [
      'Tautan akses produk dan Extra Bonus kategori Khusus Pembeli akan terbuka otomatis di Dashboard setelah pesanan diverifikasi berstatus Dibayar atau Selesai.',
      'Karena sifat produk digital yang dapat langsung diakses atau disalin, transaksi yang sudah diproses umumnya tidak dapat dibatalkan, kecuali terjadi kendala teknis yang tidak dapat diselesaikan oleh tim dukungan.',
    ],
  },
  {
    id: 'tautan-eksternal',
    number: '07',
    title: 'Tautan Pihak Ketiga & Perubahan Ketentuan',
    accent: 'text-[#0F2242]',
    summary:
      'Situs atau dashboard ini dapat memuat tautan menuju layanan pihak ketiga (seperti Google Sheets, Google Drive, WhatsApp, atau referensi eksternal lainnya) demi kenyamanan akses pengguna.',
    points: [
      'Radena Digital tidak mengendalikan kebijakan privasi, ketersediaan server, maupun perubahan konten pada situs pihak ketiga tersebut.',
      'Isi halaman Disclaimer ini dapat diperbarui sewaktu-waktu mengikuti perkembangan fitur, produk, atau regulasi tanpa pemberitahuan sebelumnya.',
    ],
  },
];

export function DisclaimerView({ settings, onNavigate }: DisclaimerViewProps) {
  const waNumber = normalizeWhatsAppNumber(settings.whatsappNumber || '6285811391953');
  const waMessage = encodeURIComponent(
    'Halo Admin Radena Digital, saya ingin menanyakan mengenai ketentuan atau halaman Disclaimer.'
  );
  const waUrl = `https://wa.me/${waNumber}?text=${waMessage}`;

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-12">
      {/* Header Band */}
      <header className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="p-7 sm:p-10 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Ketentuan &amp; Penyangkalan Resmi
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight">
              Disclaimer Penggunaan
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-[1.75] max-w-[65ch]">
              Harap baca penjelasan berikut sebelum menggunakan website, kalkulator finansial, pustaka prompt AI, produk digital, serta materi edukasi di ekosistem <strong className="text-white">Radena Digital</strong>. Dengan mengakses situs ini, Anda dianggap memahami dan menyetujui ketentuan yang berlaku.
            </p>
          </div>
          <div className="lg:col-span-4 lg:text-right space-y-2 text-xs text-[#94A3B8]">
            <p className="font-medium text-[#E2E8F0]">Terakhir diperbarui</p>
            <p className="font-mono text-sm text-[#FACC15]">Desember 2026</p>
            <p className="pt-1">Berlaku untuk seluruh layanan publik &amp; member Radena Digital.</p>
          </div>
        </div>
      </header>

      {/* Main Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Index on Desktop */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[88px] space-y-5">
          <div className="bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#0F2242] pb-3 border-b border-[#E2E8F0]">
              Daftar Poin
            </h2>
            <nav aria-label="Daftar isi disclaimer" className="space-y-1">
              {DISCLAIMER_SECTIONS.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  className="flex items-start gap-3 px-2.5 py-2 text-sm text-[#334155] hover:text-[#0F2242] hover:bg-[#F1F5F9] transition-colors"
                >
                  <span className="font-mono text-xs font-bold text-[#1D4ED8] mt-0.5 shrink-0">
                    {sec.number}
                  </span>
                  <span className="leading-snug">{sec.title}</span>
                </a>
              ))}
            </nav>
          </div>

          <div className="bg-[#FEFCE8] border border-[#FDE047] p-5 space-y-2.5">
            <p className="text-xs font-bold text-[#854D0E] uppercase tracking-wider">
              Ringkasan Singkat
            </p>
            <p className="text-xs text-[#713F12] leading-relaxed">
              Seluruh materi di Radena Digital adalah <strong>edukasi dan alat bantu</strong>, bukan jaminan hasil instan atau nasihat keuangan berlisensi. Keputusan penggunaan sepenuhnya berada pada tanggung jawab masing-masing pengguna.
            </p>
          </div>
        </aside>

        {/* Detailed Sections */}
        <div className="lg:col-span-8 space-y-6">
          {DISCLAIMER_SECTIONS.map((sec) => (
            <article
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 bg-white border border-[#D9E1EC] p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-baseline gap-3 border-b border-[#EEF2F7] pb-3">
                <span className={`font-mono text-sm font-bold shrink-0 ${sec.accent}`}>
                  {sec.number}.
                </span>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
                  {sec.title}
                </h2>
              </div>
              <p className="text-sm sm:text-[15px] text-[#334155] leading-[1.8]">
                {sec.summary}
              </p>
              <ul className="space-y-2.5 pt-1">
                {sec.points.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-[#475569] leading-relaxed"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#B91C1C] mt-2 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}

          {/* Official Contact & Quick Actions */}
          <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-[46ch]">
              <h2 className="font-serif text-2xl font-semibold">Ada Pertanyaan Terkait Ketentuan?</h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Jika membutuhkan klarifikasi mengenai lisensi penggunaan produk, hak cipta, atau kebijakan akses, silakan hubungi tim resmi Radena Digital.
              </p>
              <p className="inline-flex items-center gap-2 text-xs font-mono text-[#FACC15] pt-1">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                {settings.contactEmail}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Hubungi Admin via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#93C5FD]/60 text-white hover:bg-[#163366] transition-colors cursor-pointer whitespace-nowrap"
              >
                Kembali ke Katalog Produk
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
