import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Code2,
  Compass,
  Globe,
  Handshake,
  Home,
  Layers,
  Leaf,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Package,
  Palette,
  PenTool,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Target,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import { ASSET_IMAGES } from '../../lib/seedData';
import { normalizeWhatsAppNumber } from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';
import { TestimonialsSection } from './TestimonialsSection';

interface AboutViewProps {
  settings: SiteSettings;
  onNavigate: (view: AppView) => void;
}

const FOCUS_PILLARS = [
  {
    number: '01',
    tag: 'Solusi UMKM',
    accentBorder: 'border-t-[#1D4ED8]',
    accentText: 'text-[#1D4ED8]',
    icon: Store,
    title: 'Membangun rumah digital & sistem pemasaran yang realistis untuk usaha lokal.',
    description:
      'Kami mendampingi pemilik usaha mikro, kecil, dan menengah agar tidak hanya bergantung pada satu platform media sosial, melainkan memiliki website katalog, identitas visual rapi, dan alur penjualan terukur.',
    points: [
      'Website profil & katalog produk yang mudah dikelola pemilik usaha',
      'Identitas visual merek dan kemasan yang konsisten di pasar lokal maupun nasional',
      'Strategi pemasaran digital bertahap sesuai kapasitas anggaran UMKM',
    ],
  },
  {
    number: '02',
    tag: 'Edukasi & Literasi',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: BookOpen,
    title: 'Belajar keterampilan digital dari dasar dengan bahasa sederhana tanpa menggurui.',
    description:
      'Dirancang khusus bagi pemula dan pelajar yang ingin memahami pemasaran digital, pembuatan konten, hingga pemanfaatan AI untuk produktivitas bisnis secara bertahap—pelan tapi pasti.',
    points: [
      'Materi terstruktur bebas istilah teknis yang membingungkan',
      'Praktik langsung melalui kelas online, Zoominar, dan sesi tanya jawab',
      'Akses panduan e-book dan template siap pakai untuk bisnis dan konten kreator',
    ],
  },
  {
    number: '03',
    tag: 'Tools & Produktivitas',
    accentBorder: 'border-t-[#EAB308]',
    accentText: 'text-[#A16207]',
    icon: Wrench,
    title: 'Mempercepat alur kerja operasional dan produksi konten dengan perangkat siap pakai.',
    description:
      'Membantu praktisi usaha, freelancer, dan konten kreator merapikan manajemen konten, SEO, serta sistem administrasi bisnis menggunakan perangkat digital dan aplikasi web praktis.',
    points: [
      'Aplikasi web praktis (kalkulator HPP, kasir, generator form) berbasis Vibe Coding',
      'Penulisan artikel SEO, copywriting, dan produksi konten kreatif multi-format',
      'Pendampingan implementasi perangkat AI untuk efisiensi kerja harian',
    ],
  },
] as const;

const MISSION_ITEMS = [
  {
    code: 'Misi 01',
    icon: BookOpen,
    title: 'Meningkatkan Literasi Digital',
    summary:
      'Menyediakan edukasi dan pelatihan teknologi dengan bahasa yang sederhana, aplikatif, dan mudah dipahami oleh pemula.',
    practice:
      'Menyusun kurikulum Zoominar, e-Course, dan panduan tertulis yang langsung mempraktikkan studi kasus usaha sehari-hari tanpa jargon teknis berlebihan.',
    impact: 'Pemilik usaha mampu memahami dan mengoperasikan aset digitalnya secara mandiri.',
  },
  {
    code: 'Misi 02',
    icon: Store,
    title: 'Mendorong Pertumbuhan UMKM',
    summary:
      'Membantu pelaku usaha lokal memperluas jangkauan pasar melalui strategi pemasaran digital dan pengembangan platform yang tepat guna.',
    practice:
      'Merancang website responsif yang terhubung dengan WhatsApp usaha, dilengkapi optimasi mesin pencari dan materi konten yang relevan dengan target pembeli.',
    impact: 'Usaha lokal tampil kredibel dan mudah ditemukan calon pelanggan di luar jangkauan fisik.',
  },
  {
    code: 'Misi 03',
    icon: Layers,
    title: 'Membangun Aset Digital Jangka Panjang',
    summary:
      'Menghadirkan solusi, perangkat (tools), dan produk digital yang terjangkau namun berdampak nyata bagi kemandirian usaha.',
    practice:
      'Mengembangkan produk digital berupa e-book panduan, template desain, dan perangkat kerja operasional yang dapat digunakan berulang kali oleh tim UMKM.',
    impact: 'Bisnis memiliki sistem kerja terdokumentasi dan aset milik sendiri yang terus bertumbuh.',
  },
  {
    code: 'Misi 04',
    icon: Users,
    title: 'Menciptakan Ekosistem Kolaboratif',
    summary:
      'Mendampingi proses belajar dan praktik pelaku usaha secara bertahap dan terarah.',
    practice:
      'Menjalin komunikasi terbuka layaknya rekan seperjalanan dari tahap konsultasi awal, peluncuran website, hingga evaluasi konten berkala.',
    impact: 'Pelaku usaha tidak berjalan sendirian saat menghadapi perubahan teknologi digital.',
  },
] as const;

