import {
  BookOpen,
  Compass,
  HeadphonesIcon,
  Laptop,
  Layers,
  ShieldCheck,
} from 'lucide-react';

interface BrandValueSectionProps {
  onConsultantClick: (source: string) => void;
}

const PILLARS = [
  {
    icon: Layers,
    title: 'Diversidade de cursos',
    description:
      'Opções de bacharelado, licenciatura e tecnólogo em áreas como gestão, tecnologia, saúde, educação e engenharia.',
  },
  {
    icon: Laptop,
    title: 'Flexibilidade de ensino',
    description:
      'Formatos EAD e semipresencial estruturados para quem precisa conciliar faculdade, trabalho e compromissos pessoais.',
  },
  {
    icon: Compass,
    title: 'Possibilidades de formação',
    description:
      'Trilhas acadêmicas com diferentes durações para quem busca ingresso rápido no mercado ou formação ampla.',
  },
  {
    icon: ShieldCheck,
    title: 'Apoio na jornada acadêmica',
    description:
      'Acompanhamento com materiais digitais, trilhas organizadas e suporte acadêmico ao longo dos semestres.',
  },
  {
    icon: HeadphonesIcon,
    title: 'Orientação na escolha',
    description:
      'Atendimento consultivo gratuito para esclarecer grade, modalidades e condições antes de realizar sua matrícula.',
  },
  {
    icon: BookOpen,
    title: 'Tecnologia aplicada à educação',
    description:
      'Ambiente virtual de aprendizagem pensado para organizar estudos, avaliações e conteúdos em qualquer dispositivo.',
  },
];

export function BrandValueSection({ onConsultantClick }: BrandValueSectionProps) {
  return (
    <section
      id="por-que-cruzeiro"
      aria-labelledby="brand-value-heading"
      className="py-16 sm:py-20 bg-[#070d19] text-white scroll-mt-20 border-y border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Sticky Editorial Intro */}
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-[#fac800] mb-2">
              Por que escolher a Cruzeiro do Sul Virtual?
            </p>
            <h2
              id="brand-value-heading"
              className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight mb-4"
            >
              Sua próxima conquista merece uma instituição que acompanhe você.
            </h2>
            <p className="text-base text-slate-300 leading-relaxed mb-8">
              Mais do que oferecer um diploma, ajudamos você a entender qual formato e qual
              graduação combinam com o seu momento atual de carreira.
            </p>
            <button
              type="button"
              onClick={() => onConsultantClick('brand_value_section')}
              className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors cursor-pointer"
            >
              Conversar com um consultor
            </button>
          </div>

          {/* Right 2-column Asymmetric Grid of Pillars */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="bg-[#0b1329] border border-slate-800 rounded-2xl p-6"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#155dfc]/20 text-[#fac800] flex items-center justify-center border border-slate-800">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold text-slate-400 tabular-nums">
                      0{idx + 1}.
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white mb-2">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{pillar.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
