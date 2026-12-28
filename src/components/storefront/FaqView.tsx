import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  HelpCircle,
  KeyRound,
  Mail,
  MessageCircle,
  Search,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { AppView, SiteSettings } from '../../types/cms';
import { normalizeWhatsAppNumber } from '../../lib/formatters';
import { PwaInstallGuideSection } from './PwaInstallGuideSection';

interface FaqViewProps {
  settings: SiteSettings;
  onNavigate: (view: AppView) => void;
}

type FaqCategory =
  | 'Semua'
  | 'Produk & Pemesanan'
  | 'Akses & Bonus'
  | 'Tools & AI'
  | 'Akun & Dashboard'
  | 'Aplikasi & PWA'
  | 'Lisensi & Kebijakan';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'Semua'>;
  question: string;
  answer: string;
  tip?: string;
  actionLabel?: string;
  actionView?: AppView;
}

const FAQ_CATEGORIES: FaqCategory[] = [
  'Semua',
  'Produk & Pemesanan',
  'Akses & Bonus',
  'Tools & AI',
  'Akun & Dashboard',
  'Aplikasi & PWA',
  'Lisensi & Kebijakan',
];

const FAQ_ITEMS: FaqItem[] = [
  // Produk & Pemesanan
  {
    id: 'cara-pesan',
    category: 'Produk & Pemesanan',
    question: 'Bagaimana cara memesan produk digital atau jasa di Radena Digital?',
    answer:
      'Buka menu Produk, pilih produk yang diinginkan, lalu tekan Tambah ke Keranjang. Setelah itu buka keranjang belanja, lengkapi nama, email aktif, dan nomor WhatsApp (opsional), lalu lanjutkan checkout. Kode pesanan otomatis dibuat dan dapat langsung dikirimkan ke WhatsApp Admin untuk konfirmasi pembayaran.',
    tip: 'Pastikan Anda masuk menggunakan akun Google terlebih dahulu agar riwayat pesanan dan akses produk otomatis terhubung ke Dashboard pribadi Anda.',
    actionLabel: 'Lihat Katalog Produk',
    actionView: 'products',
  },
  {
    id: 'pakai-kupon',
    category: 'Produk & Pemesanan',
    question: 'Bagaimana cara menggunakan kode kupon diskon?',
    answer:
      'Di dalam keranjang belanja, masukkan kode kupon promo yang Anda miliki pada kolom Kode Kupon lalu klik Terapkan. Sistem akan memvalidasi apakah kupon masih aktif, memenuhi minimal pembelian, serta sesuai dengan kategori produk di keranjang Anda sebelum memotong total tagihan.',
  },
  {
    id: 'metode-bayar',
    category: 'Produk & Pemesanan',
    question: 'Metode pembayaran apa saja yang tersedia?',
    answer:
      'Pembayaran dilakukan secara manual sesuai instruksi transfer bank atau e-wallet yang tampil saat checkout dan pada halaman Pesanan Saya. Setelah transfer selesai, kirim bukti pembayaran beserta kode pesanan ke WhatsApp Admin agar pesanan segera diverifikasi.',
  },
  {
    id: 'nota-transaksi',
    category: 'Produk & Pemesanan',
    question: 'Apakah saya bisa mendapatkan nota atau bukti transaksi resmi?',
    answer:
      'Ya. Setiap pesanan tercatat dengan kode transaksi unik (format RDN-YYYY-XXXX). Jika Anda membutuhkan salinan PDF nota transaksi untuk arsip atau keperluan UMKM, hubungi Admin melalui WhatsApp dengan menyertakan kode pesanan Anda.',
  },

  // Akses & Bonus
  {
    id: 'cara-akses-produk',
    category: 'Akses & Bonus',
    question: 'Di mana saya bisa mengakses produk digital setelah pembayaran lunas?',
    answer:
      'Masuk ke Dashboard menggunakan akun Google yang sama saat checkout, lalu buka menu Akses Produk. Seluruh pesanan berstatus Dibayar atau Selesai akan menampilkan tautan akses produk, catatan penggunaan, serta tombol salin tautan yang siap digunakan kapan saja.',
    actionLabel: 'Buka Dashboard / Akses Produk',
    actionView: 'admin',
  },
  {
    id: 'status-menunggu',
    category: 'Akses & Bonus',
    question: 'Saya sudah bayar, tetapi status pesanan masih Menunggu atau tautan belum muncul?',
    answer:
      'Verifikasi pembayaran dilakukan oleh Admin secara manual agar keamanan akses tetap terjaga. Jika dalam waktu kerja status belum berubah menjadi Dibayar/Selesai atau tautan akses belum muncul, silakan kirim kode pesanan melalui tombol Hubungi Admin di halaman Akses Produk atau form Tanya Admin.',
  },
  {
    id: 'extra-bonus',
    category: 'Akses & Bonus',
    question: 'Bagaimana cara mengklaim menu Extra Bonus di Dashboard?',
    answer:
      'Setelah masuk ke Dashboard, buka tab Extra Bonus di menu samping. Bonus bertipe Semua Member langsung terbuka untuk seluruh akun yang login, sedangkan bonus bertipe Khusus Pembeli otomatis terbuka begitu akun Anda memiliki minimal satu pesanan berstatus Dibayar atau Selesai.',
    tip: 'Angka pada lencana kuning di samping menu Extra Bonus menunjukkan jumlah bonus aktif yang sudah siap Anda klaim.',
  },
  {
    id: 'masa-aktif-akses',
    category: 'Akses & Bonus',
    question: 'Apakah tautan produk dan template bisa diakses selamanya?',
    answer:
      'Selama produk masih tersedia di ekosistem Radena Digital dan Anda menggunakan akun Google yang sama, tautan akses tetap tersimpan rapi di Dashboard Anda. Untuk template spreadsheet atau dokumen yang dapat disalin, sangat disarankan membuat salinan pribadi (Make a Copy) ke Google Drive Anda.',
  },

  // Tools & AI
  {
    id: 'tools-gratis',
    category: 'Tools & AI',
    question: 'Apakah Kalkulator Keuangan Gen Z dan Kalkulator HPP UMKM benar-benar gratis?',
    answer:
      'Ya, kedua kalkulator beserta fitur simulasi tabungan dan dana darurat pada menu Tools dapat digunakan secara gratis tanpa biaya langganan maupun login. Hasil perhitungan langsung ditampilkan di layar perangkat Anda sebagai bahan evaluasi praktis.',
    actionLabel: 'Coba Tools Gratis',
    actionView: 'tools',
  },
  {
    id: 'pustaka-prompt',
    category: 'Tools & AI',
    question: 'Bagaimana cara membuka seluruh isi Pustaka Prompt AI?',
    answer:
      'Pustaka Prompt AI tersedia di dalam menu Tools. Sebagian prompt pilihan dapat langsung digunakan secara gratis lengkap dengan form isian variabel otomatis. Untuk membuka koleksi prompt premium lainnya, Anda cukup login dengan akun yang sudah memiliki minimal satu pembelian berstatus Dibayar atau Selesai.',
  },
  {
    id: 'akurasi-kalkulator',
    category: 'Tools & AI',
    question: 'Apakah hasil kalkulator dan output prompt AI dijamin 100% akurat?',
    answer:
      'Seluruh kalkulator bekerja berdasarkan angka asumsi yang Anda masukkan untuk membantu simulasi cepat, dan hasil AI tetap perlu ditinjau ulang secara fakta, bahasa, serta konteks bisnis sebelum dipublikasikan atau dijadikan keputusan finansial final.',
  },

  // Akun & Dashboard
  {
    id: 'login-google',
    category: 'Akun & Dashboard',
    question: 'Mengapa saya perlu masuk dengan akun Google?',
    answer:
      'Login Google membantu menjaga keamanan akses produk berbayar, riwayat pesanan, serta Extra Bonus Anda tanpa perlu menghafal password baru. Kami hanya menggunakan informasi dasar profil untuk menautkan transaksi ke akun Anda.',
  },
  {
    id: 'peran-pelanggan-admin',
    category: 'Akun & Dashboard',
    question: 'Mengapa tampilan Dashboard saya hanya menampilkan Akses Produk, Extra Bonus, dan Riwayat Pesanan?',
    answer:
      'Dashboard Radena Digital otomatis menyesuaikan tampilan berdasarkan peran akun. Pelanggan dan member melihat area pribadi (Akses Produk, Extra Bonus, dan Riwayat Pesanan), sedangkan panel manajemen toko dan CMS dikhususkan bagi Admin.',
  },
  {
    id: 'tanya-admin',
    category: 'Akun & Dashboard',
    question: 'Apa bedanya form Tanya Admin melayang dengan langsung chat WhatsApp?',
    answer:
      'Form Tanya Admin di pojok kanan bawah membantu merapikan pertanyaan Anda (nama, kontak, topik produk, dan pesan) sekaligus menyimpannya ke kotak masuk Admin agar lebih cepat ditindaklanjuti sebelum Anda diarahkan ke WhatsApp resmi.',
  },

  // Aplikasi & PWA
  {
    id: 'pwa-menu-tidak-muncul',
    category: 'Aplikasi & PWA',
    question: 'Mengapa menu "Instal aplikasi" tidak muncul di HP Android saya?',
    answer:
      'Biasanya karena tautan dibuka di dalam tab pratinjau/Chrome Custom Tab (ditandai ikon X di pojok kiri atas), misalnya saat mengklik link dari WhatsApp atau Google App. Tekan titik tiga (⋮) lalu pilih "Buka di browser Chrome" terlebih dahulu—setelah itu menu Instal aplikasi atau Tambahkan ke layar utama akan muncul.',
    tip: 'Lihat panduan visual langkah demi langkah untuk Android dan iPhone pada modul Panduan Instalasi PWA di bawah halaman ini.',
  },
  {
    id: 'pwa-aman-hemat-memori',
    category: 'Aplikasi & PWA',
    question: 'Apakah memasang Radena Digital ke beranda HP aman dan hemat memori?',
    answer:
      'Sangat aman dan ringan. Radena Digital menggunakan teknologi Progressive Web App (PWA) resmi dari browser Chrome maupun Safari sehingga tidak memerlukan file unduhan APK eksternal dan hampir tidak memakan ruang penyimpanan perangkat Anda.',
  },

  // Lisensi & Kebijakan
  {
    id: 'lisensi-resell',
    category: 'Lisensi & Kebijakan',
    question: 'Bolehkah e-book, template, atau prompt yang saya beli dibagikan ulang atau dijual kembali?',
    answer:
      'Tidak. Kecuali tertulis secara eksplisit pada halaman produk sebagai lisensi komersial/resell, seluruh produk digital dan Extra Bonus hanya diperuntukkan bagi penggunaan pribadi atau operasional internal bisnis pembeli. Dilarang membagikan tautan akses berbayar kepada pihak lain tanpa izin tertulis.',
  },
  {
    id: 'jaminan-hasil-refund',
    category: 'Lisensi & Kebijakan',
    question: 'Apakah ada jaminan hasil instan atau kebijakan pengembalian dana (refund)?',
    answer:
      'Materi di Radena Digital adalah panduan edukasi dan alat bantu bertahap, bukan jaminan keuntungan instan. Karena produk digital dapat langsung diakses setelah dikonfirmasi, transaksi yang telah diproses umumnya tidak dapat dibatalkan kecuali terdapat kendala teknis yang tidak dapat diselesaikan tim kami.',
    actionLabel: 'Baca Disclaimer Lengkap',
    actionView: 'disclaimer',
  },
];