type ServiceGroup = 'Semua' | 'Website & Aplikasi' | 'Kreatif & Pemasaran' | 'Edukasi & Produk Digital';

interface ServiceItem {
  code: string;
  group: Exclude<ServiceGroup, 'Semua'>;
  methodTag?: string;
  title: string;
  summary: string;
  accentBorder: string;
  accentText: string;
  icon: typeof Globe;
  scope: readonly string[];
  suitableFor: string;
  outcome: string;
  relatedView?: AppView;
  relatedLabel?: string;
}

const SERVICE_GROUPS: readonly ServiceGroup[] = [
  'Semua',
  'Website & Aplikasi',
  'Kreatif & Pemasaran',
  'Edukasi & Produk Digital',
];

const SERVICES_LIST: readonly ServiceItem[] = [
  {
    code: '01',
    group: 'Website & Aplikasi',
    title: 'Pembuatan Website',
    summary:
      'Landing page & website profesional berbasis CMS (WordPress & Blogspot) maupun kode ringan. Desain modern, cepat, dan responsif di semua perangkat.',
    accentBorder: 'border-t-[#1D4ED8]',
    accentText: 'text-[#1D4ED8]',
    icon: Globe,
    scope: [
      'Landing page promosi, company profile, atau website katalog produk UMKM',
      'Pengembangan berbasis WordPress, Blogspot, maupun kode web ringan yang cepat dimuat',
      'Tampilan responsif untuk ponsel, tablet, dan desktop terhubung langsung ke WhatsApp usaha',
      'Penataan struktur SEO dasar, panduan pengelolaan mandiri, dan optimasi kecepatan awal',
    ],
    suitableFor: 'UMKM, brand lokal, jasa profesional, komunitas, dan bisnis yang ingin punya rumah digital resmi.',
    outcome: 'Website aktif, tampil kredibel, mudah dikelola, dan siap menerima calon pelanggan.',
    relatedView: 'portfolio',
    relatedLabel: 'Lihat Portofolio Website',
  },
  {
    code: '02',
    group: 'Website & Aplikasi',
    methodTag: 'Metode Vibe Coding',
    title: 'Tools & Aplikasi Sederhana',
    summary:
      'Pembuatan aplikasi web praktis dengan metode Vibe Coding: kalkulator HPP, pencatatan kasir/tabungan, generator form, hingga sistem kerja khusus usahamu.',
    accentBorder: 'border-t-[#0F2242]',
    accentText: 'text-[#0F2242]',
    icon: Code2,
    scope: [
      'Perancangan alur kerja sederhana sesuai kebutuhan operasional harian usaha',
      'Pengembangan aplikasi web ringan berbasis Vibe Coding (kalkulator HPP, kasir, tabungan, form generator)',
      'Antarmuka bersih dan mudah digunakan oleh pemilik maupun tim tanpa keahlian teknis',
      'Uji coba fungsi bersama dan penyesuaian fitur agar siap langsung dipakai',
    ],
    suitableFor: 'Pelaku UMKM, admin usaha, freelancer, dan tim kecil yang ingin merapikan pekerjaan berulang.',
    outcome: 'Perangkat web praktis milik sendiri yang mempercepat kerja dan mengurangi salah hitung manual.',
    relatedView: 'products',
    relatedLabel: 'Lihat Katalog Tools',
  },
  {
    code: '03',
    group: 'Kreatif & Pemasaran',
    title: 'Desain Grafis',
    summary:
      'Logo, company profile, template bisnis, konten media sosial, dan berbagai kebutuhan visual agar brand kamu terlihat makin terpercaya.',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: Palette,
    scope: [
      'Perancangan logo, identitas visual merek, palet warna, dan panduan pemakaian dasar',
      'Desain company profile, proposal penawaran, katalog produk, dan presentasi bisnis',
      'Template media sosial & materi promosi cetak/digital yang siap pakai dan mudah diedit',
      'Penyesuaian format ukuran untuk Instagram, WhatsApp Business, marketplace, dan cetak',
    ],
    suitableFor: 'Usaha rintisan, UMKM yang ingin rebranding, instansi, dan konten kreator.',
    outcome: 'Identitas visual konsisten dan profesional yang meningkatkan kepercayaan calon pembeli.',
  },
  {
    code: '04',
    group: 'Kreatif & Pemasaran',
    title: 'Digital Marketing',
    summary:
      'Strategi pemasaran digital, pengelolaan media sosial, dan perencanaan konten yang membantu bisnismu menjangkau lebih banyak pelanggan baru.',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: Megaphone,
    scope: [
      'Pemetaan target audiens, pesan utama produk, dan rencana kampanye sesuai anggaran usaha',
      'Penyusunan kalender konten bulanan dan alur komunikasi dari kenalan hingga closing via WA',
      'Pengelolaan konten media sosial rutin serta optimasi profil bisnis agar mudah dipercaya',
      'Evaluasi performa berkala untuk memperbaiki topik, format konten, dan penawaran',
    ],
    suitableFor: 'Bisnis lokal, toko online, penyedia jasa, dan brand yang ingin promosi lebih terarah.',
    outcome: 'Pemasaran digital konsisten, terukur, dan terhubung langsung dengan pertumbuhan penjualan.',
  },
  {
    code: '05',
    group: 'Kreatif & Pemasaran',
    title: 'Content Writer',
    summary:
      'Penulisan artikel SEO, konten website, eBook, dan copywriting yang engaging serta mudah dipahami untuk menarik minat beli calon pelanggan.',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: PenTool,
    scope: [
      'Riset kata kunci ringan dan penulisan artikel SEO yang informatif serta enak dibaca',
      'Copywriting halaman website, landing page, profil usaha, dan deskripsi produk katalog',
      'Penyusunan naskah eBook panduan, modul edukasi, dan script konten media sosial',
      'Penyuntingan gaya bahasa agar sesuai karakter brand dan bebas istilah yang membingungkan',
    ],
    suitableFor: 'Pemilik website, blog bisnis, penulis produk digital, dan brand yang butuh konten bernilai.',
    outcome: 'Tulisan rapi, ramah mesin pencari, dan mampu membangun keyakinan calon pembeli.',
    relatedView: 'articles',
    relatedLabel: 'Baca Artikel Edukasi',
  },
  {
    code: '06',
    group: 'Kreatif & Pemasaran',
    title: 'Konten Kreatif',
    summary:
      'Produksi foto produk, video cinematic, dan konten media sosial kreatif yang bikin bisnismu tampil menonjol (standout) di mata audiens.',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: Camera,
    scope: [
      'Konsep visual, referensi gaya, dan storyboard singkat sebelum proses produksi konten',
      'Foto produk katalog & lifestyle yang bersih, tajam, dan siap pakai untuk toko online',
      'Video cinematic pendek, Reels, TikTok, dan video profil usaha yang menarik perhatian',
      'Editing warna, teks layar, transisi rapi, dan ekspor optimal untuk tiap platform',
    ],
    suitableFor: 'Brand F&B, fashion, kerajinan lokal, jasa, dan UMKM yang ingin tampil standout di feed.',
    outcome: 'Koleksi aset visual promosi siap tayang yang memperkuat daya tarik produk Anda.',
  },
  {
    code: '07',
    group: 'Edukasi & Produk Digital',
    title: 'Produk Digital',
    summary:
      'eBook panduan praktis, template dokumen, e-course, CV profesional, dan company profile siap pakai untuk mempercepat kebutuhanmu.',
    accentBorder: 'border-t-[#EAB308]',
    accentText: 'text-[#A16207]',
    icon: Package,
    scope: [
      'eBook interaktif dan panduan tertulis langkah demi langkah untuk bisnis & keuangan',
      'Template dokumen usaha, lembar kerja operasional, CV profesional, dan company profile',
      'Akses e-course terstruktur dilengkapi studi kasus ringan yang bisa diputar ulang kapan saja',
      'Aset siap pakai di Dashboard member beserta pembaruan berkala sesuai katalog',
    ],
    suitableFor: 'Pelajar, pencari kerja, kreator, pemula bisnis digital, dan pemilik usaha.',
    outcome: 'Aset siap praktik yang memangkas waktu belajar dan mempercepat eksekusi kerja.',
    relatedView: 'products',
    relatedLabel: 'Jelajahi Produk Digital',
  },
  {
    code: '08',
    group: 'Edukasi & Produk Digital',
    title: 'Digitalisasi UMKM & Pelatihan AI',
    summary:
      'Pendampingan transformasi digital usaha lokal, penataan alur kerja & katalog online, serta pelatihan pemanfaatan AI agar tim kerja makin produktif.',
    accentBorder: 'border-t-[#EAB308]',
    accentText: 'text-[#A16207]',
    icon: Sparkles,
    scope: [
      'Audit singkat alur kerja usaha dan penataan prioritas digitalisasi yang paling realistis',
      'Setup katalog online, alur pesan WhatsApp Business, serta dokumentasi kerja rapi',
      'Pelatihan pemanfaatan AI praktis untuk riset, penulisan konten, desain, dan administrasi',
      'Sesi kelas online, Zoominar, workshop kelompok, maupun pendampingan privat bertahap',
    ],
    suitableFor: 'Pelaku UMKM, komunitas usaha, tim internal perusahaan kecil, sekolah, dan instansi.',
    outcome: 'Tim makin melek teknologi, alur kerja efisien, dan siap memanfaatkan AI secara bijak.',
    relatedView: 'courses',
    relatedLabel: 'Lihat Kelas & eCourse',
  },
];

