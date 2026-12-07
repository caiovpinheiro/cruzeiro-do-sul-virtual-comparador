import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../config/integrations';
import type { Course, UtmParams } from '../types/course';
import { trackEvent } from '../utils/tracking';

interface BottomSupportSectionProps {
  whatsappMessage: string;
  utm: UtmParams;
  comparedNames: string[];
  onOpenValuesModal: () => void;
  selectedPriority?: string;
  comparedCourseSlugs?: string[];
  recommendedCourse?: Course;
}

export function BottomSupportSection({
  whatsappMessage,
  utm,
  comparedNames,
  onOpenValuesModal,
  selectedPriority,
  comparedCourseSlugs,
}: BottomSupportSectionProps) {
  return (
    <section
      id="contato-consultor"
      aria-labelledby="bottom-support-heading"
      className="py-6 sm:py-12 bg-[#f8fafc] scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#070d19] text-white rounded-2xl p-4 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-6">
          <div className="max-w-2xl">
            <h2
              id="bottom-support-heading"
              className="font-display font-bold text-xl sm:text-3xl text-white mb-1.5 sm:mb-2.5"
            >
              Ainda está em dúvida? Você não precisa decidir sozinho.
            </h2>
            <p className="text-slate-200 text-xs sm:text-base leading-relaxed">
              Converse com um consultor da Cruzeiro do Sul Virtual, esclareça suas dúvidas e
              conheça as condições disponíveis para a graduação que você deseja.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5 sm:gap-3 shrink-0">
            <a
              href={buildWhatsAppUrl(whatsappMessage, utm)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackEvent('whatsapp_click', {
                  origin: 'bottom_conversion_block_help',
                  course_a: comparedCourseSlugs?.[0] || 'none',
                  course_b: comparedCourseSlugs?.[1] || 'none',
                  priority: selectedPriority || 'none',
                });
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 text-sm font-bold text-[#070d19] bg-[#fac800] hover:bg-[#edb200] rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              Quero ajuda para escolher meu curso
            </a>

            <button
              type="button"
              onClick={() => {
                trackEvent('consultant_cta_click', {
                  origin: 'bottom_conversion_block_values',
                  has_comparison: comparedNames.length > 0,
                  priority: selectedPriority || 'none',
                });
                onOpenValuesModal();
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Consultar valores e descontos
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