export function FaqView({ settings, onNavigate }: FaqViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(['cara-pesan', 'cara-akses-produk']);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchCat = selectedCategory === 'Semua' || item.category === selectedCategory;
      const matchQ =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.tip || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [searchQuery, selectedCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FaqCategory, number> = {
      Semua: FAQ_ITEMS.length,
      'Produk & Pemesanan': 0,
      'Akses & Bonus': 0,
      'Tools & AI': 0,
      'Akun & Dashboard': 0,
      'Aplikasi & PWA': 0,
      'Lisensi & Kebijakan': 0,
    };
    FAQ_ITEMS.forEach((item) => {
      counts[item.category] += 1;
    });
    return counts;
  }, []);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleOpen =
    filteredItems.length > 0 && filteredItems.every((item) => openIds.includes(item.id));

  const toggleAllVisible = () => {
    if (allVisibleOpen) {
      const visibleSet = new Set(filteredItems.map((i) => i.id));
      setOpenIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setOpenIds((prev) => Array.from(new Set([...prev, ...filteredItems.map((i) => i.id)])));
    }
  };

  const waNumber = normalizeWhatsAppNumber(settings.whatsappNumber || '6282297658084');
  const waMessage = encodeURIComponent(
    'Halo Admin Radena Digital, saya sudah membaca halaman FAQ namun masih ada pertanyaan yang ingin saya konsultasikan.'
  );
  const waUrl = `https://wa.me/${waNumber}?text=${waMessage}`;

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Header Band with Live Search */}
      <header className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="p-7 sm:p-10 md:p-12 space-y-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
                <HelpCircle className="w-4 h-4 shrink-0" />
                Pusat Bantuan &amp; Pertanyaan Umum
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight">
                FAQ Radena Digital
              </h1>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-[1.75] max-w-[60ch]">
                Temukan jawaban cepat seputar cara pemesanan, kode kupon, akses produk, klaim Extra Bonus, panduan pasang aplikasi di HP, hingga penggunaan kalkulator gratis dan Pustaka Prompt AI.
              </p>
              <a
                href="#panduan-install-pwa"
                className="inline-flex items-center gap-2 text-xs font-bold text-[#FACC15] hover:text-[#FDE047] transition-colors pt-1"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>Lihat Panduan Pasang Aplikasi di HP</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
            <div className="lg:col-span-5">
              <label htmlFor="faq-search" className="block text-xs font-medium text-[#CBD5E1] mb-2">
                Cari pertanyaan atau kata kunci
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="faq-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Contoh: kupon, bonus, akses, refund, prompt..."
                  className="w-full pl-10 pr-10 py-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B] border border-[#CBD5E1] focus:border-[#FACC15] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Quick Shortcut Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className="bg-white border border-[#D9E1EC] p-4 text-left hover:border-[#2563EB] transition-colors cursor-pointer group flex items-start gap-3"
        >
          <ShoppingBag className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[#0F2242] group-hover:text-[#1D4ED8]">
              Katalog Produk
            </p>
            <p className="text-xs text-[#64748B]">Lihat e-book, template &amp; jasa</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('admin')}
          className="bg-white border border-[#D9E1EC] p-4 text-left hover:border-[#2563EB] transition-colors cursor-pointer group flex items-start gap-3"
        >
          <KeyRound className="w-5 h-5 text-[#A16207] shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[#0F2242] group-hover:text-[#1D4ED8]">
              Akses &amp; Bonus
            </p>
            <p className="text-xs text-[#64748B]">Buka produk yang sudah dibeli</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tools')}
          className="bg-white border border-[#D9E1EC] p-4 text-left hover:border-[#2563EB] transition-colors cursor-pointer group flex items-start gap-3"
        >
          <Wrench className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[#0F2242] group-hover:text-[#1D4ED8]">
              Tools &amp; Prompt AI
            </p>
            <p className="text-xs text-[#64748B]">Kalkulator gratis &amp; prompt</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('disclaimer')}
          className="bg-white border border-[#D9E1EC] p-4 text-left hover:border-[#2563EB] transition-colors cursor-pointer group flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-[#0F2242] shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-[#0F2242] group-hover:text-[#1D4ED8]">
              Disclaimer
            </p>
            <p className="text-xs text-[#64748B]">Ketentuan &amp; lisensi resmi</p>
          </div>
        </button>
      </div>

      {/* Filter Bar & Expand Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#D9E1EC] pb-4">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter kategori FAQ">
          {FAQ_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#1D4ED8] hover:text-[#0F2242]'
                }`}
              >
                {category}
                <span
                  className={`ml-1.5 font-mono text-[11px] ${
                    active ? 'text-[#FDE047]' : 'text-[#64748B]'
                  }`}
                >
                  ({categoryCounts[category]})
                </span>
              </button>
            );
          })}
        </div>

        {filteredItems.length > 0 && (
          <button
            type="button"
            onClick={toggleAllVisible}
            className="text-xs font-semibold text-[#1D4ED8] hover:text-[#0F2242] transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            {allVisibleOpen ? 'Tutup Semua Jawaban' : 'Buka Semua Jawaban'}
          </button>
        )}
      </div>

      {/* Accordion List */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] p-12 text-center space-y-3">
          <p className="font-serif text-xl font-semibold text-[#0F2242]">
            Pertanyaan belum ditemukan
          </p>
          <p className="text-sm text-[#64748B] max-w-[44ch] mx-auto">
            Coba gunakan kata kunci lain seperti <span className="font-mono text-[#0F2242]">kupon</span>,{' '}
            <span className="font-mono text-[#0F2242]">akses</span>, atau{' '}
            <span className="font-mono text-[#0F2242]">bonus</span>, atau tanyakan langsung ke Admin.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('Semua');
            }}
            className="inline-flex items-center px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
          >
            Tampilkan Semua FAQ
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isOpen = openIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`bg-white border transition-colors ${
                  isOpen ? 'border-[#2563EB]/70' : 'border-[#D9E1EC] hover:border-[#94A3B8]'
                }`}
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(item.id)}
                    className="w-full px-5 sm:px-7 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <span className="block text-[11px] font-semibold text-[#1D4ED8] uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="block font-serif text-lg sm:text-xl font-semibold text-[#0F172A] leading-snug">
                        {item.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-[#B91C1C] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div className="px-5 sm:px-7 pb-6 pt-1 border-t border-[#EEF2F7] space-y-4">
                    <p className="text-sm sm:text-[15px] text-[#334155] leading-[1.8]">
                      {item.answer}
                    </p>
                    {item.tip && (
                      <div className="bg-[#FEFCE8] border border-[#FDE047] px-4 py-3 flex items-start gap-2.5 text-xs text-[#713F12] leading-relaxed">
                        <Sparkles className="w-4 h-4 text-[#A16207] shrink-0 mt-0.5" />
                        <span>
                          <strong>Tips:</strong> {item.tip}
                        </span>
                      </div>
                    )}
                    {item.actionLabel && item.actionView && (
                      <div>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.actionView!)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B91C1C] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          {item.actionLabel}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* PWA Installation Guide Module */}
      <PwaInstallGuideSection />

      {/* Still Need Help Banner */}
      <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 p-6 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-[50ch]">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold">
            Masih Ada yang Ingin Ditanyakan?
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Gunakan tombol <strong className="text-white">Tanya Admin</strong> di pojok kanan bawah untuk mengirim pertanyaan terstruktur, atau hubungi tim kami langsung melalui WhatsApp maupun email resmi.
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
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            Chat Admin via WhatsApp
          </a>
          <button
            type="button"
            onClick={() => onNavigate('my-orders')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#93C5FD]/60 text-white hover:bg-[#163366] transition-colors cursor-pointer whitespace-nowrap"
          >
            Cek Status Pesanan Saya
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}