const FIELD_CASES = [
  {
    code: 'Studi 01',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: Utensils,
    title: 'Usaha Kuliner & Oleh-Oleh Lokal',
    initialState: 'Hanya mengandalkan daftar harga chat WhatsApp yang sering tenggelam.',
    mentoring: 'Pembuatan Website Katalog UMKM + integrasi tombol pesan langsung per menu.',
    outcome:
      'Pelanggan lebih cepat memilih varian produk dan kredibilitas usaha meningkat saat mengajukan kerja sama reseller.',
  },
  {
    code: 'Studi 02',
    accentBorder: 'border-t-[#1D4ED8]',
    accentText: 'text-[#1D4ED8]',
    icon: Home,
    title: 'Perintis Usaha Rumahan & Pemula',
    initialState: 'Bingung memulai promosi online karena terlalu banyak istilah teknis.',
    mentoring: 'Mentoring Digital bertahap + penggunaan paket template kalender konten.',
    outcome:
      'Pemilik usaha mampu menyusun jadwal konten mingguan sendiri dan mencatat pemasukan lebih tertib.',
  },
  {
    code: 'Studi 03',
    accentBorder: 'border-t-[#EAB308]',
    accentText: 'text-[#A16207]',
    icon: ShoppingBag,
    title: 'Produk Kerajinan & Minuman Kemasan',
    initialState:
      'Label kemasan dan tampilan promosi media sosial berubah-ubah tanpa ciri khas.',
    mentoring: 'Penataan ulang Identitas Visual (logo, label kemasan, dan template promosi).',
    outcome:
      'Tampilan produk jauh lebih seragam, siap masuk katalog digital dan lebih mudah dikenali pelanggan.',
  },
] as const;

