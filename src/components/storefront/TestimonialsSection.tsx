import { Star } from 'lucide-react';

interface TestimonialItem {
  initials: string;
  name: string;
  business: string;
  quote: string;
  avatarBg: string;
}

const CLIENT_TESTIMONIALS: readonly TestimonialItem[] = [
  {
    initials: 'IB',
    name: 'Ibu Labibah',
    business: 'Asinan Bogor',
    quote:
      'Website asinan saya jadi kelihatan profesional banget. Banyak customer baru yang tahu usaha saya lewat website ini. Harganya juga sangat terjangkau untuk UMKM seperti saya.',
    avatarBg: 'bg-[#7F1D1D] text-white',
  },
  {
    initials: 'NH',
    name: 'Nenny Handmade',
    business: 'Handmade Collection',
    quote:
      'Pelayanannya ramah dan sabar banget nungguin revisi dari saya. Hasil website rajut saya bagus, customer jadi lebih percaya. Recommended buat teman-teman UMKM!',
    avatarBg: 'bg-[#CA8A04] text-white',
  },
  {
    initials: 'WP',
    name: 'Bpk. Agus',
    business: 'Waroonk Properti',
    quote:
      'Prosesnya cepat, komunikasi lancar, dan hasilnya sesuai ekspektasi. Website properti saya jadi lebih meyakinkan di mata calon buyer. Terima kasih, Mas Rocky!',
    avatarBg: 'bg-[#0F2242] text-white',
  },
] as const;

interface TestimonialsSectionProps {
  compact?: boolean;
}

export function TestimonialsSection({ compact = false }: TestimonialsSectionProps) {
  return (
    <div className={compact ? 'space-y-8' : 'max-w-[1200px] mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-10'}>
      <div className="text-center space-y-2.5 max-w-2xl mx-auto">
        <p className="text-xs font-semibold text-[#B91C1C]">Testimoni Klien</p>
        <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
          Apa Kata Klien?
        </h2>
        <p className="text-sm sm:text-[15px] text-[#334155]">
          Feedback langsung dari mereka yang sudah merasakan hasilnya.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {CLIENT_TESTIMONIALS.map((item) => (
          <article
            key={item.name}
            className="bg-white border border-[#D9E1EC] p-6 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/50"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-1" aria-label="Rating 5 dari 5 bintang">
                {[0, 1, 2, 3, 4].map((starIdx) => (
                  <Star
                    key={starIdx}
                    className="w-4 h-4 fill-[#EAB308] text-[#EAB308]"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">“{item.quote}”</p>
            </div>

            <div className="pt-4 border-t border-[#EEF2F7] flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${item.avatarBg}`}
                aria-hidden="true"
              >
                {item.initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A] truncate">{item.name}</p>
                <p className="text-xs text-[#64748B] truncate">{item.business}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
