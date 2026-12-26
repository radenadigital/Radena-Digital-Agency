export type PortfolioSector =
  | 'UMKM & Kuliner'
  | 'Fashion & Kreatif'
  | 'Properti & Jasa'
  | 'Wisata & Lembaga';

export interface PortfolioItem {
  id: string;
  title: string;
  sector: PortfolioSector;
  typeLabel: string;
  description: string;
  url: string;
  accentHex: string;
}

export const PORTFOLIO_SECTORS: PortfolioSector[] = [
  'UMKM & Kuliner',
  'Fashion & Kreatif',
  'Properti & Jasa',
  'Wisata & Lembaga',
];

export const PORTFOLIO_ITEMS: PortfolioItem[] = [
  {
    id: 'pf-asinan-bogor',
    title: 'Asinan Bogor',
    sector: 'UMKM & Kuliner',
    typeLabel: 'Katalog Kuliner',
    description:
      'Landing page katalog kuliner khas Bogor dengan tampilan menu menggugah selera dan tombol pemesanan cepat.',
    url: 'https://labibah-asinan-bogor.netlify.app/',
    accentHex: '#B91C1C',
  },
  {
    id: 'pf-madu-nhs',
    title: 'Madu NHS',
    sector: 'UMKM & Kuliner',
    typeLabel: 'Halaman Penawaran UMKM',
    description:
      'Halaman penawaran madu murni UMKM dengan edukasi manfaat, pilihan kemasan, dan konversi WhatsApp langsung.',
    url: 'https://arif-madu-nhs.netlify.app/',
    accentHex: '#A16207',
  },
  {
    id: 'pf-dapur-bu-uut',
    title: 'Dapur Bu Uut',
    sector: 'UMKM & Kuliner',
    typeLabel: 'Website Katering',
    description:
      'Website promosi katering dan sajian rumahan dengan daftar paket menu harian yang praktis diakses lewat ponsel.',
    url: 'https://dapur-bu-uut.netlify.app/',
    accentHex: '#B91C1C',
  },
  {
    id: 'pf-zamindo',
    title: 'Zamindo',
    sector: 'UMKM & Kuliner',
    typeLabel: 'Brand Produk Herbal',
    description:
      'Halaman pengenalan produk minuman herbal air ruas bambu lengkap dengan informasi khasiat dan cara pemesanan.',
    url: 'https://zamindo.netlify.app/',
    accentHex: '#15803D',
  },
  {
    id: 'pf-kafana-snack',
    title: 'Kafana Snack',
    sector: 'UMKM & Kuliner',
    typeLabel: 'Toko Camilan & Reseller',
    description:
      'Landing page toko camilan renyah dan oleh-oleh kemasan praktis yang dirancang untuk mempercepat order reseller.',
    url: 'https://kafana-snack.netlify.app/',
    accentHex: '#A16207',
  },
  {
    id: 'pf-nenny-handmade',
    title: 'Nenny Handmade',
    sector: 'Fashion & Kreatif',
    typeLabel: 'Etalase Kerajinan',
    description:
      'Etalase produk kerajinan rajut handmade bernuansa hangat untuk menonjolkan detail karya dan pemesanan custom.',
    url: 'https://nenny-handmade-collections.netlify.app/',
    accentHex: '#B91C1C',
  },
  {
    id: 'pf-srengenge-fashion',
    title: 'Srengenge Fashion',
    sector: 'Fashion & Kreatif',
    typeLabel: 'Showcase Brand Lokal',
    description:
      'Halaman showcase brand fashion lokal dengan penataan koleksi busana yang elegan dan mudah dijelajahi pelanggan.',
    url: 'https://srengenge-fashion.netlify.app/',
    accentHex: '#0F2242',
  },
  {
    id: 'pf-djejak-daun',
    title: 'Djejak Daun',
    sector: 'Fashion & Kreatif',
    typeLabel: 'Karya Ecoprint',
    description:
      'Showcase karya kain dan busana ecoprint ramah lingkungan dengan cerita motif alami dari bahan tumbuhan Nusantara.',
    url: 'https://djejak-daun.netlify.app/',
    accentHex: '#15803D',
  },
  {
    id: 'pf-binsar-hiras',
    title: 'Binsar Hiras',
    sector: 'Fashion & Kreatif',
    typeLabel: 'Penerbit & Literasi',
    description:
      'Landing page resmi penerbit buku dan literasi dengan katalog terbitan terbaru serta layanan naskah penulis.',
    url: 'https://binsar-hiras-publisher.netlify.app/',
    accentHex: '#1D4ED8',
  },
  {
    id: 'pf-investasi-properti',
    title: 'Investasi Properti',
    sector: 'Properti & Jasa',
    typeLabel: 'Landing Page Properti',
    description:
      'Landing page pemasaran properti dan investasi hunian yang menonjolkan keunggulan lokasi serta formulir survei.',
    url: 'https://investasi-properti.netlify.app/',
    accentHex: '#0F2242',
  },
  {
    id: 'pf-waroonk-properti',
    title: 'Waroonk Properti',
    sector: 'Properti & Jasa',
    typeLabel: 'Etalase Digital Properti',
    description:
      'Etalase digital properti modern berisi spesifikasi unit, simulasi pembiayaan, dan kontak agen pemasaran.',
    url: 'https://waroonk-properti.netlify.app/',
    accentHex: '#1D4ED8',
  },
  {
    id: 'pf-bengkel-las-aulya',
    title: 'Bengkel Las Aulya',
    sector: 'Properti & Jasa',
    typeLabel: 'Profil Usaha Jasa',
    description:
      'Profil usaha jasa las dan bengkel konstruksi besi untuk pemesanan pagar, kanopi, dan teralis custom.',
    url: 'https://bengkel-las-aulya.netlify.app/',
    accentHex: '#334155',
  },
  {
    id: 'pf-fajar-raya',
    title: 'Fajar Raya',
    sector: 'Properti & Jasa',
    typeLabel: 'Katalog Industri Bogor',
    description:
      'Katalog produk tempat sampah industri dan rumah tangga untuk wilayah Bogor dengan informasi kapasitas dan pemesanan.',
    url: 'https://tempat-sampah-bogor.netlify.app/',
    accentHex: '#0F2242',
  },
  {
    id: 'pf-pksl-jabar',
    title: 'PKSL Jawa Barat',
    sector: 'Wisata & Lembaga',
    typeLabel: 'Profil Lembaga Sosial',
    description:
      'Halaman profil Persaudaraan Kepedulian Sosial dan Lingkungan Jawa Barat untuk informasi program dan kolaborasi komunitas.',
    url: 'https://pksl-jawabarat.netlify.app/',
    accentHex: '#15803D',
  },
  {
    id: 'pf-website-desa-keren',
    title: 'Website Desa Keren',
    sector: 'Wisata & Lembaga',
    typeLabel: 'Portal Desa Digital',
    description:
      'Portal profil desa digital modern dengan informasi pemerintahan, berita warga, layanan publik, dan showcase potensi desa.',
    url: 'https://website-desa-keren.netlify.app/',
    accentHex: '#1D4ED8',
  },
  {
    id: 'pf-samara-djiwa-rafting',
    title: 'Samara Djiwa Rafting',
    sector: 'Wisata & Lembaga',
    typeLabel: 'Wisata Petualangan',
    description:
      'Landing page wisata petualangan arung jeram dengan informasi paket rafting, rute sungai, galeri kegiatan, dan pemesanan cepat.',
    url: 'https://samara-djiwa-rafting.netlify.app',
    accentHex: '#B91C1C',
  },
];