const CORE_PRINCIPLES = [
  {
    step: 'Prinsip 01 dari 05',
    title: 'Sederhana',
    highlight: 'Mengubah kerumitan teknologi menjadi langkah-langkah praktis yang mudah dijalankan.',
    detail:
      'Setiap penjelasan dan panduan kerja ditulis dengan bahasa sehari-hari agar dapat dipraktikkan langsung oleh tim kecil maupun pemilik usaha.',
    accentBorder: 'border-t-[#1D4ED8]',
    accentText: 'text-[#1D4ED8]',
    icon: Lightbulb,
    spanClass: 'lg:col-span-2',
  },
  {
    step: 'Prinsip 02 dari 05',
    title: 'Jujur & Integritas',
    highlight: 'Memberikan edukasi yang realistis dan transparan tanpa janji berlebihan.',
    detail:
      'Kami tidak pernah menjanjikan hasil instan atau viral semalam. Semua target dan tahapan kerja dibicarakan terbuka sejak awal konsultasi.',
    accentBorder: 'border-t-[#B91C1C]',
    accentText: 'text-[#B91C1C]',
    icon: ShieldCheck,
    spanClass: 'lg:col-span-2',
  },
  {
    step: 'Prinsip 03 dari 05',
    title: 'Praktis & Berorientasi Hasil',
    highlight: 'Mengutamakan solusi yang bisa langsung diterapkan di lapangan.',
    detail:
      'Rekomendasi alat dan layanan selalu disesuaikan dengan kondisi nyata usaha di lapangan serta anggaran yang masuk akal.',
    accentBorder: 'border-t-[#EAB308]',
    accentText: 'text-[#A16207]',
    icon: Target,
    spanClass: 'lg:col-span-2',
  },
  {
    step: 'Prinsip 04 dari 05',
    title: 'Berkelanjutan',
    highlight: 'Berfokus pada pembangunan sistem dan aset bisnis jangka panjang.',
    detail:
      'Alih-alih ketergantungan sesaat, kami membantu membangun website, identitas merek, dan keterampilan tim yang terus bernilai bagi usaha Anda.',
    accentBorder: 'border-t-[#15803D]',
    accentText: 'text-[#15803D]',
    icon: Leaf,
    spanClass: 'lg:col-span-3',
  },
  {
    step: 'Prinsip 05 dari 05',
    title: 'Kolaboratif & Bersahabat',
    highlight: 'Pendampingan yang hangat layaknya rekan seperjalanan untuk tumbuh bersama.',
    detail:
      'Sesuai komitmen kami untuk UMKM lokal, proses belajar dan pengerjaan proyek selalu mengedepankan dialog setara tanpa sikap menggurui.',
    accentBorder: 'border-t-[#0F2242]',
    accentText: 'text-[#0F2242]',
    icon: Handshake,
    spanClass: 'lg:col-span-3',
  },
] as const;

