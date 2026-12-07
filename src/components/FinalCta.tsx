import { ArrowRight, MessageCircle, Scale } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

interface FinalCtaProps {
  onConsultantClick: (source: string) => void;
  onGoToComparator: () => void;
}

export function FinalCta({ onConsultantClick, onGoToComparator }: FinalCtaProps) {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="relative bg-[#070d19] text-white overflow-hidden border-t border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <h2
              id="final-cta-heading"
              className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.65rem] leading-[1.12] tracking-tight text-white mb-5 max-w-2xl"
            >
              Você não precisa ter todas as respostas para começar. Só precisa dar o próximo passo.
            </h2>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
              A Cruzeiro do Sul Virtual pode ajudar você a conhecer suas opções e encontrar uma
              graduação compatível com seus objetivos.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <button
                type="button"
                onClick={() => onConsultantClick('final_cta_section')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-base font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Fale com um consultor
              </button>

              <button
                type="button"
                onClick={onGoToComparator}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold text-white bg-[#0b1329] hover:bg-[#0f172b] border border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Scale className="w-4 h-4 text-[#fac800]" aria-hidden="true" />
                Compare seus cursos
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-stretch">
            <div className="w-full min-h-[240px] sm:min-h-[300px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0b1329]">
              <ResilientImage
                src="/src/assets/images/cta_final_achievement_1795720149465.jpg"
                alt="Profissional caminhando confiante em direção ao futuro em ambiente moderno iluminado"
                className="w-full h-full object-cover"
                fallbackTitle="Cruzeiro do Sul Virtual"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