export function AboutView({ settings, onNavigate }: AboutViewProps) {
  const [activeGroup, setActiveGroup] = useState<ServiceGroup>('Semua');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);

  const waNumber = normalizeWhatsAppNumber(settings.whatsappNumber || '6282297658084');
  const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    'Halo Admin Radena Digital, saya ingin berkenalan lebih lanjut dan berkonsultasi mengenai kebutuhan digital usaha saya.'
  )}`;

  const filteredServices =
    activeGroup === 'Semua'
      ? SERVICES_LIST
      : SERVICES_LIST.filter((item) => item.group === activeGroup);

  return (
    <div className="bg-[#F6F8FB]">
      {/* Hero Profile */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="text-[#1D4ED8]">Tentang Radena Digital</span>
              <span className="text-[#94A3B8]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#B91C1C]">Hadir Sejak 2021</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0F172A] leading-[1.15]">
              Mengenal Radena Digital Lebih Dekat
            </h1>

            <div className="triad-rule w-28" aria-hidden="true" />

            <div className="space-y-4 text-[15.5px] sm:text-base text-[#334155] leading-[1.8] max-w-[62ch]">
              <p>
                Radena Digital hadir sejak tahun 2021 sebagai mitra strategis dan pendamping
                bisnis digital bagi pelaku Usaha Mikro, Kecil, dan Menengah (UMKM), pemula,
                pelajar, hingga profesional dalam mewujudkan transformasi digital yang nyata.
                Kami percaya bahwa kemajuan teknologi bukan hanya milik perusahaan besar—setiap
                usaha lokal memiliki potensi besar untuk naik kelas dan bersaing hingga ke pasar
                global.
              </p>
              <p>
                Dengan pendekatan yang membumi, praktis, dan bebas dari istilah teknis yang
                membingungkan, kami tidak menjual janji kesuksesan instan. Fokus utama kami adalah
                membantu klien memahami proses, membangun sistem kerja yang efisien, dan
                menciptakan aset digital jangka panjang yang berkelanjutan.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
              >
                Jelajahi Produk &amp; Layanan
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Konsultasi via WhatsApp
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="aspect-[4/3] overflow-hidden bg-[#0F2242] border border-[#D9E1EC]">
              <SafeImage
                src={ASSET_IMAGES.brandKit}
                alt="Identitas studio Radena Digital"
                fallbackTitle="Radena Digital"
              />
            </div>

            {/* Official Legalitas Card */}
            <div className="bg-[#0F2242] text-white border border-[#1E3A5F] overflow-hidden">
              <div className="triad-rule w-full" aria-hidden="true" />
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#FACC15] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Legalitas Usaha (NIB)
                    </p>
                    <p className="font-mono text-2xl sm:text-[26px] font-bold tracking-wide tabular-nums text-white">
                      1207220048734
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-white/15 space-y-1">
                  <p className="text-[11px] font-mono text-[#93C5FD]">KBLI 62090</p>
                  <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                    Aktivitas Teknologi Informasi dan Jasa Komputer Lainnya
                  </p>
                </div>
                <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#CBD5E1]">Kontak Resmi</span>
                  <span className="font-mono text-[#FACC15]">{settings.contactEmail}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Focus Pillars */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-[#D9E1EC] space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-[#B91C1C]">Bidang Pendampingan</p>
          <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0F172A]">
            Tiga Fokus Utama Radena Digital
          </h2>
          <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed">
            Pendekatan menyeluruh dari pembangunan platform usaha, peningkatan literasi digital,
            hingga pemanfaatan tools praktis sehari-hari.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {FOCUS_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.number}
                className={`bg-white border border-[#D9E1EC] border-t-4 ${pillar.accentBorder} p-6 flex flex-col justify-between gap-5`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`text-xs font-semibold ${pillar.accentText}`}>
                      {pillar.number} · {pillar.tag}
                    </span>
                    <div className="w-9 h-9 bg-[#F6F8FB] border border-[#D9E1EC] flex items-center justify-center shrink-0">
                      <Icon className={`w-4 h-4 ${pillar.accentText}`} />
                    </div>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#334155] leading-relaxed">{pillar.description}</p>
                </div>

                <ul className="pt-4 border-t border-[#EEF2F7] space-y-2.5">
                  {pillar.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-[#1E293B] leading-relaxed">
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${pillar.accentText}`} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      {/* Main Services & Products (01 - 08) */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-[#D9E1EC] space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#1D4ED8]">
              Solusi End-to-End UMKM &amp; Bisnis
            </p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0F172A]">
              Layanan &amp; Produk Utama
            </h2>
            <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed">
              Mulai dari pembuatan website, aplikasi web Vibe Coding, konten kreatif, hingga
              digitalisasi UMKM dan pelatihan AI. Pilih layanan untuk melihat cakupan kerja
              lengkap.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter layanan utama">
            {SERVICE_GROUPS.map((group) => {
              const isActive = activeGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveGroup(group)}
                  className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0F2242] hover:text-[#0F2242]'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredServices.map((service) => {
            const Icon = service.icon;
            return (
              <button
                key={service.code}
                type="button"
                onClick={() => setSelectedService(service)}
                className={`group text-left bg-white border border-[#D9E1EC] border-t-4 ${service.accentBorder} p-5 flex flex-col justify-between gap-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/60 hover:shadow-md cursor-pointer`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[#64748B] flex flex-wrap items-center gap-1.5">
                        <span className={`font-mono font-bold ${service.accentText}`}>
                          {service.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{service.group}</span>
                      </p>
                      {service.methodTag && (
                        <p className="text-[10px] font-mono font-semibold text-[#0F2242] bg-[#FEFCE8] border border-[#FDE047] px-2 py-0.5 inline-block">
                          {service.methodTag}
                        </p>
                      )}
                    </div>
                    <div className="w-8 h-8 bg-[#F6F8FB] border border-[#D9E1EC] flex items-center justify-center shrink-0">
                      <Icon className={`w-4 h-4 ${service.accentText}`} />
                    </div>
                  </div>

                  <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug group-hover:text-[#B91C1C] transition-colors">
                    {service.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                    {service.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EEF2F7] flex items-center justify-between text-xs font-semibold text-[#1D4ED8] group-hover:text-[#0F2242]">
                  <span>Lihat cakupan kerja</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Vision Band */}
      <section className="bg-[#0F2242] text-white">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="max-w-[980px] mx-auto px-5 sm:px-8 py-14 sm:py-20 text-center space-y-5">
          <p className="text-xs font-semibold tracking-wider text-[#FACC15] inline-flex items-center gap-2">
            <Compass className="w-4 h-4" />
            Visi Radena Digital
          </p>
          <blockquote className="font-serif text-2xl sm:text-4xl font-semibold leading-[1.35] text-white">
            “Menjadi pusat solusi dan mitra terpercaya dalam pengembangan ekosistem bisnis digital
            yang berkelanjutan, inklusif, dan memberdayakan masyarakat serta UMKM di Indonesia.”
          </blockquote>
        </div>
      </section>

      {/* 4 Mission Execution Pillars */}
      <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#D9E1EC] pb-5">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-semibold text-[#1D4ED8]">Arah &amp; Komitmen</p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0F172A]">
              Empat Misi &amp; Pilar Eksekusi
            </h2>
          </div>
          <p className="text-sm text-[#64748B] max-w-sm">
            Setiap misi diwujudkan melalui praktik pendampingan langsung dan dampak nyata bagi
            pelaku usaha.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MISSION_ITEMS.map((mission) => {
            const Icon = mission.icon;
            return (
              <article
                key={mission.code}
                className="bg-white border border-[#D9E1EC] p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="font-mono text-[#B91C1C]">{mission.code}</span>
                      <span className="text-[#94A3B8]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#1D4ED8]">Pilar Eksekusi</span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#0F172A] leading-snug">
                      {mission.title}
                    </h3>
                  </div>
                  <div className="w-10 h-10 bg-[#0F2242] text-[#FACC15] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <p className="text-sm text-[#334155] leading-relaxed">{mission.summary}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EEF2F7]">
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#0F2242]">
                      Praktik Pendampingan di Lapangan
                    </p>
                    <p className="text-xs text-[#334155] leading-relaxed">{mission.practice}</p>
                  </div>
                  <div className="bg-[#FEFCE8] border border-[#FDE047] p-3.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#713F12]">
                      Dampak bagi Pelaku Usaha
                    </p>
                    <p className="text-xs text-[#422006] leading-relaxed">{mission.impact}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Company Core Values (5 Principles) */}
        <div className="pt-10 border-t border-[#D9E1EC] space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#1D4ED8]">Nilai-Nilai Perusahaan</p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0F172A]">
              Lima Prinsip Utama Radena Digital
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
            {CORE_PRINCIPLES.map((principle) => {
              const Icon = principle.icon;
              return (
                <article
                  key={principle.step}
                  className={`bg-white border border-[#D9E1EC] border-t-4 ${principle.accentBorder} p-6 flex flex-col justify-between gap-4 ${principle.spanClass}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className={`text-[11px] font-mono font-bold ${principle.accentText}`}>
                        {principle.step}
                      </span>
                      <div className="w-8 h-8 bg-[#F6F8FB] border border-[#D9E1EC] flex items-center justify-center shrink-0">
                        <Icon className={`w-4 h-4 ${principle.accentText}`} />
                      </div>
                    </div>
                    <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A] leading-snug">
                      {principle.title}
                    </h3>
                    <p className="text-sm font-medium text-[#0F2242] leading-relaxed">
                      {principle.highlight}
                    </p>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed pt-3 border-t border-[#EEF2F7]">
                    {principle.detail}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Commitment to Local UMKM Banner */}
          <div className="bg-[#0F2242] text-white border border-[#1E3A5F] overflow-hidden">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2">
                <p className="text-xs font-semibold text-[#FACC15] inline-flex items-center gap-2">
                  <Handshake className="w-4 h-4" />
                  Komitmen untuk UMKM Lokal
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight text-white">
                  Tumbuh Bersama Layaknya Rekan Seperjalanan.
                </h3>
              </div>
              <div className="lg:col-span-7 lg:border-l lg:border-white/15 lg:pl-8">
                <p className="text-sm sm:text-[15.5px] text-[#E2E8F0] leading-[1.8]">
                  Radena Digital berkomitmen untuk tumbuh bersama para pelaku usaha lokal. Dengan
                  memadukan layanan berkualitas, harga yang bersahabat, serta pendampingan yang
                  hangat layaknya rekan seperjalanan, kami siap menjadi bagian dari cerita sukses
                  transformasi digital bisnis Anda.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Field Implementation / UMKM Cases */}
        <div className="pt-10 border-t border-[#D9E1EC] space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#B91C1C]">Penerapan di Lapangan</p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#0F172A]">
              Bagaimana Solusi Ini Mengubah Operasional UMKM
            </h2>
            <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed">
              Fokus pada perbaikan nyata yang langsung terasa oleh pemilik usaha dan pelanggan.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {FIELD_CASES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.code}
                  className={`bg-white border border-[#D9E1EC] border-t-4 ${item.accentBorder} p-6 flex flex-col gap-5`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className={`text-[11px] font-mono font-bold ${item.accentText}`}>
                        {item.code}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug">
                        {item.title}
                      </h3>
                    </div>
                    <div className="w-9 h-9 bg-[#F6F8FB] border border-[#D9E1EC] flex items-center justify-center shrink-0">
                      <Icon className={`w-4 h-4 ${item.accentText}`} />
                    </div>
                  </div>

                  <div className="space-y-3 flex-1 flex flex-col">
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#64748B]">Kondisi Awal</p>
                      <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">
                        {item.initialState}
                      </p>
                    </div>

                    <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#1D4ED8]">Pendampingan</p>
                      <p className="text-xs sm:text-[13px] text-[#1E3A8A] leading-relaxed">
                        {item.mentoring}
                      </p>
                    </div>

                    <div className="bg-[#F0FDF4] border border-[#BBF7D0] p-3.5 space-y-1 flex-1">
                      <p className="text-[11px] font-semibold text-[#15803D] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Hasil Nyata
                      </p>
                      <p className="text-xs sm:text-[13px] text-[#166534] leading-relaxed">
                        {item.outcome}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Client Testimonials */}
        <div className="pt-10 border-t border-[#D9E1EC]">
          <TestimonialsSection compact />
        </div>

        {/* Bottom Consultation Strip */}
        <div className="bg-white border border-[#D9E1EC] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h3 className="font-serif text-2xl font-semibold text-[#0F2242]">
              Siap Membangun Aset Digital Secara Bertahap?
            </h3>
            <p className="text-sm text-[#334155] leading-relaxed">
              Mulai dari diskusi ringan tentang kebutuhan usaha, belajar lewat kelas &amp; e-book,
              atau langsung pakai tools praktis dari Radena Digital.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="px-5 py-2.5 text-xs font-semibold border border-[#0F2242] text-[#0F2242] bg-white hover:bg-[#0F2242] hover:text-[#FACC15] transition-colors cursor-pointer"
            >
              Lihat Kelas &amp; eCourse
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Hubungi Kami
            </a>
          </div>
        </div>
      </section>

      {/* Service Detail Scope Modal */}
      {selectedService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Cakupan Kerja ${selectedService.title}`}
          onClick={() => setSelectedService(null)}
        >
          <div
            className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="triad-rule w-full shrink-0" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-[#FACC15] flex flex-wrap items-center gap-1.5">
                  <span className="font-mono">{selectedService.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedService.group}</span>
                  {selectedService.methodTag && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{selectedService.methodTag}</span>
                    </>
                  )}
                </p>
                <h3 className="font-serif text-2xl font-semibold leading-snug">
                  {selectedService.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                aria-label="Tutup cakupan layanan"
                className="w-8 h-8 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <p className="text-sm text-[#334155] leading-relaxed">{selectedService.summary}</p>

              <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5 space-y-3">
                <p className="text-xs font-semibold text-[#0F2242]">Cakupan Kerja Lengkap</p>
                <ul className="space-y-2.5">
                  {selectedService.scope.map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-2.5 text-sm text-[#1E293B] leading-relaxed"
                    >
                      <Check className={`w-4 h-4 shrink-0 mt-0.5 ${selectedService.accentText}`} />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white border border-[#D9E1EC] p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#1D4ED8]">Cocok Untuk</p>
                  <p className="text-xs text-[#334155] leading-relaxed">
                    {selectedService.suitableFor}
                  </p>
                </div>
                <div className="bg-[#FEFCE8] border border-[#FDE047] p-4 space-y-1">
                  <p className="text-[11px] font-semibold text-[#713F12]">Hasil yang Didapat</p>
                  <p className="text-xs text-[#422006] leading-relaxed">
                    {selectedService.outcome}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-white border-t border-[#D9E1EC] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                {selectedService.relatedView && selectedService.relatedLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedService.relatedView!;
                      setSelectedService(null);
                      onNavigate(target);
                    }}
                    className="px-4 py-2 text-xs font-semibold border border-[#0F2242] text-[#0F2242] bg-white hover:bg-[#0F2242] hover:text-[#FACC15] transition-colors cursor-pointer"
                  >
                    {selectedService.relatedLabel}
                  </button>
                )}
              </div>

              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                  `Halo Admin Radena Digital, saya tertarik berkonsultasi mengenai layanan ${selectedService.code} - ${selectedService.title}. Mohon info estimasi & proses kerjanya.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Konsultasi Layanan Ini via WA
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
